import crypto from 'node:crypto';
import fsSync from 'node:fs';
import path from 'node:path';
import type postgres from 'postgres';

let driveEnvLoaded = false;
function ensureDriveEnvLoaded(): void {
  if (driveEnvLoaded && process.env.GOOGLE_DRIVE_CLIENT_ID && process.env.GOOGLE_DRIVE_CLIENT_SECRET) {
    return;
  }
  driveEnvLoaded = true;
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fsSync.existsSync(envPath)) return;
    const raw = fsSync.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      if (!/^(GOOGLE_DRIVE_|DRIVE_TOKEN_)/.test(key)) continue;
      if (process.env[key]) continue;
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  } catch {
    // ignore
  }
}

const GOOGLE_OAUTH_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_OAUTH_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';
const GOOGLE_DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const GOOGLE_DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

export const DRIVE_ROOT_FOLDER_NAME = 'Bank Konten - Developer Sales OS';
export const DRIVE_CALENDAR_SUBFOLDER_NAME = 'Hasil Kalender Konten';

export const DRIVE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'openid',
  'email',
].join(' ');

export type DriveScopeMode = 'ALL_PROJECTS' | 'SELECTED_PROJECTS';
export type ContentBankMediaType = 'IMAGE' | 'VIDEO' | 'PDF' | 'DOCUMENT' | 'OTHER';
export type ContentBankSource = 'MANUAL_UPLOAD' | 'DRIVE_PICKER' | 'DRIVE_SYNC' | 'CONTENT_CALENDAR';

export interface DriveConnectionRow {
  id: string;
  tenant_id: string;
  label: string;
  google_email: string;
  google_account_id: string;
  scope_mode: DriveScopeMode;
  root_folder_id: string;
  root_folder_name: string;
  encrypted_refresh_token: string;
  encrypted_access_token: string;
  token_expires_at: string | Date | null;
  status: 'ACTIVE' | 'RECONNECT_REQUIRED' | 'DISCONNECTED';
  last_health_check_at: string | Date | null;
  last_error: string;
  connected_by_email: string;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface DriveConfigStatus {
  configured: boolean;
  clientIdSet: boolean;
  clientSecretSet: boolean;
  redirectUri: string;
  pickerApiKey: string;
}

export function getGoogleDriveConfig(): DriveConfigStatus {
  ensureDriveEnvLoaded();
  const clientId = String(process.env.GOOGLE_DRIVE_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.GOOGLE_DRIVE_CLIENT_SECRET || '').trim();
  const redirectUri = String(
    process.env.GOOGLE_DRIVE_REDIRECT_URI ||
      'https://developerproperti.giivepro.com/api/content-bank/oauth/callback'
  ).trim();
  const pickerApiKey = String(process.env.GOOGLE_DRIVE_PICKER_API_KEY || '').trim();
  return {
    configured: Boolean(clientId && clientSecret),
    clientIdSet: Boolean(clientId),
    clientSecretSet: Boolean(clientSecret),
    redirectUri,
    pickerApiKey,
  };
}

const DEFAULT_DRIVE_FALLBACK_KEY = 'devos-fallback-drive-key-please-set-env';

function getEncryptionKey(): Buffer {
  ensureDriveEnvLoaded();
  const raw =
    String(process.env.DRIVE_TOKEN_ENCRYPTION_KEY || '').trim() ||
    String(process.env.JWT_SECRET || '').trim() ||
    String(process.env.WA_ENCRYPTION_SECRET || '').trim();
  if (!raw) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('DRIVE_TOKEN_ENCRYPTION_KEY (atau JWT_SECRET/WA_ENCRYPTION_SECRET) wajib dikonfigurasi di produksi.');
    }
    return crypto.createHash('sha256').update(DEFAULT_DRIVE_FALLBACK_KEY).digest();
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  return crypto.createHash('sha256').update(raw).digest();
}

function getOAuthStateKey(): Buffer {
  return crypto.createHmac('sha256', getEncryptionKey()).update('drive-oauth-state-v1').digest();
}

export function encryptDriveSecret(plaintext: string): string {
  if (!plaintext) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptDriveSecret(payload: string): string {
  if (!payload) return '';
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Format token terenkripsi tidak valid');
  }
  const key = getEncryptionKey();
  const iv = Buffer.from(parts[1], 'base64');
  const tag = Buffer.from(parts[2], 'base64');
  const data = Buffer.from(parts[3], 'base64');
  if (iv.length !== 12 || tag.length !== 16) {
    throw new Error('IV atau authentication tag AES-GCM tidak valid');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

export interface DriveOAuthStatePayload {
  tenantId: string;
  userEmail: string;
  label: string;
  scopeMode: DriveScopeMode;
  projectIds: string[];
  reconnectConnectionId?: string;
  returnOrigin?: string;
  nonce?: string;
  exp: number;
}

const usedDriveOAuthNonces = new Map<string, number>();

export function signDriveOAuthState(payload: Omit<DriveOAuthStatePayload, 'exp'>): string {
  const full: DriveOAuthStatePayload = {
    ...payload,
    nonce: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + 15 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getOAuthStateKey())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyDriveOAuthState(stateToken: string, consumeNonce = false): DriveOAuthStatePayload {
  const [encoded, sig] = String(stateToken || '').split('.');
  if (!encoded || !sig) throw new Error('State OAuth tidak valid');
  const expected = crypto
    .createHmac('sha256', getOAuthStateKey())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new Error('Signature state OAuth tidak valid');
  }
  const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as DriveOAuthStatePayload;
  if (!parsed.exp || parsed.exp < Date.now()) {
    throw new Error('Sesi OAuth sudah kadaluwarsa, silakan ulangi');
  }
  if (consumeNonce && parsed.nonce) {
    const now = Date.now();
    for (const [k, exp] of usedDriveOAuthNonces.entries()) {
      if (exp <= now) usedDriveOAuthNonces.delete(k);
    }
    if (usedDriveOAuthNonces.has(parsed.nonce)) {
      throw new Error('State OAuth sudah pernah digunakan, silakan ulangi.');
    }
    usedDriveOAuthNonces.set(parsed.nonce, parsed.exp);
  }
  return parsed;
}

export function buildGoogleDriveAuthUrl(state: string): string {
  const cfg = getGoogleDriveConfig();
  if (!cfg.configured) {
    throw new Error('GOOGLE_DRIVE_CLIENT_ID / GOOGLE_DRIVE_CLIENT_SECRET belum dikonfigurasi di server');
  }
  const params = new URLSearchParams({
    client_id: String(process.env.GOOGLE_DRIVE_CLIENT_ID || '').trim(),
    redirect_uri: cfg.redirectUri,
    response_type: 'code',
    scope: DRIVE_OAUTH_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return `${GOOGLE_OAUTH_AUTH_URL}?${params.toString()}`;
}

export async function exchangeGoogleAuthCode(code: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  email: string;
  accountId: string;
}> {
  const cfg = getGoogleDriveConfig();
  const body = new URLSearchParams({
    code,
    client_id: String(process.env.GOOGLE_DRIVE_CLIENT_ID || '').trim(),
    client_secret: String(process.env.GOOGLE_DRIVE_CLIENT_SECRET || '').trim(),
    redirect_uri: cfg.redirectUri,
    grant_type: 'authorization_code',
  });
  const resp = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok || !data.access_token) {
    throw new Error(`Gagal menukar kode OAuth Google: ${String(data.error_description || data.error || resp.status)}`);
  }
  const accessToken = String(data.access_token);
  const refreshToken = String(data.refresh_token || '');
  const expiresIn = Number(data.expires_in || 3600);

  let email = '';
  let accountId = '';
  const uiResp = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (uiResp.ok) {
    const ui = (await uiResp.json().catch(() => ({}))) as Record<string, unknown>;
    email = String(ui.email || '');
    accountId = String(ui.id || '');
  }
  return { accessToken, refreshToken, expiresIn, email, accountId };
}

// Per-connection mutex lock to avoid concurrent refresh token races
const refreshLocks = new Map<string, Promise<string>>();

export async function getValidDriveAccessToken(
  sql: postgres.Sql,
  connectionId: string,
  forceRefresh = false
): Promise<string> {
  const existingLock = refreshLocks.get(connectionId);
  if (existingLock) return existingLock;

  const task = (async () => {
    const rows = await sql<DriveConnectionRow[]>`
      SELECT * FROM sales_os.drive_connections WHERE id = ${connectionId} LIMIT 1
    `;
    const conn = rows[0];
    if (!conn) throw new Error('Koneksi Google Drive tidak ditemukan');
    if (conn.status === 'DISCONNECTED') {
      throw new Error('Koneksi Google Drive sudah diputus');
    }

    const expiresAtMs = conn.token_expires_at ? new Date(conn.token_expires_at).getTime() : 0;
    const stillValid = !forceRefresh && conn.encrypted_access_token && expiresAtMs - Date.now() > 5 * 60 * 1000;
    if (stillValid) {
      return decryptDriveSecret(conn.encrypted_access_token);
    }

    const refreshToken = decryptDriveSecret(conn.encrypted_refresh_token);
    if (!refreshToken) {
      await sql`
        UPDATE sales_os.drive_connections
        SET status = 'RECONNECT_REQUIRED', last_error = 'Refresh token kosong', updated_at = NOW()
        WHERE id = ${connectionId}
      `;
      throw new Error('Refresh token Google Drive tidak tersedia. Silakan hubungkan ulang.');
    }

    const body = new URLSearchParams({
      client_id: String(process.env.GOOGLE_DRIVE_CLIENT_ID || '').trim(),
      client_secret: String(process.env.GOOGLE_DRIVE_CLIENT_SECRET || '').trim(),
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    });

    const resp = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;

    if (!resp.ok || !data.access_token) {
      const errCode = String(data.error || '');
      const errMsg = String(data.error_description || errCode || `HTTP ${resp.status}`);
      const nextStatus = errCode === 'invalid_grant' ? 'RECONNECT_REQUIRED' : conn.status;
      await sql`
        UPDATE sales_os.drive_connections
        SET status = ${nextStatus}, last_error = ${errMsg.slice(0, 400)}, updated_at = NOW()
        WHERE id = ${connectionId}
      `;
      throw new Error(`Gagal memperbarui token Google Drive: ${errMsg}`);
    }

    const newAccessToken = String(data.access_token);
    const expiresIn = Number(data.expires_in || 3600);
    const nextExpiresAt = new Date(Date.now() + expiresIn * 1000);
    const encAccess = encryptDriveSecret(newAccessToken);
    const encRefresh = data.refresh_token ? encryptDriveSecret(String(data.refresh_token)) : conn.encrypted_refresh_token;

    await sql`
      UPDATE sales_os.drive_connections
      SET encrypted_access_token = ${encAccess},
          encrypted_refresh_token = ${encRefresh},
          token_expires_at = ${nextExpiresAt.toISOString()},
          status = 'ACTIVE',
          last_error = '',
          updated_at = NOW()
      WHERE id = ${connectionId}
    `;
    return newAccessToken;
  })();

  refreshLocks.set(connectionId, task);
  try {
    return await task;
  } finally {
    refreshLocks.delete(connectionId);
  }
}

export async function revokeGoogleDriveToken(encryptedRefreshToken: string): Promise<void> {
  try {
    const token = decryptDriveSecret(encryptedRefreshToken);
    if (!token) return;
    await fetch(GOOGLE_OAUTH_REVOKE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }).toString(),
    });
  } catch {
    // Best-effort revoke
  }
}

export function classifyMediaType(mimeType: string, fileName = ''): ContentBankMediaType {
  const m = String(mimeType || '').toLowerCase();
  const n = String(fileName || '').toLowerCase();
  if (m.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|avif|heic)$/.test(n)) return 'IMAGE';
  if (m.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|m4v)$/.test(n)) return 'VIDEO';
  if (m === 'application/pdf' || n.endsWith('.pdf')) return 'PDF';
  if (
    m.includes('document') ||
    m.includes('spreadsheet') ||
    m.includes('presentation') ||
    m.startsWith('text/') ||
    /\.(docx?|xlsx?|pptx?|csv|txt)$/.test(n)
  ) {
    return 'DOCUMENT';
  }
  return 'OTHER';
}

export async function ensureDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<{ id: string; name: string }> {
  const safeName = folderName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  if (parentId && !/^[a-zA-Z0-9_-]{8,128}$/.test(parentId)) {
    throw new Error('Format parentId Google Drive tidak valid.');
  }
  const parentFilter = parentId ? ` and '${parentId}' in parents` : '';
  const q = `mimeType='application/vnd.google-apps.folder' and name='${safeName}' and trashed=false${parentFilter}`;
  const searchUrl = `${GOOGLE_DRIVE_API_BASE}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=1`;
  const searchResp = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (searchResp.ok) {
    const data = (await searchResp.json().catch(() => ({}))) as { files?: Array<{ id: string; name: string }> };
    if (data.files && data.files.length > 0) {
      return data.files[0];
    }
  }

  const createResp = await fetch(`${GOOGLE_DRIVE_API_BASE}/files?fields=id,name`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  const created = (await createResp.json().catch(() => ({}))) as { id?: string; name?: string; error?: { message?: string } };
  if (!createResp.ok || !created.id) {
    throw new Error(`Gagal membuat folder Google Drive (${folderName}): ${created.error?.message || createResp.status}`);
  }
  return { id: created.id, name: created.name || folderName };
}

/**
 * Resolves the active Google Drive connection for a tenant + project.
 * Priority:
 *   1. Connection explicitly bound to (tenant_id, project_id) via drive_connection_projects (SELECTED_PROJECTS)
 *   2. Active tenant-wide connection with scope_mode = 'ALL_PROJECTS'
 */
export async function resolveDriveConnectionForProject(
  sql: postgres.Sql,
  tenantId: string,
  projectId: string
): Promise<{
  connection: DriveConnectionRow;
  projectFolderId: string;
  calendarFolderId: string;
} | null> {
  const boundRows = await sql<Array<DriveConnectionRow & { project_folder_id: string; calendar_folder_id: string }>>`
    SELECT c.*, p.project_folder_id, p.calendar_folder_id
    FROM sales_os.drive_connection_projects p
    JOIN sales_os.drive_connections c ON c.id = p.connection_id
    WHERE p.tenant_id = ${tenantId}
      AND p.project_id = ${projectId}
      AND c.status != 'DISCONNECTED'
    LIMIT 1
  `;
  if (boundRows[0]) {
    return {
      connection: boundRows[0],
      projectFolderId: boundRows[0].project_folder_id || '',
      calendarFolderId: boundRows[0].calendar_folder_id || '',
    };
  }

  const allRows = await sql<DriveConnectionRow[]>`
    SELECT * FROM sales_os.drive_connections
    WHERE tenant_id = ${tenantId}
      AND scope_mode = 'ALL_PROJECTS'
      AND status != 'DISCONNECTED'
    ORDER BY created_at DESC
    LIMIT 1
  `;
  if (!allRows[0]) return null;

  const existingFolderRow = await sql<Array<{ project_folder_id: string; calendar_folder_id: string }>>`
    SELECT project_folder_id, calendar_folder_id
    FROM sales_os.drive_connection_projects
    WHERE tenant_id = ${tenantId} AND project_id = ${projectId} AND connection_id = ${allRows[0].id}
    LIMIT 1
  `;
  return {
    connection: allRows[0],
    projectFolderId: existingFolderRow[0]?.project_folder_id || '',
    calendarFolderId: existingFolderRow[0]?.calendar_folder_id || '',
  };
}

export async function ensureProjectDriveFolders(
  sql: postgres.Sql,
  connection: DriveConnectionRow,
  projectId: string,
  projectName: string,
  needCalendarFolder = false
): Promise<{ accessToken: string; projectFolderId: string; calendarFolderId: string }> {
  const accessToken = await getValidDriveAccessToken(sql, connection.id);
  let rootFolderId = connection.root_folder_id;
  if (!rootFolderId) {
    const root = await ensureDriveFolder(accessToken, connection.root_folder_name || DRIVE_ROOT_FOLDER_NAME);
    rootFolderId = root.id;
    await sql`
      UPDATE sales_os.drive_connections
      SET root_folder_id = ${rootFolderId}, updated_at = NOW()
      WHERE id = ${connection.id}
    `;
  }

  const existing = await sql<Array<{ project_folder_id: string; calendar_folder_id: string }>>`
    SELECT project_folder_id, calendar_folder_id
    FROM sales_os.drive_connection_projects
    WHERE tenant_id = ${connection.tenant_id} AND project_id = ${projectId} AND connection_id = ${connection.id}
    LIMIT 1
  `;

  let projectFolderId = existing[0]?.project_folder_id || '';
  let calendarFolderId = existing[0]?.calendar_folder_id || '';

  if (!projectFolderId) {
    const safeProjectLabel = (projectName || projectId).trim().slice(0, 80);
    const folder = await ensureDriveFolder(accessToken, safeProjectLabel, rootFolderId);
    projectFolderId = folder.id;
  }

  if (needCalendarFolder && !calendarFolderId) {
    const calFolder = await ensureDriveFolder(accessToken, DRIVE_CALENDAR_SUBFOLDER_NAME, projectFolderId);
    calendarFolderId = calFolder.id;
  }

  await sql`
    INSERT INTO sales_os.drive_connection_projects (
      connection_id, tenant_id, project_id, project_folder_id, calendar_folder_id, updated_at
    ) VALUES (
      ${connection.id}, ${connection.tenant_id}, ${projectId}, ${projectFolderId}, ${calendarFolderId}, NOW()
    )
    ON CONFLICT (tenant_id, project_id) DO UPDATE SET
      connection_id = EXCLUDED.connection_id,
      project_folder_id = EXCLUDED.project_folder_id,
      calendar_folder_id = CASE
        WHEN EXCLUDED.calendar_folder_id <> '' THEN EXCLUDED.calendar_folder_id
        ELSE sales_os.drive_connection_projects.calendar_folder_id
      END,
      updated_at = NOW()
  `;

  return { accessToken, projectFolderId, calendarFolderId };
}

export async function createDriveResumableUploadSession(params: {
  accessToken: string;
  fileName: string;
  mimeType: string;
  parentFolderId: string;
  originHeader?: string;
}): Promise<string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${params.accessToken}`,
    'Content-Type': 'application/json; charset=UTF-8',
    'X-Upload-Content-Type': params.mimeType || 'application/octet-stream',
  };
  if (params.originHeader) {
    headers.Origin = params.originHeader;
  }
  const resp = await fetch(`${GOOGLE_DRIVE_UPLOAD_BASE}/files?uploadType=resumable&fields=id,name,mimeType,size,webViewLink,thumbnailLink`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: params.fileName,
      parents: [params.parentFolderId],
    }),
  });
  const uploadUrl = resp.headers.get('location') || '';
  if (!resp.ok || !uploadUrl) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Gagal membuat sesi upload Google Drive (${resp.status}): ${errText.slice(0, 200)}`);
  }
  return uploadUrl;
}

export async function fetchDriveFileMetadata(accessToken: string, driveFileId: string): Promise<{
  id: string;
  name: string;
  mimeType: string;
  size: number;
  webViewLink: string;
  thumbnailLink: string;
  trashed: boolean;
  parents: string[];
}> {
  const url = `${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(driveFileId)}?fields=id,name,mimeType,size,webViewLink,thumbnailLink,trashed,parents`;
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok || !data.id) {
    throw new Error(`File Google Drive tidak ditemukan (${resp.status})`);
  }
  return {
    id: String(data.id),
    name: String(data.name || 'untitled'),
    mimeType: String(data.mimeType || 'application/octet-stream'),
    size: Number(data.size || 0),
    webViewLink: String(data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`),
    thumbnailLink: String(data.thumbnailLink || ''),
    trashed: Boolean(data.trashed),
    parents: Array.isArray(data.parents) ? data.parents.map(String) : [],
  };
}

export async function listDriveFolderFiles(accessToken: string, folderId: string): Promise<Array<{
  id: string;
  name: string;
  mimeType: string;
  size: number;
  webViewLink: string;
  thumbnailLink: string;
}>> {
  const q = `'${folderId}' in parents and mimeType != 'application/vnd.google-apps.folder' and trashed = false`;
  const url = `${GOOGLE_DRIVE_API_BASE}/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType,size,webViewLink,thumbnailLink)&pageSize=200&orderBy=modifiedTime desc`;
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  const data = (await resp.json().catch(() => ({}))) as { files?: Array<Record<string, unknown>> };
  if (!resp.ok) {
    throw new Error(`Gagal membaca folder Google Drive (${resp.status})`);
  }
  return (data.files || []).map((f) => ({
    id: String(f.id || ''),
    name: String(f.name || 'untitled'),
    mimeType: String(f.mimeType || 'application/octet-stream'),
    size: Number(f.size || 0),
    webViewLink: String(f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`),
    thumbnailLink: String(f.thumbnailLink || ''),
  }));
}

export async function renameDriveFile(accessToken: string, driveFileId: string, newName: string): Promise<void> {
  const resp = await fetch(`${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(driveFileId)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name: newName }),
  });
  if (!resp.ok) {
    throw new Error(`Gagal mengganti nama file di Google Drive (${resp.status})`);
  }
}

export async function trashDriveFile(accessToken: string, driveFileId: string): Promise<void> {
  const resp = await fetch(`${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(driveFileId)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ trashed: true }),
  });
  if (!resp.ok && resp.status !== 404) {
    throw new Error(`Gagal memindahkan file ke Sampah Google Drive (${resp.status})`);
  }
}

export async function checkDriveConnectionHealth(
  sql: postgres.Sql,
  connectionId: string
): Promise<{ ok: boolean; email?: string; storageUsedBytes?: number; storageLimitBytes?: number; error?: string }> {
  try {
    const accessToken = await getValidDriveAccessToken(sql, connectionId, false);
    const resp = await fetch(`${GOOGLE_DRIVE_API_BASE}/about?fields=user(emailAddress),storageQuota(limit,usage)`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = (await resp.json().catch(() => ({}))) as {
      user?: { emailAddress?: string };
      storageQuota?: { limit?: string; usage?: string };
      error?: { message?: string };
    };
    if (!resp.ok) {
      throw new Error(data.error?.message || `HTTP ${resp.status}`);
    }
    await sql`
      UPDATE sales_os.drive_connections
      SET status = 'ACTIVE',
          last_health_check_at = NOW(),
          last_error = '',
          updated_at = NOW()
      WHERE id = ${connectionId}
    `;
    return {
      ok: true,
      email: data.user?.emailAddress,
      storageUsedBytes: Number(data.storageQuota?.usage || 0),
      storageLimitBytes: Number(data.storageQuota?.limit || 0),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await sql`
      UPDATE sales_os.drive_connections
      SET last_health_check_at = NOW(),
          last_error = ${msg.slice(0, 400)},
          updated_at = NOW()
      WHERE id = ${connectionId}
    `;
    return { ok: false, error: msg };
  }
}

/**
 * Background Keep-Alive Scheduler:
 * Runs once every 24h and pings any ACTIVE Drive connection not checked in the last 7 days,
 * preventing Google's 6-month inactivity refresh_token revocation.
 */
let keepAliveStarted = false;
export function startDriveTokenKeepAliveScheduler(sql: postgres.Sql): void {
  if (keepAliveStarted) return;
  keepAliveStarted = true;
  const runSweep = async () => {
    try {
      const stale = await sql<Array<{ id: string }>>`
        SELECT id FROM sales_os.drive_connections
        WHERE status = 'ACTIVE'
          AND (last_health_check_at IS NULL OR last_health_check_at < NOW() - INTERVAL '7 days')
        LIMIT 25
      `;
      for (const row of stale) {
        await checkDriveConnectionHealth(sql, row.id);
      }
    } catch {
      // Table may not exist before migration runs; ignore silently
    }
  };
  setTimeout(() => void runSweep(), 60_000);
  setInterval(() => void runSweep(), 24 * 60 * 60 * 1000);
}

/**
 * Ready-made hook for Kalender Konten auto-generation:
 * Automatically uploads generated poster/carousel/video into the project's dedicated
 * "Hasil Kalender Konten" subfolder on Google Drive and indexes it in sales_os.content_bank_items.
 * Safe no-op if the project has no active Google Drive connection yet.
 */
export async function uploadGeneratedContentToBank(
  sql: postgres.Sql,
  params: {
    tenantId: string;
    projectId: string;
    projectName: string;
    calendarSlotId: string;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
    funnelStage?: string;
    captionNotes?: string;
    tags?: string[];
    uploadedByEmail?: string;
  }
): Promise<{ uploaded: boolean; itemId?: string; driveFileId?: string; reason?: string }> {
  const resolved = await resolveDriveConnectionForProject(sql, params.tenantId, params.projectId);
  if (!resolved || resolved.connection.status !== 'ACTIVE') {
    return { uploaded: false, reason: 'NO_ACTIVE_DRIVE_CONNECTION' };
  }

  const { accessToken, calendarFolderId } = await ensureProjectDriveFolders(
    sql,
    resolved.connection,
    params.projectId,
    params.projectName,
    true
  );

  const boundary = `devos_${crypto.randomBytes(12).toString('hex')}`;
  const metadataJson = JSON.stringify({
    name: params.fileName,
    parents: [calendarFolderId],
  });
  const multipartBody = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataJson}\r\n`),
    Buffer.from(`--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`),
    params.buffer,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);

  const resp = await fetch(
    `${GOOGLE_DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink,thumbnailLink`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  const created = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok || !created.id) {
    return { uploaded: false, reason: `DRIVE_UPLOAD_FAILED_${resp.status}` };
  }

  const driveFileId = String(created.id);
  const itemId = `cb_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const mediaType = classifyMediaType(params.mimeType, params.fileName);
  const tagsJson = JSON.stringify(params.tags || ['kalender-konten', 'auto-generated']);

  await sql`
    INSERT INTO sales_os.content_bank_items (
      id, tenant_id, project_id, connection_id, drive_file_id, parent_folder_id,
      name, mime_type, file_size_bytes, media_type, category, funnel_stage,
      tags, caption_notes, source, calendar_slot_id, drive_web_view_link, thumbnail_url,
      uploaded_by_email, uploaded_by_name, uploaded_by_role, synced_at
    ) VALUES (
      ${itemId}, ${params.tenantId}, ${params.projectId}, ${resolved.connection.id}, ${driveFileId}, ${calendarFolderId},
      ${params.fileName}, ${params.mimeType}, ${params.buffer.length}, ${mediaType}, ${DRIVE_CALENDAR_SUBFOLDER_NAME},
      ${params.funnelStage || ''}, (${tagsJson}::text)::jsonb, ${params.captionNotes || ''},
      'CONTENT_CALENDAR', ${params.calendarSlotId},
      ${String(created.webViewLink || `https://drive.google.com/file/d/${driveFileId}/view`)},
      ${String(created.thumbnailLink || '')},
      ${params.uploadedByEmail || 'system@developer-sales-os'}, 'Kalender Konten AI', 'SYSTEM', NOW()
    )
    ON CONFLICT (connection_id, drive_file_id) DO UPDATE SET
      name = EXCLUDED.name,
      caption_notes = EXCLUDED.caption_notes,
      synced_at = NOW(),
      updated_at = NOW()
  `;

  return { uploaded: true, itemId, driveFileId };
}
