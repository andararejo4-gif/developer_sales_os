// =====================================================================
// BANK TEKS RESMI CAROUSEL & POSTER - boleh disunting tanpa menyentuh logika.
// Aturan: netral & mengundang, tanpa angka/klaim, tiap baris maks 21 huruf.
// Tips TOFU = saran umum memilih rumah, BUKAN klaim produk.
// =====================================================================

export type Lines = [string, string];
/** [ikon, judul, keterangan] */
export type Point = [string, string, string];
export interface Tip {
  head: Lines;
  points: [Point, Point];
}
export interface Story {
  match: RegExp;
  covers: Lines[];
  tips: Tip[];
  /** ID fakta (poster-engine FACTS) untuk slide "contoh nyata"; yang di luar cluster dilewati. */
  facts: string[];
  ribbon: string;
}

export const TOFU_STORIES: Record<string, Story> = {
  KEAMANAN: {
    match: /keamanan|security|smart|one-gate|privasi/i,
    covers: [['Pulang Malam', 'Nggak Was-Was'], ['Anak Main di Luar', 'Tanpa Cemas'], ['Akses 1 Pintu', 'Tamu Terpantau'], ['Cluster Aman', 'Cek 4 Hal Ini'], ['Takut Rumah Kosong', 'Saat Dinas?'], ['Beda Banget', 'Cluster 1 Gerbang']],
    tips: [
      { head: ['Tenang Dimulai', 'dari Gerbang'], points: [['gate barrier', 'Akses Masuk', 'Lewat Mana Saja'], ['clipboard', 'Tamu Datang', 'Tercatat atau Tidak']] },
      { head: ['Kenali Siapa', 'yang Berjaga'], points: [['clock', 'Jadwal Jaga', 'Siang dan Malam'], ['telephone', 'Nomor Kontak', 'Mudah Dihubungi']] },
      { head: ['Kunci yang', 'Memudahkan Keluarga'], points: [['key', 'Jenis Kunci', 'Fisik atau Pintar'], ['family', 'Akses Keluarga', 'Siapa Saja']] },
      { head: ['Terang Itu', 'Menenangkan'], points: [['street lamp', 'Lampu Jalan', 'Menyala Merata'], ['porch light', 'Teras Rumah', 'Tidak Gelap']] },
      { head: ['Kamera di Tempat', 'yang Tepat'], points: [['security camera', 'Titik Kamera', 'Gerbang dan Jalan'], ['calendar', 'Lama Rekaman', 'Berapa Hari']] },
      { head: ['Tetangga yang', 'Saling Mengenal'], points: [['handshake', 'Suasana Sore', 'Warga Menyapa'], ['chat bubble', 'Grup Warga', 'Aktif Berbagi Kabar']] },
    ],
    facts: ['ONEGATE', 'SATPAM', 'CCTV'],
    ribbon: 'KEAMANAN',
  },
  ARSITEKTUR: {
    match: /arsitektur|japandi|garasi|desain/i,
    covers: [['Rumah Pengap?', 'Cek 2 Bukaan Ini'], ['Siang Masih', 'Nyalain Lampu?'], ['Salah Denah', 'Nyesel Bertahun'], ['Parkir Mobil', 'Nggak Kena Hujan'], ['Tipe Kompak', 'Tapi Terasa Lega'], ['Cek Ini Dulu', 'Sebelum Deal']],
    tips: [
      { head: ['Cahaya Masuk', 'dari Mana'], points: [['window', 'Arah Jendela', 'Cek Siang Hari'], ['lamp', 'Lampu Siang', 'Perlu atau Tidak']] },
      { head: ['Udara yang', 'Mengalir Bebas'], points: [['wind', 'Dua Bukaan', 'Depan dan Belakang'], ['open window', 'Uji Sederhana', 'Buka Semua Jendela']] },
      { head: ['Jalur Gerak', 'yang Ringkas'], points: [['dining table', 'Dapur ke Meja', 'Dekat atau Jauh'], ['stairs', 'Tangga Rumah', 'Lebar dan Landai']] },
      { head: ['Tempat Simpan', 'Sejak Awal'], points: [['wardrobe', 'Posisi Lemari', 'Sudah Ada Ruangnya'], ['stairs', 'Bawah Tangga', 'Bisa Dipakai']] },
      { head: ['Material yang', 'Mudah Dirawat'], points: [['paint roller', 'Cat Dinding', 'Mudah Dibersihkan'], ['floor tiles', 'Pilihan Lantai', 'Tidak Licin']] },
      { head: ['Garasi Ikut', 'Diperhitungkan'], points: [['car', 'Ukuran Mobil', 'Pintu Bisa Dibuka'], ['bicycle', 'Motor dan Sepeda', 'Ada Tempatnya']] },
    ],
    facts: ['JAPANDI', 'GARASI', 'TAMAN'],
    ribbon: 'GARASI',
  },
  KELUARGA: {
    match: /clubhouse|fasilitas|lifestyle|keluarga/i,
    covers: [['Weekend Nggak', 'Habis di Jalan'], ['Anak Main Aman', 'Depan Rumah'], ['Tamu Datang', 'Parkir Nggak Ribet'], ['Capek Kerja?', 'Pulang Langsung Adem'], ['Berenang Tinggal', 'Jalan Kaki'], ['Cek Lingkungan', 'Sebelum Beli']],
    tips: [
      { head: ['Dekat Itu', 'Menghemat Waktu'], points: [['footsteps', 'Jarak Fasilitas', 'Bisa Jalan Kaki'], ['clock', 'Jam Buka', 'Cocok dengan Jadwal']] },
      { head: ['Ruang Kumpul', 'yang Dipakai Semua'], points: [['sofa', 'Ruang Keluarga', 'Muat Semua'], ['dining table', 'Meja Makan', 'Jadi Pusatnya']] },
      { head: ['Anak Bergerak', 'Lebih Banyak'], points: [['playground', 'Area Bermain', 'Terlihat dari Rumah'], ['road', 'Jalan Cluster', 'Tidak Ramai Lewat']] },
      { head: ['Tamu Datang', 'Tetap Nyaman'], points: [['parking sign', 'Parkir Tamu', 'Ada Tempatnya'], ['armchair', 'Ruang Duduk', 'Cukup Lega']] },
      { head: ['Jeda Singkat', 'di Taman'], points: [['leafy tree', 'Taman Rumah', 'Cukup untuk Duduk'], ['sun shade', 'Bagian Teduh', 'Pohon atau Kanopi']] },
      { head: ['Tanyakan Iuran', 'Sejak Awal'], points: [['receipt', 'Iuran Bulanan', 'Minta Rinciannya'], ['checklist', 'Yang Didapat', 'Catat Semuanya']] },
    ],
    facts: ['CLUBHOUSE', 'KELUARGA', 'TAMAN', 'CONCIERGE'],
    ribbon: 'KELUARGA',
  },
  KOMPARASI: {
    match: /komparasi|second|bangun sendiri|banding/i,
    covers: [['Beli Second', 'Malah Boncos Renov?'], ['Bangun Sendiri', 'Siap Urus Tukang?'], ['Murah di Awal', 'Bengkak di Akhir?'], ['Jangan Tertipu', 'Cat Baru Doang'], ['Baru vs Second', 'Hitung Jujur!'], ['Cek 5 Hal Ini', 'Sebelum Bayar']],
    tips: [
      { head: ['Hitung Biaya', 'Sampai Selesai'], points: [['price tag', 'Harga Beli', 'Baru Awalnya'], ['tools', 'Biaya Perbaikan', 'Catat Perkiraannya']] },
      { head: ['Waktu Juga', 'Perlu Dihitung'], points: [['calendar', 'Siap Tinggal', 'Kapan Bisa Masuk'], ['helmet', 'Urusan Tukang', 'Siapa Mengawasi']] },
      { head: ['Cek yang', 'Tidak Terlihat'], points: [['water pipe', 'Pipa dan Listrik', 'Usia dan Kondisi'], ['roof', 'Bagian Atap', 'Bekas Rembes']] },
      { head: ['Periksa Surat', 'Sejak Awal'], points: [['certificate', 'Sertifikat', 'Cek Namanya'], ['document', 'Izin Bangunan', 'Sesuai Kondisi']] },
      { head: ['Lingkungan Ikut', 'Dipilih'], points: [['road', 'Jalan Depan', 'Lebar dan Rapi'], ['houses', 'Sekitar Rumah', 'Rasakan Suasananya']] },
      { head: ['Bandingkan', 'Apa Adanya'], points: [['checklist', 'Buat Daftar', 'Kelebihan Tiap Rumah'], ['family', 'Ajak Keluarga', 'Putuskan Bersama']] },
    ],
    facts: ['JAPANDI', 'GARASI', 'ONEGATE'],
    ribbon: 'DUA_LANTAI',
  },
  LOKASI: {
    match: /lokasi|koridor|sudirman|jombor|alamat/i,
    covers: [['Macet 1 Jam', 'Tiap Hari?'], ['Dekat RS & Mall', 'Cek Menitnya'], ['Jangan Survei', 'Cuma Siang Hari'], ['Cek Jalan Cluster', 'Pas Lagi Hujan'], ['Hitung Menitnya', 'Bukan Brosurnya'], ['Lokasi Strategis', 'Atau Cuma Klaim?']],
    tips: [
      { head: ['Coba Jalannya', 'di Jam Sibuk'], points: [['sunrise', 'Rute Berangkat', 'Coba Pagi Hari'], ['sunset', 'Rute Pulang', 'Coba Sore Hari']] },
      { head: ['Hitung Menit', 'Bukan Kilometer'], points: [['briefcase', 'Ke Tempat Kerja', 'Catat Waktunya'], ['school', 'Ke Sekolah Anak', 'Jam Antar Jemput']] },
      { head: ['Kebutuhan Harian', 'di Sekitar'], points: [['shopping basket', 'Pasar dan Toko', 'Seberapa Dekat'], ['medical cross', 'Layanan Kesehatan', 'Mudah Dicapai']] },
      { head: ['Lihat Jalan', 'Saat Hujan'], points: [['rain', 'Titik Genangan', 'Cek Jalan Rendah'], ['drain', 'Saluran Air', 'Lancar atau Tidak']] },
      { head: ['Sinyal Juga', 'Perlu Dicek'], points: [['mobile phone', 'Sinyal Telepon', 'Coba di Dalam Rumah'], ['wifi', 'Jaringan Internet', 'Tanyakan Pilihannya']] },
      { head: ['Rasakan Suasana', 'Malam Harinya'], points: [['street lamp', 'Penerangan', 'Jalan dan Gang'], ['ear', 'Suara Sekitar', 'Ramai atau Tenang']] },
    ],
    facts: ['LOK_NAGOYA', 'LOK_OSAKA', 'LOK_TOKYO', 'ONEGATE', 'JAPANDI', 'GARASI'],
    ribbon: 'JAPANDI_SKH',
  },
  RENCANA: {
    match: /skema|bayar|kpr|cash|harga|penawaran|momentum/i,
    covers: [['Jangan KPR', 'Sebelum Cek Ini'], ['Biaya Tersembunyi', 'Pas Beli Rumah'], ['Cicilan Aman', 'Biar Nggak Sesak'], ['Tempo vs KPR', 'Mana Lebih Cocok?'], ['Mau Beli Rumah', 'Tapi Bingung Mulai?'], ['Cek Kemampuan', 'Biar Nggak Zonk']],
    tips: [
      { head: ['Catat Dulu', 'Arus Bulanan'], points: [['wallet', 'Pemasukan', 'Rata-Rata Tetap'], ['receipt', 'Pengeluaran', 'Rutin dan Tak Rutin']] },
      { head: ['Siapkan Dana', 'di Luar Harga'], points: [['document', 'Biaya Surat', 'Minta Rinciannya'], ['sofa', 'Isi Rumah', 'Bertahap Saja']] },
      { head: ['Pahami Skema', 'Sebelum Memilih'], points: [['calendar', 'Tunai Bertahap', 'Cek Jangka Waktu'], ['bank building', 'Skema KPR', 'Cek Syarat Bank']] },
      { head: ['Sisakan Ruang', 'untuk Darurat'], points: [['piggy bank', 'Dana Cadangan', 'Tetap Disimpan'], ['balance scale', 'Besar Cicilan', 'Tetap Nyaman']] },
      { head: ['Rapikan Berkas', 'Sejak Awal'], points: [['id card', 'Data Diri', 'Lengkap dan Sama'], ['folder', 'Slip Gaji', 'Simpan Berurutan']] },
      { head: ['Putuskan', 'Bersama Pasangan'], points: [['handshake', 'Batas Nyaman', 'Sepakati Angkanya'], ['checklist', 'Prioritas', 'Tulis Bersama']] },
    ],
    facts: ['KAMAR', 'GARASI', 'JAPANDI'],
    ribbon: 'KELUARGA',
  },
};

/** Slide 5 TOFU: menghubungkan tips ke contoh nyata di cluster. */
export const EXAMPLE_HEADS: Lines[] = [
  ['Begini Wujud', 'Aslinya di Lokasi'], ['Nggak Cuma Teori', 'Lihat Langsung'], ['Semua Poin Tadi', 'Sudah Ada di Sini'], ['Cek Sendiri', 'Biar Makin Yakin'],
  ['Ini Bedanya', 'Pas Lihat Aslinya'], ['Bukan Gambar Doang', 'Bisa Dicek Langsung'], ['Sudah Siap Cek', 'Minggu Ini?'], ['Datang & Rasakan', 'Suasana Aslinya'],
  ['Semua Sudah Beres', 'Tinggal Cek Lokasi'], ['Liat Langsung', 'Tanpa Basa-Basi'], ['Biar Nggak Ragu', 'Survei Langsung'], ['Ini Wujudnya', 'di Cluster Kami'],
];

export const MOFU_COVERS: Lines[] = [
  ['Sebelum Survei', 'Cek Detail Ini'], ['Bedah Isi Rumah', 'Tanpa Ditutupi'], ['Apa Saja yang', 'Benar-Benar Dapat'], ['Lihat Aslinya', 'Dari Pagar ke Dalam'],
  ['Jangan Cuma', 'Lihat Fasadnya'], ['Spek Asli Rumah', 'Yang Wajib Dicek'], ['Cocok Buat Siapa', 'Cek Jujurnya'], ['Cek Ruang & Denah', 'Sebelum Datang'],
  ['Yang Paling Sering', 'Ditanya Pembeli'], ['Bongkar Detail', 'Rumah 2 Lantai Ini'], ['Cek Fakta Lokasi', '& Akses Aslinya'], ['Dari Garasi', 'Sampai Legalitas'],
];

export interface Proof {
  scope: 'ALL' | 'Nagoya' | 'Osaka' | 'Tokyo';
  match: RegExp;
  heads: Lines[];
  facts: string[];
  shot: 'ROW' | 'FACADE' | 'CARPORT' | 'ENTRANCE';
}

/** Slide bukti MOFU: satu pesan per slide, fakta dari bank resmi. */
export const PROOFS: Record<string, Proof> = {
  ARSITEKTUR: { scope: 'ALL', match: /arsitektur|japandi|komparasi|second/i, facts: ['JAPANDI', 'KELUARGA'], shot: 'FACADE', heads: [['Dua Lantai', 'Bergaya Japandi'], ['Garis Bersih', 'dan Kayu Hangat'], ['Fasad yang', 'Tenang Dilihat'], ['Japandi yang', 'Hangat Ditinggali'], ['Rupa Rumah', 'yang Bersahaja'], ['Desain Rapi', 'dari Luar ke Dalam']] },
  GARASI: { scope: 'ALL', match: /garasi|carport/i, facts: ['GARASI', 'EV'], shot: 'CARPORT', heads: [['Garasi Dalam', 'Plus Carport'], ['Mobil Teduh', 'di Garasi Dalam'], ['Pulang Langsung', 'ke Dalam Garasi'], ['Ruang Khusus', 'untuk Kendaraan'], ['Garasi yang', 'Menyatu dengan Rumah'], ['Parkir Rapi', 'di Rumah Sendiri']] },
  RUANG: { scope: 'ALL', match: /ruang|kamar|denah|skema|bayar|penawaran/i, facts: ['KAMAR', 'TAMAN'], shot: 'FACADE', heads: [['Pilihan Kamar', 'untuk Keluarga'], ['Kamar yang', 'Bisa Dipilih'], ['Ruang untuk', 'Setiap Anggota'], ['Dua Lantai', 'Penuh Pilihan'], ['Kamar dan Taman', 'dalam Satu Rumah'], ['Ruang Pribadi', 'untuk Semua']] },
  KEAMANAN: { scope: 'ALL', match: /keamanan|one-gate|security|privasi/i, facts: ['ONEGATE', 'SATPAM', 'CCTV'], shot: 'ROW', heads: [['Satu Gerbang', 'untuk Penghuni'], ['Akses Terjaga', 'Sepanjang Hari'], ['Tamu Masuk', 'Lewat Satu Gerbang'], ['Gerbang yang', 'Mengenal Penghuni'], ['Dijaga Bersama', 'Siang dan Malam'], ['Berlapis dari', 'Gerbang ke Rumah']] },
  SMART: { scope: 'ALL', match: /smart|living|lock/i, facts: ['DOORLOCK', 'CONCIERGE'], shot: 'ENTRANCE', heads: [['Pintu Pintar', 'untuk Setiap Hari'], ['Praktis Dipakai', 'Setiap Hari'], ['Masuk Rumah', 'Tanpa Cari Kunci'], ['Bantuan yang', 'Mudah Dihubungi'], ['Rumah Praktis', 'untuk Keluarga'], ['Cukup Sentuhan', 'untuk Masuk']] },
  CLUBHOUSE: { scope: 'Nagoya', match: /clubhouse|fasilitas|kolam/i, facts: ['CLUBHOUSE', 'CONCIERGE'], shot: 'ROW', heads: [['Akhir Pekan', 'di Clubhouse'], ['Clubhouse', 'di Cluster Nagoya'], ['Kolam dan Gym', 'di Cluster Nagoya'], ['Berenang Tanpa', 'Pergi Jauh'], ['Tempat Santai', 'Penghuni Nagoya'], ['Clubhouse untuk', 'Hari Libur']] },
  LOK_NAGOYA: { scope: 'Nagoya', match: /lokasi|koridor/i, facts: ['LOK_NAGOYA', 'ONEGATE'], shot: 'ROW', heads: [['Alamatnya di', 'Jl. Tentara Pelajar'], ['Cluster Nagoya', 'di Tentara Pelajar'], ['Kenali Alamat', 'Cluster Nagoya'], ['Nagoya Ada', 'di Sini']] },
  LOK_OSAKA: { scope: 'Osaka', match: /lokasi|koridor/i, facts: ['LOK_OSAKA', 'ONEGATE'], shot: 'ROW', heads: [['Cluster Osaka', 'di Koridor Sudirman'], ['Alamat Osaka', 'di Koridor Sudirman'], ['Kenali Alamat', 'Cluster Osaka'], ['Osaka Ada', 'di Sini']] },
  LOK_TOKYO: { scope: 'Tokyo', match: /lokasi|koridor/i, facts: ['LOK_TOKYO', 'ONEGATE'], shot: 'ROW', heads: [['Cluster Tokyo', 'di Koridor Sudirman'], ['Alamat Tokyo', 'di Koridor Sudirman'], ['Kenali Alamat', 'Cluster Tokyo'], ['Tokyo Ada', 'di Sini']] },
};

/** Slide 5 MOFU: cocok untuk siapa. */
export const FIT_HEADS: Lines[] = [
  ['Cocok untuk', 'Keluarga Bertumbuh'], ['Untuk Keluarga', 'yang Butuh Ruang'], ['Pas untuk', 'Keluarga Muda'], ['Ruang yang Pas', 'untuk Kalian'],
  ['Untuk Anak', 'yang Butuh Kamar'], ['Pilih Sesuai', 'Kebutuhan Keluarga'], ['Dari Keluarga Kecil', 'hingga Besar'], ['Untuk yang Suka', 'Rumah Rapi'],
  ['Cocok untuk', 'Penyuka Ketenangan'], ['Teman Tumbuh', 'untuk Keluarga'],
];

/** Judul poster marketing (slide closing & poster tunggal — lugas, manusiawi, anti-AI slop). */
export const POSTER_HOOKS: Lines[] = [
  ['Pulang Kerja', 'Langsung Adem'], ['Rumah 2 Lantai', 'Siap Dicek Lokasi'], ['Cek Aslinya', 'Minggu Ini'], ['SHM Sudah Pecah', 'Hati Lebih Tenang'],
  ['Garasi Dalam', 'Mobil Nggak Kepanasan'], ['5 Menit ke RS', 'Tanpa Macet'], ['Anak Main Aman', 'Di Dalam Cluster'], ['One-Gate 24 Jam', 'Tamu Terpantau'],
  ['Rumah Terang', 'Tanpa Lampu Siang'], ['Denah Lega', 'Pas Buat Keluarga'], ['Mau Pindah Tahun Ini?', 'Cek Unitnya'], ['Nggak Perlu Renov', 'Tinggal Masuk'],
  ['Cek Kualitas', 'Langsung di Lokasi'], ['Legalitas Beres', 'Sebelum Akad'], ['Skema Bayar Fleksibel', 'Bisa Diskusi'], ['Cluster Rapi', 'Jalan Lebar 2 Mobil'],
  ['Japandi 2 Lantai', 'Dekat Solo Baru'], ['Lihat Unit Aslinya', 'Biar Nggak Ragu'], ['Beli Rumah Sekali', 'Pilih yang Pasti'], ['Survei Dulu', 'Nggak Harus Deal'],
  ['Tanya Hitungan KPR', 'Biar Jelas di Awal'], ['Cluster Tenang', 'Bebas Lalu-Lalang'], ['Cek Progresnya', 'Langsung di Lokasi'], ['Jadwalkan Survei', 'Akhir Pekan Ini'],
];
