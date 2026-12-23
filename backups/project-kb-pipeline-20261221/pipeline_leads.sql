--
-- PostgreSQL database dump
--

\restrict 4bVjZaC1CiLhHgskB76ku0Kw2FdfUZZ5wcwehDDk01rGbvuN908OfboYXvpfwR7

-- Dumped from database version 18.3
-- Dumped by pg_dump version 18.3

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: pipeline_leads; Type: TABLE; Schema: sales_os; Owner: postgres
--

CREATE TABLE sales_os.pipeline_leads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tenant_id text DEFAULT 'pt-andara-rejo-makmur'::text NOT NULL,
    project_id text DEFAULT 'proj-the-park-01'::text NOT NULL,
    owner_se_email text NOT NULL,
    owner_se_name text NOT NULL,
    full_name text NOT NULL,
    phone_wa text NOT NULL,
    domicile text DEFAULT ''::text NOT NULL,
    source text DEFAULT 'WhatsApp Inbound'::text NOT NULL,
    content_code text DEFAULT ''::text NOT NULL,
    opt_in boolean DEFAULT true NOT NULL,
    stage text DEFAULT 'NEW'::text NOT NULL,
    validity_status text DEFAULT 'VALID'::text NOT NULL,
    persona_code text DEFAULT 'P1'::text NOT NULL,
    persona_profile jsonb DEFAULT '{}'::jsonb NOT NULL,
    bant_b smallint DEFAULT 0 NOT NULL,
    bant_a smallint DEFAULT 0 NOT NULL,
    bant_n smallint DEFAULT 0 NOT NULL,
    bant_t smallint DEFAULT 0 NOT NULL,
    bant_total smallint DEFAULT 0 NOT NULL,
    grade text DEFAULT 'D'::text NOT NULL,
    cluster_interest text DEFAULT 'Nagoya'::text NOT NULL,
    unit_interest text DEFAULT 'Nagoya B.02 (LT 63/LB 75)'::text NOT NULL,
    unit_price_idr bigint DEFAULT 650000000 NOT NULL,
    payment_scheme text DEFAULT 'KPR'::text NOT NULL,
    appointment_at timestamp with time zone,
    visited_at timestamp with time zone,
    written_offer_sent boolean DEFAULT false NOT NULL,
    booking_fee_paid boolean DEFAULT false NOT NULL,
    dp_or_sp3k_verified boolean DEFAULT false NOT NULL,
    next_action text DEFAULT ''::text NOT NULL,
    next_action_date date,
    sales_notes text DEFAULT ''::text NOT NULL,
    lead_origin text DEFAULT 'MANUAL'::text NOT NULL,
    last_customer_message text DEFAULT ''::text NOT NULL,
    last_sales_message text DEFAULT ''::text NOT NULL,
    interaction_count integer DEFAULT 1 NOT NULL,
    lost_reason text,
    first_inbound_at timestamp with time zone,
    first_reply_at timestamp with time zone,
    response_time_seconds integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    wa_consent text DEFAULT 'PENDING'::text NOT NULL,
    wa_consent_updated_at timestamp with time zone,
    lead_quality text DEFAULT 'WARM'::text NOT NULL,
    spam_reason text DEFAULT ''::text NOT NULL,
    is_in_pool boolean DEFAULT false NOT NULL,
    pool_reason text DEFAULT ''::text NOT NULL,
    last_activity_at timestamp with time zone DEFAULT now(),
    creator_code text,
    assist_creator_code text,
    call_report jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT pipeline_leads_bant_a_check CHECK (((bant_a >= 0) AND (bant_a <= 3))),
    CONSTRAINT pipeline_leads_bant_b_check CHECK (((bant_b >= 0) AND (bant_b <= 3))),
    CONSTRAINT pipeline_leads_bant_n_check CHECK (((bant_n >= 0) AND (bant_n <= 3))),
    CONSTRAINT pipeline_leads_bant_t_check CHECK (((bant_t >= 0) AND (bant_t <= 3))),
    CONSTRAINT pipeline_leads_bant_total_check CHECK (((bant_total >= 0) AND (bant_total <= 12))),
    CONSTRAINT pipeline_leads_grade_check CHECK ((grade = ANY (ARRAY['A'::text, 'B'::text, 'C'::text, 'D'::text]))),
    CONSTRAINT pipeline_leads_stage_check CHECK ((stage = ANY (ARRAY['NEW'::text, 'CONTACTED'::text, 'QUALIFIED'::text, 'APPOINTMENT'::text, 'VISITED'::text, 'HOT_NEGOTIATION'::text, 'BOOKING'::text, 'DP_KPR_PROCESS'::text, 'PPJB_AKAD'::text, 'CLOSED_LOST'::text]))),
    CONSTRAINT pipeline_leads_validity_status_check CHECK ((validity_status = ANY (ARRAY['VALID'::text, 'PERLU_DILENGKAPI'::text, 'TIDAK_VALID'::text])))
);


ALTER TABLE sales_os.pipeline_leads OWNER TO postgres;

--
-- Data for Name: pipeline_leads; Type: TABLE DATA; Schema: sales_os; Owner: postgres
--

COPY sales_os.pipeline_leads (id, tenant_id, project_id, owner_se_email, owner_se_name, full_name, phone_wa, domicile, source, content_code, opt_in, stage, validity_status, persona_code, persona_profile, bant_b, bant_a, bant_n, bant_t, bant_total, grade, cluster_interest, unit_interest, unit_price_idr, payment_scheme, appointment_at, visited_at, written_offer_sent, booking_fee_paid, dp_or_sp3k_verified, next_action, next_action_date, sales_notes, lead_origin, last_customer_message, last_sales_message, interaction_count, lost_reason, first_inbound_at, first_reply_at, response_time_seconds, created_at, updated_at, wa_consent, wa_consent_updated_at, lead_quality, spam_reason, is_in_pool, pool_reason, last_activity_at, creator_code, assist_creator_code, call_report) FROM stdin;
7ff32088-c7c4-49e1-bca2-42acf7571607	pt-andara-rejo-makmur	proj-the-park-01	raka@andararejomakmur.co.id	Raka Pratama	Dr. Pak Andi Januar S.Pdi Phd	6287814925892	Plupuh, Sragen, Jawa Tengah	Walk-in Marketing Gallery	ADS-META-CTWA-01	t	NEW	VALID	P3	{"kanal": "Presentasi di RS/kampus (izin), LinkedIn, Instagram, grup profesi, referral sejawat.", "profil": "Usia 30–50 th. Dokter, perawat senior, apoteker, bidan (RSUD Ir. Soekarno, klinik), dosen/karyawan kampus (Univet Bantara, UMS, UIN RM Said). Penghasilan Rp18–50 jt/bln.", "motivasi": "Dekat tempat kerja (jam shift), aman saat pulang malam, ruang kerja/belajar di rumah, lingkungan berpendidikan.", "kekhawatiran": "Waktu terbatas untuk survei, rasionalitas spesifikasi, kepastian serah terima.", "unitDanSkema": "Nagoya A-series 95 m², Osaka A.01–A.05, Tokyo B.01–B.05; Gold/Diamond (kamar ke-4 untuk ruang kerja); KPR atau CT24.", "kondisiSaatIni": "Jadwal kerja padat/shift malam, membutuhkan hunian tenang dan aman dekat RS/kampus dengan ruang kerja di rumah.", "keunggulanPemicu": "#23 Diamond 4KT, #41–43 ruang meeting/kerja ringan, #57–61 keamanan & PJU, #64 smart lock, #70 concierge 24/7.", "pendekatanClosing": "Jadwal kunjungan fleksibel (malam/akhir pekan), kirim materi lengkap tertulis, data spesifikasi. Program korporat/instansi bila tersedia."}	1	3	1	3	8	B	Osaka	Osaka A.01 (Koridor Sudirman)	950000000	CASH_KERAS	\N	\N	f	f	f	Undang kunjungan dalam 7 hari, kirim simulasi KPR/cash tempo, ajak pasangan ikut hadir.	\N	Usia 30–50 th. Dokter, perawat senior, apoteker, bidan (RSUD Ir. Soekarno, klinik), dosen/karyawan kampus (Univet Bantara, UMS, UIN RM Said). Penghasilan Rp18–50 jt/bln.	MANUAL			1	\N	\N	\N	\N	2026-11-22 16:25:31.898367+07	2026-11-23 09:24:45.952136+07	PENDING	\N	WARM		f		2026-11-25 10:20:33.85444+07	\N	\N	{}
ff2e2bdc-515d-41d7-bb9f-b81b5eeaeca0	pt-andara-rejo-makmur	proj-the-park-01	raka@andararejomakmur.co.id	Raka Pratama	Alexander III	6285712006320	Sukoharjo / Solo Raya	WhatsApp Inbound (Baileys)	WA-INBOUND	t	APPOINTMENT	VALID	P1	{}	3	3	2	3	11	A	Osaka	Osaka A.01 (LT 66/LB 80 · Titanium 3KT)	775000000	CASH_KERAS	\N	\N	f	f	f	Balas candaan kopi dengan ringan lalu segera alihkan ke kepastian logistik: kirim pin lokasi, nama PIC gerbang, dan jam tiba agar tidak ada ruang 'besok jadi atau tidak'.	\N	apandi Modern dengan garasi dalam — layout aslinya jauh lebih terasa dibanding foto\n• Kawasan one-gate dengan akses RFID, CCTV 4K 24 jam, dan smart door lock di tiap unit\n• Clubhouse di Cluster Nagoya: kolam renang, gym, cafe, mini golf 9 hole, game station — tanpa biaya membership\n\nSatu hal yang saya jaga supaya ekspektasinya pas: ketersediaan Osaka A.01 (dan A.09) saya konfirmasi ulang ke tim pagi ini, karena unit di baris harga ini pergerakannya cepat. Kalau ternyata sudah di-booking, saya sudah siapkan 2–3 opsi lain di tipe dan range harga yang mirip, jadi Bapak/Ibu tetap punya pembanding di hari yang sama. Untuk cash keras prosesnya paling ringkas: booking fee resmi Rp5 juta ke rekening PT Andara Rejo Makmur, lalu jadwal pelunasan dan akad kita susun mengikuti kesiapan dana Bapak/Ibu.\n\nJadi besok jam 08.00 saya anggap fix ya, Bapak/Ibu 🙏 Satu pertanyaan biar saya siapkan penjelasan yang paling pas: rencananya datang sendiri dulu, atau bersama pasangan/keluarga yang ikut memutuskan? Kalau mau, saya kirimkan pin lokasi dan foto unitnya sekarang supaya perjalanan besok lebih lancar.\n[Pesan Masuk Terbaru (10.24.37)]: nanti dapet kopi ga nih min?? masa udah survey ga di kasih kopi	WA_BAILEYS	nanti dapet kopi ga nih min?? masa udah survey ga di kasih kopi		8	\N	2026-11-23 09:36:43.977+07	2026-11-23 10:03:33.916+07	1611	2026-11-23 09:37:06.557812+07	2026-11-23 10:24:48.136399+07	PENDING	\N	WARM		f		2026-11-25 10:20:33.85444+07	\N	\N	{}
5bb0f0e5-e7fc-4159-94f3-8fea5f60371e	pt-andara-rejo-makmur	proj-the-park-01	sm@andararejomakmur.co.id	Ferry Kurniawan	Aji	6288980961427	Sleman, Yogyakarta	Iklan TikTok / Reels	ADS-META-CTWA-01	t	CONTACTED	VALID	P2	{"kanal": "Canvassing ruko Jl. Jenderal Sudirman & pasar, referral, Facebook, WA, komunitas pengusaha/paguyuban, rekan bank prioritas.", "profil": "Usia 38–55 th. Pemilik toko/grosir, konveksi/batik, distributor, kontraktor, dealer, rumah makan di Sukoharjo/Solo Raya. Omzet besar, penghasilan Rp30–100 jt/bln.", "motivasi": "Status & kenyamanan, privasi, keamanan aset/keluarga, akses ke jalan utama untuk usaha, tempat menjamu relasi.", "customLabel": "Pengusaha Lokal (Cash / Cash Tempo)", "kekhawatiran": "Kredibilitas developer, legalitas, kualitas bangunan, nilai uang (harga cash vs tempo).", "unitDanSkema": "Osaka A.06/A.08/A.09 (koridor Sudirman), Tokyo B.07 (LT 125), Nagoya B.06/B.07 (LB 110); Diamond 4 KT 2 garasi; cash keras atau CT12/CT24.", "kondisiSaatIni": "Memiliki rumah atau ruko usaha, mencari hunian prestisius di koridor utama dengan garasi memadai dan privasi.", "keunggulanPemicu": "#12 Osaka koridor utama, #16–18 big lot/LB 110, #30 2 garasi, #41 ruang meeting, #73–81 spesifikasi, #95–96 legal & rekening perusahaan.", "pendekatanClosing": "Bicara angka: selisih cash keras vs tempo, spesifikasi teknis, dokumen legal. Ajak bertemu langsung manajemen/owner bila perlu."}	3	3	3	3	12	A	Tokyo	Tokyo B.07 (LT 125 · Diamond 4KT)	1090000000	CASH_KERAS	\N	\N	f	f	f	Siapkan satu lembar simulasi berdampingan: cash keras Rp1.090 juta vs cash tempo 12 dan 24 bulan, lengkap dengan selisih nominal dan total pengeluaran agar mudah dibandingkan.	\N	beliau pebisnis memiliki showroom mobil di kota solo. penghasilan bersih per bulan 1 milyar dan beliau sering untuk investasi rumah. beliau ingin pindah ke kota sukoharjo dan cluster tokyo b07. opsi pembyaran yg dia pilih adalah cash keras	MANUAL		Selamat sore, Bapak/Ibu Aji 🙏\n\nTerima kasih banyak atas waktu dan diskusi kita sebelumnya — senang sekali saya bisa ngobrol langsung soal rencana Bapak/Ibu pindah ke Sukoharjo. Saya catat poin-poin pentingnya: Bapak/Ibu mencari hunian prestisius di koridor utama, garasi lega untuk lebih dari satu mobil, privasi dan keamanan aset keluarga, sekaligus tetap nyaman dipakai menjamu relasi usaha. Untuk pembayarannya cash keras, betul begitu kan?\n\nDari catatan itu, unit yang paling pas tetap Tokyo B.07 — LT 125 m², tipe Diamond 4 kamar tidur dengan 2 garasi:\n• Konsep 2 lantai Japandi Modern dengan garasi dalam, jadi mobil tidak parkir di badan jalan\n• One-gate RFID + CCTV 4K 24 jam + smart door lock, privasi dan keamanan aset tetap terjaga\n• Clubhouse di Cluster Nagoya: kolam renang, gym, cafe, mini golf 9 hole, game station — tanpa biaya membership\n• Ada ruang meeting, enak dipakai saat menerima relasi atau kolega usaha\n\nUntuk angka, harga acuan unit ini cash keras Rp1.090 juta (KPR Rp1.145 juta), jadi selisihnya sekitar Rp55 juta lebih ringan dibanding jalur KPR. Saya siap siapkan hitungan berdampingan cash keras vs cash tempo 12/24 bulan supaya Bapak/Ibu bisa lihat selisihnya hitam di atas putih.\n\nKalau berkenan, hari Sabtu atau Minggu ini saya jadwalkan Bapak/Ibu lihat langsung unit dan clubhouse-nya — silakan ajak istri/keluarga sekalian agar semuanya nyaman. Untuk mengunci unit, booking fee resmi Rp5 juta ke rekening PT Andara Rejo Makmur, dan dokumen legalitas (SHM, PBG/IMB, izin) saya bawa saat pertemuan. Jam berapa biasanya Bapak/Ibu longgar?	3	\N	\N	2026-11-23 09:54:07.898+07	86	2026-11-23 09:52:42.035035+07	2026-11-23 09:55:12.811724+07	PENDING	\N	WARM		f		2026-11-25 10:20:33.85444+07	\N	\N	{}
\.


--
-- Name: pipeline_leads pipeline_leads_pkey; Type: CONSTRAINT; Schema: sales_os; Owner: postgres
--

ALTER TABLE ONLY sales_os.pipeline_leads
    ADD CONSTRAINT pipeline_leads_pkey PRIMARY KEY (id);


--
-- Name: pipeline_leads pipeline_leads_tenant_id_owner_se_email_phone_wa_key; Type: CONSTRAINT; Schema: sales_os; Owner: postgres
--

ALTER TABLE ONLY sales_os.pipeline_leads
    ADD CONSTRAINT pipeline_leads_tenant_id_owner_se_email_phone_wa_key UNIQUE (tenant_id, owner_se_email, phone_wa);


--
-- Name: idx_pipeline_leads_creator_code; Type: INDEX; Schema: sales_os; Owner: postgres
--

CREATE INDEX idx_pipeline_leads_creator_code ON sales_os.pipeline_leads USING btree (tenant_id, creator_code) WHERE (creator_code IS NOT NULL);


--
-- Name: idx_pipeline_leads_owner; Type: INDEX; Schema: sales_os; Owner: postgres
--

CREATE INDEX idx_pipeline_leads_owner ON sales_os.pipeline_leads USING btree (owner_se_email, created_at DESC);


--
-- Name: idx_pipeline_leads_stage; Type: INDEX; Schema: sales_os; Owner: postgres
--

CREATE INDEX idx_pipeline_leads_stage ON sales_os.pipeline_leads USING btree (stage, grade);


--
-- Name: pipeline_leads; Type: ROW SECURITY; Schema: sales_os; Owner: postgres
--

ALTER TABLE sales_os.pipeline_leads ENABLE ROW LEVEL SECURITY;

--
-- Name: pipeline_leads tenant_isolation_policy; Type: POLICY; Schema: sales_os; Owner: postgres
--

CREATE POLICY tenant_isolation_policy ON sales_os.pipeline_leads USING (((NULLIF(current_setting('app.current_tenant_id'::text, true), ''::text) IS NOT NULL) AND (NULLIF(current_setting('app.current_tenant_id'::text, true), ''::text) = tenant_id))) WITH CHECK (((NULLIF(current_setting('app.current_tenant_id'::text, true), ''::text) IS NOT NULL) AND (NULLIF(current_setting('app.current_tenant_id'::text, true), ''::text) = tenant_id)));


--
-- PostgreSQL database dump complete
--

\unrestrict 4bVjZaC1CiLhHgskB76ku0Kw2FdfUZZ5wcwehDDk01rGbvuN908OfboYXvpfwR7

