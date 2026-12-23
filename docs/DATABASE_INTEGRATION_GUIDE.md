# Panduan Integrasi Database — Developer Sales OS (`sales_os`)

> **Dokumen Internal & Sensitif** — File ini berisi kredensial database produksi server `hades`.
> **JANGAN commit file ini ke repositori Git publik/shared** atau bagikan ke luar tim yang berwenang.
>
> Sumber data: ekstraksi langsung *live* dari PostgreSQL produksi pada `2026-12-23`.
> Status database saat ekstraksi: **read-only inspection** (tidak ada tabel/data yang diubah).

---

## 1. Ringkasan Server & Database

| Properti | Nilai |
|---|---|
| **Server Host (VPS)** | `77.216.192.122` (SSH alias: `hades`) |
| **Engine** | `PostgreSQL 17.12 (Ubuntu 17.12-1.pgdg24.04+1) on x86_64-pc-linux-gnu` |
| **Database Name** | `sales_os` |
| **Ukuran Database** | `120 MB` |
| **Encoding** | `UTF8` |
| **Timezone** | `Asia/Jakarta` |
| **Max Connections** | `100` |
| **Bind Address** | `127.0.0.1:5433` & `[::1]:5433` (`listen_addresses = localhost`) |
| **SSL** | `on` |
| **Jumlah Tabel (Base Table)** | **113** tabel (`public` schema) |
| **Jumlah View** | `0` |
| **Total Kolom** | **1,437** kolom |
| **Total Estimasi Baris (exact count)** | **4,946** baris |
| **Tabel dengan RLS aktif** | **0** tabel |
| **Live REST API** | `https://developerproperti.giivepro.com` (PM2: `developer-sales-os-api`, port `3040`) |

### Extension Terpasang
| Extension | Versi |
|---|---|
| `plpgsql` | `1.0` |

### Database Lain di Instance PostgreSQL yang Sama (`127.0.0.1:5433`)
`andara`, `andara_absensi`, `andara_erp`, `postgres`, **`sales_os`**

---

## 2. Kredensial & Cara Koneksi

> **PENTING:** PostgreSQL **tidak diekspos ke internet publik**. Port `5433` hanya listen di `localhost` (`127.0.0.1:5433`) dan diblokir oleh UFW firewall.
> Untuk mengakses dari project lain di **luar** server `hades`, gunakan **SSH Tunnel** (direkomendasikan). Jika project lain berada di **dalam** server `hades` yang sama, konek langsung ke `127.0.0.1:5433`.

### 2.1 Kredensial Database (Produksi — `sales_os`)

| Parameter | Nilai |
|---|---|
| `DB_HOST` | `127.0.0.1` (lokal di server / ujung SSH tunnel) |
| `DB_PORT` | `5433` |
| `DB_NAME` | `sales_os` |
| `DB_USER` | `postgres` (superuser saat ini dipakai API) |
| `DB_PASSWORD` | `password` |
| `DATABASE_URL` | `postgres://postgres:password@127.0.0.1:5433/sales_os` |
| `DB_POOL_MAX` | `40` (di API utama) |

### 2.2 Kredensial SSH Server (`hades`)

| Parameter | Nilai |
|---|---|
| **Host** | `77.216.192.122` |
| **Port** | `22` |
| **User App** | `Hades01` (sudo NOPASSWD, SSH key `~/.ssh/key-ubuntu.pem`) |
| **User Root** | `root` (password tersedia di dokumentasi internal `PROJECT.md`) |
| **Firewall (UFW)** | Terbuka: `22/tcp`, `80/tcp`, `443/tcp`, `8000/tcp`, `21115:21119/tcp`, `21116/udp` |

### 2.3 Contoh Koneksi dari Project Lain

#### Opsi A — Project Berada di Server `hades` yang Sama
```env
DATABASE_URL=postgres://postgres:password@127.0.0.1:5433/sales_os
```

#### Opsi B — Project di Luar Server (via SSH Tunnel — Direkomendasikan)
Jalankan tunnel terlebih dahulu (memetakan port lokal `15433` ke `127.0.0.1:5433` di server `hades`):
```bash
ssh -N -L 15433:127.0.0.1:5433 -i ~/.ssh/key-ubuntu.pem Hades01@77.216.192.122
```
Lalu pada `.env` project lain:
```env
DATABASE_URL=postgres://postgres:password@127.0.0.1:15433/sales_os
```

#### Contoh Kode Node.js / Bun (`pg`)
```ts
import { Pool } from "pg";

export const salesOsPool = new Pool({
  connectionString: process.env.SALES_OS_DATABASE_URL, // postgres://postgres:password@127.0.0.1:15433/sales_os
  max: 10,
  idleTimeoutMillis: 30_000,
});

// READ
const { rows: leads } = await salesOsPool.query(
  "SELECT id, full_name, phone, status, created_at FROM leads WHERE developer_id = $1 ORDER BY created_at DESC LIMIT 20",
  [developerId]
);

// CREATE
const { rows: created } = await salesOsPool.query(
  "INSERT INTO leads (developer_id, full_name, phone, source, status) VALUES ($1, $2, $3, $4, $5) RETURNING *",
  [developerId, "Budi Santoso", "628123456789", "external_app", "new"]
);

// UPDATE
await salesOsPool.query(
  "UPDATE leads SET status = $1, updated_at = NOW() WHERE id = $2 AND developer_id = $3",
  ["contacted", created[0].id, developerId]
);

// DELETE (disarankan soft-delete jika tabel memiliki kolom deleted_at/status)
await salesOsPool.query(
  "DELETE FROM leads WHERE id = $1 AND developer_id = $2",
  [created[0].id, developerId]
);
```

#### Contoh Kode Python (`psycopg2` / `psycopg`)
```python
import os, psycopg2
from psycopg2.extras import RealDictCursor

conn = psycopg2.connect(os.environ["SALES_OS_DATABASE_URL"])
with conn.cursor(cursor_factory=RealDictCursor) as cur:
    cur.execute("SELECT id, name FROM developers LIMIT 10")
    print(cur.fetchall())
conn.close()
```

### 2.4 Rekomendasi Keamanan untuk Integrasi Produksi

1. **Buat user database khusus** untuk project eksternal (jangan gunakan `postgres` superuser di aplikasi lain):
   ```sql
   -- Read-write terbatas hanya pada tabel yang diperlukan
   CREATE USER ext_integration WITH PASSWORD 'GANTI_PASSWORD_KUAT';
   GRANT CONNECT ON DATABASE sales_os TO ext_integration;
   GRANT USAGE ON SCHEMA public TO ext_integration;
   GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE leads, customers, units TO ext_integration;
   GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ext_integration;
   ```
2. **Ganti password `postgres` default** (`password`) dan batasi `max_connections` agar integrasi lain tidak menghabiskan pool API utama (`DB_POOL_MAX=40`).
3. **Pertimbangkan integrasi lewat REST API** (`https://developerproperti.giivepro.com/api/...`) untuk operasi bisnis yang kompleks (booking, komisi, pembayaran Midtrans, WhatsApp, AIC ledger) karena business logic, validasi tenant, audit log, dan webhook sudah ditangani di `server/`.
4. **Isolasi Multi-Tenant (`developer_id` & RLS):** Hampir semua tabel bisnis dipisahkan berdasarkan `developer_id`. Selalu sertakan filter `WHERE developer_id = $1` di setiap query CRUD. Jika memakai role **non-superuser**, perhatikan kebijakan Row-Level Security (RLS) di Bagian 3.
5. **Existing Roles di Server:** `absensi_user`, `andara_admin`, `andara_app`, `dbeaver_ro`, `n8n_ag00`, `postgres`, `supabase_*`.

---

## 3. Row-Level Security (RLS)

Tidak ada tabel dengan RLS aktif terdeteksi atau gagal dibaca.

---

## 4. Daftar Lengkap Tabel & Jumlah Baris

Total: **113 tabel**, **1,437 kolom**, **4,946 baris**.

### 1. Multi-Tenant, Auth, User & Organisasi (22 tabel)

| Tabel | Kolom | Baris | Ukuran | Primary Key | RLS |
|---|---|---|---|---|---|
| [`activity_audit_logs`](#tabel-activityauditlogs) | 11 | 524 | 448 kB | `id` | - |
| [`app_users`](#tabel-appusers) | 25 | 44 | 152 kB | `id` | - |
| [`auth_sessions`](#tabel-authsessions) | 8 | 0 | 24 kB | `id` | - |
| [`bank_access_audit_logs`](#tabel-bankaccessauditlogs) | 11 | 0 | 16 kB | `id` | - |
| [`bank_tenant_blocks`](#tabel-banktenantblocks) | 6 | 0 | 24 kB | `id` | - |
| [`bank_users`](#tabel-bankusers) | 7 | 0 | 64 kB | `id` | - |
| [`customer_sessions`](#tabel-customersessions) | 8 | 0 | 32 kB | `id` | - |
| [`developer_plan_overrides`](#tabel-developerplanoverrides) | 10 | 2 | 48 kB | `developer_id` | - |
| [`feature_permissions`](#tabel-featurepermissions) | 12 | 16 | 48 kB | `id` | - |
| [`onboarding_sessions`](#tabel-onboardingsessions) | 18 | 4 | 120 kB | `id` | - |
| [`payment_invoices`](#tabel-paymentinvoices) | 35 | 14 | 112 kB | `id` | - |
| [`se_wa_sessions`](#tabel-sewasessions) | 9 | 5 | 176 kB | `se_email` | - |
| [`tenant_aic_wallets`](#tabel-tenantaicwallets) | 8 | 1 | 32 kB | `tenant_id` | - |
| [`tenant_bank_preferences`](#tabel-tenantbankpreferences) | 4 | 0 | 16 kB | `tenant_id`, `bank_id` | - |
| [`tenant_branding`](#tabel-tenantbranding) | 7 | 0 | 16 kB | `tenant_id` | - |
| [`tenant_document_templates`](#tabel-tenantdocumenttemplates) | 11 | 1 | 48 kB | `id` | - |
| [`tenant_kpr_document_types`](#tabel-tenantkprdocumenttypes) | 6 | 0 | 24 kB | `id` | - |
| [`tenant_milestone_map`](#tabel-tenantmilestonemap) | 8 | 10 | 48 kB | `id` | - |
| [`tenant_payment_rules`](#tabel-tenantpaymentrules) | 10 | 4 | 48 kB | `id` | - |
| [`tenant_workspace_items`](#tabel-tenantworkspaceitems) | 11 | 2 | 48 kB | `id` | - |
| [`tenants`](#tabel-tenants) | 15 | 2 | 32 kB | `tenant_id` | - |
| [`user_sessions`](#tabel-usersessions) | 8 | 405 | 264 kB | `id` | - |

### 2. Proyek Properti, Unit & Inventaris (15 tabel)

| Tabel | Kolom | Baris | Ukuran | Primary Key | RLS |
|---|---|---|---|---|---|
| [`drive_connection_projects`](#tabel-driveconnectionprojects) | 7 | 1 | 48 kB | `tenant_id`, `project_id` | - |
| [`kso_unit_allocations`](#tabel-ksounitallocations) | 12 | 1 | 48 kB | `id` | - |
| [`project_brand_kits`](#tabel-projectbrandkits) | 13 | 0 | 16 kB | `project_id` | - |
| [`project_documents`](#tabel-projectdocuments) | 11 | 12 | 64 kB | `id` | - |
| [`project_module_configs`](#tabel-projectmoduleconfigs) | 6 | 0 | 16 kB | `tenant_id`, `project_id`, `module_key` | - |
| [`project_poi_risks`](#tabel-projectpoirisks) | 9 | 0 | 16 kB | `id` | - |
| [`project_reference_assets`](#tabel-projectreferenceassets) | 10 | 0 | 24 kB | `id` | - |
| [`project_stage_outputs`](#tabel-projectstageoutputs) | 10 | 59 | 648 kB | `id` | - |
| [`project_units`](#tabel-projectunits) | 18 | 90 | 96 kB | `id` | - |
| [`projects_registry`](#tabel-projectsregistry) | 19 | 12 | 112 kB | `id` | - |
| [`source_documents`](#tabel-sourcedocuments) | 13 | 0 | 16 kB | `id` | - |
| [`spkb_documents`](#tabel-spkbdocuments) | 27 | 1 | 64 kB | `id` | - |
| [`unit_quotes`](#tabel-unitquotes) | 19 | 0 | 24 kB | `id` | - |
| [`unit_status_logs`](#tabel-unitstatuslogs) | 10 | 0 | 16 kB | `id` | - |
| [`vault_documents`](#tabel-vaultdocuments) | 22 | 3 | 5264 kB | `id` | - |

### 3. CRM, Leads, Pipeline & Customer Portal (23 tabel)

| Tabel | Kolom | Baris | Ukuran | Primary Key | RLS |
|---|---|---|---|---|---|
| [`appointments`](#tabel-appointments) | 14 | 0 | 24 kB | `id` | - |
| [`bank_applications`](#tabel-bankapplications) | 19 | 37 | 120 kB | `id` | - |
| [`bank_requirements`](#tabel-bankrequirements) | 5 | 0 | 48 kB | `id` | - |
| [`bookings`](#tabel-bookings) | 25 | 1 | 112 kB | `id` | - |
| [`cobroke_deals`](#tabel-cobrokedeals) | 12 | 0 | 16 kB | `id` | - |
| [`company_bank_accounts`](#tabel-companybankaccounts) | 13 | 1 | 32 kB | `id` | - |
| [`content_bank_files`](#tabel-contentbankfiles) | 12 | 0 | 24 kB | `id` | - |
| [`content_bank_items`](#tabel-contentbankitems) | 25 | 48 | 144 kB | `id` | - |
| [`customer_accounts`](#tabel-customeraccounts) | 10 | 0 | 32 kB | `id` | - |
| [`customer_links`](#tabel-customerlinks) | 13 | 0 | 32 kB | `id` | - |
| [`daily_manual_activities`](#tabel-dailymanualactivities) | 9 | 0 | 24 kB | `id` | - |
| [`kpr_applications`](#tabel-kprapplications) | 23 | 0 | 40 kB | `id` | - |
| [`kpr_document_reviews`](#tabel-kprdocumentreviews) | 8 | 0 | 16 kB | `id` | - |
| [`kpr_document_shares`](#tabel-kprdocumentshares) | 11 | 0 | 32 kB | `id` | - |
| [`lead_ai_analyses`](#tabel-leadaianalyses) | 25 | 813 | 2568 kB | `id` | - |
| [`link_touches`](#tabel-linktouches) | 10 | 30 | 48 kB | `id` | - |
| [`offline_sync_queue`](#tabel-offlinesyncqueue) | 12 | 0 | 24 kB | `id` | - |
| [`pipeline_leads`](#tabel-pipelineleads) | 53 | 281 | 456 kB | `id` | - |
| [`referral_leads`](#tabel-referralleads) | 23 | 18 | 32 kB | `id` | - |
| [`reminders`](#tabel-reminders) | 11 | 0 | 32 kB | `id` | - |
| [`se_daily_notes`](#tabel-sedailynotes) | 14 | 11 | 48 kB | `id` | - |
| [`smart_links`](#tabel-smartlinks) | 12 | 23 | 64 kB | `id` | - |
| [`wa_contact_metrics`](#tabel-wacontactmetrics) | 13 | 66 | 88 kB | `id` | - |

### 4. Komisi, Pembayaran & Ledger AIC (10 tabel)

| Tabel | Kolom | Baris | Ukuran | Primary Key | RLS |
|---|---|---|---|---|---|
| [`aic_ledger_entries`](#tabel-aicledgerentries) | 13 | 4 | 64 kB | `id` | - |
| [`aic_topup_lots`](#tabel-aictopuplots) | 8 | 2 | 48 kB | `id` | - |
| [`aic_transactions`](#tabel-aictransactions) | 10 | 100 | 64 kB | `id` | - |
| [`claim_ledger`](#tabel-claimledger) | 9 | 0 | 16 kB | `id` | - |
| [`commission_rules`](#tabel-commissionrules) | 12 | 2 | 48 kB | `id` | - |
| [`creator_ledger_entries`](#tabel-creatorledgerentries) | 16 | 0 | 24 kB | `id` | - |
| [`kso_settlements`](#tabel-ksosettlements) | 15 | 0 | 48 kB | `id` | - |
| [`payment_proofs`](#tabel-paymentproofs) | 10 | 0 | 16 kB | `id` | - |
| [`payment_schedules`](#tabel-paymentschedules) | 18 | 2 | 80 kB | `id` | - |
| [`spkb_payment_marks`](#tabel-spkbpaymentmarks) | 10 | 0 | 24 kB | `id` | - |

### 5. WhatsApp, Chat, Nurture & Consent (8 tabel)

| Tabel | Kolom | Baris | Ukuran | Primary Key | RLS |
|---|---|---|---|---|---|
| [`consent_suppression_list`](#tabel-consentsuppressionlist) | 9 | 0 | 24 kB | `tenant_id`, `normalized_phone`, `channel` | - |
| [`durable_outbox`](#tabel-durableoutbox) | 12 | 0 | 32 kB | `id` | - |
| [`wa_cadence_templates`](#tabel-wacadencetemplates) | 13 | 5 | 48 kB | `id` | - |
| [`wa_conversation_turns`](#tabel-waconversationturns) | 8 | 399 | 312 kB | `id` | - |
| [`wa_inbound_temp_buffer`](#tabel-wainboundtempbuffer) | 7 | 0 | 96 kB | `id` | - |
| [`wa_nurture_jobs`](#tabel-wanurturejobs) | 16 | 25 | 104 kB | `id` | - |
| [`wa_suppression_list`](#tabel-wasuppressionlist) | 8 | 0 | 24 kB | `id` | - |
| [`webhook_replay_nonces`](#tabel-webhookreplaynonces) | 4 | 0 | 16 kB | `provider`, `event_id` | - |

### 6. Konten, Social Media, Creator & Ads (8 tabel)

| Tabel | Kolom | Baris | Ukuran | Primary Key | RLS |
|---|---|---|---|---|---|
| [`ad_campaigns`](#tabel-adcampaigns) | 11 | 0 | 16 kB | `id` | - |
| [`creator_content_metrics`](#tabel-creatorcontentmetrics) | 21 | 0 | 24 kB | `id` | - |
| [`creator_profiles`](#tabel-creatorprofiles) | 16 | 0 | 24 kB | `id` | - |
| [`creator_sponsorship_slots`](#tabel-creatorsponsorshipslots) | 12 | 0 | 16 kB | `id` | - |
| [`media_render_queue`](#tabel-mediarenderqueue) | 17 | 228 | 928 kB | `id` | - |
| [`se_content_slots`](#tabel-secontentslots) | 28 | 141 | 744 kB | `se_email`, `project_id`, `slot_id` | - |
| [`se_social_accounts`](#tabel-sesocialaccounts) | 10 | 1 | 48 kB | `id` | - |
| [`se_social_quotas`](#tabel-sesocialquotas) | 3 | 0 | 16 kB | `owner_key` | - |

### 7. Lapangan (SE/SM), GPS & Operasional (4 tabel)

| Tabel | Kolom | Baris | Ukuran | Primary Key | RLS |
|---|---|---|---|---|---|
| [`poi_cache`](#tabel-poicache) | 4 | 12 | 72 kB | `cache_key` | - |
| [`se_custom_routes`](#tabel-secustomroutes) | 4 | 3 | 64 kB | `se_email`, `day_name` | - |
| [`se_field_logs`](#tabel-sefieldlogs) | 14 | 124 | 91 MB | `id` | - |
| [`se_route_points`](#tabel-seroutepoints) | 13 | 0 | 24 kB | `id` | - |

### 8. AI, Knowledge Base, Sistem & Lainnya (23 tabel)

| Tabel | Kolom | Baris | Ukuran | Primary Key | RLS |
|---|---|---|---|---|---|
| [`after_sales_eligibility`](#tabel-aftersaleseligibility) | 15 | 0 | 24 kB | `id` | - |
| [`ai_central_knowledge`](#tabel-aicentralknowledge) | 8 | 1 | 32 kB | `tenant_id`, `project_id` | - |
| [`ai_observability_events`](#tabel-aiobservabilityevents) | 10 | 0 | 16 kB | `id` | - |
| [`app_state_kv`](#tabel-appstatekv) | 6 | 1,340 | 3240 kB | `tenant_id`, `project_id`, `state_key` | - |
| [`asset_staleness_events`](#tabel-assetstalenessevents) | 11 | 0 | 24 kB | `id` | - |
| [`banks`](#tabel-banks) | 17 | 0 | 48 kB | `id` | - |
| [`business_audit_log`](#tabel-businessauditlog) | 11 | 7 | 48 kB | `id` | - |
| [`clipper_view_logs`](#tabel-clipperviewlogs) | 10 | 0 | 16 kB | `id` | - |
| [`complaint_tickets`](#tabel-complainttickets) | 26 | 0 | 24 kB | `id` | - |
| [`drive_connections`](#tabel-driveconnections) | 17 | 1 | 88 kB | `id` | - |
| [`escalation_requests`](#tabel-escalationrequests) | 15 | 0 | 16 kB | `id` | - |
| [`evidence_facts`](#tabel-evidencefacts) | 12 | 0 | 16 kB | `id` | - |
| [`kso_agreements`](#tabel-ksoagreements) | 16 | 1 | 64 kB | `id` | - |
| [`kso_legal_milestones`](#tabel-ksolegalmilestones) | 13 | 1 | 48 kB | `id` | - |
| [`legal_holds`](#tabel-legalholds) | 8 | 0 | 24 kB | `id` | - |
| [`partner_scheme_configs`](#tabel-partnerschemeconfigs) | 5 | 1 | 32 kB | `project_id` | - |
| [`partner_withdrawals`](#tabel-partnerwithdrawals) | 13 | 0 | 16 kB | `id` | - |
| [`platform_feature_flags`](#tabel-platformfeatureflags) | 5 | 2 | 32 kB | `feature_key` | - |
| [`round_robin_cursors`](#tabel-roundrobincursors) | 5 | 1 | 32 kB | `tenant_id`, `project_id` | - |
| [`server_approvals`](#tabel-serverapprovals) | 16 | 0 | 24 kB | `id` | - |
| [`spkb_number_counters`](#tabel-spkbnumbercounters) | 3 | 1 | 32 kB | `tenant_id` | - |
| [`spkb_settings`](#tabel-spkbsettings) | 4 | 0 | 16 kB | `tenant_id` | - |
| [`truth_conflicts`](#tabel-truthconflicts) | 14 | 0 | 16 kB | `id` | - |

---

## 5. Schema Detail Masing-Masing Tabel

Berikut schema lengkap (kolom, tipe data, nullable, default, Primary Key, Foreign Key, Unique/Check Constraint, Index, dan Trigger) dari seluruh **113 tabel** di database `sales_os`.

<a id="tabel-activityauditlogs"></a>
### `sales_os.activity_audit_logs`
- **Baris:** `524` · **Ukuran:** `448 kB` · **Kolom:** `11`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `actor_email` | `text` | NO | - | - |
| 3 | `actor_name` | `text` | NO | - | - |
| 4 | `actor_role` | `text` | NO | - | - |
| 5 | `action` | `text` | NO | - | - |
| 6 | `target_entity` | `text` | NO | - | - |
| 7 | `target_id` | `text` | NO | - | - |
| 8 | `summary` | `text` | NO | - | - |
| 9 | `details` | `jsonb` | NO | `'{}'::jsonb` | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 11 | `tenant_id` | `text` | NO | `'andara_rejo_makmur'::text` | - |

---

<a id="tabel-adcampaigns"></a>
### `sales_os.ad_campaigns`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `11`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `platform` | `text` | NO | - | - |
| 5 | `campaign_name` | `text` | NO | - | - |
| 6 | `spend_idr` | `bigint` | NO | `0` | - |
| 7 | `leads_count` | `integer` | NO | `0` | - |
| 8 | `qualified_count` | `integer` | NO | `0` | - |
| 9 | `status` | `text` | NO | `'AKTIF'::text` | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 11 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-aftersaleseligibility"></a>
### `sales_os.after_sales_eligibility`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `15`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `lead_id` | `uuid` | NO | - | - |
| 5 | `unit_id` | `uuid` | NO | - | - |
| 6 | `payment_method` | `text` | NO | `'LAINNYA'::text` | - |
| 7 | `akad_verified` | `boolean` | NO | `false` | - |
| 8 | `payment_to_developer_verified` | `boolean` | NO | `false` | - |
| 9 | `handover_verified` | `boolean` | NO | `false` | - |
| 10 | `eligible` | `boolean` | NO | `false` | - |
| 11 | `notes` | `text` | NO | `''::text` | - |
| 12 | `verified_by` | `text` | YES | - | - |
| 13 | `verified_at` | `timestamp with time zone` | YES | - | - |
| 14 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 15 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `after_sales_eligibility_tenant_id_lead_id_unit_id_key`: `UNIQUE (tenant_id, lead_id, unit_id)`

**Indexes:**
- `after_sales_eligibility_tenant_id_lead_id_unit_id_key` (UNIQUE): `CREATE UNIQUE INDEX after_sales_eligibility_tenant_id_lead_id_unit_id_key ON sales_os.after_sales_eligibility USING btree (tenant_id, lead_id, unit_id)`

---

<a id="tabel-aicentralknowledge"></a>
### `sales_os.ai_central_knowledge`
- **Baris:** `1` · **Ukuran:** `32 kB` · **Kolom:** `8`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `tenant_id` | `text` | NO | - | PK |
| 2 | `project_id` | `text` | NO | - | PK |
| 3 | `title` | `text` | NO | `'Master Knowledge AI Terpusat'::text` | - |
| 4 | `master_markdown` | `text` | NO | `''::text` | - |
| 5 | `source_doc_ids` | `jsonb` | NO | `'[]'::jsonb` | - |
| 6 | `version` | `integer` | NO | `1` | - |
| 7 | `updated_by` | `text` | YES | - | - |
| 8 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-aiobservabilityevents"></a>
### `sales_os.ai_observability_events`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `agent_id` | `text` | NO | - | - |
| 4 | `prompt_version` | `text` | NO | `'v1.0'::text` | - |
| 5 | `model_name` | `text` | NO | `'deterministic-local'::text` | - |
| 6 | `estimated_aic` | `integer` | NO | `0` | - |
| 7 | `actual_aic` | `integer` | NO | `0` | - |
| 8 | `outcome_status` | `text` | NO | - | - |
| 9 | `latency_ms` | `integer` | NO | `0` | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `ai_observability_events_outcome_status_check`: `CHECK ((outcome_status = ANY (ARRAY['VALID'::text, 'ESCALATED'::text, 'CANCELLED'::text, 'BLOCKED'::text])))`

---

<a id="tabel-aicledgerentries"></a>
### `sales_os.aic_ledger_entries`
- **Baris:** `4` · **Ukuran:** `64 kB` · **Kolom:** `13`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `billable_event_id` | `text` | NO | - | - |
| 4 | `entry_type` | `text` | NO | - | - |
| 5 | `feature_id` | `text` | NO | - | - |
| 6 | `amount_aic` | `integer` | NO | - | - |
| 7 | `lot_id` | `uuid` | YES | - | FK -> aic_topup_lots.id |
| 8 | `balance_after` | `integer` | NO | - | - |
| 9 | `reserved_after` | `integer` | NO | - | - |
| 10 | `actor_email` | `text` | YES | - | - |
| 11 | `reason` | `text` | YES | - | - |
| 12 | `metadata_json` | `jsonb` | NO | `'{}'::jsonb` | - |
| 13 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `aic_ledger_entries_lot_id_fkey`: (`lot_id`) → `aic_topup_lots`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `NO ACTION`

**Unique Constraints:**
- `aic_ledger_entries_tenant_id_billable_event_id_entry_type_key`: `UNIQUE (tenant_id, billable_event_id, entry_type)`

**Check Constraints:**
- `aic_ledger_entries_amount_aic_check`: `CHECK ((amount_aic >= 0))`
- `aic_ledger_entries_balance_after_check`: `CHECK ((balance_after >= 0))`
- `aic_ledger_entries_entry_type_check`: `CHECK ((entry_type = ANY (ARRAY['RESERVE'::text, 'SETTLE'::text, 'REFUND'::text, 'TOPUP'::text, 'GRANT'::text])))`
- `aic_ledger_entries_reserved_after_check`: `CHECK ((reserved_after >= 0))`

**Indexes:**
- `aic_ledger_entries_tenant_id_billable_event_id_entry_type_key` (UNIQUE): `CREATE UNIQUE INDEX aic_ledger_entries_tenant_id_billable_event_id_entry_type_key ON sales_os.aic_ledger_entries USING btree (tenant_id, billable_event_id, entry_type)`
- `idx_aic_ledger_tenant_created`: `CREATE INDEX idx_aic_ledger_tenant_created ON sales_os.aic_ledger_entries USING btree (tenant_id, created_at DESC)`

---

<a id="tabel-aictopuplots"></a>
### `sales_os.aic_topup_lots`
- **Baris:** `2` · **Ukuran:** `48 kB` · **Kolom:** `8`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `lot_code` | `text` | NO | - | - |
| 4 | `initial_aic` | `integer` | NO | - | - |
| 5 | `remaining_aic` | `integer` | NO | - | - |
| 6 | `expires_at` | `timestamp with time zone` | NO | - | - |
| 7 | `created_by` | `text` | YES | - | - |
| 8 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `aic_topup_lots_initial_aic_check`: `CHECK ((initial_aic > 0))`
- `aic_topup_lots_remaining_aic_check`: `CHECK ((remaining_aic >= 0))`

**Indexes:**
- `idx_aic_topup_lots_fefo`: `CREATE INDEX idx_aic_topup_lots_fefo ON sales_os.aic_topup_lots USING btree (tenant_id, expires_at, created_at) WHERE (remaining_aic > 0)`

---

<a id="tabel-aictransactions"></a>
### `sales_os.aic_transactions`
- **Baris:** `100` · **Ukuran:** `64 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `feature_id` | `text` | NO | - | - |
| 4 | `feature_name` | `text` | NO | - | - |
| 5 | `amount_aic` | `integer` | NO | - | - |
| 6 | `tokens_used` | `integer` | NO | `0` | - |
| 7 | `balance_after` | `integer` | NO | - | - |
| 8 | `action_type` | `text` | NO | - | - |
| 9 | `reference_id` | `text` | YES | - | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-appstatekv"></a>
### `sales_os.app_state_kv`
- **Baris:** `1,340` · **Ukuran:** `3240 kB` · **Kolom:** `6`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `tenant_id` | `text` | NO | - | PK |
| 2 | `project_id` | `text` | NO | `'__global__'::text` | PK |
| 3 | `state_key` | `text` | NO | - | PK |
| 4 | `payload` | `jsonb` | NO | `'{}'::jsonb` | - |
| 5 | `updated_by` | `text` | YES | - | - |
| 6 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Indexes:**
- `idx_app_state_kv_tenant_project`: `CREATE INDEX idx_app_state_kv_tenant_project ON sales_os.app_state_kv USING btree (tenant_id, project_id)`
- `idx_app_state_kv_updated_at`: `CREATE INDEX idx_app_state_kv_updated_at ON sales_os.app_state_kv USING btree (updated_at DESC)`

---

<a id="tabel-appusers"></a>
### `sales_os.app_users`
- **Baris:** `44` · **Ukuran:** `152 kB` · **Kolom:** `25`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `email` | `text` | NO | - | - |
| 3 | `name` | `text` | NO | - | - |
| 4 | `role` | `text` | NO | - | - |
| 5 | `tenant_id` | `text` | NO | `'andara_rejo_makmur'::text` | - |
| 6 | `project_id` | `text` | NO | `'the-park-sukoharjo'::text` | - |
| 7 | `phone` | `text` | YES | - | - |
| 8 | `password_hash` | `text` | NO | - | - |
| 9 | `is_active` | `boolean` | NO | `true` | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 11 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 12 | `totp_secret` | `text` | YES | - | - |
| 13 | `totp_enabled` | `boolean` | NO | `false` | - |
| 14 | `totp_verified_at` | `timestamp with time zone` | YES | - | - |
| 15 | `totp_last_used_step` | `bigint` | YES | - | - |
| 16 | `recovery_codes_hash` | `jsonb` | NO | `'[]'::jsonb` | - |
| 17 | `supervisor_email` | `text` | YES | `''::text` | - |
| 18 | `team_code` | `text` | YES | `''::text` | - |
| 19 | `avatar_url` | `text` | YES | `''::text` | - |
| 20 | `deleted_at` | `timestamp with time zone` | YES | - | - |
| 21 | `deleted_by` | `text` | YES | `''::text` | - |
| 22 | `supervisor_se_email` | `text` | YES | - | - |
| 23 | `staff_code` | `text` | NO | `''::text` | - |
| 24 | `team_leader_email` | `text` | NO | `''::text` | - |
| 25 | `sales_manager_email` | `text` | NO | `''::text` | - |

**Unique Constraints:**
- `app_users_email_key`: `UNIQUE (email)`

**Indexes:**
- `app_users_email_key` (UNIQUE): `CREATE UNIQUE INDEX app_users_email_key ON sales_os.app_users USING btree (email)`
- `idx_app_users_team_code_uidx` (UNIQUE): `CREATE UNIQUE INDEX idx_app_users_team_code_uidx ON sales_os.app_users USING btree (upper(team_code)) WHERE (COALESCE(team_code, ''::text) <> ''::text)`
- `idx_app_users_tenant_sm`: `CREATE INDEX idx_app_users_tenant_sm ON sales_os.app_users USING btree (tenant_id, lower(COALESCE(sales_manager_email, ''::text)))`
- `idx_app_users_tenant_supervisor`: `CREATE INDEX idx_app_users_tenant_supervisor ON sales_os.app_users USING btree (tenant_id, lower(COALESCE(supervisor_email, ''::text)))`
- `idx_app_users_tenant_tl`: `CREATE INDEX idx_app_users_tenant_tl ON sales_os.app_users USING btree (tenant_id, lower(COALESCE(team_leader_email, ''::text)))`

---

<a id="tabel-appointments"></a>
### `sales_os.appointments`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `14`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `se_email` | `text` | NO | - | - |
| 5 | `lead_id` | `uuid` | YES | - | - |
| 6 | `customer_name` | `text` | NO | - | - |
| 7 | `customer_phone` | `text` | NO | `''::text` | - |
| 8 | `scheduled_start` | `timestamp with time zone` | NO | - | - |
| 9 | `scheduled_end` | `timestamp with time zone` | NO | - | - |
| 10 | `status` | `text` | NO | `'SCHEDULED'::text` | - |
| 11 | `notes` | `text` | NO | `''::text` | - |
| 12 | `created_by` | `text` | NO | - | - |
| 13 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 14 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `appointments_check`: `CHECK ((scheduled_end > scheduled_start))`
- `appointments_status_check`: `CHECK ((status = ANY (ARRAY['SCHEDULED'::text, 'CONFIRMED'::text, 'COMPLETED'::text, 'CANCELLED'::text, 'NO_SHOW'::text])))`

**Indexes:**
- `idx_appointments_se_window`: `CREATE INDEX idx_appointments_se_window ON sales_os.appointments USING btree (tenant_id, se_email, scheduled_start, scheduled_end) WHERE (status = ANY (ARRAY['SCHEDULED'::text, 'CONFIRMED'::text]))`

---

<a id="tabel-assetstalenessevents"></a>
### `sales_os.asset_staleness_events`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `11`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `trigger_source` | `text` | NO | - | - |
| 5 | `affected_asset_type` | `text` | NO | - | - |
| 6 | `affected_asset_id` | `text` | NO | - | - |
| 7 | `is_stale` | `boolean` | NO | `true` | - |
| 8 | `reason` | `text` | YES | - | - |
| 9 | `created_by` | `text` | NO | - | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 11 | `resolved_at` | `timestamp with time zone` | YES | - | - |

**Unique Constraints:**
- `asset_staleness_events_tenant_id_project_id_affected_asset__key`: `UNIQUE (tenant_id, project_id, affected_asset_type, affected_asset_id)`

**Indexes:**
- `asset_staleness_events_tenant_id_project_id_affected_asset__key` (UNIQUE): `CREATE UNIQUE INDEX asset_staleness_events_tenant_id_project_id_affected_asset__key ON sales_os.asset_staleness_events USING btree (tenant_id, project_id, affected_asset_type, affected_asset_id)`

---

<a id="tabel-authsessions"></a>
### `sales_os.auth_sessions`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `8`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `user_email` | `text` | NO | - | - |
| 3 | `user_role` | `text` | NO | - | - |
| 4 | `user_name` | `text` | NO | - | - |
| 5 | `tenant_id` | `text` | NO | `'pt-andara-rejo-makmur'::text` | - |
| 6 | `token_hash` | `text` | NO | - | - |
| 7 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 8 | `expires_at` | `timestamp with time zone` | NO | - | - |

**Unique Constraints:**
- `auth_sessions_token_hash_key`: `UNIQUE (token_hash)`

**Indexes:**
- `auth_sessions_token_hash_key` (UNIQUE): `CREATE UNIQUE INDEX auth_sessions_token_hash_key ON sales_os.auth_sessions USING btree (token_hash)`

---

<a id="tabel-bankaccessauditlogs"></a>
### `sales_os.bank_access_audit_logs`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `11`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `bank_id` | `uuid` | YES | - | - |
| 3 | `tenant_id` | `text` | YES | - | - |
| 4 | `kpr_application_id` | `uuid` | YES | - | - |
| 5 | `vault_document_id` | `uuid` | YES | - | - |
| 6 | `actor_email` | `text` | NO | - | - |
| 7 | `actor_role` | `text` | NO | - | - |
| 8 | `action` | `text` | NO | - | - |
| 9 | `details` | `jsonb` | NO | `'{}'::jsonb` | - |
| 10 | `ip_address` | `text` | YES | - | - |
| 11 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-bankapplications"></a>
### `sales_os.bank_applications`
- **Baris:** `37` · **Ukuran:** `120 kB` · **Kolom:** `19`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `lead_id` | `uuid` | YES | - | FK -> pipeline_leads.id |
| 5 | `owner_se_email` | `text` | NO | - | - |
| 6 | `applicant_name` | `text` | NO | - | - |
| 7 | `applicant_phone` | `text` | NO | `''::text` | - |
| 8 | `unit_code` | `text` | NO | - | - |
| 9 | `cluster` | `text` | NO | `''::text` | - |
| 10 | `target_bank` | `text` | NO | `'Bank BSI'::text` | - |
| 11 | `plafond_amount` | `bigint` | NO | `0` | - |
| 12 | `submission_date` | `date` | NO | `CURRENT_DATE` | - |
| 13 | `status` | `text` | NO | `'SUBMITTED_TO_BANK'::text` | - |
| 14 | `status_notes` | `text` | NO | `''::text` | - |
| 15 | `assigned_analyst` | `text` | YES | - | - |
| 16 | `sp3k_expiry_date` | `date` | YES | - | - |
| 17 | `source_mode` | `text` | NO | `'LEAD_SELECTED'::text` | - |
| 18 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 19 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `bank_applications_lead_id_fkey`: (`lead_id`) → `pipeline_leads`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `SET NULL`

**Indexes:**
- `idx_bank_apps_lead`: `CREATE INDEX idx_bank_apps_lead ON sales_os.bank_applications USING btree (lead_id)`
- `idx_bank_apps_tenant_project`: `CREATE INDEX idx_bank_apps_tenant_project ON sales_os.bank_applications USING btree (tenant_id, project_id, created_at DESC)`

---

<a id="tabel-bankrequirements"></a>
### `sales_os.bank_requirements`
- **Baris:** `0` · **Ukuran:** `48 kB` · **Kolom:** `5`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `bank_id` | `uuid` | NO | - | FK -> banks.id |
| 3 | `doc_type` | `text` | NO | - | - |
| 4 | `is_required` | `boolean` | NO | `true` | - |
| 5 | `notes` | `text` | NO | `''::text` | - |

**Foreign Keys:**
- `bank_requirements_bank_id_fkey`: (`bank_id`) → `banks`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `bank_requirements_bank_id_doc_type_key`: `UNIQUE (bank_id, doc_type)`

**Indexes:**
- `bank_requirements_bank_id_doc_type_key` (UNIQUE): `CREATE UNIQUE INDEX bank_requirements_bank_id_doc_type_key ON sales_os.bank_requirements USING btree (bank_id, doc_type)`

---

<a id="tabel-banktenantblocks"></a>
### `sales_os.bank_tenant_blocks`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `6`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `bank_id` | `uuid` | NO | - | FK -> banks.id |
| 3 | `tenant_id` | `text` | NO | - | - |
| 4 | `reason` | `text` | NO | `''::text` | - |
| 5 | `blocked_by` | `text` | NO | - | - |
| 6 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `bank_tenant_blocks_bank_id_fkey`: (`bank_id`) → `banks`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `bank_tenant_blocks_bank_id_tenant_id_key`: `UNIQUE (bank_id, tenant_id)`

**Indexes:**
- `bank_tenant_blocks_bank_id_tenant_id_key` (UNIQUE): `CREATE UNIQUE INDEX bank_tenant_blocks_bank_id_tenant_id_key ON sales_os.bank_tenant_blocks USING btree (bank_id, tenant_id)`

---

<a id="tabel-bankusers"></a>
### `sales_os.bank_users`
- **Baris:** `0` · **Ukuran:** `64 kB` · **Kolom:** `7`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `bank_id` | `uuid` | NO | - | FK -> banks.id |
| 3 | `user_email` | `text` | NO | - | - |
| 4 | `role` | `text` | NO | - | - |
| 5 | `is_active` | `boolean` | NO | `true` | - |
| 6 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 7 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `bank_users_bank_id_fkey`: (`bank_id`) → `banks`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `bank_users_user_email_key`: `UNIQUE (user_email)`

**Check Constraints:**
- `bank_users_role_check`: `CHECK ((role = ANY (ARRAY['BANK_STAFF'::text, 'BANK_ADMIN'::text])))`

**Indexes:**
- `bank_users_user_email_key` (UNIQUE): `CREATE UNIQUE INDEX bank_users_user_email_key ON sales_os.bank_users USING btree (user_email)`
- `idx_bank_users_bank`: `CREATE INDEX idx_bank_users_bank ON sales_os.bank_users USING btree (bank_id, is_active)`

---

<a id="tabel-banks"></a>
### `sales_os.banks`
- **Baris:** `0` · **Ukuran:** `48 kB` · **Kolom:** `17`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `bank_code` | `text` | NO | - | - |
| 3 | `name` | `text` | NO | - | - |
| 4 | `bank_type` | `text` | NO | `'BANK_UMUM'::text` | - |
| 5 | `service_areas` | `jsonb` | NO | `'["Nasional"]'::jsonb` | - |
| 6 | `kpr_products` | `jsonb` | NO | `'["KPR Komersial", "KPR Subsidi FLPP"]'::jsonb` | - |
| 7 | `required_doc_types` | `jsonb` | NO | `'["KTP", "KK", "NPWP", "SLIP_GAJI", "REKENING_KORAN", "SPKB"]'::jsonb` | - |
| 8 | `avg_response_hours` | `integer` | YES | `24` | - |
| 9 | `verification_status` | `text` | NO | `'PENDING'::text` | - |
| 10 | `is_accepting_submissions` | `boolean` | NO | `true` | - |
| 11 | `official_contact` | `text` | NO | `''::text` | - |
| 12 | `license_number` | `text` | NO | `''::text` | - |
| 13 | `verified_by` | `text` | YES | - | - |
| 14 | `verified_at` | `timestamp with time zone` | YES | - | - |
| 15 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 16 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 17 | `bank_stages` | `jsonb` | NO | `'["Verifikasi Dokumen", "Analisis Kredit", "Survei", "Keputusan / SP3K", "Akad", "Pencairan"]'::jsonb` | - |

**Unique Constraints:**
- `banks_bank_code_key`: `UNIQUE (bank_code)`

**Check Constraints:**
- `banks_bank_type_check`: `CHECK ((bank_type = ANY (ARRAY['BANK_UMUM'::text, 'BANK_SYARIAH'::text, 'BPR'::text])))`
- `banks_verification_status_check`: `CHECK ((verification_status = ANY (ARRAY['PENDING'::text, 'VERIFIED'::text, 'SUSPENDED'::text])))`

**Indexes:**
- `banks_bank_code_key` (UNIQUE): `CREATE UNIQUE INDEX banks_bank_code_key ON sales_os.banks USING btree (bank_code)`

---

<a id="tabel-bookings"></a>
### `sales_os.bookings`
- **Baris:** `1` · **Ukuran:** `112 kB` · **Kolom:** `25`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `lead_id` | `text` | NO | - | - |
| 5 | `document_id` | `text` | NO | - | - |
| 6 | `document_number` | `text` | NO | - | - |
| 7 | `template_code` | `text` | NO | `'BOOKING_DOC'::text` | - |
| 8 | `unit_id` | `text` | YES | - | - |
| 9 | `unit_code` | `text` | NO | `''::text` | - |
| 10 | `payment_method` | `text` | NO | `'KPR'::text` | - |
| 11 | `tenor_months` | `integer` | YES | - | - |
| 12 | `price_snapshot_idr` | `bigint` | NO | `0` | - |
| 13 | `buyer_name` | `text` | NO | `''::text` | - |
| 14 | `buyer_phone_e164` | `text` | NO | `''::text` | - |
| 15 | `units_snapshot` | `jsonb` | NO | `'[]'::jsonb` | - |
| 16 | `status` | `text` | NO | `'ACTIVE'::text` | - |
| 17 | `issued_at` | `timestamp with time zone` | NO | `now()` | - |
| 18 | `issued_by` | `text` | YES | - | - |
| 19 | `cancelled_at` | `timestamp with time zone` | YES | - | - |
| 20 | `cancel_reason` | `text` | YES | - | - |
| 21 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 22 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 23 | `buyer_nik_encrypted` | `text` | YES | - | - |
| 24 | `buyer_address_encrypted` | `text` | YES | - | - |
| 25 | `buyer_phone_hash` | `text` | YES | - | - |

**Unique Constraints:**
- `bookings_tenant_id_document_id_key`: `UNIQUE (tenant_id, document_id)`

**Check Constraints:**
- `bookings_status_check`: `CHECK ((status = ANY (ARRAY['ACTIVE'::text, 'COMPLETED'::text, 'CANCELLED'::text])))`

**Indexes:**
- `bookings_tenant_id_document_id_key` (UNIQUE): `CREATE UNIQUE INDEX bookings_tenant_id_document_id_key ON sales_os.bookings USING btree (tenant_id, document_id)`
- `idx_bookings_lead`: `CREATE INDEX idx_bookings_lead ON sales_os.bookings USING btree (tenant_id, lead_id)`
- `idx_bookings_phone`: `CREATE INDEX idx_bookings_phone ON sales_os.bookings USING btree (buyer_phone_e164) WHERE (buyer_phone_e164 <> ''::text)`
- `idx_bookings_phone_hash`: `CREATE INDEX idx_bookings_phone_hash ON sales_os.bookings USING btree (buyer_phone_hash) WHERE (buyer_phone_hash IS NOT NULL)`
- `idx_bookings_tenant_project`: `CREATE INDEX idx_bookings_tenant_project ON sales_os.bookings USING btree (tenant_id, project_id, issued_at DESC)`

---

<a id="tabel-businessauditlog"></a>
### `sales_os.business_audit_log`
- **Baris:** `7` · **Ukuran:** `48 kB` · **Kolom:** `11`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `actor_email` | `text` | NO | - | - |
| 4 | `actor_role` | `text` | NO | - | - |
| 5 | `action` | `text` | NO | - | - |
| 6 | `resource_type` | `text` | NO | - | - |
| 7 | `resource_id` | `text` | NO | - | - |
| 8 | `reason` | `text` | YES | - | - |
| 9 | `before_json` | `jsonb` | YES | - | - |
| 10 | `after_json` | `jsonb` | YES | - | - |
| 11 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Indexes:**
- `idx_business_audit_tenant_created`: `CREATE INDEX idx_business_audit_tenant_created ON sales_os.business_audit_log USING btree (tenant_id, created_at DESC)`

---

<a id="tabel-claimledger"></a>
### `sales_os.claim_ledger`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `9`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `claim_text` | `text` | NO | - | - |
| 5 | `proof_grade` | `text` | NO | - | - |
| 6 | `source_citation` | `text` | NO | - | - |
| 7 | `is_public_safe` | `boolean` | NO | `true` | - |
| 8 | `verified_by` | `text` | NO | - | - |
| 9 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `claim_ledger_proof_grade_check`: `CHECK ((proof_grade = ANY (ARRAY['A'::text, 'B'::text, 'C'::text, 'D'::text])))`

---

<a id="tabel-clipperviewlogs"></a>
### `sales_os.clipper_view_logs`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `user_email` | `text` | NO | - | - |
| 5 | `user_name` | `text` | NO | - | - |
| 6 | `video_url` | `text` | NO | - | - |
| 7 | `views_count` | `integer` | NO | `0` | - |
| 8 | `reward_idr` | `bigint` | NO | `0` | - |
| 9 | `verification_status` | `text` | NO | `'TERVERIFIKASI'::text` | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-cobrokedeals"></a>
### `sales_os.cobroke_deals`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `12`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `unit_code` | `text` | NO | - | - |
| 5 | `broker_name` | `text` | NO | - | - |
| 6 | `broker_phone` | `text` | NO | `''::text` | - |
| 7 | `deal_value_idr` | `bigint` | NO | - | - |
| 8 | `commission_percent` | `numeric(5,2)` | NO | `2.00` | - |
| 9 | `cobroke_split_percent` | `numeric(5,2)` | NO | `50.00` | - |
| 10 | `status` | `text` | NO | `'REGISTERED'::text` | - |
| 11 | `created_by` | `text` | NO | - | - |
| 12 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `cobroke_deals_status_check`: `CHECK ((status = ANY (ARRAY['REGISTERED'::text, 'NEGOTIATION'::text, 'BOOKING'::text, 'PAID'::text, 'CANCELLED'::text])))`

---

<a id="tabel-commissionrules"></a>
### `sales_os.commission_rules`
- **Baris:** `2` · **Ukuran:** `48 kB` · **Kolom:** `12`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | `'_default'::text` | - |
| 4 | `company_share_percent` | `numeric(6,2)` | NO | `60.00` | - |
| 5 | `sm_share_percent` | `numeric(6,2)` | NO | `10.00` | - |
| 6 | `tl_share_percent` | `numeric(6,2)` | NO | `10.00` | - |
| 7 | `se_share_percent` | `numeric(6,2)` | NO | `15.00` | - |
| 8 | `affiliator_share_percent` | `numeric(6,2)` | NO | `5.00` | - |
| 9 | `payment_rules_json` | `jsonb` | NO | `'[{"id": "cash_keras", "label": "Cash Keras", "sePercent": 2.5, "smPercent": 0, "tlPercent": 0, "affiliatorPercent": 0}, {"id": "cicilan_12", "label": "Cicilan 12 Tahap", "sePercent": 2, "smPercent": 0, "tlPercent": 0, "affiliatorPercent": 0}, {"id": "cicilan_24", "label": "Cicilan 24 Tahap", "sePercent": 2, "smPercent": 0, "tlPercent": 0, "affiliatorPercent": 0}, {"id": "kpr", "label": "KPR", "sePercent": 2, "smPercent": 0, "tlPercent": 0, "affiliatorPercent": 0}]'::jsonb` | - |
| 10 | `updated_by` | `text` | YES | `''::text` | - |
| 11 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 12 | `company_commission_cap_percent` | `numeric(5,2)` | NO | `3.50` | - |

**Unique Constraints:**
- `commission_rules_tenant_id_project_id_key`: `UNIQUE (tenant_id, project_id)`

**Indexes:**
- `commission_rules_tenant_id_project_id_key` (UNIQUE): `CREATE UNIQUE INDEX commission_rules_tenant_id_project_id_key ON sales_os.commission_rules USING btree (tenant_id, project_id)`

---

<a id="tabel-companybankaccounts"></a>
### `sales_os.company_bank_accounts`
- **Baris:** `1` · **Ukuran:** `32 kB` · **Kolom:** `13`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `bank_name` | `text` | NO | - | - |
| 3 | `account_number` | `text` | NO | - | - |
| 4 | `account_holder` | `text` | NO | - | - |
| 5 | `branch` | `text` | NO | `''::text` | - |
| 6 | `is_active` | `boolean` | NO | `true` | - |
| 7 | `is_primary` | `boolean` | NO | `false` | - |
| 8 | `project_id` | `text` | NO | `'all'::text` | - |
| 9 | `notes` | `text` | NO | `''::text` | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 11 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 12 | `tenant_id` | `text` | NO | `'andara_rejo_makmur'::text` | - |
| 13 | `created_by` | `text` | YES | - | - |

---

<a id="tabel-complainttickets"></a>
### `sales_os.complaint_tickets`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `26`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `ticket_no` | `text` | NO | - | - |
| 5 | `unit_block` | `text` | NO | - | - |
| 6 | `resident_name` | `text` | NO | - | - |
| 7 | `resident_phone` | `text` | NO | `''::text` | - |
| 8 | `category` | `text` | NO | - | - |
| 9 | `description` | `text` | NO | - | - |
| 10 | `reported_at` | `timestamp with time zone` | NO | `now()` | - |
| 11 | `dlp_expiry_date` | `text` | NO | `''::text` | - |
| 12 | `sla_target_hours` | `integer` | NO | `24` | - |
| 13 | `status` | `text` | NO | `'TIKET_BARU'::text` | - |
| 14 | `technician_assigned` | `text` | YES | - | - |
| 15 | `created_by` | `text` | YES | - | - |
| 16 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 17 | `lead_id` | `uuid` | YES | - | - |
| 18 | `unit_id` | `uuid` | YES | - | - |
| 19 | `eligibility_id` | `uuid` | YES | - | - |
| 20 | `claim_type` | `text` | NO | `'GARANSI'::text` | - |
| 21 | `vault_doc_types` | `jsonb` | NO | `'[]'::jsonb` | - |
| 22 | `warranty_status` | `text` | NO | `'BELUM_DIKETAHUI'::text` | - |
| 23 | `warranty_expires_at` | `date` | YES | - | - |
| 24 | `closed_at` | `timestamp with time zone` | YES | - | - |
| 25 | `closed_by` | `text` | YES | - | - |
| 26 | `resolution_note` | `text` | YES | - | - |

**Indexes:**
- `idx_complaint_tickets_unit`: `CREATE INDEX idx_complaint_tickets_unit ON sales_os.complaint_tickets USING btree (tenant_id, unit_id)`

---

<a id="tabel-consentsuppressionlist"></a>
### `sales_os.consent_suppression_list`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `9`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `tenant_id` | `text` | NO | - | PK |
| 2 | `normalized_phone` | `text` | NO | - | PK |
| 3 | `channel` | `text` | NO | `'whatsapp'::text` | PK |
| 4 | `status` | `text` | NO | - | - |
| 5 | `purpose` | `text` | NO | `'marketing_followup'::text` | - |
| 6 | `notice_version` | `text` | NO | `'v1.5'::text` | - |
| 7 | `source_message` | `text` | YES | - | - |
| 8 | `updated_by` | `text` | YES | - | - |
| 9 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `consent_suppression_list_status_check`: `CHECK ((status = ANY (ARRAY['OPTED_IN'::text, 'OPTED_OUT'::text])))`

**Indexes:**
- `idx_consent_suppression_status`: `CREATE INDEX idx_consent_suppression_status ON sales_os.consent_suppression_list USING btree (tenant_id, status)`

---

<a id="tabel-contentbankfiles"></a>
### `sales_os.content_bank_files`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `12`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | `'_default'::text` | - |
| 4 | `category` | `text` | NO | `'Umum'::text` | - |
| 5 | `file_name` | `text` | NO | - | - |
| 6 | `mime_type` | `text` | NO | `'application/octet-stream'::text` | - |
| 7 | `file_size_bytes` | `bigint` | NO | `0` | - |
| 8 | `storage_path` | `text` | NO | `''::text` | - |
| 9 | `public_url` | `text` | NO | `''::text` | - |
| 10 | `uploaded_by_email` | `text` | NO | `''::text` | - |
| 11 | `uploaded_by_name` | `text` | NO | `''::text` | - |
| 12 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Indexes:**
- `idx_content_bank_files_tenant_project`: `CREATE INDEX idx_content_bank_files_tenant_project ON sales_os.content_bank_files USING btree (tenant_id, project_id, created_at DESC)`

---

<a id="tabel-contentbankitems"></a>
### `sales_os.content_bank_items`
- **Baris:** `48` · **Ukuran:** `144 kB` · **Kolom:** `25`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `text` | NO | - | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `connection_id` | `text` | NO | - | FK -> drive_connections.id |
| 5 | `drive_file_id` | `text` | NO | - | - |
| 6 | `parent_folder_id` | `text` | NO | `''::text` | - |
| 7 | `name` | `text` | NO | - | - |
| 8 | `mime_type` | `text` | NO | `'application/octet-stream'::text` | - |
| 9 | `file_size_bytes` | `bigint` | NO | `0` | - |
| 10 | `media_type` | `text` | NO | `'OTHER'::text` | - |
| 11 | `category` | `text` | NO | `'Lainnya'::text` | - |
| 12 | `funnel_stage` | `text` | NO | `''::text` | - |
| 13 | `tags` | `jsonb` | NO | `'[]'::jsonb` | - |
| 14 | `caption_notes` | `text` | NO | `''::text` | - |
| 15 | `source` | `text` | NO | `'MANUAL_UPLOAD'::text` | - |
| 16 | `calendar_slot_id` | `text` | NO | `''::text` | - |
| 17 | `drive_web_view_link` | `text` | NO | `''::text` | - |
| 18 | `thumbnail_url` | `text` | NO | `''::text` | - |
| 19 | `is_trashed` | `boolean` | NO | `false` | - |
| 20 | `uploaded_by_email` | `text` | NO | `''::text` | - |
| 21 | `uploaded_by_name` | `text` | NO | `''::text` | - |
| 22 | `uploaded_by_role` | `text` | NO | `''::text` | - |
| 23 | `synced_at` | `timestamp with time zone` | NO | `now()` | - |
| 24 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 25 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `content_bank_items_connection_id_fkey`: (`connection_id`) → `drive_connections`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `content_bank_items_connection_id_drive_file_id_key`: `UNIQUE (connection_id, drive_file_id)`

**Check Constraints:**
- `content_bank_items_media_type_check`: `CHECK ((media_type = ANY (ARRAY['IMAGE'::text, 'VIDEO'::text, 'PDF'::text, 'DOCUMENT'::text, 'OTHER'::text])))`
- `content_bank_items_source_check`: `CHECK ((source = ANY (ARRAY['MANUAL_UPLOAD'::text, 'DRIVE_PICKER'::text, 'DRIVE_SYNC'::text, 'CONTENT_CALENDAR'::text])))`

**Indexes:**
- `content_bank_items_connection_id_drive_file_id_key` (UNIQUE): `CREATE UNIQUE INDEX content_bank_items_connection_id_drive_file_id_key ON sales_os.content_bank_items USING btree (connection_id, drive_file_id)`
- `idx_content_bank_items_category`: `CREATE INDEX idx_content_bank_items_category ON sales_os.content_bank_items USING btree (tenant_id, project_id, category, media_type) WHERE (is_trashed = false)`
- `idx_content_bank_items_lookup`: `CREATE INDEX idx_content_bank_items_lookup ON sales_os.content_bank_items USING btree (tenant_id, project_id, is_trashed, created_at DESC)`

---

<a id="tabel-creatorcontentmetrics"></a>
### `sales_os.creator_content_metrics`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `21`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `creator_code` | `text` | NO | - | - |
| 5 | `content_code` | `text` | NO | - | - |
| 6 | `content_type` | `text` | NO | - | - |
| 7 | `platform` | `text` | NO | `'TikTok'::text` | - |
| 8 | `content_url` | `text` | NO | - | - |
| 9 | `raw_views` | `integer` | NO | `0` | - |
| 10 | `verified_views` | `integer` | NO | `0` | - |
| 11 | `session_minutes` | `integer` | NO | `0` | - |
| 12 | `flat_fee_idr` | `bigint` | NO | `0` | - |
| 13 | `audit_status` | `text` | NO | `'UNDER_REVIEW'::text` | - |
| 14 | `audit_notes` | `text` | NO | `''::text` | - |
| 15 | `gross_amount_idr` | `bigint` | NO | `0` | - |
| 16 | `capped_amount_idr` | `bigint` | NO | `0` | - |
| 17 | `lock_at` | `timestamp with time zone` | NO | `(now() + '7 days'::interval)` | - |
| 18 | `verified_by` | `text` | YES | - | - |
| 19 | `verified_at` | `timestamp with time zone` | YES | - | - |
| 20 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 21 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `creator_content_metrics_audit_status_check`: `CHECK ((audit_status = ANY (ARRAY['SUBMITTED'::text, 'UNDER_REVIEW'::text, 'VERIFIED'::text, 'REJECTED'::text])))`
- `creator_content_metrics_content_type_check`: `CHECK ((content_type = ANY (ARRAY['KLIP'::text, 'LIVE'::text, 'KOL'::text])))`

**Indexes:**
- `idx_creator_content_metrics_project`: `CREATE INDEX idx_creator_content_metrics_project ON sales_os.creator_content_metrics USING btree (tenant_id, project_id, created_at DESC)`

---

<a id="tabel-creatorledgerentries"></a>
### `sales_os.creator_ledger_entries`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `16`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `creator_code` | `text` | NO | - | - |
| 5 | `pocket` | `text` | NO | - | - |
| 6 | `entry_type` | `text` | NO | - | - |
| 7 | `reference_id` | `text` | NO | `''::text` | - |
| 8 | `description` | `text` | NO | `''::text` | - |
| 9 | `gross_amount_idr` | `bigint` | NO | `0` | - |
| 10 | `tax_pph_idr` | `bigint` | NO | `0` | - |
| 11 | `net_amount_idr` | `bigint` | NO | `0` | - |
| 12 | `status` | `text` | NO | `'ESTIMATE'::text` | - |
| 13 | `approved_by` | `text` | YES | - | - |
| 14 | `paid_at` | `timestamp with time zone` | YES | - | - |
| 15 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 16 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `creator_ledger_entries_entry_type_check`: `CHECK ((entry_type = ANY (ARRAY['CPM'::text, 'LIVE_FEE'::text, 'KOL_FLAT'::text, 'QL_BONUS'::text, 'VISIT_BONUS'::text, 'SOURCE_FEE'::text, 'ASSIST_FEE'::text])))`
- `creator_ledger_entries_pocket_check`: `CHECK ((pocket = ANY (ARRAY['A'::text, 'B'::text])))`
- `creator_ledger_entries_status_check`: `CHECK ((status = ANY (ARRAY['ESTIMATE'::text, 'PENDING'::text, 'ACCRUED'::text, 'ON_HOLD'::text, 'APPROVED'::text, 'PAID'::text, 'REVERSED'::text])))`

**Indexes:**
- `idx_creator_ledger_project`: `CREATE INDEX idx_creator_ledger_project ON sales_os.creator_ledger_entries USING btree (tenant_id, project_id, created_at DESC)`

---

<a id="tabel-creatorprofiles"></a>
### `sales_os.creator_profiles`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `16`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `creator_code` | `text` | NO | - | - |
| 5 | `full_name` | `text` | NO | - | - |
| 6 | `role_type` | `text` | NO | - | - |
| 7 | `platform` | `text` | NO | `'TikTok'::text` | - |
| 8 | `social_handle` | `text` | NO | `''::text` | - |
| 9 | `phone_wa` | `text` | NO | `''::text` | - |
| 10 | `kyc_status` | `text` | NO | `'TERVERIFIKASI'::text` | - |
| 11 | `tier` | `text` | NO | `'AKTIF'::text` | - |
| 12 | `integrity_score` | `integer` | NO | `100` | - |
| 13 | `monthly_cap_idr` | `bigint` | NO | `3000000` | - |
| 14 | `status` | `text` | NO | `'ACTIVE'::text` | - |
| 15 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 16 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `creator_profiles_kyc_status_check`: `CHECK ((kyc_status = ANY (ARRAY['PENDING'::text, 'TERVERIFIKASI'::text, 'DITOLAK'::text])))`
- `creator_profiles_role_type_check`: `CHECK ((role_type = ANY (ARRAY['AFILIATOR_CLIPPER'::text, 'AFILIATOR_LIVE'::text, 'AFILIATOR_KOL'::text])))`
- `creator_profiles_status_check`: `CHECK ((status = ANY (ARRAY['ACTIVE'::text, 'PAUSED'::text, 'SUSPENDED'::text])))`
- `creator_profiles_tier_check`: `CHECK ((tier = ANY (ARRAY['KANDIDAT'::text, 'AKTIF'::text, 'TERSERTIFIKASI'::text, 'PREFERRED'::text, 'MENTOR'::text])))`

**Indexes:**
- `idx_creator_profiles_code_unique` (UNIQUE): `CREATE UNIQUE INDEX idx_creator_profiles_code_unique ON sales_os.creator_profiles USING btree (tenant_id, project_id, creator_code)`

---

<a id="tabel-creatorsponsorshipslots"></a>
### `sales_os.creator_sponsorship_slots`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `12`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `slot_title` | `text` | NO | - | - |
| 5 | `sponsor_name` | `text` | NO | - | - |
| 6 | `creator_code` | `text` | NO | `''::text` | - |
| 7 | `fee_idr` | `bigint` | NO | `0` | - |
| 8 | `start_date` | `date` | YES | - | - |
| 9 | `end_date` | `date` | YES | - | - |
| 10 | `status` | `text` | NO | `'OPEN'::text` | - |
| 11 | `created_by` | `text` | NO | `''::text` | - |
| 12 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `creator_sponsorship_slots_status_check`: `CHECK ((status = ANY (ARRAY['OPEN'::text, 'BOOKED'::text, 'COMPLETED'::text, 'CANCELLED'::text])))`

---

<a id="tabel-customeraccounts"></a>
### `sales_os.customer_accounts`
- **Baris:** `0` · **Ukuran:** `32 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `phone_e164` | `text` | NO | - | - |
| 3 | `phone_hash` | `text` | NO | - | - |
| 4 | `display_name` | `text` | NO | `''::text` | - |
| 5 | `phone_verified_at` | `timestamp with time zone` | YES | - | - |
| 6 | `failed_attempts` | `integer` | NO | `0` | - |
| 7 | `locked_until` | `timestamp with time zone` | YES | - | - |
| 8 | `last_login_at` | `timestamp with time zone` | YES | - | - |
| 9 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 10 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `customer_accounts_phone_e164_key`: `UNIQUE (phone_e164)`
- `customer_accounts_phone_hash_key`: `UNIQUE (phone_hash)`

**Indexes:**
- `customer_accounts_phone_e164_key` (UNIQUE): `CREATE UNIQUE INDEX customer_accounts_phone_e164_key ON sales_os.customer_accounts USING btree (phone_e164)`
- `customer_accounts_phone_hash_key` (UNIQUE): `CREATE UNIQUE INDEX customer_accounts_phone_hash_key ON sales_os.customer_accounts USING btree (phone_hash)`

---

<a id="tabel-customerlinks"></a>
### `sales_os.customer_links`
- **Baris:** `0` · **Ukuran:** `32 kB` · **Kolom:** `13`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `customer_id` | `uuid` | NO | - | FK -> customer_accounts.id |
| 3 | `tenant_id` | `text` | NO | - | - |
| 4 | `project_id` | `text` | NO | `''::text` | - |
| 5 | `lead_id` | `text` | NO | - | - |
| 6 | `booking_id` | `uuid` | YES | - | FK -> bookings.id |
| 7 | `consent_at` | `timestamp with time zone` | YES | - | - |
| 8 | `consent_version` | `text` | NO | `'v1.0-uupdp'::text` | - |
| 9 | `revoked_at` | `timestamp with time zone` | YES | - | - |
| 10 | `disputed_wrong_owner_at` | `timestamp with time zone` | YES | - | - |
| 11 | `dispute_note` | `text` | YES | - | - |
| 12 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 13 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `customer_links_booking_id_fkey`: (`booking_id`) → `bookings`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`
- `customer_links_customer_id_fkey`: (`customer_id`) → `customer_accounts`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `customer_links_customer_id_tenant_id_lead_id_key`: `UNIQUE (customer_id, tenant_id, lead_id)`

**Indexes:**
- `customer_links_customer_id_tenant_id_lead_id_key` (UNIQUE): `CREATE UNIQUE INDEX customer_links_customer_id_tenant_id_lead_id_key ON sales_os.customer_links USING btree (customer_id, tenant_id, lead_id)`
- `idx_customer_links_customer`: `CREATE INDEX idx_customer_links_customer ON sales_os.customer_links USING btree (customer_id, tenant_id)`

---

<a id="tabel-customersessions"></a>
### `sales_os.customer_sessions`
- **Baris:** `0` · **Ukuran:** `32 kB` · **Kolom:** `8`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `customer_id` | `uuid` | NO | - | FK -> customer_accounts.id |
| 3 | `token_hash` | `text` | NO | - | - |
| 4 | `expires_at` | `timestamp with time zone` | NO | - | - |
| 5 | `revoked_at` | `timestamp with time zone` | YES | - | - |
| 6 | `ip_address` | `text` | YES | - | - |
| 7 | `user_agent` | `text` | YES | - | - |
| 8 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `customer_sessions_customer_id_fkey`: (`customer_id`) → `customer_accounts`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `customer_sessions_token_hash_key`: `UNIQUE (token_hash)`

**Indexes:**
- `customer_sessions_token_hash_key` (UNIQUE): `CREATE UNIQUE INDEX customer_sessions_token_hash_key ON sales_os.customer_sessions USING btree (token_hash)`
- `idx_customer_sessions_token`: `CREATE INDEX idx_customer_sessions_token ON sales_os.customer_sessions USING btree (token_hash) WHERE (revoked_at IS NULL)`

---

<a id="tabel-dailymanualactivities"></a>
### `sales_os.daily_manual_activities`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `9`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `user_email` | `text` | NO | - | - |
| 4 | `user_name` | `text` | NO | - | - |
| 5 | `user_role` | `text` | NO | - | - |
| 6 | `activity_date` | `date` | NO | `CURRENT_DATE` | - |
| 7 | `category` | `text` | NO | `'Kantor / Administrasi'::text` | - |
| 8 | `activity_note` | `text` | NO | - | - |
| 9 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Indexes:**
- `idx_daily_manual_activities_lookup`: `CREATE INDEX idx_daily_manual_activities_lookup ON sales_os.daily_manual_activities USING btree (tenant_id, user_email, activity_date DESC)`

---

<a id="tabel-developerplanoverrides"></a>
### `sales_os.developer_plan_overrides`
- **Baris:** `2` · **Ukuran:** `48 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `developer_id` | `text` | NO | - | PK |
| 2 | `tenant_id` | `text` | NO | `'andara_rejo_makmur'::text` | - |
| 3 | `company_name` | `text` | NO | `''::text` | - |
| 4 | `original_plan` | `text` | NO | `'Platinum'::text` | - |
| 5 | `overridden_plan` | `text` | NO | - | - |
| 6 | `overridden_by` | `text` | NO | `'Tim IT Internal (SUPERADMIN_IT)'::text` | - |
| 7 | `reason` | `text` | NO | `''::text` | - |
| 8 | `valid_until` | `text` | NO | `'30 Hari'::text` | - |
| 9 | `overridden_at` | `timestamp with time zone` | NO | `now()` | - |
| 10 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `developer_plan_overrides_overridden_plan_check`: `CHECK ((overridden_plan = ANY (ARRAY['Gold'::text, 'Platinum'::text, 'Diamond'::text])))`

**Indexes:**
- `idx_developer_plan_overrides_tenant`: `CREATE INDEX idx_developer_plan_overrides_tenant ON sales_os.developer_plan_overrides USING btree (tenant_id)`

---

<a id="tabel-driveconnectionprojects"></a>
### `sales_os.drive_connection_projects`
- **Baris:** `1` · **Ukuran:** `48 kB` · **Kolom:** `7`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `connection_id` | `text` | NO | - | FK -> drive_connections.id |
| 2 | `tenant_id` | `text` | NO | - | PK |
| 3 | `project_id` | `text` | NO | - | PK |
| 4 | `project_folder_id` | `text` | NO | `''::text` | - |
| 5 | `calendar_folder_id` | `text` | NO | `''::text` | - |
| 6 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 7 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `drive_connection_projects_connection_id_fkey`: (`connection_id`) → `drive_connections`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Indexes:**
- `idx_drive_conn_projects_conn`: `CREATE INDEX idx_drive_conn_projects_conn ON sales_os.drive_connection_projects USING btree (connection_id)`

---

<a id="tabel-driveconnections"></a>
### `sales_os.drive_connections`
- **Baris:** `1` · **Ukuran:** `88 kB` · **Kolom:** `17`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `text` | NO | - | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `label` | `text` | NO | `'Google Drive Utama'::text` | - |
| 4 | `google_email` | `text` | NO | - | - |
| 5 | `google_account_id` | `text` | NO | `''::text` | - |
| 6 | `scope_mode` | `text` | NO | `'ALL_PROJECTS'::text` | - |
| 7 | `root_folder_id` | `text` | NO | `''::text` | - |
| 8 | `root_folder_name` | `text` | NO | `'Bank Konten - Developer Sales OS'::text` | - |
| 9 | `encrypted_refresh_token` | `text` | NO | - | - |
| 10 | `encrypted_access_token` | `text` | NO | `''::text` | - |
| 11 | `token_expires_at` | `timestamp with time zone` | YES | - | - |
| 12 | `status` | `text` | NO | `'ACTIVE'::text` | - |
| 13 | `last_health_check_at` | `timestamp with time zone` | YES | - | - |
| 14 | `last_error` | `text` | NO | `''::text` | - |
| 15 | `connected_by_email` | `text` | NO | `''::text` | - |
| 16 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 17 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `drive_connections_scope_mode_check`: `CHECK ((scope_mode = ANY (ARRAY['ALL_PROJECTS'::text, 'SELECTED_PROJECTS'::text])))`
- `drive_connections_status_check`: `CHECK ((status = ANY (ARRAY['ACTIVE'::text, 'RECONNECT_REQUIRED'::text, 'DISCONNECTED'::text])))`

**Indexes:**
- `idx_drive_connections_tenant_status`: `CREATE INDEX idx_drive_connections_tenant_status ON sales_os.drive_connections USING btree (tenant_id, status)`

---

<a id="tabel-durableoutbox"></a>
### `sales_os.durable_outbox`
- **Baris:** `0` · **Ukuran:** `32 kB` · **Kolom:** `12`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `idempotency_key` | `text` | NO | - | - |
| 4 | `job_type` | `text` | NO | - | - |
| 5 | `payload_json` | `jsonb` | NO | `'{}'::jsonb` | - |
| 6 | `status` | `text` | NO | `'PENDING'::text` | - |
| 7 | `attempts` | `integer` | NO | `0` | - |
| 8 | `max_attempts` | `integer` | NO | `3` | - |
| 9 | `next_retry_at` | `timestamp with time zone` | NO | `now()` | - |
| 10 | `last_error` | `text` | YES | - | - |
| 11 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 12 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `durable_outbox_tenant_id_idempotency_key_key`: `UNIQUE (tenant_id, idempotency_key)`

**Check Constraints:**
- `durable_outbox_status_check`: `CHECK ((status = ANY (ARRAY['PENDING'::text, 'PROCESSING'::text, 'COMPLETED'::text, 'DLQ'::text])))`

**Indexes:**
- `durable_outbox_tenant_id_idempotency_key_key` (UNIQUE): `CREATE UNIQUE INDEX durable_outbox_tenant_id_idempotency_key_key ON sales_os.durable_outbox USING btree (tenant_id, idempotency_key)`
- `idx_durable_outbox_due`: `CREATE INDEX idx_durable_outbox_due ON sales_os.durable_outbox USING btree (status, next_retry_at) WHERE (status = 'PENDING'::text)`

---

<a id="tabel-escalationrequests"></a>
### `sales_os.escalation_requests`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `15`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `lead_id` | `uuid` | YES | - | FK -> pipeline_leads.id |
| 5 | `jenis` | `text` | NO | - | - |
| 6 | `pembeli` | `text` | NO | - | - |
| 7 | `unit` | `text` | NO | - | - |
| 8 | `proyek` | `text` | NO | - | - |
| 9 | `nilai` | `text` | NO | - | - |
| 10 | `rekomendasi_ai` | `text` | NO | `''::text` | - |
| 11 | `status` | `text` | NO | `'Menunggu Review'::text` | - |
| 12 | `requested_by` | `text` | NO | - | - |
| 13 | `decided_by` | `text` | YES | - | - |
| 14 | `decided_at` | `timestamp with time zone` | YES | - | - |
| 15 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `escalation_requests_lead_id_fkey`: (`lead_id`) → `pipeline_leads`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `SET NULL`

---

<a id="tabel-evidencefacts"></a>
### `sales_os.evidence_facts`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `12`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `document_id` | `uuid` | NO | - | FK -> source_documents.id |
| 3 | `tenant_id` | `text` | NO | - | - |
| 4 | `project_id` | `text` | NO | - | - |
| 5 | `page_number` | `integer` | NO | `1` | - |
| 6 | `unit_code` | `text` | YES | - | - |
| 7 | `fact_key` | `text` | NO | - | - |
| 8 | `fact_value` | `text` | NO | - | - |
| 9 | `confidence` | `numeric(4,3)` | NO | `1.000` | - |
| 10 | `extraction_method` | `text` | NO | `'text'::text` | - |
| 11 | `status` | `text` | NO | `'active'::text` | - |
| 12 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `evidence_facts_document_id_fkey`: (`document_id`) → `source_documents`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

---

<a id="tabel-featurepermissions"></a>
### `sales_os.feature_permissions`
- **Baris:** `16` · **Ukuran:** `48 kB` · **Kolom:** `12`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `scope_type` | `text` | NO | - | - |
| 4 | `target_user_id` | `uuid` | YES | - | FK -> app_users.id |
| 5 | `target_role` | `text` | YES | - | - |
| 6 | `feature_key` | `text` | NO | - | - |
| 7 | `can_create` | `boolean` | NO | `true` | - |
| 8 | `can_read` | `boolean` | NO | `true` | - |
| 9 | `can_update` | `boolean` | NO | `true` | - |
| 10 | `can_delete` | `boolean` | NO | `true` | - |
| 11 | `updated_by` | `text` | YES | - | - |
| 12 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `feature_permissions_target_user_id_fkey`: (`target_user_id`) → `app_users`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Check Constraints:**
- `feature_permissions_scope_type_check`: `CHECK ((scope_type = ANY (ARRAY['USER'::text, 'ROLE'::text])))`

**Indexes:**
- `idx_feature_permissions_unique` (UNIQUE): `CREATE UNIQUE INDEX idx_feature_permissions_unique ON sales_os.feature_permissions USING btree (tenant_id, scope_type, COALESCE((target_user_id)::text, ''::text), COALESCE(target_role, ''::text), feature_key)`

---

<a id="tabel-kprapplications"></a>
### `sales_os.kpr_applications`
- **Baris:** `0` · **Ukuran:** `40 kB` · **Kolom:** `23`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `booking_id` | `uuid` | NO | - | FK -> bookings.id |
| 5 | `lead_id` | `text` | NO | - | - |
| 6 | `bank_id` | `uuid` | NO | - | FK -> banks.id |
| 7 | `applicant_name` | `text` | NO | `''::text` | - |
| 8 | `unit_code` | `text` | NO | `''::text` | - |
| 9 | `plafond_idr` | `bigint` | NO | `0` | - |
| 10 | `status` | `text` | NO | `'MENUNGGU_PERSETUJUAN_PEMBELI'::text` | - |
| 11 | `bank_stage` | `text` | NO | `'Tahap KPR'::text` | - |
| 12 | `bank_stage_updated_by` | `text` | YES | - | - |
| 13 | `bank_stage_updated_at` | `timestamp with time zone` | YES | - | - |
| 14 | `customer_consent_at` | `timestamp with time zone` | YES | - | - |
| 15 | `submitted_by` | `text` | NO | - | - |
| 16 | `submitted_at` | `timestamp with time zone` | NO | `now()` | - |
| 17 | `bank_rejection_reason` | `text` | YES | - | - |
| 18 | `is_selected_by_customer` | `boolean` | NO | `false` | - |
| 19 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 20 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 21 | `overwritten_by` | `text` | YES | - | - |
| 22 | `overwritten_at` | `timestamp with time zone` | YES | - | - |
| 23 | `overwrite_note` | `text` | YES | - | - |

**Foreign Keys:**
- `kpr_applications_bank_id_fkey`: (`bank_id`) → `banks`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `RESTRICT`
- `kpr_applications_booking_id_fkey`: (`booking_id`) → `bookings`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `kpr_applications_booking_id_bank_id_key`: `UNIQUE (booking_id, bank_id)`

**Check Constraints:**
- `kpr_applications_status_check`: `CHECK ((status = ANY (ARRAY['MENUNGGU_PERSETUJUAN_PEMBELI'::text, 'DIAJUKAN'::text, 'DALAM_REVIEW_BANK'::text, 'PERLU_REVISI'::text, 'DISETUJUI'::text, 'DITOLAK'::text, 'DITUTUP'::text])))`

**Indexes:**
- `idx_kpr_apps_bank`: `CREATE INDEX idx_kpr_apps_bank ON sales_os.kpr_applications USING btree (bank_id, status, submitted_at DESC)`
- `idx_kpr_apps_tenant`: `CREATE INDEX idx_kpr_apps_tenant ON sales_os.kpr_applications USING btree (tenant_id, project_id, submitted_at DESC)`
- `kpr_applications_booking_id_bank_id_key` (UNIQUE): `CREATE UNIQUE INDEX kpr_applications_booking_id_bank_id_key ON sales_os.kpr_applications USING btree (booking_id, bank_id)`

---

<a id="tabel-kprdocumentreviews"></a>
### `sales_os.kpr_document_reviews`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `8`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `share_id` | `uuid` | NO | - | FK -> kpr_document_shares.id |
| 3 | `kpr_application_id` | `uuid` | NO | - | FK -> kpr_applications.id |
| 4 | `bank_id` | `uuid` | NO | - | FK -> banks.id |
| 5 | `bank_user_email` | `text` | NO | - | - |
| 6 | `decision` | `text` | NO | - | - |
| 7 | `notes` | `text` | NO | `''::text` | - |
| 8 | `reviewed_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `kpr_document_reviews_bank_id_fkey`: (`bank_id`) → `banks`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`
- `kpr_document_reviews_kpr_application_id_fkey`: (`kpr_application_id`) → `kpr_applications`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`
- `kpr_document_reviews_share_id_fkey`: (`share_id`) → `kpr_document_shares`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Check Constraints:**
- `kpr_document_reviews_decision_check`: `CHECK ((decision = ANY (ARRAY['DITERIMA'::text, 'DITOLAK'::text, 'MINTA_REVISI'::text])))`

---

<a id="tabel-kprdocumentshares"></a>
### `sales_os.kpr_document_shares`
- **Baris:** `0` · **Ukuran:** `32 kB` · **Kolom:** `11`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `kpr_application_id` | `uuid` | NO | - | FK -> kpr_applications.id |
| 3 | `vault_document_id` | `uuid` | NO | - | FK -> vault_documents.id |
| 4 | `tenant_id` | `text` | NO | - | - |
| 5 | `bank_id` | `uuid` | NO | - | FK -> banks.id |
| 6 | `doc_type` | `text` | NO | - | - |
| 7 | `signed_token` | `text` | NO | - | - |
| 8 | `consent_at` | `timestamp with time zone` | YES | - | - |
| 9 | `expires_at` | `timestamp with time zone` | NO | `(now() + '30 days'::interval)` | - |
| 10 | `revoked_at` | `timestamp with time zone` | YES | - | - |
| 11 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `kpr_document_shares_bank_id_fkey`: (`bank_id`) → `banks`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`
- `kpr_document_shares_kpr_application_id_fkey`: (`kpr_application_id`) → `kpr_applications`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`
- `kpr_document_shares_vault_document_id_fkey`: (`vault_document_id`) → `vault_documents`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `kpr_document_shares_kpr_application_id_vault_document_id_key`: `UNIQUE (kpr_application_id, vault_document_id)`
- `kpr_document_shares_signed_token_key`: `UNIQUE (signed_token)`

**Indexes:**
- `kpr_document_shares_kpr_application_id_vault_document_id_key` (UNIQUE): `CREATE UNIQUE INDEX kpr_document_shares_kpr_application_id_vault_document_id_key ON sales_os.kpr_document_shares USING btree (kpr_application_id, vault_document_id)`
- `kpr_document_shares_signed_token_key` (UNIQUE): `CREATE UNIQUE INDEX kpr_document_shares_signed_token_key ON sales_os.kpr_document_shares USING btree (signed_token)`

---

<a id="tabel-ksoagreements"></a>
### `sales_os.kso_agreements`
- **Baris:** `1` · **Ukuran:** `64 kB` · **Kolom:** `16`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `landowner_user_id` | `text` | YES | - | - |
| 5 | `landowner_email` | `text` | NO | - | - |
| 6 | `landowner_name` | `text` | NO | `'Pemilik Lahan KSO'::text` | - |
| 7 | `scheme_type` | `text` | NO | - | - |
| 8 | `share_percentage` | `numeric(6,2)` | NO | `35.00` | - |
| 9 | `agreed_land_price_per_sqm` | `bigint` | NO | `0` | - |
| 10 | `deduction_rules` | `jsonb` | NO | `'{"ppn_pct": 0, "pph_final_pct": 2.5, "marketing_fee_pct": 2.0, "agent_commission_pct": 2.5}'::jsonb` | - |
| 11 | `effective_date` | `date` | NO | `CURRENT_DATE` | - |
| 12 | `status` | `text` | NO | `'ACTIVE'::text` | - |
| 13 | `notes` | `text` | YES | `''::text` | - |
| 14 | `created_by` | `text` | YES | `''::text` | - |
| 15 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 16 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `kso_agreements_tenant_id_project_id_landowner_email_key`: `UNIQUE (tenant_id, project_id, landowner_email)`

**Check Constraints:**
- `kso_agreements_scheme_type_check`: `CHECK ((scheme_type = ANY (ARRAY['REV_SHARE_GROSS'::text, 'REV_SHARE_NET'::text, 'UNIT_SPLIT'::text, 'PER_UNIT_RELEASE'::text])))`
- `kso_agreements_status_check`: `CHECK ((status = ANY (ARRAY['ACTIVE'::text, 'DRAFT'::text, 'CLOSED'::text])))`

**Indexes:**
- `idx_kso_agreements_landowner`: `CREATE INDEX idx_kso_agreements_landowner ON sales_os.kso_agreements USING btree (tenant_id, lower(landowner_email), status)`
- `kso_agreements_tenant_id_project_id_landowner_email_key` (UNIQUE): `CREATE UNIQUE INDEX kso_agreements_tenant_id_project_id_landowner_email_key ON sales_os.kso_agreements USING btree (tenant_id, project_id, landowner_email)`

---

<a id="tabel-ksolegalmilestones"></a>
### `sales_os.kso_legal_milestones`
- **Baris:** `1` · **Ukuran:** `48 kB` · **Kolom:** `13`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `milestone_code` | `text` | NO | - | - |
| 5 | `title` | `text` | NO | - | - |
| 6 | `target_date` | `date` | YES | - | - |
| 7 | `completed_date` | `date` | YES | - | - |
| 8 | `status` | `text` | NO | `'PENDING'::text` | - |
| 9 | `document_url` | `text` | YES | `''::text` | - |
| 10 | `document_name` | `text` | YES | `''::text` | - |
| 11 | `updated_by` | `text` | YES | `''::text` | - |
| 12 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 13 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `kso_legal_milestones_tenant_id_project_id_milestone_code_key`: `UNIQUE (tenant_id, project_id, milestone_code)`

**Check Constraints:**
- `kso_legal_milestones_milestone_code_check`: `CHECK ((milestone_code = ANY (ARRAY['KKPR'::text, 'PBG'::text, 'SPLIT_SHGB'::text, 'AJB'::text, 'KSO_AKTA'::text, 'BAST_LAHAN'::text, 'PETA_BIDANG'::text])))`
- `kso_legal_milestones_status_check`: `CHECK ((status = ANY (ARRAY['PENDING'::text, 'IN_PROGRESS'::text, 'VERIFIED'::text])))`

**Indexes:**
- `kso_legal_milestones_tenant_id_project_id_milestone_code_key` (UNIQUE): `CREATE UNIQUE INDEX kso_legal_milestones_tenant_id_project_id_milestone_code_key ON sales_os.kso_legal_milestones USING btree (tenant_id, project_id, milestone_code)`

---

<a id="tabel-ksosettlements"></a>
### `sales_os.kso_settlements`
- **Baris:** `0` · **Ukuran:** `48 kB` · **Kolom:** `15`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `agreement_id` | `uuid` | NO | - | FK -> kso_agreements.id |
| 4 | `project_id` | `text` | NO | - | - |
| 5 | `unit_code` | `text` | NO | `'-'::text` | - |
| 6 | `payment_milestone` | `text` | NO | - | - |
| 7 | `gross_inflow` | `bigint` | NO | `0` | - |
| 8 | `deductions_total` | `bigint` | NO | `0` | - |
| 9 | `landowner_net_entitlement` | `bigint` | NO | `0` | - |
| 10 | `disbursement_status` | `text` | NO | `'ESCROW'::text` | - |
| 11 | `transfer_receipt_url` | `text` | YES | `''::text` | - |
| 12 | `notes` | `text` | YES | `''::text` | - |
| 13 | `paid_at` | `timestamp with time zone` | YES | - | - |
| 14 | `recorded_by` | `text` | YES | `''::text` | - |
| 15 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `kso_settlements_agreement_id_fkey`: (`agreement_id`) → `kso_agreements`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Check Constraints:**
- `kso_settlements_disbursement_status_check`: `CHECK ((disbursement_status = ANY (ARRAY['ESCROW'::text, 'PAID'::text])))`
- `kso_settlements_payment_milestone_check`: `CHECK ((payment_milestone = ANY (ARRAY['BOOKING'::text, 'DP'::text, 'KPR_DISBURSEMENT'::text, 'CASH_TERMIN'::text])))`

**Indexes:**
- `idx_kso_settlements_agreement`: `CREATE INDEX idx_kso_settlements_agreement ON sales_os.kso_settlements USING btree (agreement_id, created_at DESC)`

---

<a id="tabel-ksounitallocations"></a>
### `sales_os.kso_unit_allocations`
- **Baris:** `1` · **Ukuran:** `48 kB` · **Kolom:** `12`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `agreement_id` | `uuid` | NO | - | FK -> kso_agreements.id |
| 4 | `project_id` | `text` | NO | - | - |
| 5 | `unit_code` | `text` | NO | - | - |
| 6 | `allocation_owner` | `text` | NO | `'DEVELOPER'::text` | - |
| 7 | `land_area_sqm` | `numeric(10,2)` | NO | `0` | - |
| 8 | `agreed_land_price` | `bigint` | NO | `0` | - |
| 9 | `calculated_share_amount` | `bigint` | NO | `0` | - |
| 10 | `notes` | `text` | YES | `''::text` | - |
| 11 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 12 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `kso_unit_allocations_agreement_id_fkey`: (`agreement_id`) → `kso_agreements`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `kso_unit_allocations_agreement_id_unit_code_key`: `UNIQUE (agreement_id, unit_code)`

**Check Constraints:**
- `kso_unit_allocations_allocation_owner_check`: `CHECK ((allocation_owner = ANY (ARRAY['DEVELOPER'::text, 'LANDOWNER'::text])))`

**Indexes:**
- `kso_unit_allocations_agreement_id_unit_code_key` (UNIQUE): `CREATE UNIQUE INDEX kso_unit_allocations_agreement_id_unit_code_key ON sales_os.kso_unit_allocations USING btree (agreement_id, unit_code)`

---

<a id="tabel-leadaianalyses"></a>
### `sales_os.lead_ai_analyses`
- **Baris:** `813` · **Ukuran:** `2568 kB` · **Kolom:** `25`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `lead_id` | `uuid` | NO | - | FK -> pipeline_leads.id |
| 3 | `owner_se_email` | `text` | NO | - | - |
| 4 | `skor` | `integer` | NO | `0` | - |
| 5 | `label` | `text` | NO | `'PERLU_PEMBINAAN'::text` | - |
| 6 | `clarity_status` | `text` | NO | `'JELAS'::text` | - |
| 7 | `unclear_parts` | `jsonb` | NO | `'[]'::jsonb` | - |
| 8 | `ringkas` | `text` | NO | `''::text` | - |
| 9 | `poin_kuat` | `jsonb` | NO | `'[]'::jsonb` | - |
| 10 | `poin_lemah` | `jsonb` | NO | `'[]'::jsonb` | - |
| 11 | `perlu_dicek_ulang` | `jsonb` | NO | `'[]'::jsonb` | - |
| 12 | `rekomendasi` | `jsonb` | NO | `'[]'::jsonb` | - |
| 13 | `recommended_persona` | `text` | NO | `'P1'::text` | - |
| 14 | `recommended_bant` | `jsonb` | NO | `'{}'::jsonb` | - |
| 15 | `followup_draft_message` | `text` | NO | `''::text` | - |
| 16 | `model` | `text` | NO | `'andararejomakmurjosjis'::text` | - |
| 17 | `prompt_tokens` | `integer` | NO | `0` | - |
| 18 | `completion_tokens` | `integer` | NO | `0` | - |
| 19 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 20 | `reply_mode` | `text` | YES | - | - |
| 21 | `reply_reason` | `text` | YES | - | - |
| 22 | `strategy_note` | `text` | YES | - | - |
| 23 | `reply_attachment` | `text` | YES | - | - |
| 24 | `chat_score` | `integer` | YES | - | - |
| 25 | `chat_score_detail` | `jsonb` | YES | - | - |

**Foreign Keys:**
- `lead_ai_analyses_lead_id_fkey`: (`lead_id`) → `pipeline_leads`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Check Constraints:**
- `lead_ai_analyses_clarity_status_check`: `CHECK ((clarity_status = ANY (ARRAY['JELAS'::text, 'PERLU_DILENGKAPI'::text])))`
- `lead_ai_analyses_skor_check`: `CHECK (((skor >= 0) AND (skor <= 100)))`

**Indexes:**
- `idx_lead_ai_analyses_lead`: `CREATE INDEX idx_lead_ai_analyses_lead ON sales_os.lead_ai_analyses USING btree (lead_id, created_at DESC)`

---

<a id="tabel-legalholds"></a>
### `sales_os.legal_holds`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `8`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `resource_type` | `text` | NO | - | - |
| 4 | `resource_id` | `text` | NO | - | - |
| 5 | `reason` | `text` | NO | - | - |
| 6 | `placed_by` | `text` | NO | - | - |
| 7 | `released_at` | `timestamp with time zone` | YES | - | - |
| 8 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Indexes:**
- `idx_legal_holds_active`: `CREATE INDEX idx_legal_holds_active ON sales_os.legal_holds USING btree (tenant_id, resource_type, resource_id) WHERE (released_at IS NULL)`

---

<a id="tabel-linktouches"></a>
### `sales_os.link_touches`
- **Baris:** `30` · **Ukuran:** `48 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `short_code` | `text` | NO | - | - |
| 5 | `creator_code` | `text` | NO | - | - |
| 6 | `content_code` | `text` | YES | - | - |
| 7 | `touch_type` | `text` | NO | `'CLICK'::text` | - |
| 8 | `referrer` | `text` | YES | - | - |
| 9 | `user_agent_hash` | `text` | YES | - | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Indexes:**
- `idx_link_touches_code`: `CREATE INDEX idx_link_touches_code ON sales_os.link_touches USING btree (short_code, created_at DESC)`

---

<a id="tabel-mediarenderqueue"></a>
### `sales_os.media_render_queue`
- **Baris:** `228` · **Ukuran:** `928 kB` · **Kolom:** `17`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `integer` | NO | `nextval('sales_os.media_render_queue_id_seq'::regclass)` | PK |
| 2 | `se_email` | `text` | NO | - | - |
| 3 | `slot_id` | `text` | NO | - | - |
| 4 | `slide_index` | `integer` | NO | - | - |
| 5 | `media_type` | `text` | NO | `'image'::text` | - |
| 6 | `aspect_ratio` | `text` | NO | `'3:4'::text` | - |
| 7 | `prompt` | `text` | NO | - | - |
| 8 | `priority` | `integer` | NO | `20` | - |
| 9 | `status` | `text` | NO | `'PENDING'::text` | - |
| 10 | `hermes_job_id` | `text` | YES | - | - |
| 11 | `local_url` | `text` | YES | - | - |
| 12 | `error` | `text` | YES | - | - |
| 13 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 14 | `started_at` | `timestamp with time zone` | YES | - | - |
| 15 | `finished_at` | `timestamp with time zone` | YES | - | - |
| 16 | `render_meta` | `jsonb` | YES | - | - |
| 17 | `project_id` | `text` | NO | `'the-park-sukoharjo'::text` | - |

**Indexes:**
- `idx_media_render_queue_project`: `CREATE INDEX idx_media_render_queue_project ON sales_os.media_render_queue USING btree (se_email, project_id, slot_id, status)`

---

<a id="tabel-offlinesyncqueue"></a>
### `sales_os.offline_sync_queue`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `12`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `device_id` | `text` | NO | - | - |
| 4 | `actor_email` | `text` | NO | - | - |
| 5 | `entity_type` | `text` | NO | - | - |
| 6 | `idempotency_key` | `text` | NO | - | - |
| 7 | `payload_json` | `jsonb` | NO | `'{}'::jsonb` | - |
| 8 | `client_updated_at` | `timestamp with time zone` | NO | - | - |
| 9 | `sync_status` | `text` | NO | `'SYNCED'::text` | - |
| 10 | `conflict_reason` | `text` | YES | - | - |
| 11 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 12 | `synced_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `offline_sync_queue_tenant_id_idempotency_key_key`: `UNIQUE (tenant_id, idempotency_key)`

**Check Constraints:**
- `offline_sync_queue_sync_status_check`: `CHECK ((sync_status = ANY (ARRAY['SYNCED'::text, 'CONFLICT'::text, 'REJECTED'::text])))`

**Indexes:**
- `offline_sync_queue_tenant_id_idempotency_key_key` (UNIQUE): `CREATE UNIQUE INDEX offline_sync_queue_tenant_id_idempotency_key_key ON sales_os.offline_sync_queue USING btree (tenant_id, idempotency_key)`

---

<a id="tabel-onboardingsessions"></a>
### `sales_os.onboarding_sessions`
- **Baris:** `4` · **Ukuran:** `120 kB` · **Kolom:** `18`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `selected_plan` | `text` | NO | `'platinum'::text` | - |
| 3 | `company_name` | `text` | NO | - | - |
| 4 | `project_name` | `text` | NO | - | - |
| 5 | `slug` | `text` | NO | - | - |
| 6 | `city` | `text` | NO | `''::text` | - |
| 7 | `province` | `text` | NO | `''::text` | - |
| 8 | `facilities` | `text` | NO | `''::text` | - |
| 9 | `cluster_coords` | `jsonb` | NO | `'[]'::jsonb` | - |
| 10 | `extracted_text` | `text` | NO | `''::text` | - |
| 11 | `extracted_units` | `jsonb` | NO | `'[]'::jsonb` | - |
| 12 | `love_letter_points` | `jsonb` | NO | `'[]'::jsonb` | - |
| 13 | `invoice_no` | `text` | YES | - | - |
| 14 | `activated_tenant_id` | `text` | YES | - | - |
| 15 | `status` | `text` | NO | `'DRAFT'::text` | - |
| 16 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 17 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 18 | `pending_owner_payload` | `jsonb` | YES | - | - |

**Check Constraints:**
- `onboarding_sessions_selected_plan_check`: `CHECK ((selected_plan = ANY (ARRAY['gold'::text, 'platinum'::text, 'diamond'::text])))`
- `onboarding_sessions_status_check`: `CHECK ((status = ANY (ARRAY['DRAFT'::text, 'EXTRACTED'::text, 'INVOICED'::text, 'ACTIVATED'::text])))`

---

<a id="tabel-partnerschemeconfigs"></a>
### `sales_os.partner_scheme_configs`
- **Baris:** `1` · **Ukuran:** `32 kB` · **Kolom:** `5`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `project_id` | `text` | NO | - | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `config_json` | `jsonb` | NO | - | - |
| 4 | `updated_by` | `text` | YES | - | - |
| 5 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-partnerwithdrawals"></a>
### `sales_os.partner_withdrawals`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `13`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `user_email` | `text` | NO | - | - |
| 5 | `user_name` | `text` | NO | - | - |
| 6 | `partner_role` | `text` | NO | - | - |
| 7 | `amount_idr` | `bigint` | NO | - | - |
| 8 | `bank_name` | `text` | NO | - | - |
| 9 | `account_number` | `text` | NO | - | - |
| 10 | `account_holder` | `text` | NO | - | - |
| 11 | `status` | `text` | NO | `'MENUNGGU'::text` | - |
| 12 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 13 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-paymentinvoices"></a>
### `sales_os.payment_invoices`
- **Baris:** `14` · **Ukuran:** `112 kB` · **Kolom:** `35`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | `'the-park-sukoharjo'::text` | - |
| 4 | `invoice_no` | `text` | NO | - | - |
| 5 | `provider` | `text` | NO | `'SANDBOX_DUMMY_PG'::text` | - |
| 6 | `invoice_type` | `text` | NO | - | - |
| 7 | `reference_code` | `text` | NO | - | - |
| 8 | `description` | `text` | NO | `''::text` | - |
| 9 | `amount_idr` | `bigint` | NO | - | - |
| 10 | `aic_amount` | `integer` | NO | `0` | - |
| 11 | `unit_code` | `text` | YES | - | - |
| 12 | `customer_name` | `text` | YES | - | - |
| 13 | `customer_phone` | `text` | YES | - | - |
| 14 | `status` | `text` | NO | `'PENDING'::text` | - |
| 15 | `checkout_url` | `text` | YES | - | - |
| 16 | `paid_at` | `timestamp with time zone` | YES | - | - |
| 17 | `created_by` | `text` | NO | - | - |
| 18 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 19 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 20 | `subtotal_idr` | `bigint` | YES | - | - |
| 21 | `tax_ppn_idr` | `bigint` | NO | `0` | - |
| 22 | `due_at` | `timestamp with time zone` | YES | `(now() + '24:00:00'::interval)` | - |
| 23 | `buyer_npwp` | `text` | YES | - | - |
| 24 | `lead_id` | `uuid` | YES | - | - |
| 25 | `payment_method` | `text` | YES | - | - |
| 26 | `bank_account_id` | `uuid` | YES | - | - |
| 27 | `bank_snapshot` | `jsonb` | NO | `'{}'::jsonb` | - |
| 28 | `payment_proof_data_url` | `text` | YES | - | - |
| 29 | `payment_proof_mime` | `text` | YES | - | - |
| 30 | `payment_proof_uploaded_at` | `timestamp with time zone` | YES | - | - |
| 31 | `payment_proof_uploaded_by` | `text` | YES | - | - |
| 32 | `confirmed_at` | `timestamp with time zone` | YES | - | - |
| 33 | `confirmed_by` | `text` | YES | - | - |
| 34 | `reject_reason` | `text` | YES | - | - |
| 35 | `extra_seats` | `integer` | NO | `0` | - |

**Unique Constraints:**
- `payment_invoices_invoice_no_key`: `UNIQUE (invoice_no)`

**Check Constraints:**
- `payment_invoices_amount_idr_check`: `CHECK ((amount_idr > 0))`
- `payment_invoices_invoice_type_check`: `CHECK ((invoice_type = ANY (ARRAY['AIC_TOPUP'::text, 'BOOKING_FEE'::text, 'PLAN_SUBSCRIPTION'::text, 'SEAT_ADDON'::text, 'SOCIAL_SLOT_ADDON'::text])))`
- `payment_invoices_status_check`: `CHECK ((status = ANY (ARRAY['PENDING'::text, 'PAID'::text, 'EXPIRED'::text, 'REFUNDED'::text])))`

**Indexes:**
- `idx_payment_invoices_lead`: `CREATE INDEX idx_payment_invoices_lead ON sales_os.payment_invoices USING btree (tenant_id, lead_id)`
- `idx_payment_invoices_tenant`: `CREATE INDEX idx_payment_invoices_tenant ON sales_os.payment_invoices USING btree (tenant_id, invoice_type, created_at DESC)`
- `payment_invoices_invoice_no_key` (UNIQUE): `CREATE UNIQUE INDEX payment_invoices_invoice_no_key ON sales_os.payment_invoices USING btree (invoice_no)`

---

<a id="tabel-paymentproofs"></a>
### `sales_os.payment_proofs`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `schedule_id` | `uuid` | NO | - | FK -> payment_schedules.id |
| 4 | `booking_id` | `uuid` | NO | - | FK -> bookings.id |
| 5 | `uploaded_by` | `text` | NO | - | - |
| 6 | `file_data_url` | `text` | NO | - | - |
| 7 | `mime_type` | `text` | NO | `'image/jpeg'::text` | - |
| 8 | `notes` | `text` | NO | `''::text` | - |
| 9 | `status` | `text` | NO | `'SUBMITTED'::text` | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `payment_proofs_booking_id_fkey`: (`booking_id`) → `bookings`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`
- `payment_proofs_schedule_id_fkey`: (`schedule_id`) → `payment_schedules`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Check Constraints:**
- `payment_proofs_status_check`: `CHECK ((status = ANY (ARRAY['SUBMITTED'::text, 'ACCEPTED'::text, 'REJECTED'::text])))`

---

<a id="tabel-paymentschedules"></a>
### `sales_os.payment_schedules`
- **Baris:** `2` · **Ukuran:** `80 kB` · **Kolom:** `18`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `booking_id` | `uuid` | NO | - | FK -> bookings.id |
| 5 | `lead_id` | `text` | NO | - | - |
| 6 | `item_code` | `text` | NO | - | - |
| 7 | `item_label` | `text` | NO | - | - |
| 8 | `sequence_no` | `integer` | NO | `1` | - |
| 9 | `due_date` | `date` | NO | - | - |
| 10 | `amount_idr` | `bigint` | NO | `0` | - |
| 11 | `paid_amount_idr` | `bigint` | NO | `0` | - |
| 12 | `status` | `text` | NO | `'MENUNGGU_PEMBAYARAN'::text` | - |
| 13 | `verified_by` | `text` | YES | - | - |
| 14 | `verified_at` | `timestamp with time zone` | YES | - | - |
| 15 | `reject_reason` | `text` | YES | - | - |
| 16 | `note` | `text` | NO | `''::text` | - |
| 17 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 18 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `payment_schedules_booking_id_fkey`: (`booking_id`) → `bookings`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `payment_schedules_booking_id_item_code_key`: `UNIQUE (booking_id, item_code)`

**Check Constraints:**
- `payment_schedules_amount_idr_check`: `CHECK ((amount_idr >= 0))`
- `payment_schedules_paid_amount_idr_check`: `CHECK ((paid_amount_idr >= 0))`
- `payment_schedules_status_check`: `CHECK ((status = ANY (ARRAY['MENUNGGU_PEMBAYARAN'::text, 'BUKTI_DIKIRIM'::text, 'TERVERIFIKASI'::text, 'TERLAMBAT'::text, 'PERLU_DICEK_ULANG'::text])))`

**Indexes:**
- `idx_payment_schedules_booking`: `CREATE INDEX idx_payment_schedules_booking ON sales_os.payment_schedules USING btree (booking_id, sequence_no)`
- `idx_payment_schedules_tenant_status`: `CREATE INDEX idx_payment_schedules_tenant_status ON sales_os.payment_schedules USING btree (tenant_id, status, due_date)`
- `payment_schedules_booking_id_item_code_key` (UNIQUE): `CREATE UNIQUE INDEX payment_schedules_booking_id_item_code_key ON sales_os.payment_schedules USING btree (booking_id, item_code)`

---

<a id="tabel-pipelineleads"></a>
### `sales_os.pipeline_leads`
- **Baris:** `281` · **Ukuran:** `456 kB` · **Kolom:** `53`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | `'andara_rejo_makmur'::text` | - |
| 3 | `project_id` | `text` | NO | `'proj-the-park-01'::text` | - |
| 4 | `owner_se_email` | `text` | NO | - | - |
| 5 | `owner_se_name` | `text` | NO | - | - |
| 6 | `full_name` | `text` | NO | - | - |
| 7 | `phone_wa` | `text` | NO | - | - |
| 8 | `domicile` | `text` | NO | `''::text` | - |
| 9 | `source` | `text` | NO | `'WhatsApp Inbound'::text` | - |
| 10 | `content_code` | `text` | NO | `''::text` | - |
| 11 | `opt_in` | `boolean` | NO | `true` | - |
| 12 | `stage` | `text` | NO | `'NEW'::text` | - |
| 13 | `validity_status` | `text` | NO | `'VALID'::text` | - |
| 14 | `persona_code` | `text` | NO | `'P1'::text` | - |
| 15 | `persona_profile` | `jsonb` | NO | `'{}'::jsonb` | - |
| 16 | `bant_b` | `smallint` | NO | `0` | - |
| 17 | `bant_a` | `smallint` | NO | `0` | - |
| 18 | `bant_n` | `smallint` | NO | `0` | - |
| 19 | `bant_t` | `smallint` | NO | `0` | - |
| 20 | `bant_total` | `smallint` | NO | `0` | - |
| 21 | `grade` | `text` | NO | `'D'::text` | - |
| 22 | `cluster_interest` | `text` | NO | `'Nagoya'::text` | - |
| 23 | `unit_interest` | `text` | NO | `'Nagoya B.02 (LT 63/LB 75)'::text` | - |
| 24 | `unit_price_idr` | `bigint` | NO | `650000000` | - |
| 25 | `payment_scheme` | `text` | NO | `'KPR'::text` | - |
| 26 | `appointment_at` | `timestamp with time zone` | YES | - | - |
| 27 | `visited_at` | `timestamp with time zone` | YES | - | - |
| 28 | `written_offer_sent` | `boolean` | NO | `false` | - |
| 29 | `booking_fee_paid` | `boolean` | NO | `false` | - |
| 30 | `dp_or_sp3k_verified` | `boolean` | NO | `false` | - |
| 31 | `next_action` | `text` | NO | `''::text` | - |
| 32 | `next_action_date` | `date` | YES | - | - |
| 33 | `sales_notes` | `text` | NO | `''::text` | - |
| 34 | `lost_reason` | `text` | YES | - | - |
| 35 | `first_inbound_at` | `timestamp with time zone` | YES | - | - |
| 36 | `first_reply_at` | `timestamp with time zone` | YES | - | - |
| 37 | `response_time_seconds` | `integer` | YES | - | - |
| 38 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 39 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 40 | `lead_origin` | `text` | NO | `'MANUAL'::text` | - |
| 41 | `last_customer_message` | `text` | NO | `''::text` | - |
| 42 | `last_sales_message` | `text` | NO | `''::text` | - |
| 43 | `interaction_count` | `integer` | NO | `1` | - |
| 44 | `wa_consent` | `text` | NO | `'PENDING'::text` | - |
| 45 | `wa_consent_updated_at` | `timestamp with time zone` | YES | - | - |
| 46 | `lead_quality` | `text` | NO | `'WARM'::text` | - |
| 47 | `spam_reason` | `text` | NO | `''::text` | - |
| 48 | `is_in_pool` | `boolean` | NO | `false` | - |
| 49 | `pool_reason` | `text` | NO | `''::text` | - |
| 50 | `last_activity_at` | `timestamp with time zone` | YES | `now()` | - |
| 51 | `creator_code` | `text` | YES | - | - |
| 52 | `assist_creator_code` | `text` | YES | - | - |
| 53 | `call_report` | `jsonb` | NO | `'{}'::jsonb` | - |

**Unique Constraints:**
- `pipeline_leads_tenant_id_owner_se_email_phone_wa_key`: `UNIQUE (tenant_id, owner_se_email, phone_wa)`

**Check Constraints:**
- `pipeline_leads_bant_a_check`: `CHECK (((bant_a >= 0) AND (bant_a <= 3)))`
- `pipeline_leads_bant_b_check`: `CHECK (((bant_b >= 0) AND (bant_b <= 3)))`
- `pipeline_leads_bant_n_check`: `CHECK (((bant_n >= 0) AND (bant_n <= 3)))`
- `pipeline_leads_bant_t_check`: `CHECK (((bant_t >= 0) AND (bant_t <= 3)))`
- `pipeline_leads_bant_total_check`: `CHECK (((bant_total >= 0) AND (bant_total <= 12)))`
- `pipeline_leads_grade_check`: `CHECK ((grade = ANY (ARRAY['A'::text, 'B'::text, 'C'::text, 'D'::text])))`
- `pipeline_leads_stage_check`: `CHECK ((stage = ANY (ARRAY['NEW'::text, 'CONTACTED'::text, 'QUALIFIED'::text, 'APPOINTMENT'::text, 'VISITED'::text, 'HOT_NEGOTIATION'::text, 'BOOKING'::text, 'DP_KPR_PROCESS'::text, 'PPJB_AKAD'::text, 'CLOSED_LOST'::text])))`
- `pipeline_leads_validity_status_check`: `CHECK ((validity_status = ANY (ARRAY['VALID'::text, 'PERLU_DILENGKAPI'::text, 'TIDAK_VALID'::text])))`

**Indexes:**
- `idx_pipeline_leads_creator_code`: `CREATE INDEX idx_pipeline_leads_creator_code ON sales_os.pipeline_leads USING btree (tenant_id, creator_code) WHERE (creator_code IS NOT NULL)`
- `idx_pipeline_leads_owner`: `CREATE INDEX idx_pipeline_leads_owner ON sales_os.pipeline_leads USING btree (owner_se_email, created_at DESC)`
- `idx_pipeline_leads_stage`: `CREATE INDEX idx_pipeline_leads_stage ON sales_os.pipeline_leads USING btree (stage, grade)`
- `idx_pipeline_leads_tenant_project`: `CREATE INDEX idx_pipeline_leads_tenant_project ON sales_os.pipeline_leads USING btree (tenant_id, project_id)`
- `pipeline_leads_tenant_id_owner_se_email_phone_wa_key` (UNIQUE): `CREATE UNIQUE INDEX pipeline_leads_tenant_id_owner_se_email_phone_wa_key ON sales_os.pipeline_leads USING btree (tenant_id, owner_se_email, phone_wa)`

---

<a id="tabel-platformfeatureflags"></a>
### `sales_os.platform_feature_flags`
- **Baris:** `2` · **Ukuran:** `32 kB` · **Kolom:** `5`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `feature_key` | `text` | NO | - | PK |
| 2 | `is_enabled` | `boolean` | NO | `true` | - |
| 3 | `description` | `text` | NO | `''::text` | - |
| 4 | `updated_by` | `text` | YES | - | - |
| 5 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-poicache"></a>
### `sales_os.poi_cache`
- **Baris:** `12` · **Ukuran:** `72 kB` · **Kolom:** `4`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `cache_key` | `text` | NO | - | PK |
| 2 | `items_json` | `jsonb` | NO | - | - |
| 3 | `provider` | `text` | NO | `'photon'::text` | - |
| 4 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-projectbrandkits"></a>
### `sales_os.project_brand_kits`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `13`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `project_id` | `text` | NO | - | PK |
| 2 | `brand_name` | `text` | NO | - | - |
| 3 | `tagline` | `text` | NO | `''::text` | - |
| 4 | `logo_url` | `text` | NO | `''::text` | - |
| 5 | `logo_file_path` | `text` | NO | `''::text` | - |
| 6 | `primary_hex` | `text` | NO | `'#0B3B2E'::text` | - |
| 7 | `accent_hex` | `text` | NO | `'#D4AF37'::text` | - |
| 8 | `whatsapp_number` | `text` | NO | `''::text` | - |
| 9 | `whatsapp_name` | `text` | NO | `''::text` | - |
| 10 | `instagram_handle` | `text` | NO | `''::text` | - |
| 11 | `gallery_address` | `text` | NO | `''::text` | - |
| 12 | `price_segment` | `text` | NO | `'PREMIUM'::text` | - |
| 13 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `project_brand_kits_price_segment_check`: `CHECK ((price_segment = ANY (ARRAY['PREMIUM'::text, 'MENENGAH'::text, 'SUBSIDI'::text])))`

---

<a id="tabel-projectdocuments"></a>
### `sales_os.project_documents`
- **Baris:** `12` · **Ukuran:** `64 kB` · **Kolom:** `11`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `doc_type` | `text` | NO | - | - |
| 5 | `filename` | `text` | NO | - | - |
| 6 | `mime_type` | `text` | NO | `'application/octet-stream'::text` | - |
| 7 | `size_bytes` | `integer` | NO | `0` | - |
| 8 | `storage_path` | `text` | NO | - | - |
| 9 | `uploaded_by` | `text` | NO | - | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 11 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `project_documents_tenant_id_project_id_doc_type_key`: `UNIQUE (tenant_id, project_id, doc_type)`

**Check Constraints:**
- `project_documents_doc_type_check`: `CHECK ((doc_type = ANY (ARRAY['brosur'::text, 'pricelist'::text])))`

**Indexes:**
- `idx_project_documents_lookup`: `CREATE INDEX idx_project_documents_lookup ON sales_os.project_documents USING btree (tenant_id, project_id, doc_type)`
- `project_documents_tenant_id_project_id_doc_type_key` (UNIQUE): `CREATE UNIQUE INDEX project_documents_tenant_id_project_id_doc_type_key ON sales_os.project_documents USING btree (tenant_id, project_id, doc_type)`

---

<a id="tabel-projectmoduleconfigs"></a>
### `sales_os.project_module_configs`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `6`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `tenant_id` | `text` | NO | - | PK |
| 2 | `project_id` | `text` | NO | - | PK |
| 3 | `module_key` | `text` | NO | - | PK |
| 4 | `payload` | `jsonb` | NO | `'{}'::jsonb` | - |
| 5 | `updated_by` | `text` | YES | - | - |
| 6 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-projectpoirisks"></a>
### `sales_os.project_poi_risks`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `9`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `category` | `text` | NO | - | - |
| 5 | `title` | `text` | NO | - | - |
| 6 | `distance_meters` | `integer` | NO | `0` | - |
| 7 | `risk_level` | `text` | NO | `'LOW'::text` | - |
| 8 | `source_citation` | `text` | NO | `'Survey Lapangan'::text` | - |
| 9 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `project_poi_risks_risk_level_check`: `CHECK ((risk_level = ANY (ARRAY['LOW'::text, 'MEDIUM'::text, 'HIGH'::text])))`

---

<a id="tabel-projectreferenceassets"></a>
### `sales_os.project_reference_assets`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `project_id` | `text` | NO | - | - |
| 3 | `scene_zone` | `text` | NO | - | - |
| 4 | `file_name` | `text` | NO | - | - |
| 5 | `file_path` | `text` | NO | - | - |
| 6 | `public_url` | `text` | NO | - | - |
| 7 | `extracted_visual_dna` | `text` | NO | `''::text` | - |
| 8 | `orientation` | `text` | NO | `'portrait'::text` | - |
| 9 | `is_active` | `boolean` | NO | `true` | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `project_reference_assets_orientation_check`: `CHECK ((orientation = ANY (ARRAY['portrait'::text, 'landscape'::text])))`
- `project_reference_assets_scene_zone_check`: `CHECK ((scene_zone = ANY (ARRAY['FASAD_UTAMA'::text, 'JALAN_CLUSTER'::text, 'INTERIOR_LIVING'::text, 'INTERIOR_KITCHEN_BEDROOM'::text, 'TAMAN_COURTYARD'::text, 'GERBANG_FASILITAS'::text])))`

**Indexes:**
- `idx_project_reference_assets_project_zone`: `CREATE INDEX idx_project_reference_assets_project_zone ON sales_os.project_reference_assets USING btree (project_id, scene_zone, is_active, created_at DESC)`

---

<a id="tabel-projectstageoutputs"></a>
### `sales_os.project_stage_outputs`
- **Baris:** `59` · **Ukuran:** `648 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `stage_key` | `text` | NO | - | - |
| 5 | `status` | `text` | NO | `'READY'::text` | - |
| 6 | `version` | `integer` | NO | `1` | - |
| 7 | `payload` | `jsonb` | NO | `'{}'::jsonb` | - |
| 8 | `updated_by` | `text` | YES | - | - |
| 9 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 10 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `project_stage_outputs_tenant_id_project_id_stage_key_key`: `UNIQUE (tenant_id, project_id, stage_key)`

**Check Constraints:**
- `project_stage_outputs_stage_key_check`: `CHECK ((stage_key = ANY (ARRAY['input'::text, 'surat_cinta_99'::text, 'riset_pasar'::text, 'target_penjualan'::text, 'kalender_konten'::text, 'playbook'::text, 'rute_harian'::text, 'website_landing'::text])))`
- `project_stage_outputs_status_check`: `CHECK ((status = ANY (ARRAY['LOCKED'::text, 'READY'::text, 'IN_PROGRESS'::text, 'COMPLETED'::text])))`

**Indexes:**
- `idx_project_stage_outputs_lookup`: `CREATE INDEX idx_project_stage_outputs_lookup ON sales_os.project_stage_outputs USING btree (tenant_id, project_id, stage_key)`
- `project_stage_outputs_tenant_id_project_id_stage_key_key` (UNIQUE): `CREATE UNIQUE INDEX project_stage_outputs_tenant_id_project_id_stage_key_key ON sales_os.project_stage_outputs USING btree (tenant_id, project_id, stage_key)`

---

<a id="tabel-projectunits"></a>
### `sales_os.project_units`
- **Baris:** `90` · **Ukuran:** `96 kB` · **Kolom:** `18`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | `'andara_rejo_makmur'::text` | - |
| 3 | `project_id` | `text` | NO | `'the-park-sukoharjo'::text` | - |
| 4 | `unit_code` | `text` | NO | - | - |
| 5 | `cluster` | `text` | NO | `'The Park Townhouse'::text` | - |
| 6 | `unit_type` | `text` | NO | `'2 Lantai'::text` | - |
| 7 | `lt_sqm` | `numeric(10,2)` | NO | `0` | - |
| 8 | `lb_sqm` | `numeric(10,2)` | NO | `0` | - |
| 9 | `price_cash` | `bigint` | NO | - | - |
| 10 | `price_kpr` | `bigint` | NO | - | - |
| 11 | `status` | `text` | NO | `'available'::text` | - |
| 12 | `hold_by_se` | `text` | YES | - | - |
| 13 | `hold_lead_id` | `text` | YES | - | - |
| 14 | `hold_expires_at` | `timestamp with time zone` | YES | - | - |
| 15 | `version` | `integer` | NO | `1` | - |
| 16 | `updated_by` | `text` | YES | - | - |
| 17 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 18 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `project_units_tenant_id_project_id_unit_code_key`: `UNIQUE (tenant_id, project_id, unit_code)`

**Indexes:**
- `project_units_tenant_id_project_id_unit_code_key` (UNIQUE): `CREATE UNIQUE INDEX project_units_tenant_id_project_id_unit_code_key ON sales_os.project_units USING btree (tenant_id, project_id, unit_code)`

---

<a id="tabel-projectsregistry"></a>
### `sales_os.projects_registry`
- **Baris:** `12` · **Ukuran:** `112 kB` · **Kolom:** `19`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | FK -> tenants.tenant_id |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `slug` | `text` | NO | - | - |
| 5 | `project_name` | `text` | NO | - | - |
| 6 | `developer_name` | `text` | NO | - | - |
| 7 | `city` | `text` | NO | `''::text` | - |
| 8 | `province` | `text` | NO | `''::text` | - |
| 9 | `location_label` | `text` | NO | `''::text` | - |
| 10 | `cluster_coords` | `jsonb` | NO | `'[]'::jsonb` | - |
| 11 | `facilities` | `text` | NO | `''::text` | - |
| 12 | `love_letter_points` | `jsonb` | NO | `'[]'::jsonb` | - |
| 13 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 14 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 15 | `custom_domain` | `text` | NO | `''::text` | - |
| 16 | `brand_logo_url` | `text` | NO | `''::text` | - |
| 17 | `brand_primary_color` | `text` | NO | `'#B45309'::text` | - |
| 18 | `project_type` | `text` | NO | `'Mewah'::text` | - |
| 19 | `total_units` | `integer` | NO | `0` | - |

**Foreign Keys:**
- `projects_registry_tenant_id_fkey`: (`tenant_id`) → `tenants`(`tenant_id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `projects_registry_slug_key`: `UNIQUE (slug)`
- `projects_registry_tenant_id_project_id_key`: `UNIQUE (tenant_id, project_id)`

**Indexes:**
- `idx_projects_registry_slug`: `CREATE INDEX idx_projects_registry_slug ON sales_os.projects_registry USING btree (slug)`
- `projects_registry_slug_key` (UNIQUE): `CREATE UNIQUE INDEX projects_registry_slug_key ON sales_os.projects_registry USING btree (slug)`
- `projects_registry_tenant_id_project_id_key` (UNIQUE): `CREATE UNIQUE INDEX projects_registry_tenant_id_project_id_key ON sales_os.projects_registry USING btree (tenant_id, project_id)`

---

<a id="tabel-referralleads"></a>
### `sales_os.referral_leads`
- **Baris:** `18` · **Ukuran:** `32 kB` · **Kolom:** `23`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `lead_id` | `uuid` | YES | - | FK -> pipeline_leads.id |
| 5 | `advocate_name` | `text` | NO | - | - |
| 6 | `advocate_phone` | `text` | NO | `''::text` | - |
| 7 | `advocate_type` | `text` | NO | `'KONSUMEN_PEMILIK'::text` | - |
| 8 | `referred_friend_name` | `text` | NO | - | - |
| 9 | `referred_friend_phone` | `text` | NO | `''::text` | - |
| 10 | `unit_interest` | `text` | NO | `''::text` | - |
| 11 | `status` | `text` | NO | `'TERDAFTAR'::text` | - |
| 12 | `reward_amount` | `bigint` | NO | `5000000` | - |
| 13 | `reward_status` | `text` | NO | `'PENDING_AKAD'::text` | - |
| 14 | `partner_role` | `text` | NO | `'REFERRAL_PARTNER'::text` | - |
| 15 | `lead_response_minutes` | `integer` | YES | - | - |
| 16 | `sla_breach` | `boolean` | NO | `false` | - |
| 17 | `registered_at` | `date` | NO | `CURRENT_DATE` | - |
| 18 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 19 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 20 | `supervisor_se_email` | `text` | YES | - | - |
| 21 | `partner_email` | `text` | YES | - | - |
| 22 | `conflict_warning` | `text` | YES | - | - |
| 23 | `first_response_at` | `timestamp with time zone` | YES | - | - |

**Foreign Keys:**
- `referral_leads_lead_id_fkey`: (`lead_id`) → `pipeline_leads`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `SET NULL`

---

<a id="tabel-reminders"></a>
### `sales_os.reminders`
- **Baris:** `0` · **Ukuran:** `32 kB` · **Kolom:** `11`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `booking_id` | `uuid` | NO | - | FK -> bookings.id |
| 4 | `schedule_id` | `uuid` | YES | - | FK -> payment_schedules.id |
| 5 | `customer_id` | `uuid` | YES | - | FK -> customer_accounts.id |
| 6 | `reminder_type` | `text` | NO | - | - |
| 7 | `title` | `text` | NO | - | - |
| 8 | `message` | `text` | NO | - | - |
| 9 | `due_date` | `date` | YES | - | - |
| 10 | `is_read` | `boolean` | NO | `false` | - |
| 11 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `reminders_booking_id_fkey`: (`booking_id`) → `bookings`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`
- `reminders_customer_id_fkey`: (`customer_id`) → `customer_accounts`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`
- `reminders_schedule_id_fkey`: (`schedule_id`) → `payment_schedules`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `reminders_booking_id_schedule_id_reminder_type_key`: `UNIQUE (booking_id, schedule_id, reminder_type)`

**Indexes:**
- `idx_reminders_customer`: `CREATE INDEX idx_reminders_customer ON sales_os.reminders USING btree (customer_id, is_read, created_at DESC)`
- `reminders_booking_id_schedule_id_reminder_type_key` (UNIQUE): `CREATE UNIQUE INDEX reminders_booking_id_schedule_id_reminder_type_key ON sales_os.reminders USING btree (booking_id, schedule_id, reminder_type)`

---

<a id="tabel-roundrobincursors"></a>
### `sales_os.round_robin_cursors`
- **Baris:** `1` · **Ukuran:** `32 kB` · **Kolom:** `5`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `tenant_id` | `text` | NO | - | PK |
| 2 | `project_id` | `text` | NO | - | PK |
| 3 | `last_se_email` | `text` | NO | - | - |
| 4 | `cursor_index` | `integer` | NO | `0` | - |
| 5 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-secontentslots"></a>
### `sales_os.se_content_slots`
- **Baris:** `141` · **Ukuran:** `744 kB` · **Kolom:** `28`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `se_email` | `text` | NO | - | PK |
| 2 | `slot_id` | `text` | NO | - | PK |
| 3 | `status` | `text` | NO | `'SIAP_POSTING'::text` | - |
| 4 | `posted_url` | `text` | NO | `''::text` | - |
| 5 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 6 | `day_number` | `integer` | YES | - | - |
| 7 | `slot_order` | `integer` | YES | - | - |
| 8 | `scheduled_time` | `text` | YES | - | - |
| 9 | `funnel_stage` | `text` | YES | - | - |
| 10 | `platform` | `text` | YES | - | - |
| 11 | `format` | `text` | YES | - | - |
| 12 | `title` | `text` | YES | - | - |
| 13 | `brief` | `text` | YES | - | - |
| 14 | `visual_prompt` | `text` | YES | - | - |
| 15 | `caption` | `text` | YES | - | - |
| 16 | `hashtags` | `jsonb` | YES | `'[]'::jsonb` | - |
| 17 | `cta` | `text` | YES | - | - |
| 18 | `duration_seconds` | `integer` | YES | `0` | - |
| 19 | `media_status` | `text` | YES | `'SCHEDULED'::text` | - |
| 20 | `media_urls` | `jsonb` | YES | `'[]'::jsonb` | - |
| 21 | `media_error` | `text` | YES | - | - |
| 22 | `target_media_count` | `integer` | YES | `5` | - |
| 23 | `hermes_job_ids` | `jsonb` | YES | `'[]'::jsonb` | - |
| 24 | `persona_code` | `text` | YES | - | - |
| 25 | `slide_deck` | `jsonb` | YES | `'[]'::jsonb` | - |
| 26 | `report_date` | `date` | YES | - | - |
| 27 | `generated_at` | `timestamp with time zone` | YES | - | - |
| 28 | `project_id` | `text` | NO | `'the-park-sukoharjo'::text` | PK |

**Indexes:**
- `idx_se_content_slots_project_day`: `CREATE INDEX idx_se_content_slots_project_day ON sales_os.se_content_slots USING btree (se_email, project_id, day_number, slot_order)`

---

<a id="tabel-secustomroutes"></a>
### `sales_os.se_custom_routes`
- **Baris:** `3` · **Ukuran:** `64 kB` · **Kolom:** `4`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `se_email` | `text` | NO | - | PK |
| 2 | `day_name` | `text` | NO | - | PK |
| 3 | `waypoints` | `jsonb` | NO | `'[]'::jsonb` | - |
| 4 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-sedailynotes"></a>
### `sales_os.se_daily_notes`
- **Baris:** `11` · **Ukuran:** `48 kB` · **Kolom:** `14`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `se_email` | `text` | NO | - | - |
| 3 | `report_date` | `date` | NO | `CURRENT_DATE` | - |
| 4 | `dial_count` | `integer` | NO | `0` | - |
| 5 | `connected_call_count` | `integer` | NO | `0` | - |
| 6 | `canvassing_contacts` | `integer` | NO | `0` | - |
| 7 | `canvassing_brochures` | `integer` | NO | `0` | - |
| 8 | `canvassing_leads` | `integer` | NO | `0` | - |
| 9 | `posted_reels` | `integer` | NO | `0` | - |
| 10 | `posted_wa_status` | `integer` | NO | `0` | - |
| 11 | `posted_stories` | `integer` | NO | `0` | - |
| 12 | `hambatan_bantuan` | `text` | NO | `''::text` | - |
| 13 | `item_notes` | `jsonb` | NO | `'{}'::jsonb` | - |
| 14 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `se_daily_notes_se_email_report_date_key`: `UNIQUE (se_email, report_date)`

**Indexes:**
- `se_daily_notes_se_email_report_date_key` (UNIQUE): `CREATE UNIQUE INDEX se_daily_notes_se_email_report_date_key ON sales_os.se_daily_notes USING btree (se_email, report_date)`

---

<a id="tabel-sefieldlogs"></a>
### `sales_os.se_field_logs`
- **Baris:** `124` · **Ukuran:** `91 MB` · **Kolom:** `14`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `se_email` | `text` | NO | - | - |
| 3 | `se_name` | `text` | NO | - | - |
| 4 | `log_type` | `text` | NO | - | - |
| 5 | `title` | `text` | NO | `''::text` | - |
| 6 | `location_label` | `text` | NO | `''::text` | - |
| 7 | `lat` | `double precision` | YES | - | - |
| 8 | `lng` | `double precision` | YES | - | - |
| 9 | `photo_data_url` | `text` | YES | - | - |
| 10 | `duration_seconds` | `integer` | YES | - | - |
| 11 | `outcome` | `text` | YES | - | - |
| 12 | `notes` | `text` | NO | `''::text` | - |
| 13 | `payload` | `jsonb` | NO | `'{}'::jsonb` | - |
| 14 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-seroutepoints"></a>
### `sales_os.se_route_points`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `13`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `bigint` | NO | `nextval('sales_os.se_route_points_id_seq'::regclass)` | PK |
| 2 | `tenant_id` | `uuid` | NO | - | - |
| 3 | `se_email` | `text` | NO | - | - |
| 4 | `se_name` | `text` | NO | `''::text` | - |
| 5 | `track_date` | `date` | NO | `((now() AT TIME ZONE 'Asia/Jakarta'::text))::date` | - |
| 6 | `lat` | `double precision` | NO | - | - |
| 7 | `lng` | `double precision` | NO | - | - |
| 8 | `accuracy` | `double precision` | YES | - | - |
| 9 | `speed_mps` | `double precision` | YES | - | - |
| 10 | `heading` | `double precision` | YES | - | - |
| 11 | `location_label` | `text` | NO | `''::text` | - |
| 12 | `source` | `text` | NO | `'WEB'::text` | - |
| 13 | `recorded_at` | `timestamp with time zone` | NO | `now()` | - |

**Indexes:**
- `idx_se_route_points_tenant_email_date`: `CREATE INDEX idx_se_route_points_tenant_email_date ON sales_os.se_route_points USING btree (tenant_id, lower(se_email), track_date, recorded_at)`

---

<a id="tabel-sesocialaccounts"></a>
### `sales_os.se_social_accounts`
- **Baris:** `1` · **Ukuran:** `48 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `integer` | NO | `nextval('sales_os.se_social_accounts_id_seq'::regclass)` | PK |
| 2 | `se_email` | `text` | NO | - | - |
| 3 | `platform` | `text` | NO | - | - |
| 4 | `zernio_key_index` | `integer` | NO | `0` | - |
| 5 | `zernio_profile_id` | `text` | YES | - | - |
| 6 | `zernio_account_id` | `text` | NO | - | - |
| 7 | `account_username` | `text` | YES | - | - |
| 8 | `status` | `text` | NO | `'CONNECTED'::text` | - |
| 9 | `connected_at` | `timestamp with time zone` | NO | `now()` | - |
| 10 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `se_social_accounts_se_email_platform_key`: `UNIQUE (se_email, platform)`

**Indexes:**
- `se_social_accounts_se_email_platform_key` (UNIQUE): `CREATE UNIQUE INDEX se_social_accounts_se_email_platform_key ON sales_os.se_social_accounts USING btree (se_email, platform)`

---

<a id="tabel-sesocialquotas"></a>
### `sales_os.se_social_quotas`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `3`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `owner_key` | `text` | NO | - | PK |
| 2 | `extra_slots` | `integer` | NO | `0` | - |
| 3 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-sewasessions"></a>
### `sales_os.se_wa_sessions`
- **Baris:** `5` · **Ukuran:** `176 kB` · **Kolom:** `9`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `se_email` | `text` | NO | - | PK |
| 2 | `se_name` | `text` | NO | - | - |
| 3 | `tenant_id` | `text` | NO | `'pt-andara-rejo-makmur'::text` | - |
| 4 | `phone_number` | `text` | YES | - | - |
| 5 | `status` | `text` | NO | `'DISCONNECTED'::text` | - |
| 6 | `qr_data_url` | `text` | YES | - | - |
| 7 | `encrypted_creds` | `text` | YES | - | - |
| 8 | `last_connected_at` | `timestamp with time zone` | YES | - | - |
| 9 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `se_wa_sessions_phone_number_key`: `UNIQUE (phone_number)`

**Check Constraints:**
- `se_wa_sessions_status_check`: `CHECK ((status = ANY (ARRAY['DISCONNECTED'::text, 'QR_READY'::text, 'CONNECTING'::text, 'CONNECTED'::text])))`

**Indexes:**
- `se_wa_sessions_phone_number_key` (UNIQUE): `CREATE UNIQUE INDEX se_wa_sessions_phone_number_key ON sales_os.se_wa_sessions USING btree (phone_number)`

---

<a id="tabel-serverapprovals"></a>
### `sales_os.server_approvals`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `16`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `approval_type` | `text` | NO | - | - |
| 4 | `resource_type` | `text` | NO | - | - |
| 5 | `resource_id` | `text` | NO | - | - |
| 6 | `payload_json` | `jsonb` | NO | `'{}'::jsonb` | - |
| 7 | `requires_dual` | `boolean` | NO | `true` | - |
| 8 | `requested_by` | `text` | NO | - | - |
| 9 | `approver_1` | `text` | YES | - | - |
| 10 | `approved_1_at` | `timestamp with time zone` | YES | - | - |
| 11 | `approver_2` | `text` | YES | - | - |
| 12 | `approved_2_at` | `timestamp with time zone` | YES | - | - |
| 13 | `status` | `text` | NO | `'PENDING'::text` | - |
| 14 | `expires_at` | `timestamp with time zone` | NO | - | - |
| 15 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 16 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Check Constraints:**
- `server_approvals_status_check`: `CHECK ((status = ANY (ARRAY['PENDING'::text, 'APPROVED_1'::text, 'APPROVED'::text, 'REJECTED'::text, 'EXPIRED'::text])))`

**Indexes:**
- `idx_server_approvals_tenant_status`: `CREATE INDEX idx_server_approvals_tenant_status ON sales_os.server_approvals USING btree (tenant_id, status, expires_at)`

---

<a id="tabel-smartlinks"></a>
### `sales_os.smart_links`
- **Baris:** `23` · **Ukuran:** `64 kB` · **Kolom:** `12`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `short_code` | `text` | NO | - | - |
| 5 | `partner_role` | `text` | NO | `'CREATOR'::text` | - |
| 6 | `creator_code` | `text` | NO | - | - |
| 7 | `content_code` | `text` | YES | - | - |
| 8 | `persona_code` | `text` | YES | - | - |
| 9 | `target_url` | `text` | NO | - | - |
| 10 | `click_count` | `integer` | NO | `0` | - |
| 11 | `created_by` | `text` | YES | - | - |
| 12 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `smart_links_short_code_key`: `UNIQUE (short_code)`

**Indexes:**
- `idx_smart_links_tenant_project`: `CREATE INDEX idx_smart_links_tenant_project ON sales_os.smart_links USING btree (tenant_id, project_id, created_at DESC)`
- `smart_links_short_code_key` (UNIQUE): `CREATE UNIQUE INDEX smart_links_short_code_key ON sales_os.smart_links USING btree (short_code)`

---

<a id="tabel-sourcedocuments"></a>
### `sales_os.source_documents`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `13`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | `'andara_rejo_makmur'::text` | - |
| 3 | `project_id` | `text` | NO | `'the-park-sukoharjo'::text` | - |
| 4 | `doc_type` | `text` | NO | `'pricelist'::text` | - |
| 5 | `filename` | `text` | NO | - | - |
| 6 | `file_hash` | `text` | NO | - | - |
| 7 | `version` | `integer` | NO | `1` | - |
| 8 | `effective_at` | `timestamp with time zone` | NO | `now()` | - |
| 9 | `expiry_at` | `timestamp with time zone` | YES | - | - |
| 10 | `status` | `text` | NO | `'active'::text` | - |
| 11 | `extracted_markdown` | `text` | YES | - | - |
| 12 | `uploaded_by` | `text` | NO | - | - |
| 13 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-spkbdocuments"></a>
### `sales_os.spkb_documents`
- **Baris:** `1` · **Ukuran:** `64 kB` · **Kolom:** `27`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `lead_id` | `text` | NO | - | - |
| 5 | `spkb_number` | `text` | NO | - | - |
| 6 | `payload` | `jsonb` | NO | `'{}'::jsonb` | - |
| 7 | `created_by` | `text` | YES | - | - |
| 8 | `updated_by` | `text` | YES | - | - |
| 9 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 10 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 11 | `status` | `text` | NO | `'DRAFT'::text` | - |
| 12 | `issued_seq` | `bigint` | YES | - | - |
| 13 | `issued_at` | `timestamp with time zone` | YES | - | - |
| 14 | `issued_by` | `text` | YES | - | - |
| 15 | `cancelled_at` | `timestamp with time zone` | YES | - | - |
| 16 | `cancel_reason` | `text` | YES | - | - |
| 17 | `payment_method` | `text` | YES | - | - |
| 18 | `tenor_months` | `integer` | YES | - | - |
| 19 | `units_snapshot` | `jsonb` | NO | `'[]'::jsonb` | - |
| 20 | `price_snapshot_idr` | `bigint` | YES | - | - |
| 21 | `sales_in_house_email` | `text` | YES | - | - |
| 22 | `submitted_at` | `timestamp with time zone` | YES | - | - |
| 23 | `submitted_by` | `text` | YES | - | - |
| 24 | `approved_at` | `timestamp with time zone` | YES | - | - |
| 25 | `approved_by` | `text` | YES | - | - |
| 26 | `rejected_at` | `timestamp with time zone` | YES | - | - |
| 27 | `reject_reason` | `text` | YES | - | - |

**Unique Constraints:**
- `spkb_documents_tenant_id_lead_id_key`: `UNIQUE (tenant_id, lead_id)`

**Indexes:**
- `spkb_documents_tenant_id_lead_id_key` (UNIQUE): `CREATE UNIQUE INDEX spkb_documents_tenant_id_lead_id_key ON sales_os.spkb_documents USING btree (tenant_id, lead_id)`
- `ux_spkb_documents_number` (UNIQUE): `CREATE UNIQUE INDEX ux_spkb_documents_number ON sales_os.spkb_documents USING btree (tenant_id, spkb_number) WHERE (status = 'ISSUED'::text)`

---

<a id="tabel-spkbnumbercounters"></a>
### `sales_os.spkb_number_counters`
- **Baris:** `1` · **Ukuran:** `32 kB` · **Kolom:** `3`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `tenant_id` | `text` | NO | - | PK |
| 2 | `last_seq` | `bigint` | NO | `0` | - |
| 3 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-spkbpaymentmarks"></a>
### `sales_os.spkb_payment_marks`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `lead_id` | `text` | NO | - | - |
| 4 | `stage_key` | `text` | NO | - | - |
| 5 | `paid` | `boolean` | NO | `false` | - |
| 6 | `paid_at` | `date` | YES | - | - |
| 7 | `amount_idr` | `bigint` | YES | - | - |
| 8 | `note` | `text` | NO | `''::text` | - |
| 9 | `updated_by` | `text` | YES | - | - |
| 10 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `spkb_payment_marks_tenant_id_lead_id_stage_key_key`: `UNIQUE (tenant_id, lead_id, stage_key)`

**Indexes:**
- `spkb_payment_marks_tenant_id_lead_id_stage_key_key` (UNIQUE): `CREATE UNIQUE INDEX spkb_payment_marks_tenant_id_lead_id_stage_key_key ON sales_os.spkb_payment_marks USING btree (tenant_id, lead_id, stage_key)`

---

<a id="tabel-spkbsettings"></a>
### `sales_os.spkb_settings`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `4`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `tenant_id` | `text` | NO | - | PK |
| 2 | `payload` | `jsonb` | NO | `'{}'::jsonb` | - |
| 3 | `updated_by` | `text` | YES | - | - |
| 4 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-tenantaicwallets"></a>
### `sales_os.tenant_aic_wallets`
- **Baris:** `1` · **Ukuran:** `32 kB` · **Kolom:** `8`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `tenant_id` | `text` | NO | - | PK |
| 2 | `plan_code` | `text` | NO | `'platinum'::text` | - |
| 3 | `total_aic_granted` | `integer` | NO | `5000` | - |
| 4 | `balance_aic` | `integer` | NO | `5000` | - |
| 5 | `reserved_aic` | `integer` | NO | `0` | - |
| 6 | `valid_until` | `timestamp with time zone` | NO | `(now() + '3 mons'::interval)` | - |
| 7 | `is_throttled` | `boolean` | NO | `false` | - |
| 8 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-tenantbankpreferences"></a>
### `sales_os.tenant_bank_preferences`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `4`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `tenant_id` | `text` | NO | - | PK |
| 2 | `bank_id` | `uuid` | NO | - | PK · FK -> banks.id |
| 3 | `is_favorite` | `boolean` | NO | `true` | - |
| 4 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `tenant_bank_preferences_bank_id_fkey`: (`bank_id`) → `banks`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

---

<a id="tabel-tenantbranding"></a>
### `sales_os.tenant_branding`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `7`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `tenant_id` | `text` | NO | - | PK |
| 2 | `display_name` | `text` | NO | `''::text` | - |
| 3 | `logo_url` | `text` | NO | `''::text` | - |
| 4 | `accent_color` | `text` | NO | `'#B45309'::text` | - |
| 5 | `support_phone` | `text` | NO | `''::text` | - |
| 6 | `updated_by` | `text` | YES | - | - |
| 7 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

---

<a id="tabel-tenantdocumenttemplates"></a>
### `sales_os.tenant_document_templates`
- **Baris:** `1` · **Ukuran:** `48 kB` · **Kolom:** `11`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `template_code` | `text` | NO | - | - |
| 4 | `template_name` | `text` | NO | - | - |
| 5 | `trigger_event` | `text` | NO | `'booking_document_issued'::text` | - |
| 6 | `header_config` | `jsonb` | NO | `'{}'::jsonb` | - |
| 7 | `fields_config` | `jsonb` | NO | `'[]'::jsonb` | - |
| 8 | `is_active` | `boolean` | NO | `true` | - |
| 9 | `updated_by` | `text` | YES | - | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 11 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `tenant_document_templates_tenant_id_template_code_key`: `UNIQUE (tenant_id, template_code)`

**Indexes:**
- `tenant_document_templates_tenant_id_template_code_key` (UNIQUE): `CREATE UNIQUE INDEX tenant_document_templates_tenant_id_template_code_key ON sales_os.tenant_document_templates USING btree (tenant_id, template_code)`

---

<a id="tabel-tenantkprdocumenttypes"></a>
### `sales_os.tenant_kpr_document_types`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `6`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `doc_type` | `text` | NO | - | - |
| 4 | `label` | `text` | NO | `''::text` | - |
| 5 | `is_kpr_doc` | `boolean` | NO | `true` | - |
| 6 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `tenant_kpr_document_types_tenant_id_doc_type_key`: `UNIQUE (tenant_id, doc_type)`

**Indexes:**
- `tenant_kpr_document_types_tenant_id_doc_type_key` (UNIQUE): `CREATE UNIQUE INDEX tenant_kpr_document_types_tenant_id_doc_type_key ON sales_os.tenant_kpr_document_types USING btree (tenant_id, doc_type)`

---

<a id="tabel-tenantmilestonemap"></a>
### `sales_os.tenant_milestone_map`
- **Baris:** `10` · **Ukuran:** `48 kB` · **Kolom:** `8`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `tenant_stage` | `text` | NO | - | - |
| 4 | `stage_label` | `text` | NO | `''::text` | - |
| 5 | `canonical_milestone` | `text` | NO | - | - |
| 6 | `display_order` | `integer` | NO | `0` | - |
| 7 | `updated_by` | `text` | YES | - | - |
| 8 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `tenant_milestone_map_tenant_id_tenant_stage_key`: `UNIQUE (tenant_id, tenant_stage)`

**Check Constraints:**
- `tenant_milestone_map_canonical_milestone_check`: `CHECK ((canonical_milestone = ANY (ARRAY['pra_booking'::text, 'booking'::text, 'proses_dp_kpr'::text, 'akad_lunas'::text, 'batal'::text])))`

**Indexes:**
- `tenant_milestone_map_tenant_id_tenant_stage_key` (UNIQUE): `CREATE UNIQUE INDEX tenant_milestone_map_tenant_id_tenant_stage_key ON sales_os.tenant_milestone_map USING btree (tenant_id, tenant_stage)`

---

<a id="tabel-tenantpaymentrules"></a>
### `sales_os.tenant_payment_rules`
- **Baris:** `4` · **Ukuran:** `48 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `payment_method` | `text` | NO | - | - |
| 4 | `rule_name` | `text` | NO | `''::text` | - |
| 5 | `schedule_items` | `jsonb` | NO | `'[]'::jsonb` | - |
| 6 | `reminder_days_before` | `integer[]` | NO | `ARRAY[7, 3, 1]` | - |
| 7 | `is_active` | `boolean` | NO | `true` | - |
| 8 | `updated_by` | `text` | YES | - | - |
| 9 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 10 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `tenant_payment_rules_tenant_id_payment_method_key`: `UNIQUE (tenant_id, payment_method)`

**Indexes:**
- `tenant_payment_rules_tenant_id_payment_method_key` (UNIQUE): `CREATE UNIQUE INDEX tenant_payment_rules_tenant_id_payment_method_key ON sales_os.tenant_payment_rules USING btree (tenant_id, payment_method)`

---

<a id="tabel-tenantworkspaceitems"></a>
### `sales_os.tenant_workspace_items`
- **Baris:** `2` · **Ukuran:** `48 kB` · **Kolom:** `11`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | `'the-park-sukoharjo'::text` | - |
| 4 | `module_key` | `text` | NO | - | - |
| 5 | `title` | `text` | NO | - | - |
| 6 | `status` | `text` | NO | `'ACTIVE'::text` | - |
| 7 | `ref_id` | `text` | YES | - | - |
| 8 | `payload` | `jsonb` | NO | `'{}'::jsonb` | - |
| 9 | `created_by` | `text` | NO | - | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 11 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Indexes:**
- `idx_workspace_items_tenant_mod`: `CREATE INDEX idx_workspace_items_tenant_mod ON sales_os.tenant_workspace_items USING btree (tenant_id, project_id, module_key, created_at DESC)`

---

<a id="tabel-tenants"></a>
### `sales_os.tenants`
- **Baris:** `2` · **Ukuran:** `32 kB` · **Kolom:** `15`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `tenant_id` | `text` | NO | - | PK |
| 2 | `company_name` | `text` | NO | - | - |
| 3 | `plan_code` | `text` | NO | `'platinum'::text` | - |
| 4 | `status` | `text` | NO | `'ACTIVE'::text` | - |
| 5 | `owner_email` | `text` | NO | - | - |
| 6 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 7 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 8 | `plan_expires_at` | `timestamp with time zone` | YES | `(now() + '90 days'::interval)` | - |
| 9 | `tax_npwp` | `text` | NO | `''::text` | - |
| 10 | `is_trial` | `boolean` | NO | `false` | - |
| 11 | `auto_renew` | `boolean` | NO | `true` | - |
| 12 | `cancel_requested_at` | `timestamp with time zone` | YES | - | - |
| 13 | `cancel_reason_code` | `text` | YES | - | - |
| 14 | `cancel_reason_note` | `text` | YES | - | - |
| 15 | `extra_user_seats` | `integer` | NO | `0` | - |

**Check Constraints:**
- `tenants_plan_code_check`: `CHECK ((plan_code = ANY (ARRAY['gold'::text, 'platinum'::text, 'diamond'::text])))`
- `tenants_status_check`: `CHECK ((status = ANY (ARRAY['TRIAL'::text, 'ACTIVE'::text, 'SUSPENDED'::text])))`

---

<a id="tabel-truthconflicts"></a>
### `sales_os.truth_conflicts`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `14`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `document_id` | `uuid` | YES | - | FK -> source_documents.id |
| 5 | `unit_code` | `text` | YES | - | - |
| 6 | `fact_key` | `text` | NO | - | - |
| 7 | `old_value` | `text` | YES | - | - |
| 8 | `new_value` | `text` | NO | - | - |
| 9 | `question_for_pic` | `text` | NO | - | - |
| 10 | `status` | `text` | NO | `'open'::text` | - |
| 11 | `resolved_by` | `text` | YES | - | - |
| 12 | `resolution_note` | `text` | YES | - | - |
| 13 | `resolved_at` | `timestamp with time zone` | YES | - | - |
| 14 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `truth_conflicts_document_id_fkey`: (`document_id`) → `source_documents`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `SET NULL`

---

<a id="tabel-unitquotes"></a>
### `sales_os.unit_quotes`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `19`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `quote_no` | `text` | NO | - | - |
| 3 | `tenant_id` | `text` | NO | `'andara_rejo_makmur'::text` | - |
| 4 | `project_id` | `text` | NO | `'the-park-sukoharjo'::text` | - |
| 5 | `unit_id` | `uuid` | NO | - | FK -> project_units.id |
| 6 | `lead_id` | `text` | YES | - | - |
| 7 | `scheme` | `text` | NO | - | - |
| 8 | `unit_price` | `bigint` | NO | - | - |
| 9 | `dp_percent` | `numeric(5,2)` | NO | `0` | - |
| 10 | `dp_amount` | `bigint` | NO | `0` | - |
| 11 | `principal_amount` | `bigint` | NO | `0` | - |
| 12 | `tenor_months` | `integer` | NO | `0` | - |
| 13 | `interest_rate_annual` | `numeric(5,2)` | NO | `0` | - |
| 14 | `monthly_installment` | `bigint` | NO | `0` | - |
| 15 | `unknown_components` | `jsonb` | NO | `'[]'::jsonb` | - |
| 16 | `breakdown_json` | `jsonb` | NO | `'{}'::jsonb` | - |
| 17 | `expires_at` | `timestamp with time zone` | NO | - | - |
| 18 | `created_by` | `text` | NO | - | - |
| 19 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `unit_quotes_unit_id_fkey`: (`unit_id`) → `project_units`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `unit_quotes_quote_no_key`: `UNIQUE (quote_no)`

**Indexes:**
- `unit_quotes_quote_no_key` (UNIQUE): `CREATE UNIQUE INDEX unit_quotes_quote_no_key ON sales_os.unit_quotes USING btree (quote_no)`

---

<a id="tabel-unitstatuslogs"></a>
### `sales_os.unit_status_logs`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `10`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `unit_id` | `uuid` | NO | - | FK -> project_units.id |
| 3 | `tenant_id` | `text` | NO | - | - |
| 4 | `from_status` | `text` | NO | - | - |
| 5 | `to_status` | `text` | NO | - | - |
| 6 | `actor_email` | `text` | NO | - | - |
| 7 | `actor_role` | `text` | NO | - | - |
| 8 | `reason` | `text` | YES | - | - |
| 9 | `lead_id` | `text` | YES | - | - |
| 10 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `unit_status_logs_unit_id_fkey`: (`unit_id`) → `project_units`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

---

<a id="tabel-usersessions"></a>
### `sales_os.user_sessions`
- **Baris:** `405` · **Ukuran:** `264 kB` · **Kolom:** `8`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `user_id` | `uuid` | NO | - | FK -> app_users.id |
| 3 | `token_hash` | `text` | NO | - | - |
| 4 | `expires_at` | `timestamp with time zone` | NO | - | - |
| 5 | `revoked_at` | `timestamp with time zone` | YES | - | - |
| 6 | `user_agent` | `text` | YES | - | - |
| 7 | `ip_address` | `text` | YES | - | - |
| 8 | `created_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `user_sessions_user_id_fkey`: (`user_id`) → `app_users`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `CASCADE`

**Unique Constraints:**
- `user_sessions_token_hash_key`: `UNIQUE (token_hash)`

**Indexes:**
- `user_sessions_token_hash_key` (UNIQUE): `CREATE UNIQUE INDEX user_sessions_token_hash_key ON sales_os.user_sessions USING btree (token_hash)`

---

<a id="tabel-vaultdocuments"></a>
### `sales_os.vault_documents`
- **Baris:** `3` · **Ukuran:** `5264 kB` · **Kolom:** `22`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | - | - |
| 3 | `project_id` | `text` | NO | - | - |
| 4 | `lead_id` | `uuid` | YES | - | FK -> pipeline_leads.id |
| 5 | `owner_se_email` | `text` | NO | - | - |
| 6 | `lead_name` | `text` | NO | - | - |
| 7 | `unit_interest` | `text` | NO | `''::text` | - |
| 8 | `doc_type` | `text` | NO | - | - |
| 9 | `file_name` | `text` | NO | - | - |
| 10 | `file_size` | `text` | NO | `'1.0 MB'::text` | - |
| 11 | `status` | `text` | NO | `'PERLU_REVIEW'::text` | - |
| 12 | `reviewed_by` | `text` | YES | - | - |
| 13 | `review_notes` | `text` | YES | - | - |
| 14 | `access_granted_banks` | `jsonb` | NO | `'[]'::jsonb` | - |
| 15 | `expires_at` | `date` | NO | `((CURRENT_DATE + '30 days'::interval))::date` | - |
| 16 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 17 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |
| 18 | `file_data_url` | `text` | YES | - | - |
| 19 | `mime_type` | `text` | YES | - | - |
| 20 | `consumer_ref` | `text` | YES | - | - |
| 21 | `payment_method` | `text` | YES | - | - |
| 22 | `warranty_expires_at` | `date` | YES | - | - |

**Foreign Keys:**
- `vault_documents_lead_id_fkey`: (`lead_id`) → `pipeline_leads`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `SET NULL`

**Indexes:**
- `idx_vault_docs_lead`: `CREATE INDEX idx_vault_docs_lead ON sales_os.vault_documents USING btree (lead_id)`
- `idx_vault_docs_tenant_project`: `CREATE INDEX idx_vault_docs_tenant_project ON sales_os.vault_documents USING btree (tenant_id, project_id, created_at DESC)`

---

<a id="tabel-wacadencetemplates"></a>
### `sales_os.wa_cadence_templates`
- **Baris:** `5` · **Ukuran:** `48 kB` · **Kolom:** `13`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | `'andara_rejo_makmur'::text` | - |
| 3 | `project_id` | `text` | NO | `'the-park-sukoharjo'::text` | - |
| 4 | `step_code` | `text` | NO | - | - |
| 5 | `step_order` | `integer` | NO | - | - |
| 6 | `step_label` | `text` | NO | - | - |
| 7 | `delay_hours` | `numeric(8,2)` | NO | `24` | - |
| 8 | `step_goal` | `text` | NO | - | - |
| 9 | `auto_send` | `boolean` | NO | `true` | - |
| 10 | `is_active` | `boolean` | NO | `true` | - |
| 11 | `updated_by` | `text` | YES | - | - |
| 12 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 13 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `wa_cadence_templates_tenant_id_project_id_step_code_key`: `UNIQUE (tenant_id, project_id, step_code)`

**Indexes:**
- `wa_cadence_templates_tenant_id_project_id_step_code_key` (UNIQUE): `CREATE UNIQUE INDEX wa_cadence_templates_tenant_id_project_id_step_code_key ON sales_os.wa_cadence_templates USING btree (tenant_id, project_id, step_code)`

---

<a id="tabel-wacontactmetrics"></a>
### `sales_os.wa_contact_metrics`
- **Baris:** `66` · **Ukuran:** `88 kB` · **Kolom:** `13`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `se_email` | `text` | NO | - | - |
| 3 | `contact_phone` | `text` | NO | - | - |
| 4 | `contact_name` | `text` | NO | `''::text` | - |
| 5 | `inbound_count` | `integer` | NO | `0` | - |
| 6 | `outbound_count` | `integer` | NO | `0` | - |
| 7 | `first_inbound_at` | `timestamp with time zone` | NO | `now()` | - |
| 8 | `last_inbound_at` | `timestamp with time zone` | NO | `now()` | - |
| 9 | `first_reply_at` | `timestamp with time zone` | YES | - | - |
| 10 | `response_time_seconds` | `integer` | YES | - | - |
| 11 | `sla_met` | `boolean` | YES | - | - |
| 12 | `linked_lead_id` | `uuid` | YES | - | FK -> pipeline_leads.id |
| 13 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Foreign Keys:**
- `wa_contact_metrics_linked_lead_id_fkey`: (`linked_lead_id`) → `pipeline_leads`(`id`) · ON UPDATE `NO ACTION` · ON DELETE `SET NULL`

**Unique Constraints:**
- `wa_contact_metrics_se_email_contact_phone_key`: `UNIQUE (se_email, contact_phone)`

**Indexes:**
- `wa_contact_metrics_se_email_contact_phone_key` (UNIQUE): `CREATE UNIQUE INDEX wa_contact_metrics_se_email_contact_phone_key ON sales_os.wa_contact_metrics USING btree (se_email, contact_phone)`

---

<a id="tabel-waconversationturns"></a>
### `sales_os.wa_conversation_turns`
- **Baris:** `399` · **Ukuran:** `312 kB` · **Kolom:** `8`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `bigint` | NO | `nextval('sales_os.wa_conversation_turns_id_seq'::regclass)` | PK |
| 2 | `se_email` | `text` | NO | - | - |
| 3 | `contact_phone` | `text` | NO | - | - |
| 4 | `direction` | `text` | NO | - | - |
| 5 | `encrypted_text` | `text` | NO | - | - |
| 6 | `draft_similarity` | `real` | YES | - | - |
| 7 | `sent_at` | `timestamp with time zone` | NO | `now()` | - |
| 8 | `expires_at` | `timestamp with time zone` | NO | `(now() + '30 days'::interval)` | - |

**Check Constraints:**
- `wa_conversation_turns_direction_check`: `CHECK ((direction = ANY (ARRAY['customer'::text, 'sales'::text])))`

**Indexes:**
- `idx_wa_turns_contact`: `CREATE INDEX idx_wa_turns_contact ON sales_os.wa_conversation_turns USING btree (se_email, contact_phone, sent_at DESC)`

---

<a id="tabel-wainboundtempbuffer"></a>
### `sales_os.wa_inbound_temp_buffer`
- **Baris:** `0` · **Ukuran:** `96 kB` · **Kolom:** `7`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `se_email` | `text` | NO | - | - |
| 3 | `contact_phone` | `text` | NO | - | - |
| 4 | `contact_name` | `text` | NO | `''::text` | - |
| 5 | `encrypted_text` | `text` | NO | - | - |
| 6 | `received_at` | `timestamp with time zone` | NO | `now()` | - |
| 7 | `expires_at` | `timestamp with time zone` | NO | `(now() + '24:00:00'::interval)` | - |

---

<a id="tabel-wanurturejobs"></a>
### `sales_os.wa_nurture_jobs`
- **Baris:** `25` · **Ukuran:** `104 kB` · **Kolom:** `16`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `tenant_id` | `text` | NO | `'andara_rejo_makmur'::text` | - |
| 3 | `project_id` | `text` | NO | `'the-park-sukoharjo'::text` | - |
| 4 | `lead_id` | `uuid` | NO | - | - |
| 5 | `se_email` | `text` | NO | - | - |
| 6 | `step_code` | `text` | NO | - | - |
| 7 | `step_order` | `integer` | NO | `1` | - |
| 8 | `scheduled_at` | `timestamp with time zone` | NO | - | - |
| 9 | `draft_message` | `text` | NO | `''::text` | - |
| 10 | `is_edited_by_se` | `boolean` | NO | `false` | - |
| 11 | `ai_model` | `text` | YES | - | - |
| 12 | `status` | `text` | NO | `'SCHEDULED'::text` | - |
| 13 | `sent_at` | `timestamp with time zone` | YES | - | - |
| 14 | `error_message` | `text` | YES | - | - |
| 15 | `created_at` | `timestamp with time zone` | NO | `now()` | - |
| 16 | `updated_at` | `timestamp with time zone` | NO | `now()` | - |

**Unique Constraints:**
- `wa_nurture_jobs_lead_id_step_code_key`: `UNIQUE (lead_id, step_code)`

**Indexes:**
- `wa_nurture_jobs_lead_id_step_code_key` (UNIQUE): `CREATE UNIQUE INDEX wa_nurture_jobs_lead_id_step_code_key ON sales_os.wa_nurture_jobs USING btree (lead_id, step_code)`

---

<a id="tabel-wasuppressionlist"></a>
### `sales_os.wa_suppression_list`
- **Baris:** `0` · **Ukuran:** `24 kB` · **Kolom:** `8`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| 2 | `phone_number` | `text` | NO | - | - |
| 3 | `lead_id` | `text` | YES | - | - |
| 4 | `lead_name` | `text` | YES | - | - |
| 5 | `reason` | `text` | NO | `'USER_OPT_OUT'::text` | - |
| 6 | `opted_out_at` | `timestamp with time zone` | NO | `now()` | - |
| 7 | `notes` | `text` | YES | - | - |
| 8 | `tenant_id` | `text` | NO | `'andara_rejo_makmur'::text` | - |

**Indexes:**
- `wa_suppression_list_tenant_phone_uidx` (UNIQUE): `CREATE UNIQUE INDEX wa_suppression_list_tenant_phone_uidx ON sales_os.wa_suppression_list USING btree (tenant_id, phone_number)`

---

<a id="tabel-webhookreplaynonces"></a>
### `sales_os.webhook_replay_nonces`
- **Baris:** `0` · **Ukuran:** `16 kB` · **Kolom:** `4`

| # | Kolom | Tipe Data | Null | Default | Key / Relasi |
|---|---|---|---|---|---|
| 1 | `provider` | `text` | NO | - | PK |
| 2 | `event_id` | `text` | NO | - | PK |
| 3 | `tenant_id` | `text` | YES | - | - |
| 4 | `received_at` | `timestamp with time zone` | NO | `now()` | - |

---

## 6. Checklist Integrasi CRUD untuk Project Lain

1. Pastikan koneksi memakai **SSH Tunnel** (port lokal mis. `15433` → `hades:127.0.0.1:5433`) jika project berada di luar server `hades`.
2. Disarankan membuat role PostgreSQL terpisah dengan hak akses minimal (`SELECT/INSERT/UPDATE/DELETE` hanya pada tabel yang dibutuhkan).
3. Selalu gunakan **parameterized query** (`$1, $2, ...`) untuk mencegah SQL injection.
4. Selalu filter & isi kolom `developer_id` pada tabel multi-tenant agar data antar developer tidak bocor.
5. Perhatikan kolom `Foreign Key`, `CHECK constraint`, dan `UNIQUE constraint` sebelum melakukan `INSERT`/`UPDATE`.
6. Untuk operasi yang melibatkan side-effect (notifikasi WA, sinkronisasi ERP, payment Midtrans, komisi/AIC ledger, audit log), prioritaskan memakai **REST API** `https://developerproperti.giivepro.com` daripada write langsung ke tabel.
7. Jangan commit kredensial (`DATABASE_URL`, password, SSH key) ke Git.
