import crypto from 'node:crypto';

const DEFAULT_SECRET = 'andara-sales-os-wa-isolation-key-2026-prod';

function getKey(): Buffer {
  const secret = process.env.WA_ENCRYPTION_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || secret === DEFAULT_SECRET)) {
    throw new Error('WA_ENCRYPTION_SECRET wajib dikonfigurasi dengan secret unik pada mode produksi.');
  }
  return crypto.createHash('sha256').update(secret || DEFAULT_SECRET).digest();
}

/**
 * Enkripsi AES-256-GCM untuk kredensial Baileys & buffer pesan sementara per SE
 */
export function encryptText(plainText: string): string {
  const iv = crypto.randomBytes(12);
  const key = getKey();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptText(cipherPayload: string): string {
  const parts = cipherPayload.split('.');
  if (parts.length !== 3) throw new Error('Format payload terenkripsi tidak valid');
  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  if (iv.length !== 12 || tag.length !== 16) {
    throw new Error('IV atau authentication tag AES-GCM tidak valid');
  }
  const key = getKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
