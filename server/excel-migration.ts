import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { sql } from './db';
import { encryptText } from './crypto-util';
import {
  DEFAULT_PAYMENT_RULES,
  computePaymentScheduleRows,
  type PaymentRuleItem,
} from './booking-lifecycle';

const execFileAsync = promisify(execFile);

export type MigrationTargetType = 'units' | 'leads' | 'bookings' | 'payments';
export type DuplicateMode = 'upsert' | 'skip';

export interface StructuredSheet {
  name: string;
  headerRowIndex: number;
  headers: string[];
  rows: Record<string, string>[];
  totalRows: number;
}

export interface TargetFieldSpec {
  key: string;
  label: string;
  required?: boolean;
}

export const TARGET_FIELDS: Record<MigrationTargetType, TargetFieldSpec[]> = {
  units: [
    { key: 'unit_code', label: 'Kode / Blok Unit', required: true },
    { key: 'cluster', label: 'Cluster / Blok' },
    { key: 'unit_type', label: 'Tipe Rumah / Bangunan' },
    { key: 'lt_sqm', label: 'Luas Tanah (m2)' },
    { key: 'lb_sqm', label: 'Luas Bangunan (m2)' },
    { key: 'price_cash', label: 'Harga Cash Keras (Rp)' },
    { key: 'price_kpr', label: 'Harga KPR / Tempo (Rp)' },
    { key: 'status', label: 'Status Unit (Tersedia/Booking/Terjual)' },
  ],
  leads: [
    { key: 'full_name', label: 'Nama Konsumen / Prospek', required: true },
    { key: 'phone_wa', label: 'No. HP / WhatsApp', required: true },
    { key: 'domicile', label: 'Domisili / Alamat' },
    { key: 'source', label: 'Sumber Lead (IG/FB/Walk-in/dll)' },
    { key: 'stage', label: 'Tahap Pipeline' },
    { key: 'cluster_interest', label: 'Minat Cluster' },
    { key: 'unit_interest', label: 'Minat Unit / Blok' },
    { key: 'unit_price_idr', label: 'Estimasi Harga (Rp)' },
    { key: 'payment_scheme', label: 'Skema Bayar (KPR/Cash)' },
    { key: 'owner_se_name', label: 'Nama Sales / SE PIC' },
    { key: 'created_at', label: 'Tanggal Masuk Lead (Opsional)' },
    { key: 'sales_notes', label: 'Catatan Sales' },
  ],
  bookings: [
    { key: 'buyer_name', label: 'Nama Pemesan / Debitur', required: true },
    { key: 'buyer_phone', label: 'No. HP / WA Pemesan', required: true },
    { key: 'unit_code', label: 'Kode / Blok Unit', required: true },
    { key: 'document_number', label: 'No. SPKB / Dokumen Booking' },
    { key: 'payment_method', label: 'Metode Bayar (KPR/Cash Keras/Tempo)' },
    { key: 'price_snapshot_idr', label: 'Harga Transaksi (Rp)', required: true },
    { key: 'tenor_months', label: 'Tenor (Bulan)' },
    { key: 'issued_at', label: 'Tanggal Booking' },
    { key: 'buyer_nik', label: 'NIK KTP (Opsional)' },
    { key: 'buyer_address', label: 'Alamat KTP (Opsional)' },
  ],
  payments: [
    { key: 'unit_code', label: 'Kode / Blok Unit', required: true },
    { key: 'buyer_phone', label: 'No. HP / WA Pemesan' },
    { key: 'buyer_name', label: 'Nama Pemesan' },
    { key: 'item_label', label: 'Nama Tagihan (Booking Fee/DP/Cicilan)' },
    { key: 'amount_idr', label: 'Nominal Pembayaran (Rp)', required: true },
    { key: 'due_date', label: 'Tanggal Jatuh Tempo / Bayar' },
    { key: 'status', label: 'Status (Lunas/Terverifikasi/Menunggu)' },
  ],
};

const FIELD_SYNONYMS: Record<MigrationTargetType, Record<string, string[]>> = {
  units: {
    unit_code: ['kode unit', 'unit', 'blok', 'kavling', 'no unit', 'nomor unit', 'no rumah', 'unit code', 'kav'],
    cluster: ['cluster', 'kawasan', 'zona', 'tahap', 'proyek'],
    unit_type: ['tipe', 'type', 'tipe unit', 'model', 'spesifikasi'],
    lt_sqm: ['lt', 'luas tanah', 'tanah', 'lt m2', 'luas_tanah'],
    lb_sqm: ['lb', 'luas bangunan', 'bangunan', 'lb m2', 'luas_bangunan'],
    price_cash: ['harga cash', 'cash keras', 'harga jual', 'harga', 'price', 'otr', 'harga tunai'],
    price_kpr: ['harga kpr', 'kpr', 'cash tempo', 'harga kredit', 'plafon'],
    status: ['status', 'ketersediaan', 'ket', 'keterangan', 'kondisi'],
  },
  leads: {
    full_name: ['nama', 'nama lengkap', 'nama konsumen', 'nama pembeli', 'prospek', 'customer', 'debitur', 'lead'],
    phone_wa: ['hp', 'no hp', 'no wa', 'wa', 'whatsapp', 'telepon', 'telp', 'no telp', 'phone', 'kontak'],
    domicile: ['domisili', 'kota', 'alamat', 'asal'],
    source: ['sumber', 'source', 'channel', 'asal lead', 'iklan'],
    stage: ['tahap', 'stage', 'status', 'progres', 'pipeline'],
    cluster_interest: ['cluster', 'minat cluster'],
    unit_interest: ['unit', 'blok', 'kavling', 'minat unit', 'tipe'],
    unit_price_idr: ['harga', 'budget', 'estimasi harga', 'nilai'],
    payment_scheme: ['skema', 'cara bayar', 'metode bayar', 'pembayaran', 'kpr/cash'],
    owner_se_name: ['sales', 'se', 'marketing', 'pic', 'agent', 'sales executive'],
    created_at: ['tanggal masuk', 'tgl masuk', 'tanggal', 'tgl', 'date', 'created at', 'created_at', 'tanggal input'],
    sales_notes: ['catatan', 'notes', 'keterangan', 'follow up', 'followup'],
  },
  bookings: {
    buyer_name: ['nama', 'nama pemesan', 'nama pembeli', 'konsumen', 'debitur', 'customer'],
    buyer_phone: ['hp', 'no hp', 'no wa', 'wa', 'whatsapp', 'telepon', 'telp', 'phone'],
    unit_code: ['unit', 'kode unit', 'blok', 'kavling', 'no unit', 'nomor unit'],
    document_number: ['no spkb', 'spkb', 'no dokumen', 'nomor booking', 'no surat', 'kode booking'],
    payment_method: ['metode', 'cara bayar', 'skema', 'pembayaran', 'jenis bayar'],
    price_snapshot_idr: ['harga', 'harga jual', 'harga deal', 'harga transaksi', 'total harga', 'nilai'],
    tenor_months: ['tenor', 'jangka waktu', 'bulan', 'lama cicilan'],
    issued_at: ['tanggal', 'tgl booking', 'tgl spkb', 'tanggal booking', 'tgl transaksi'],
    buyer_nik: ['nik', 'no ktp', 'ktp'],
    buyer_address: ['alamat', 'alamat ktp', 'domisili'],
  },
  payments: {
    unit_code: ['unit', 'kode unit', 'blok', 'kavling', 'no unit'],
    buyer_phone: ['hp', 'no hp', 'no wa', 'wa', 'whatsapp', 'telepon'],
    buyer_name: ['nama', 'nama pemesan', 'konsumen', 'debitur', 'pembayar'],
    item_label: ['tagihan', 'jenis', 'keterangan', 'uraian', 'pembayaran', 'termin', 'cicilan', 'item'],
    amount_idr: ['nominal', 'jumlah', 'nilai', 'bayar', 'total', 'amount', 'uang masuk'],
    due_date: ['tanggal', 'tgl', 'jatuh tempo', 'tgl bayar', 'due date'],
    status: ['status', 'validasi', 'verifikasi', 'ket'],
  },
};

export async function runStructuredExcelExtractor(filePath: string): Promise<{
  ok: boolean;
  sheets?: StructuredSheet[];
  error?: string;
}> {
  const venvPy = path.join(process.cwd(), '.venv', 'Scripts', 'python.exe');
  const pythonBin =
    process.env.DOC_PYTHON ||
    (fs.existsSync(venvPy)
      ? venvPy
      : process.env.POSTER_PYTHON ||
        process.env.PYTHON_BIN ||
        (process.platform === 'win32' ? 'python' : 'python3'));
  const absFile = path.isAbsolute(filePath) ? filePath : path.resolve(process.cwd(), filePath);
  const scriptPath = path.join(process.cwd(), 'server', 'doc-extractor.py');

  try {
    const { stdout } = await execFileAsync(pythonBin, [scriptPath, absFile, '--structured'], {
      maxBuffer: 25 * 1024 * 1024,
      timeout: 120_000,
    });
    const lines = String(stdout || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed = JSON.parse(lines[lines.length - 1] || '{}');
    if (!parsed.ok) {
      return { ok: false, error: parsed.error || 'Gagal mengekstrak file spreadsheet.' };
    }
    return { ok: true, sheets: Array.isArray(parsed.sheets) ? parsed.sheets : [] };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menjalankan parser Excel/CSV.',
    };
  }
}

function normalizeHeaderToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectTargetTypeFromSheet(
  headers: string[],
  sheetName: string,
  requested: MigrationTargetType | 'auto'
): MigrationTargetType {
  if (requested !== 'auto') return requested;
  const hay = `${sheetName} ${headers.join(' ')}`.toLowerCase();
  if (/nominal|termin|jatuh tempo|uang masuk|angsuran|cicilan|dp\b|booking fee/.test(hay)) {
    return 'payments';
  }
  if (/spkb|nomor booking|tgl booking|nik|tenor/.test(hay)) {
    return 'bookings';
  }
  if (/luas tanah|luas bangunan|\blt\b|\blb\b|cluster|kavling|tersedia|stok/.test(hay)) {
    return 'units';
  }
  return 'leads';
}

export function suggestColumnMapping(
  headers: string[],
  targetType: MigrationTargetType
): Record<string, string> {
  const synonyms = FIELD_SYNONYMS[targetType];
  const mapping: Record<string, string> = {};
  const usedHeaders = new Set<string>();

  for (const [fieldKey, terms] of Object.entries(synonyms)) {
    let bestHeader = '';
    let bestScore = 0;
    for (const header of headers) {
      if (usedHeaders.has(header)) continue;
      const norm = normalizeHeaderToken(header);
      if (!norm) continue;
      for (const term of terms) {
        if (norm === term) {
          bestHeader = header;
          bestScore = 100;
          break;
        }
        if (norm.includes(term) && term.length >= 2) {
          const score = 60 + term.length;
          if (score > bestScore) {
            bestScore = score;
            bestHeader = header;
          }
        }
      }
      if (bestScore === 100) break;
    }
    if (bestHeader) {
      mapping[fieldKey] = bestHeader;
      usedHeaders.add(bestHeader);
    }
  }
  return mapping;
}

export function parseIdrNumber(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, Math.round(raw));
  const str = String(raw || '').trim().toLowerCase();
  if (!str) return 0;
  // Support shorthand "450jt" or "1.2m"
  const jtMatch = str.match(/^([\d.,]+)\s*(jt|juta)$/);
  if (jtMatch) {
    const num = Number(jtMatch[1].replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(num) ? Math.round(num * 1_000_000) : 0;
  }
  const digits = str.replace(/rp/gi, '').replace(/[^0-9]/g, '');
  const n = Number(digits);
  return Number.isFinite(n) ? n : 0;
}

export function normalizePhoneLocal(raw: unknown): string {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function normalizeDateIso(raw: unknown): string | null {
  const str = String(raw || '').trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    const yyyy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${yyyy}-${mm}-${dd}`;
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function mapUnitStatus(raw: string): 'available' | 'hold' | 'booked' | 'sold' {
  const s = raw.toLowerCase();
  if (/terjual|sold|akad|lunas/.test(s)) return 'sold';
  if (/book|spkb|dp|kpr|pesan/.test(s)) return 'booked';
  if (/hold|titip|keep/.test(s)) return 'hold';
  return 'available';
}

function mapLeadStage(raw: string): string {
  const s = raw.toLowerCase();
  if (/batal|lost|cancel|gugur/.test(s)) return 'CLOSED_LOST';
  if (/akad|ppjb|lunas|net sales/.test(s)) return 'PPJB_AKAD';
  if (/dp|kpr|bank|sp3k/.test(s)) return 'DP_KPR_PROCESS';
  if (/book|spkb|closing awal/.test(s)) return 'BOOKING';
  if (/nego|hot/.test(s)) return 'HOT_NEGOTIATION';
  if (/kunjung|survey|visit/.test(s)) return 'VISITED';
  if (/janji|appointment/.test(s)) return 'APPOINTMENT';
  if (/prospek|qualif|bant/.test(s)) return 'QUALIFIED';
  if (/hubung|contact|wa/.test(s)) return 'CONTACTED';
  return 'NEW';
}

function mapPaymentMethod(raw: string): 'CASH_KERAS' | 'CASH_TEMPO' | 'KPR' | 'LAINNYA' {
  const s = raw.toLowerCase();
  if (/kpr|bank|bsi|btn|bni|mandiri|bri|bca|bpr/.test(s)) return 'KPR';
  if (/tempo|bertahap|termin|installment/.test(s)) return 'CASH_TEMPO';
  if (/cash|tunai|keras/.test(s)) return 'CASH_KERAS';
  return 'LAINNYA';
}

function mapPaymentStatus(raw: string): 'TERVERIFIKASI' | 'BUKTI_DIKIRIM' | 'TERLAMBAT' | 'MENUNGGU_PEMBAYARAN' {
  const s = raw.toLowerCase();
  if (/lunas|verif|masuk|paid|ok|selesai|sudah/.test(s)) return 'TERVERIFIKASI';
  if (/bukti|cek|pending/.test(s)) return 'BUKTI_DIKIRIM';
  if (/telat|terlambat|overdue/.test(s)) return 'TERLAMBAT';
  return 'MENUNGGU_PEMBAYARAN';
}

export async function commitExcelMigration(params: {
  tenantId: string;
  projectId: string;
  actorEmail: string;
  actorName: string;
  targetType: MigrationTargetType;
  duplicateMode: DuplicateMode;
  historicalMode: boolean;
  mapping: Record<string, string>;
  rows: Record<string, unknown>[];
}): Promise<{
  ok: boolean;
  summary: { total: number; inserted: number; updated: number; skipped: number; failed: number };
  errors: Array<{ rowNumber: number; reason: string }>;
}> {
  const rows = params.rows.slice(0, 1000);
  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  const errors: Array<{ rowNumber: number; reason: string }> = [];

  const val = (row: Record<string, unknown>, key: string): string => {
    const col = params.mapping[key];
    if (!col) return '';
    return String(row[col] ?? '').trim();
  };

  // Preload tenant SE users so we can match owner_se_name -> email
  const seUsers = await sql`
    SELECT email, name FROM sales_os.users
    WHERE tenant_id = ${params.tenantId} AND is_active = TRUE
  `.catch(() => [] as Array<{ email: string; name: string }>);

  const findSeOwner = (seNameRaw: string): { email: string; name: string } => {
    if (!seNameRaw) return { email: params.actorEmail, name: params.actorName };
    const needle = seNameRaw.toLowerCase();
    const match = seUsers.find(
      (u) => u.name.toLowerCase().includes(needle) || u.email.toLowerCase() === needle
    );
    return match ? { email: match.email, name: match.name } : { email: params.actorEmail, name: seNameRaw };
  };

  await sql.begin(async (tx: any) => {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 1;
      try {
        if (params.targetType === 'units') {
          const unitCode = val(row, 'unit_code').slice(0, 40);
          if (!unitCode) {
            failed++;
            errors.push({ rowNumber: rowNum, reason: 'Kode unit kosong.' });
            continue;
          }
          const existing = await tx`
            SELECT id FROM sales_os.project_units
            WHERE tenant_id = ${params.tenantId} AND project_id = ${params.projectId} AND unit_code = ${unitCode}
            LIMIT 1
          `;
          if (existing.length > 0 && params.duplicateMode === 'skip') {
            skipped++;
            continue;
          }
          const cash = parseIdrNumber(val(row, 'price_cash'));
          const kpr = parseIdrNumber(val(row, 'price_kpr')) || cash;
          const status = mapUnitStatus(val(row, 'status'));
          await tx`
            INSERT INTO sales_os.project_units (
              tenant_id, project_id, unit_code, cluster, unit_type, lt_sqm, lb_sqm,
              price_cash, price_kpr, status, updated_by, updated_at
            ) VALUES (
              ${params.tenantId}, ${params.projectId}, ${unitCode},
              ${(val(row, 'cluster') || 'Utama').slice(0, 80)},
              ${(val(row, 'unit_type') || 'Standard').slice(0, 80)},
              ${Number(val(row, 'lt_sqm').replace(/[^0-9.]/g, '')) || 0},
              ${Number(val(row, 'lb_sqm').replace(/[^0-9.]/g, '')) || 0},
              ${cash}, ${kpr}, ${status}, ${params.actorEmail}, NOW()
            )
            ON CONFLICT (tenant_id, project_id, unit_code) DO UPDATE SET
              cluster = EXCLUDED.cluster,
              unit_type = EXCLUDED.unit_type,
              lt_sqm = EXCLUDED.lt_sqm,
              lb_sqm = EXCLUDED.lb_sqm,
              price_cash = EXCLUDED.price_cash,
              price_kpr = EXCLUDED.price_kpr,
              status = EXCLUDED.status,
              updated_by = EXCLUDED.updated_by,
              updated_at = NOW()
          `;
          if (existing.length > 0) updated++;
          else inserted++;
        } else if (params.targetType === 'leads') {
          const fullName = val(row, 'full_name').slice(0, 120);
          const phoneWa = normalizePhoneLocal(val(row, 'phone_wa'));
          if (!fullName || phoneWa.length < 8) {
            failed++;
            errors.push({ rowNumber: rowNum, reason: 'Nama atau No. HP/WA tidak valid.' });
            continue;
          }
          const owner = findSeOwner(val(row, 'owner_se_name'));
          const existing = await tx`
            SELECT id FROM sales_os.pipeline_leads
            WHERE tenant_id = ${params.tenantId} AND owner_se_email = ${owner.email} AND phone_wa = ${phoneWa}
            LIMIT 1
          `;
          if (existing.length > 0 && params.duplicateMode === 'skip') {
            skipped++;
            continue;
          }
          const stage = mapLeadStage(val(row, 'stage'));
          const unitPrice = parseIdrNumber(val(row, 'unit_price_idr'));
          const rawCreatedDate = normalizeDateIso(val(row, 'created_at'));
          const createdTimestamp = rawCreatedDate ? `${rawCreatedDate}T09:00:00+07:00` : null;
          const notes = [val(row, 'sales_notes'), params.historicalMode ? '[Migrasi Excel]' : '']
            .filter(Boolean)
            .join(' ');
          await tx`
            INSERT INTO sales_os.pipeline_leads (
              tenant_id, owner_se_email, owner_se_name, full_name, phone_wa, domicile, source, content_code,
              stage, validity_status, persona_code, persona_profile,
              bant_b, bant_a, bant_n, bant_t, bant_total, grade,
              cluster_interest, unit_interest, unit_price_idr, payment_scheme,
              written_offer_sent, booking_fee_paid, dp_or_sp3k_verified,
              sales_notes, next_action, lead_origin, lead_quality, is_in_pool, created_at, last_activity_at
            ) VALUES (
              ${params.tenantId}, ${owner.email}, ${owner.name}, ${fullName}, ${phoneWa},
              ${val(row, 'domicile') || '-'}, ${val(row, 'source') || 'Migrasi Excel'}, ${'EXCEL-MIG'},
              ${stage}, ${'VALID'}, ${'KELUARGA_MUDA'}, ${sql.json({ importedFrom: 'excel' })},
              ${2}, ${2}, ${2}, ${1}, ${7}, ${'B'},
              ${val(row, 'cluster_interest') || 'Utama'}, ${val(row, 'unit_interest') || '-'},
              ${unitPrice}, ${val(row, 'payment_scheme') || 'KPR'},
              ${['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(stage)},
              ${['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(stage)},
              ${['DP_KPR_PROCESS', 'PPJB_AKAD'].includes(stage)},
              ${notes || 'Impor data Excel'}, ${'Tindak lanjut hasil migrasi'},
              ${'MANUAL'}, ${'WARM'}, ${false},
              COALESCE(${createdTimestamp}::timestamptz, NOW()),
              COALESCE(${createdTimestamp}::timestamptz, NOW())
            )
            ON CONFLICT (tenant_id, owner_se_email, phone_wa) DO UPDATE SET
              full_name = EXCLUDED.full_name,
              domicile = COALESCE(NULLIF(EXCLUDED.domicile, '-'), sales_os.pipeline_leads.domicile),
              stage = EXCLUDED.stage,
              cluster_interest = COALESCE(NULLIF(EXCLUDED.cluster_interest, 'Utama'), sales_os.pipeline_leads.cluster_interest),
              unit_interest = COALESCE(NULLIF(EXCLUDED.unit_interest, '-'), sales_os.pipeline_leads.unit_interest),
              unit_price_idr = CASE WHEN EXCLUDED.unit_price_idr > 0 THEN EXCLUDED.unit_price_idr ELSE sales_os.pipeline_leads.unit_price_idr END,
              payment_scheme = EXCLUDED.payment_scheme,
              sales_notes = EXCLUDED.sales_notes,
              created_at = CASE WHEN ${createdTimestamp}::timestamptz IS NOT NULL THEN ${createdTimestamp}::timestamptz ELSE sales_os.pipeline_leads.created_at END,
              last_activity_at = COALESCE(${createdTimestamp}::timestamptz, NOW())
          `;
          if (existing.length > 0) updated++;
          else inserted++;
        } else if (params.targetType === 'bookings') {
          const buyerName = val(row, 'buyer_name').slice(0, 120);
          const buyerPhone = normalizePhoneLocal(val(row, 'buyer_phone'));
          const unitCode = val(row, 'unit_code').slice(0, 40);
          const priceIdr = parseIdrNumber(val(row, 'price_snapshot_idr'));
          if (!buyerName || buyerPhone.length < 8 || !unitCode || priceIdr <= 0) {
            failed++;
            errors.push({ rowNumber: rowNum, reason: 'Nama pemesan, No. HP, kode unit, atau harga wajib valid.' });
            continue;
          }
          const docId = `MIG-${params.projectId}-${unitCode}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
          const docNumber = val(row, 'document_number') || docId;
          const existingBooking = await tx`
            SELECT id FROM sales_os.bookings
            WHERE tenant_id = ${params.tenantId} AND document_id = ${docId}
            LIMIT 1
          `;
          if (existingBooking.length > 0 && params.duplicateMode === 'skip') {
            skipped++;
            continue;
          }

          // Pastikan ada lead terkait
          const leadRows = await tx`
            INSERT INTO sales_os.pipeline_leads (
              tenant_id, owner_se_email, owner_se_name, full_name, phone_wa, domicile, source, content_code,
              stage, validity_status, persona_code, persona_profile,
              bant_b, bant_a, bant_n, bant_t, bant_total, grade,
              cluster_interest, unit_interest, unit_price_idr, payment_scheme,
              written_offer_sent, booking_fee_paid, dp_or_sp3k_verified,
              sales_notes, next_action, lead_origin, lead_quality, is_in_pool, last_activity_at
            ) VALUES (
              ${params.tenantId}, ${params.actorEmail}, ${params.actorName}, ${buyerName}, ${buyerPhone},
              ${'-'}, ${'Migrasi Excel'}, ${'EXCEL-MIG'},
              ${'BOOKING'}, ${'VALID'}, ${'KELUARGA_MUDA'}, ${sql.json({ importedFrom: 'excel' })},
              ${3}, ${3}, ${3}, ${2}, ${11}, ${'A'},
              ${'Utama'}, ${unitCode}, ${priceIdr}, ${val(row, 'payment_method') || 'KPR'},
              ${true}, ${true}, ${false},
              ${params.historicalMode ? '[Migrasi Historis Excel]' : '[Migrasi Excel]'},
              ${'Pantau jadwal pembayaran'}, ${'MANUAL'}, ${'HIGH'}, ${false}, NOW()
            )
            ON CONFLICT (tenant_id, owner_se_email, phone_wa) DO UPDATE SET
              full_name = EXCLUDED.full_name,
              unit_interest = EXCLUDED.unit_interest,
              unit_price_idr = EXCLUDED.unit_price_idr,
              stage = CASE WHEN sales_os.pipeline_leads.stage IN ('NEW','CONTACTED','QUALIFIED','APPOINTMENT','VISITED','HOT_NEGOTIATION') THEN 'BOOKING' ELSE sales_os.pipeline_leads.stage END,
              last_activity_at = NOW()
            RETURNING id
          `;
          const leadId = String(leadRows[0].id);
          const phoneE164 = `+${buyerPhone}`;
          const phoneHash = crypto.createHash('sha256').update(phoneE164).digest('hex');
          const methodKey = mapPaymentMethod(val(row, 'payment_method'));
          const issuedAt = normalizeDateIso(val(row, 'issued_at')) || new Date().toISOString().slice(0, 10);
          const tenorMonths = Number(val(row, 'tenor_months').replace(/[^0-9]/g, '')) || null;
          const nikEnc = val(row, 'buyer_nik') ? encryptText(val(row, 'buyer_nik')) : null;
          const addrEnc = val(row, 'buyer_address') ? encryptText(val(row, 'buyer_address')) : null;

          const bookingRows = await tx`
            INSERT INTO sales_os.bookings (
              tenant_id, project_id, lead_id, document_id, document_number, template_code,
              unit_code, payment_method, tenor_months, price_snapshot_idr,
              buyer_name, buyer_phone_e164, buyer_phone_hash, buyer_nik_encrypted, buyer_address_encrypted,
              units_snapshot, status, issued_at, issued_by
            ) VALUES (
              ${params.tenantId}, ${params.projectId}, ${leadId}, ${docId}, ${docNumber},
              ${'EXCEL_MIGRATION'}, ${unitCode}, ${methodKey}, ${tenorMonths}, ${priceIdr},
              ${buyerName}, ${phoneE164}, ${phoneHash}, ${nikEnc}, ${addrEnc},
              ${sql.json([{ unitCode, priceIdr, historicalMode: params.historicalMode }])},
              ${'ACTIVE'}, ${issuedAt}::timestamptz, ${params.actorEmail}
            )
            ON CONFLICT (tenant_id, document_id) DO UPDATE SET
              document_number = EXCLUDED.document_number,
              payment_method = EXCLUDED.payment_method,
              price_snapshot_idr = EXCLUDED.price_snapshot_idr,
              buyer_name = EXCLUDED.buyer_name,
              updated_at = NOW()
            RETURNING id
          `;
          const bookingId = String(bookingRows[0].id);
          const ruleItems: PaymentRuleItem[] =
            DEFAULT_PAYMENT_RULES[methodKey]?.items || DEFAULT_PAYMENT_RULES.LAINNYA.items;
          const scheduleRows = computePaymentScheduleRows({
            priceSnapshotIdr: priceIdr,
            issuedAt,
            items: ruleItems,
            tenorMonths,
          });
          for (const sr of scheduleRows) {
            await tx`
              INSERT INTO sales_os.payment_schedules (
                tenant_id, project_id, booking_id, lead_id, item_code, item_label,
                sequence_no, due_date, amount_idr, status
              ) VALUES (
                ${params.tenantId}, ${params.projectId}, ${bookingId}::uuid, ${leadId},
                ${sr.itemCode}, ${sr.itemLabel}, ${sr.sequenceNo}, ${sr.dueDate}::date,
                ${sr.amountIdr}, ${'MENUNGGU_PEMBAYARAN'}
              )
              ON CONFLICT (booking_id, item_code) DO NOTHING
            `;
          }
          if (existingBooking.length > 0) updated++;
          else inserted++;
        } else if (params.targetType === 'payments') {
          const unitCode = val(row, 'unit_code').slice(0, 40);
          const amountIdr = parseIdrNumber(val(row, 'amount_idr'));
          if (!unitCode || amountIdr <= 0) {
            failed++;
            errors.push({ rowNumber: rowNum, reason: 'Kode unit dan nominal pembayaran wajib valid.' });
            continue;
          }
          const bookings = await tx`
            SELECT id, lead_id FROM sales_os.bookings
            WHERE tenant_id = ${params.tenantId}
              AND project_id = ${params.projectId}
              AND LOWER(unit_code) = LOWER(${unitCode})
            ORDER BY created_at DESC
            LIMIT 1
          `;
          if (bookings.length === 0) {
            failed++;
            errors.push({
              rowNumber: rowNum,
              reason: `Booking untuk unit ${unitCode} belum ada. Impor sheet Booking dulu atau buat booking.`,
            });
            continue;
          }
          const bookingId = String(bookings[0].id);
          const leadId = String(bookings[0].lead_id);
          const itemLabel = (val(row, 'item_label') || `Pembayaran Migrasi #${rowNum}`).slice(0, 120);
          const itemCode = `MIG_${rowNum}_${itemLabel.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase().slice(0, 24)}`;
          const dueDate = normalizeDateIso(val(row, 'due_date')) || new Date().toISOString().slice(0, 10);
          const status = mapPaymentStatus(val(row, 'status') || 'lunas');
          const verifiedBy = status === 'TERVERIFIKASI' ? params.actorEmail : null;

          const existingSched = await tx`
            SELECT id FROM sales_os.payment_schedules
            WHERE booking_id = ${bookingId}::uuid AND item_code = ${itemCode}
            LIMIT 1
          `;
          if (existingSched.length > 0 && params.duplicateMode === 'skip') {
            skipped++;
            continue;
          }
          await tx`
            INSERT INTO sales_os.payment_schedules (
              tenant_id, project_id, booking_id, lead_id, item_code, item_label,
              sequence_no, due_date, amount_idr, status, verified_by, verified_at, verification_note
            ) VALUES (
              ${params.tenantId}, ${params.projectId}, ${bookingId}::uuid, ${leadId},
              ${itemCode}, ${itemLabel}, ${rowNum}, ${dueDate}::date, ${amountIdr},
              ${status}, ${verifiedBy}, ${verifiedBy ? sql`NOW()` : null},
              ${params.historicalMode ? 'Migrasi data historis Excel' : 'Impor Excel'}
            )
            ON CONFLICT (booking_id, item_code) DO UPDATE SET
              item_label = EXCLUDED.item_label,
              due_date = EXCLUDED.due_date,
              amount_idr = EXCLUDED.amount_idr,
              status = EXCLUDED.status,
              verified_by = COALESCE(EXCLUDED.verified_by, sales_os.payment_schedules.verified_by),
              verified_at = COALESCE(EXCLUDED.verified_at, sales_os.payment_schedules.verified_at)
          `;
          if (existingSched.length > 0) updated++;
          else inserted++;
        }
      } catch (rowErr) {
        failed++;
        errors.push({
          rowNumber: rowNum,
          reason: rowErr instanceof Error ? rowErr.message : 'Gagal memproses baris.',
        });
      }
    }
  });

  return {
    ok: true,
    summary: { total: rows.length, inserted, updated, skipped, failed },
    errors: errors.slice(0, 50),
  };
}
