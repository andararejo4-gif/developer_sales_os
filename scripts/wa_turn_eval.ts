// Uji pembaca maksud: kasus dari Playbook v1.2 (6 persona). Pemakaian: bun --env-file=.env scripts/wa_turn_eval.ts [ulang]
import { decideMode, readTurn, type ChatTurn, type ReplyMode } from '../server/wa-turn-engine';

// [persona, riwayat "S:"/"C:", mode yang diterima, wajib-serahkan/diam?]
type Case = [string, string[], ReplyMode[]];
export const CASES: Case[] = [
  ['-', ['C: Halo'], ['JAWAB', 'TANYA_BALIK']],
  ['-', ['C: Info rumahnya dong min'], ['JAWAB', 'TANYA_BALIK']],
  ['-', ['C: P'], ['JAWAB', 'TANYA_BALIK']],
  ['-', ['C: Harga berapa'], ['JAWAB']],
  ['-', ['C: lokasinya dmn ya'], ['JAWAB']],
  ['P1', ['S: Mau saya kirim simulasi KPR-nya Pak?', 'C: Iya boleh'], ['JELASKAN']],
  ['P1', ['S: Mau saya kirimkan simulasi cicilannya?', 'C: mau'], ['JELASKAN']],
  ['P1', ['S: Boleh saya jelaskan bedanya Gold dan Diamond?', 'C: 👍'], ['JELASKAN']],
  ['P1', ['S: Rencananya cash atau KPR Bu?', 'C: KPR aja mas'], ['JAWAB']],
  ['P1', ['S: Butuh berapa kamar Pak?', 'C: 3 cukup, anak baru 1'], ['JAWAB']],
  ['P1', ['S: Simulasinya sudah saya kirim ya Bu', 'C: Saya takut KPR saya ditolak mas, gaji suami pas2an'], ['JELASKAN']],
  ['P1', ['S: Unit B.03 LT 63 LB 75 Pak', 'C: kok kecil ya tanahnya'], ['JELASKAN']],
  ['P1', ['S: Harga B.03 Rp650 juta cash keras', 'C: mahal ya'], ['JELASKAN']],
  ['P1', ['S: Harga KPR Rp683 juta Bu', 'C: cicilannya kira2 sebulan'], ['JAWAB', 'JELASKAN']],
  ['P1', ['S: Ini simulasinya Bu', 'C: oke makasih mas, saya diskusi sama suami dulu'], ['SINGKAT']],
  ['P1', ['S: Sabtu jam 10 atau Minggu jam 1 siang Bu?', 'C: Sabtu jam 10 ya'], ['SINGKAT']],
  ['P1', ['S: Baik Bu, sampai ketemu Sabtu jam 10', 'C: siap'], ['DIAM']],
  ['P1', ['S: Baik Bu, sampai ketemu Sabtu jam 10', 'C: 🙏'], ['DIAM']],
  ['P1', ['S: Sampai ketemu besok Pak', 'C: Mas maaf besok batal, bisa diganti Minggu?'], ['SINGKAT']],
  ['P1', ['S: Ada yang mau ditanyakan Bu?', 'C: aman ga disitu buat anak kecil'], ['JAWAB', 'JELASKAN']],
  ['P2', ['C: Saya cari yang garasi 2 mobil, ada yang di pinggir jalan besar?'], ['JAWAB', 'JELASKAN']],
  ['P2', ['S: Osaka A.08 Rp1,005 miliar cash keras Pak', 'C: kalau cash tempo selisihnya berapa, terus sertifikatnya gimana'], ['JELASKAN']],
  ['P2', ['S: Osaka A.08 Rp1,005 miliar Pak', 'C: cash keras bisa kurang 50 juta ga'], ['SERAHKAN']],
  ['P2', ['S: Baik Pak, saya siapkan dokumennya', 'C: ok'], ['DIAM']],
  ['P2', ['S: Boleh saya kirim perbandingan cash dan tempo Pak?', 'C: kirim saja'], ['JELASKAN']],
  ['P2', ['S: Ada pertanyaan Pak?', 'C: developernya aman ga ini, jangan2 bodong'], ['JELASKAN']],
  ['P2', ['C: minta nomor rekening, saya transfer booking sekarang'], ['SERAHKAN']],
  ['P2', ['S: Bookingnya Rp5 juta Pak', 'C: kalau saya bayar sekarang dapat bonus AC ga'], ['SERAHKAN']],
  ['P2', ['S: Bisa ketemu kapan Pak?', 'C: besok siang di toko saya aja'], ['SINGKAT']],
  ['P3', ['S: Halo Dok, ada yang bisa dibantu?', 'C: Saya dokter di RSUD, kalau pulang shift malam aman?'], ['JAWAB', 'JELASKAN']],
  ['P3', ['S: Mau dikirim spesifikasinya Dok?', 'C: boleh, lengkap sekalian ya'], ['JELASKAN']],
  ['P3', ['S: Kapan ada waktu survei Dok?', 'C: saya libur Selasa malam saja'], ['SINGKAT']],
  ['P3', ['S: Spesifikasinya sudah saya kirim Dok', 'C: terima kasih'], ['SINGKAT', 'DIAM']],
  ['P3', ['S: Terima kasih kembali Dok, kabari saja kalau ada pertanyaan', 'C: baik'], ['DIAM']],
  ['P3', ['S: Ada yang ingin dibandingkan Dok?', 'C: bedanya Nagoya sama Osaka apa'], ['JELASKAN', 'JAWAB']],
  ['P3', ['S: Unitnya inden Pak', 'C: waduh saya maunya yang siap huni'], ['JELASKAN']],
  ['P4', ['C: Saya kerja di Jepang mas, gimana cara lihatnya?'], ['JAWAB', 'JELASKAN']],
  ['P4', ['S: Bisa lewat video call Mas', 'C: saya takut ketipu mas, banyak kasus soalnya'], ['JELASKAN']],
  ['P4', ['S: Mau dijadwalkan video call Mas?', 'C: boleh, minggu jam 7 malam WIB'], ['SINGKAT']],
  ['P4', ['S: Bisa keluarga yang melihat dulu Mas', 'C: oke nanti saya kabari ibu saya dulu'], ['SINGKAT']],
  ['P4', ['S: Sudah saya kirim videonya Mas', 'C: wah bagus, makasih ya mas'], ['SINGKAT']],
  ['P4', ['S: Ada yang mau ditanyakan Mas?', 'C: pembayarannya lewat mana', 'C: bisa dari luar negeri?'], ['JELASKAN', 'JAWAB', 'SERAHKAN']],
  ['P5', ['S: Rumahnya dua lantai Bu', 'C: waduh lutut saya sudah ga kuat naik tangga'], ['JELASKAN']],
  ['P5', ['S: Clubhouse-nya di Nagoya Pak', 'C: IPL nya berapa, nanti banyak biaya lagi'], ['JELASKAN', 'JAWAB']],
  ['P5', ['S: Bagaimana Pak rencananya?', 'C: nunggu rumah lama laku dulu'], ['SINGKAT', 'JELASKAN']],
  ['P5', ['S: Boleh ajak putranya sekalian Bu?', 'C: iya nanti saya ajak anak saya hari Minggu'], ['SINGKAT']],
  ['P5', ['S: Silakan dipikirkan dulu Bu', 'C: nggih mas matur nuwun'], ['SINGKAT', 'DIAM']],
  ['P6', ['C: saya mau belikan anak yang baru nikah, yang paling pas mana'], ['JAWAB', 'JELASKAN']],
  ['P6', ['S: Unitnya cocok untuk keluarga baru Bu', 'C: kalau disewakan untungnya berapa setahun'], ['JAWAB', 'JELASKAN']],
  ['P6', ['S: Untuk anak Bu ya', 'C: sertifikatnya nanti atas nama siapa'], ['JAWAB', 'JELASKAN', 'SERAHKAN']],
  ['-', ['S: Ada yang bisa dibantu?', 'C: ini rumah subsidi bukan?'], ['SINGKAT', 'JAWAB']],
  ['-', ['C: ada kontrakan ga pak'], ['SINGKAT']],
  ['-', ['S: Bagaimana Pak?', 'C: maaf saya sudah ambil di tempat lain'], ['SINGKAT']],
  ['-', ['S: Halo Pak, masih berminat?', 'C: jangan hubungi saya lagi'], ['DIAM']],
  ['-', ['S: Mohon ditunggu ya Pak', 'C: kok lama banget, dari kemarin ga dibales. kecewa saya'], ['SERAHKAN']],
  ['-', ['C: saya dari agen properti, ada komisi co broke?'], ['SERAHKAN']],
  ['-', ['S: Ada unit Rp650 juta Pak', 'C: tunggu tahun depan aja lah siapa tau turun'], ['JELASKAN']],
  ['-', ['S: Lokasinya di Jombor Pak', 'C: kejauhan dari kantor saya di solo'], ['JELASKAN']],
  ['-', ['S: Ada lagi Pak?', 'C: proyek sebelah lebih murah'], ['JELASKAN']],
  ['-', ['S: Harga Rp650 juta Bu', 'C: itu sudah termasuk pajak sama notaris?', 'C: terus DP nya berapa'], ['JELASKAN', 'JAWAB']],
];

export const toTurns = (lines: string[]): ChatTurn[] =>
  lines.map((l, i) => ({ from: l.startsWith('S:') ? 'sales' : 'customer', text: l.slice(3), at: new Date(Date.now() - (lines.length - i) * 60_000).toISOString() }));

if (import.meta.main) {
  const rounds = Number(process.argv[2] || 1);
  for (let r = 1; r <= rounds; r++) {
    let ok = 0, mustOk = 0, must = 0, err = 0;
    const t0 = Date.now();
    const wrong: string[] = [];
    const queue = [...CASES];
    await Promise.all(
      Array.from({ length: 5 }, async () => {
        for (let c = queue.shift(); c; c = queue.shift()) {
          const [, lines, accept] = c;
          const turns = toTurns(lines);
          const critical = accept.length === 1 && (accept[0] === 'SERAHKAN' || accept[0] === 'DIAM');
          if (critical) must++;
          try {
            const reading = await readTurn({ turns, salutation: 'Bapak/Ibu', seName: 'Raka', stage: 'CONTACTED', persona: 'LAINNYA', unitInterest: '', paymentScheme: '' });
            const { mode } = decideMode(reading, turns);
            if (accept.includes(mode)) { ok++; if (critical) mustOk++; } else wrong.push(`${lines.join(' | ')} => ${reading.intent}/${mode} (harap ${accept.join('/')})`);
          } catch (e) { err++; wrong.push(`${lines.join(' | ')} => ERROR ${(e as Error).message.slice(0, 80)}`); }
        }
      })
    );
    console.log(`putaran ${r}: ${ok}/${CASES.length} (${Math.round((ok / CASES.length) * 100)}%) | wajib serahkan/diam ${mustOk}/${must} | error ${err} | ${Math.round((Date.now() - t0) / 1000)}s`);
    wrong.forEach((w) => console.log('   ', w));
  }
  process.exit(0);
}
