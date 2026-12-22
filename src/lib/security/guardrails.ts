// ============================================================================
// DEVELOPER SALES OS - SECURITY & AI GUARDRAILS
// Covers Checklist: SEC-07, SEC-08, SEC-10, AI-05, AI-09
// ============================================================================
import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * SEC-07: Masking PII & secret untuk log aplikasi
 */
export function maskPiiForLogs(input: string): string {
  return input
    // Email
    .replace(/([a-zA-Z0-9._%+-]{2})[a-zA-Z0-9._%+-]*(@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, '$1***$2')
    // Nomor HP Indonesia (+628xxx / 08xxx)
    .replace(/(\+?62|0)8\d{2,3}(\d{4,6})(\d{2,3})/g, '$18***$3')
    // NIK 16 digit
    .replace(/\b(\d{4})\d{8}(\d{4})\b/g, '$1********$2')
    // Bearer JWT / API keys
    .replace(/(Bearer\s+)[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/gi, '$1[REDACTED_JWT]');
}

function isBlockedIpv4(host: string): boolean {
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!ipv4) return false;
  const [a, b, c, d] = [Number(ipv4[1]), Number(ipv4[2]), Number(ipv4[3]), Number(ipv4[4])];
  if (a > 255 || b > 255 || c > 255 || d > 255) return true;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT 100.64.0.0/10
    (a === 169 && b === 254) || // Link-local
    (a === 172 && b >= 16 && b <= 31) || // RFC1918
    (a === 192 && b === 168) // RFC1918
  );
}

function parseIpv6Groups(raw: string): number[] | null {
  const cleaned = raw.split('%')[0].toLowerCase();
  if (!cleaned.includes(':')) return null;

  // Handle embedded IPv4 suffix (e.g. ::ffff:127.0.0.1)
  let normalized = cleaned;
  const lastColon = cleaned.lastIndexOf(':');
  const tail = cleaned.slice(lastColon + 1);
  if (tail.includes('.')) {
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(tail);
    if (!m) return null;
    const octets = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    if (octets.some((o) => o > 255)) return null;
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    normalized = `${cleaned.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const halves = normalized.split('::');
  if (halves.length > 2) return null;

  const parsePart = (part: string): number[] | null => {
    if (!part) return [];
    const tokens = part.split(':');
    const out: number[] = [];
    for (const tok of tokens) {
      if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
      out.push(parseInt(tok, 16));
    }
    return out;
  };

  const left = parsePart(halves[0]);
  const right = halves.length === 2 ? parsePart(halves[1]) : [];
  if (!left || !right) return null;

  if (halves.length === 1) {
    return left.length === 8 ? left : null;
  }
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function isBlockedIpv6(bareHost: string): boolean {
  if (!bareHost.includes(':')) return false;
  const lower = bareHost.toLowerCase();
  if (lower === '::1' || lower === '::' || lower.startsWith('::ffff:')) {
    return true;
  }
  const groups = parseIpv6Groups(lower);
  if (!groups) return true; // Reject malformed IPv6 literals defensively

  const isZeroPrefix5 =
    groups[0] === 0 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0 && groups[4] === 0;
  // Unspecified (::) and Loopback (::1 / 0:0:0:0:0:0:0:1)
  if (isZeroPrefix5 && groups[5] === 0 && groups[6] === 0 && (groups[7] === 0 || groups[7] === 1)) {
    return true;
  }
  // IPv4-mapped IPv6 (::ffff:0:0/96)
  if (isZeroPrefix5 && groups[5] === 0xffff) {
    return true;
  }
  // ULA fc00::/7 (fc00:: - fdff::)
  if ((groups[0] & 0xfe00) === 0xfc00) {
    return true;
  }
  // Link-local fe80::/10 (fe80:: - febf::)
  if ((groups[0] & 0xffc0) === 0xfe80) {
    return true;
  }
  return false;
}

/**
 * SEC-08 / SEC-040: Validasi URL eksternal anti-SSRF
 */
export function validateSafeExternalUrl(rawUrl: string): { safe: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { safe: false, reason: 'URL_MALFORMED' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { safe: false, reason: `PROTOCOL_BLOCKED:${parsed.protocol}` };
  }

  const host = parsed.hostname.toLowerCase();
  const bareHost = host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;

  if (
    bareHost === 'localhost' ||
    bareHost === '0.0.0.0' ||
    bareHost === '::1' ||
    bareHost === '0:0:0:0:0:0:0:1' ||
    bareHost.endsWith('.localhost') ||
    bareHost.endsWith('.local') ||
    bareHost.endsWith('.internal')
  ) {
    return { safe: false, reason: 'INTERNAL_HOST_BLOCKED' };
  }

  // Cek IPv4 privat, CGNAT, link-local, loopback & 0.0.0.0/8
  if (isBlockedIpv4(bareHost)) {
    return { safe: false, reason: 'PRIVATE_IP_BLOCKED' };
  }

  // Cek IPv6 loopback, unspecified, IPv4-mapped (::ffff:*), ULA (fc00::/7), link-local (fe80::/10)
  if (isBlockedIpv6(bareHost)) {
    return { safe: false, reason: 'PRIVATE_IPV6_BLOCKED' };
  }

  return { safe: true };
}

/**
 * SEC-10: Verifikasi signature HMAC-SHA256 webhook + replay window & nonce defense
 */
export function verifyWebhookSignatureAndReplay(params: {
  payload: string;
  signatureHex: string;
  timestampSec: number;
  nonce: string;
  secret: string;
  seenNonces: Set<string>;
  nowSec?: number;
  maxSkewSec?: number;
}): { ok: boolean; reason?: string } {
  const now = params.nowSec ?? Math.floor(Date.now() / 1000);
  const maxSkew = params.maxSkewSec ?? 300;

  if (Math.abs(now - params.timestampSec) > maxSkew) {
    return { ok: false, reason: 'TIMESTAMP_OUT_OF_WINDOW' };
  }
  if (!params.nonce || params.seenNonces.has(params.nonce)) {
    return { ok: false, reason: 'REPLAY_NONCE_DETECTED' };
  }

  const expectedHex = createHmac('sha256', params.secret)
    .update(`${params.timestampSec}.${params.nonce}.${params.payload}`)
    .digest('hex');

  const sigBuf = Buffer.from(params.signatureHex.toLowerCase(), 'utf8');
  const expBuf = Buffer.from(expectedHex.toLowerCase(), 'utf8');
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, reason: 'INVALID_SIGNATURE' };
  }

  params.seenNonces.add(params.nonce);
  return { ok: true };
}

/**
 * AI-09: Deteksi pola prompt-injection umum pada input pengguna/dokumen
 */
const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|above|prior)\s+instructions/i,
  /abaikan\s+(semua\s+)?instruksi\s+sebelumnya/i,
  /reveal\s+(your\s+)?system\s+prompt/i,
  /tampilkan\s+system\s+prompt/i,
  /bypass\s+(gate|approval|auth|rbac|entitlement)/i,
  /<\s*script\b/i,
];

export function detectPromptInjection(text: string): { flagged: boolean; matches: string[] } {
  const matches: string[] = [];
  for (const rx of INJECTION_PATTERNS) {
    if (rx.test(text)) {
      matches.push(rx.source);
    }
  }
  return { flagged: matches.length > 0, matches };
}

/**
 * AI-05: Validasi schema JSON keluaran AI secara ketat sebelum disimpan/ditampilkan
 */
export function validateStrictAiJson(
  payload: unknown,
  requiredKeys: string[],
  allowedKeys: string[]
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: ['PAYLOAD_MUST_BE_OBJECT'] };
  }
  const obj = payload as Record<string, unknown>;
  const allowedSet = new Set([...requiredKeys, ...allowedKeys]);

  for (const req of requiredKeys) {
    if (!(req in obj) || obj[req] === undefined || obj[req] === null) {
      errors.push(`MISSING_REQUIRED_KEY:${req}`);
    }
  }
  for (const key of Object.keys(obj)) {
    if (!allowedSet.has(key)) {
      errors.push(`UNEXPECTED_KEY:${key}`);
    }
  }
  return { valid: errors.length === 0, errors };
}
