import crypto from 'node:crypto';
import type http from 'node:http';
import { sql } from './db';
import { normalizePhoneE164 } from './booking-lifecycle';

const DEFAULT_PII_FALLBACK = 'andara-sales-os-wa-isolation-key-2026-prod';

function getPiiKey(): Buffer {
  const secret = process.env.PII_ENCRYPTION_SECRET || process.env.WA_ENCRYPTION_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || secret === DEFAULT_PII_FALLBACK)) {
    throw new Error('PII_ENCRYPTION_SECRET atau WA_ENCRYPTION_SECRET wajib dikonfigurasi pada mode produksi.');
  }
  return crypto.createHash('sha256').update(secret || DEFAULT_PII_FALLBACK).digest();
}

export function encryptPiiText(plainText: string): string {
  const clean = String(plainText || '').trim();
  if (!clean) return '';
  const iv = crypto.randomBytes(12);
  const key = getPiiKey();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptPiiText(cipherPayload: string): string {
  if (!cipherPayload) return '';
  const parts = cipherPayload.split('.');
  if (parts.length !== 3) return '';
  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  if (iv.length !== 12 || tag.length !== 16) return '';
  const key = getPiiKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function hashPhoneE164(phoneE164: string): string {
  return crypto.createHash('sha256').update(phoneE164).digest('hex');
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// Rate limit in-memory per IP + nomor HP dan global per IP untuk cegah enumerasi nomor HP
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkCustomerRateLimit(key: string, maxAttempts = 10): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  if (loginAttempts.size > 10_000) {
    for (const [k, v] of loginAttempts.entries()) {
      if (v.resetAt <= now) loginAttempts.delete(k);
    }
  }
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return { allowed: true };
  }
  if (entry.count >= maxAttempts) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { allowed: true };
}

export async function logoutCustomerSession(req: http.IncomingMessage): Promise<void> {
  const authHeader = String(req.headers.authorization || '').trim();
  if (!authHeader.toLowerCase().startsWith('bearer ')) return;
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  await sql`DELETE FROM sales_os.customer_sessions WHERE token_hash = ${tokenHash}`.catch(() => {});
}

/**
 * Sinkronkan tautan pending (consent_at NULL) untuk semua booking aktif
 * yang memiliki nomor HP E.164 cocok, tanpa mencampur data antar tenant.
 */
export async function syncCustomerLinksForAccount(customerId: string, phoneE164: string): Promise<void> {
  const bookings = await sql`
    SELECT id, tenant_id, project_id, lead_id
    FROM sales_os.bookings
    WHERE buyer_phone_e164 = ${phoneE164}
      AND status <> 'CANCELLED'
  `;
  for (const b of bookings) {
    await sql`
      INSERT INTO sales_os.customer_links (
        customer_id, tenant_id, project_id, lead_id, booking_id, consent_version
      ) VALUES (
        ${customerId}::uuid, ${b.tenant_id}, ${b.project_id}, ${b.lead_id}, ${b.id}::uuid, 'v1.0-uupdp'
      )
      ON CONFLICT (customer_id, tenant_id, lead_id) DO UPDATE SET
        booking_id = EXCLUDED.booking_id,
        project_id = EXCLUDED.project_id,
        updated_at = NOW()
    `;
  }
}

/**
 * Login pelanggan menggunakan nomor telepon (tanpa OTP untuk sementara sesuai keputusan user).
 */
export async function loginCustomerByPhone(params: {
  phoneRaw: string;
  ipAddress?: string;
  userAgent?: string;
}): Promise<
  | { ok: true; token: string; customer: { id: string; phoneE164: string; displayName: string } }
  | { ok: false; statusCode: number; error: string }
> {
  if (
    process.env.NODE_ENV === 'production' &&
    String(process.env.ALLOW_PASSWORDLESS_CUSTOMER_LOGIN || '').toLowerCase() !== 'true'
  ) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Login pelanggan tanpa OTP dinonaktifkan pada mode produksi. Wajib verifikasi OTP.',
    };
  }
  const phoneE164 = normalizePhoneE164(params.phoneRaw);
  if (!phoneE164 || phoneE164.length < 10) {
    return { ok: false, statusCode: 400, error: 'Nomor telepon tidak valid. Gunakan format 08... atau +628...' };
  }

  const ipKey = `ip:${params.ipAddress || 'local'}`;
  const ipRate = checkCustomerRateLimit(ipKey, 20);
  if (!ipRate.allowed) {
    return {
      ok: false,
      statusCode: 429,
      error: `Terlalu banyak percobaan login dari alamat ini. Coba lagi dalam ${ipRate.retryAfterSec || 60} detik.`,
    };
  }
  const rateKey = `phone:${params.ipAddress || 'local'}:${phoneE164}`;
  const rate = checkCustomerRateLimit(rateKey, 8);
  if (!rate.allowed) {
    return {
      ok: false,
      statusCode: 429,
      error: `Terlalu banyak percobaan login. Coba lagi dalam ${rate.retryAfterSec || 60} detik.`,
    };
  }

  const phoneHash = hashPhoneE164(phoneE164);

  // Cari apakah ada booking terbit dengan nomor HP ini
  const matchingBookings = await sql`
    SELECT id, tenant_id, project_id, lead_id, buyer_name
    FROM sales_os.bookings
    WHERE buyer_phone_e164 = ${phoneE164}
    ORDER BY issued_at DESC
  `;

  if (matchingBookings.length === 0) {
    return {
      ok: false,
      statusCode: 404,
      error: 'Nomor telepon belum terdaftar pada dokumen pemesanan yang terbit.',
    };
  }

  const displayName = String(matchingBookings[0]?.buyer_name || 'Calon Pembeli').trim();

  const accountRows = await sql`
    INSERT INTO sales_os.customer_accounts (
      phone_e164, phone_hash, display_name, last_login_at
    ) VALUES (
      ${phoneE164}, ${phoneHash}, ${displayName}, NOW()
    )
    ON CONFLICT (phone_e164) DO UPDATE SET
      display_name = COALESCE(NULLIF(sales_os.customer_accounts.display_name, ''), EXCLUDED.display_name),
      last_login_at = NOW(),
      updated_at = NOW()
    RETURNING id, phone_e164, display_name
  `;
  const account = accountRows[0];
  const customerId = String(account.id);

  await syncCustomerLinksForAccount(customerId, phoneE164);

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await sql`
    INSERT INTO sales_os.customer_sessions (
      customer_id, token_hash, expires_at, ip_address, user_agent
    ) VALUES (
      ${customerId}::uuid, ${tokenHash}, ${expiresAt}, ${params.ipAddress || null}, ${params.userAgent || null}
    )
  `;

  return {
    ok: true,
    token: rawToken,
    customer: {
      id: customerId,
      phoneE164: String(account.phone_e164),
      displayName: String(account.display_name || displayName),
    },
  };
}

export async function getCustomerFromRequest(
  req: http.IncomingMessage
): Promise<{ id: string; phoneE164: string; displayName: string } | null> {
  const auth = String(req.headers.authorization || '');
  if (!auth.startsWith('Bearer ')) return null;
  const rawToken = auth.slice(7).trim();
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);

  const rows = await sql`
    SELECT ca.id, ca.phone_e164, ca.display_name
    FROM sales_os.customer_sessions cs
    JOIN sales_os.customer_accounts ca ON ca.id = cs.customer_id
    WHERE cs.token_hash = ${tokenHash}
      AND cs.revoked_at IS NULL
      AND cs.expires_at > NOW()
    LIMIT 1
  `;
  if (!rows[0]) return null;
  return {
    id: String(rows[0].id),
    phoneE164: String(rows[0].phone_e164),
    displayName: String(rows[0].display_name || ''),
  };
}

export async function listCustomerLinks(customerId: string): Promise<any[]> {
  return await sql`
    SELECT
      cl.id,
      cl.tenant_id,
      cl.project_id,
      cl.lead_id,
      cl.booking_id,
      cl.consent_at,
      cl.consent_version,
      cl.revoked_at,
      cl.disputed_wrong_owner_at,
      cl.dispute_note,
      t.company_name AS developer_name,
      pr.project_name,
      b.document_number,
      b.unit_code,
      b.payment_method,
      b.price_snapshot_idr,
      b.status AS booking_status
    FROM sales_os.customer_links cl
    LEFT JOIN sales_os.tenants t ON t.tenant_id = cl.tenant_id
    LEFT JOIN sales_os.projects_registry pr
      ON pr.tenant_id = cl.tenant_id AND pr.project_id = cl.project_id
    LEFT JOIN sales_os.bookings b ON b.id = cl.booking_id
    WHERE cl.customer_id = ${customerId}::uuid
    ORDER BY cl.created_at DESC
  `;
}

export async function updateCustomerLinkConsent(params: {
  customerId: string;
  linkId: string;
  action: 'CONSENT' | 'REVOKE' | 'WRONG_OWNER';
  note?: string;
}): Promise<{ ok: boolean; link?: any; error?: string }> {
  const rows = await sql`
    SELECT * FROM sales_os.customer_links
    WHERE id = ${params.linkId}::uuid AND customer_id = ${params.customerId}::uuid
    LIMIT 1
  `;
  if (!rows[0]) {
    return { ok: false, error: 'Tautan tidak ditemukan.' };
  }

  let updated;
  if (params.action === 'CONSENT') {
    updated = await sql`
      UPDATE sales_os.customer_links
      SET consent_at = NOW(),
          revoked_at = NULL,
          disputed_wrong_owner_at = NULL,
          dispute_note = NULL,
          updated_at = NOW()
      WHERE id = ${params.linkId}::uuid AND customer_id = ${params.customerId}::uuid
      RETURNING *
    `;
  } else if (params.action === 'REVOKE') {
    updated = await sql`
      UPDATE sales_os.customer_links
      SET revoked_at = NOW(), updated_at = NOW()
      WHERE id = ${params.linkId}::uuid AND customer_id = ${params.customerId}::uuid
      RETURNING *
    `;
    const bookingId = updated[0]?.booking_id ? String(updated[0].booking_id) : null;
    if (bookingId) {
      await sql`
        UPDATE sales_os.kpr_document_shares
        SET revoked_at = NOW()
        WHERE kpr_application_id IN (
          SELECT id FROM sales_os.kpr_applications WHERE booking_id = ${bookingId}::uuid
        ) AND revoked_at IS NULL
      `.catch(() => {});
      await sql`
        UPDATE sales_os.kpr_applications
        SET customer_consent_at = NULL, updated_at = NOW()
        WHERE booking_id = ${bookingId}::uuid
      `.catch(() => {});
    }
  } else {
    updated = await sql`
      UPDATE sales_os.customer_links
      SET disputed_wrong_owner_at = NOW(),
          revoked_at = NOW(),
          dispute_note = ${String(params.note || 'Nomor telepon bukan milik pengguna ini').trim()},
          updated_at = NOW()
      WHERE id = ${params.linkId}::uuid AND customer_id = ${params.customerId}::uuid
      RETURNING *
    `;
    const bookingId = updated[0]?.booking_id ? String(updated[0].booking_id) : null;
    if (bookingId) {
      await sql`
        UPDATE sales_os.kpr_document_shares
        SET revoked_at = NOW()
        WHERE kpr_application_id IN (
          SELECT id FROM sales_os.kpr_applications WHERE booking_id = ${bookingId}::uuid
        ) AND revoked_at IS NULL
      `.catch(() => {});
      await sql`
        UPDATE sales_os.kpr_applications
        SET customer_consent_at = NULL, updated_at = NOW()
        WHERE booking_id = ${bookingId}::uuid
      `.catch(() => {});
    }
  }

  return { ok: true, link: updated[0] };
}

/**
 * Mengambil data booking & jadwal pembayaran milik pelanggan yang sudah disetujui tautannya.
 * Men-set konteks RLS `app.current_customer_id` di dalam transaksi DB.
 */
export async function getCustomerConsentedBookings(customerId: string): Promise<any[]> {
  return await sql.begin(async (tx) => {
    await tx.unsafe(`SELECT set_config('app.current_customer_id', $1, true)`, [customerId]);

    const bookingRows = await tx`
      SELECT
        b.id,
        b.tenant_id,
        b.project_id,
        b.document_number,
        b.unit_code,
        b.payment_method,
        b.price_snapshot_idr,
        b.buyer_name,
        b.status,
        b.issued_at,
        t.company_name AS developer_name,
        pr.project_name,
        tb.display_name AS branding_name,
        tb.logo_url AS branding_logo_url,
        tb.accent_color AS branding_accent_color,
        tb.support_phone AS branding_support_phone,
        COALESCE(tmm.canonical_milestone, 'booking') AS canonical_milestone
      FROM sales_os.bookings b
      JOIN sales_os.customer_links cl
        ON cl.booking_id = b.id
       AND cl.customer_id = ${customerId}::uuid
       AND cl.consent_at IS NOT NULL
       AND cl.revoked_at IS NULL
       AND cl.disputed_wrong_owner_at IS NULL
      LEFT JOIN sales_os.tenants t ON t.tenant_id = b.tenant_id
      LEFT JOIN sales_os.tenant_branding tb ON tb.tenant_id = b.tenant_id
      LEFT JOIN sales_os.projects_registry pr
        ON pr.tenant_id = b.tenant_id AND pr.project_id = b.project_id
      LEFT JOIN sales_os.pipeline_leads pl
        ON pl.tenant_id = b.tenant_id AND pl.id::text = b.lead_id
      LEFT JOIN sales_os.tenant_milestone_map tmm
        ON tmm.tenant_id = b.tenant_id AND tmm.tenant_stage = pl.stage
      WHERE COALESCE(tmm.canonical_milestone, 'booking') <> 'pra_booking'
      ORDER BY b.issued_at DESC
    `;

    const ids = bookingRows.map((b) => String(b.id));
    const tenantIds = Array.from(new Set(bookingRows.map((b) => String(b.tenant_id))));

    const schedules = ids.length
      ? await tx`
          SELECT id, booking_id, item_code, item_label, sequence_no, due_date,
                 amount_idr, paid_amount_idr, status, verified_at, reject_reason
          FROM sales_os.payment_schedules
          WHERE booking_id = ANY(${ids}::uuid[])
          ORDER BY sequence_no ASC, due_date ASC
        `
      : [];

    const bankAccounts = tenantIds.length
      ? await tx`
          SELECT tenant_id, project_id, bank_name, account_number, account_holder, branch
          FROM sales_os.company_bank_accounts
          WHERE tenant_id = ANY(${tenantIds})
            AND is_active = TRUE
          ORDER BY is_primary DESC, created_at ASC
        `.catch(() => [])
      : [];

    const byBooking = new Map<string, any[]>();
    for (const s of schedules) {
      const list = byBooking.get(String(s.booking_id)) || [];
      list.push(s);
      byBooking.set(String(s.booking_id), list);
    }

    const banksByTenant = new Map<string, any[]>();
    for (const ba of bankAccounts) {
      const tid = String(ba.tenant_id);
      const list = banksByTenant.get(tid) || [];
      list.push(ba);
      banksByTenant.set(tid, list);
    }

    return bookingRows.map((b) => {
      const tid = String(b.tenant_id);
      const tenantBanks = banksByTenant.get(tid) || [];
      const projectBanks = tenantBanks.filter(
        (ba) => !ba.project_id || String(ba.project_id) === String(b.project_id)
      );
      return {
        ...b,
        branding: {
          displayName: String(b.branding_name || b.developer_name || tid),
          logoUrl: String(b.branding_logo_url || ''),
          accentColor: String(b.branding_accent_color || '#B45309'),
          supportPhone: String(b.branding_support_phone || ''),
        },
        officialBankAccounts: projectBanks.length > 0 ? projectBanks : tenantBanks,
        schedules: byBooking.get(String(b.id)) || [],
      };
    });
  });
}

function escapePdfText(raw: string): string {
  return String(raw || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generator PDF 1.4 murni dari server (A4, read-only) untuk salinan dokumen pemesanan pembeli.
 */
export function generateBookingPdfBuffer(booking: {
  developerName: string;
  projectName: string;
  documentNumber: string;
  issuedAt: string;
  buyerName: string;
  unitCode: string;
  paymentMethod: string;
  priceSnapshotIdr: number;
  status: string;
  schedules: Array<{
    itemLabel: string;
    dueDate: string;
    amountIdr: number;
    status: string;
  }>;
}): Buffer {
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: booking.developerName.toUpperCase(), bold: true, size: 14 },
    { text: `Salinan Dokumen Pemesanan Unit - ${booking.projectName}`, bold: true, size: 11 },
    { text: '--------------------------------------------------------------------------', size: 10 },
    { text: `Nomor Dokumen   : ${booking.documentNumber}`, size: 10 },
    { text: `Tanggal Terbit  : ${String(booking.issuedAt || '').slice(0, 10)}`, size: 10 },
    { text: `Status Dokumen  : ${booking.status === 'CANCELLED' ? 'DIBATALKAN' : 'TERBIT RESMI (READ-ONLY)'}`, size: 10 },
    { text: `Nama Pemesan    : ${booking.buyerName || '-'}`, size: 10 },
    { text: `Unit / Kavling  : ${booking.unitCode || '-'}`, size: 10 },
    { text: `Metode Bayar    : ${booking.paymentMethod || '-'}`, size: 10 },
    { text: `Harga Snapshot  : Rp ${Math.round(Number(booking.priceSnapshotIdr || 0)).toLocaleString('id-ID')}`, bold: true, size: 10 },
    { text: ' ', size: 10 },
    { text: 'JADWAL & STATUS PEMBAYARAN', bold: true, size: 11 },
    { text: '--------------------------------------------------------------------------', size: 10 },
  ];

  for (const s of booking.schedules.slice(0, 22)) {
    const nominal = `Rp ${Math.round(Number(s.amountIdr || 0)).toLocaleString('id-ID')}`;
    lines.push({
      text: `${s.itemLabel.slice(0, 30).padEnd(30, ' ')} | ${String(s.dueDate).slice(0, 10)} | ${nominal.padStart(16, ' ')} | ${s.status}`,
      size: 9,
    });
  }

  lines.push({ text: ' ', size: 10 });
  lines.push({
    text: 'Dokumen ini dihasilkan otomatis oleh Developer Sales OS sebagai salinan baca (read-only).',
    size: 8,
  });

  const streamOps: string[] = ['BT'];
  let y = 795;
  for (const line of lines) {
    const font = line.bold ? '/F2' : '/F1';
    const size = line.size || 10;
    streamOps.push(`${font} ${size} Tf`);
    streamOps.push(`1 0 0 1 44 ${y} Tm (${escapePdfText(line.text)}) Tj`);
    y -= size + 7;
    if (y < 48) break;
  }
  streamOps.push('ET');
  const streamContent = streamOps.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

export async function getCustomerBookingPdf(
  customerId: string,
  bookingId: string
): Promise<{ ok: true; buffer: Buffer; filename: string } | { ok: false; error: string }> {
  const bookings = await getCustomerConsentedBookings(customerId);
  const found = bookings.find((b) => String(b.id) === bookingId);
  if (!found) {
    return { ok: false, error: 'Dokumen pemesanan tidak ditemukan atau tautan belum disetujui.' };
  }
  const buffer = generateBookingPdfBuffer({
    developerName: String(found.branding?.displayName || found.developer_name || found.tenant_id),
    projectName: String(found.project_name || found.project_id || '-'),
    documentNumber: String(found.document_number || '-'),
    issuedAt: String(found.issued_at || ''),
    buyerName: String(found.buyer_name || '-'),
    unitCode: String(found.unit_code || '-'),
    paymentMethod: String(found.payment_method || '-'),
    priceSnapshotIdr: Number(found.price_snapshot_idr || 0),
    status: String(found.status || 'ACTIVE'),
    schedules: (found.schedules || []).map((s: any) => ({
      itemLabel: String(s.item_label || ''),
      dueDate: String(s.due_date || ''),
      amountIdr: Number(s.amount_idr || 0),
      status: String(s.status || ''),
    })),
  });
  const safeDocNo = String(found.document_number || 'dokumen-pemesanan').replace(/[^a-zA-Z0-9_-]/g, '_');
  return { ok: true, buffer, filename: `${safeDocNo}.pdf` };
}

export async function uploadCustomerPaymentProof(params: {
  customerId: string;
  scheduleId: string;
  fileDataUrl: string;
  mimeType?: string;
  notes?: string;
}): Promise<{ ok: boolean; error?: string; schedule?: any }> {
  if (
    !params.fileDataUrl ||
    !/^data:(image\/(png|jpeg|jpg|webp)|application\/pdf);base64,/i.test(params.fileDataUrl) ||
    params.fileDataUrl.length > 7_500_000
  ) {
    return { ok: false, error: 'Lampiran harus berupa gambar (PNG/JPG/WEBP) atau PDF maksimal 5 MB.' };
  }

  return await sql.begin(async (tx) => {
    await tx.unsafe(`SELECT set_config('app.current_customer_id', $1, true)`, [params.customerId]);

    const schedRows = await tx`
      SELECT ps.*, b.tenant_id, b.status AS booking_status
      FROM sales_os.payment_schedules ps
      JOIN sales_os.bookings b ON b.id = ps.booking_id
      JOIN sales_os.customer_links cl ON cl.booking_id = b.id
        AND cl.customer_id = ${params.customerId}::uuid
        AND cl.consent_at IS NOT NULL
        AND cl.revoked_at IS NULL
        AND cl.disputed_wrong_owner_at IS NULL
      WHERE ps.id = ${params.scheduleId}::uuid
      LIMIT 1
    `;
    const sched = schedRows[0];
    if (!sched) {
      return { ok: false, error: 'Tagihan tidak ditemukan atau Anda tidak memiliki akses.' };
    }
    if (sched.booking_status === 'CANCELLED') {
      return { ok: false, error: 'Booking sudah dibatalkan.' };
    }
    if (sched.status === 'TERVERIFIKASI') {
      return { ok: false, error: 'Tagihan ini sudah terverifikasi oleh developer.' };
    }

    await tx`
      INSERT INTO sales_os.payment_proofs (
        tenant_id, schedule_id, booking_id, uploaded_by, file_data_url, mime_type, notes, status
      ) VALUES (
        ${sched.tenant_id}, ${sched.id}::uuid, ${sched.booking_id}::uuid,
        ${`customer:${params.customerId}`}, ${params.fileDataUrl},
        ${String(params.mimeType || 'image/jpeg')}, ${String(params.notes || '').trim()}, 'SUBMITTED'
      )
    `;

    // Note: pelanggan boleh mengunggah bukti, tetapi tidak bisa memverifikasi sendiri.
    // Update status jadwal ke BUKTI_DIKIRIM dilakukan di server scope transaksi.
    await tx.unsafe(`SELECT set_config('app.current_customer_id', '', true)`);
    await tx.unsafe(`SELECT set_config('app.current_tenant_id', $1, true)`, [String(sched.tenant_id)]);

    const updated = await tx`
      UPDATE sales_os.payment_schedules
      SET status = 'BUKTI_DIKIRIM',
          reject_reason = NULL,
          updated_at = NOW()
      WHERE id = ${sched.id}::uuid
      RETURNING *
    `;

    return { ok: true, schedule: updated[0] };
  });
}

export function computeReminderTypeForSchedule(
  dueDateIso: string,
  status: string,
  todayIso: string
): { type: string; title: string; message: string } | null {
  if (status === 'TERVERIFIKASI') return null;
  if (status === 'PERLU_DICEK_ULANG') {
    return {
      type: 'RECHECK_NEEDED',
      title: 'Pembayaran Perlu Dicek Ulang',
      message: 'Developer meminta pengecekan ulang bukti pembayaran Anda. Silakan unggah ulang atau hubungi admin.',
    };
  }
  const dueMs = Date.parse(`${dueDateIso.slice(0, 10)}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(dueMs) || !Number.isFinite(todayMs)) return null;
  const diffDays = Math.round((dueMs - todayMs) / (24 * 60 * 60 * 1000));

  if (diffDays < 0) {
    return {
      type: 'OVERDUE',
      title: 'Tagihan Melewati Jatuh Tempo',
      message: `Tagihan jatuh tempo pada ${dueDateIso.slice(0, 10)} (${Math.abs(diffDays)} hari lalu).`,
    };
  }
  if (diffDays <= 1) {
    return {
      type: 'DUE_H1',
      title: 'Pengingat H-1 Jatuh Tempo',
      message: `Tagihan akan jatuh tempo dalam ${diffDays === 0 ? 'hari ini' : '1 hari'} (${dueDateIso.slice(0, 10)}).`,
    };
  }
  if (diffDays <= 3) {
    return {
      type: 'DUE_H3',
      title: 'Pengingat H-3 Jatuh Tempo',
      message: `Tagihan akan jatuh tempo dalam ${diffDays} hari (${dueDateIso.slice(0, 10)}).`,
    };
  }
  if (diffDays <= 7) {
    return {
      type: 'DUE_H7',
      title: 'Pengingat H-7 Jatuh Tempo',
      message: `Tagihan akan jatuh tempo dalam ${diffDays} hari (${dueDateIso.slice(0, 10)}).`,
    };
  }
  return null;
}

export async function syncAndGetCustomerReminders(customerId: string): Promise<any[]> {
  const bookings = await getCustomerConsentedBookings(customerId);
  const todayIso = new Date().toISOString().slice(0, 10);

  for (const b of bookings) {
    if (b.status === 'CANCELLED') continue;
    for (const s of b.schedules || []) {
      const rem = computeReminderTypeForSchedule(String(s.due_date || ''), String(s.status || ''), todayIso);
      if (!rem) continue;
      const fullTitle = `${rem.title} · ${b.developer_name || b.tenant_id}`;
      const fullMsg = `${s.item_label} (${b.unit_code}): ${rem.message}`;
      await sql`
        INSERT INTO sales_os.reminders (
          tenant_id, booking_id, schedule_id, customer_id, reminder_type, title, message, due_date
        ) VALUES (
          ${b.tenant_id}, ${b.id}::uuid, ${s.id}::uuid, ${customerId}::uuid,
          ${rem.type}, ${fullTitle}, ${fullMsg}, ${String(s.due_date).slice(0, 10)}::date
        )
        ON CONFLICT (booking_id, schedule_id, reminder_type) DO NOTHING
      `;
    }
  }

  return await sql`
    SELECT id, tenant_id, booking_id, schedule_id, reminder_type, title, message, due_date, is_read, created_at
    FROM sales_os.reminders
    WHERE customer_id = ${customerId}::uuid
    ORDER BY is_read ASC, created_at DESC
    LIMIT 30
  `;
}

export async function markCustomerReminderRead(customerId: string, reminderId: string): Promise<void> {
  await sql`
    UPDATE sales_os.reminders
    SET is_read = TRUE
    WHERE id = ${reminderId}::uuid AND customer_id = ${customerId}::uuid
  `;
}
