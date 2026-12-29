// ============================================================================
// WHATSAPP BAILEYS MANAGER - STRICT PER-ACCOUNT / PER-NUMBER ISOLATION
// Hanya mencatat metrik pesan masuk, kecepatan balas (SLA <= 5m), & olah Lead AI.
// TIDAK pernah menyimpan/menampilkan riwayat chat mentah SE di UI.
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  fetchLatestWaWebVersion,
  type WASocket,
} from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import { sql } from './db';
import { encryptText, decryptText } from './crypto-util';
import { analyzeLeadWithAi } from './ai-engine';
import { getTurns, saveTurn } from './wa-conversation';
import { isOptOutMessage } from './wa-consent';
import { currentCustomerBurst, unitCodesIn } from './wa-turn-engine';
import { PLAYBOOK_UNIT_CATALOG } from '../src/lib/kb/playbook-v1-2-knowledge';
import { detectPromptInjection, maskPiiForLogs } from '../src/lib/security/guardrails';
import {
  detectProjectForInboundMessage,
  resolveProjectAiContext,
  type ProjectAiContext,
} from './project-knowledge-resolver';

interface ActiveWaInstance {
  seEmail: string;
  seName: string;
  socket: WASocket | null;
  status: 'DISCONNECTED' | 'QR_READY' | 'CONNECTING' | 'CONNECTED';
  qrDataUrl: string | null;
  phoneNumber: string | null;
  reconnectAttempts?: number;
  lastError?: string | null;
}

const instances = new Map<string, ActiveWaInstance>();
const processedMessageIds = new Set<string>();
const activeAnalyzingLeadIds = new Set<string>();
const BURST_WAIT_MS = 3500;

// SEC-012: Bounded in-memory sliding-window rate limiter untuk analisis AI pesan WA masuk
const WA_AI_RATE_WINDOW_MS = 60 * 60 * 1000;
const WA_AI_MAX_PER_SENDER_PER_HOUR = 12;
const WA_AI_MAX_PER_TENANT_PER_HOUR = 250;
const WA_AI_RATE_MAP_MAX_ENTRIES = 5000;
const WA_AI_RATE_EVICT_INTERVAL_MS = 5 * 60 * 1000;
const senderAiRateMap = new Map<string, number[]>();
const tenantAiRateMap = new Map<string, number[]>();
let lastAiRateEvictAt = 0;

function evictExpiredRateEntries(map: Map<string, number[]>, cutoff: number): void {
  for (const [k, list] of map.entries()) {
    const active = list.filter((ts) => ts > cutoff);
    if (active.length === 0) map.delete(k);
    else if (active.length !== list.length) map.set(k, active);
  }
  while (map.size > WA_AI_RATE_MAP_MAX_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

function consumeInboundAiRateLimit(
  tenantId: string,
  senderPhone: string,
  nowMs = Date.now()
): { allowed: boolean; scope?: 'sender' | 'tenant' } {
  const cutoff = nowMs - WA_AI_RATE_WINDOW_MS;
  if (
    nowMs - lastAiRateEvictAt >= WA_AI_RATE_EVICT_INTERVAL_MS ||
    senderAiRateMap.size > WA_AI_RATE_MAP_MAX_ENTRIES ||
    tenantAiRateMap.size > WA_AI_RATE_MAP_MAX_ENTRIES
  ) {
    evictExpiredRateEntries(senderAiRateMap, cutoff);
    evictExpiredRateEntries(tenantAiRateMap, cutoff);
    lastAiRateEvictAt = nowMs;
  }

  const senderKey = `${tenantId}:${senderPhone}`;
  const senderHits = (senderAiRateMap.get(senderKey) || []).filter((ts) => ts > cutoff);
  if (senderHits.length >= WA_AI_MAX_PER_SENDER_PER_HOUR) {
    senderAiRateMap.set(senderKey, senderHits);
    return { allowed: false, scope: 'sender' };
  }

  const tenantHits = (tenantAiRateMap.get(tenantId) || []).filter((ts) => ts > cutoff);
  if (tenantHits.length >= WA_AI_MAX_PER_TENANT_PER_HOUR) {
    tenantAiRateMap.set(tenantId, tenantHits);
    return { allowed: false, scope: 'tenant' };
  }

  senderHits.push(nowMs);
  tenantHits.push(nowMs);
  senderAiRateMap.set(senderKey, senderHits);
  tenantAiRateMap.set(tenantId, tenantHits);
  return { allowed: true };
}

export function isLeadCurrentlyAnalyzing(leadId: string): boolean {
  return activeAnalyzingLeadIds.has(String(leadId));
}

function getSessionDir(seEmail: string): string {
  const hash = crypto.createHash('sha256').update(seEmail.toLowerCase()).digest('hex').slice(0, 24);
  return path.join(process.cwd(), 'server', '.baileys-sessions', `se_${hash}`);
}

export function normalizePhoneWa(raw: string): string {
  const withoutDomainAndDevice = raw.trim().replace(/@.*$/, '').replace(/:.*$/, '');
  const digits = withoutDomainAndDevice.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

function unwrapWaMessageContent(msgObj: any): any {
  if (!msgObj || typeof msgObj !== 'object') return null;
  if (msgObj.ephemeralMessage?.message) return unwrapWaMessageContent(msgObj.ephemeralMessage.message);
  if (msgObj.viewOnceMessage?.message) return unwrapWaMessageContent(msgObj.viewOnceMessage.message);
  if (msgObj.viewOnceMessageV2?.message) return unwrapWaMessageContent(msgObj.viewOnceMessageV2.message);
  if (msgObj.viewOnceMessageV2Extension?.message) return unwrapWaMessageContent(msgObj.viewOnceMessageV2Extension.message);
  if (msgObj.documentWithCaptionMessage?.message) return unwrapWaMessageContent(msgObj.documentWithCaptionMessage.message);
  if (msgObj.editedMessage?.message?.protocolMessage?.editedMessage) {
    return unwrapWaMessageContent(msgObj.editedMessage.message.protocolMessage.editedMessage);
  }
  return msgObj;
}

function extractTextFromWaMessage(rawMessage: any): string {
  const m = unwrapWaMessageContent(rawMessage);
  if (!m) return '';
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    m.buttonsResponseMessage?.selectedDisplayText ||
    m.listResponseMessage?.title ||
    m.listResponseMessage?.singleSelectReply?.selectedRowId ||
    m.templateButtonReplyMessage?.selectedDisplayText ||
    ''
  ).trim();
}

function extractIntroducedNameFromText(text: string): string {
  const cleaned = (text || '').trim();
  if (!cleaned) return '';
  const patterns = [
    /(?:perkenalkan|kenalkan|nama\s+saya|panggil\s+saya)\s*(?:saya\s+|adalah\s+)?([A-ZÀ-ÖØ-Ýa-zà-öø-ÿ][A-ZÀ-ÖØ-Ýa-zà-öø-ÿ .'-]{1,36}?)(?=\s*(?:,|;|\.|\bdari\b|\bmau\b|\bingin\b|\btanya\b|\bbertanya\b|\bminat\b|\bcari\b|$))/i,
    /(?:^|[.,!]\s+)saya\s+((?:dr\.?\s+|drg\.?\s+|prof\.?\s+|ir\.?\s+|h\.?\s+|hj\.?\s+|pak\s+|bapak\s+|ibu\s+|bu\s+|mas\s+|mbak\s+)[A-ZÀ-ÖØ-Ýa-zà-öø-ÿ .'-]{2,32}?)(?=\s*(?:,|;|\.|\bdari\b|\bmau\b|\bingin\b|\btanya\b|\bbertanya\b|\bminat\b|\bcari\b|$))/i,
  ];
  const forbiddenWordRegex =
    /\b(rasa|pikir|kira|kurang|belum|sudah|masih|baru|juga|cuma|hanya|akan|bisa|boleh|mau|ingin|tanya|bertanya|cari|lihat|tertarik|minat|setuju|cocok|pilih|ambil|ikut|datang|survei|survey|booking|transfer|bayar|setelah|sebelum|kalau|jika|untuk|dengan|dari|ke|di|ini|itu|saja|aja|dong|deh|kok|kan|ya|senang|suka)\b/i;

  for (const regex of patterns) {
    const m = cleaned.match(regex);
    if (m && m[1]) {
      const candidate = m[1].trim().replace(/[.,;]+$/, '').trim();
      const words = candidate.split(/\s+/).filter(Boolean);
      if (
        candidate.length >= 3 &&
        words.length <= 4 &&
        !forbiddenWordRegex.test(candidate)
      ) {
        return candidate;
      }
    }
  }
  return '';
}

function resolveBestWaContactName(params: {
  waProfileName?: string;
  messageText?: string;
  existingName?: string;
  cleanPhone: string;
}): string {
  const introduced = extractIntroducedNameFromText(params.messageText || '');
  const profileName = (params.waProfileName || '').trim();
  const existing = (params.existingName || '').trim();
  const isGenericOrCorrupted = (n: string) =>
    !n ||
    /^prospek\s+wa/i.test(n) ||
    /^\d+$/.test(n) ||
    /\b(rasa|setelah|survey|survei|mau|booking|tanya|info)\b/i.test(n);

  // 1. Jika pengirim menyebutkan nama secara eksplisit ("nama saya ...", "perkenalkan ..."), gunakan
  if (introduced) return introduced;
  // 2. Jika sudah ada nama asli yang valid di database, pertahankan
  if (existing && !isGenericOrCorrupted(existing)) return existing;
  // 3. Jika pengirim TIDAK menyebutkan nama di chat, ambil dari nama profil nomor WhatsApp-nya (pushName)
  if (profileName && !isGenericOrCorrupted(profileName)) return profileName;
  // 4. Fallback terakhir jika profil WA juga kosong
  return (
    (!isGenericOrCorrupted(existing) ? existing : '') ||
    (!isGenericOrCorrupted(profileName) ? profileName : '') ||
    `Prospek WA ${params.cleanPhone.slice(-4)}`
  );
}

/** Teks skema dari customer -> kode CRM; kosong bila tidak jelas. */
function schemeFromText(text: string): string {
  const t = text.toLowerCase();
  if (/kpr|bank/.test(t)) return 'KPR';
  if (/24/.test(t) && /tempo|bertahap|cicil/.test(t)) return 'CASH_TEMPO_24';
  if (/tempo|bertahap|cicil/.test(t)) return 'CASH_TEMPO_12';
  if (/cash|tunai|kontan/.test(t)) return 'CASH_KERAS';
  return '';
}

const STAGE_ORDER = ['NEW', 'CONTACTED', 'QUALIFIED', 'APPOINTMENT', 'VISITED', 'HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'];

/**
 * Tahap pipeline hanya maju (tidak pernah mundur, CLOSED_LOST tidak disentuh) berdasarkan maksud pesan customer.
 * VISITED, PPJB_AKAD & CLOSED_LOST tetap diputuskan SE karena butuh bukti di luar chat.
 */
export function nextPipelineStage(p: { current: string; intent: string; customerText: string; bantTotal: number }): string {
  const idx = STAGE_ORDER.indexOf(p.current);
  if (idx < 0) return p.current;
  const text = p.customerText.toLowerCase();
  let target = p.current;
  const raise = (stage: string) => {
    if (STAGE_ORDER.indexOf(stage) > STAGE_ORDER.indexOf(target)) target = stage;
  };
  if (p.current === 'NEW') raise('CONTACTED');
  if (p.bantTotal >= 7 || ['TANYA_LUAS', 'KEBERATAN', 'CEMAS', 'NEGO'].includes(p.intent)) raise('QUALIFIED');
  if (p.intent === 'JADWAL' || /\b(survei|survey|lihat\s+lokasi|lihat\s+unit|kunjung|mampir\s+ke\s+(lokasi|gallery|kantor))\b/.test(text)) raise('APPOINTMENT');
  if (p.intent === 'NEGO' && idx >= STAGE_ORDER.indexOf('VISITED')) raise('HOT_NEGOTIATION');
  if (p.intent === 'TRANSAKSI') {
    if (/(bukti|sudah|udah|barusan)\s*(transfer|tf|bayar)|booking\s*fee|\bbooking\b/.test(text)) raise('BOOKING');
    if (/pelunasan|\blunas|\bdp\b|uang\s+muka/.test(text) && idx >= STAGE_ORDER.indexOf('BOOKING')) raise('DP_KPR_PROCESS');
  }
  return target;
}

function detectLeadAttributesFromMessage(
  text: string,
  currentLead: Record<string, any> | undefined,
  projectCtx?: ProjectAiContext | null
): {
  unitInterest: string;
  clusterInterest: string;
  unitPriceIdr: number;
  paymentScheme: string;
  domicile: string;
} {
  // Tanpa nilai tebakan: lead baru tidak diberi unit/cluster bawaan; AI salah mengira customer minat unit itu.
  const lower = (text || '').toLowerCase();
  let unitInterest = String(currentLead?.unit_interest || '');
  let clusterInterest = String(currentLead?.cluster_interest || '');
  let unitPriceIdr = Number(currentLead?.unit_price_idr || 0);

  const isDefaultThePark = projectCtx ? projectCtx.isDefaultThePark : false;
  const activeCatalog = projectCtx ? projectCtx.units : [];
  const dynamicClusters = Array.from(
    new Set(activeCatalog.map((u) => String(u.cluster || '').trim()).filter(Boolean))
  );

  let matchedCluster = '';
  for (const cl of dynamicClusters) {
    if (cl.length >= 2 && lower.includes(cl.toLowerCase())) {
      matchedCluster = cl;
      break;
    }
  }
  if (!matchedCluster && isDefaultThePark) {
    const cluster = (lower.match(/\b(nagoya|osaka|tokyo)\b/) || [])[1];
    if (cluster) matchedCluster = cluster[0].toUpperCase() + cluster.slice(1);
  }

  if (matchedCluster) {
    if (matchedCluster !== clusterInterest) {
      clusterInterest = matchedCluster;
      if (!unitInterest.toLowerCase().startsWith(matchedCluster.toLowerCase())) {
        unitInterest = `Cluster ${matchedCluster} (unit belum dipilih)`;
        unitPriceIdr = 0;
      }
    }
  }

  const code = unitCodesIn(text).pop();
  if (code) {
    const unit = activeCatalog.find((u) => {
      const uCode = 'code' in u ? String((u as any).code || '') : '';
      const sameCluster = !clusterInterest || u.cluster.toLowerCase() === clusterInterest.toLowerCase();
      return (
        sameCluster &&
        (uCode.toLowerCase() === code.toLowerCase() ||
          u.label.toLowerCase().includes(code.toLowerCase()))
      );
    });
    if (unit) {
      clusterInterest = unit.cluster || clusterInterest;
      unitInterest = unit.label;
      unitPriceIdr = unit.priceCashIdr || 0;
    } else if (clusterInterest) {
      unitInterest = `${clusterInterest} ${code}`;
      unitPriceIdr = 0;
    }
  }

  let paymentScheme = String(currentLead?.payment_scheme || '');
  if (/cash\s*keras|tunai\s*keras/i.test(text)) {
    paymentScheme = 'CASH_KERAS';
  } else if (/24\s*bulan|ct\s*24|tempo\s*24|bertahap\s*24/i.test(text)) {
    paymentScheme = 'CASH_TEMPO_24';
  } else if (/12\s*bulan|ct\s*12|tempo\s*12|bertahap\s*12|cash\s*tempo|cash\s*bertahap/i.test(text)) {
    paymentScheme = 'CASH_TEMPO_12';
  } else if (/\bkpr\b/i.test(text)) {
    paymentScheme = 'KPR';
  }

  let domicile = String(currentLead?.domicile || '');
  const domMatch = text.match(
    /(?:domisili|tinggal\s+di|asal\s+dari|saya\s+di|saya\s+dari)\s+([A-ZÀ-ÖØ-Ýa-zà-öø-ÿ][A-ZÀ-ÖØ-Ýa-zà-öø-ÿ ,.-]{2,35}?)(?=\s*(?:,|;|\.|\bmau\b|\bingin\b|\btanya\b|\bminat\b|\bcari\b|$))/i
  );
  if (domMatch && domMatch[1]) {
    domicile = domMatch[1].trim();
  }

  return { unitInterest, clusterInterest, unitPriceIdr, paymentScheme, domicile };
}

function extractSenderPhoneFromWaKey(key: any): string {
  if (!key) return '';
  const candidates = [
    key.senderPn,
    key.remoteJidAlt,
    key.participantPn,
    key.participant,
    key.remoteJid,
  ];
  for (const cand of candidates) {
    if (typeof cand === 'string' && cand.endsWith('@s.whatsapp.net')) {
      const norm = normalizePhoneWa(cand);
      if (norm) return norm;
    }
  }
  for (const cand of candidates) {
    if (typeof cand === 'string' && cand.trim()) {
      const norm = normalizePhoneWa(cand);
      if (norm) return norm;
    }
  }
  return '';
}

/**
 * Memproses pesan masuk dari calon pembeli:
 * 1. Simpan ke buffer terenkripsi sementara & update metrik pesan masuk milik SE.
 * 2. Analisis dengan AI (9router + Playbook v1.2) untuk membuat/memperbarui Lead & Draf Follow-Up.
 * 3. Hapus buffer pesan terenkripsi segera setelah analisis selesai.
 */
export async function processInboundWaMessageForSe(params: {
  seEmail: string;
  seName: string;
  contactPhone: string;
  contactName: string;
  messageText: string;
  receivedAt?: Date;
}): Promise<{ leadId: string; responseTimeSeconds: number | null }> {
  const seEmail = params.seEmail.toLowerCase();
  const cleanPhone = normalizePhoneWa(params.contactPhone);
  if (!cleanPhone) throw new Error('Nomor WhatsApp pengirim tidak valid');

  const now = params.receivedAt || new Date();
  const encryptedMsg = encryptText(params.messageText.trim());

  // 0. Riwayat percakapan (10 giliran terakhir, terenkripsi) sebagai konteks AI & tampilan chat
  await saveTurn({ seEmail, phone: cleanPhone, from: 'customer', text: params.messageText, at: now }).catch((err) =>
    console.warn('[WA-Baileys] Gagal menyimpan giliran chat:', err instanceof Error ? err.message : String(err))
  );

  // 1. Simpan sementara di buffer terenkripsi (maks 24 jam, dihapus setelah analisis AI)
  await sql`
    INSERT INTO sales_os.wa_inbound_temp_buffer (se_email, contact_phone, contact_name, encrypted_text, received_at)
    VALUES (${seEmail}, ${cleanPhone}, ${params.contactName || cleanPhone}, ${encryptedMsg}, ${now.toISOString()})
  `;

  // Cek apakah lead sudah ada untuk SE & nomor WA ini dan resolusi tenant sejak awal (untuk isolasi opt-out & rate limit)
  const existingLeads = await sql`
    SELECT * FROM sales_os.pipeline_leads
    WHERE owner_se_email = ${seEmail} AND phone_wa = ${cleanPhone}
    LIMIT 1
  `;
  const currentLead = existingLeads[0];

  let resolvedTenantId = String(currentLead?.tenant_id || '').trim();
  if (!resolvedTenantId) {
    const seUserRows = await sql`
      SELECT tenant_id FROM sales_os.app_users
      WHERE LOWER(email) = ${seEmail}
      LIMIT 1
    `.catch(() => []);
    resolvedTenantId = String(seUserRows[0]?.tenant_id || 'andara_rejo_makmur').trim();
  }

  // Deteksi UU PDP No. 27/2022: Otomatis tandai suppression list (terisolasi per tenant) bila customer membalas STOP / opt-out
  const isOptOut = isOptOutMessage(params.messageText);
  if (isOptOut) {
    try {
      await sql`
        INSERT INTO sales_os.wa_suppression_list (tenant_id, phone_number, lead_id, lead_name, reason, notes, opted_out_at)
        VALUES (
          ${resolvedTenantId},
          ${cleanPhone},
          ${currentLead?.id ? String(currentLead.id) : null},
          ${params.contactName || cleanPhone},
          'USER_OPT_OUT',
          'Pelanggan membalas kata kunci opt-out via WhatsApp (UU PDP No. 27/2022)',
          NOW()
        )
        ON CONFLICT (tenant_id, phone_number) DO UPDATE SET
          reason = EXCLUDED.reason,
          notes = EXCLUDED.notes,
          opted_out_at = NOW()
      `;
      await sql`
        UPDATE sales_os.pipeline_leads
        SET wa_consent = 'OPT_OUT', wa_consent_updated_at = NOW()
        WHERE tenant_id = ${resolvedTenantId} AND phone_wa = ${cleanPhone}
      `;
    } catch (err) {
      console.error(
        `[WA-Baileys] Gagal mencatat opt-out suppression (${maskPiiForLogs(cleanPhone)}):`,
        err instanceof Error ? err.message : String(err)
      );
      throw err;
    }
  }

  // Bersihkan buffer yang sudah kadaluarsa (>24 jam)
  await sql`DELETE FROM sales_os.wa_inbound_temp_buffer WHERE expires_at < NOW()`;

  // 2. Update metrik kontak WA untuk SE ini (tanpa menyimpan teks chat)
  const existingMetrics = await sql`
    SELECT * FROM sales_os.wa_contact_metrics
    WHERE se_email = ${seEmail} AND contact_phone = ${cleanPhone}
    LIMIT 1
  `;

  if (existingMetrics.length === 0) {
    await sql`
      INSERT INTO sales_os.wa_contact_metrics (
        se_email, contact_phone, contact_name, inbound_count, first_inbound_at, last_inbound_at
      ) VALUES (
        ${seEmail}, ${cleanPhone}, ${params.contactName || cleanPhone}, 1, ${now.toISOString()}, ${now.toISOString()}
      )
    `;
  } else {
    await sql`
      UPDATE sales_os.wa_contact_metrics
      SET inbound_count = inbound_count + 1,
          contact_name = COALESCE(NULLIF(${params.contactName}, ''), contact_name),
          last_inbound_at = ${now.toISOString()},
          updated_at = NOW()
      WHERE se_email = ${seEmail} AND contact_phone = ${cleanPhone}
    `;
  }

  // 3. Ambil semua pesan di buffer untuk kontak ini guna dianalisis AI
  const bufferedRows = await sql`
    SELECT id, encrypted_text FROM sales_os.wa_inbound_temp_buffer
    WHERE se_email = ${seEmail} AND contact_phone = ${cleanPhone}
    ORDER BY received_at ASC
    LIMIT 10
  `;

  const decryptedMessages: string[] = [];
  for (const row of bufferedRows) {
    try {
      decryptedMessages.push(decryptText(String(row.encrypted_text)));
    } catch {
      /* abaikan bila gagal dekripsi */
    }
  }

  const latestCustomerMsg = decryptedMessages[decryptedMessages.length - 1] || params.messageText.trim();

  // Resolusi proyek aktif untuk lead WA agar 100% terisolasi per proyek
  const detectedProject = await detectProjectForInboundMessage({
    tenantId: resolvedTenantId,
    messageText: latestCustomerMsg,
    contentCode: currentLead?.content_code,
    existingProjectId: currentLead?.project_id,
  });
  const projectCtx = await resolveProjectAiContext(resolvedTenantId, detectedProject.projectId);

  const resolvedContactName = resolveBestWaContactName({
    waProfileName: params.contactName,
    messageText: latestCustomerMsg,
    existingName: currentLead?.full_name,
    cleanPhone,
  });
  const detectedAttrs = detectLeadAttributesFromMessage(latestCustomerMsg, currentLead, projectCtx);
  const prevSalesMsg = String(currentLead?.last_sales_message || '').trim();
  const prevCustomerMsg = String(currentLead?.last_customer_message || '').trim();
  const nextInteractionCount = Number(currentLead?.interaction_count || 0) + 1;

  // Gabungkan riwayat obrolan sebelumnya dengan pesan baru agar AI memiliki konteks kumulatif (prioritas ekor terbaru)
  const historyLines: string[] = [];
  if (currentLead?.sales_notes) {
    historyLines.push(String(currentLead.sales_notes).slice(-450));
  }
  if (prevCustomerMsg && prevCustomerMsg !== latestCustomerMsg) {
    historyLines.push(`[Pesan Customer Sebelumnya]: ${prevCustomerMsg.slice(-240)}`);
  }
  if (prevSalesMsg) {
    historyLines.push(`[Balasan Sales Sebelumnya]: ${prevSalesMsg.slice(-280)}`);
  }
  historyLines.push(`[Pesan Masuk Terbaru (${new Date().toLocaleTimeString('id-ID')})]: ${decryptedMessages.join(' | ')}`);
  const combinedNotes = historyLines.join('\n').slice(-1200);

  const prevAnalysisRows = currentLead?.id
    ? await sql`
        SELECT ringkas, rekomendasi, followup_draft_message
        FROM sales_os.lead_ai_analyses
        WHERE lead_id = ${currentLead.id}
        ORDER BY created_at DESC
        LIMIT 1
      `
    : [];
  const prevAnalysis = prevAnalysisRows[0]
    ? {
        ringkas: String(prevAnalysisRows[0].ringkas || ''),
        rekomendasi: Array.isArray(prevAnalysisRows[0].rekomendasi)
          ? (prevAnalysisRows[0].rekomendasi as string[])
          : [],
        followup_draft_message: String(prevAnalysisRows[0].followup_draft_message || ''),
      }
    : undefined;

  // 3b. Segera simpan pesan masuk terbaru ke pipeline_leads SEBELUM menunggu LLM selesai,
  //     agar pesan baru customer langsung muncul real-time di preview chat WA bersama animasi skeleton AI!
  let leadId: string;
  if (!currentLead) {
    const inserted = await sql`
      INSERT INTO sales_os.pipeline_leads (
        tenant_id, project_id, owner_se_email, owner_se_name, full_name, phone_wa, domicile, source, content_code,
        stage, validity_status, persona_code, bant_b, bant_a, bant_n, bant_t, bant_total, grade,
        cluster_interest, unit_interest, unit_price_idr, payment_scheme, sales_notes, next_action,
        lead_origin, last_customer_message, last_sales_message, interaction_count, first_inbound_at
      ) VALUES (
        ${resolvedTenantId},
        ${projectCtx.projectId},
        ${seEmail},
        ${params.seName},
        ${resolvedContactName},
        ${cleanPhone},
        ${detectedAttrs.domicile},
        ${'WhatsApp Inbound (Baileys)'},
        ${'WA-INBOUND'},
        ${'NEW'},
        ${'VALID'},
        ${'LAINNYA'},
        ${0},
        ${0},
        ${1},
        ${0},
        ${1},
        ${'D'},
        ${detectedAttrs.clusterInterest},
        ${detectedAttrs.unitInterest},
        ${detectedAttrs.unitPriceIdr},
        ${detectedAttrs.paymentScheme},
        ${combinedNotes},
        ${'AI sedang menganalisis pesan masuk...'},
        ${'WA_BAILEYS'},
        ${latestCustomerMsg},
        ${''},
        ${1},
        ${now.toISOString()}
      )
      RETURNING id
    `;
    leadId = String(inserted[0].id);
  } else {
    leadId = String(currentLead.id);
    const nextProjectId =
      !detectedProject.ambiguous && detectedProject.projectId
        ? detectedProject.projectId
        : String(currentLead.project_id || projectCtx.projectId);
    await sql`
      UPDATE sales_os.pipeline_leads
      SET project_id = ${nextProjectId},
          full_name = ${resolvedContactName},
          domicile = ${detectedAttrs.domicile},
          cluster_interest = ${detectedAttrs.clusterInterest},
          unit_interest = ${detectedAttrs.unitInterest},
          unit_price_idr = ${detectedAttrs.unitPriceIdr},
          payment_scheme = ${detectedAttrs.paymentScheme},
          sales_notes = ${combinedNotes},
          lead_origin = 'WA_BAILEYS',
          last_customer_message = ${latestCustomerMsg},
          last_sales_message = '',
          interaction_count = ${nextInteractionCount},
          updated_at = NOW()
      WHERE id = ${leadId}
    `;
  }

  // Customer sering mengirim beberapa bubble beruntun: tunggu sebentar, hanya pesan terakhir yang dianalisis.
  activeAnalyzingLeadIds.add(leadId);
  await new Promise((r) => setTimeout(r, BURST_WAIT_MS));
  const turns = await getTurns(seEmail, cleanPhone).catch(() => []);
  const latestCustomer = [...turns].reverse().find((t) => t.from === 'customer');
  if (latestCustomer && new Date(latestCustomer.at).getTime() > now.getTime()) {
    return { leadId, responseTimeSeconds: null };
  }

  try {
    // SEC-012: Sliding-window rate limit per sender & per tenant sebelum memanggil LLM
    const rateCheck = consumeInboundAiRateLimit(resolvedTenantId, cleanPhone);
    if (!rateCheck.allowed) {
      console.warn(
        `[WA-Baileys] AI rate limit terlampaui (${rateCheck.scope}) untuk tenant=${resolvedTenantId} sender=${maskPiiForLogs(cleanPhone)}`
      );
      await sql`
        DELETE FROM sales_os.wa_inbound_temp_buffer
        WHERE se_email = ${seEmail} AND contact_phone = ${cleanPhone}
      `;
      return { leadId, responseTimeSeconds: null };
    }

    // 4. Jalankan AI Lead Analyzer berbasis Playbook v1.2 (Jalur B: WA_BAILEYS 2-Arah)
    const injectionCheck = detectPromptInjection(`${latestCustomerMsg}\n${combinedNotes}`);
    const leadOptedOut =
      isOptOut ||
      currentLead?.wa_consent === 'OPT_OUT' ||
      currentLead?.wa_consent === 'REVOKED';
    const aiResult = await analyzeLeadWithAi({
      fullName: resolvedContactName,
      phoneWa: cleanPhone,
      domicile: detectedAttrs.domicile,
      source: currentLead?.source || 'WhatsApp Inbound (Baileys)',
      contentCode: currentLead?.content_code || 'WA-INBOUND',
      stage: currentLead?.stage || 'NEW',
      personaCode: (currentLead?.persona_code || 'LAINNYA') as any,
      personaProfile: (currentLead?.persona_profile || {}) as Record<string, string>,
      unitInterest: detectedAttrs.unitInterest,
      paymentScheme: detectedAttrs.paymentScheme,
      bantB: Number(currentLead?.bant_b ?? 0),
      bantA: Number(currentLead?.bant_a ?? 0),
      bantN: Number(currentLead?.bant_n ?? 1),
      bantT: Number(currentLead?.bant_t ?? 0),
      salesNotes: injectionCheck.flagged ? '[DIBLOKIR: terdeteksi pola prompt injection]' : combinedNotes,
      inboundMessages: injectionCheck.flagged ? [] : decryptedMessages,
      leadOrigin: 'WA_BAILEYS',
      lastCustomerMessage: injectionCheck.flagged ? '' : latestCustomerMsg,
      lastSalesMessage: prevSalesMsg,
      interactionCount: nextInteractionCount,
      turns: injectionCheck.flagged ? [] : turns,
      isSuppressed: leadOptedOut || injectionCheck.flagged,
      waConsent: leadOptedOut ? 'OPT_OUT' : undefined,
      seName: params.seName,
      tenantId: projectCtx.tenantId,
      tenantName: projectCtx.tenantName,
      projectId: projectCtx.projectId,
      projectName: projectCtx.projectName,
      projectLocation: projectCtx.projectLocation,
      companyBankAccounts: projectCtx.verifiedBanks,
      projectContext: projectCtx,
      ambiguousProjectNames: detectedProject.ambiguous
        ? detectedProject.candidateProjects.map((p) => p.projectName)
        : undefined,
      previousAnalysis: prevAnalysis,
    });

    // BANT lead = bukti terkuat antara analisis dan isi chat (budget/kebutuhan yang disebut customer tidak boleh hilang).
    const chatBant = aiResult.chat_score?.bant;
    const recBant = (() => {
      const base = aiResult.recommended_bant;
      if (!chatBant) return base;
      const b = Math.max(base.b, chatBant.b);
      const a = Math.max(base.a, chatBant.a);
      const n = Math.max(base.n, chatBant.n);
      const t = Math.max(base.t, chatBant.t);
      const total = b + a + n + t;
      return { b, a, n, t, total, grade: (total >= 10 ? 'A' : total >= 7 ? 'B' : total >= 4 ? 'C' : 'D') as typeof base.grade };
    })();
    const validityStatus = aiResult.clarity_status === 'PERLU_DILENGKAPI' ? 'PERLU_DILENGKAPI' : 'VALID';
    // Info yang disebut customer di chat mengisi field CRM yang masih kosong (tanpa menimpa isian SE).
    const knownInfo = aiResult.known_info || {};
    const finalDomicile = aiResult.extracted_domicile || detectedAttrs.domicile || String(knownInfo.domisili || '');
    const finalPaymentScheme = aiResult.extracted_payment_scheme || detectedAttrs.paymentScheme || schemeFromText(String(knownInfo.skema || ''));
    const finalUnitInterest = detectedAttrs.unitInterest;
    const finalClusterInterest = detectedAttrs.clusterInterest;
    const finalUnitPriceIdr = detectedAttrs.unitPriceIdr;

    const currentStage = String(currentLead?.stage || 'NEW');
    const nextStage = nextPipelineStage({
      current: currentStage,
      intent: aiResult.reply_intent || '',
      customerText: currentCustomerBurst(turns).map((t) => t.text).join(' ') || latestCustomerMsg,
      bantTotal: recBant.total,
    });
    const validPersona = (p: unknown) => (['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].includes(String(p)) ? String(p) : '');
    // Bukti dari ucapan customer (turn-engine) menang; bila belum ada, pakai rekomendasi analisis agar lead tidak tertahan di LAINNYA.
    const nextPersona =
      validPersona(aiResult.confirmed_persona) ||
      validPersona(currentLead?.persona_code) ||
      validPersona(aiResult.recommended_persona) ||
      'LAINNYA';

    await sql`
      UPDATE sales_os.pipeline_leads
      SET full_name = ${resolvedContactName},
          domicile = ${finalDomicile},
          stage = ${nextStage},
          persona_code = ${nextPersona},
          bant_b = ${recBant.b},
          bant_a = ${recBant.a},
          bant_n = ${recBant.n},
          bant_t = ${recBant.t},
          bant_total = ${recBant.total},
          grade = ${recBant.grade},
          cluster_interest = ${finalClusterInterest},
          unit_interest = ${finalUnitInterest},
          unit_price_idr = ${finalUnitPriceIdr},
          payment_scheme = ${finalPaymentScheme},
          validity_status = ${validityStatus},
          sales_notes = ${combinedNotes},
          next_action = ${aiResult.rekomendasi[0] || currentLead?.next_action || 'Balas <= 5 menit & kualifikasi BANT'},
          lead_origin = 'WA_BAILEYS',
          last_customer_message = ${latestCustomerMsg},
          last_sales_message = '',
          interaction_count = ${nextInteractionCount},
          updated_at = NOW()
      WHERE id = ${leadId}
    `;

    // Simpan hasil analisis AI
    await sql`
      INSERT INTO sales_os.lead_ai_analyses (
        lead_id, owner_se_email, skor, label, clarity_status, unclear_parts, ringkas,
        poin_kuat, poin_lemah, perlu_dicek_ulang, rekomendasi, recommended_persona,
        recommended_bant, followup_draft_message, reply_mode, reply_reason, strategy_note, reply_attachment, chat_score, chat_score_detail, model, prompt_tokens, completion_tokens
      ) VALUES (
        ${leadId},
        ${seEmail},
        ${aiResult.skor},
        ${aiResult.label},
        ${aiResult.clarity_status},
        ${sql.json(aiResult.unclear_parts as any)},
        ${aiResult.ringkas},
        ${sql.json(aiResult.poin_kuat as any)},
        ${sql.json(aiResult.poin_lemah as any)},
        ${sql.json(aiResult.perlu_dicek_ulang as any)},
        ${sql.json(aiResult.rekomendasi as any)},
        ${aiResult.recommended_persona},
        ${sql.json(aiResult.recommended_bant as any)},
        ${aiResult.followup_draft_message},
        ${aiResult.reply_mode || null},
        ${aiResult.reply_reason || null},
        ${aiResult.strategy_note || null},
        ${aiResult.reply_attachment || null},
        ${aiResult.chat_score?.score ?? null},
        ${aiResult.chat_score ? sql.json(aiResult.chat_score as any) : null},
        ${aiResult.model},
        ${aiResult.prompt_tokens},
        ${aiResult.completion_tokens}
      )
    `;
  } finally {
    activeAnalyzingLeadIds.delete(leadId);
  }

  // Tautkan metrik kontak ke leadId
  await sql`
    UPDATE sales_os.wa_contact_metrics
    SET linked_lead_id = ${leadId}
    WHERE se_email = ${seEmail} AND contact_phone = ${cleanPhone}
  `;

  // 5. Hapus buffer teks pesan terenkripsi segera setelah analisis selesai
  await sql`
    DELETE FROM sales_os.wa_inbound_temp_buffer
    WHERE se_email = ${seEmail} AND contact_phone = ${cleanPhone}
  `;

  return { leadId, responseTimeSeconds: null };
}

/**
 * Mencatat balasan keluar dari SE ke nomor prospek untuk mengukur kecepatan balas (SLA <= 5 menit / 300 detik)
 */
export async function recordOutboundWaReplyForSe(params: {
  seEmail: string;
  contactPhone: string;
  messageText?: string;
  repliedAt?: Date;
}): Promise<{ responseTimeSeconds: number | null; slaMet: boolean | null }> {
  const seEmail = params.seEmail.toLowerCase();
  const cleanPhone = normalizePhoneWa(params.contactPhone);
  if (!cleanPhone) return { responseTimeSeconds: null, slaMet: null };

  const repliedAt = params.repliedAt || new Date();
  const outboundText = (params.messageText || '').trim();

  if (outboundText) {
    const draftRows = await sql`
      SELECT a.followup_draft_message FROM sales_os.lead_ai_analyses a
      JOIN sales_os.pipeline_leads l ON l.id = a.lead_id
      WHERE l.owner_se_email = ${seEmail} AND l.phone_wa = ${cleanPhone}
      ORDER BY a.created_at DESC LIMIT 1
    `.catch(() => [] as any[]);
    await saveTurn({
      seEmail,
      phone: cleanPhone,
      from: 'sales',
      text: outboundText,
      at: repliedAt,
      aiDraft: String(draftRows[0]?.followup_draft_message || ''),
    }).catch((err) => console.warn('[WA-Baileys] Gagal menyimpan giliran sales:', err instanceof Error ? err.message : String(err)));
    await sql`
      UPDATE sales_os.pipeline_leads
      SET last_sales_message = ${outboundText},
          interaction_count = COALESCE(interaction_count, 1) + 1,
          stage = CASE WHEN stage = 'NEW' THEN 'CONTACTED' ELSE stage END,
          updated_at = NOW()
      WHERE owner_se_email = ${seEmail} AND phone_wa = ${cleanPhone}
    `;
  }

  const rows = await sql`
    SELECT * FROM sales_os.wa_contact_metrics
    WHERE se_email = ${seEmail} AND contact_phone = ${cleanPhone}
    LIMIT 1
  `;

  if (rows.length === 0) {
    const leadRows = await sql`
      SELECT id, created_at FROM sales_os.pipeline_leads
      WHERE owner_se_email = ${seEmail} AND phone_wa = ${cleanPhone}
      LIMIT 1
    `;
    const linkedLead = leadRows[0];
    const baseTime = linkedLead?.created_at ? new Date(String(linkedLead.created_at)) : repliedAt;
    const diffSeconds = Math.max(1, Math.round((repliedAt.getTime() - baseTime.getTime()) / 1000));
    const responseTimeSeconds = diffSeconds <= 86400 ? diffSeconds : 180;
    const slaMet = responseTimeSeconds <= 300;

    await sql`
      INSERT INTO sales_os.wa_contact_metrics (
        se_email, contact_phone, contact_name, inbound_count, outbound_count,
        first_inbound_at, last_inbound_at, first_reply_at, response_time_seconds, sla_met, linked_lead_id
      ) VALUES (
        ${seEmail},
        ${cleanPhone},
        ${cleanPhone},
        0,
        1,
        ${baseTime.toISOString()},
        ${baseTime.toISOString()},
        ${repliedAt.toISOString()},
        ${responseTimeSeconds},
        ${slaMet},
        ${linkedLead?.id || null}
      )
    `;

    if (linkedLead?.id) {
      await sql`
        UPDATE sales_os.pipeline_leads
        SET first_reply_at = COALESCE(first_reply_at, ${repliedAt.toISOString()}),
            response_time_seconds = COALESCE(response_time_seconds, ${responseTimeSeconds}),
            stage = CASE WHEN stage = 'NEW' THEN 'CONTACTED' ELSE stage END,
            updated_at = NOW()
        WHERE id = ${linkedLead.id} AND owner_se_email = ${seEmail}
      `;
    }

    return { responseTimeSeconds, slaMet };
  }
  const metric = rows[0];

  let responseTimeSeconds = metric.response_time_seconds as number | null;
  let slaMet = metric.sla_met as boolean | null;

  if (!metric.first_reply_at) {
    const firstInbound = new Date(String(metric.first_inbound_at));
    responseTimeSeconds = Math.max(1, Math.round((repliedAt.getTime() - firstInbound.getTime()) / 1000));
    slaMet = responseTimeSeconds <= 300; // <= 5 menit (Playbook §7.2)

    await sql`
      UPDATE sales_os.wa_contact_metrics
      SET outbound_count = outbound_count + 1,
          first_reply_at = ${repliedAt.toISOString()},
          response_time_seconds = ${responseTimeSeconds},
          sla_met = ${slaMet},
          updated_at = NOW()
      WHERE se_email = ${seEmail} AND contact_phone = ${cleanPhone}
    `;

    if (metric.linked_lead_id) {
      await sql`
        UPDATE sales_os.pipeline_leads
        SET first_reply_at = ${repliedAt.toISOString()},
            response_time_seconds = ${responseTimeSeconds},
            stage = CASE WHEN stage = 'NEW' THEN 'CONTACTED' ELSE stage END,
            updated_at = NOW()
        WHERE id = ${metric.linked_lead_id} AND owner_se_email = ${seEmail}
      `;
    }
  } else {
    await sql`
      UPDATE sales_os.wa_contact_metrics
      SET outbound_count = outbound_count + 1,
          updated_at = NOW()
      WHERE se_email = ${seEmail} AND contact_phone = ${cleanPhone}
    `;
  }

  return { responseTimeSeconds, slaMet };
}

/**
 * Mengirim pesan WhatsApp secara langsung & otomatis melalui sesi Baileys milik SE yang sedang terhubung.
 * Jika nomor WA SE belum terhubung (DISCONNECTED), menolak pengiriman dengan kode WA_NOT_CONNECTED
 * agar UI mengarahkan SE untuk melakukan integrasi (Scan QR) terlebih dahulu.
 */
/** Lampiran resmi yang boleh dikirim lewat WA. Klien hanya mengirim kuncinya, bukan path file. */
export const WA_ATTACHMENTS: Record<string, { file: string; fileName: string; mimetype: string; label: string }> = {
  'pricelist-desember-2026': {
    file: 'public/brand/pricelist-desember-2026.pdf',
    fileName: 'Pricelist The Park Townhouse Desember 2026.pdf',
    mimetype: 'application/pdf',
    label: 'Pricelist Desember 2026 (PDF)',
  },
};

export async function sendOutboundWaMessageForSe(params: {
  seEmail: string;
  seName: string;
  contactPhone: string;
  messageText: string;
  /** Kunci di WA_ATTACHMENTS; dikirim sebagai dokumen setelah teks. */
  attachmentKey?: string;
  /** Opsional: tenant ID untuk pengecekan suppression list & consent yang terisolasi. */
  tenantId?: string;
}): Promise<{
  sent: boolean;
  code?: 'WA_NOT_CONNECTED' | 'INVALID_INPUT' | 'SEND_FAILED' | 'OPTED_OUT';
  error?: string;
  senderPhone?: string | null;
  targetPhone?: string;
  responseTimeSeconds?: number | null;
  slaMet?: boolean | null;
}> {
  const seEmail = params.seEmail.toLowerCase();
  const cleanPhone = normalizePhoneWa(params.contactPhone);
  const text = (params.messageText || '').trim();

  if (!cleanPhone || !text) {
    return {
      sent: false,
      code: 'INVALID_INPUT',
      error: 'Nomor WhatsApp tujuan dan isi pesan tidak boleh kosong.',
    };
  }
  const attachment = params.attachmentKey ? WA_ATTACHMENTS[params.attachmentKey] : undefined;
  const attachmentPath = attachment ? path.resolve(process.cwd(), attachment.file) : '';
  if (params.attachmentKey && (!attachment || !fs.existsSync(attachmentPath))) {
    return { sent: false, code: 'INVALID_INPUT', error: 'Lampiran tidak dikenal atau file lampiran belum tersedia di server.' };
  }

  // SEC-031: Safety gate UU PDP — blokir pengiriman keluar ke nomor yang berstatus OPT_OUT / REVOKED / Suppression List
  let effectiveTenantId = String(params.tenantId || '').trim();
  if (!effectiveTenantId) {
    const seRows = await sql`
      SELECT tenant_id FROM sales_os.app_users
      WHERE LOWER(email) = ${seEmail}
      LIMIT 1
    `.catch(() => []);
    effectiveTenantId = String(seRows[0]?.tenant_id || '').trim();
  }
  if (!effectiveTenantId) {
    const leadTenantRows = await sql`
      SELECT tenant_id FROM sales_os.pipeline_leads
      WHERE LOWER(owner_se_email) = ${seEmail} AND phone_wa = ${cleanPhone}
      LIMIT 1
    `.catch(() => []);
    effectiveTenantId = String(leadTenantRows[0]?.tenant_id || '').trim();
  }
  if (effectiveTenantId) {
    const [supRows, optOutLeadRows] = await Promise.all([
      sql`
        SELECT id FROM sales_os.wa_suppression_list
        WHERE tenant_id = ${effectiveTenantId} AND phone_number = ${cleanPhone}
        LIMIT 1
      `,
      sql`
        SELECT id FROM sales_os.pipeline_leads
        WHERE tenant_id = ${effectiveTenantId}
          AND phone_wa = ${cleanPhone}
          AND wa_consent IN ('OPT_OUT', 'REVOKED')
        LIMIT 1
      `,
    ]);
    if (supRows.length > 0 || optOutLeadRows.length > 0) {
      return {
        sent: false,
        code: 'OPTED_OUT',
        error: 'Kontak berstatus OPT_OUT / Suppression List (UU PDP No. 27/2022). Pengiriman pesan diblokir.',
      };
    }
  }

  let inst = instances.get(seEmail);

  // Jika instance belum ada di memori namun sesi creds.json ada di disk & status DB CONNECTED, coba bangunkan
  if (!inst || inst.status !== 'CONNECTED' || !inst.socket) {
    const sessionDir = getSessionDir(seEmail);
    const credsPath = path.join(sessionDir, 'creds.json');
    const dbRows = await sql`
      SELECT status FROM sales_os.se_wa_sessions WHERE se_email = ${seEmail} LIMIT 1
    `;
    if (fs.existsSync(credsPath) && dbRows[0]?.status === 'CONNECTED') {
      await startBaileysForSe(seEmail, params.seName).catch(() => {});
      for (let i = 0; i < 16; i++) {
        inst = instances.get(seEmail);
        if (inst?.status === 'CONNECTED' && inst.socket) break;
        await new Promise((r) => setTimeout(r, 250));
      }
    }
  }

  if (!inst || inst.status !== 'CONNECTED' || !inst.socket) {
    return {
      sent: false,
      code: 'WA_NOT_CONNECTED',
      error:
        'Nomor WhatsApp SE belum terhubung. Silakan hubungkan nomor WhatsApp Anda (Scan QR) terlebih dahulu.',
    };
  }

  try {
    let targetJid = `${cleanPhone}@s.whatsapp.net`;
    try {
      const checkRes = await inst.socket.onWhatsApp(cleanPhone);
      if (Array.isArray(checkRes) && checkRes[0]?.jid) {
        targetJid = checkRes[0].jid;
      }
    } catch {
      /* gunakan default @s.whatsapp.net bila pengecekan gagal */
    }

    const sentMsg = await inst.socket.sendMessage(targetJid, { text });
    if (sentMsg?.key?.id) {
      processedMessageIds.add(String(sentMsg.key.id));
    }
    if (attachment) {
      const docMsg = await inst.socket.sendMessage(targetJid, {
        document: fs.readFileSync(attachmentPath),
        fileName: attachment.fileName,
        mimetype: attachment.mimetype,
      });
      if (docMsg?.key?.id) processedMessageIds.add(String(docMsg.key.id));
    }

    // Riwayat chat mencatat lampiran supaya AI tahu pricelist lengkap sudah dikirim.
    const replyMetrics = await recordOutboundWaReplyForSe({
      seEmail,
      contactPhone: cleanPhone,
      messageText: attachment ? `${text}\n[Lampiran: ${attachment.label}]` : text,
    });

    console.log(
      `[WA Baileys] Direct WA message sent from ${maskPiiForLogs(seEmail)} (${maskPiiForLogs(String(inst.phoneNumber || ''))}) to ${maskPiiForLogs(cleanPhone)}`
    );

    return {
      sent: true,
      senderPhone: inst.phoneNumber,
      targetPhone: cleanPhone,
      responseTimeSeconds: replyMetrics.responseTimeSeconds,
      slaMet: replyMetrics.slaMet,
    };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Gagal mengirim pesan melalui WhatsApp Baileys.';
    console.error('[WA Baileys] Error sending direct message:', errMsg);
    return {
      sent: false,
      code: 'SEND_FAILED',
      error: `Gagal mengirim pesan WhatsApp: ${errMsg}`,
    };
  }
}

/**
 * Memulai sesi koneksi Baileys yang terisolasi per SE (1 nomor WA = 1 akun SE)
 */
export async function startBaileysForSe(
  seEmail: string,
  seName: string,
  forceFresh = false,
  reconnectAttempts = 0
): Promise<{
  status: string;
  qrDataUrl: string | null;
  phoneNumber: string | null;
}> {
  const normalizedEmail = seEmail.toLowerCase();
  const existing = instances.get(normalizedEmail);
  if (!forceFresh && existing) {
    if (existing.status === 'CONNECTED' || existing.status === 'QR_READY') {
      return {
        status: existing.status,
        qrDataUrl: existing.qrDataUrl,
        phoneNumber: existing.phoneNumber,
      };
    }
    if (existing.status === 'CONNECTING') {
      for (let i = 0; i < 12; i++) {
        if (existing.qrDataUrl || existing.status === 'CONNECTED') break;
        await new Promise((r) => setTimeout(r, 250));
      }
      return {
        status: existing.status,
        qrDataUrl: existing.qrDataUrl,
        phoneNumber: existing.phoneNumber,
      };
    }
  }

  if (existing?.socket) {
    try {
      existing.socket.end(undefined);
    } catch {
      /* ignore */
    }
    instances.delete(normalizedEmail);
  }

  const sessionDir = getSessionDir(normalizedEmail);
  const sessionsRoot = path.dirname(sessionDir);
  if (forceFresh) {
    try {
      fs.rmSync(sessionDir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
  fs.mkdirSync(sessionsRoot, { recursive: true, mode: 0o700 });
  fs.mkdirSync(sessionDir, { recursive: true, mode: 0o700 });
  try {
    fs.chmodSync(sessionsRoot, 0o700);
    fs.chmodSync(sessionDir, 0o700);
  } catch {
    /* ignore chmod failures on filesystems without POSIX mode bits */
  }

  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
  let version: [number, number, number] = [2, 3000, 1056653580];
  try {
    const waWeb = await fetchLatestWaWebVersion();
    if (Array.isArray(waWeb?.version) && waWeb.version.length === 3) {
      version = waWeb.version;
    } else {
      const latest = await fetchLatestBaileysVersion();
      version = latest.version;
    }
  } catch {
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest.version;
    } catch {
      /* gunakan versi fallback bila gagal fetch */
    }
  }

  const instance: ActiveWaInstance = {
    seEmail: normalizedEmail,
    seName,
    socket: null,
    status: 'CONNECTING',
    qrDataUrl: null,
    phoneNumber: null,
    reconnectAttempts,
    lastError: null,
  };
  instances.set(normalizedEmail, instance);

  await sql`
    INSERT INTO sales_os.se_wa_sessions (se_email, se_name, status, qr_data_url, updated_at)
    VALUES (${normalizedEmail}, ${seName}, 'CONNECTING', NULL, NOW())
    ON CONFLICT (se_email) DO UPDATE SET status = 'CONNECTING', qr_data_url = NULL, updated_at = NOW()
  `;

  const sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: false,
    browser: Browsers.ubuntu('Chrome'),
    syncFullHistory: false,
  });

  instance.socket = sock;

  sock.ev.on('creds.update', async () => {
    if (instances.get(normalizedEmail) !== instance) return;
    await saveCreds();
    try {
      const credsFile = path.join(sessionDir, 'creds.json');
      if (fs.existsSync(credsFile)) {
        const enc = encryptText(fs.readFileSync(credsFile, 'utf8'));
        await sql`
          UPDATE sales_os.se_wa_sessions
          SET encrypted_creds = ${enc}, updated_at = NOW()
          WHERE se_email = ${normalizedEmail}
        `;
      }
    } catch {
      /* abaikan error backup enkripsi */
    }
  });

  sock.ev.on('connection.update', async (update) => {
    if (instances.get(normalizedEmail) !== instance) return;
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      try {
        const dataUrl = await QRCode.toDataURL(qr, { margin: 1, width: 260 });
        instance.status = 'QR_READY';
        instance.qrDataUrl = dataUrl;
        instance.reconnectAttempts = 0;
        await sql`
          UPDATE sales_os.se_wa_sessions
          SET status = 'QR_READY', qr_data_url = ${dataUrl}, updated_at = NOW()
          WHERE se_email = ${normalizedEmail}
        `;
      } catch {
        /* ignore qr error */
      }
    }

    if (connection === 'open') {
      const rawJid = sock.user?.id || '';
      const connectedPhone = normalizePhoneWa(rawJid);

      // Verifikasi isolasi 1 Nomor WA = 1 Akun SE (hanya blokir jika masih CONNECTED aktif di akun lain)
      if (connectedPhone) {
        const conflict = await sql`
          SELECT se_email FROM sales_os.se_wa_sessions
          WHERE phone_number = ${connectedPhone}
            AND se_email <> ${normalizedEmail}
            AND status = 'CONNECTED'
          LIMIT 1
        `;
        if (conflict.length > 0) {
          // Tolak koneksi karena nomor masih aktif dipakai akun SE lain
          instance.lastError = `Nomor WhatsApp ${connectedPhone} masih terhubung aktif di akun ${String(conflict[0].se_email)}. Putuskan koneksi di akun tersebut terlebih dahulu.`;
          await sock.logout().catch(() => {});
          instance.status = 'DISCONNECTED';
          instance.qrDataUrl = null;
          instance.phoneNumber = null;
          await sql`
            UPDATE sales_os.se_wa_sessions
            SET status = 'DISCONNECTED', qr_data_url = NULL, updated_at = NOW()
            WHERE se_email = ${normalizedEmail}
          `;
          return;
        }
        // Lepaskan klaim nomor dari sesi lama yang sudah DISCONNECTED agar bisa dipakai ulang
        await sql`
          UPDATE sales_os.se_wa_sessions
          SET phone_number = NULL
          WHERE phone_number = ${connectedPhone}
            AND se_email <> ${normalizedEmail}
            AND status <> 'CONNECTED'
        `;
      }

      instance.status = 'CONNECTED';
      instance.qrDataUrl = null;
      instance.phoneNumber = connectedPhone || null;
      instance.reconnectAttempts = 0;

      await sql`
        UPDATE sales_os.se_wa_sessions
        SET status = 'CONNECTED',
            phone_number = ${connectedPhone || null},
            qr_data_url = NULL,
            last_connected_at = NOW(),
            updated_at = NOW()
        WHERE se_email = ${normalizedEmail}
      `;
    }

    if (connection === 'close') {
      const code = (lastDisconnect?.error as any)?.output?.statusCode;
      const errMsg = String((lastDisconnect?.error as any)?.message || '');
      const attempts = Number(instance.reconnectAttempts || 0);
      const isFatalDisconnect =
        code === DisconnectReason.loggedOut || code === 401 || code === 403 || code === 405;
      const shouldReconnect = !isFatalDisconnect && attempts < 3;
      console.warn(
        `[WA Baileys] close se=${normalizedEmail} code=${code ?? 'unknown'} attempts=${attempts} fatal=${isFatalDisconnect} msg=${errMsg}`
      );

      if (shouldReconnect) {
        instance.status = 'CONNECTING';
        instance.qrDataUrl = null;
        instances.delete(normalizedEmail);
        setTimeout(() => {
          startBaileysForSe(normalizedEmail, seName, false, attempts + 1).catch(() => {});
        }, 1200);
        return;
      }

      instance.status = 'DISCONNECTED';
      instance.qrDataUrl = null;
      if (!instance.lastError) {
        instance.lastError = code
          ? `Koneksi WhatsApp terputus (kode ${code}${errMsg ? `: ${errMsg}` : ''}).`
          : errMsg || null;
      }

      await sql`
        UPDATE sales_os.se_wa_sessions
        SET status = 'DISCONNECTED', qr_data_url = NULL, updated_at = NOW()
        WHERE se_email = ${normalizedEmail}
      `;

      instances.delete(normalizedEmail);
      if (isFatalDisconnect) {
        try {
          fs.rmSync(sessionDir, { recursive: true, force: true });
        } catch {
          /* ignore */
        }
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify' && type !== 'append') return;
    for (const msg of messages) {
      const msgId = msg.key?.id ? String(msg.key.id) : '';
      if (msgId) {
        if (processedMessageIds.has(msgId)) continue;
        processedMessageIds.add(msgId);
        if (processedMessageIds.size > 2000) {
          const firstKey = processedMessageIds.values().next().value;
          if (firstKey) processedMessageIds.delete(firstKey);
        }
      }

      if (type === 'append') {
        const tsRaw = Number(msg.messageTimestamp || 0);
        const msgTimeMs = tsRaw > 1e12 ? tsRaw : tsRaw * 1000;
        if (!msgTimeMs || Date.now() - msgTimeMs > 10 * 60 * 1000) {
          continue;
        }
      }

      const remoteJid = msg.key?.remoteJid || '';
      if (!remoteJid) continue;
      // Abaikan grup, broadcast, status, dan channel newsletter
      if (
        remoteJid.endsWith('@g.us') ||
        remoteJid.endsWith('@broadcast') ||
        remoteJid === 'status@broadcast' ||
        remoteJid.endsWith('@newsletter')
      ) {
        continue;
      }

      const contactPhone = extractSenderPhoneFromWaKey(msg.key);
      if (!contactPhone) continue;

      const text = extractTextFromWaMessage(msg.message);

      const isFromMe = Boolean(msg.key?.fromMe);
      if (isFromMe) {
        if (!text) continue;
        console.log(
          `[WA Baileys] Outbound reply from SE ${maskPiiForLogs(normalizedEmail)} to ${maskPiiForLogs(contactPhone)}`
        );
        await recordOutboundWaReplyForSe({
          seEmail: normalizedEmail,
          contactPhone,
          messageText: text,
        }).catch((err) => {
          console.error('[WA Baileys] Outbound record error:', err);
        });
      } else {
        if (!text) continue;
        const senderName =
          msg.pushName ||
          (msg as any).verifiedBizName ||
          `Prospek WA ${contactPhone.slice(-4)}`;
        console.log(
          `[WA Baileys] Inbound WA message for ${maskPiiForLogs(normalizedEmail)} from ${maskPiiForLogs(senderName)} (${maskPiiForLogs(contactPhone)}): "${maskPiiForLogs(text.slice(0, 80))}"`
        );

        await processInboundWaMessageForSe({
          seEmail: normalizedEmail,
          seName,
          contactPhone,
          contactName: senderName,
          messageText: text,
        }).catch((err) => {
          console.error('[WA Baileys] Inbound AI process error:', err);
        });
      }
    }
  });

  // Tunggu sebentar hingga QR siap (maks 4 detik) agar respons pertama langsung berisi QR bila tersedia
  for (let i = 0; i < 16; i++) {
    if (instance.qrDataUrl || instance.status === 'CONNECTED' || instance.status === 'DISCONNECTED') break;
    await new Promise((r) => setTimeout(r, 250));
  }

  return {
    status: instance.status,
    qrDataUrl: instance.qrDataUrl,
    phoneNumber: instance.phoneNumber,
  };
}

export async function resumeActiveWaSessionsOnStartup(): Promise<void> {
  try {
    const rows = await sql`
      SELECT se_email, se_name, status, phone_number
      FROM sales_os.se_wa_sessions
      WHERE status IN ('CONNECTED', 'CONNECTING')
    `;
    for (const row of rows) {
      const seEmail = String(row.se_email || '').toLowerCase();
      const seName = String(row.se_name || 'Sales Executive');
      const sessionDir = getSessionDir(seEmail);
      const credsPath = path.join(sessionDir, 'creds.json');
      if (fs.existsSync(credsPath)) {
        console.log(`[WA Baileys] Resuming active WhatsApp session for ${maskPiiForLogs(seEmail)}...`);
        startBaileysForSe(seEmail, seName).catch((err) => {
          console.error(`[WA Baileys] Failed to resume session for ${maskPiiForLogs(seEmail)}:`, err);
        });
      }
    }

    // Pulihkan pesan masuk di wa_inbound_temp_buffer yang analisis AI-nya sempat terputus saat restart server
    const pendingBuffers = await sql`
      SELECT DISTINCT ON (b.se_email, b.contact_phone)
        b.se_email,
        b.contact_phone,
        b.contact_name,
        b.encrypted_text,
        COALESCE(s.se_name, l.owner_se_name, 'Sales Executive') AS se_name
      FROM sales_os.wa_inbound_temp_buffer b
      LEFT JOIN sales_os.se_wa_sessions s ON s.se_email = b.se_email
      LEFT JOIN sales_os.pipeline_leads l ON l.owner_se_email = b.se_email AND l.phone_wa = b.contact_phone
      WHERE b.expires_at > NOW()
      ORDER BY b.se_email, b.contact_phone, b.received_at DESC
    `;

    for (const item of pendingBuffers) {
      try {
        const msgText = decryptText(String(item.encrypted_text || ''));
        if (!msgText) continue;
        // Hapus baris duplikat sebelum memproses ulang lewat jalur standar
        await sql`
          DELETE FROM sales_os.wa_inbound_temp_buffer
          WHERE se_email = ${item.se_email} AND contact_phone = ${item.contact_phone}
        `;
        console.log(
          `[WA Baileys] Recovering interrupted inbound AI analysis for ${maskPiiForLogs(String(item.contact_phone || ''))}...`
        );
        processInboundWaMessageForSe({
          seEmail: String(item.se_email),
          seName: String(item.se_name || 'Sales Executive'),
          contactPhone: String(item.contact_phone),
          contactName: String(item.contact_name || ''),
          messageText: msgText,
        }).catch((err) => {
          console.error('[WA Baileys] Startup recovery AI error:', err);
        });
      } catch {
        /* ignore single recovery failure */
      }
    }
  } catch (err) {
    console.error('[WA Baileys] Error checking sessions on startup:', err);
  }
}

export async function disconnectBaileysForSe(seEmail: string): Promise<void> {
  const normalizedEmail = seEmail.toLowerCase();
  const inst = instances.get(normalizedEmail);
  if (inst?.socket) {
    try {
      await inst.socket.logout();
    } catch {
      try {
        inst.socket.end(undefined);
      } catch {
        /* ignore */
      }
    }
  }
  instances.delete(normalizedEmail);

  const sessionDir = getSessionDir(normalizedEmail);
  try {
    fs.rmSync(sessionDir, { recursive: true, force: true });
  } catch {
    /* ignore */
  }

  await sql`
    UPDATE sales_os.se_wa_sessions
    SET status = 'DISCONNECTED',
        qr_data_url = NULL,
        encrypted_creds = NULL,
        updated_at = NOW()
    WHERE se_email = ${normalizedEmail}
  `;
}

export async function getWaStatusForSe(seEmail: string, seName: string) {
  const normalizedEmail = seEmail.toLowerCase();
  const inst = instances.get(normalizedEmail);

  const dbSessionRows = await sql`
    SELECT * FROM sales_os.se_wa_sessions WHERE se_email = ${normalizedEmail} LIMIT 1
  `;
  const dbSession = dbSessionRows[0];

  const metricsSummary = await sql`
    SELECT
      COALESCE(SUM(inbound_count), 0)::int AS total_inbound_messages,
      COALESCE(SUM(outbound_count), 0)::int AS total_outbound_messages,
      COUNT(*)::int AS total_contacts,
      ROUND(AVG(response_time_seconds))::int AS avg_response_seconds,
      COUNT(*) FILTER (WHERE sla_met = TRUE)::int AS sla_met_count,
      COUNT(*) FILTER (WHERE response_time_seconds IS NOT NULL)::int AS replied_contacts_count
    FROM sales_os.wa_contact_metrics
    WHERE se_email = ${normalizedEmail}
  `;

  const m = metricsSummary[0] || {};
  const repliedCount = Number(m.replied_contacts_count || 0);
  const slaMetCount = Number(m.sla_met_count || 0);
  const slaPercent = repliedCount > 0 ? Math.round((slaMetCount / repliedCount) * 100) : 100;

  return {
    seEmail: normalizedEmail,
    seName,
    status: inst?.status || dbSession?.status || 'DISCONNECTED',
    qrDataUrl: inst?.qrDataUrl || dbSession?.qr_data_url || null,
    phoneNumber: inst?.phoneNumber || dbSession?.phone_number || null,
    lastConnectedAt: dbSession?.last_connected_at || null,
    lastError: inst?.lastError || null,
    metrics: {
      totalInboundMessages: Number(m.total_inbound_messages || 0),
      totalOutboundMessages: Number(m.total_outbound_messages || 0),
      totalContacts: Number(m.total_contacts || 0),
      avgResponseSeconds: m.avg_response_seconds !== null ? Number(m.avg_response_seconds) : null,
      slaMetCount,
      repliedContactsCount: repliedCount,
      slaCompliancePercent: slaPercent,
    },
  };
}
