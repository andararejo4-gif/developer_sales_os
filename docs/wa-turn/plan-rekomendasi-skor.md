# Rencana: Rekomendasi Unit Cerdas, Skill Negosiasi→Closing, & Skor Lead vs Skor Chat (2026-12-02)

## Temuan dari chat nyata (Abi, ..6320)
- "budget saya 4 miliar, cash keras, bisa kasih rekomendasi?" -> draf live: "saya cek dulu" (ditolak pemeriksa).
- Replay di server 2x: intent berganti (TANYA_LUAS / MINTA_DAFTAR), isi = daftar 2-7 unit tanpa alasan, tanpa keuntungan, tanpa closing.
- Skor 45 PERLU_DILENGKAPI, BANT 1/12: skor dipotong maks 45 bila data form kurang; budget dari chat tidak dihitung.

## A. Rekomendasi unit (intent baru `MINTA_REKOMENDASI`)
1. Pemilih unit deterministik (kode, bukan LLM) dari katalog Pricelist Desember:
   - Saring: harga skema yang dipakai (cash/CT12/CT24/KPR) <= budget; cluster pilihan; kebutuhan kamar (tipe 75=3 KT, 110=4 KT); tanah/bangunan.
   - Peringkat per profil: harga terbaik per m², tanah terluas, dekat clubhouse (Nagoya), koridor Sudirman (Osaka/Tokyo), unit terbatas.
   - Hasil: 1 unit utama + 1 alternatif (maks 2), masing-masing dengan alasan berbasis fakta.
2. Bentuk balasan (fitur -> manfaat -> "artinya bagi Bapak/Ibu"):
   "Dengan budget 4 M cash keras, saya sarankan Osaka A.09 (LT 110/LB 110, Rp1,235 M): tanah & bangunan paling lega, tipe 4 kamar ... Alternatifnya Tokyo B.07 (LT 125, tanah terluas) ... Mau saya amankan jadwal lihat dua unit ini Sabtu atau Minggu?"
3. Budget di atas harga tertinggi -> rekomendasi unit terbaik (tanpa menjanjikan hasil investasi). Budget di bawah harga mulai -> unit terdekat + skema yang meringankan (KPR DP 30%), tanpa menyimpulkan kelayakan KPR.
4. Bila LLM gagal, cadangan = kalimat rekomendasi dari pemilih unit (tidak pernah "saya cek dulu").

## B. Skill sales → negosiasi → closing (dikodekan sebagai "jurus" yang dipilih kode)
| Situasi | Jurus | Contoh arah |
|---|---|---|
| Minta rekomendasi / bingung pilih | Rekomendasi + alasan + pilihan A/B | "lebih sreg A.09 atau B.07?" |
| Sinyal beli kuat | Trial close asumtif | "mau saya bantu amankan dengan booking fee Rp5 jt?" |
| Banyak info sudah jelas | Summary close | rangkum kebutuhan -> unit -> langkah |
| Keberatan harga | Nilai, bukan diskon | BPHTB/PPJB/AJB gratis, bangunan baru, cash lebih hemat dari CT |
| Minta diskon | Give-get, ajukan ke SM | pastikan unit + skema + kesiapan booking dulu, tanpa janji |
| Ragu / menunda | Hormati + ajak lihat bersama keluarga | tanya hari yang pas |
| Urgensi | Hanya fakta resmi | Finale Launching, berlaku s.d. 31 Des, jumlah unit per cluster |
- Larangan tetap: diskon/janji/hasil investasi/kelayakan KPR, testimoni karangan, urgensi palsu.
- Gaya: kalimat pendek, sebut alasan konkret, 1 ajakan, tidak terdengar seperti AI.

## C. Dua skor 0-100 yang terpisah
1. **Skor Lead** (lead manual/form, KPI Lead Valid): tetap seperti sekarang (kelengkapan data + BANT form).
2. **Skor Chat / Kesiapan Beli** (lead WA), dihitung KODE setiap giliran dari isi percakapan, dapat dijelaskan:
   - BANT dari chat (maks 60): Budget 0-3 (3 = budget >= harga unit / dana cash siap), Authority 0-3, Need 0-3 (3 = unit/cluster spesifik), Timeline 0-3; tiap poin = 5.
   - Sinyal beli (maks 25): minta rekomendasi/pricelist cluster, tanya DP/KPR, minta survei, tanya booking, libatkan pasangan.
   - Keterlibatan (maks 10): membalas, bertanya, respons cepat.
   - Tahap (maks 5): APPOINTMENT ke atas.
   - Pengurang: menolak/opt-out (maks 10), diam lama (turun bertahap).
   - Pita: 0-24 Dingin · 25-49 Hangat · 50-74 Panas · 75-100 Siap closing.
   - Contoh Abi: B3 (4 M cash) + A1 + N2 (Nagoya + minta rekomendasi) + T0 = 30; sinyal 15; keterlibatan 5 -> **50 Panas** (bukan 45 "Perlu Dilengkapi").
   - UI menampilkan rincian: "Skor Chat 50 · Panas — Budget 3/3 (4 M cash), Need 2/3; sinyal: minta rekomendasi".
3. Batas 45 untuk data form kurang tidak berlaku lagi pada Skor Chat.

## D. Info lain dilengkapi bertahap
- Jawab/beri rekomendasi dulu, lalu 1 pertanyaan penggali yang belum ditanyakan (aturan sekarang tetap).

## E. Evaluasi sebelum deploy
- +10 skenario: rekomendasi berbagai budget (di bawah harga mulai, pas, jauh di atas), nego diskon, keberatan harga, sinyal booking, ragu.
- Tes unit pemilih unit & skor (contoh Abi = 50 Panas; tolak = Dingin; minta booking = Siap closing).
- Rubrik penilai + "rekomendasi tepat & beralasan". Deploy hanya bila skor naik; 10 contoh draf untuk dibaca user.

## Keputusan user (2026-12-02)
- Rekomendasi: 1 unit utama + 1 alternatif, ditutup pertanyaan pilihan.
- Lead WA: tampilkan Skor Lead dan Skor Chat berdampingan (dengan rincian Skor Chat).
- Budget jauh di atas harga tertinggi: cukup rekomendasikan unit terbaik, JANGAN menyarankan 2 unit.
