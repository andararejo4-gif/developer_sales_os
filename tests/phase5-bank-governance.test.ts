import { describe, expect, test } from 'bun:test';
import crypto from 'node:crypto';
import { sql } from '../server/db';
import {
  DEFAULT_BANK_STAGES,
  MAX_BANK_STAFF_PER_BANK,
  addBankStaff,
  consentKprBankApplication,
  getBankActorContext,
  onboardBankApplication,
  reviewBankDocumentShare,
  updateBankApplicationStage,
  viewBankSignedDocument,
} from '../server/bank-portal';

describe('Fase 5: Tahap KPR Bank, Batas Staf, & Tata Kelola Platform', () => {
  test('DEFAULT_BANK_STAGES memuat 6 tahap standar KPR yang dapat dikonfigurasi per bank', () => {
    expect(DEFAULT_BANK_STAGES).toEqual([
      'Verifikasi Dokumen',
      'Analisis Kredit',
      'Survei',
      'Keputusan / SP3K',
      'Akad',
      'Pencairan',
    ]);
  });

  test('MAX_BANK_STAFF_PER_BANK dibatasi maksimal 3 akun sesuai keputusan', () => {
    expect(MAX_BANK_STAFF_PER_BANK).toBe(3);
  });

  test('review dan tahap hanya dapat dilakukan untuk pengajuan bank yang memenuhi izin', async () => {
    const bankId = crypto.randomUUID();
    const otherBankId = crypto.randomUUID();
    const bookingId = crypto.randomUUID();
    const applicationId = crypto.randomUUID();
    const documentId = crypto.randomUUID();
    const shareId = crypto.randomUUID();
    const tenantId = `bank-guard-${crypto.randomUUID()}`;
    const actorEmail = 'bank-guard@example.test';
    const review = (bank: string) => reviewBankDocumentShare({
      bankId: bank,
      shareId,
      decision: 'DITERIMA',
      notes: '',
      actorEmail,
      actorRole: 'BANK_ADMIN',
    });
    const stage = (bank: string) => updateBankApplicationStage({
      bankId: bank,
      applicationId,
      bankStage: 'Analisis Kredit',
      actorEmail,
      actorRole: 'BANK_ADMIN',
    });

    try {
      await sql`
        INSERT INTO sales_os.banks (id, bank_code, name, bank_type, verification_status)
        VALUES (${bankId}::uuid, ${bankId}, 'Bank uji', 'BPR', 'VERIFIED'),
               (${otherBankId}::uuid, ${otherBankId}, 'Bank lain', 'BPR', 'VERIFIED')
      `;
      await sql`
        INSERT INTO sales_os.bookings (
          id, tenant_id, project_id, lead_id, document_id, document_number,
          unit_code, payment_method, price_snapshot_idr, buyer_name, buyer_phone_e164, status
        ) VALUES (
          ${bookingId}::uuid, ${tenantId}, 'project-test', 'lead-test', ${bookingId}, ${bookingId},
          'A-01', 'KPR', 100000, 'Pembeli uji', '+6281234567890', 'ACTIVE'
        )
      `;
      await sql`
        INSERT INTO sales_os.kpr_applications (
          id, tenant_id, project_id, booking_id, lead_id, bank_id, applicant_name,
          unit_code, status, customer_consent_at, submitted_by
        ) VALUES (
          ${applicationId}::uuid, ${tenantId}, 'project-test', ${bookingId}::uuid,
          'lead-test', ${bankId}::uuid, 'Pembeli uji', 'A-01', 'DIAJUKAN', NOW(), ${actorEmail}
        )
      `;
      await sql`
        INSERT INTO sales_os.vault_documents (
          id, tenant_id, project_id, owner_se_email, lead_name, doc_type, file_name, status
        ) VALUES (
          ${documentId}::uuid, ${tenantId}, 'project-test', ${actorEmail}, 'Pembeli uji',
          'KTP', 'ktp.pdf', 'TERVERIFIKASI'
        )
      `;
      await sql`
        INSERT INTO sales_os.kpr_document_shares (
          id, kpr_application_id, vault_document_id, tenant_id, bank_id, doc_type, signed_token, consent_at
        ) VALUES (
          ${shareId}::uuid, ${applicationId}::uuid, ${documentId}::uuid, ${tenantId},
          ${bankId}::uuid, 'KTP', ${shareId}, NOW()
        )
      `;

      expect((await review(otherBankId)).ok).toBe(false);
      expect((await stage(otherBankId)).ok).toBe(false);

      await sql`UPDATE sales_os.kpr_applications SET customer_consent_at = NULL WHERE id = ${applicationId}::uuid`;
      expect((await review(bankId)).ok).toBe(false);
      expect((await stage(bankId)).ok).toBe(false);
      await sql`UPDATE sales_os.kpr_applications SET customer_consent_at = NOW() WHERE id = ${applicationId}::uuid`;

      await sql`UPDATE sales_os.kpr_document_shares SET consent_at = NULL WHERE id = ${shareId}::uuid`;
      expect((await review(bankId)).ok).toBe(false);
      await sql`UPDATE sales_os.kpr_document_shares SET consent_at = NOW(), revoked_at = NOW() WHERE id = ${shareId}::uuid`;
      expect((await review(bankId)).ok).toBe(false);
      await sql`UPDATE sales_os.kpr_document_shares SET revoked_at = NULL, expires_at = NOW() - INTERVAL '1 second' WHERE id = ${shareId}::uuid`;
      expect((await review(bankId)).ok).toBe(false);
      await sql`UPDATE sales_os.kpr_document_shares SET expires_at = NOW() + INTERVAL '1 day' WHERE id = ${shareId}::uuid`;

      await sql`UPDATE sales_os.banks SET verification_status = 'SUSPENDED' WHERE id = ${bankId}::uuid`;
      expect((await review(bankId)).ok).toBe(false);
      expect((await stage(bankId)).ok).toBe(false);
      await sql`UPDATE sales_os.banks SET verification_status = 'VERIFIED' WHERE id = ${bankId}::uuid`;

      expect(await sql`SELECT id FROM sales_os.kpr_document_reviews WHERE share_id = ${shareId}::uuid`).toHaveLength(0);
      const unchanged = await sql`SELECT bank_stage, status FROM sales_os.kpr_applications WHERE id = ${applicationId}::uuid`;
      expect(unchanged[0].bank_stage).toBe('Tahap KPR');
      expect(unchanged[0].status).toBe('DIAJUKAN');
      expect((await review(bankId)).ok).toBe(true);
      const stageResult = await stage(bankId);
      expect(stageResult.ok).toBe(true);
      expect(stageResult.application.bank_stage).toBe('Analisis Kredit');
      const reviews = await sql`SELECT decision FROM sales_os.kpr_document_reviews WHERE share_id = ${shareId}::uuid`;
      expect(reviews.map((row) => row.decision)).toEqual(['DITERIMA']);
    } finally {
      await sql`DELETE FROM sales_os.bank_access_audit_logs WHERE kpr_application_id = ${applicationId}::uuid`;
      await sql`DELETE FROM sales_os.kpr_document_shares WHERE id = ${shareId}::uuid`;
      await sql`DELETE FROM sales_os.kpr_applications WHERE id = ${applicationId}::uuid`;
      await sql`DELETE FROM sales_os.vault_documents WHERE id = ${documentId}::uuid`;
      await sql`DELETE FROM sales_os.bookings WHERE id = ${bookingId}::uuid`;
      await sql`DELETE FROM sales_os.banks WHERE id IN (${bankId}::uuid, ${otherBankId}::uuid)`;
    }
  }, 15000);

  test('verifikasi bank mengendalikan akses dan email duplikat tidak membuat akun atau bank parsial', async () => {
    const suffix = crypto.randomUUID().replace(/-/g, '');
    const email = `bank-${suffix}@example.test`;
    const code = `TEST_${suffix.toUpperCase()}`;
    const duplicateCode = `${code}_DUP`;
    let bankId: string | undefined;
    try {
      const registration = await onboardBankApplication({
        bankCode: code,
        name: 'Bank test',
        bankType: 'BPR',
        serviceAreas: [],
        kprProducts: [],
        officialContact: '',
        licenseNumber: '',
        adminName: 'Admin test',
        adminEmail: email,
        adminPassword: 'test-password',
      });
      expect(registration.ok).toBe(true);
      bankId = String(registration.bank.id);
      expect(await getBankActorContext(email)).toBeNull();

      await sql`UPDATE sales_os.banks SET verification_status = 'VERIFIED' WHERE id = ${bankId}::uuid`;
      expect((await getBankActorContext(email))?.bankId).toBe(bankId);
      await sql`UPDATE sales_os.banks SET verification_status = 'SUSPENDED' WHERE id = ${bankId}::uuid`;
      expect(await getBankActorContext(email)).toBeNull();

      const duplicate = await onboardBankApplication({
        bankCode: duplicateCode,
        name: 'Bank duplicate',
        bankType: 'BPR',
        serviceAreas: [],
        kprProducts: [],
        officialContact: '',
        licenseNumber: '',
        adminName: 'Another admin',
        adminEmail: email.toUpperCase(),
        adminPassword: 'another-password',
      });
      expect(duplicate.ok).toBe(false);
      expect(await sql`SELECT id FROM sales_os.banks WHERE bank_code = ${duplicateCode}`).toHaveLength(0);

      const staff = await addBankStaff({ bankId, name: 'Staff test', email: email.toUpperCase(), password: 'test-password' });
      expect(staff.ok).toBe(false);
      const memberships = await sql`SELECT role FROM sales_os.bank_users WHERE LOWER(user_email) = ${email}`;
      expect(memberships.map((row) => row.role)).toEqual(['BANK_ADMIN']);

      await sql`UPDATE sales_os.app_users SET is_active = FALSE WHERE LOWER(email) = ${email}`;
      expect(await getBankActorContext(email)).toBeNull();
    } finally {
      await sql`DELETE FROM sales_os.bank_users WHERE LOWER(user_email) = ${email}`;
      await sql`DELETE FROM sales_os.app_users WHERE LOWER(email) = ${email}`;
      await sql`DELETE FROM sales_os.banks WHERE bank_code IN (${code}, ${duplicateCode})`;
    }
  });

  test('persetujuan pembeli hanya untuk status menunggu, dan status/tahap bank dibatasi', async () => {
    const bankId = crypto.randomUUID();
    const bookingId = crypto.randomUUID();
    const booking2Id = crypto.randomUUID();
    const booking3Id = crypto.randomUUID();
    const appPendingId = crypto.randomUUID();
    const appApprovedId = crypto.randomUUID();
    const appCanceledId = crypto.randomUUID();
    const documentId = crypto.randomUUID();
    const shareId = crypto.randomUUID();
    const customerId = crypto.randomUUID();
    const linkId = crypto.randomUUID();
    const link2Id = crypto.randomUUID();
    const link3Id = crypto.randomUUID();
    const tenantId = `bank-consent-${crypto.randomUUID()}`;
    const actorEmail = 'bank-consent@example.test';
    const token = crypto.randomUUID().replace(/-/g, '');

    try {
      await sql`
        INSERT INTO sales_os.banks (id, bank_code, name, bank_type, verification_status)
        VALUES (${bankId}::uuid, ${bankId}, 'Bank consent uji', 'BPR', 'VERIFIED')
      `;
      await sql`
        INSERT INTO sales_os.customer_accounts (id, phone_e164, phone_hash)
        VALUES (${customerId}::uuid, ${`+628${Date.now()}`}, ${customerId})
      `;
      await sql`
        INSERT INTO sales_os.bookings (
          id, tenant_id, project_id, lead_id, document_id, document_number,
          unit_code, payment_method, price_snapshot_idr, buyer_name, buyer_phone_e164, status
        ) VALUES
          (${bookingId}::uuid, ${tenantId}, 'project-test', 'lead-1', ${bookingId}, ${bookingId},
           'B-01', 'KPR', 100000, 'Pembeli uji', '+6281234567890', 'ACTIVE'),
          (${booking2Id}::uuid, ${tenantId}, 'project-test', 'lead-2', ${booking2Id}, ${booking2Id},
           'B-02', 'KPR', 100000, 'Pembeli uji', '+6281234567890', 'ACTIVE'),
          (${booking3Id}::uuid, ${tenantId}, 'project-test', 'lead-3', ${booking3Id}, ${booking3Id},
           'B-03', 'KPR', 100000, 'Pembeli uji', '+6281234567890', 'ACTIVE')
      `;
      await sql`
        INSERT INTO sales_os.customer_links (
          id, customer_id, tenant_id, project_id, lead_id, booking_id, consent_at
        ) VALUES
          (${linkId}::uuid, ${customerId}::uuid, ${tenantId}, 'project-test', 'lead-1', ${bookingId}::uuid, NOW()),
          (${link2Id}::uuid, ${customerId}::uuid, ${tenantId}, 'project-test', 'lead-2', ${booking2Id}::uuid, NOW()),
          (${link3Id}::uuid, ${customerId}::uuid, ${tenantId}, 'project-test', 'lead-3', ${booking3Id}::uuid, NOW())
      `;
      await sql`
        INSERT INTO sales_os.kpr_applications (
          id, tenant_id, project_id, booking_id, lead_id, bank_id, applicant_name,
          unit_code, status, submitted_by
        ) VALUES
          (${appPendingId}::uuid, ${tenantId}, 'project-test', ${bookingId}::uuid, 'lead-1',
           ${bankId}::uuid, 'Pembeli uji', 'B-01', 'MENUNGGU_PERSETUJUAN_PEMBELI', ${actorEmail}),
          (${appApprovedId}::uuid, ${tenantId}, 'project-test', ${booking2Id}::uuid, 'lead-2',
           ${bankId}::uuid, 'Pembeli uji', 'B-02', 'DITUTUP', ${actorEmail}),
          (${appCanceledId}::uuid, ${tenantId}, 'project-test', ${booking3Id}::uuid, 'lead-3',
           ${bankId}::uuid, 'Pembeli uji', 'B-03', 'MENUNGGU_PERSETUJUAN_PEMBELI', ${actorEmail})
      `;
      await sql`
        INSERT INTO sales_os.vault_documents (
          id, tenant_id, project_id, owner_se_email, lead_name, doc_type, file_name, status
        ) VALUES (
          ${documentId}::uuid, ${tenantId}, 'project-test', ${actorEmail}, 'Pembeli uji',
          'KTP', 'ktp.pdf', 'TERVERIFIKASI'
        )
      `;
      await sql`
        INSERT INTO sales_os.kpr_document_shares (
          id, kpr_application_id, vault_document_id, tenant_id, bank_id, doc_type, signed_token
        ) VALUES (
          ${shareId}::uuid, ${appPendingId}::uuid, ${documentId}::uuid, ${tenantId},
          ${bankId}::uuid, 'KTP', ${token}
        )
      `;

      expect((await consentKprBankApplication({ customerId, applicationId: appApprovedId, approve: true })).ok).toBe(false);
      expect((await consentKprBankApplication({ customerId, applicationId: appApprovedId, approve: false })).ok).toBe(false);
      expect((await consentKprBankApplication({ customerId, applicationId: appPendingId, approve: true })).ok).toBe(true);
      expect((await consentKprBankApplication({ customerId, applicationId: appPendingId, approve: true })).ok).toBe(false);
      expect((await consentKprBankApplication({ customerId, applicationId: appPendingId, approve: false })).ok).toBe(false);

      const afterApprove = await sql`SELECT status, customer_consent_at FROM sales_os.kpr_applications WHERE id = ${appPendingId}::uuid`;
      expect(afterApprove[0].status).toBe('DIAJUKAN');
      expect(afterApprove[0].customer_consent_at).not.toBeNull();
      const shareAfter = await sql`SELECT consent_at FROM sales_os.kpr_document_shares WHERE id = ${shareId}::uuid`;
      expect(shareAfter[0].consent_at).not.toBeNull();

      const viewOk = await viewBankSignedDocument({
        signedToken: token, bankId, bankName: 'Bank consent uji',
        actorEmail, actorRole: 'BANK_ADMIN',
      });
      expect(viewOk.ok).toBe(true);
      await sql`UPDATE sales_os.kpr_applications SET status = 'DITUTUP' WHERE id = ${appPendingId}::uuid`;
      expect((await viewBankSignedDocument({
        signedToken: token, bankId, bankName: 'Bank consent uji',
        actorEmail, actorRole: 'BANK_ADMIN',
      })).ok).toBe(false);
      await sql`UPDATE sales_os.kpr_applications SET status = 'DIAJUKAN' WHERE id = ${appPendingId}::uuid`;
      await sql`UPDATE sales_os.banks SET verification_status = 'SUSPENDED' WHERE id = ${bankId}::uuid`;
      expect((await viewBankSignedDocument({
        signedToken: token, bankId, bankName: 'Bank consent uji',
        actorEmail, actorRole: 'BANK_ADMIN',
      })).ok).toBe(false);
      await sql`UPDATE sales_os.banks SET verification_status = 'VERIFIED' WHERE id = ${bankId}::uuid`;

      const invalidStage = await updateBankApplicationStage({
        bankId, applicationId: appPendingId, bankStage: 'Survei',
        status: 'STATUS_TIDAK_SAH' as any, actorEmail, actorRole: 'BANK_ADMIN',
      });
      expect(invalidStage.ok).toBe(false);

      await sql`UPDATE sales_os.bookings SET status = 'CANCELLED' WHERE id = ${booking3Id}::uuid`;
      expect((await consentKprBankApplication({ customerId, applicationId: appCanceledId, approve: true })).ok).toBe(false);
      const declineBooking = await sql`UPDATE sales_os.bookings SET status = 'ACTIVE' WHERE id = ${booking3Id}::uuid RETURNING id`;
      expect(declineBooking).toHaveLength(1);
      expect((await consentKprBankApplication({ customerId, applicationId: appCanceledId, approve: false })).ok).toBe(true);
      const declined = await sql`SELECT status FROM sales_os.kpr_applications WHERE id = ${appCanceledId}::uuid`;
      expect(declined[0].status).toBe('DITUTUP');
    } finally {
      await sql`DELETE FROM sales_os.bank_access_audit_logs WHERE bank_id = ${bankId}::uuid`;
      await sql`DELETE FROM sales_os.kpr_document_reviews WHERE bank_id = ${bankId}::uuid`;
      await sql`DELETE FROM sales_os.kpr_document_shares WHERE id = ${shareId}::uuid`;
      await sql`DELETE FROM sales_os.kpr_applications WHERE bank_id = ${bankId}::uuid`;
      await sql`DELETE FROM sales_os.vault_documents WHERE id = ${documentId}::uuid`;
      await sql`DELETE FROM sales_os.customer_links WHERE id IN (${linkId}::uuid, ${link2Id}::uuid, ${link3Id}::uuid)`;
      await sql`DELETE FROM sales_os.customer_accounts WHERE id = ${customerId}::uuid`;
      await sql`DELETE FROM sales_os.bookings WHERE id IN (${bookingId}::uuid, ${booking2Id}::uuid, ${booking3Id}::uuid)`;
      await sql`DELETE FROM sales_os.banks WHERE id = ${bankId}::uuid`;
    }
  }, 15000);
});
