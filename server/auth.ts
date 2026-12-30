import crypto from 'node:crypto';
import type http from 'node:http';
import bcrypt from 'bcryptjs';
import { sql } from './db';
import { USERS_BY_ROLE, type RoleKey } from '../src/data';
import { isExternalPartnerRole, type ExternalPartnerRole } from './partner-access';
import { normalizePartnerSignupOrigin } from '../src/lib/auth/partner-signup-query';
import {
  buildOtpAuthUri,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  verifyTotpToken,
} from './totp';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  name: string;
  role: RoleKey;
  tenantId: string;
  projectId: string;
  totpEnabled?: boolean;
  phone?: string | null;
  impersonatedBy?: {
    userId: string;
    email: string;
    role: RoleKey;
  };
}

interface MfaPending {
  challengeId: string;
  userId: string;
  email: string;
  name: string;
  role: RoleKey;
  tenantId: string;
  projectId: string;
  mfaType: 'TOTP';
  expiresAt: number;
}

const pendingMfa = new Map<string, MfaPending>();

// Batas tebakan kode 2FA dihitung per akun, bukan per challenge, agar login ulang tidak mereset hitungan.
const MAX_2FA_FAILURES = 5;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const twoFactorFailures = new Map<string, { count: number; resetAt: number }>();
const ERROR_2FA_ALREADY_ON = '2FA sudah aktif. Nonaktifkan terlebih dahulu untuk mengganti authenticator.';
const ERROR_2FA_LOCKED = 'Terlalu banyak percobaan kode 2FA. Coba lagi dalam 15 menit.';

function consume2faAttempt(userId: string): boolean {
  const now = Date.now();
  const entry = twoFactorFailures.get(userId);
  if (!entry || entry.resetAt <= now) {
    twoFactorFailures.set(userId, { count: 1, resetAt: now + FAILURE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_2FA_FAILURES) return false;
  entry.count += 1;
  return true;
}

function clear2faFailures(userId: string): void {
  twoFactorFailures.delete(userId);
}

/** Catat step TOTP secara atomik: dua request paralel dengan kode sama hanya satu yang lolos. */
async function claimTotpStep(userId: string, step: number): Promise<boolean> {
  const rows = await sql`
    UPDATE sales_os.app_users
    SET totp_last_used_step = ${step}, updated_at = NOW()
    WHERE id = ${userId}::uuid
      AND totp_enabled = TRUE
      AND (totp_last_used_step IS NULL OR totp_last_used_step < ${step})
    RETURNING id
  `;
  return rows.length > 0;
}

async function claimRecoveryCode(userId: string, code: string): Promise<boolean> {
  const codeHash = hashRecoveryCode(code);
  const rows = await sql`
    UPDATE sales_os.app_users
    SET recovery_codes_hash = recovery_codes_hash - ${codeHash}::text, updated_at = NOW()
    WHERE id = ${userId}::uuid
      AND totp_enabled = TRUE
      AND jsonb_exists(recovery_codes_hash, ${codeHash}::text)
    RETURNING id
  `;
  return rows.length > 0;
}
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_COOKIE_NAME = 'devos_session';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function isBcryptHash(storedHash: string): boolean {
  return /^\$2[abxy]\$\d{2}\$/.test(storedHash);
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (isBcryptHash(storedHash)) {
    try {
      return bcrypt.compareSync(password, storedHash);
    } catch {
      return false;
    }
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function maskPhone(phone: string): string {
  const clean = phone.replace(/\s+/g, '');
  if (clean.length < 8) return clean || '+628****0000';
  return `${clean.slice(0, 4)}****${clean.slice(-4)}`;
}

const ROLE_DEFAULT_PASSWORDS: Record<Exclude<RoleKey, ExternalPartnerRole>, string> = {
  SE: process.env.DEVOS_SEED_PASSWORD || 'AndaraSE#2026',
  TL: process.env.DEVOS_SEED_PASSWORD || 'AndaraTL#2026',
  SM: process.env.DEVOS_SEED_PASSWORD || 'AndaraSM#2026',
  DIREKSI: process.env.DEVOS_SEED_PASSWORD || 'AndaraDireksi#2026',
  ADMIN: process.env.DEVOS_SEED_PASSWORD || 'AndaraAdmin#2026',
  KEUANGAN: process.env.DEVOS_SEED_PASSWORD || 'AndaraKeuangan#2026',
  BANK_STAFF: process.env.DEVOS_SEED_PASSWORD || 'BankStaff#2026',
  BANK_ADMIN: process.env.DEVOS_SEED_PASSWORD || 'BankAdmin#2026',
  IT: process.env.DEVOS_SEED_PASSWORD || 'AndaraIT#2026',
  DIGITAL_MARKETING: process.env.DEVOS_SEED_PASSWORD || 'AndaraMkt#2026',
  SUPERADMIN: process.env.DEVOS_SEED_PASSWORD || 'DevosOwner#2026',
  SUPERADMIN_IT: process.env.DEVOS_SEED_PASSWORD || 'DevosIT#2026',
  LANDOWNER: process.env.DEVOS_SEED_PASSWORD || 'AndaraLandowner#2026',
};

export async function ensureAuthTablesAndSeeds(): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.app_users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      tenant_id TEXT NOT NULL DEFAULT 'andara_rejo_makmur',
      project_id TEXT NOT NULL DEFAULT 'the-park-sukoharjo',
      phone TEXT,
      password_hash TEXT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      totp_secret TEXT,
      totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      totp_verified_at TIMESTAMPTZ,
      totp_last_used_step BIGINT,
      recovery_codes_hash JSONB NOT NULL DEFAULT '[]'::jsonb,
      supervisor_se_email TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    ALTER TABLE sales_os.app_users
      ADD COLUMN IF NOT EXISTS totp_secret TEXT,
      ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS totp_verified_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS totp_last_used_step BIGINT,
      ADD COLUMN IF NOT EXISTS recovery_codes_hash JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS supervisor_se_email TEXT
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.user_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES sales_os.app_users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      revoked_at TIMESTAMPTZ,
      user_agent TEXT,
      ip_address TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  const isProd = process.env.NODE_ENV === 'production';
  const allowDemoSeedInProd =
    String(process.env.ALLOW_DEMO_SEED || '').toLowerCase() === 'true' &&
    Boolean(process.env.DEVOS_SEED_PASSWORD);

  if (!isProd || allowDemoSeedInProd) {
    const roles = Object.keys(USERS_BY_ROLE) as RoleKey[];
    for (const roleKey of roles) {
      const profile = USERS_BY_ROLE[roleKey];
      const email = profile.email.trim().toLowerCase();
      // Akun mitra eksternal tidak pernah dibuat dengan password yang tertulis di kode.
      const defaultPass = isExternalPartnerRole(roleKey)
        ? process.env.DEVOS_PARTNER_SEED_PASSWORD
        : isProd
        ? process.env.DEVOS_SEED_PASSWORD
        : ROLE_DEFAULT_PASSWORDS[roleKey];
      if (!defaultPass) continue;
      const existing = await sql`
        SELECT id FROM sales_os.app_users WHERE email = ${email} LIMIT 1
      `;
      if (existing.length === 0) {
        await sql`
          INSERT INTO sales_os.app_users (
            email, name, role, tenant_id, project_id, phone, password_hash, is_active
          ) VALUES (
            ${email}, ${profile.name}, ${roleKey},
            'andara_rejo_makmur', 'the-park-sukoharjo',
            ${profile.noWa || null}, ${hashPassword(defaultPass)}, TRUE
          )
          ON CONFLICT (email) DO NOTHING
        `;
      }
    }
  }

  // Tautkan hanya akun demo seed mitra eksternal ke SE demo default jika belum punya SE pembina
  const defaultSeEmail = USERS_BY_ROLE.SE?.email?.trim().toLowerCase();
  const demoPartnerEmails = [
    USERS_BY_ROLE.SALES_PARTNER?.email?.trim().toLowerCase(),
    USERS_BY_ROLE.REFERRAL_PARTNER?.email?.trim().toLowerCase(),
  ].filter(Boolean) as string[];
  if (defaultSeEmail && demoPartnerEmails.length > 0) {
    await sql`
      UPDATE sales_os.app_users p
      SET supervisor_se_email = se.email,
          updated_at = NOW()
      FROM sales_os.app_users se
      WHERE se.email = ${defaultSeEmail}
        AND se.tenant_id = p.tenant_id
        AND LOWER(p.email) = ANY(${demoPartnerEmails})
        AND (p.supervisor_se_email IS NULL OR p.supervisor_se_email = '')
    `;
  }
}

async function issueSessionForUser(
  user: AuthenticatedUser,
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<{ token: string; expiresAt: string; user: AuthenticatedUser }> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await sql`
    INSERT INTO sales_os.user_sessions (
      user_id, token_hash, expires_at, user_agent, ip_address
    ) VALUES (
      ${user.userId}::uuid, ${tokenHash}, ${expiresAt.toISOString()}::timestamptz,
      ${meta?.userAgent || null}, ${meta?.ipAddress || null}
    )
  `;

  return { token: rawToken, expiresAt: expiresAt.toISOString(), user };
}

export async function startLogin(
  emailRaw: string,
  password: string,
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<
  | {
      ok: true;
      requiresMfa: false;
      token: string;
      expiresAt: string;
      user: AuthenticatedUser;
    }
  | {
      ok: true;
      requiresMfa: true;
      mfaType: 'TOTP';
      challengeId: string;
      email: string;
      role: RoleKey;
      name: string;
    }
  | { ok: false; error: string }
> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !password) {
    return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
  }

  const rows = await sql`
    SELECT id, email, name, role, tenant_id, project_id, phone, password_hash, is_active, totp_enabled
    FROM sales_os.app_users
    WHERE email = ${email}
    LIMIT 1
  `;

  const user = rows[0];
  const storedHash = String(user?.password_hash || '');
  // Constant-time timing mitigation saat akun tidak ditemukan / nonaktif (SEC-053)
  const DUMMY_SCRYPT_HASH = 'scrypt$00000000000000000000000000000000$' + '0'.repeat(128);
  const passwordValid = verifyPassword(password, storedHash || DUMMY_SCRYPT_HASH);
  if (!user || !user.is_active || !passwordValid) {
    return { ok: false, error: 'Email atau kata sandi salah, atau akun dinonaktifkan.' };
  }
  if (isBcryptHash(storedHash)) {
    await sql`
      UPDATE sales_os.app_users
      SET password_hash = ${hashPassword(password)}, updated_at = NOW()
      WHERE id = ${user.id}::uuid AND password_hash = ${storedHash}
    `;
  }

  const authedUser: AuthenticatedUser = {
    userId: String(user.id),
    email: String(user.email),
    name: String(user.name),
    role: String(user.role) as RoleKey,
    tenantId: String(user.tenant_id || 'andara_rejo_makmur'),
    projectId: String(user.project_id || 'the-park-sukoharjo'),
    totpEnabled: Boolean(user.totp_enabled),
    phone: user.phone ? String(user.phone) : null,
  };

  // Jika TOTP belum diaktifkan (default mati), langsung terbitkan sesi tanpa verify WA
  if (!user.totp_enabled) {
    const issued = await issueSessionForUser(authedUser, meta);
    return { ok: true, requiresMfa: false, ...issued };
  }

  for (const [id, pending] of pendingMfa) {
    if (pending.expiresAt <= Date.now()) pendingMfa.delete(id);
  }

  const challengeId = `totp_${crypto.randomBytes(12).toString('hex')}`;
  pendingMfa.set(challengeId, {
    challengeId,
    userId: authedUser.userId,
    email: authedUser.email,
    name: authedUser.name,
    role: authedUser.role,
    tenantId: authedUser.tenantId,
    projectId: authedUser.projectId,
    mfaType: 'TOTP',
    expiresAt: Date.now() + 5 * 60 * 1000,
  });

  return {
    ok: true,
    requiresMfa: true,
    mfaType: 'TOTP',
    challengeId,
    email: authedUser.email,
    role: authedUser.role,
    name: authedUser.name,
  };
}

export async function registerUserAccount(
  params: {
    name: string;
    email: string;
    phone: string;
    password: string;
    companyName?: string;
  },
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<
  | { ok: true; requiresMfa: false; token: string; expiresAt: string; user: AuthenticatedUser }
  | { ok: false; error: string }
> {
  const email = params.email.trim().toLowerCase();
  if (!email || !params.password || params.password.length < 8) {
    return { ok: false, error: 'Email wajib diisi dan kata sandi minimal 8 karakter.' };
  }

  const existing = await sql`SELECT id FROM sales_os.app_users WHERE email = ${email} LIMIT 1`;
  if (existing.length > 0) {
    return { ok: false, error: 'Email sudah terdaftar. Silakan masuk.' };
  }

  const baseSlug = (params.companyName || 'developer_baru')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '') || 'developer_baru';
  const companyDisplay = (params.companyName || '').trim() || baseSlug;

  const existingTenant = await sql`
    SELECT tenant_id FROM sales_os.tenants WHERE tenant_id = ${baseSlug} LIMIT 1
  `;
  const tenantSlug =
    existingTenant.length > 0
      ? `${baseSlug}_${crypto.randomBytes(3).toString('hex')}`
      : baseSlug;

  await sql`
    INSERT INTO sales_os.tenants (
      tenant_id, company_name, plan_code, status, owner_email
    ) VALUES (
      ${tenantSlug}, ${companyDisplay}, 'gold', 'TRIAL', ${email}
    )
  `;

  const initialProjectId = `${tenantSlug}-utama`;
  const inserted = await sql`
    INSERT INTO sales_os.app_users (
      email, name, role, tenant_id, project_id, phone, password_hash, is_active, totp_enabled
    ) VALUES (
      ${email}, ${params.name.trim() || 'Direksi'}, 'DIREKSI',
      ${tenantSlug}, ${initialProjectId}, ${params.phone.trim() || null},
      ${hashPassword(params.password)}, TRUE, FALSE
    )
    RETURNING id, email, name, role, tenant_id, project_id, phone, totp_enabled
  `;

  const user = inserted[0];
  const issued = await issueSessionForUser(
    {
      userId: String(user.id),
      email: String(user.email),
      name: String(user.name),
      role: 'DIREKSI',
      tenantId: String(user.tenant_id),
      projectId: String(user.project_id),
      totpEnabled: false,
      phone: user.phone ? String(user.phone) : null,
    },
    meta
  );

  return { ok: true, requiresMfa: false, ...issued };
}

export async function registerPartnerAccount(
  params: {
    partnerRole: 'SALES_PARTNER' | 'REFERRAL_PARTNER';
    name: string;
    email: string;
    phone: string;
    password: string;
    seTeamCode?: string;
    signupOrigin?: string;
  },
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<
  | { ok: true; requiresMfa: false; token: string; expiresAt: string; user: AuthenticatedUser }
  | { ok: false; error: string }
> {
  const role = params.partnerRole === 'REFERRAL_PARTNER' ? 'REFERRAL_PARTNER' : 'SALES_PARTNER';
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  const phone = params.phone.trim();
  const password = params.password || '';
  const seCode = String(params.seTeamCode || '').trim().toUpperCase();
  const signupOrigin = normalizePartnerSignupOrigin(params.signupOrigin);
  if (params.signupOrigin && !signupOrigin) {
    return { ok: false, error: 'Asal pendaftaran tidak dikenali.' };
  }

  if (!name || !email || !email.includes('@')) {
    return { ok: false, error: 'Nama lengkap dan email valid wajib diisi.' };
  }
  if (!phone) {
    return { ok: false, error: 'Nomor WhatsApp aktif wajib diisi.' };
  }
  if (password.length < 8) {
    return { ok: false, error: 'Kata sandi minimal 8 karakter.' };
  }

  const existing = await sql`SELECT id FROM sales_os.app_users WHERE LOWER(email) = ${email} LIMIT 1`;
  if (existing.length > 0) {
    return { ok: false, error: 'Email sudah terdaftar. Silakan masuk.' };
  }

  if (!seCode && !signupOrigin) {
    return { ok: false, error: 'Kode SE Pembina wajib diisi agar akun masuk ke tim developer yang benar.' };
  }

  let tenantId = '';
  let projectId = 'the-park-sukoharjo';
  let supervisorSeEmail: string | null = null;

  if (seCode) {
    const seRows = await sql`
      SELECT email, tenant_id, project_id
      FROM sales_os.app_users
      WHERE UPPER(COALESCE(team_code, '')) = ${seCode}
        AND role = 'SE'
        AND is_active = TRUE
      LIMIT 1
    `;
    if (seRows.length === 0) {
      return { ok: false, error: `Kode SE pembina "${seCode}" tidak ditemukan atau tidak aktif.` };
    }
    tenantId = String(seRows[0].tenant_id);
    projectId = String(seRows[0].project_id || 'the-park-sukoharjo');
    supervisorSeEmail = String(seRows[0].email).toLowerCase();
  } else if (signupOrigin === 'the-park-townhouse') {
    const parkRows = await sql`
      SELECT tenant_id, project_id
      FROM sales_os.projects_registry
      WHERE project_id = 'the-park-sukoharjo'
      LIMIT 1
    `;
    if (parkRows.length === 0) {
      return { ok: false, error: 'Proyek The Park Townhouse belum terdaftar.' };
    }
    tenantId = String(parkRows[0].tenant_id);
    projectId = String(parkRows[0].project_id);
  }

  const inserted = await sql`
    INSERT INTO sales_os.app_users (
      email, name, role, tenant_id, project_id, phone, supervisor_email, supervisor_se_email, team_code, password_hash, is_active, totp_enabled, signup_origin
    ) VALUES (
      ${email}, ${name}, ${role}, ${tenantId}, ${projectId}, ${phone}, ${''}, ${supervisorSeEmail}, ${''}, ${hashPassword(password)}, TRUE, FALSE, ${signupOrigin}
    )
    RETURNING id, email, name, role, tenant_id, project_id, phone, totp_enabled
  `;

  const user = inserted[0];
  const issued = await issueSessionForUser(
    {
      userId: String(user.id),
      email: String(user.email),
      name: String(user.name),
      role,
      tenantId: String(user.tenant_id),
      projectId: String(user.project_id),
      totpEnabled: false,
      phone: user.phone ? String(user.phone) : null,
    },
    meta
  );

  return { ok: true, requiresMfa: false, ...issued };
}

export async function verifyMfaAndCreateSession(
  challengeId: string,
  inputCode: string,
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<
  | { ok: true; token: string; user: AuthenticatedUser; expiresAt: string }
  | { ok: false; error: string }
> {
  const challenge = pendingMfa.get(challengeId);
  if (!challenge) {
    return { ok: false, error: 'Sesi verifikasi 2FA telah kedaluwarsa. Silakan login kembali.' };
  }
  if (Date.now() > challenge.expiresAt) {
    pendingMfa.delete(challengeId);
    return { ok: false, error: 'Sesi verifikasi 2FA telah kedaluwarsa.' };
  }

  if (!consume2faAttempt(challenge.userId)) {
    pendingMfa.delete(challengeId);
    return { ok: false, error: ERROR_2FA_LOCKED };
  }

  const rows = await sql`
    SELECT totp_secret, totp_enabled, totp_last_used_step, phone
    FROM sales_os.app_users
    WHERE id = ${challenge.userId}::uuid
      AND is_active = TRUE
    LIMIT 1
  `;
  const dbUser = rows[0];
  if (!dbUser || !dbUser.totp_enabled || !dbUser.totp_secret) {
    return { ok: false, error: 'Konfigurasi TOTP tidak ditemukan.' };
  }

  const cleanCode = inputCode.trim();
  const totpCheck = verifyTotpToken(
    String(dbUser.totp_secret),
    cleanCode,
    dbUser.totp_last_used_step ? Number(dbUser.totp_last_used_step) : null
  );

  const accepted =
    totpCheck.valid && totpCheck.matchedStep !== undefined
      ? await claimTotpStep(challenge.userId, totpCheck.matchedStep)
      : await claimRecoveryCode(challenge.userId, cleanCode);
  if (!accepted) {
    return { ok: false, error: 'Kode Authenticator 6-digit (atau recovery code) salah atau sudah terpakai.' };
  }

  clear2faFailures(challenge.userId);
  pendingMfa.delete(challengeId);
  const issued = await issueSessionForUser(
    {
      userId: challenge.userId,
      email: challenge.email,
      name: challenge.name,
      role: challenge.role,
      tenantId: challenge.tenantId,
      projectId: challenge.projectId,
      totpEnabled: true,
      phone: dbUser.phone ? String(dbUser.phone) : null,
    },
    meta
  );

  return { ok: true, ...issued };
}

export function extractSessionToken(req: http.IncomingMessage): string | null {
  const authHeader = String(req.headers['authorization'] || '').trim();
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const cookieHeader = String(req.headers['cookie'] || '');
  if (cookieHeader) {
    for (const part of cookieHeader.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k === SESSION_COOKIE_NAME && v) {
        try {
          return decodeURIComponent(v);
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

export async function authenticateRequest(req: http.IncomingMessage): Promise<AuthenticatedUser | null> {
  const token = extractSessionToken(req);
  if (!token) return null;

  const tokenHash = hashToken(token);
  const rows = await sql`
    SELECT u.id AS user_id, u.email, u.name, u.role, u.tenant_id, u.project_id, u.totp_enabled, u.phone
    FROM sales_os.user_sessions s
    JOIN sales_os.app_users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash}
      AND s.revoked_at IS NULL
      AND s.expires_at > NOW()
      AND u.is_active = TRUE
    LIMIT 1
  `;

  if (rows.length === 0) return null;
  const row = rows[0];
  const baseRole = String(row.role) as RoleKey;
  if (baseRole === 'SUPERADMIN' || baseRole === 'SUPERADMIN_IT') {
    const impTenant = String(req.headers['x-impersonate-tenant'] || '').trim();
    const impEmail = String(req.headers['x-impersonate-email'] || '').trim().toLowerCase();
    const isSelfEmail = impEmail && impEmail === String(row.email || '').trim().toLowerCase();
    if ((impTenant || impEmail) && !isSelfEmail) {
      const targetRows = impEmail
        ? await sql`
            SELECT id AS user_id, email, name, role, tenant_id, project_id, totp_enabled, phone
            FROM sales_os.app_users
            WHERE LOWER(email) = ${impEmail}
              AND is_active = TRUE
              AND deleted_at IS NULL
              AND role NOT IN ('SUPERADMIN', 'SUPERADMIN_IT')
            LIMIT 1
          `
        : await sql`
            SELECT id AS user_id, email, name, role, tenant_id, project_id, totp_enabled, phone
            FROM sales_os.app_users
            WHERE tenant_id = ${impTenant}
              AND is_active = TRUE
              AND deleted_at IS NULL
              AND role NOT IN ('SUPERADMIN', 'SUPERADMIN_IT')
            ORDER BY created_at ASC
            LIMIT 1
          `;
      const impersonatorMeta = {
        userId: String(row.user_id),
        email: String(row.email),
        role: baseRole,
      };
      if (targetRows[0]) {
        const t = targetRows[0];
        return {
          userId: String(t.user_id),
          email: String(t.email),
          name: String(t.name),
          role: String(t.role) as RoleKey,
          tenantId: String(t.tenant_id || impTenant || 'andara_rejo_makmur'),
          projectId: String(t.project_id || ''),
          totpEnabled: Boolean(t.totp_enabled),
          phone: t.phone ? String(t.phone) : null,
          impersonatedBy: impersonatorMeta,
        };
      }
      if (impTenant) {
        const tenantExists = await sql`
          SELECT tenant_id FROM sales_os.tenants WHERE tenant_id = ${impTenant} LIMIT 1
        `;
        if (tenantExists[0]) {
          return {
            userId: String(row.user_id),
            email: impEmail || String(row.email),
            name: String(row.name),
            role: 'DIREKSI',
            tenantId: impTenant,
            projectId: '',
            totpEnabled: Boolean(row.totp_enabled),
            phone: row.phone ? String(row.phone) : null,
            impersonatedBy: impersonatorMeta,
          };
        }
      }
    }
  }
  return {
    userId: String(row.user_id),
    email: String(row.email),
    name: String(row.name),
    role: baseRole,
    tenantId: String(row.tenant_id || 'andara_rejo_makmur'),
    projectId: String(row.project_id || 'the-park-sukoharjo'),
    totpEnabled: Boolean(row.totp_enabled),
    phone: row.phone ? String(row.phone) : null,
  };
}

export async function getUserProfile(userId: string) {
  const rows = await sql`
    SELECT id, email, name, role, tenant_id, project_id, phone, avatar_url, totp_enabled, totp_verified_at
    FROM sales_os.app_users
    WHERE id = ${userId}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: String(row.role),
    tenantId: String(row.tenant_id),
    projectId: String(row.project_id),
    phone: row.phone ? String(row.phone) : '',
    avatarUrl: row.avatar_url ? String(row.avatar_url) : '',
    totpEnabled: Boolean(row.totp_enabled),
    totpVerifiedAt: row.totp_verified_at || null,
  };
}

export async function updateUserProfile(
  userId: string,
  params: { name?: string; phone?: string; avatarUrl?: string }
) {
  let cleanAvatar: string | null = null;
  if (params.avatarUrl !== undefined) {
    const raw = String(params.avatarUrl || '').trim();
    if (
      raw === '' ||
      /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(raw) ||
      /^https?:\/\//i.test(raw)
    ) {
      if (raw.length <= 2_000_000) {
        cleanAvatar = raw;
      }
    }
  }
  const rows = await sql`
    UPDATE sales_os.app_users
    SET name = COALESCE(${params.name?.trim() || null}, name),
        phone = COALESCE(${params.phone?.trim() ?? null}, phone),
        avatar_url = CASE WHEN ${cleanAvatar !== null}::boolean THEN ${cleanAvatar ?? ''} ELSE avatar_url END,
        updated_at = NOW()
    WHERE id = ${userId}::uuid
    RETURNING id, email, name, role, tenant_id, project_id, phone, avatar_url, totp_enabled, totp_verified_at
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: String(row.role),
    tenantId: String(row.tenant_id),
    projectId: String(row.project_id),
    phone: row.phone ? String(row.phone) : '',
    avatarUrl: row.avatar_url ? String(row.avatar_url) : '',
    totpEnabled: Boolean(row.totp_enabled),
    totpVerifiedAt: row.totp_verified_at || null,
  };
}

export async function changeUserPassword(params: {
  userId: string;
  currentPassword: string;
  newPassword: string;
}) {
  const newPass = String(params.newPassword || '');
  if (newPass.length < 8) {
    return { ok: false as const, error: 'Password baru minimal 8 karakter.' };
  }
  const rows = await sql`
    SELECT id, password_hash FROM sales_os.app_users WHERE id = ${params.userId}::uuid LIMIT 1
  `;
  const user = rows[0];
  if (!user) return { ok: false as const, error: 'Akun tidak ditemukan.' };
  if (!verifyPassword(String(params.currentPassword || ''), String(user.password_hash || ''))) {
    return { ok: false as const, error: 'Password lama tidak sesuai.' };
  }
  await sql`
    UPDATE sales_os.app_users
    SET password_hash = ${hashPassword(newPass)}, updated_at = NOW()
    WHERE id = ${params.userId}::uuid
  `;
  await sql`
    UPDATE sales_os.user_sessions
    SET revoked_at = NOW()
    WHERE user_id = ${params.userId}::uuid AND revoked_at IS NULL
  `.catch(() => {});
  return { ok: true as const };
}

export async function setupUserTotp(userId: string) {
  const rows = await sql`
    SELECT email, totp_enabled FROM sales_os.app_users WHERE id = ${userId}::uuid LIMIT 1
  `;
  if (rows.length === 0) return { ok: false as const, error: 'Akun tidak ditemukan.' };
  const secret = generateTotpSecret();
  // Secret aktif tidak boleh ditimpa dari sesi yang sedang login; pengguna harus menonaktifkan 2FA dulu.
  const updated = await sql`
    UPDATE sales_os.app_users
    SET totp_secret = ${secret}, updated_at = NOW()
    WHERE id = ${userId}::uuid AND totp_enabled = FALSE
    RETURNING id
  `;
  if (updated.length === 0) {
    return { ok: false as const, error: ERROR_2FA_ALREADY_ON };
  }
  const otpauthUri = buildOtpAuthUri({
    email: String(rows[0].email),
    secret,
  });
  return { ok: true as const, secret, otpauthUri };
}

export async function enableUserTotp(userId: string, code: string) {
  const rows = await sql`
    SELECT totp_secret, totp_enabled FROM sales_os.app_users WHERE id = ${userId}::uuid LIMIT 1
  `;
  if (rows[0]?.totp_enabled) {
    return { ok: false as const, error: ERROR_2FA_ALREADY_ON };
  }
  const secret = rows[0]?.totp_secret ? String(rows[0].totp_secret) : '';
  if (!secret) {
    return { ok: false as const, error: 'Silakan generate QR TOTP terlebih dahulu.' };
  }
  if (!consume2faAttempt(userId)) {
    return { ok: false as const, error: ERROR_2FA_LOCKED };
  }
  const check = verifyTotpToken(secret, code);
  if (!check.valid) {
    return { ok: false as const, error: 'Kode 6-digit dari Google Authenticator salah.' };
  }
  const recovery = generateRecoveryCodes(6);
  const enabled = await sql`
    UPDATE sales_os.app_users
    SET totp_enabled = TRUE,
        totp_verified_at = NOW(),
        totp_last_used_step = ${check.matchedStep ?? null},
        recovery_codes_hash = ${sql.json(recovery.hashes)},
        updated_at = NOW()
    WHERE id = ${userId}::uuid AND totp_enabled = FALSE AND totp_secret = ${secret}
    RETURNING id
  `;
  if (enabled.length === 0) {
    return { ok: false as const, error: 'Pengaturan 2FA berubah. Muat ulang halaman lalu coba lagi.' };
  }
  clear2faFailures(userId);
  return { ok: true as const, recoveryCodes: recovery.plain };
}

export async function disableUserTotp(userId: string, codeOrPassword: string) {
  const rows = await sql`
    SELECT totp_secret, totp_enabled, totp_last_used_step, password_hash, recovery_codes_hash
    FROM sales_os.app_users
    WHERE id = ${userId}::uuid
    LIMIT 1
  `;
  const user = rows[0];
  if (!user || !user.totp_enabled) {
    return { ok: false as const, error: 'TOTP belum aktif pada akun ini.' };
  }
  if (!consume2faAttempt(userId)) {
    return { ok: false as const, error: ERROR_2FA_LOCKED };
  }
  const cleanCode = String(codeOrPassword || '').trim();
  const totpCheck = user.totp_secret
    ? verifyTotpToken(
        String(user.totp_secret),
        cleanCode,
        user.totp_last_used_step ? Number(user.totp_last_used_step) : null
      )
    : { valid: false };
  const totpOk = Boolean(totpCheck.valid);
  let recoveryOk = false;
  if (!totpOk && cleanCode.length >= 6) {
    const hashed = hashRecoveryCode(cleanCode);
    const storedCodes: string[] = Array.isArray(user.recovery_codes_hash)
      ? user.recovery_codes_hash.map(String)
      : [];
    recoveryOk = storedCodes.includes(hashed);
  }
  if (!totpOk && !recoveryOk) {
    return {
      ok: false as const,
      error: 'Masukkan kode 6-digit Authenticator atau recovery code yang valid untuk menonaktifkan 2FA.',
    };
  }
  await sql`
    UPDATE sales_os.app_users
    SET totp_enabled = FALSE,
        totp_secret = NULL,
        totp_verified_at = NULL,
        totp_last_used_step = NULL,
        recovery_codes_hash = '[]'::jsonb,
        updated_at = NOW()
    WHERE id = ${userId}::uuid
  `;
  clear2faFailures(userId);
  return { ok: true as const };
}

export async function revokeSession(req: http.IncomingMessage): Promise<void> {
  const token = extractSessionToken(req);
  if (!token) return;
  await sql`
    UPDATE sales_os.user_sessions
    SET revoked_at = NOW()
    WHERE token_hash = ${hashToken(token)}
      AND revoked_at IS NULL
  `;
}

export function buildSessionCookieHeader(token: string, maxAgeSeconds = 7 * 24 * 3600): string {
  const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secureFlag}`;
}

export function buildClearSessionCookieHeader(): string {
  const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`;
}

export const BASIC_ORG_ROLES = [
  'IT',
  'SM',
  'SE',
  'DIREKSI',
  'ADMIN',
  'TL',
  'DIGITAL_MARKETING',
  'SALES_PARTNER',
  'REFERRAL_PARTNER',
  'CLIPPER',
  'LANDOWNER',
] as const;

export type BasicOrgRole = (typeof BASIC_ORG_ROLES)[number];

export async function listTenantUsers(
  tenantId: string,
  actor?: { role: string; email: string }
) {
  const isSmScoped = actor?.role === 'SM' || actor?.role === 'SALES_MANAGER';
  const rows = isSmScoped
    ? await sql`
        SELECT id, email, name, role, tenant_id, project_id, phone, supervisor_email, is_active, totp_enabled, created_at
        FROM sales_os.app_users
        WHERE tenant_id = ${tenantId}
          AND deleted_at IS NULL
          AND role NOT IN ('SUPERADMIN', 'SUPERADMIN_IT')
          AND LOWER(email) NOT LIKE '%@developersalesos.com'
          AND (
            LOWER(COALESCE(supervisor_email, '')) = LOWER(${actor.email})
            OR LOWER(email) = LOWER(${actor.email})
          )
        ORDER BY created_at DESC
      `
    : await sql`
        SELECT id, email, name, role, tenant_id, project_id, phone, supervisor_email, is_active, totp_enabled, created_at
        FROM sales_os.app_users
        WHERE tenant_id = ${tenantId}
          AND deleted_at IS NULL
          AND role NOT IN ('SUPERADMIN', 'SUPERADMIN_IT')
          AND LOWER(email) NOT LIKE '%@developersalesos.com'
        ORDER BY created_at DESC
      `;
  return rows.map((r: any) => ({
    id: String(r.id),
    email: String(r.email),
    name: String(r.name),
    role: String(r.role),
    tenantId: String(r.tenant_id),
    projectId: String(r.project_id),
    phone: r.phone ? String(r.phone) : null,
    supervisorEmail: r.supervisor_email ? String(r.supervisor_email) : '',
    isActive: Boolean(r.is_active),
    totpEnabled: Boolean(r.totp_enabled),
    createdAt: r.created_at,
  }));
}

export function generateTeamCode(role: string): string {
  const cleanRole = String(role || '').trim().toUpperCase();
  if (cleanRole !== 'SM' && cleanRole !== 'SE') return '';
  return `${cleanRole}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export async function getSeSupervisorLinkStatus(tenantId: string, email: string): Promise<{
  connected: boolean;
  supervisorEmail: string;
  supervisorName: string | null;
}> {
  const rows = await sql`
    SELECT LOWER(COALESCE(se.supervisor_email, '')) AS supervisor_email,
           m.id AS supervisor_id,
           m.name AS supervisor_name
    FROM sales_os.app_users se
    LEFT JOIN sales_os.app_users m
      ON m.tenant_id = se.tenant_id
     AND LOWER(m.email) = LOWER(COALESCE(se.supervisor_email, ''))
     AND m.role = 'SM'
     AND m.is_active = TRUE
     AND m.deleted_at IS NULL
    WHERE se.tenant_id = ${tenantId}
      AND LOWER(se.email) = LOWER(${email})
      AND se.role = 'SE'
      AND se.deleted_at IS NULL
    LIMIT 1
  `;
  const row = rows[0];
  const linked = Boolean(row?.supervisor_id) && Boolean(row?.supervisor_email);
  return {
    connected: linked,
    supervisorEmail: linked ? String(row.supervisor_email) : '',
    supervisorName: linked && row?.supervisor_name ? String(row.supervisor_name) : null,
  };
}

export async function getOrCreateTeamCode(actor: AuthenticatedUser): Promise<{
  teamCode: string;
  supervisorEmail: string;
  supervisorName: string | null;
  supervisorConnected: boolean;
  seMembers: Array<{ email: string; name: string; teamCode: string }>;
  otherSms: Array<{ email: string; name: string; teamCode: string }>;
  availableSms: Array<{ email: string; name: string; teamCode: string }>;
}> {
  const rows = await sql`
    SELECT u.id, u.role, u.team_code, u.supervisor_email,
           m.id AS supervisor_id,
           m.name AS supervisor_name
    FROM sales_os.app_users u
    LEFT JOIN sales_os.app_users m
      ON m.tenant_id = u.tenant_id
     AND LOWER(m.email) = LOWER(COALESCE(u.supervisor_email, ''))
     AND m.role = 'SM'
     AND m.is_active = TRUE
     AND m.deleted_at IS NULL
    WHERE u.tenant_id = ${actor.tenantId}
      AND LOWER(u.email) = LOWER(${actor.email})
    LIMIT 1
  `;
  const row = rows[0];
  let teamCode = String(row?.team_code || '').trim().toUpperCase();
  if (!teamCode && (actor.role === 'SM' || actor.role === 'SE')) {
    teamCode = generateTeamCode(actor.role);
    await sql`
      UPDATE sales_os.app_users
      SET team_code = ${teamCode}
      WHERE tenant_id = ${actor.tenantId}
        AND LOWER(email) = LOWER(${actor.email})
        AND COALESCE(team_code, '') = ''
    `;
  }

  let seMembers: Array<{ email: string; name: string; teamCode: string }> = [];
  let otherSms: Array<{ email: string; name: string; teamCode: string }> = [];
  let availableSms: Array<{ email: string; name: string; teamCode: string }> = [];

  if (actor.role === 'SM') {
    const [seRows, smRows] = await Promise.all([
      sql`
        SELECT email, name, COALESCE(team_code, '') AS team_code
        FROM sales_os.app_users
        WHERE tenant_id = ${actor.tenantId}
          AND role = 'SE'
          AND is_active = TRUE
          AND deleted_at IS NULL
          AND LOWER(COALESCE(supervisor_email, '')) = LOWER(${actor.email})
        ORDER BY name ASC
      `,
      sql`
        SELECT email, name, COALESCE(team_code, '') AS team_code
        FROM sales_os.app_users
        WHERE tenant_id = ${actor.tenantId}
          AND role = 'SM'
          AND is_active = TRUE
          AND deleted_at IS NULL
          AND LOWER(email) <> LOWER(${actor.email})
        ORDER BY name ASC
      `,
    ]);
    seMembers = seRows.map((r: any) => ({
      email: String(r.email),
      name: String(r.name),
      teamCode: String(r.team_code || ''),
    }));
    otherSms = smRows.map((r: any) => ({
      email: String(r.email),
      name: String(r.name),
      teamCode: String(r.team_code || ''),
    }));
  } else if (actor.role === 'SE') {
    const smRows = await sql`
      SELECT email, name, COALESCE(team_code, '') AS team_code
      FROM sales_os.app_users
      WHERE tenant_id = ${actor.tenantId}
        AND role = 'SM'
        AND is_active = TRUE
        AND deleted_at IS NULL
      ORDER BY name ASC
    `;
    availableSms = smRows.map((r: any) => ({
      email: String(r.email),
      name: String(r.name),
      teamCode: String(r.team_code || ''),
    }));
  }

  const supervisorConnected = actor.role === 'SE' ? Boolean(row?.supervisor_id) : false;
  return {
    teamCode,
    supervisorEmail: supervisorConnected ? String(row?.supervisor_email || '').toLowerCase() : '',
    supervisorName: supervisorConnected && row?.supervisor_name ? String(row.supervisor_name) : null,
    supervisorConnected,
    seMembers,
    otherSms,
    availableSms,
  };
}

export async function linkSmSeByCode(params: {
  actor: AuthenticatedUser;
  targetCode: string;
  mode: 'SE_JOIN_SM' | 'SM_INVITE_SE';
}) {
  const code = String(params.targetCode || '').trim().toUpperCase();
  if (!code) {
    return { ok: false as const, error: 'Kode unik wajib diisi.' };
  }
  if (params.mode === 'SE_JOIN_SM' && params.actor.role !== 'SE') {
    return { ok: false as const, error: 'Hanya akun SE yang dapat bergabung ke kode SM.' };
  }
  if (params.mode === 'SM_INVITE_SE' && params.actor.role !== 'SM') {
    return { ok: false as const, error: 'Hanya akun SM yang dapat mengundang SE dengan kode.' };
  }

  const expectedRole = params.mode === 'SE_JOIN_SM' ? 'SM' : 'SE';
  const targetRows = await sql`
    SELECT id, email, name, role, tenant_id, is_active, team_code
    FROM sales_os.app_users
    WHERE tenant_id = ${params.actor.tenantId}
      AND UPPER(COALESCE(team_code, '')) = ${code}
    LIMIT 1
  `;
  if (targetRows.length === 0) {
    return { ok: false as const, error: `Kode ${code} tidak ditemukan di perusahaan Anda.` };
  }
  const target = targetRows[0];
  if (!target.is_active) {
    return { ok: false as const, error: 'Akun target sedang nonaktif.' };
  }
  if (String(target.role) !== expectedRole) {
    return {
      ok: false as const,
      error: `Kode ${code} milik role ${target.role}, bukan ${expectedRole}.`,
    };
  }

  const seEmail = params.mode === 'SE_JOIN_SM' ? params.actor.email.toLowerCase() : String(target.email).toLowerCase();
  const smEmail = params.mode === 'SE_JOIN_SM' ? String(target.email).toLowerCase() : params.actor.email.toLowerCase();

  await sql`
    UPDATE sales_os.app_users
    SET supervisor_email = ${smEmail}, updated_at = NOW()
    WHERE tenant_id = ${params.actor.tenantId}
      AND LOWER(email) = ${seEmail}
      AND role = 'SE'
  `;

  return {
    ok: true as const,
    seEmail,
    smEmail,
    targetName: String(target.name),
    targetCode: String(target.team_code),
  };
}

export async function unlinkOrReassignSeFromSm(params: {
  actor: AuthenticatedUser;
  seEmail?: string;
  nextSmEmail?: string;
}) {
  const isSeSelf = params.actor.role === 'SE';
  const isSmOrAdmin = ['SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(params.actor.role);
  if (!isSeSelf && !isSmOrAdmin) {
    return { ok: false as const, error: 'Role tidak diizinkan mengubah relasi SE dan SM.' };
  }

  const targetSeEmail = isSeSelf
    ? params.actor.email.trim().toLowerCase()
    : String(params.seEmail || '').trim().toLowerCase();
  if (!targetSeEmail) {
    return { ok: false as const, error: 'Email SE wajib diisi.' };
  }

  const seRows = await sql`
    SELECT email, name, supervisor_email
    FROM sales_os.app_users
    WHERE tenant_id = ${params.actor.tenantId}
      AND LOWER(email) = ${targetSeEmail}
      AND role = 'SE'
      AND deleted_at IS NULL
    LIMIT 1
  `;
  if (seRows.length === 0) {
    return { ok: false as const, error: 'Akun SE tidak ditemukan di tenant ini.' };
  }
  const se = seRows[0];
  if (
    params.actor.role === 'SM' &&
    String(se.supervisor_email || '').trim().toLowerCase() !== params.actor.email.trim().toLowerCase()
  ) {
    return { ok: false as const, error: 'Anda hanya dapat melepas atau mengalihkan SE di tim Anda sendiri.' };
  }

  const nextSmEmailRaw = String(params.nextSmEmail || '').trim().toLowerCase();
  let nextSmName: string | null = null;
  if (nextSmEmailRaw) {
    const smRows = await sql`
      SELECT email, name
      FROM sales_os.app_users
      WHERE tenant_id = ${params.actor.tenantId}
        AND LOWER(email) = ${nextSmEmailRaw}
        AND role = 'SM'
        AND is_active = TRUE
        AND deleted_at IS NULL
      LIMIT 1
    `;
    if (smRows.length === 0) {
      return { ok: false as const, error: 'SM tujuan tidak ditemukan atau nonaktif di tenant ini.' };
    }
    nextSmName = String(smRows[0].name);
  }

  await sql`
    UPDATE sales_os.app_users
    SET supervisor_email = ${nextSmEmailRaw}, updated_at = NOW()
    WHERE tenant_id = ${params.actor.tenantId}
      AND LOWER(email) = ${targetSeEmail}
      AND role = 'SE'
  `;

  return {
    ok: true as const,
    seEmail: targetSeEmail,
    seName: String(se.name),
    nextSmEmail: nextSmEmailRaw,
    nextSmName,
  };
}

export async function createTenantUser(
  actor: AuthenticatedUser,
  params: {
    name: string;
    email: string;
    phone?: string;
    role: string;
    password: string;
    projectId?: string;
    supervisorEmail?: string;
    supervisorSeEmail?: string;
  }
) {
  const targetRole = String(params.role || '').trim().toUpperCase();
  const isSeCreatingPartner =
    actor.role === 'SE' && (targetRole === 'SALES_PARTNER' || targetRole === 'REFERRAL_PARTNER');
  if (!['ADMIN', 'SM', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(actor.role)) {
    return { ok: false as const, error: 'Hanya role Admin, Sales Manager, Direksi, dan IT yang berhak menambahkan user baru.' };
  }
  const SM_ALLOWED_SUBORDINATES = ['SE', 'TL', 'SALES_PARTNER', 'REFERRAL_PARTNER', 'CLIPPER'];
  if (actor.role === 'SM' && !SM_ALLOWED_SUBORDINATES.includes(targetRole)) {
    return { ok: false as const, error: 'Sales Manager hanya dapat membuat akun SE, TL, atau Mitra.' };
  }
  if (
    targetRole === 'DIREKSI' &&
    !['DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(actor.role)
  ) {
    return { ok: false as const, error: 'Hanya Direksi atau Superadmin yang dapat membuat akun Direksi.' };
  }
  const role = targetRole;
  if (!BASIC_ORG_ROLES.includes(role as BasicOrgRole)) {
    return {
      ok: false as const,
      error: `Role harus salah satu dari 6 role dasar: ${BASIC_ORG_ROLES.join(', ')}.`,
    };
  }
  const name = String(params.name || '').trim();
  const email = String(params.email || '').trim().toLowerCase();
  const password = String(params.password || '');
  if (!name || !email || !email.includes('@')) {
    return { ok: false as const, error: 'Nama lengkap dan email valid wajib diisi.' };
  }
  if (password.length < 8) {
    return { ok: false as const, error: 'Kata sandi awal minimal 8 karakter.' };
  }

  const existing = await sql`SELECT id FROM sales_os.app_users WHERE email = ${email} LIMIT 1`;
  if (existing.length > 0) {
    return { ok: false as const, error: 'Email tersebut sudah terdaftar di platform.' };
  }

  const passwordHash = hashPassword(password);
  const projectId = String(params.projectId || actor.projectId || 'the-park-sukoharjo').trim();
  let supervisorEmail = String(params.supervisorEmail || '').trim().toLowerCase();
  if (role === 'SE') {
    if (actor.role === 'SM') {
      supervisorEmail = actor.email.toLowerCase();
    } else {
      if (!supervisorEmail) {
        return {
          ok: false as const,
          error: 'Akun SE wajib terhubung ke Sales Manager (SM). Pilih SM supervisor terlebih dahulu.',
        };
      }
      const smRows = await sql`
        SELECT id FROM sales_os.app_users
        WHERE tenant_id = ${actor.tenantId}
          AND LOWER(email) = ${supervisorEmail}
          AND role = 'SM'
          AND is_active = TRUE
          AND deleted_at IS NULL
        LIMIT 1
      `;
      if (smRows.length === 0) {
        return {
          ok: false as const,
          error: 'SM supervisor tidak ditemukan atau nonaktif di perusahaan ini.',
        };
      }
    }
  } else if (actor.role === 'SM') {
    supervisorEmail = actor.email.toLowerCase();
  }
  const supervisorSeEmail =
    role === 'SALES_PARTNER' || role === 'REFERRAL_PARTNER'
      ? actor.role === 'SE'
        ? actor.email.toLowerCase()
        : String(params.supervisorSeEmail || '').trim().toLowerCase() || null
      : null;
  const teamCode = generateTeamCode(role);
  const inserted = await sql`
    INSERT INTO sales_os.app_users (
      email, name, role, tenant_id, project_id, phone, supervisor_email, supervisor_se_email, team_code, password_hash, is_active
    ) VALUES (
      ${email}, ${name}, ${role}, ${actor.tenantId}, ${projectId},
      ${params.phone?.trim() || null}, ${supervisorEmail}, ${supervisorSeEmail}, ${teamCode}, ${passwordHash}, TRUE
    )
    RETURNING id, email, name, role, tenant_id, project_id, phone, supervisor_email, team_code, is_active, totp_enabled, created_at
  `;
  const row = inserted[0];
  return {
    ok: true as const,
    user: {
      id: String(row.id),
      email: String(row.email),
      name: String(row.name),
      role: String(row.role),
      tenantId: String(row.tenant_id),
      projectId: String(row.project_id),
      phone: row.phone ? String(row.phone) : null,
      teamCode: String(row.team_code || ''),
      isActive: Boolean(row.is_active),
      totpEnabled: Boolean(row.totp_enabled),
      createdAt: row.created_at,
    },
  };
}

const hMinusOneSweepCache = new Map<string, number>();

/**
 * Distribusikan lead di Lead Pool yang sudah memasuki H-1 dari janji follow-up (next_action_date <= besok)
 * secara round-robin ke SE aktif pada tenant/proyek terkait.
 */
export async function distributePoolHMinusOneLeads(
  tenantId: string,
  options?: { force?: boolean },
): Promise<number> {
  if (!tenantId) return 0;
  const now = Date.now();
  if (!options?.force) {
    const last = hMinusOneSweepCache.get(tenantId) || 0;
    if (now - last < 60_000) return 0;
  }
  hMinusOneSweepCache.set(tenantId, now);

  const duePoolLeads = await sql`
    SELECT id, project_id
    FROM sales_os.pipeline_leads
    WHERE tenant_id = ${tenantId}
      AND is_in_pool = TRUE
      AND COALESCE(stage, 'NEW') NOT IN ('PPJB_AKAD', 'CLOSED_LOST')
      AND next_action_date IS NOT NULL
      AND NULLIF(BTRIM(next_action_date::text), '') IS NOT NULL
      AND LEFT(next_action_date::text, 10)::date <= (CURRENT_DATE + INTERVAL '1 day')::date
    ORDER BY LEFT(next_action_date::text, 10)::date ASC, created_at ASC
  `.catch(() => [] as any[]);

  if (duePoolLeads.length === 0) return 0;

  const activeSes = await sql`
    SELECT email, name, project_id
    FROM sales_os.app_users
    WHERE tenant_id = ${tenantId}
      AND role = 'SE'
      AND is_active = TRUE
      AND deleted_at IS NULL
    ORDER BY created_at ASC
  `;
  if (activeSes.length === 0) return 0;

  const loadRows = await sql`
    SELECT LOWER(owner_se_email) AS se_email, COUNT(*)::int AS cnt
    FROM sales_os.pipeline_leads
    WHERE tenant_id = ${tenantId}
      AND is_in_pool = FALSE
      AND COALESCE(stage, 'NEW') NOT IN ('PPJB_AKAD', 'CLOSED_LOST')
    GROUP BY LOWER(owner_se_email)
  `;
  const loadMap = new Map<string, number>(
    loadRows.map((r: any) => [String(r.se_email || ''), Number(r.cnt || 0)])
  );

  let distributedCount = 0;
  for (const lead of duePoolLeads) {
    const leadProj = String(lead.project_id || '');
    const projectSes = activeSes.filter((s: any) => String(s.project_id || '') === leadProj);
    const poolCandidates = projectSes.length > 0 ? projectSes : activeSes;

    // Pilih SE aktif dengan beban lead aktif paling sedikit (round-robin merata)
    let chosen = poolCandidates[0];
    let minLoad = loadMap.get(String(chosen.email).toLowerCase()) ?? 0;
    for (const cand of poolCandidates.slice(1)) {
      const cLoad = loadMap.get(String(cand.email).toLowerCase()) ?? 0;
      if (cLoad < minLoad) {
        chosen = cand;
        minLoad = cLoad;
      }
    }

    const chosenEmail = String(chosen.email);
    const chosenName = String(chosen.name || chosenEmail);
    await sql`
      UPDATE sales_os.pipeline_leads
      SET owner_se_email = ${chosenEmail},
          owner_se_name = ${chosenName},
          is_in_pool = FALSE,
          pool_reason = NULL,
          updated_at = NOW()
      WHERE id = ${lead.id}
        AND tenant_id = ${tenantId}
    `;
    loadMap.set(chosenEmail.toLowerCase(), minLoad + 1);
    distributedCount += 1;
  }

  return distributedCount;
}

async function handleDeactivatedSeLeads(
  tenantId: string,
  seUserId: string,
  seEmail: string,
  seName: string,
): Promise<{ releasedToPoolCount: number; distributedRoundRobinCount: number }> {
  await sql`DELETE FROM sales_os.user_sessions WHERE user_id = ${seUserId}::uuid`.catch(() => {});

  const releasedRows = await sql`
    UPDATE sales_os.pipeline_leads
    SET is_in_pool = TRUE,
        pool_reason = ${`SE resign / akun dinonaktifkan (${seName})`},
        updated_at = NOW()
    WHERE tenant_id = ${tenantId}
      AND LOWER(owner_se_email) = LOWER(${seEmail})
      AND COALESCE(stage, 'NEW') NOT IN ('PPJB_AKAD', 'CLOSED_LOST')
      AND is_in_pool = FALSE
    RETURNING id
  `;

  const distributedRoundRobinCount = await distributePoolHMinusOneLeads(tenantId, { force: true });
  const releasedToPoolCount = Math.max(0, releasedRows.length - distributedRoundRobinCount);
  return { releasedToPoolCount, distributedRoundRobinCount };
}

export async function updateTenantUserStatus(
  actor: AuthenticatedUser,
  targetUserId: string,
  isActive: boolean
) {
  return updateTenantUser(actor, targetUserId, { isActive });
}

export async function updateTenantUser(
  actor: AuthenticatedUser,
  targetUserId: string,
  params: {
    name?: string;
    email?: string;
    phone?: string | null;
    role?: string;
    projectId?: string;
    isActive?: boolean;
    password?: string;
    tenantId?: string;
  }
) {
  if (!['ADMIN', 'SM', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(actor.role)) {
    return { ok: false as const, error: 'Tidak memiliki akses mengubah data user.' };
  }
  if (actor.userId && actor.userId === targetUserId && params.isActive === false) {
    return { ok: false as const, error: 'Tidak dapat menonaktifkan akun Anda sendiri.' };
  }

  const targetTenantId =
    ['SUPERADMIN', 'SUPERADMIN_IT'].includes(actor.role) && params.tenantId
      ? params.tenantId
      : actor.tenantId;

  const existingRows = await sql`
    SELECT id, email, role, is_active, supervisor_email
    FROM sales_os.app_users
    WHERE id = ${targetUserId}::uuid AND tenant_id = ${targetTenantId}
    LIMIT 1
  `;
  if (existingRows.length === 0) {
    return { ok: false as const, error: 'User tidak ditemukan pada organisasi Anda.' };
  }
  const targetRoleExisting = String(existingRows[0].role || '');
  if (['SUPERADMIN', 'SUPERADMIN_IT'].includes(targetRoleExisting) && !['SUPERADMIN', 'SUPERADMIN_IT'].includes(actor.role)) {
    return { ok: false as const, error: 'Akun Superadmin platform tidak dapat diubah oleh role ini.' };
  }
  if (targetRoleExisting === 'DIREKSI' && !['DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(actor.role)) {
    return { ok: false as const, error: 'Akun Direksi hanya dapat diubah oleh Direksi atau Superadmin.' };
  }
  const SM_MANAGED_ROLES = ['SE', 'TL', 'SALES_PARTNER', 'REFERRAL_PARTNER', 'CLIPPER'];
  if (actor.role === 'SM') {
    if (!SM_MANAGED_ROLES.includes(targetRoleExisting)) {
      return { ok: false as const, error: 'Sales Manager hanya dapat mengubah akun SE, TL, atau Mitra.' };
    }
    const existingSup = String(existingRows[0].supervisor_email || '').trim().toLowerCase();
    if (existingSup && existingSup !== actor.email.trim().toLowerCase()) {
      return { ok: false as const, error: 'Sales Manager hanya dapat mengubah akun anggota timnya sendiri.' };
    }
  }

  let nextRole: string | null = null;
  if (params.role !== undefined && params.role.trim() !== '') {
    const candidateRole = params.role.trim().toUpperCase();
    if (!BASIC_ORG_ROLES.includes(candidateRole as BasicOrgRole)) {
      return {
        ok: false as const,
        error: `Role harus salah satu dari 6 role dasar: ${BASIC_ORG_ROLES.join(', ')}.`,
      };
    }
    if (actor.role === 'SM' && !SM_MANAGED_ROLES.includes(candidateRole)) {
      return { ok: false as const, error: 'Sales Manager tidak dapat mempromosikan akun ke role di atas SE/TL/Mitra.' };
    }
    if (candidateRole === 'DIREKSI' && !['DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(actor.role)) {
      return { ok: false as const, error: 'Hanya Direksi atau Superadmin yang dapat menetapkan role Direksi.' };
    }
    nextRole = candidateRole;
  }

  let nextEmail: string | null = null;
  if (params.email !== undefined && params.email.trim() !== '') {
    const candidateEmail = params.email.trim().toLowerCase();
    if (!candidateEmail.includes('@')) {
      return { ok: false as const, error: 'Format email tidak valid.' };
    }
    if (candidateEmail !== String(existingRows[0].email).toLowerCase()) {
      const dup = await sql`SELECT id FROM sales_os.app_users WHERE email = ${candidateEmail} AND id <> ${targetUserId}::uuid LIMIT 1`;
      if (dup.length > 0) {
        return { ok: false as const, error: 'Email tersebut sudah digunakan akun lain.' };
      }
    }
    nextEmail = candidateEmail;
  }

  let nextPasswordHash: string | null = null;
  if (params.password !== undefined && params.password !== '') {
    if (params.password.length < 8) {
      return { ok: false as const, error: 'Kata sandi baru minimal 8 karakter.' };
    }
    nextPasswordHash = hashPassword(params.password);
  }

  const nextName = params.name !== undefined && params.name.trim() !== '' ? params.name.trim() : null;
  const nextPhone = params.phone !== undefined ? (params.phone?.trim() || null) : undefined;
  const nextProjectId = params.projectId !== undefined && params.projectId.trim() !== '' ? params.projectId.trim() : null;
  const nextIsActive = params.isActive !== undefined ? Boolean(params.isActive) : null;

  const updated = await sql`
    UPDATE sales_os.app_users
    SET
      name = COALESCE(${nextName}, name),
      email = COALESCE(${nextEmail}, email),
      phone = ${nextPhone === undefined ? sql`phone` : nextPhone},
      role = COALESCE(${nextRole}, role),
      project_id = COALESCE(${nextProjectId}, project_id),
      is_active = COALESCE(${nextIsActive}, is_active),
      password_hash = COALESCE(${nextPasswordHash}, password_hash),
      updated_at = NOW()
    WHERE id = ${targetUserId}::uuid
      AND tenant_id = ${targetTenantId}
    RETURNING id, email, name, role, tenant_id, project_id, phone, is_active, totp_enabled, created_at
  `;

  if (updated.length === 0) {
    return { ok: false as const, error: 'User tidak ditemukan pada organisasi Anda.' };
  }
  const row = updated[0];

  const wasActive = Boolean(existingRows[0].is_active);
  const nowActive = Boolean(row.is_active);
  let releasedToPoolCount = 0;
  let distributedRoundRobinCount = 0;
  if (wasActive && !nowActive && String(row.role || '').toUpperCase() === 'SE') {
    const resLeads = await handleDeactivatedSeLeads(
      String(row.tenant_id),
      String(row.id),
      String(row.email),
      String(row.name || row.email),
    );
    releasedToPoolCount = resLeads.releasedToPoolCount;
    distributedRoundRobinCount = resLeads.distributedRoundRobinCount;
  } else if (!nowActive || nextPasswordHash) {
    await sql`
      UPDATE sales_os.user_sessions
      SET revoked_at = NOW()
      WHERE user_id = ${String(row.id)}::uuid AND revoked_at IS NULL
    `.catch(() => {});
  }

  return {
    ok: true as const,
    id: String(row.id),
    isActive: nowActive,
    releasedToPoolCount,
    distributedRoundRobinCount,
    user: {
      id: String(row.id),
      email: String(row.email),
      name: String(row.name),
      role: String(row.role),
      tenantId: String(row.tenant_id),
      projectId: String(row.project_id),
      phone: row.phone ? String(row.phone) : null,
      isActive: Boolean(row.is_active),
      totpEnabled: Boolean(row.totp_enabled),
      createdAt: row.created_at,
    },
  };
}

export async function deleteTenantUser(
  actor: AuthenticatedUser,
  targetUserId: string,
  tenantIdOverride?: string,
) {
  if (!['ADMIN', 'SM', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(actor.role)) {
    return { ok: false as const, error: 'Tidak memiliki akses menghapus user.' };
  }
  if (actor.userId && actor.userId === targetUserId) {
    return { ok: false as const, error: 'Tidak dapat menghapus akun Anda sendiri.' };
  }
  const targetTenantId =
    ['SUPERADMIN', 'SUPERADMIN_IT'].includes(actor.role) && tenantIdOverride
      ? tenantIdOverride
      : actor.tenantId;
  const existingRows = await sql`
    SELECT id, email, name, role, supervisor_email FROM sales_os.app_users
    WHERE id = ${targetUserId}::uuid AND tenant_id = ${targetTenantId} AND deleted_at IS NULL
    LIMIT 1
  `;
  if (existingRows.length === 0) {
    return { ok: false as const, error: 'User tidak ditemukan pada organisasi Anda.' };
  }
  const targetDelRole = String(existingRows[0].role || '');
  if (['SUPERADMIN', 'SUPERADMIN_IT'].includes(targetDelRole)) {
    return { ok: false as const, error: 'Akun Superadmin platform tidak dapat dihapus.' };
  }
  if (targetDelRole === 'DIREKSI' && !['DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(actor.role)) {
    return { ok: false as const, error: 'Akun Direksi hanya dapat dihapus oleh Direksi atau Superadmin.' };
  }
  if (actor.role === 'SM') {
    if (!['SE', 'TL', 'SALES_PARTNER', 'REFERRAL_PARTNER', 'CLIPPER'].includes(targetDelRole)) {
      return { ok: false as const, error: 'Sales Manager hanya dapat menghapus akun SE, TL, atau Mitra.' };
    }
    const existingSup = String(existingRows[0].supervisor_email || '').trim().toLowerCase();
    if (existingSup && existingSup !== actor.email.trim().toLowerCase()) {
      return { ok: false as const, error: 'Sales Manager hanya dapat menghapus akun anggota timnya sendiri.' };
    }
  }
  await sql`
    UPDATE sales_os.app_users
    SET is_active = FALSE,
        deleted_at = NOW(),
        deleted_by = ${actor.email},
        updated_at = NOW()
    WHERE id = ${targetUserId}::uuid AND tenant_id = ${targetTenantId}
  `;

  let releasedToPoolCount = 0;
  let distributedRoundRobinCount = 0;
  const deletedRole = String(existingRows[0].role || '');
  const deletedEmail = String(existingRows[0].email || '');
  const deletedName = String(existingRows[0].name || '');
  if (deletedRole.toUpperCase() === 'SE') {
    const resLeads = await handleDeactivatedSeLeads(targetTenantId, targetUserId, deletedEmail, deletedName || deletedEmail);
    releasedToPoolCount = resLeads.releasedToPoolCount;
    distributedRoundRobinCount = resLeads.distributedRoundRobinCount;
  } else {
    await sql`DELETE FROM sales_os.user_sessions WHERE user_id = ${targetUserId}::uuid`.catch(() => {});
  }

  return {
    ok: true as const,
    id: targetUserId,
    deletedEmail,
    deletedName,
    deletedRole,
    releasedToPoolCount,
    distributedRoundRobinCount,
  };
}

export async function listArchivedTenantUsers(actor: AuthenticatedUser) {
  if (!['IT', 'ADMIN', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(actor.role)) {
    return [];
  }
  const rows = await sql`
    SELECT id, email, name, role, tenant_id, project_id, phone, deleted_at, deleted_by, created_at
    FROM sales_os.app_users
    WHERE tenant_id = ${actor.tenantId}
      AND deleted_at IS NOT NULL
    ORDER BY deleted_at DESC
    LIMIT 100
  `;
  return rows.map((r: any) => ({
    id: String(r.id),
    email: String(r.email),
    name: String(r.name),
    role: String(r.role),
    projectId: String(r.project_id || ''),
    phone: r.phone ? String(r.phone) : '',
    deletedAt: r.deleted_at,
    deletedBy: String(r.deleted_by || ''),
    createdAt: r.created_at,
  }));
}
