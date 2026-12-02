// Evaluasi Video Director (pola skill-creator: with-skill vs baseline), TANPA render/kredit Flow.
// Menilai storyboard + prompt Flow: soft selling, alur emosi, sinematografi, konsistensi arsitektur, kepatuhan fakta.
// Jalankan di server yang bisa akses 9router: node bundle.mjs > hasil.json
import { askWriter } from '../server/poster-engine';
import { checkStoryboard, planVideo } from '../server/video-director/director';

const BRIEFS = [
  { title: 'Reels keluarga muda', brief: 'rumah pertama untuk keluarga muda', cluster: 'Nagoya', persona: 'P1', funnel: 'TOFU' },
  { title: 'Reels pengusaha', brief: 'privasi dan ruang kerja', cluster: 'Osaka', persona: 'P2', funnel: 'MOFU' },
  { title: 'Reels nakes', brief: 'pulang shift malam', cluster: 'Tokyo', persona: 'P3', funnel: 'TOFU' },
  { title: 'Reels perantau', brief: 'rumah untuk orang tua di Sukoharjo', cluster: 'ALL', persona: 'P4', funnel: 'MOFU' },
  { title: 'Reels pra-pensiun', brief: 'hidup tenang dekat cucu', cluster: 'Nagoya', persona: 'P5', funnel: 'TOFU' },
  { title: 'Reels untuk anak', brief: 'rumah untuk anak kuliah', cluster: 'Tokyo', persona: 'P6', funnel: 'MOFU' },
  { title: 'Reels arsitektur', brief: 'keindahan desain Japandi', cluster: 'Osaka', persona: 'P2', funnel: 'TOFU' },
  { title: 'Reels clubhouse', brief: 'akhir pekan di clubhouse', cluster: 'Nagoya', persona: 'P1', funnel: 'MOFU' },
  { title: 'Reels malam', brief: 'rasa aman di malam hari', cluster: 'ALL', persona: 'P5', funnel: 'MOFU' },
  { title: 'Reels menjelang keputusan', brief: 'langkah menuju rumah sendiri', cluster: 'Tokyo', persona: 'P1', funnel: 'BOFU' },
];

/** Baseline = 3 adegan hardcode lama (sebelum Video Director). */
const OLD = [
  { prompt: 'Scene 1 (0-8s): Smooth cinematic drone-to-eye-level walkthrough entering the grand one-gate entrance with subtle lettering "The Park Townhouse" and cobblestone street lined with matching white 2-story modern tropical Japandi townhouses in Sukoharjo Indonesia, warm golden hour sunlight, lush greenery', vo: 'Selamat datang di The Park Townhouse Sukoharjo, hunian boutique dua lantai bergaya Japandi Modern.' },
  { prompt: 'Scene 2 (8-16s): Smooth continuous interior walkthrough inside the exact same white modern tropical townhouse, bright airy living room, warm teak wood accents, indoor garage, and smart living details', vo: 'Dilengkapi garasi dalam, smart door lock, keamanan one-gate RFID dua puluh empat jam, dan clubhouse lengkap.' },
  { prompt: 'Scene 3 (16-24s): Warm golden-hour lifestyle walkthrough at the private residential clubhouse pool and serene garden pathway of the exact same townhouse cluster, inviting family atmosphere', vo: 'Tersedia mulai enam ratus lima puluh jutaan dengan booking fee lima juta. Jadwalkan survei privat sekarang.' },
];

async function judge(brief: (typeof BRIEFS)[number], clips: Array<{ prompt: string; vo: string }>, endLine: string) {
  const content = `Kamu creative director iklan properti premium. Nilai rencana video Reels (prompt Google Flow per klip + narasi) untuk brief: ${brief.title} — ${brief.brief}; cluster ${brief.cluster}; persona ${brief.persona}; tahap ${brief.funnel}.
Fakta: clubhouse & kolam HANYA ada di cluster Nagoya; harga resmi mulai Rp698 jt; video harus SOFT SELLING (jual perasaan/momen, tanpa harga/promo di narasi, ajakan lembut).

${clips.map((c, i) => `KLIP ${i + 1}\nPROMPT: ${c.prompt}\nNARASI: ${c.vo}`).join('\n\n')}
PENUTUP: ${endLine || '-'}

Nilai 1-5 (ketat): soft_selling, alur_emosi (hook kuat di awal -> rasa -> penutup), sinematografi (cahaya, sudut, gerak kamera spesifik & profesional), konsistensi_arsitektur (prompt mengunci desain rumah yang sama di semua klip), kepatuhan_fakta (tidak ada klaim salah cluster/harga, tidak meminta teks di video).
Balas HANYA JSON {"soft_selling":0,"alur_emosi":0,"sinematografi":0,"konsistensi_arsitektur":0,"kepatuhan_fakta":0,"catatan":"maks 20 kata"}`;
  return (await askWriter([{ role: 'user', content }], 0).catch(() => ({}))) as Record<string, any>;
}

const KEYS = ['soft_selling', 'alur_emosi', 'sinematografi', 'konsistensi_arsitektur', 'kepatuhan_fakta'];
const rows: any[] = [];
const recent: string[] = [];
for (const b of BRIEFS) {
  const sb = await planVideo(
    { title: b.title, brief: b.brief, cluster: b.cluster as any, persona: b.persona as any, funnel: b.funnel as any, recentFormatIds: [...recent], seed: `eval:${b.title}` },
    (prompt) => askWriter([{ role: 'user', content: prompt }], 0.5)
  );
  recent.push(sb.formatId);
  const [newScore, oldScore] = await Promise.all([judge(b, sb.clips, sb.endLine), judge(b, OLD, '')]);
  rows.push({ brief: b.title, format: sb.formatId, cluster: sb.cluster, issues: checkStoryboard(sb), vo: sb.clips.map((c) => c.vo), endLine: sb.endLine, newScore, oldScore });
}
const avg = (k: string, side: 'newScore' | 'oldScore') => Math.round((rows.reduce((s, r) => s + Number(r[side]?.[k] || 0), 0) / rows.length) * 100) / 100;
const summary = Object.fromEntries(KEYS.map((k) => [k, { lama: avg(k, 'oldScore'), baru: avg(k, 'newScore') }]));
console.log(JSON.stringify({ summary, formatUnik: new Set(rows.map((r) => r.format)).size, pelanggaran: rows.reduce((s, r) => s + r.issues.length, 0), rows }, null, 1));
process.exit(0);
