# Rencana "Otak Sales" untuk Balasan & Follow-Up AI WA (disetujui 2026-12-02)

Tujuan: draf AI membantu SE menggiring prospek sampai closing, terdengar seperti SE manusia, dan selalu memenuhi permintaan customer.

## Masalah yang ditemukan
1. Panel "Perlu Dilengkapi" memakai validator lead manual untuk lead WA; SE disuruh mengisi formulir padahal datanya harus digali dari customer.
2. Permintaan daftar ("kasih price list") terbaca TANYA_SPESIFIK -> mode JAWAB 380 karakter + aturan "1-2 fakta" -> AI memberi rentang dan menunda ("nanti saya kirimkan").
3. Draf menyebut harga November sebagai "Desember 2026".
4. Setiap balasan hanya menanggapi pesan terakhir; tidak ada tujuan langkah berikutnya, sinyal beli, atau strategi closing.

## Keputusan user
- Harga November (DB `project_units`, knowledge) masih berlaku; jangan menyebutnya harga Desember.
- Lead WA yang belum lengkap tetap tidak dihitung KPI Lead Valid (Playbook §5.1).
- Gaya closing: konsultatif-tegas.
- Catatan strategi untuk SE: 1-2 baris di bawah draf, tidak ikut terkirim.

## Rencana kerja (urutan)
1. **C. Mode MINTA_DAFTAR** (`server/wa-turn-engine.ts`): intent baru untuk sebutkan/jelaskan/price list/daftar/rincian/syarat. Isi lengkap dari data resmi (`project_units` + knowledge), format WA rapi (bullet boleh), batas panjang longgar, 1 pertanyaan penggali di akhir. Pemeriksa angka tetap aktif. Larang label periode harga selain yang resmi.
2. **A. Gali info lewat chat** (`server/ai-engine.ts`, `PipelinePage.tsx`): untuk `lead_origin = WA_BAILEYS`, `unclear_parts` diganti daftar "Info yang belum diketahui" (domisili, budget, kamar, skema, waktu, pengambil keputusan) + 1 contoh pertanyaan natural per item. Panel tanpa tombol "Lengkapi Lead". Field terisi otomatis dari jawaban customer.
3. **B. Pembaca sales** (`readTurn`): tambah `known` (slot BANT yang sudah diketahui), `buyingSignals`, `objections`, `nextMove` (satu tujuan: GALI_<slot> | AJAK_SURVEI | TRIAL_CLOSE | TANGANI_KEBERATAN | SERAHKAN_NEGO) + `strategyNote`. Penulis wajib: jawab permintaan dulu, lalu jalankan `nextMove` dengan maksimal 1 pertanyaan. Teknik: pertanyaan dua pilihan, framing nilai, ringkasan, alternatif unit sesuai budget, urgensi hanya fakta resmi. Diskon/janji dilarang; nego -> SE ajukan ke SM (§7.8).
4. **D. Gaya manusia**: contoh gaya dari chat SE asli + naskah playbook; ikuti register customer; tolak pola klise ("Selamat pagi Bapak/Ibu X, untuk ... tergantung ...", "nanti saya kirimkan rincian" bila isi sudah ada).
5. **Catatan strategi**: simpan `strategy_note` di `lead_ai_analyses`, tampil 1-2 baris di bawah draf.
6. **E. Evaluasi**: `scripts/wa_turn_eval_sales.ts` ±30 skenario (chat nyata + 6 persona: harga, daftar, mahal, nego, ragu KPR, sinyal beli, survei, booking). Skor = pemeriksa deterministik + LLM penilai (fakta, permintaan terpenuhi, langkah closing, terdengar manusia, 1 pertanyaan). Deploy hanya bila skor > engine sekarang; 10 contoh draf dibaca user.

## Batasan yang tetap
- Mode ditentukan kode (`INTENT_MODE`), LLM hanya membaca.
- Tanpa disclaimer STOP; sapaan "Bapak/Ibu"; jam survei dari customer; cash keras pelunasan maks 1 bulan.
- Knowledge yang tidak boleh diubah: lihat memori `wa-turn-engine`.
