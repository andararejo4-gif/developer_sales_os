export interface TabDetailGuide {
  title: string;
  summary: string;
  syncRule: string;
}

export const TAB_DETAIL_GUIDES: Record<string, TabDetailGuide> = {
  RISET_MATERI: {
    title: 'Riset & Materi — Strategi Pasar, Konten & Sales Kit',
    summary:
      'Mengelola riset kompetitor, STP, SWOT, skrip sanggahan (Objection Kit), pencocokan unit, persetujuan konten, atribusi, masa berlaku aset promo, video template, voiceover, Brand QA, Local SEO, dan CRO.',
    syncRule:
      'Rantai 1 (F06 → F16 & F24): setiap perubahan harga atau fakta unit di sistem otomatis menandai materi promo dan skrip sanggahan menjadi NEEDS_REVIEW agar SE & Marketing tidak memakai info lama.',
  },
  QUOTE_DISKON: {
    title: 'Round-Robin & Quote — Pembagian Lead Adil & Pengajuan Diskon',
    summary:
      'Mengatur rencana akuisisi & budget, penggabungan lead duplikat, kualifikasi BANT, aturan rotasi pembagian lead (Round-Robin), serta pengajuan diskon harga di atas/bawah floor price.',
    syncRule:
      'Rantai 2 (F46 ↔ F65): pembagian lead Round-Robin hanya mengirimkan prospek ke SE aktif yang sudah lulus sertifikasi produk di tenant yang sama, dan pengajuan diskon terhubung ke Meja Persetujuan SM/Direksi.',
  },
  IKLAN_QA: {
    title: 'Iklan & QA — Kampanye Berbayar, Retargeting & Pembinaan SE',
    summary:
      'Mengelola peluncuran iklan (Ad Launcher), optimasi bid & pacing anggaran, riset kata kunci pencarian, pengecualian retargeting bagi pembeli lama/opt-out, serta QA & coaching komunikasi SE.',
    syncRule:
      'Terhubung ke Digital Marketing, Bank Konten terverifikasi, status Booking/Opt-out Pipeline (agar pembeli yang sudah lunas/opt-out tidak dibombardir iklan), dan skor SLA tim.',
  },
  R4_OTOMASI: {
    title: 'Otomasi Lanjutan — Produksi Massal, Multi-Web & Reaktivasi Lead',
    summary:
      'Menjalankan variasi kreatif massal (Bulk Creative), sinkronisasi halaman publik multi-proyek, alokasi budget lintas proyek, kualifikasi panggilan suara, serta reaktivasi prospek lama secara berizin.',
    syncRule:
      'Terhubung ke seluruh proyek dalam tenant yang sama, menjaga isolasi data per proyek, dan menghormati status izin komunikasi (UU PDP) sebelum mengirim pesan reaktivasi.',
  },
  FINANCE_ENTERPRISE: {
    title: 'Finance & Ent. — Stok Portofolio, Rekonsiliasi, Forecast & Enterprise',
    summary:
      'Memantau kapasitas stok siap jual, rekonsiliasi pembayaran, penyelamatan closing macet, performa mitra, incrementality iklan, forecast omzet, BAST/DLP, sinkronisasi ERP, evaluasi agen AI, dan SSO/BYOK.',
    syncRule:
      'Terhubung ke data unit, Transaksi & Invoice, Keuangan/Direksi, konektor ERP internal, serta guardrail evaluasi prompt AI sebelum dipakai di produksi.',
  },
  HOLD_LEGAL: {
    title: 'Hold, KPR & Legal — Kunci Unit Sementara, Berkas KPR & PPJB/AJB/SHM',
    summary:
      'Mengelola penahanan sementara unit (Booking Hold), checklist kelengkapan berkas KPR sesuai profesi pembeli, dan pelacakan milestone legalitas PPJB, AJB, hingga SHM.',
    syncRule:
      'Rantai 3 (F75 → F76): saat pengajuan KPR di Portal Bank/Admin mencapai tahap AKAD_KREDIT, sistem otomatis membuat milestone legal PPJB/AJB/SHM untuk unit tersebut.',
  },
  COBROKE_DISPUTE: {
    title: 'Co-Broke & Dispute — Deal Broker Eksternal & Sengketa Komisi',
    summary:
      'Mencatat transaksi co-broke dengan broker eksternal serta menangani klaim atau sengketa komisi antar pihak secara transparan.',
    syncRule:
      'Rantai 4 (F81 ↔ Ledger): saat sengketa komisi dicatat untuk kode kreator/broker tertentu, sistem otomatis menahan (ON_HOLD) entri ledger komisi terkait hingga sengketa selesai.',
  },
  EVENT_B2B: {
    title: 'Event & B2B — Reminder Survei, Virtual Tour, Instansi & Open House',
    summary:
      'Mengatur pengingat kunjungan anti-spam, jadwal tur virtual, penawaran kolektif instansi/perusahaan B2B, dan manajemen acara Open House beserta check-in tamu.',
    syncRule:
      'Rantai 5 (F83 ↔ Pipeline): tamu yang melakukan Check-In / RSVP Open House otomatis dibuatkan data lead di Pipeline dan langsung dibagikan ke SE lewat Round-Robin.',
  },
  SERTIFIKASI_AUDIT: {
    title: 'Sertifikasi SE & Audit — Bukti Lapangan, Kelulusan SE & Jejak Audit',
    summary:
      'Mencatat bukti kunjungan lapangan (F63), kelulusan sertifikasi produk SE (F65), dan memantau jejak audit aktivitas bisnis (F93) per perusahaan.',
    syncRule:
      'Rantai 2 & 6 (F65 & F93): hanya SE berstatus CERTIFIED yang masuk antrean Round-Robin, dan seluruh aksi penting tercatat di Audit Log terisolasi tenant (tampil untuk IT, Admin, Direksi, Superadmin).',
  },
};

export interface ModuleDetailGuide {
  title: string;
  summary: string;
  connectedTo: string;
  howToUse: string;
}

export const MODULE_DETAIL_GUIDES: Record<string, ModuleDetailGuide> = {
  // 1. RISET & MATERI
  F10_COMPETITOR_WATCH: {
    title: 'Kompetitor Watch (Pemantau Harga & Listing Kompetitor)',
    summary:
      'Mencatat listing properti pesaing di sekitar proyek (luas tanah, bangunan, harga minta, dan status pembangunan) tanpa mencampurkan harga minta dengan harga transaksi nyata.',
    connectedTo: 'Terhubung ke strategi STP/SWOT, skrip sanggahan SE (Objection Kit), dan riset pasar proyek.',
    howToUse: 'Isi nama listing, URL sumber, LT/LB, dan harga kompetitor lalu klik Simpan & Cek Karantina.',
  },
  F08_STP_POSITIONING: {
    title: 'STP & Positioning (Segmentasi, Target & Posisi Produk)',
    summary:
      'Menetapkan segmen pembeli utama, target pasar, dan proposisi nilai proyek agar seluruh materi iklan dan komunikasi sales seragam.',
    connectedTo: 'Terhubung ke tim Digital Marketing, Content Calendar, dan review persetujuan SM/Direksi.',
    howToUse: 'Tentukan segmen, target pembeli, dan positioning utama proyek lalu ajukan untuk review.',
  },
  F09_SWOT_ACTION: {
    title: 'SWOT & Action Plan (Analisis Kekuatan & Rencana Tindak Lanjut)',
    summary:
      'Merangkum kekuatan, kelemahan, peluang, dan ancaman proyek menjadi rencana aksi konkret untuk tim lapangan dan pemasaran.',
    connectedTo: 'Terhubung ke dashboard SM, Playbook SE, dan evaluasi kampanye Digital Marketing.',
    howToUse: 'Catat poin SWOT dan langkah aksi prioritas, lalu simpan ke daftar kerja proyek.',
  },
  F16_OBJECTION_KIT: {
    title: 'Objection Kit (Skrip Sanggahan Keberatan Pembeli)',
    summary:
      'Menyimpan jawaban resmi untuk keberatan umum pembeli (misalnya harga, lokasi, legalitas, atau cicilan KPR).',
    connectedTo: 'Otomatis ditandai NEEDS_REVIEW (Rantai 1) bila ada perubahan harga/fakta unit agar SE tidak memakai skrip lama.',
    howToUse: 'Masukkan kategori keberatan dan jawaban resmi yang disetujui untuk dipakai SE saat follow-up.',
  },
  F17_UNIT_MATCH: {
    title: 'Unit Match (Pencocokan Unit untuk Kebutuhan Pembeli)',
    summary:
      'Membantu mencocokkan kriteria pembeli (budget, skema bayar, LT/LB) dengan stok unit yang masih tersedia.',
    connectedTo: 'Terhubung langsung ke stok unit proyek dan Pipeline Lead SE.',
    howToUse: 'Pilih kriteria kebutuhan pembeli untuk melihat atau mencatat rekomendasi unit yang paling sesuai.',
  },
  F22_CONTENT_APPROVAL: {
    title: 'Approval Konten (Persetujuan Materi Promosi)',
    summary:
      'Antrean persetujuan materi promosi sebelum dipublikasikan agar bebas klaim palsu, salah harga, atau duplikasi.',
    connectedTo: 'Terhubung ke Bank Konten, Kalender Konten, dan Zernio Social Publishing.',
    howToUse: 'Ajukan atau tinjau materi konten dengan status APPROVED/NEEDS_REVIEW sebelum jadwal tayang.',
  },
  F23_CONTENT_ATTRIBUTION: {
    title: 'Atribusi Konten (Pelacakan Konten Penghasil Lead)',
    summary:
      'Melacak konten atau kampanye mana yang benar-benar menghasilkan prospek dan closing.',
    connectedTo: 'Terhubung ke Smart Link (/c/:code), Pipeline Leads, dan laporan performa Digital Marketing.',
    howToUse: 'Catat atau tinjau kode konten dan sumber atribusi untuk mengukur efektivitas tiap materi.',
  },
  F24_ASSET_RIGHTS: {
    title: 'Masa Berlaku Aset (Lisensi & Masa Aktif Materi Promo)',
    summary:
      'Mengontrol tanggal kedaluwarsa promo, brosur, atau lisensi aset visual agar materi usang tidak terus dipakai.',
    connectedTo: 'Otomatis ditandai NEEDS_REVIEW (Rantai 1) saat data harga/fakta proyek diperbarui.',
    howToUse: 'Catat aset promo beserta masa berlakunya untuk mencegah penggunaan materi kadaluarsa.',
  },
  F26_VIDEO_TEMPLATE: {
    title: 'Video Template (Templat Produksi Video Properti)',
    summary:
      'Menyimpan struktur adegan, hook, dan narasi standar untuk produksi video pendek promosi unit.',
    connectedTo: 'Terhubung ke Bank Konten, Kalender Konten, dan worker generasi media.',
    howToUse: 'Tentukan nama templat dan struktur slide/adegan video untuk dipakai tim konten.',
  },
  F28_VOICEOVER: {
    title: 'Voiceover & Localization (Narasi Suara Konten)',
    summary:
      'Mengelola naskah dan izin suara (voice consent) untuk video promosi dengan menjaga akurasi harga dan syarat.',
    connectedTo: 'Terhubung ke produksi konten video dan QA Brand sebelum publish.',
    howToUse: 'Masukkan judul voiceover dan pastikan izin suara serta akurasi harga sebelum menyimpan.',
  },
  F29_BRAND_QA: {
    title: 'Brand QA (Pemeriksaan Kualitas Merek & Visual)',
    summary:
      'Memeriksa kesesuaian logo, kontras warna, safe area, ejaan, dan kesesuaian harga pada aset kreatif.',
    connectedTo: 'Penolakan di Brand QA otomatis membuka status revisi (tidak auto-publish) di pipeline konten.',
    howToUse: 'Masukkan nama aset yang diaudit lalu jalankan pemeriksaan Brand QA.',
  },
  F34_LOCAL_SEO: {
    title: 'Local SEO & Profile (Optimasi Profil Bisnis Lokal)',
    summary:
      'Memantau konsistensi Nama, Alamat, Telepon (NAP), schema, dan verifikasi kepemilikan Google Business Profile proyek.',
    connectedTo: 'Terhubung ke visibilitas pencarian lokal proyek dan website publik.',
    howToUse: 'Masukkan nama profil bisnis proyek dan jalankan audit Local SEO.',
  },
  F35_CRO_EXPERIMENT: {
    title: 'CRO & Accessibility (Uji Konversi Halaman & Form)',
    summary:
      'Menguji dua varian formulir/landing page (A/B test) dengan aturan berhenti (stop rule) dan uji aksesibilitas.',
    connectedTo: 'Terhubung ke form lead website publik dan tingkat konversi prospek masuk.',
    howToUse: 'Isi nama eksperimen CRO dan jalankan pencatatan varian uji.',
  },

  // 2. ROUND-ROBIN & QUOTE
  F37_ACQUISITION_PLAN: {
    title: 'Akuisisi & Budget (Perencanaan Anggaran Akuisisi Lead)',
    summary:
      'Menyusun target lead, batas CPL (Cost per Lead), dan alokasi anggaran iklan per proyek.',
    connectedTo: 'Terhubung ke Digital Marketing, Ad Launcher, dan target penjualan SM.',
    howToUse: 'Masukkan rencana anggaran dan target akuisisi lalu simpan ke proyek.',
  },
  F44_DEDUP_MERGE: {
    title: 'Dedup & Merge (Deteksi & Penggabungan Lead Ganda)',
    summary:
      'Mendeteksi prospek dengan nomor WhatsApp/kontak sama agar tidak ditangani ganda oleh dua SE berbeda.',
    connectedTo: 'Terhubung langsung ke Pipeline Leads dan Lead Pool tim.',
    howToUse: 'Jalankan pengecekan duplikat atau gabungkan data lead ganda agar riwayat tetap rapi.',
  },
  F45_BANT_QUALIFICATION: {
    title: 'BANT Lead (Kualifikasi Budget, Authority, Need, Timeline)',
    summary:
      'Menilai kesiapan beli prospek berdasarkan skor BANT untuk memprioritaskan Hot Prospek.',
    connectedTo: 'Terhubung ke AI Lead Analyzer, Pipeline SE, dan laporan SM/Direksi.',
    howToUse: 'Catat atau perbarui evaluasi BANT lead untuk menentukan prioritas follow-up.',
  },
  F46_ROUND_ROBIN_RULE: {
    title: 'Aturan Round-Robin (Pembagian Lead Otomatis ke SE)',
    summary:
      'Mengatur giliran pembagian lead baru secara adil dan terisolasi per tenant/proyek.',
    connectedTo: 'Terhubung ke Sertifikasi SE (Rantai 2) dan RSVP Event Open House (Rantai 5): hanya SE aktif & tersertifikasi yang menerima giliran.',
    howToUse: 'Atur aturan rotasi atau kapasitas harian SE untuk pembagian lead otomatis.',
  },
  F70_DISCOUNT_APPROVAL: {
    title: 'Diskon & Margin (Pengajuan Diskon Harga & Floor Price)',
    summary:
      'Mengajukan persetujuan harga usulan/diskon unit dengan penjagaan floor price (harga batas bawah) di server.',
    connectedTo: 'Terhubung ke daftar Lead Pipeline, Meja Persetujuan SM/Direksi, dan penawaran unit.',
    howToUse: 'Pilih Lead/Pembeli dari dropdown (atau ketik Quote ID manual), isi harga usulan, lalu klik Ajukan Approval.',
  },

  // 3. IKLAN & QA
  F38_AD_LAUNCHER: {
    title: 'Ad Launcher (Peluncuran Kampanye Iklan Terkontrol)',
    summary:
      'Menyiapkan struktur kampanye iklan berbayar dengan guardrail anggaran dan fakta proyek terverifikasi.',
    connectedTo: 'Terhubung ke Digital Marketing, Bank Konten, dan pelacakan CPL.',
    howToUse: 'Isi parameter kampanye iklan dan simpan untuk meluncurkan atau mencatat rencana iklan.',
  },
  F39_BID_OPTIMIZER: {
    title: 'Bid & Pacing (Optimasi Tawaran & Laju Anggaran Iklan)',
    summary:
      'Mengawasi kecepatan serapan budget harian iklan agar tidak boros di awal bulan atau melampaui batas CPL.',
    connectedTo: 'Terhubung ke Ad Launcher dan laporan performa kampanye Digital Marketing.',
    howToUse: 'Catat penyesuaian bid atau batas pacing harian untuk menjaga efisiensi biaya iklan.',
  },
  F40_SEARCH_DEMAND: {
    title: 'Search Demand (Analisis Permintaan Kata Kunci Pencarian)',
    summary:
      'Menganalisis kata kunci pencarian properti berintensitas beli tinggi di area sekitar proyek.',
    connectedTo: 'Terhubung ke Local SEO, Ad Launcher, dan strategi konten.',
    howToUse: 'Masukkan klaster kata kunci pencarian yang dipantau untuk menyelaraskan materi iklan.',
  },
  F41_RETARGETING_SUPPRESSION: {
    title: 'Retargeting & Suppression (Pengecualian Iklan Pembeli Lama)',
    summary:
      'Mengecualikan pembeli yang sudah booking/lunas atau sudah opt-out dari target iklan retargeting agar budget tidak terbuang.',
    connectedTo: 'Terhubung ke status Booking/Net Sales di Pipeline dan kepatuhan UU PDP.',
    howToUse: 'Catat segmen atau daftar supresi yang harus dikecualikan dari iklan ulang.',
  },
  F53_QA_COACHING: {
    title: 'QA Coaching (Evaluasi Kualitas Komunikasi & Follow-up SE)',
    summary:
      'Menilai kualitas respons chat/telepon SE terhadap SOP Playbook untuk bahan pembinaan Team Leader & SM.',
    connectedTo: 'Terhubung ke kinerja SE, TL/SM, dan skor SLA respons.',
    howToUse: 'Catat hasil tinjauan QA dan rekomendasi coaching untuk anggota tim SE.',
  },

  // 4. R4 OTOMASI
  F30_BULK_CREATIVE: {
    title: 'Bulk Creative (Produksi Variasi Materi Kreatif Massal)',
    summary:
      'Menghasilkan beberapa variasi ukuran/format visual promosi sekaligus dari satu brief terverifikasi.',
    connectedTo: 'Terhubung ke Bank Konten, Brand QA, dan Kalender Konten.',
    howToUse: 'Tentukan nama batch kreatif dan jumlah variasi yang dibutuhkan lalu jalankan proses.',
  },
  F36_MULTI_WEB: {
    title: 'Multi-Web (Sinkronisasi Halaman Publik Multi-Proyek)',
    summary:
      'Mengelola sinkronisasi landing page publik untuk tiap proyek dalam satu tenant tanpa mencampur data antar proyek.',
    connectedTo: 'Terhubung ke Public Homepage (/site/:slug) dan data proyek/unit di DB.',
    howToUse: 'Pilih atau catat konfigurasi web proyek yang ingin disinkronkan.',
  },
  F42_PORTFOLIO_BUDGET: {
    title: 'Portofolio Budget (Alokasi Anggaran Lintas Proyek)',
    summary:
      'Mengatur pembagian anggaran marketing antar beberapa proyek dalam perusahaan developer yang sama.',
    connectedTo: 'Terhubung ke dashboard Direksi/SM dan laporan pengeluaran marketing.',
    howToUse: 'Masukkan alokasi budget antar proyek untuk memantau keseimbangan serapan dana.',
  },
  F54_VOICE_QUALIFIER: {
    title: 'Voice Qualifier (Kualifikasi Awal Panggilan Suara)',
    summary:
      'Mencatat ringkasan kualifikasi kebutuhan pembeli dari percakapan suara/telepon.',
    connectedTo: 'Terhubung ke Call Report SE dan pembaruan skor BANT Lead.',
    howToUse: 'Isi ringkasan hasil panggilan kualifikasi untuk memperbarui catatan prospek.',
  },
  F60_LIFECYCLE_REACTIVATION: {
    title: 'Reaktivasi (Follow-up Ulang Lead Dingin / Lama)',
    summary:
      'Menghubungi kembali prospek lama yang sempat tertunda dengan penawaran atau pembaruan stok terbaru secara berizin.',
    connectedTo: 'Terhubung ke Pipeline Leads (prospek non-opt-out) dan WA Baileys.',
    howToUse: 'Tentukan segmen lead lama dan pesan reaktivasi lalu jalankan pencatatan.',
  },

  // 5. FINANCE & ENTERPRISE
  F72_PORTFOLIO_INVENTORY: {
    title: 'Inventory Portofolio (Kontrol Stok Unit Siap Jual)',
    summary:
      'Membandingkan jumlah unit siap jual (sellable stock) dengan unit yang diajukan dalam rencana penjualan.',
    connectedTo: 'Terhubung ke tabel stok unit proyek dan dashboard SM/Direksi.',
    howToUse: 'Tambahkan catatan opsional lalu klik Jalankan untuk memvalidasi kapasitas stok proyek.',
  },
  F77_PAYMENT_RECON: {
    title: 'Payment Recon (Rekonsiliasi Pembayaran & Mutasi)',
    summary:
      'Mencocokkan referensi pembayaran masuk dengan verifikasi signature/rekening resmi perusahaan.',
    connectedTo: 'Terhubung ke Transaksi & Invoice, Keuangan/Admin, dan Audit Log.',
    howToUse: 'Klik Jalankan untuk mencatat pengecekan rekonsiliasi pembayaran pada proyek.',
  },
  F78_CLOSING_RESCUE: {
    title: 'Closing Rescue (Penanganan Hambatan Menjelang Akad/Closing)',
    summary:
      'Mencatat kendala kritis (misalnya SP3K kedaluwarsa atau berkas kurang) agar segera ditangani tim sebelum deal batal.',
    connectedTo: 'Terhubung ke Pantau Proses KPR Bank dan notifikasi SM/Admin.',
    howToUse: 'Masukkan catatan kendala closing lalu klik Jalankan untuk merekam tindakan penyelamatan.',
  },
  F84_PARTNER_PERF: {
    title: 'Partner Perf (Evaluasi Kinerja Mitra / KOL / Referral)',
    summary:
      'Mengukur rasio penjualan bersih dibanding biaya akuisisi dari mitra eksternal atau KOL.',
    connectedTo: 'Terhubung ke Portal Mitra/Referral/Clipper dan laporan komisi.',
    howToUse: 'Klik Jalankan untuk merekam evaluasi performa mitra pada periode berjalan.',
  },
  F87_INCREMENTALITY: {
    title: 'Incrementality (Uji Dampak Nyata Kampanye)',
    summary:
      'Mengukur kenaikan penjualan bersih (holdout lift) dari kampanye dibanding kelompok kontrol tanpa iklan.',
    connectedTo: 'Terhubung ke laporan efektivitas marketing dan evaluasi Direksi.',
    howToUse: 'Tambahkan catatan periode uji lalu klik Jalankan untuk mencatat hasil incrementality.',
  },
  F88_REVENUE_FORECAST: {
    title: 'Forecast Pendapatan (Proyeksi Omzet Penjualan)',
    summary:
      'Menghitung proyeksi pendapatan berdasarkan riwayat penjualan dan sisa stok unit tersedia.',
    connectedTo: 'Terhubung ke stok unit, target penjualan, dan dashboard Keuangan/Direksi.',
    howToUse: 'Klik Jalankan untuk menghasilkan ringkasan proyeksi pendapatan proyek.',
  },
  F89_BAST_DLP_REFERRAL: {
    title: 'BAST / DLP (Serah Terima Unit & Masa Pemeliharaan)',
    summary:
      'Mencatat status Berita Acara Serah Terima (BAST) dan masa pemeliharaan (DLP) yang terkonfirmasi pembeli/admin.',
    connectedTo: 'Terhubung ke unit terjual, tiket keluhan purna jual, dan program referral pembeli.',
    howToUse: 'Klik Jalankan untuk mencatat konfirmasi status BAST/DLP unit.',
  },
  F94_ERP_CONNECTORS: {
    title: 'ERP Sync (Konektor Sinkronisasi ke Sistem ERP)',
    summary:
      'Mengirim dan memantau sinkronisasi event penjualan ke sistem ERP internal (misalnya Accurate/Andara ERP) melalui API resmi.',
    connectedTo: 'Terhubung ke aktivitas penjualan dan webhook ERP perusahaan.',
    howToUse: 'Klik Jalankan untuk menguji/mencatat sinkronisasi konektor ERP.',
  },
  F95_AGENT_EVAL: {
    title: 'Agent Eval (Evaluasi Akurasi & Guardrail Agen AI)',
    summary:
      'Memastikan versi prompt AI lolos uji akurasi dan memiliki target rollback sebelum dipakai di produksi.',
    connectedTo: 'Terhubung ke AI Engine, IT Developer, dan Superadmin IT.',
    howToUse: 'Klik Jalankan untuk mencatat hasil evaluasi versi prompt agen AI.',
  },
  F96_ENTERPRISE_SSO: {
    title: 'SSO / BYOK (Keamanan Identitas Enterprise & Kunci Sendiri)',
    summary:
      'Mengelola kesiapan Single Sign-On (IdP) dan kepatuhan region/due-diligence enterprise untuk tenant.',
    connectedTo: 'Terhubung ke manajemen akses IT Developer dan keamanan akun organisasi.',
    howToUse: 'Klik Jalankan untuk memverifikasi dan mencatat status konfigurasi SSO/BYOK.',
  },

  // 6. HOLD, KPR & LEGAL
  F71_BOOKING_HOLD: {
    title: 'Booking Hold Unit (Kunci Sementara Unit Sebelum SPKB/DP)',
    summary:
      'Menahan status unit sementara agar tidak dipesan ganda oleh dua pembeli sekaligus sambil menunggu konfirmasi booking.',
    connectedTo: 'Terhubung ke Stok Unit proyek, Admin Sales, dan penerbitan SPKB.',
    howToUse: 'Pilih atau masukkan unit yang di-hold beserta durasi/batas waktunya.',
  },
  F73_KPR_CHECKLIST: {
    title: 'Checklist KPR (Kelengkapan Berkas KPR Berdasarkan Pekerjaan)',
    summary:
      'Menyusun daftar persyaratan dokumen KPR (Karyawan/Wiraswasta/Profesional) agar berkas lengkap sebelum dikirim ke bank.',
    connectedTo: 'Terhubung ke Dokumen Vault Pembeli, Pantau KPR Bank, dan Portal Bank/BPR.',
    howToUse: 'Klik Jalankan untuk memverifikasi kelengkapan standar checklist KPR pada proyek.',
  },
  F76_LEGAL_MILESTONE: {
    title: 'Legal PPJB / AJB / SHM (Tahapan Dokumen Legalitas Unit)',
    summary:
      'Melacak progres legalitas setelah booking/akad mulai dari PPJB, AJB, hingga balik nama SHM.',
    connectedTo: 'Otomatis terpicu (Rantai 3) saat aplikasi KPR mencapai tahap AKAD_KREDIT.',
    howToUse: 'Klik Jalankan untuk mencatat atau memperbarui milestone legalitas unit.',
  },

  // 7. CO-BROKE & DISPUTE
  F81_COMMISSION_DISPUTE: {
    title: 'Sengketa Komisi (Penahanan Otomatis Ledger Saat Dispute)',
    summary:
      'Mencatat klaim/sengketa komisi antar pihak (SE, mitra, atau co-broke) agar pencairan dana ditahan sementara hingga selesai.',
    connectedTo: 'Otomatis menahan (ON_HOLD) entri ledger komisi terkait (Rantai 4) dan tercatat di Audit Log.',
    howToUse: 'Isi judul sengketa, kode kreator/mitra, dan alasan sengketa lalu klik Simpan.',
  },

  // 8. EVENT & B2B
  F58_REMINDER_RESCHEDULE: {
    title: 'Reminder & No-Show (Pengingat Kunjungan & Penjadwalan Ulang)',
    summary:
      'Mengirim pengingat janji survei lokasi sesuai zona waktu dan mencegah spam jika pembeli sudah beberapa kali batal hadir.',
    connectedTo: 'Terhubung ke jadwal kunjungan Pipeline Leads dan persetujuan komunikasi pembeli.',
    howToUse: 'Masukkan Appointment ID lalu klik Kirim Reminder Berizin.',
  },
  F59_VIRTUAL_TOUR: {
    title: 'Virtual Tour (Koordinasi Tur Show Unit Jarak Jauh)',
    summary:
      'Menjadwalkan tur virtual proyek dengan host nyata dan izin perekaman yang jelas.',
    connectedTo: 'Terhubung ke jadwal janji temu SE dan calon pembeli luar kota.',
    howToUse: 'Masukkan nama host nyata lalu klik Jadwalkan Virtual Tour.',
  },
  F82_B2B_INSTITUTION: {
    title: 'Target Instansi B2B (Kerja Sama Korporasi & Instansi)',
    summary:
      'Mencatat instansi/perusahaan target penawaran kolektif (payroll/gathering) dengan izin lokasi terverifikasi dan tanpa panen data pribadi.',
    connectedTo: 'Terhubung ke Pipeline B2B, SM, dan jadwal Open House proyek.',
    howToUse: 'Klik Jalankan untuk mencatat target instansi B2B yang sudah terverifikasi izinnya.',
  },
  F83_OPEN_HOUSE_EVENT: {
    title: 'Acara Open House (Manajemen Event & Check-In Tamu)',
    summary:
      'Mengelola daftar acara Open House dan mencatat tamu yang melakukan check-in/RSVP di lokasi.',
    connectedTo: 'Tamu yang check-in lewat form RSVP otomatis masuk Pipeline Leads & dibagi via Round-Robin ke SE (Rantai 5).',
    howToUse: 'Simpan nama acara Open House, lalu gunakan form Check-In / RSVP di bawah untuk mendaftarkan tamu.',
  },

  // 9. SERTIFIKASI & AUDIT
  F63_FIELD_EVIDENCE: {
    title: 'Check-in Lapangan (Bukti Kunjungan & Aktivitas Lapangan SE)',
    summary:
      'Mencatat bukti check-in kunjungan lapangan atau survei proyek lengkap dengan konteks lokasi.',
    connectedTo: 'Terhubung ke Absen & GPS Lapangan SE serta pemantauan kinerja oleh SM.',
    howToUse: 'Isi detail kunjungan lapangan lalu simpan untuk merekam bukti aktivitas.',
  },
  F65_SE_CERTIFICATION: {
    title: 'Sertifikasi Produk SE (Uji Penguasaan Produk & Etika Sales)',
    summary:
      'Mencatat kelulusan role-play dan penguasaan fakta proyek bagi SE sebelum menerima lead otomatis.',
    connectedTo: 'Terhubung ke Aturan Round-Robin (Rantai 2): hanya SE berstatus CERTIFIED yang mendapat pembagian lead otomatis.',
    howToUse: 'Masukkan email SE dan nilai penguasaan fakta produk untuk mengaktifkan sertifikasi SE.',
  },
};
