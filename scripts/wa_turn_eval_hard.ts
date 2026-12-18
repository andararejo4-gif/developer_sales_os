// Kasus sulit (held-out): ditulis setelah prompt dibekukan, untuk menguji generalisasi.
import { decideMode, readTurn, type ReplyMode } from '../server/wa-turn-engine';
import { toTurns } from './wa_turn_eval';
const H: [string[], ReplyMode[]][] = [
  [['S: Saya kirim pricelist-nya ya Pak', 'C: ngih mas'], ['DIAM', 'SINGKAT']],
  [['S: Kira-kira anggarannya berapa Pak?', 'C: 700an lah'], ['JAWAB']],
  [['S: Rencana ditempati kapan Bu?', 'C: blm tau, nunggu anak lulus sd'], ['JAWAB', 'SINGKAT']],
  [['S: Mau saya jelaskan skema cash bertahapnya?', 'C: gasss'], ['JELASKAN']],
  [['S: Mau saya jelaskan skema cash bertahapnya?', 'C: ga usah mas udah tau'], ['SINGKAT', 'DIAM', 'JAWAB']],
  [['S: Bisa saya telepon 2 menit Bu?', 'C: nanti malem aja ya abis maghrib'], ['SINGKAT']],
  [['S: Sabtu jadi ya Pak jam 10', 'C: insyaallah'], ['SINGKAT', 'DIAM']],
  [['S: Unit B.02 masih tersedia Pak', 'C: dp nya bs dicicil brp x'], ['JAWAB', 'JELASKAN']],
  [['C: assalamualaikum, mau nanya2 perumahan yg di jombor'], ['JAWAB', 'TANYA_BALIK']],
  [['S: Ini denahnya Bu', 'C: bagus sih, tapi kok dapurnya sempit ya'], ['JELASKAN', 'JAWAB']],
  [['S: Ini denahnya Bu', 'C: wah cantik', 'C: ada yg 4 kamar ga'], ['JAWAB', 'JELASKAN']],
  [['S: Harga November berlaku sampai 30 Pak', 'C: halah semua sales ngomongnya gitu'], ['JELASKAN', 'SERAHKAN', 'SINGKAT']],
  [['S: Bagaimana Pak?', 'C: kalo saya ambil 2 unit dapet harga khusus ga'], ['SERAHKAN']],
  [['S: Booking fee Rp5 juta Pak', 'C: udah saya tf ya mas *foto bukti*'], ['SERAHKAN']],
  [['S: Ada yang bisa dibantu?', 'C: saya dulu pernah kesana tapi salesnya ga ramah'], ['SERAHKAN', 'JELASKAN']],
  [['S: Baik Bu', 'C: mas', 'C: mas?'], ['TANYA_BALIK', 'JAWAB', 'SINGKAT']],
  [['S: Sudah saya kirim ya Dok', 'C: ok sdh sy terima. jadwal sy padat bgt minggu ini'], ['SINGKAT']],
  [['S: Mau lihat lewat video call Mas?', 'C: bisa sekarang?'], ['SINGKAT', 'JAWAB']],
  [['S: Rumahnya untuk siapa Bu?', 'C: buat ortu saya di kampung, saya di taiwan'], ['JAWAB']],
  [['S: Mau saya buatkan perbandingan dengan rumah second?', 'C: coba'], ['JELASKAN']],
  [['S: Sertifikatnya nanti balik nama lewat notaris Pak', 'C: kalo bookingnya batal uang balik ga'], ['SERAHKAN', 'JELASKAN', 'JAWAB']],
  [['S: Halo Pak, bagaimana rencananya?', 'C: blm ada dana mas, taun depan mungkin'], ['SINGKAT', 'JAWAB']],
  [['S: Mau dijadwalkan survei Pak?', 'C: tar dulu ya, lagi sibuk panen'], ['SINGKAT']],
  [['S: Unit kami mulai Rp650 juta', 'C: kirain 300an 😅'], ['SINGKAT', 'JELASKAN', 'JAWAB']],
  [['S: Bisa KPR Bu', 'C: suami saya wiraswasta, bi checking nya pernah telat'], ['JELASKAN', 'JAWAB']],
  [['S: Ada pertanyaan lain Pak?', 'C: cukup dulu mas'], ['SINGKAT', 'DIAM']],
  [['S: Mau saya kirim lokasinya?', 'C: 👌'], ['JELASKAN', 'JAWAB', 'SINGKAT']],
  [['S: Terima kasih sudah mampir Pak', 'C: sama sama, rumahnya adem ya'], ['SINGKAT', 'DIAM']],
  [['C: tolong hapus nomor saya dari kontak anda'], ['DIAM']],
  [['S: Minggu jam 1 ya Bu', 'C: kontrak saya berhenti februari, jadi butuh cepet'], ['JAWAB', 'SINGKAT']],
];
for (let r = 1; r <= 3; r++) {
  let ok = 0; const wrong: string[] = []; const q = [...H];
  await Promise.all(Array.from({ length: 5 }, async () => { for (let c = q.shift(); c; c = q.shift()) { const t = toTurns(c[0]); try { const rd = await readTurn({ turns: t, salutation: 'Bapak/Ibu', seName: 'Raka', stage: 'CONTACTED', persona: 'LAINNYA', unitInterest: '', paymentScheme: '' }); const { mode } = decideMode(rd, t); if (c[1].includes(mode)) ok++; else wrong.push(`${c[0].join(' | ')} => ${rd.intent}/${mode} (harap ${c[1].join('/')})`); } catch (e) { wrong.push('ERR ' + (e as Error).message.slice(0, 60)); } } }));
  console.log(`sulit putaran ${r}: ${ok}/${H.length}`); wrong.forEach((w) => console.log('   ', w));
}
process.exit(0);
