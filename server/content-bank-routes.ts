import crypto from 'node:crypto';
import type http from 'node:http';
import type { URL } from 'node:url';
import type postgres from 'postgres';
import {
  DRIVE_CALENDAR_SUBFOLDER_NAME,
  DRIVE_ROOT_FOLDER_NAME,
  buildGoogleDriveAuthUrl,
  checkDriveConnectionHealth,
  classifyMediaType,
  createDriveResumableUploadSession,
  encryptDriveSecret,
  ensureDriveFolder,
  ensureProjectDriveFolders,
  exchangeGoogleAuthCode,
  fetchDriveFileMetadata,
  getGoogleDriveConfig,
  getValidDriveAccessToken,
  listDriveFolderFiles,
  renameDriveFile,
  resolveDriveConnectionForProject,
  revokeGoogleDriveToken,
  signDriveOAuthState,
  trashDriveFile,
  verifyDriveOAuthState,
  type DriveConnectionRow,
  type DriveScopeMode,
} from './gdrive-client';

const DRIVE_MANAGE_ROLES = new Set(['SUPERADMIN_IT', 'SUPERADMIN', 'DIREKSI', 'ADMIN', 'IT', 'DIGITAL_MARKETING']);
const DRIVE_DELETE_ANY_ROLES = new Set(['SUPERADMIN_IT', 'SUPERADMIN', 'DIREKSI', 'ADMIN', 'IT', 'DIGITAL_MARKETING', 'SM', 'SALES_MANAGER']);
const DRIVE_UPLOAD_ROLES = new Set([
  'SUPERADMIN_IT',
  'SUPERADMIN',
  'DIREKSI',
  'ADMIN',
  'IT',
  'DIGITAL_MARKETING',
  'SM',
  'SALES_MANAGER',
  'TL',
  'SE',
]);

export interface ContentBankUserContext {
  userId?: string;
  email: string;
  name: string;
  role: string;
  tenantId: string;
  projectId?: string;
}

type SendJsonFn = (res: http.ServerResponse, status: number, payload: unknown) => void;
type ReadBodyFn = (req: http.IncomingMessage) => Promise<Record<string, unknown>>;

function sanitizeConnection(row: DriveConnectionRow, projectIds: string[]) {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    label: row.label,
    googleEmail: row.google_email,
    scopeMode: row.scope_mode,
    projectIds,
    rootFolderId: row.root_folder_id,
    rootFolderName: row.root_folder_name,
    status: row.status,
    lastHealthCheckAt: row.last_health_check_at,
    lastError: row.last_error,
    connectedByEmail: row.connected_by_email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function lookupProjectName(sql: postgres.Sql, tenantId: string, projectId: string): Promise<string> {
  try {
    const rows = await sql<Array<{ name: string }>>`
      SELECT name FROM sales_os.projects
      WHERE tenant_id = ${tenantId} AND id = ${projectId}
      LIMIT 1
    `;
    return rows[0]?.name || projectId;
  } catch {
    return projectId;
  }
}

export async function handleContentBankRoute(params: {
  req: http.IncomingMessage;
  res: http.ServerResponse;
  url: URL;
  pathname: string;
  user: ContentBankUserContext;
  sql: postgres.Sql;
  sendJson: SendJsonFn;
  readJsonBody: ReadBodyFn;
}): Promise<boolean> {
  const { req, res, url, pathname, user, sql, sendJson, readJsonBody } = params;
  const method = req.method || 'GET';

  // 1. OAUTH CALLBACK (Public — Google redirects here)
  if (pathname === '/api/content-bank/oauth/callback' && method === 'GET') {
    const errParam = url.searchParams.get('error');
    const code = url.searchParams.get('code') || '';
    const stateStr = url.searchParams.get('state') || '';
    const defaultOrigin = 'https://developerproperti.giivepro.com';
    const ALLOWED_RETURN_ORIGINS = new Set([
      'https://developerproperti.giivepro.com',
      'https://os.giivepro.com',
      'https://devos.giivepro.com',
      'https://demo.giivepro.com',
      ...(process.env.NODE_ENV !== 'production'
        ? ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3040', 'http://127.0.0.1:3040']
        : []),
    ]);

    let returnOrigin = defaultOrigin;
    try {
      if (stateStr) {
        const st = verifyDriveOAuthState(stateStr, false);
        const candidate = String(st.returnOrigin || '').replace(/\/+$/, '');
        if (candidate && ALLOWED_RETURN_ORIGINS.has(candidate)) {
          returnOrigin = candidate;
        }
      }
    } catch {
      // fall through
    }

    const redirectWithStatus = (query: string) => {
      res.writeHead(302, { Location: `${returnOrigin}/bank-konten?${query}` });
      res.end();
    };

    if (errParam) {
      redirectWithStatus(`driveError=${encodeURIComponent(errParam)}`);
      return true;
    }
    if (!code || !stateStr) {
      redirectWithStatus(`driveError=${encodeURIComponent('Parameter OAuth tidak lengkap')}`);
      return true;
    }

    try {
      const state = verifyDriveOAuthState(stateStr, true);
      const tokens = await exchangeGoogleAuthCode(code);
      if (!tokens.refreshToken && !state.reconnectConnectionId) {
        redirectWithStatus(
          `driveError=${encodeURIComponent('Google tidak mengirim refresh token. Cabut akses lama di akun Google lalu ulangi.')}`
        );
        return true;
      }

      const rootFolder = await ensureDriveFolder(tokens.accessToken, DRIVE_ROOT_FOLDER_NAME);
      const expiresAt = new Date(Date.now() + tokens.expiresIn * 1000).toISOString();
      const encAccess = encryptDriveSecret(tokens.accessToken);
      const encRefresh = tokens.refreshToken ? encryptDriveSecret(tokens.refreshToken) : '';

      let connId = state.reconnectConnectionId || `drv_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

      if (state.reconnectConnectionId) {
        const existing = await sql<DriveConnectionRow[]>`
          SELECT * FROM sales_os.drive_connections
          WHERE id = ${state.reconnectConnectionId} AND tenant_id = ${state.tenantId}
          LIMIT 1
        `;
        if (existing[0]) {
          await sql`
            UPDATE sales_os.drive_connections
            SET google_email = ${tokens.email || existing[0].google_email},
                google_account_id = ${tokens.accountId || existing[0].google_account_id},
                encrypted_access_token = ${encAccess},
                encrypted_refresh_token = CASE
                  WHEN ${encRefresh} <> '' THEN ${encRefresh}
                  ELSE encrypted_refresh_token
                END,
                token_expires_at = ${expiresAt},
                root_folder_id = COALESCE(NULLIF(root_folder_id, ''), ${rootFolder.id}),
                status = 'ACTIVE',
                last_health_check_at = NOW(),
                last_error = '',
                updated_at = NOW()
            WHERE id = ${connId} AND tenant_id = ${state.tenantId}
          `;
        } else {
          state.reconnectConnectionId = undefined;
        }
      }

      if (!state.reconnectConnectionId) {
        await sql`
          INSERT INTO sales_os.drive_connections (
            id, tenant_id, label, google_email, google_account_id, scope_mode,
            root_folder_id, root_folder_name, encrypted_refresh_token, encrypted_access_token,
            token_expires_at, status, last_health_check_at, last_error, connected_by_email
          ) VALUES (
            ${connId}, ${state.tenantId}, ${state.label || `Google Drive (${tokens.email || 'Utama'})`},
            ${tokens.email || 'unknown@google'}, ${tokens.accountId || ''}, ${state.scopeMode},
            ${rootFolder.id}, ${rootFolder.name}, ${encRefresh}, ${encAccess},
            ${expiresAt}, 'ACTIVE', NOW(), '', ${state.userEmail}
          )
        `;

        if (state.scopeMode === 'SELECTED_PROJECTS' && state.projectIds.length > 0) {
          for (const pid of state.projectIds) {
            await sql`
              INSERT INTO sales_os.drive_connection_projects (
                connection_id, tenant_id, project_id
              ) VALUES (${connId}, ${state.tenantId}, ${pid})
              ON CONFLICT (tenant_id, project_id) DO UPDATE SET
                connection_id = EXCLUDED.connection_id,
                updated_at = NOW()
            `;
          }
        }
      }

      redirectWithStatus(`driveConnected=1&connId=${encodeURIComponent(connId)}`);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungkan Google Drive';
      redirectWithStatus(`driveError=${encodeURIComponent(msg)}`);
      return true;
    }
  }

  // 2. CONFIG & CAPABILITIES
  if (pathname === '/api/content-bank/config' && method === 'GET') {
    const cfg = getGoogleDriveConfig();
    sendJson(res, 200, {
      ok: true,
      configured: cfg.configured,
      redirectUri: cfg.redirectUri,
      pickerApiKey: cfg.pickerApiKey,
      calendarFolderName: DRIVE_CALENDAR_SUBFOLDER_NAME,
      capabilities: {
        canManageDrive: DRIVE_MANAGE_ROLES.has(user.role),
        canUpload: DRIVE_UPLOAD_ROLES.has(user.role),
        canDeleteAny: DRIVE_DELETE_ANY_ROLES.has(user.role),
      },
    });
    return true;
  }

  // 3. START OAUTH
  if (pathname === '/api/content-bank/oauth/start' && method === 'POST') {
    if (!DRIVE_MANAGE_ROLES.has(user.role)) {
      sendJson(res, 403, { ok: false, error: 'Hanya Admin, IT, Digital Marketing, atau Direksi yang dapat menghubungkan Google Drive.' });
      return true;
    }
    const cfg = getGoogleDriveConfig();
    if (!cfg.configured) {
      sendJson(res, 400, {
        ok: false,
        error: 'Kredensial Google Drive OAuth belum dikonfigurasi di server (GOOGLE_DRIVE_CLIENT_ID & GOOGLE_DRIVE_CLIENT_SECRET).',
      });
      return true;
    }
    const body = await readJsonBody(req);
    const label = String(body.label || 'Google Drive Bank Konten').trim().slice(0, 80);
    const scopeMode: DriveScopeMode = body.scopeMode === 'SELECTED_PROJECTS' ? 'SELECTED_PROJECTS' : 'ALL_PROJECTS';
    const projectIds = Array.isArray(body.projectIds)
      ? body.projectIds.map((x) => String(x || '').trim()).filter(Boolean)
      : [];
    const reconnectConnectionId = body.reconnectConnectionId ? String(body.reconnectConnectionId).trim() : undefined;
    const reqOrigin = String(req.headers.origin || '').trim();

    const state = signDriveOAuthState({
      tenantId: user.tenantId,
      userEmail: user.email,
      label,
      scopeMode,
      projectIds,
      reconnectConnectionId,
      returnOrigin: reqOrigin || undefined,
    });
    const authUrl = buildGoogleDriveAuthUrl(state);
    sendJson(res, 200, { ok: true, authUrl });
    return true;
  }

  // 4. LIST CONNECTIONS FOR TENANT
  if (pathname === '/api/content-bank/connections' && method === 'GET') {
    const conns = await sql<DriveConnectionRow[]>`
      SELECT * FROM sales_os.drive_connections
      WHERE tenant_id = ${user.tenantId} AND status != 'DISCONNECTED'
      ORDER BY created_at DESC
    `;
    const bindings = await sql<Array<{ connection_id: string; project_id: string }>>`
      SELECT connection_id, project_id
      FROM sales_os.drive_connection_projects
      WHERE tenant_id = ${user.tenantId}
    `;
    const byConn = new Map<string, string[]>();
    for (const b of bindings) {
      const arr = byConn.get(b.connection_id) || [];
      arr.push(b.project_id);
      byConn.set(b.connection_id, arr);
    }
    sendJson(res, 200, {
      ok: true,
      connections: conns.map((c) => sanitizeConnection(c, byConn.get(c.id) || [])),
    });
    return true;
  }

  // 5. UPDATE CONNECTION SCOPE (ALL_PROJECTS vs SELECTED_PROJECTS)
  const scopeMatch = pathname.match(/^\/api\/content-bank\/connections\/([^/]+)\/scope$/);
  if (scopeMatch && method === 'PATCH') {
    if (!DRIVE_MANAGE_ROLES.has(user.role)) {
      sendJson(res, 403, { ok: false, error: 'Akses ditolak.' });
      return true;
    }
    const connId = decodeURIComponent(scopeMatch[1]);
    const body = await readJsonBody(req);
    const scopeMode: DriveScopeMode = body.scopeMode === 'SELECTED_PROJECTS' ? 'SELECTED_PROJECTS' : 'ALL_PROJECTS';
    const label = typeof body.label === 'string' && body.label.trim() ? body.label.trim().slice(0, 80) : null;
    const projectIds = Array.isArray(body.projectIds)
      ? Array.from(new Set(body.projectIds.map((x) => String(x || '').trim()).filter(Boolean)))
      : [];

    const existing = await sql<DriveConnectionRow[]>`
      SELECT * FROM sales_os.drive_connections
      WHERE id = ${connId} AND tenant_id = ${user.tenantId} AND status != 'DISCONNECTED'
      LIMIT 1
    `;
    if (!existing[0]) {
      sendJson(res, 404, { ok: false, error: 'Koneksi Google Drive tidak ditemukan.' });
      return true;
    }

    await sql`
      UPDATE sales_os.drive_connections
      SET scope_mode = ${scopeMode},
          label = COALESCE(${label}, label),
          updated_at = NOW()
      WHERE id = ${connId} AND tenant_id = ${user.tenantId}
    `;

    if (scopeMode === 'SELECTED_PROJECTS') {
      await sql`
        DELETE FROM sales_os.drive_connection_projects
        WHERE connection_id = ${connId} AND tenant_id = ${user.tenantId}
          AND NOT (project_id = ANY(${projectIds}))
      `;
      for (const pid of projectIds) {
        await sql`
          INSERT INTO sales_os.drive_connection_projects (connection_id, tenant_id, project_id)
          VALUES (${connId}, ${user.tenantId}, ${pid})
          ON CONFLICT (tenant_id, project_id) DO UPDATE SET
            connection_id = EXCLUDED.connection_id,
            updated_at = NOW()
        `;
      }
    }

    const updated = await sql<DriveConnectionRow[]>`
      SELECT * FROM sales_os.drive_connections WHERE id = ${connId} LIMIT 1
    `;
    const bindings = await sql<Array<{ project_id: string }>>`
      SELECT project_id FROM sales_os.drive_connection_projects
      WHERE connection_id = ${connId} AND tenant_id = ${user.tenantId}
    `;
    sendJson(res, 200, {
      ok: true,
      connection: sanitizeConnection(updated[0], bindings.map((b) => b.project_id)),
    });
    return true;
  }

  // 6. HEALTH CHECK CONNECTION
  const healthMatch = pathname.match(/^\/api\/content-bank\/connections\/([^/]+)\/health$/);
  if (healthMatch && method === 'POST') {
    if (!DRIVE_MANAGE_ROLES.has(user.role)) {
      sendJson(res, 403, { ok: false, error: 'Akses ditolak.' });
      return true;
    }
    const connId = decodeURIComponent(healthMatch[1]);
    const owned = await sql<Array<{ id: string }>>`
      SELECT id FROM sales_os.drive_connections
      WHERE id = ${connId} AND tenant_id = ${user.tenantId}
      LIMIT 1
    `;
    if (!owned[0]) {
      sendJson(res, 404, { ok: false, error: 'Koneksi tidak ditemukan.' });
      return true;
    }
    const result = await checkDriveConnectionHealth(sql, connId);
    sendJson(res, 200, { ok: result.ok, health: result });
    return true;
  }

  // 7. DISCONNECT CONNECTION
  const deleteConnMatch = pathname.match(/^\/api\/content-bank\/connections\/([^/]+)$/);
  if (deleteConnMatch && method === 'DELETE') {
    if (!DRIVE_MANAGE_ROLES.has(user.role)) {
      sendJson(res, 403, { ok: false, error: 'Akses ditolak.' });
      return true;
    }
    const connId = decodeURIComponent(deleteConnMatch[1]);
    const rows = await sql<DriveConnectionRow[]>`
      SELECT * FROM sales_os.drive_connections
      WHERE id = ${connId} AND tenant_id = ${user.tenantId}
      LIMIT 1
    `;
    if (!rows[0]) {
      sendJson(res, 404, { ok: false, error: 'Koneksi tidak ditemukan.' });
      return true;
    }
    await revokeGoogleDriveToken(rows[0].encrypted_refresh_token);
    await sql`
      UPDATE sales_os.drive_connections
      SET status = 'DISCONNECTED', encrypted_access_token = '', updated_at = NOW()
      WHERE id = ${connId} AND tenant_id = ${user.tenantId}
    `;
    await sql`
      DELETE FROM sales_os.drive_connection_projects
      WHERE connection_id = ${connId} AND tenant_id = ${user.tenantId}
    `;
    sendJson(res, 200, { ok: true });
    return true;
  }

  // 8. LIST CONTENT BANK ITEMS FOR PROJECT
  if (pathname === '/api/content-bank/items' && method === 'GET') {
    const projectId = String(url.searchParams.get('projectId') || user.projectId || '').trim();
    if (!projectId) {
      sendJson(res, 400, { ok: false, error: 'projectId wajib diisi.' });
      return true;
    }
    const mediaType = String(url.searchParams.get('mediaType') || '').trim().toUpperCase();
    const category = String(url.searchParams.get('category') || '').trim();
    const funnel = String(url.searchParams.get('funnel') || '').trim().toUpperCase();
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();

    const resolved = await resolveDriveConnectionForProject(sql, user.tenantId, projectId);

    const rows = await sql<Array<Record<string, unknown>>>`
      SELECT * FROM sales_os.content_bank_items
      WHERE tenant_id = ${user.tenantId}
        AND project_id = ${projectId}
        AND is_trashed = FALSE
      ORDER BY created_at DESC
      LIMIT 300
    `;

    const items = rows
      .filter((r) => {
        if (mediaType && mediaType !== 'ALL' && String(r.media_type) !== mediaType) return false;
        if (category && category !== 'ALL' && String(r.category) !== category) return false;
        if (funnel && funnel !== 'ALL' && String(r.funnel_stage) !== funnel) return false;
        if (q) {
          const hay = `${r.name} ${r.category} ${r.caption_notes} ${JSON.stringify(r.tags || [])}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((r) => {
        let tags: string[] = [];
        if (Array.isArray(r.tags)) tags = r.tags.map(String);
        else if (typeof r.tags === 'string') {
          try {
            const p = JSON.parse(r.tags);
            if (Array.isArray(p)) tags = p.map(String);
          } catch {
            // ignore
          }
        }
        return {
          id: String(r.id),
          projectId: String(r.project_id),
          connectionId: String(r.connection_id),
          driveFileId: String(r.drive_file_id),
          name: String(r.name),
          mimeType: String(r.mime_type),
          fileSizeBytes: Number(r.file_size_bytes || 0),
          mediaType: String(r.media_type),
          category: String(r.category),
          funnelStage: String(r.funnel_stage || ''),
          tags,
          captionNotes: String(r.caption_notes || ''),
          source: String(r.source || 'MANUAL_UPLOAD'),
          calendarSlotId: String(r.calendar_slot_id || ''),
          driveWebViewLink: String(r.drive_web_view_link || ''),
          thumbnailUrl: String(r.thumbnail_url || ''),
          uploadedByEmail: String(r.uploaded_by_email || ''),
          uploadedByName: String(r.uploaded_by_name || ''),
          uploadedByRole: String(r.uploaded_by_role || ''),
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        };
      });

    sendJson(res, 200, {
      ok: true,
      activeConnection: resolved
        ? {
            id: resolved.connection.id,
            label: resolved.connection.label,
            googleEmail: resolved.connection.google_email,
            scopeMode: resolved.connection.scope_mode,
            status: resolved.connection.status,
            lastError: resolved.connection.last_error,
          }
        : null,
      items,
    });
    return true;
  }

  // 9. CREATE RESUMABLE UPLOAD SESSION (Direct Browser -> Google Drive; SE allowed!)
  if (pathname === '/api/content-bank/upload-session' && method === 'POST') {
    if (!DRIVE_UPLOAD_ROLES.has(user.role)) {
      sendJson(res, 403, { ok: false, error: 'Role Anda tidak memiliki izin unggah ke Bank Konten.' });
      return true;
    }
    const body = await readJsonBody(req);
    const projectId = String(body.projectId || user.projectId || '').trim();
    const fileName = String(body.fileName || '').trim();
    const mimeType = String(body.mimeType || 'application/octet-stream').trim().toLowerCase();
    const category = String(body.category || 'Lainnya').trim();
    if (!projectId || !fileName) {
      sendJson(res, 400, { ok: false, error: 'projectId dan fileName wajib diisi.' });
      return true;
    }
    const BLOCKED_UPLOAD_MIME_RE = /^(?:text\/html|application\/xhtml\+xml|image\/svg\+xml|application\/javascript|text\/javascript|application\/x-httpd-php)/i;
    if (BLOCKED_UPLOAD_MIME_RE.test(mimeType) || /\.(?:html?|xhtml|svg|js|mjs|cjs|php|phtml|exe|sh|bat)$/i.test(fileName)) {
      sendJson(res, 400, { ok: false, error: 'Tipe berkas tidak diizinkan untuk diunggah ke Bank Konten.' });
      return true;
    }

    const resolved = await resolveDriveConnectionForProject(sql, user.tenantId, projectId);
    if (!resolved) {
      sendJson(res, 400, {
        ok: false,
        error: 'Belum ada Google Drive yang terhubung untuk proyek ini. Minta Admin/DM/IT menghubungkan Google Drive terlebih dahulu.',
      });
      return true;
    }
    if (resolved.connection.status !== 'ACTIVE') {
      sendJson(res, 400, {
        ok: false,
        error: 'Koneksi Google Drive proyek ini perlu dihubungkan ulang oleh Admin/DM/IT.',
      });
      return true;
    }

    const projectName = await lookupProjectName(sql, user.tenantId, projectId);
    const isCalendarCategory = category === DRIVE_CALENDAR_SUBFOLDER_NAME;
    const { accessToken, projectFolderId, calendarFolderId } = await ensureProjectDriveFolders(
      sql,
      resolved.connection,
      projectId,
      projectName,
      isCalendarCategory
    );
    const targetFolderId = isCalendarCategory ? calendarFolderId : projectFolderId;
    const uploadUrl = await createDriveResumableUploadSession({
      accessToken,
      fileName,
      mimeType,
      parentFolderId: targetFolderId,
      originHeader: String(req.headers.origin || ''),
    });

    sendJson(res, 200, {
      ok: true,
      uploadUrl,
      connectionId: resolved.connection.id,
      parentFolderId: targetFolderId,
    });
    return true;
  }

  // 10. CONFIRM UPLOADED / PICKER FILE INTO POSTGRES INDEX
  if (pathname === '/api/content-bank/items/confirm' && method === 'POST') {
    if (!DRIVE_UPLOAD_ROLES.has(user.role)) {
      sendJson(res, 403, { ok: false, error: 'Akses ditolak.' });
      return true;
    }
    const body = await readJsonBody(req);
    const projectId = String(body.projectId || user.projectId || '').trim();
    const driveFileId = String(body.driveFileId || '').trim();
    const category = String(body.category || 'Lainnya').trim().slice(0, 60);
    const funnelStage = String(body.funnelStage || '').trim().toUpperCase();
    const captionNotes = String(body.captionNotes || '').trim().slice(0, 2000);
    const source = body.source === 'DRIVE_PICKER' ? 'DRIVE_PICKER' : 'MANUAL_UPLOAD';
    const tags = Array.isArray(body.tags) ? body.tags.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 15) : [];

    if (!projectId || !driveFileId) {
      sendJson(res, 400, { ok: false, error: 'projectId dan driveFileId wajib diisi.' });
      return true;
    }

    const resolved = await resolveDriveConnectionForProject(sql, user.tenantId, projectId);
    if (!resolved) {
      sendJson(res, 400, { ok: false, error: 'Tidak ada koneksi Google Drive aktif untuk proyek ini.' });
      return true;
    }

    const accessToken = await getValidDriveAccessToken(sql, resolved.connection.id);
    const meta = await fetchDriveFileMetadata(accessToken, driveFileId);
    const itemId = `cb_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const mediaType = classifyMediaType(meta.mimeType, meta.name);
    const tagsJson = JSON.stringify(tags);

    await sql`
      INSERT INTO sales_os.content_bank_items (
        id, tenant_id, project_id, connection_id, drive_file_id, parent_folder_id,
        name, mime_type, file_size_bytes, media_type, category, funnel_stage,
        tags, caption_notes, source, drive_web_view_link, thumbnail_url,
        uploaded_by_email, uploaded_by_name, uploaded_by_role, synced_at
      ) VALUES (
        ${itemId}, ${user.tenantId}, ${projectId}, ${resolved.connection.id}, ${meta.id}, ${meta.parents[0] || ''},
        ${meta.name}, ${meta.mimeType}, ${meta.size}, ${mediaType}, ${category}, ${funnelStage},
        (${tagsJson}::text)::jsonb, ${captionNotes}, ${source}, ${meta.webViewLink}, ${meta.thumbnailLink},
        ${user.email}, ${user.name}, ${user.role}, NOW()
      )
      ON CONFLICT (connection_id, drive_file_id) DO UPDATE SET
        name = EXCLUDED.name,
        category = EXCLUDED.category,
        funnel_stage = EXCLUDED.funnel_stage,
        tags = EXCLUDED.tags,
        caption_notes = EXCLUDED.caption_notes,
        is_trashed = FALSE,
        synced_at = NOW(),
        updated_at = NOW()
    `;

    sendJson(res, 200, { ok: true, id: itemId, driveFileId: meta.id });
    return true;
  }

  // 11. UPDATE ITEM METADATA / RENAME ON DRIVE
  const itemMatch = pathname.match(/^\/api\/content-bank\/items\/([^/]+)$/);
  if (itemMatch && method === 'PATCH') {
    const itemId = decodeURIComponent(itemMatch[1]);
    const rows = await sql<Array<Record<string, unknown>>>`
      SELECT * FROM sales_os.content_bank_items
      WHERE id = ${itemId} AND tenant_id = ${user.tenantId}
      LIMIT 1
    `;
    const item = rows[0];
    if (!item) {
      sendJson(res, 404, { ok: false, error: 'Item tidak ditemukan.' });
      return true;
    }
    const isOwner = String(item.uploaded_by_email || '').toLowerCase() === user.email.toLowerCase();
    if (!DRIVE_DELETE_ANY_ROLES.has(user.role) && !isOwner) {
      sendJson(res, 403, { ok: false, error: 'Anda hanya dapat mengedit konten yang Anda unggah sendiri.' });
      return true;
    }

    const body = await readJsonBody(req);
    const nextName = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 180) : String(item.name);
    const nextCategory = typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 60) : String(item.category);
    const nextFunnel = typeof body.funnelStage === 'string' ? body.funnelStage.trim().toUpperCase() : String(item.funnel_stage || '');
    const nextCaption = typeof body.captionNotes === 'string' ? body.captionNotes.trim().slice(0, 2000) : String(item.caption_notes || '');
    const nextTags = Array.isArray(body.tags)
      ? JSON.stringify(body.tags.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 15))
      : JSON.stringify(Array.isArray(item.tags) ? item.tags : []);

    if (nextName !== String(item.name)) {
      const accessToken = await getValidDriveAccessToken(sql, String(item.connection_id));
      await renameDriveFile(accessToken, String(item.drive_file_id), nextName);
    }

    await sql`
      UPDATE sales_os.content_bank_items
      SET name = ${nextName},
          category = ${nextCategory},
          funnel_stage = ${nextFunnel},
          caption_notes = ${nextCaption},
          tags = (${nextTags}::text)::jsonb,
          updated_at = NOW()
      WHERE id = ${itemId} AND tenant_id = ${user.tenantId}
    `;
    sendJson(res, 200, { ok: true });
    return true;
  }

  // 12. DELETE ITEM (Safe Move to Google Drive Trash)
  if (itemMatch && method === 'DELETE') {
    const itemId = decodeURIComponent(itemMatch[1]);
    const rows = await sql<Array<Record<string, unknown>>>`
      SELECT * FROM sales_os.content_bank_items
      WHERE id = ${itemId} AND tenant_id = ${user.tenantId}
      LIMIT 1
    `;
    const item = rows[0];
    if (!item) {
      sendJson(res, 404, { ok: false, error: 'Item tidak ditemukan.' });
      return true;
    }
    const isOwner = String(item.uploaded_by_email || '').toLowerCase() === user.email.toLowerCase();
    if (!DRIVE_DELETE_ANY_ROLES.has(user.role) && !isOwner) {
      sendJson(res, 403, { ok: false, error: 'Hanya pengunggah atau Admin/DM/SM/IT/Direksi yang dapat menghapus konten ini.' });
      return true;
    }

    const accessToken = await getValidDriveAccessToken(sql, String(item.connection_id));
    await trashDriveFile(accessToken, String(item.drive_file_id));
    await sql`
      UPDATE sales_os.content_bank_items
      SET is_trashed = TRUE, updated_at = NOW()
      WHERE id = ${itemId} AND tenant_id = ${user.tenantId}
    `;
    sendJson(res, 200, { ok: true, trashed: true });
    return true;
  }

  // 13. SYNC PROJECT FOLDER + CALENDAR SUBFOLDER FROM GOOGLE DRIVE
  if (pathname === '/api/content-bank/sync' && method === 'POST') {
    const body = await readJsonBody(req);
    const projectId = String(body.projectId || user.projectId || '').trim();
    if (!projectId) {
      sendJson(res, 400, { ok: false, error: 'projectId wajib diisi.' });
      return true;
    }
    const resolved = await resolveDriveConnectionForProject(sql, user.tenantId, projectId);
    if (!resolved || resolved.connection.status !== 'ACTIVE') {
      sendJson(res, 400, { ok: false, error: 'Tidak ada koneksi Google Drive aktif untuk proyek ini.' });
      return true;
    }
    const projectName = await lookupProjectName(sql, user.tenantId, projectId);
    const { accessToken, projectFolderId, calendarFolderId } = await ensureProjectDriveFolders(
      sql,
      resolved.connection,
      projectId,
      projectName,
      true
    );

    const [mainFiles, calFiles] = await Promise.all([
      listDriveFolderFiles(accessToken, projectFolderId),
      calendarFolderId ? listDriveFolderFiles(accessToken, calendarFolderId) : Promise.resolve([]),
    ]);

    const seenIds = new Set<string>();
    const upsertBatch = async (files: typeof mainFiles, folderId: string, defaultCategory: string, source: 'DRIVE_SYNC' | 'CONTENT_CALENDAR') => {
      for (const f of files) {
        seenIds.add(f.id);
        const itemId = `cb_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        const mediaType = classifyMediaType(f.mimeType, f.name);
        await sql`
          INSERT INTO sales_os.content_bank_items (
            id, tenant_id, project_id, connection_id, drive_file_id, parent_folder_id,
            name, mime_type, file_size_bytes, media_type, category, source,
            drive_web_view_link, thumbnail_url, uploaded_by_email, uploaded_by_name, uploaded_by_role, synced_at
          ) VALUES (
            ${itemId}, ${user.tenantId}, ${projectId}, ${resolved.connection.id}, ${f.id}, ${folderId},
            ${f.name}, ${f.mimeType}, ${f.size}, ${mediaType}, ${defaultCategory}, ${source},
            ${f.webViewLink}, ${f.thumbnailLink}, ${user.email}, 'Sync Google Drive', 'SYSTEM', NOW()
          )
          ON CONFLICT (connection_id, drive_file_id) DO UPDATE SET
            name = EXCLUDED.name,
            file_size_bytes = EXCLUDED.file_size_bytes,
            thumbnail_url = CASE WHEN EXCLUDED.thumbnail_url <> '' THEN EXCLUDED.thumbnail_url ELSE sales_os.content_bank_items.thumbnail_url END,
            is_trashed = FALSE,
            synced_at = NOW(),
            updated_at = NOW()
        `;
      }
    };

    await upsertBatch(mainFiles, projectFolderId, 'Lainnya', 'DRIVE_SYNC');
    await upsertBatch(calFiles, calendarFolderId, DRIVE_CALENDAR_SUBFOLDER_NAME, 'CONTENT_CALENDAR');

    sendJson(res, 200, {
      ok: true,
      syncedCount: seenIds.size,
      mainFolderCount: mainFiles.length,
      calendarFolderCount: calFiles.length,
    });
    return true;
  }

  // 14. SECURE MEDIA PROXY (THUMBNAIL & DOWNLOAD)
  const mediaMatch = pathname.match(/^\/api\/content-bank\/media\/([^/]+)\/(thumb|download)$/);
  if (mediaMatch && method === 'GET') {
    const itemId = decodeURIComponent(mediaMatch[1]);
    const mode = mediaMatch[2];
    const rows = await sql<Array<Record<string, unknown>>>`
      SELECT * FROM sales_os.content_bank_items
      WHERE id = ${itemId} AND tenant_id = ${user.tenantId} AND is_trashed = FALSE
      LIMIT 1
    `;
    const item = rows[0];
    if (!item) {
      sendJson(res, 404, { ok: false, error: 'Media tidak ditemukan.' });
      return true;
    }
    const accessToken = await getValidDriveAccessToken(sql, String(item.connection_id));

    if (mode === 'thumb' && item.thumbnail_url) {
      let thumbHostOk = false;
      try {
        const u = new URL(String(item.thumbnail_url));
        thumbHostOk =
          u.protocol === 'https:' &&
          (/(^|\.)googleusercontent\.com$/i.test(u.hostname) || /(^|\.)google\.com$/i.test(u.hostname));
      } catch {
        thumbHostOk = false;
      }
      if (thumbHostOk) {
        const thumbResp = await fetch(String(item.thumbnail_url), {
          headers: { Authorization: `Bearer ${accessToken}` },
          redirect: 'manual',
        });
        if (thumbResp.ok) {
          const buf = Buffer.from(await thumbResp.arrayBuffer());
          const rawCt = String(thumbResp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
          const safeThumbCt = /^image\/(jpeg|jpg|png|webp|gif)$/.test(rawCt) ? rawCt : 'image/jpeg';
          res.writeHead(200, {
            'Content-Type': safeThumbCt,
            'Cache-Control': 'private, max-age=1800',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox",
          });
          res.end(buf);
          return true;
        }
      }
    }

    const rawMime = String(item.mime_type || 'application/octet-stream').split(';')[0].trim().toLowerCase();
    const isSafeInlineRaster = /^image\/(jpeg|jpg|png|webp|gif)$/.test(rawMime);
    if (mode === 'thumb' && !isSafeInlineRaster) {
      sendJson(res, 404, { ok: false, error: 'Thumbnail tidak tersedia untuk tipe berkas ini.' });
      return true;
    }

    const dlUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(String(item.drive_file_id))}?alt=media`;
    const dlResp = await fetch(dlUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!dlResp.ok) {
      sendJson(res, dlResp.status, { ok: false, error: 'Gagal mengambil media dari Google Drive.' });
      return true;
    }
    const buf = Buffer.from(await dlResp.arrayBuffer());
    const safeFileName = String(item.name || 'file').replace(/["'\\\r\n;]/g, '_');
    const forceAttachment = mode === 'download' || !isSafeInlineRaster;
    res.writeHead(200, {
      'Content-Type': forceAttachment ? 'application/octet-stream' : rawMime,
      'Content-Disposition': forceAttachment ? `attachment; filename="${safeFileName}"` : `inline; filename="${safeFileName}"`,
      'Cache-Control': 'private, max-age=600',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    });
    res.end(buf);
    return true;
  }

  return false;
}
