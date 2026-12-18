// 10 contoh draf lengkap untuk dibaca manusia.
import { composeTurnReply, type ChatTurn } from '../server/wa-turn-engine';
import { toTurns } from './wa_turn_eval';
const S: [string, string, string, string[]][] = [
  ['Mbak Rina', 'CONTACTED', 'Nagoya B.03', ['C: Mas, B.03 itu cicilannya kira2 berapa? gaji gabungan kami 16jt, anak satu', 'S: Bisa dihitung Mbak, mau saya kirim simulasi KPR B.03?', 'C: Iya boleh']],
  ['Mbak Rina', 'CONTACTED', 'Nagoya B.03', ['S: Simulasi B.03 sudah saya kirim ya Mbak', 'C: Saya takut KPR ditolak mas, suami wiraswasta, anak masih kecil']],
  ['Pak Hendra', 'QUALIFIED', 'Osaka A.08', ['C: saya punya toko di Sudirman, cari yang cash dan garasi 2', 'S: Osaka A.08 cocok Pak, Rp1,005 miliar cash keras, garasi dalam 2 mobil.', 'C: cash keras bisa kurang 50 juta ga']],
  ['dr. Sari', 'CONTACTED', 'Nagoya A.04', ['C: saya dokter di RSUD, sering pulang shift malam. keamanannya gimana?']],
  ['Mas Bayu', 'CONTACTED', 'Nagoya B.04', ['C: saya kerja di jepang mas', 'S: Bisa lihat lewat video call Mas, nanti saya pandu dari lokasi.', 'C: saya takut ketipu, banyak kasus perumahan bodong']],
  ['Bu Yuni', 'CONTACTED', 'Tokyo B.07', ['C: rumah saya kebesaran, anak sudah pada nikah', 'S: Di sini lebih ringan dirawat Bu, ada kolam dan gym di lingkungan.', 'C: tapi dua lantai ya, lutut saya ga kuat naik tangga']],
  ['Bu Endang', 'CONTACTED', 'Nagoya B.02', ['C: mau beli buat anak saya yang baru nikah', 'S: Nagoya B.02 pas untuk keluarga baru Bu, 3 kamar.', 'C: kalau nanti disewakan untungnya berapa setahun?']],
  ['Pak Dimas', 'APPOINTMENT', 'Nagoya B.03', ['S: Sabtu jam 10 atau Minggu jam 1 siang Pak?', 'C: Sabtu jam 10 ya mas']],
  ['Pak Dimas', 'APPOINTMENT', 'Nagoya B.03', ['S: Siap Pak, sampai ketemu Sabtu jam 10 ya', 'C: 👍']],
  ['Pak Agus', 'CONTACTED', 'Tokyo B.03', ['C: rumah apa ini', 'S: The Park Townhouse Pak, dua lantai di Sukoharjo, mulai Rp650 juta.', 'C: mahal ya, di solo baru segitu juga dapet']],
];
const days = (n: number): ChatTurn[] => toTurns(['C: Harga Tokyo B.03 berapa?', 'S: Tokyo B.03 Rp775 juta cash keras Pak, saya kirim denahnya ya.']).map((t) => ({ ...t, at: new Date(Date.now() - n * 86_400_000).toISOString() }));
let i = 0, bad = 0;
for (const [name, stage, unit, lines] of S) {
  const t0 = Date.now();
  const r = await composeTurnReply({ turns: toTurns(lines), salutation: name, seName: 'Raka', stage, persona: 'LAINNYA', unitInterest: unit, paymentScheme: '' });
  if (r.issues.length) bad++;
  console.log(`\n${++i}. ${lines.join('\n   ')}\n   -> ${r.mode} | persona ${r.persona || 'belum pasti'} | ${r.reason} | ${Math.round((Date.now() - t0) / 1000)}s${r.issues.length ? ' | CADANGAN: ' + r.issues.join('; ') : ''}\n   DRAF (${r.draft.length}): ${r.draft || '(diam)'}`);
}
for (const n of [0, 1, 5, 14]) { const r = await composeTurnReply({ turns: days(n), salutation: 'Pak Agus', seName: 'Raka', stage: 'CONTACTED', persona: 'LAINNYA', unitInterest: 'Tokyo B.03', paymentScheme: '' }); console.log(`\nFOLLOW-UP hari ${n}: ${r.mode} | ${r.reason}${r.issues.length ? ' | CADANGAN ' + r.issues.join('; ') : ''}\n   ${r.draft || '(diam)'}`); }
console.log('\njatuh ke cadangan:', bad); process.exit(0);
