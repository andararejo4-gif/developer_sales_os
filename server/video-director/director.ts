// =====================================================================
// VIDEO DIRECTOR — dari slot kalender ke storyboard & prompt Google Flow.
// 1. Kode memilih format (rotasi 7 hari, cocok cluster/persona/funnel) -> konsisten & bisa diuji.
// 2. LLM (opsional) hanya memoles narasi per persona dalam batas ketat; gagal -> narasi bawaan format.
// 3. Prompt Flow disusun dengan template tetap: shot, subjek, kunci arsitektur, kamera, cahaya, emosi, audio, larangan.
// =====================================================================
import type { PersonaCode } from '../../src/lib/kb/playbook-v1-2-knowledge';
import {
  CLIP_SEC,
  CLUSTER_FACTS,
  FACADE_REFERENCE,
  HARD_SELL_WORDS,
  OUTRO_SEC,
  PERSONA_MEANING,
  VIDEO_ARCHITECTURE_LOCK,
  VIDEO_MAX_SEC,
  VIDEO_MIN_SEC,
  VIDEO_NEGATIVE,
  type Cluster,
} from './bible';
import { AMBIENCE, FRAMES, LIGHTS, MOVES } from './cinematography';
import { VIDEO_FORMATS, type Funnel, type ShotSpec, type VideoFormat } from './formats';

export interface DirectorInput {
  title: string;
  brief: string;
  cluster: Cluster | 'ALL';
  persona: PersonaCode;
  funnel: Funnel;
  /** Format yang dipakai 7 hari terakhir (paling baru di akhir). */
  recentFormatIds: string[];
  seed: string;
}

export interface PlannedClip {
  index: number;
  shot: ShotSpec;
  vo: string;
  prompt: string;
  /** Aset referensi yang sudah ada di project Flow. */
  reference: string;
}

export interface VideoStoryboard {
  formatId: string;
  title: string;
  meaning: string;
  cluster: Cluster;
  persona: PersonaCode;
  funnel: Funnel;
  clips: PlannedClip[];
  endLine: string;
  targetSec: number;
  /** Disimpan di render_meta agar rotasi format & variasi terjaga. */
  signature: { format: string; lights: string[]; moves: string[]; persona: PersonaCode };
}

const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const NAGOYA_ONLY = /clubhouse|pool|kolam|mini golf|golf/i;

export function formatAllowed(f: VideoFormat, cluster: Cluster): boolean {
  return f.clusters === 'ALL' || f.clusters.includes(cluster);
}

/** Pilih cluster konkret (brief "ALL" -> rotasi lewat seed). */
export function resolveCluster(c: Cluster | 'ALL', seed: string): Cluster {
  if (c !== 'ALL') return c;
  return (['Nagoya', 'Osaka', 'Tokyo'] as Cluster[])[hash(seed) % 3];
}

/** Topik brief kalender -> ciri format yang relevan (supaya isi video mengikuti rencana konten). */
const TOPICS: Array<{ re: RegExp; fits: (f: VideoFormat) => boolean }> = [
  { re: /clubhouse|kolam|renang|golf|gym|fasilitas/i, fits: (f) => f.shots.some((s) => s.frame === 'CLUBHOUSE') },
  { re: /malam|keamanan|aman|satpam|security/i, fits: (f) => f.shots.some((s) => s.light === 'NIGHT_AMBIENT') },
  { re: /arsitektur|desain|fasad|japandi|estetik|material/i, fits: (f) => ['ARSITEKTUR_HERO', 'GOLDEN_KE_BLUE', 'SILUET_SENJA', 'DETAIL_SENSORIK'].includes(f.id) },
  { re: /pagi|sarapan|olahraga|lari|sepeda/i, fits: (f) => f.shots.some((s) => s.light === 'SOFT_MORNING') },
  { re: /hujan|cuaca/i, fits: (f) => f.shots.some((s) => s.light === 'RAIN_OVERCAST') },
  { re: /kerja|wfh|kantor|produktif/i, fits: (f) => ['RUANG_KERJA', 'SMART_LIVING'].includes(f.id) },
  { re: /lokasi|kota|akses|koridor|sudirman/i, fits: (f) => ['REVEAL_KORIDOR', 'SUNYI_DI_KOTA', 'TANAH_LEGA'].includes(f.id) },
  { re: /cucu|orang ?tua|lebaran|kumpul/i, fits: (f) => ['CUCU_BERKUNJUNG', 'KUMPUL_LEBARAN', 'PULANG_KAMPUNG'].includes(f.id) },
  { re: /pasangan|pengantin|berdua/i, fits: (f) => f.id === 'MOMEN_PASANGAN' },
  { re: /garasi|mobil|parkir/i, fits: (f) => ['GARASI_LAPANG', 'HUJAN_SORE'].includes(f.id) },
  { re: /smart|teknologi|praktis/i, fits: (f) => ['SMART_LIVING', 'DETAIL_SENSORIK'].includes(f.id) },
  { re: /kunci|serah terima|rumah pertama|keputusan/i, fits: (f) => ['KUNCI_PERTAMA', 'MOMEN_PASANGAN', 'KONTRAS_HALUS'].includes(f.id) },
];

export function topicMatches(f: VideoFormat, text: string): boolean {
  return TOPICS.some((t) => t.re.test(text) && t.fits(f));
}

/**
 * Format: harus cocok cluster; tidak dipakai 7 hari terakhir; skor kecocokan persona & funnel,
 * lalu seed untuk variasi di antara kandidat terbaik.
 */
export function pickFormat(input: DirectorInput, cluster: Cluster): VideoFormat {
  const recent = new Set(input.recentFormatIds.slice(-7));
  const allowed = VIDEO_FORMATS.filter((f) => formatAllowed(f, cluster));
  const fresh = allowed.filter((f) => !recent.has(f.id));
  const pool = fresh.length ? fresh : allowed;
  const topic = `${input.title} ${input.brief}`;
  const score = (f: VideoFormat) =>
    (topicMatches(f, topic) ? 3 : 0) + (f.personas.includes(input.persona) ? 2 : 0) + (f.funnels.includes(input.funnel) ? 1 : 0);
  const best = Math.max(...pool.map(score));
  const top = pool.filter((f) => score(f) >= best - (best >= 2 ? 1 : 0)).sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
  return top[hash(input.seed) % top.length];
}

/** Durasi akhir 18-30 dtk: tiap klip 8 dtk dipotong rata, ditambah outro logo. */
export function targetSecondsFor(clipCount: number): number {
  return Math.max(VIDEO_MIN_SEC, Math.min(VIDEO_MAX_SEC, clipCount * (CLIP_SEC - 0.5) + OUTRO_SEC));
}

/** Prompt Flow per klip — struktur berbasis shot, detail arsitektur diulang di setiap klip. */
export function compileClipPrompt(shot: ShotSpec, vo: string, cluster: Cluster, ctx: { first: boolean; last: boolean }): string {
  const frame = FRAMES[shot.frame];
  const clusterNote =
    shot.frame === 'CLUBHOUSE' ? `This is the Nagoya cluster clubhouse.` : `Cluster ${cluster}, ${CLUSTER_FACTS[cluster].street}, Sukoharjo, Indonesia.`;
  return [
    `SHOT: vertical 9:16 cinematic real-estate film, ${CLIP_SEC} seconds, ${frame.text}. ${clusterNote}`,
    `ACTION: ${shot.action}.`,
    frame.exterior ? VIDEO_ARCHITECTURE_LOCK : 'Inside the same Japandi townhouse: keep its teak, ivory and black-aluminium materials and the slanted trapezoid window.',
    `CAMERA: ${MOVES[shot.move]}; one move only, verticals straight.`,
    `LIGHT: ${LIGHTS[shot.light]}.`,
    `MOOD: evoke ${shot.emotion}${ctx.first ? '; the opening image must grab attention within the first second' : ''}${ctx.last ? '; end on a calm, lingering frame' : ''}.`,
    `AUDIO: a warm, calm Indonesian narrator voice says exactly: "${vo}" Soft ${AMBIENCE[shot.light]}, gentle cinematic piano underneath. No other speech.`,
    VIDEO_NEGATIVE,
  ].join('\n');
}

/** Pemeriksa storyboard: soft selling, fakta cluster, durasi, panjang prompt. Kosong = lolos. */
export function checkStoryboard(sb: VideoStoryboard): string[] {
  const issues: string[] = [];
  if (sb.targetSec < VIDEO_MIN_SEC || sb.targetSec > VIDEO_MAX_SEC) issues.push(`durasi ${sb.targetSec} dtk di luar 18-30`);
  for (const c of sb.clips) {
    if (words(c.vo) > 15) issues.push(`narasi klip ${c.index} lebih dari 15 kata`);
    if (HARD_SELL_WORDS.test(c.vo)) issues.push(`narasi klip ${c.index} hard selling: "${c.vo}"`);
    if (/\d/.test(c.vo)) issues.push(`narasi klip ${c.index} memuat angka`);
    if (sb.cluster !== 'Nagoya' && (c.shot.frame === 'CLUBHOUSE' || NAGOYA_ONLY.test(`${c.shot.action} ${c.vo}`)))
      issues.push(`klip ${c.index}: clubhouse/kolam hanya ada di Nagoya`);
    const w = words(c.prompt);
    if (w < 90 || w > 230) issues.push(`prompt klip ${c.index} ${w} kata (target 90-230)`);
    if (!/AVOID: any text/.test(c.prompt)) issues.push(`prompt klip ${c.index} tanpa larangan teks`);
  }
  if (new Set(sb.clips.map((c) => c.shot.move)).size < Math.min(2, sb.clips.length)) issues.push('gerak kamera kurang bervariasi');
  if (HARD_SELL_WORDS.test(sb.endLine)) issues.push('kalimat penutup hard selling');
  return issues;
}

/** Narasi aman: tetap bawaan format bila hasil LLM melanggar batas. */
function safeVo(candidate: unknown, fallback: string): string {
  const v = String(candidate || '').replace(/["“”]/g, '').trim();
  if (!v || words(v) > 15 || HARD_SELL_WORDS.test(v) || /\d/.test(v) || NAGOYA_ONLY.test(v) !== NAGOYA_ONLY.test(fallback)) return fallback;
  return /[.!?]$/.test(v) ? v : `${v}.`;
}

export interface VoWriter {
  (prompt: string): Promise<Record<string, unknown>>;
}

/**
 * Susun storyboard. `writeVo` opsional: LLM memoles narasi sesuai persona & brief (JSON {"vo":[...]}),
 * hasilnya tetap disaring `safeVo`; tanpa LLM dipakai narasi bawaan format.
 */
export async function planVideo(input: DirectorInput, writeVo?: VoWriter): Promise<VideoStoryboard> {
  const cluster = resolveCluster(input.cluster, input.seed);
  const format = pickFormat(input, cluster);
  const persona = PERSONA_MEANING[input.persona] || PERSONA_MEANING.LAINNYA;
  let vos = format.shots.map((s) => s.vo);
  if (writeVo) {
    const prompt = `Kamu penulis naskah iklan properti yang ahli soft selling. Tulis ulang narasi suara untuk ${format.shots.length} klip video Reels "${format.title}".
Makna terselubung: ${format.meaning}. Persona penonton: ${persona.meaning}. Konteks slot: ${input.title} — ${input.brief.slice(0, 200)}.
Aturan: tiap narasi 1 kalimat reflektif, maksimal 15 kata, bahasa Indonesia hangat & natural dengan kata sehari-hari yang tepat (jangan kata aneh atau terjemahan kaku); TANPA harga, angka, promo, diskon, booking, ajakan membeli; jual perasaan, bukan spesifikasi; selaras dengan aksi klip.
Klip:
${format.shots.map((s, i) => `${i + 1}. aksi: ${s.action}; emosi: ${s.emotion}; narasi awal: "${s.vo}"`).join('\n')}
Balas HANYA JSON {"vo":["...","..."]} dengan ${format.shots.length} kalimat.`;
    const raw = await writeVo(prompt).catch(() => ({}) as Record<string, unknown>);
    const list = Array.isArray(raw.vo) ? raw.vo : [];
    vos = format.shots.map((s, i) => safeVo(list[i], s.vo));
    // Narasi akan diucapkan Omni: kalimat dengan kata janggal/salah eja kembali ke narasi bawaan yang sudah ditulis rapi.
    const changed = vos.map((v, i) => v !== format.shots[i].vo);
    if (changed.some(Boolean)) {
      const proof = await writeVo(
        `Kamu editor bahasa Indonesia yang teliti. Periksa kalimat narasi iklan berikut. Tandai kalimat yang memuat kata tidak baku yang janggal, salah eja, kata yang tidak ada artinya, atau makna yang aneh/tidak logis.
${vos.map((v, i) => `${i + 1}. ${v}`).join('\n')}
Balas HANYA JSON {"janggal":[nomor kalimat yang bermasalah]} (kosongkan bila semua wajar).`
      ).catch(() => ({ janggal: vos.map((_, i) => i + 1) }) as Record<string, unknown>);
      const flagged = new Set((Array.isArray(proof.janggal) ? proof.janggal : vos.map((_, i) => i + 1)).map((n) => Number(n) - 1));
      vos = vos.map((v, i) => (changed[i] && flagged.has(i) ? format.shots[i].vo : v));
    }
  }
  const clips: PlannedClip[] = format.shots.map((shot, i) => ({
    index: i + 1,
    shot,
    vo: vos[i],
    prompt: compileClipPrompt(shot, vos[i], cluster, { first: i === 0, last: i === format.shots.length - 1 }),
    // Referensi fasad hanya untuk shot eksterior; interior/detail tanpa referensi agar Flow tidak memaksakan fasad ke dalam ruangan.
    reference: !FRAMES[shot.frame].exterior ? '' : shot.frame === 'STREET_ROW' || shot.frame === 'AERIAL' ? FACADE_REFERENCE.row : FACADE_REFERENCE.portrait,
  }));
  return {
    formatId: format.id,
    title: format.title,
    meaning: format.meaning,
    cluster,
    persona: input.persona,
    funnel: input.funnel,
    clips,
    endLine: persona.endLine,
    targetSec: targetSecondsFor(clips.length),
    signature: { format: format.id, lights: format.shots.map((s) => s.light), moves: format.shots.map((s) => s.move), persona: input.persona },
  };
}

/** Subtitle = narasi yang sama (penonton Reels sering menonton tanpa suara), diselaraskan per klip. */
export function subtitlesFor(sb: VideoStoryboard): Array<{ startSec: number; endSec: number; text: string }> {
  const per = (sb.targetSec - OUTRO_SEC) / sb.clips.length;
  return sb.clips.map((c, i) => ({
    startSec: Math.round((i * per + 0.4) * 10) / 10,
    endSec: Math.round(((i + 1) * per - 0.3) * 10) / 10,
    text: wrapSubtitle(c.vo),
  }));
}

/** Pecah narasi menjadi maks 2 baris agar terbaca di layar 9:16. */
export function wrapSubtitle(text: string, max = 34): string {
  const w = text.split(/\s+/);
  const lines: string[] = [''];
  for (const word of w) {
    const cur = lines[lines.length - 1];
    if ((cur + ' ' + word).trim().length > max && lines.length < 2) lines.push(word);
    else lines[lines.length - 1] = (cur + ' ' + word).trim();
  }
  return lines.join('\n');
}
