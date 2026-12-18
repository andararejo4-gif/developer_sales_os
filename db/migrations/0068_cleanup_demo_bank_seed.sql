-- Migration 0068: Pembersihan Seed Bank Demo & Pengetatan RLS Fail-Closed.
-- Aman dijalankan ulang (idempotent).

-- 1. Hapus seed bank demo & akun demo dari migrasi 0065 (hanya bila belum dipakai data nyata).
DELETE FROM sales_os.bank_access_audit_logs
WHERE bank_id IN (
  SELECT id FROM sales_os.banks WHERE bank_code IN ('BANK_DEMO_SYARIAH', 'BPR_MITRA_JATENG')
)
OR LOWER(actor_email) IN ('bank.admin@bankdemo.example', 'bank.staff@bankdemo.example');

DELETE FROM sales_os.bank_requirements
WHERE bank_id IN (
  SELECT id FROM sales_os.banks WHERE bank_code IN ('BANK_DEMO_SYARIAH', 'BPR_MITRA_JATENG')
);

DELETE FROM sales_os.bank_tenant_blocks
WHERE bank_id IN (
  SELECT id FROM sales_os.banks WHERE bank_code IN ('BANK_DEMO_SYARIAH', 'BPR_MITRA_JATENG')
);

DELETE FROM sales_os.tenant_bank_preferences
WHERE bank_id IN (
  SELECT id FROM sales_os.banks WHERE bank_code IN ('BANK_DEMO_SYARIAH', 'BPR_MITRA_JATENG')
);

DELETE FROM sales_os.bank_users
WHERE bank_id IN (
  SELECT id FROM sales_os.banks WHERE bank_code IN ('BANK_DEMO_SYARIAH', 'BPR_MITRA_JATENG')
)
OR LOWER(user_email) IN ('bank.admin@bankdemo.example', 'bank.staff@bankdemo.example');

DELETE FROM sales_os.banks
WHERE bank_code IN ('BANK_DEMO_SYARIAH', 'BPR_MITRA_JATENG')
  AND NOT EXISTS (
    SELECT 1 FROM sales_os.kpr_applications ka WHERE ka.bank_id = sales_os.banks.id
  );

DELETE FROM sales_os.app_users
WHERE LOWER(email) IN ('bank.admin@bankdemo.example', 'bank.staff@bankdemo.example')
  AND NOT EXISTS (
    SELECT 1 FROM sales_os.bank_users bu WHERE LOWER(bu.user_email) = LOWER(sales_os.app_users.email)
  );

-- 2. RLS tenant fail-closed: setting kosong tidak boleh membuka semua baris.
DO $$
DECLARE
  tbl TEXT;
  tenant_tables TEXT[] := ARRAY[
    'pipeline_leads',
    'daily_manual_activities',
    'project_units',
    'bank_applications',
    'vault_documents',
    'company_bank_accounts',
    'tenant_workspace_items',
    'appointments',
    'aic_ledger_entries',
    'ai_observability_events',
    'source_documents',
    'evidence_facts',
    'tenant_milestone_map',
    'tenant_document_templates',
    'tenant_payment_rules'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'sales_os' AND table_name = tbl
    ) THEN
      EXECUTE format('ALTER TABLE sales_os.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON sales_os.%I', tbl);
      EXECUTE format(
        'CREATE POLICY tenant_isolation_policy ON sales_os.%I USING (NULLIF(current_setting(''app.current_tenant_id'', true), '''') IS NOT NULL AND NULLIF(current_setting(''app.current_tenant_id'', true), '''') = tenant_id) WITH CHECK (NULLIF(current_setting(''app.current_tenant_id'', true), '''') IS NOT NULL AND NULLIF(current_setting(''app.current_tenant_id'', true), '''') = tenant_id)',
        tbl
      );
    END IF;
  END LOOP;
END $$;

-- 3. customer_accounts: hanya pemilik (mode customer) yang boleh akses saat RLS aktif.
DROP POLICY IF EXISTS customer_account_self_policy ON sales_os.customer_accounts;
CREATE POLICY customer_account_self_policy ON sales_os.customer_accounts
  USING (
    NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
    AND id::text = current_setting('app.current_customer_id', true)
  )
  WITH CHECK (
    NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
    AND id::text = current_setting('app.current_customer_id', true)
  );

-- 4. customer_links: mode customer atau mode tenant eksplisit (fail-closed).
DROP POLICY IF EXISTS customer_links_isolation_policy ON sales_os.customer_links;
CREATE POLICY customer_links_isolation_policy ON sales_os.customer_links
  USING (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND customer_id::text = current_setting('app.current_customer_id', true)
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
    )
  )
  WITH CHECK (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND customer_id::text = current_setting('app.current_customer_id', true)
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
    )
  );

-- 5. bookings & payment_schedules: mode customer (tautan sah) atau mode tenant eksplisit.
DROP POLICY IF EXISTS tenant_isolation_policy ON sales_os.bookings;
CREATE POLICY tenant_isolation_policy ON sales_os.bookings
  USING (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM sales_os.customer_links cl
        WHERE cl.booking_id = sales_os.bookings.id
          AND cl.customer_id::text = current_setting('app.current_customer_id', true)
          AND cl.consent_at IS NOT NULL
          AND cl.revoked_at IS NULL
          AND cl.disputed_wrong_owner_at IS NULL
      )
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
    )
  )
  WITH CHECK (
    NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
    AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
    AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
  );

DROP POLICY IF EXISTS tenant_isolation_policy ON sales_os.payment_schedules;
CREATE POLICY tenant_isolation_policy ON sales_os.payment_schedules
  USING (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM sales_os.customer_links cl
        WHERE cl.booking_id = sales_os.payment_schedules.booking_id
          AND cl.customer_id::text = current_setting('app.current_customer_id', true)
          AND cl.consent_at IS NOT NULL
          AND cl.revoked_at IS NULL
          AND cl.disputed_wrong_owner_at IS NULL
      )
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
    )
  )
  WITH CHECK (
    NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
    AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
    AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
  );

DROP POLICY IF EXISTS tenant_isolation_policy ON sales_os.payment_proofs;
CREATE POLICY tenant_isolation_policy ON sales_os.payment_proofs
  USING (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM sales_os.customer_links cl
        WHERE cl.booking_id = sales_os.payment_proofs.booking_id
          AND cl.customer_id::text = current_setting('app.current_customer_id', true)
          AND cl.consent_at IS NOT NULL
          AND cl.revoked_at IS NULL
      )
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
    )
  )
  WITH CHECK (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM sales_os.customer_links cl
        WHERE cl.booking_id = sales_os.payment_proofs.booking_id
          AND cl.customer_id::text = current_setting('app.current_customer_id', true)
          AND cl.consent_at IS NOT NULL
          AND cl.revoked_at IS NULL
      )
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
    )
  );

-- 6. kpr_applications: bank hanya melihat miliknya yang sudah disetujui; tenant eksplisit; fail-closed.
DROP POLICY IF EXISTS kpr_apps_isolation_policy ON sales_os.kpr_applications;
CREATE POLICY kpr_apps_isolation_policy ON sales_os.kpr_applications
  USING (
    (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NOT NULL
      AND bank_id::text = current_setting('app.current_bank_id', true)
      AND customer_consent_at IS NOT NULL
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM sales_os.customer_links cl
        WHERE cl.booking_id = sales_os.kpr_applications.booking_id
          AND cl.customer_id::text = current_setting('app.current_customer_id', true)
          AND cl.consent_at IS NOT NULL
          AND cl.revoked_at IS NULL
      )
    )
    OR (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
    )
  )
  WITH CHECK (
    (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NOT NULL
      AND bank_id::text = current_setting('app.current_bank_id', true)
      AND customer_consent_at IS NOT NULL
    )
    OR (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
    )
  );

-- 7. kpr_document_shares: bank hanya miliknya yang aktif; tenant eksplisit; fail-closed.
DROP POLICY IF EXISTS kpr_shares_isolation_policy ON sales_os.kpr_document_shares;
CREATE POLICY kpr_shares_isolation_policy ON sales_os.kpr_document_shares
  USING (
    (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NOT NULL
      AND bank_id::text = current_setting('app.current_bank_id', true)
      AND consent_at IS NOT NULL
      AND revoked_at IS NULL
      AND expires_at > NOW()
    )
    OR (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
    )
  )
  WITH CHECK (
    (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NOT NULL
      AND bank_id::text = current_setting('app.current_bank_id', true)
    )
    OR (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') = tenant_id
    )
  );

-- 8. kpr_document_reviews: bank hanya miliknya; mode tenant via pengajuan; fail-closed.
DROP POLICY IF EXISTS kpr_reviews_isolation_policy ON sales_os.kpr_document_reviews;
CREATE POLICY kpr_reviews_isolation_policy ON sales_os.kpr_document_reviews
  USING (
    (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NOT NULL
      AND bank_id::text = current_setting('app.current_bank_id', true)
    )
    OR (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_tenant_id', true), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM sales_os.kpr_applications ka
        WHERE ka.id = sales_os.kpr_document_reviews.kpr_application_id
          AND ka.tenant_id = current_setting('app.current_tenant_id', true)
      )
    )
  )
  WITH CHECK (
    NULLIF(current_setting('app.current_bank_id', true), '') IS NOT NULL
    AND bank_id::text = current_setting('app.current_bank_id', true)
  );
