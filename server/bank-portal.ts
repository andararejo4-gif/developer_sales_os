import crypto from 'node:crypto';
import { sql } from './db';
import { hashPassword } from './auth';

export const DEFAULT_KPR_DOC_TYPES = [
  'KTP',
  'KTP_PASANGAN',
  'KK',
  'NPWP',
  'BUKU_NIKAH',
  'PAS_FOTO',
  'SLIP_GAJI',
  'SK_KERJA',
  'REKENING_KORAN',
  'NIB',
  'LAPORAN_KEUANGAN',
  'SPT',
  'SPKB',
];

export async function isBankDashboardEnabled(): Promise<boolean> {
  const rows = await sql`
    SELECT is_enabled FROM sales_os.platform_feature_flags
    WHERE feature_key = 'bank_dashboard'
    LIMIT 1
  `.catch(() => []);
  return rows[0] ? Boolean(rows[0].is_enabled) : true;
}

export async function listPublicBankDirectory(params: {
  tenantId: string;
  bankType?: string;
  area?: string;
}): Promise<any[]> {
  const rows = await sql`
    SELECT
      b.id,
      b.bank_code,
      b.name,
      b.bank_type,
      b.service_areas,
      b.kpr_products,
      b.required_doc_types,
      b.avg_response_hours,
      b.is_accepting_submissions,
      COALESCE(tbp.is_favorite, FALSE) AS is_favorite,
      EXISTS (
        SELECT 1 FROM sales_os.bank_tenant_blocks btb
        WHERE btb.bank_id = b.id AND btb.tenant_id = ${params.tenantId}
      ) AS is_blocked_for_tenant
    FROM sales_os.banks b
    LEFT JOIN sales_os.tenant_bank_preferences tbp
      ON tbp.bank_id = b.id AND tbp.tenant_id = ${params.tenantId}
    WHERE b.verification_status = 'VERIFIED'
    ORDER BY COALESCE(tbp.is_favorite, FALSE) DESC, b.name ASC
  `;

  return rows.filter((b) => {
    if (params.bankType && String(b.bank_type).toUpperCase() !== params.bankType.toUpperCase()) {
      return false;
    }
    if (params.area) {
      const areas = Array.isArray(b.service_areas) ? b.service_areas : [];
      const q = params.area.toLowerCase();
      const match = areas.some((a: any) => String(a).toLowerCase().includes(q) || String(a).toLowerCase() === 'nasional');
      if (!match) return false;
    }
    return true;
  });
}

export async function setTenantBankFavorite(
  tenantId: string,
  bankId: string,
  isFavorite: boolean
): Promise<void> {
  await sql`
    INSERT INTO sales_os.tenant_bank_preferences (tenant_id, bank_id, is_favorite, updated_at)
    VALUES (${tenantId}, ${bankId}::uuid, ${isFavorite}, NOW())
    ON CONFLICT (tenant_id, bank_id) DO UPDATE SET
      is_favorite = EXCLUDED.is_favorite,
      updated_at = NOW()
  `;
}

export function isBankRole(role: RoleKey): boolean {
  return role === 'BANK_ADMIN' || role === 'BANK_STAFF';
}

const BANK_ALLOWED_EXACT_ROUTES = new Set([
  'GET /api/auth/me',
  'POST /api/auth/logout',
  'GET /api/profile',
  'PATCH /api/profile',
  'POST /api/profile/password',
  'POST /api/profile/totp/setup',
  'POST /api/profile/totp/enable',
  'POST /api/profile/totp/disable',
]);

/**
 * Default-deny boundary guard untuk akun portal bank (BANK_ADMIN / BANK_STAFF).
 * Memastikan akun bank tidak pernah bisa mengakses endpoint internal developer.
 */
export function isBankRequestAllowed(role: RoleKey, pathname: string, method = 'GET'): boolean {
  if (!isBankRole(role)) return true;
  if (BANK_ALLOWED_EXACT_ROUTES.has(`${method} ${pathname}`)) return true;
  return pathname.startsWith('/api/bank-portal/');
}

class BankAccountConflict extends Error {}

export async function onboardBankApplication(params: {
  bankCode: string;
  name: string;
  bankType: 'BANK_UMUM' | 'BANK_SYARIAH' | 'BPR';
  serviceAreas: string[];
  kprProducts: string[];
  officialContact: string;
  licenseNumber: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}): Promise<{ ok: boolean; bank?: any; error?: string }> {
  const code = params.bankCode.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const email = params.adminEmail.trim().toLowerCase();
  if (!code || !params.name.trim() || !email || !params.adminPassword) {
    return { ok: false, error: 'Kode bank, nama bank, email admin, dan kata sandi wajib diisi.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Format email admin bank tidak valid.' };
  }
  if (params.adminPassword.length < 8) {
    return { ok: false, error: 'Kata sandi admin bank minimal 8 karakter.' };
  }

  try {
    return await sql.begin(async (tx) => {
      await tx`LOCK TABLE sales_os.app_users, sales_os.bank_users IN SHARE ROW EXCLUSIVE MODE`;
      const existing = await tx`
        SELECT 1 FROM sales_os.app_users WHERE LOWER(email) = ${email}
        UNION ALL
        SELECT 1 FROM sales_os.bank_users WHERE LOWER(user_email) = ${email}
        LIMIT 1
      `;
      if (existing[0]) throw new BankAccountConflict('Email tersebut sudah terdaftar.');

      const bankRows = await tx`
        INSERT INTO sales_os.banks (
          bank_code, name, bank_type, service_areas, kpr_products, official_contact, license_number, verification_status
        ) VALUES (
          ${code}, ${params.name.trim()}, ${params.bankType},
          ${tx.json(params.serviceAreas.length ? params.serviceAreas : ['Nasional'])},
          ${tx.json(params.kprProducts.length ? params.kprProducts : ['KPR Komersial'])},
          ${params.officialContact.trim()}, ${params.licenseNumber.trim()}, 'PENDING'
        )
        ON CONFLICT (bank_code) DO NOTHING
        RETURNING *
      `;
      if (!bankRows[0]) throw new BankAccountConflict('Kode bank sudah terdaftar.');

      const users = await tx`
        INSERT INTO sales_os.app_users (email, name, role, tenant_id, project_id, password_hash, is_active)
        VALUES (${email}, ${params.adminName.trim() || params.name.trim()}, 'BANK_ADMIN', ${`bank_${String(bankRows[0].id)}`}, 'global', ${hashPassword(params.adminPassword)}, FALSE)
        ON CONFLICT (email) DO NOTHING
        RETURNING email
      `;
      if (!users[0]) throw new BankAccountConflict('Email tersebut sudah terdaftar.');

      const bankUsers = await tx`
        INSERT INTO sales_os.bank_users (bank_id, user_email, role, is_active)
        VALUES (${bankRows[0].id}::uuid, ${email}, 'BANK_ADMIN', FALSE)
        ON CONFLICT (user_email) DO NOTHING
        RETURNING id
      `;
      if (!bankUsers[0]) throw new BankAccountConflict('Email tersebut sudah terdaftar pada akun bank.');
      return { ok: true, bank: bankRows[0] };
    });
  } catch (error) {
    if (error instanceof BankAccountConflict) return { ok: false, error: error.message };
    throw error;
  }
}

export async function verifyBankByPlatformAdmin(params: {
  bankId: string;
  status: 'VERIFIED' | 'SUSPENDED';
  actorEmail: string;
}): Promise<{ ok: boolean; bank?: any }> {
  return sql.begin(async (tx) => {
    const rows = await tx`
      UPDATE sales_os.banks
      SET verification_status = ${params.status},
          verified_by = ${params.actorEmail},
          verified_at = CASE WHEN ${params.status} = 'VERIFIED' THEN NOW() ELSE verified_at END,
          updated_at = NOW()
      WHERE id = ${params.bankId}::uuid
      RETURNING *
    `;
    if (!rows[0]) return { ok: false };
    const active = params.status === 'VERIFIED';
    const bankEmails = await tx`
      UPDATE sales_os.bank_users
      SET is_active = ${active}
      WHERE bank_id = ${params.bankId}::uuid
      RETURNING user_email
    `;
    for (const row of bankEmails) {
      const email = String(row.user_email || '').toLowerCase();
      if (!email) continue;
      await tx`
        UPDATE sales_os.app_users
        SET is_active = ${active}, updated_at = NOW()
        WHERE LOWER(email) = ${email} AND role IN ('BANK_ADMIN', 'BANK_STAFF')
      `;
      if (!active) {
        await tx`
          DELETE FROM sales_os.user_sessions
          WHERE user_id IN (SELECT id FROM sales_os.app_users WHERE LOWER(email) = ${email})
        `.catch(() => {});
      }
    }
    return { ok: true, bank: rows[0] };
  });
}

export async function getTenantAllowedKprDocTypes(tenantId: string): Promise<string[]> {
  const rows = await sql`
    SELECT doc_type, is_kpr_doc FROM sales_os.tenant_kpr_document_types
    WHERE tenant_id = ${tenantId}
  `;
  if (rows.length === 0) return DEFAULT_KPR_DOC_TYPES;
  return rows.filter((r) => Boolean(r.is_kpr_doc)).map((r) => String(r.doc_type).toUpperCase());
}

/**
 * Developer mengajukan KPR pemohon ke salah satu bank dari direktori (mendukung multi-bank).
 */
export async function submitMultiBankKprApplication(params: {
  tenantId: string;
  projectId: string;
  bookingId: string;
  bankId: string;
  plafondIdr?: number;
  actorEmail: string;
  actorRole: string;
}): Promise<{ ok: boolean; application?: any; sharedCount?: number; error?: string }> {
  const enabled = await isBankDashboardEnabled();
  if (!enabled) {
    return { ok: false, error: 'Fitur pengajuan ke Dashboard Bank sedang dinonaktifkan oleh Superadmin TI.' };
  }

  const bookingRows = await sql`
    SELECT b.*, pl.stage AS pipeline_stage, COALESCE(tmm.canonical_milestone, 'booking') AS canonical_milestone
    FROM sales_os.bookings b
    LEFT JOIN sales_os.pipeline_leads pl ON pl.tenant_id = b.tenant_id AND pl.id::text = b.lead_id
    LEFT JOIN sales_os.tenant_milestone_map tmm ON tmm.tenant_id = b.tenant_id AND tmm.tenant_stage = pl.stage
    WHERE b.tenant_id = ${params.tenantId} AND b.id = ${params.bookingId}::uuid
    LIMIT 1
  `;
  const booking = bookingRows[0];
  if (!booking) {
    return { ok: false, error: 'Booking tidak ditemukan untuk tenant ini.' };
  }
  if (booking.status === 'CANCELLED' || booking.canonical_milestone === 'batal') {
    return { ok: false, error: 'Booking sudah dibatalkan.' };
  }
  if (booking.canonical_milestone === 'pra_booking') {
    return { ok: false, error: 'Tahap pra_booking bersifat internal dan tidak boleh diajukan ke bank.' };
  }
  if (!String(booking.payment_method || '').toUpperCase().includes('KPR')) {
    return { ok: false, error: 'Alur bank hanya aktif untuk metode pembayaran KPR.' };
  }

  const bankRows = await sql`
    SELECT * FROM sales_os.banks WHERE id = ${params.bankId}::uuid LIMIT 1
  `;
  const bank = bankRows[0];
  if (!bank || bank.verification_status !== 'VERIFIED') {
    return { ok: false, error: 'Bank belum terverifikasi oleh admin platform.' };
  }
  if (!bank.is_accepting_submissions) {
    return { ok: false, error: 'Bank sedang tidak menerima pengajuan baru.' };
  }

  const blockRows = await sql`
    SELECT id FROM sales_os.bank_tenant_blocks
    WHERE bank_id = ${params.bankId}::uuid AND tenant_id = ${params.tenantId}
    LIMIT 1
  `;
  if (blockRows[0]) {
    return { ok: false, error: 'Pengajuan ditolak karena bank memblokir tenant ini.' };
  }

  // Batas lonjakan: maks 20 pengajuan per tenant per hari per bank
  const dailyCountRows = await sql`
    SELECT COUNT(*)::int AS cnt FROM sales_os.kpr_applications
    WHERE tenant_id = ${params.tenantId}
      AND bank_id = ${params.bankId}::uuid
      AND submitted_at::date = CURRENT_DATE
  `;
  if (Number(dailyCountRows[0]?.cnt || 0) >= 20) {
    return { ok: false, error: 'Batas pengajuan harian (20 pengajuan/hari) ke bank ini tercapai.' };
  }

  const allowedDocTypes = await getTenantAllowedKprDocTypes(params.tenantId);
  const vaultDocs = await sql`
    SELECT id, doc_type, expires_at
    FROM sales_os.vault_documents
    WHERE tenant_id = ${params.tenantId}
      AND lead_id = ${booking.lead_id}::uuid
      AND status = 'TERVERIFIKASI'
      AND (expires_at IS NULL OR expires_at >= CURRENT_DATE)
  `;

  const eligibleDocs = vaultDocs.filter((d) =>
    allowedDocTypes.includes(String(d.doc_type || '').toUpperCase())
  );
  if (eligibleDocs.length === 0) {
    return {
      ok: false,
      error: 'Belum ada dokumen KPR berstatus TERVERIFIKASI di Dokumen Vault untuk pemohon ini.',
    };
  }

  const plafond = Math.max(0, Math.round(Number(params.plafondIdr ?? booking.price_snapshot_idr ?? 0)));

  const appRows = await sql`
    INSERT INTO sales_os.kpr_applications (
      tenant_id, project_id, booking_id, lead_id, bank_id,
      applicant_name, unit_code, plafond_idr, status, bank_stage, submitted_by
    ) VALUES (
      ${params.tenantId}, ${booking.project_id}, ${booking.id}::uuid, ${booking.lead_id}, ${params.bankId}::uuid,
      ${booking.buyer_name}, ${booking.unit_code}, ${plafond},
      'MENUNGGU_PERSETUJUAN_PEMBELI', 'Tahap KPR', ${params.actorEmail}
    )
    ON CONFLICT (booking_id, bank_id) DO UPDATE SET
      plafond_idr = EXCLUDED.plafond_idr,
      submitted_by = EXCLUDED.submitted_by,
      updated_at = NOW()
    RETURNING *
  `;
  const appId = String(appRows[0].id);

  for (const doc of eligibleDocs) {
    const signedToken = crypto.randomBytes(24).toString('hex');
    await sql`
      INSERT INTO sales_os.kpr_document_shares (
        kpr_application_id, vault_document_id, tenant_id, bank_id, doc_type, signed_token,
        expires_at
      ) VALUES (
        ${appId}::uuid, ${doc.id}::uuid, ${params.tenantId}, ${params.bankId}::uuid,
        ${doc.doc_type}, ${signedToken}, (NOW() + INTERVAL '30 days')
      )
      ON CONFLICT (kpr_application_id, vault_document_id) DO UPDATE SET
        signed_token = EXCLUDED.signed_token,
        expires_at = (NOW() + INTERVAL '30 days'),
        revoked_at = NULL
    `;
  }

  await sql`
    INSERT INTO sales_os.bank_access_audit_logs (
      bank_id, tenant_id, kpr_application_id, actor_email, actor_role, action, details
    ) VALUES (
      ${params.bankId}::uuid, ${params.tenantId}, ${appId}::uuid,
      ${params.actorEmail}, ${params.actorRole}, 'KPR_SUBMITTED_TO_BANK',
      ${sql.json({ sharedDocsCount: eligibleDocs.length, unitCode: booking.unit_code })}
    )
  `;

  return { ok: true, application: appRows[0], sharedCount: eligibleDocs.length };
}

export async function consentKprBankApplication(params: {
  customerId: string;
  applicationId: string;
  approve: boolean;
}): Promise<{ ok: boolean; application?: any; error?: string }> {
  return await sql.begin(async (tx) => {
    const rows = await tx`
      SELECT ka.*, b.status AS booking_status
      FROM sales_os.kpr_applications ka
      JOIN sales_os.customer_links cl
        ON cl.booking_id = ka.booking_id
       AND cl.customer_id = ${params.customerId}::uuid
       AND cl.consent_at IS NOT NULL
       AND cl.revoked_at IS NULL
       AND cl.disputed_wrong_owner_at IS NULL
      JOIN sales_os.bookings b ON b.id = ka.booking_id
      WHERE ka.id = ${params.applicationId}::uuid
      LIMIT 1
      FOR UPDATE OF ka
    `;
    const app = rows[0];
    if (!app) {
      return { ok: false, error: 'Pengajuan KPR tidak ditemukan untuk akun Anda.' };
    }
    if (app.booking_status === 'CANCELLED') {
      return { ok: false, error: 'Pesanan sudah dibatalkan.' };
    }
    if (app.status !== 'MENUNGGU_PERSETUJUAN_PEMBELI' || app.customer_consent_at) {
      return { ok: false, error: 'Pengajuan KPR tidak dalam status menunggu persetujuan pembeli.' };
    }

    if (params.approve) {
      const updated = await tx`
        UPDATE sales_os.kpr_applications
        SET customer_consent_at = NOW(),
            status = 'DIAJUKAN',
            updated_at = NOW()
        WHERE id = ${params.applicationId}::uuid
          AND status = 'MENUNGGU_PERSETUJUAN_PEMBELI'
          AND customer_consent_at IS NULL
        RETURNING *
      `;
      if (!updated[0]) {
        return { ok: false, error: 'Pengajuan KPR tidak dalam status menunggu persetujuan pembeli.' };
      }
      await tx`
        UPDATE sales_os.kpr_document_shares
        SET consent_at = NOW(),
            expires_at = (NOW() + INTERVAL '30 days'),
            revoked_at = NULL
        WHERE kpr_application_id = ${params.applicationId}::uuid
      `;
      return { ok: true, application: updated[0] };
    }

    const updated = await tx`
      UPDATE sales_os.kpr_applications
      SET status = 'DITUTUP', updated_at = NOW()
      WHERE id = ${params.applicationId}::uuid
        AND status = 'MENUNGGU_PERSETUJUAN_PEMBELI'
        AND customer_consent_at IS NULL
      RETURNING *
    `;
    if (!updated[0]) {
      return { ok: false, error: 'Pengajuan KPR tidak dalam status menunggu persetujuan pembeli.' };
    }
    await tx`
      UPDATE sales_os.kpr_document_shares
      SET revoked_at = NOW()
      WHERE kpr_application_id = ${params.applicationId}::uuid
    `;
    return { ok: true, application: updated[0] };
  });
}

export async function getBankActorContext(
  userEmail: string
): Promise<{ bankId: string; bankName: string; role: 'BANK_STAFF' | 'BANK_ADMIN' } | null> {
  const rows = await sql`
    SELECT bu.bank_id, bu.role, b.name AS bank_name
    FROM sales_os.bank_users bu
    JOIN sales_os.banks b ON b.id = bu.bank_id
    JOIN sales_os.app_users au
      ON LOWER(au.email) = LOWER(bu.user_email)
     AND au.is_active = TRUE
     AND au.role IN ('BANK_ADMIN', 'BANK_STAFF')
    WHERE LOWER(bu.user_email) = LOWER(${userEmail})
      AND bu.is_active = TRUE
      AND b.verification_status = 'VERIFIED'
    LIMIT 1
  `;
  if (!rows[0]) return null;
  return {
    bankId: String(rows[0].bank_id),
    bankName: String(rows[0].bank_name),
    role: String(rows[0].role) as 'BANK_STAFF' | 'BANK_ADMIN',
  };
}

export async function listBankIncomingApplications(bankId: string): Promise<any[]> {
  return await sql.begin(async (tx) => {
    await tx.unsafe(`SELECT set_config('app.current_bank_id', $1, true)`, [bankId]);

    const apps = await tx`
      SELECT
        ka.id,
        ka.tenant_id,
        ka.project_id,
        ka.booking_id,
        ka.applicant_name,
        ka.unit_code,
        ka.plafond_idr,
        ka.status,
        ka.bank_stage,
        ka.submitted_at,
        ka.customer_consent_at,
        t.company_name AS developer_name,
        pr.project_name,
        b.document_number,
        b.price_snapshot_idr,
        b.payment_method
      FROM sales_os.kpr_applications ka
      JOIN sales_os.bookings b ON b.id = ka.booking_id
      LEFT JOIN sales_os.tenants t ON t.tenant_id = ka.tenant_id
      LEFT JOIN sales_os.projects_registry pr
        ON pr.tenant_id = ka.tenant_id AND pr.project_id = ka.project_id
      WHERE ka.bank_id = ${bankId}::uuid
        AND ka.customer_consent_at IS NOT NULL
        AND b.status <> 'CANCELLED'
      ORDER BY ka.submitted_at DESC
    `;

    const appIds = apps.map((a) => String(a.id));
    const shares = appIds.length
      ? await tx`
          SELECT
            s.id,
            s.kpr_application_id,
            s.vault_document_id,
            s.doc_type,
            s.signed_token,
            s.expires_at,
            vd.file_name,
            vd.file_size,
            (
              SELECT json_build_object('decision', r.decision, 'notes', r.notes, 'reviewed_at', r.reviewed_at, 'bank_user_email', r.bank_user_email)
              FROM sales_os.kpr_document_reviews r
              WHERE r.share_id = s.id
              ORDER BY r.reviewed_at DESC
              LIMIT 1
            ) AS latest_review
          FROM sales_os.kpr_document_shares s
          JOIN sales_os.vault_documents vd ON vd.id = s.vault_document_id
          WHERE s.kpr_application_id = ANY(${appIds}::uuid[])
            AND s.consent_at IS NOT NULL
            AND s.revoked_at IS NULL
            AND s.expires_at > NOW()
            AND (vd.expires_at IS NULL OR vd.expires_at >= CURRENT_DATE)
          ORDER BY s.doc_type ASC
        `
      : [];

    const byApp = new Map<string, any[]>();
    for (const sh of shares) {
      const list = byApp.get(String(sh.kpr_application_id)) || [];
      list.push(sh);
      byApp.set(String(sh.kpr_application_id), list);
    }

    return apps.map((a) => ({
      ...a,
      documents: byApp.get(String(a.id)) || [],
    }));
  });
}

export async function viewBankSignedDocument(params: {
  signedToken: string;
  bankId: string;
  bankName: string;
  actorEmail: string;
  actorRole: string;
  ipAddress?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  document?: {
    docType: string;
    fileName: string;
    fileDataUrl: string | null;
    watermarkText: string;
    expiresAt: string;
  };
}> {
  const rows = await sql`
    SELECT s.*, vd.file_name, vd.file_data_url, vd.expires_at AS doc_expires_at, b.status AS booking_status
    FROM sales_os.kpr_document_shares s
    JOIN sales_os.vault_documents vd ON vd.id = s.vault_document_id
    JOIN sales_os.kpr_applications ka ON ka.id = s.kpr_application_id
    JOIN sales_os.banks bank ON bank.id = ka.bank_id
    JOIN sales_os.bookings b ON b.id = ka.booking_id
    WHERE s.signed_token = ${params.signedToken}
      AND s.bank_id = ${params.bankId}::uuid
      AND bank.id = s.bank_id
      AND bank.verification_status = 'VERIFIED'
      AND ka.customer_consent_at IS NOT NULL
      AND ka.status NOT IN ('DITUTUP', 'DITOLAK')
      AND s.consent_at IS NOT NULL
      AND s.revoked_at IS NULL
      AND s.expires_at > NOW()
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) {
    return { ok: false, error: 'Tautan dokumen tidak valid, belum disetujui pembeli, atau sudah kedaluwarsa.' };
  }
  if (row.booking_status === 'CANCELLED') {
    return { ok: false, error: 'Akses dokumen ditutup karena pesanan dibatalkan.' };
  }
  if (row.doc_expires_at && new Date(row.doc_expires_at).getTime() < Date.now()) {
    return { ok: false, error: 'Masa berlaku dokumen telah berakhir.' };
  }

  await sql`
    INSERT INTO sales_os.bank_access_audit_logs (
      bank_id, tenant_id, kpr_application_id, vault_document_id, actor_email, actor_role, action, ip_address, details
    ) VALUES (
      ${params.bankId}::uuid, ${row.tenant_id}, ${row.kpr_application_id}::uuid, ${row.vault_document_id}::uuid,
      ${params.actorEmail}, ${params.actorRole}, 'BANK_VIEW_DOCUMENT', ${params.ipAddress || null},
      ${sql.json({ docType: row.doc_type, fileName: row.file_name })}
    )
  `;

  const accessDate = new Date().toISOString().slice(0, 10);
  return {
    ok: true,
    document: {
      docType: String(row.doc_type),
      fileName: String(row.file_name),
      fileDataUrl: row.file_data_url ? String(row.file_data_url) : null,
      watermarkText: `${params.bankName} · Akses ${accessDate}`,
      expiresAt: String(row.expires_at),
    },
  };
}

export async function reviewBankDocumentShare(params: {
  bankId: string;
  shareId: string;
  decision: 'DITERIMA' | 'DITOLAK' | 'MINTA_REVISI';
  notes: string;
  actorEmail: string;
  actorRole: string;
}): Promise<{ ok: boolean; error?: string; review?: any }> {
  if (!['DITERIMA', 'DITOLAK', 'MINTA_REVISI'].includes(params.decision)) {
    return { ok: false, error: 'Keputusan review tidak valid.' };
  }
  const result = await sql.begin(async (tx) => {
  const shareRows = await tx`
    SELECT s.*, ka.booking_id, ka.applicant_name
    FROM sales_os.kpr_document_shares s
    JOIN sales_os.kpr_applications ka ON ka.id = s.kpr_application_id
    JOIN sales_os.banks bank ON bank.id = ka.bank_id
    JOIN sales_os.bookings booking ON booking.id = ka.booking_id
    JOIN sales_os.vault_documents vd ON vd.id = s.vault_document_id
    WHERE s.id = ${params.shareId}::uuid
      AND s.bank_id = ${params.bankId}::uuid
      AND ka.bank_id = ${params.bankId}::uuid
      AND s.tenant_id = ka.tenant_id
      AND bank.verification_status = 'VERIFIED'
      AND ka.customer_consent_at IS NOT NULL
      AND ka.status NOT IN ('DITUTUP', 'DITOLAK')
      AND booking.status <> 'CANCELLED'
      AND s.consent_at IS NOT NULL
      AND s.revoked_at IS NULL
      AND s.expires_at > NOW()
      AND (vd.expires_at IS NULL OR vd.expires_at >= CURRENT_DATE)
    LIMIT 1
    FOR UPDATE OF bank, ka, booking, s, vd
  `;
  const share = shareRows[0];
  if (!share) {
    return { ok: false, error: 'Dokumen pengajuan tidak ditemukan untuk bank ini.' };
  }
  const eligible = await tx`
    SELECT 1
    FROM sales_os.kpr_document_shares s
    JOIN sales_os.kpr_applications ka ON ka.id = s.kpr_application_id
    JOIN sales_os.banks bank ON bank.id = ka.bank_id
    JOIN sales_os.bookings booking ON booking.id = ka.booking_id
    JOIN sales_os.vault_documents vd ON vd.id = s.vault_document_id
    WHERE s.id = ${params.shareId}::uuid
      AND s.bank_id = ${params.bankId}::uuid AND ka.bank_id = ${params.bankId}::uuid
      AND s.tenant_id = ka.tenant_id
      AND bank.verification_status = 'VERIFIED'
      AND ka.customer_consent_at IS NOT NULL AND ka.status NOT IN ('DITUTUP', 'DITOLAK')
      AND booking.status <> 'CANCELLED'
      AND s.consent_at IS NOT NULL AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp()
      AND (vd.expires_at IS NULL OR vd.expires_at >= CURRENT_DATE)
  `;
  if (!eligible[0]) {
    return { ok: false, error: 'Dokumen pengajuan tidak ditemukan untuk bank ini.' };
  }
  if (params.decision !== 'DITERIMA' && !params.notes.trim()) {
    return { ok: false, error: 'Catatan wajib diisi saat menolak atau meminta revisi dokumen.' };
  }

  const revRows = await tx`
    INSERT INTO sales_os.kpr_document_reviews (
      share_id, kpr_application_id, bank_id, bank_user_email, decision, notes
    ) VALUES (
      ${params.shareId}::uuid, ${share.kpr_application_id}::uuid, ${params.bankId}::uuid,
      ${params.actorEmail}, ${params.decision}, ${params.notes.trim()}
    )
    RETURNING *
  `;

  if (params.decision === 'MINTA_REVISI' || params.decision === 'DITOLAK') {
    await tx`
      UPDATE sales_os.kpr_applications
      SET status = CASE WHEN ${params.decision} = 'MINTA_REVISI' THEN 'PERLU_REVISI' ELSE status END,
          updated_at = NOW()
      WHERE id = ${share.kpr_application_id}::uuid
    `;
  } else {
    await tx`
      UPDATE sales_os.kpr_applications
      SET status = CASE WHEN status = 'DIAJUKAN' THEN 'DALAM_REVIEW_BANK' ELSE status END,
          updated_at = NOW()
      WHERE id = ${share.kpr_application_id}::uuid
    `;
  }

  await tx`
    INSERT INTO sales_os.bank_access_audit_logs (
      bank_id, tenant_id, kpr_application_id, vault_document_id, actor_email, actor_role, action, details
    ) VALUES (
      ${params.bankId}::uuid, ${share.tenant_id}, ${share.kpr_application_id}::uuid, ${share.vault_document_id}::uuid,
      ${params.actorEmail}, ${params.actorRole}, ${`BANK_DOC_${params.decision}`},
      ${tx.json({ docType: share.doc_type, notes: params.notes.trim() })}
    )
  `;

  return { ok: true, review: revRows[0], share };
  });

  if (!result.ok || !result.share) return result;
  const share = result.share;
  if (params.decision === 'MINTA_REVISI' || params.decision === 'DITOLAK') {
    const linkRows = await sql`
      SELECT customer_id FROM sales_os.customer_links
      WHERE booking_id = ${share.booking_id}::uuid AND consent_at IS NOT NULL AND revoked_at IS NULL
      LIMIT 1
    `;
    if (linkRows[0]) {
      await sql`
        INSERT INTO sales_os.reminders (
          tenant_id, booking_id, customer_id, reminder_type, title, message
        ) VALUES (
          ${share.tenant_id}, ${share.booking_id}::uuid, ${linkRows[0].customer_id}::uuid,
          ${`KPR_DOC_${params.decision}_${share.doc_type}`},
          ${`Dokumen KPR ${share.doc_type} ${params.decision === 'MINTA_REVISI' ? 'Perlu Revisi' : 'Ditolak'}`},
          ${params.notes.trim()}
        )
        ON CONFLICT (booking_id, schedule_id, reminder_type) DO NOTHING
      `.catch(() => {});
    }
  }
  return { ok: true, review: result.review };
}

export const DEFAULT_BANK_STAGES = [
  'Verifikasi Dokumen',
  'Analisis Kredit',
  'Survei',
  'Keputusan / SP3K',
  'Akad',
  'Pencairan',
];

export const MAX_BANK_STAFF_PER_BANK = 3;

export async function updateBankApplicationStage(params: {
  bankId: string;
  applicationId: string;
  bankStage: string;
  status?: 'DALAM_REVIEW_BANK' | 'PERLU_REVISI' | 'DISETUJUI' | 'DITOLAK' | 'DITUTUP';
  rejectionReason?: string;
  actorEmail: string;
  actorRole: string;
}): Promise<{ ok: boolean; error?: string; application?: any }> {
  const stage = params.bankStage.trim();
  if (!stage) {
    return { ok: false, error: 'Nama tahap KPR wajib diisi.' };
  }
  const allowedStatuses = ['DALAM_REVIEW_BANK', 'PERLU_REVISI', 'DISETUJUI', 'DITOLAK', 'DITUTUP'];
  if (params.status && !allowedStatuses.includes(params.status)) {
    return { ok: false, error: 'Status pengajuan bank tidak valid.' };
  }

  const app = await sql.begin(async (tx) => {
    const eligible = await tx`
      SELECT ka.id
      FROM sales_os.kpr_applications ka
      JOIN sales_os.banks bank ON bank.id = ka.bank_id
      JOIN sales_os.bookings booking ON booking.id = ka.booking_id
      WHERE ka.id = ${params.applicationId}::uuid
        AND ka.bank_id = ${params.bankId}::uuid
        AND ka.customer_consent_at IS NOT NULL
        AND ka.status NOT IN ('DITUTUP', 'DITOLAK')
        AND bank.verification_status = 'VERIFIED'
        AND booking.status <> 'CANCELLED'
      FOR UPDATE OF bank, ka, booking
    `;
    if (!eligible[0]) return null;

    const rows = await tx`
    UPDATE sales_os.kpr_applications
    SET bank_stage = ${stage},
        bank_stage_updated_by = ${params.actorEmail},
        bank_stage_updated_at = NOW(),
        status = COALESCE(${params.status || null}, status),
        bank_rejection_reason = CASE
          WHEN ${params.status || null} = 'DITOLAK' THEN ${params.rejectionReason?.trim() || 'Ditolak oleh bank'}
          ELSE bank_rejection_reason
        END,
        updated_at = NOW()
    WHERE id = ${params.applicationId}::uuid
      AND bank_id = ${params.bankId}::uuid
      AND customer_consent_at IS NOT NULL
      AND status NOT IN ('DITUTUP', 'DITOLAK')
      AND EXISTS (
        SELECT 1 FROM sales_os.banks b
        WHERE b.id = bank_id AND b.verification_status = 'VERIFIED'
      )
      AND EXISTS (
        SELECT 1 FROM sales_os.bookings b
        WHERE b.id = booking_id AND b.status <> 'CANCELLED'
      )
    RETURNING *
  `;
    const updated = rows[0];
    if (!updated) return null;

    if (params.status === 'DITOLAK' || params.status === 'DITUTUP') {
      await tx`
        UPDATE sales_os.kpr_document_shares
        SET revoked_at = NOW()
        WHERE kpr_application_id = ${updated.id}::uuid
      `;
    }

    await tx`
      INSERT INTO sales_os.bank_access_audit_logs (
        bank_id, tenant_id, kpr_application_id, actor_email, actor_role, action, details
      ) VALUES (
        ${params.bankId}::uuid, ${updated.tenant_id}, ${updated.id}::uuid,
        ${params.actorEmail}, ${params.actorRole}, 'BANK_STAGE_UPDATED',
        ${tx.json({ bankStage: stage, status: updated.status })}
      )
    `;
    return updated;
  });
  if (!app) {
    return { ok: false, error: 'Pengajuan tidak ditemukan untuk bank ini.' };
  }

  // Kirim notifikasi in-app ke pembeli bila terhubung
  const linkRows = await sql`
    SELECT customer_id FROM sales_os.customer_links
    WHERE booking_id = ${app.booking_id}::uuid AND consent_at IS NOT NULL AND revoked_at IS NULL
    LIMIT 1
  `;
  if (linkRows[0]) {
    await sql`
      INSERT INTO sales_os.reminders (
        tenant_id, booking_id, customer_id, reminder_type, title, message
      ) VALUES (
        ${app.tenant_id}, ${app.booking_id}::uuid, ${linkRows[0].customer_id}::uuid,
        ${`KPR_STAGE_${app.id}_${Date.now()}`},
        ${`Pembaruan Tahap KPR: ${stage}`},
        ${`Pengajuan KPR unit ${app.unit_code} kini berada pada tahap "${stage}" (${app.status}).`}
      )
      ON CONFLICT (booking_id, schedule_id, reminder_type) DO NOTHING
    `.catch(() => {});
  }

  return { ok: true, application: app };
}

export async function getBankSettingsAndSummary(bankId: string): Promise<any> {
  const [bankRows, summaryRows, stageRows, pendingReviewRows, blocks] = await Promise.all([
    sql`
      SELECT id, bank_code, name, bank_type, service_areas, kpr_products,
             required_doc_types, bank_stages, avg_response_hours,
             is_accepting_submissions, verification_status, official_contact
      FROM sales_os.banks
      WHERE id = ${bankId}::uuid
      LIMIT 1
    `,
    sql`
      SELECT
        COUNT(*)::int AS total_apps,
        ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(bank_stage_updated_at, NOW()) - submitted_at)) / 3600))::int AS avg_process_hours
      FROM sales_os.kpr_applications
      WHERE bank_id = ${bankId}::uuid AND customer_consent_at IS NOT NULL
    `,
    sql`
      SELECT bank_stage, COUNT(*)::int AS cnt
      FROM sales_os.kpr_applications
      WHERE bank_id = ${bankId}::uuid AND customer_consent_at IS NOT NULL
      GROUP BY bank_stage
    `,
    sql`
      SELECT COUNT(*)::int AS cnt
      FROM sales_os.kpr_document_shares s
      WHERE s.bank_id = ${bankId}::uuid
        AND s.consent_at IS NOT NULL
        AND s.revoked_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM sales_os.kpr_document_reviews r WHERE r.share_id = s.id)
    `,
    sql`
      SELECT btb.id, btb.tenant_id, t.company_name, btb.reason, btb.blocked_by, btb.created_at
      FROM sales_os.bank_tenant_blocks btb
      LEFT JOIN sales_os.tenants t ON t.tenant_id = btb.tenant_id
      WHERE btb.bank_id = ${bankId}::uuid
      ORDER BY btb.created_at DESC
    `,
  ]);

  return {
    settings: bankRows[0] || null,
    summary: {
      totalApplications: Number(summaryRows[0]?.total_apps || 0),
      avgProcessHours: Number(summaryRows[0]?.avg_process_hours || 0),
      docsPendingReview: Number(pendingReviewRows[0]?.cnt || 0),
      byStage: stageRows,
    },
    blockedTenants: blocks,
  };
}

export async function updateBankSettings(params: {
  bankId: string;
  isAcceptingSubmissions?: boolean;
  serviceAreas?: string[];
  requiredDocTypes?: string[];
  bankStages?: string[];
}): Promise<{ ok: boolean; settings?: any }> {
  const existing = await sql`SELECT * FROM sales_os.banks WHERE id = ${params.bankId}::uuid LIMIT 1`;
  if (!existing[0]) return { ok: false };

  const cur = existing[0];
  const nextAccepting = params.isAcceptingSubmissions ?? cur.is_accepting_submissions;
  const nextAreas = params.serviceAreas ?? cur.service_areas;
  const nextDocs = params.requiredDocTypes ?? cur.required_doc_types;
  const nextStages = params.bankStages ?? cur.bank_stages ?? DEFAULT_BANK_STAGES;

  const updated = await sql`
    UPDATE sales_os.banks
    SET is_accepting_submissions = ${Boolean(nextAccepting)},
        service_areas = ${sql.json(nextAreas)},
        required_doc_types = ${sql.json(nextDocs)},
        bank_stages = ${sql.json(nextStages)},
        updated_at = NOW()
    WHERE id = ${params.bankId}::uuid
    RETURNING *
  `;
  return { ok: true, settings: updated[0] };
}

export async function listBankStaff(bankId: string): Promise<any[]> {
  return await sql`
    SELECT bu.id, bu.user_email, bu.role, bu.is_active, bu.created_at, au.name
    FROM sales_os.bank_users bu
    LEFT JOIN sales_os.app_users au ON LOWER(au.email) = LOWER(bu.user_email)
    WHERE bu.bank_id = ${bankId}::uuid
    ORDER BY bu.role ASC, bu.created_at ASC
  `;
}

export async function addBankStaff(params: {
  bankId: string;
  name: string;
  email: string;
  password: string;
}): Promise<{ ok: boolean; error?: string; staff?: any }> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail || !params.name.trim() || !params.password) {
    return { ok: false, error: 'Nama, email, dan kata sandi staf bank wajib diisi.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Format email staf bank tidak valid.' };
  }
  if (params.password.length < 8) {
    return { ok: false, error: 'Kata sandi staf bank minimal 8 karakter.' };
  }

  try {
    return await sql.begin(async (tx) => {
      await tx`LOCK TABLE sales_os.app_users, sales_os.bank_users IN SHARE ROW EXCLUSIVE MODE`;
      await tx`SELECT id FROM sales_os.banks WHERE id = ${params.bankId}::uuid FOR UPDATE`;
      const countRows = await tx`
        SELECT COUNT(*)::int AS cnt FROM sales_os.bank_users
        WHERE bank_id = ${params.bankId}::uuid AND role = 'BANK_STAFF' AND is_active = TRUE
      `;
      if (Number(countRows[0]?.cnt || 0) >= MAX_BANK_STAFF_PER_BANK) {
        throw new BankAccountConflict(`Batas maksimal ${MAX_BANK_STAFF_PER_BANK} akun BANK_STAFF aktif per bank telah tercapai.`);
      }
      const existing = await tx`
        SELECT 1 FROM sales_os.app_users WHERE LOWER(email) = ${cleanEmail}
        UNION ALL
        SELECT 1 FROM sales_os.bank_users WHERE LOWER(user_email) = ${cleanEmail}
        LIMIT 1
      `;
      if (existing[0]) throw new BankAccountConflict('Email tersebut sudah terdaftar.');

      const users = await tx`
        INSERT INTO sales_os.app_users (email, name, role, tenant_id, project_id, password_hash, is_active)
        VALUES (${cleanEmail}, ${params.name.trim()}, 'BANK_STAFF', 'platform_banks', 'global', ${hashPassword(params.password)}, TRUE)
        ON CONFLICT (email) DO NOTHING
        RETURNING email
      `;
      if (!users[0]) throw new BankAccountConflict('Email tersebut sudah terdaftar.');

      const rows = await tx`
        INSERT INTO sales_os.bank_users (bank_id, user_email, role, is_active)
        VALUES (${params.bankId}::uuid, ${cleanEmail}, 'BANK_STAFF', TRUE)
        ON CONFLICT (user_email) DO NOTHING
        RETURNING *
      `;
      if (!rows[0]) throw new BankAccountConflict('Email tersebut sudah terdaftar pada akun bank.');
      return { ok: true, staff: rows[0] };
    });
  } catch (error) {
    if (error instanceof BankAccountConflict) return { ok: false, error: error.message };
    throw error;
  }
}

export async function blockTenantByBank(params: {
  bankId: string;
  tenantId: string;
  reason: string;
  actorEmail: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!params.tenantId.trim() || !params.reason.trim()) {
    return { ok: false, error: 'tenantId dan alasan pemblokiran wajib diisi.' };
  }
  await sql`
    INSERT INTO sales_os.bank_tenant_blocks (bank_id, tenant_id, reason, blocked_by)
    VALUES (${params.bankId}::uuid, ${params.tenantId.trim()}, ${params.reason.trim()}, ${params.actorEmail})
    ON CONFLICT (bank_id, tenant_id) DO UPDATE SET
      reason = EXCLUDED.reason,
      blocked_by = EXCLUDED.blocked_by,
      created_at = NOW()
  `;
  await sql`
    INSERT INTO sales_os.bank_access_audit_logs (
      bank_id, tenant_id, actor_email, actor_role, action, details
    ) VALUES (
      ${params.bankId}::uuid, ${params.tenantId.trim()}, ${params.actorEmail}, 'BANK_ADMIN', 'BANK_BLOCKED_TENANT',
      ${sql.json({ reason: params.reason.trim() })}
    )
  `;
  return { ok: true };
}

export async function unblockTenantByBank(bankId: string, tenantId: string, actorEmail: string): Promise<void> {
  await sql`
    DELETE FROM sales_os.bank_tenant_blocks
    WHERE bank_id = ${bankId}::uuid AND tenant_id = ${tenantId}
  `;
  await sql`
    INSERT INTO sales_os.bank_access_audit_logs (
      bank_id, tenant_id, actor_email, actor_role, action, details
    ) VALUES (
      ${bankId}::uuid, ${tenantId}, ${actorEmail}, 'BANK_ADMIN', 'BANK_UNBLOCKED_TENANT', '{}'::jsonb
    )
  `;
}

/**
 * Metrik agregat lintas tenant untuk Admin Platform (SUPERADMIN_TI) tanpa membuka dokumen pribadi.
 */
export async function getPlatformKprOverview(): Promise<any> {
  const [aggRows, blocks, recentApps] = await Promise.all([
    sql`
      SELECT status, COUNT(*)::int AS cnt
      FROM sales_os.kpr_applications
      GROUP BY status
    `,
    sql`
      SELECT btb.id, btb.bank_id, bk.name AS bank_name, btb.tenant_id, t.company_name AS developer_name,
             btb.reason, btb.blocked_by, btb.created_at
      FROM sales_os.bank_tenant_blocks btb
      JOIN sales_os.banks bk ON bk.id = btb.bank_id
      LEFT JOIN sales_os.tenants t ON t.tenant_id = btb.tenant_id
      ORDER BY btb.created_at DESC
    `,
    sql`
      SELECT ka.id, ka.tenant_id, t.company_name AS developer_name, bk.name AS bank_name,
             ka.unit_code, ka.status, ka.bank_stage, ka.overwritten_by, ka.overwritten_at, ka.submitted_at
      FROM sales_os.kpr_applications ka
      JOIN sales_os.banks bk ON bk.id = ka.bank_id
      LEFT JOIN sales_os.tenants t ON t.tenant_id = ka.tenant_id
      ORDER BY ka.submitted_at DESC
      LIMIT 30
    `,
  ]);

  return {
    aggregateByStatus: aggRows,
    tenantBlocks: blocks,
    recentApplications: recentApps,
  };
}

/**
 * Overwrite sementara oleh Superadmin TI selama belum ada bank yang memakai sistem secara langsung.
 */
export async function overwriteKprApplicationByPlatformAdmin(params: {
  applicationId: string;
  bankStage: string;
  status: string;
  note: string;
  actorEmail: string;
  actorRole: string;
}): Promise<{ ok: boolean; error?: string; application?: any }> {
  const rows = await sql`
    UPDATE sales_os.kpr_applications
    SET bank_stage = ${params.bankStage.trim()},
        status = ${params.status},
        overwritten_by = ${params.actorEmail},
        overwritten_at = NOW(),
        overwrite_note = ${params.note.trim() || 'Overwrite sementara oleh Superadmin TI'},
        updated_at = NOW()
    WHERE id = ${params.applicationId}::uuid
    RETURNING *
  `;
  if (!rows[0]) {
    return { ok: false, error: 'Pengajuan KPR tidak ditemukan.' };
  }
  await sql`
    INSERT INTO sales_os.bank_access_audit_logs (
      bank_id, tenant_id, kpr_application_id, actor_email, actor_role, action, details
    ) VALUES (
      ${rows[0].bank_id}::uuid, ${rows[0].tenant_id}, ${rows[0].id}::uuid,
      ${params.actorEmail}, ${params.actorRole}, 'PLATFORM_TEMP_OVERWRITE',
      ${sql.json({ bankStage: params.bankStage, status: params.status, note: params.note })}
    )
  `;
  return { ok: true, application: rows[0] };
}
