import { afterAll, describe, expect, test } from 'bun:test';
import { sql } from '../server/db';
import {
  createTenantUser,
  getOrCreateTeamCode,
  getSeSupervisorLinkStatus,
  hashPassword,
} from '../server/auth';

const stamp = Date.now();
const tenantId = `sup-tenant-${stamp}`;
const smEmail = `sm.${stamp}@sup.test`;
const smInactiveEmail = `sm.inactive.${stamp}@sup.test`;
const seStandaloneEmail = `se.standalone.${stamp}@sup.test`;
const createdEmails: string[] = [];
const adminActor = {
  userId: '00000000-0000-0000-0000-000000000001',
  email: 'admin@sup.test',
  name: 'Admin Sup',
  role: 'ADMIN',
  tenantId,
  projectId: 'proj-sup',
} as any;

async function insertUser(email: string, role: string, isActive = true, supervisorEmail = '') {
  createdEmails.push(email);
  await sql`
    INSERT INTO sales_os.app_users (
      email, name, role, tenant_id, project_id, password_hash, is_active, supervisor_email
    ) VALUES (
      ${email}, ${email}, ${role}, ${tenantId}, ${'proj-sup'},
      ${hashPassword('PasswordSup123!')}, ${isActive}, ${supervisorEmail}
    )
  `;
}

afterAll(async () => {
  if (createdEmails.length > 0) {
    for (const email of createdEmails) {
      await sql`DELETE FROM sales_os.app_users WHERE email = ${email}`.catch(() => {});
    }
  }
});

describe('SE wajib terhubung ke SM', () => {
  test('deteksi tautan SE ke SM aktif dan nonaktif', async () => {
    await insertUser(smEmail, 'SM', true);
    await insertUser(smInactiveEmail, 'SM', false);
    await insertUser(seStandaloneEmail, 'SE', true);

    const unlinked = await getSeSupervisorLinkStatus(tenantId, seStandaloneEmail);
    expect(unlinked.connected).toBe(false);

    await sql`
      UPDATE sales_os.app_users
      SET supervisor_email = ${smInactiveEmail}
      WHERE email = ${seStandaloneEmail}
    `;
    const inactive = await getSeSupervisorLinkStatus(tenantId, seStandaloneEmail);
    expect(inactive.connected).toBe(false);

    await sql`
      UPDATE sales_os.app_users
      SET supervisor_email = ${smEmail}
      WHERE email = ${seStandaloneEmail}
    `;
    const linked = await getSeSupervisorLinkStatus(tenantId, seStandaloneEmail);
    expect(linked.connected).toBe(true);
    expect(linked.supervisorEmail).toBe(smEmail);
  });

  test('SM yang membuat akun SE otomatis menjadi supervisor', async () => {
    const created = await createTenantUser(
      {
        ...adminActor,
        email: smEmail,
        role: 'SM',
      },
      {
        name: 'SE Buatan SM',
        email: `se.bysm.${stamp}@sup.test`,
        role: 'SE',
        password: 'PasswordSup123!',
        projectId: 'proj-sup',
      }
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    createdEmails.push(created.user.email);
    const rows = await sql`
      SELECT supervisor_email FROM sales_os.app_users WHERE email = ${created.user.email}
    `;
    expect(String(rows[0]?.supervisor_email || '').toLowerCase()).toBe(smEmail);
  });

  test('admin wajib memilih SM aktif saat membuat akun SE', async () => {
    const missing = await createTenantUser(adminActor, {
      name: 'SE Tanpa SM',
      email: `se.nosm.${stamp}@sup.test`,
      role: 'SE',
      password: 'PasswordSup123!',
      projectId: 'proj-sup',
    });
    expect(missing.ok).toBe(false);

    const invalid = await createTenantUser(adminActor, {
      name: 'SE SM Nonaktif',
      email: `se.badsm.${stamp}@sup.test`,
      role: 'SE',
      password: 'PasswordSup123!',
      projectId: 'proj-sup',
      supervisorEmail: smInactiveEmail,
    });
    expect(invalid.ok).toBe(false);

    const valid = await createTenantUser(adminActor, {
      name: 'SE Dengan SM',
      email: `se.withsm.${stamp}@sup.test`,
      role: 'SE',
      password: 'PasswordSup123!',
      projectId: 'proj-sup',
      supervisorEmail: smEmail,
    });
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    createdEmails.push(valid.user.email);
    const status = await getSeSupervisorLinkStatus(tenantId, valid.user.email);
    expect(status.connected).toBe(true);
  });

  test('status tim-code SE melaporkan supervisorConnected', async () => {
    const info = await getOrCreateTeamCode({
      ...adminActor,
      email: seStandaloneEmail,
      role: 'SE',
    } as any);
    expect(info.supervisorConnected).toBe(true);
    expect(info.supervisorEmail).toBe(smEmail);
  });
});
