// =====================================================================
// VIDEO DIRECTOR — dari slot kalender ke storyboard & prompt Google Flow.
// 1. Kode memilih format (rotasi 7 hari, cocok cluster/persona/funnel) -> konsisten & bisa diuji.
// 2. LLM (opsional) hanya memoles narasi per persona dalam batas ketat; gagal -> narasi bawaan format.
// 3. Prompt Flow disusun dengan template tetap: shot, subjek, kunci arsitektur, kamera, cahaya, emosi, audio, larangan.
// =====================================================================
import { PLAYBOOK_UNIT_CATALOG, PRICELIST_PERIOD, type PersonaCode } from '../../src/lib/kb/playbook-v1-2-knowledge';
import {
  CLIP_SEC,
  HARD_SELL_WORDS,
  OUTRO_SEC,
  PERSONA_MEANING,
  VIDEO_ARCHITECTURE_LOCK,
  VIDEO_INTERIOR_LOCK,
  VIDEO_MAX_SEC,
  VIDEO_MIN_SEC,
  VIDEO_NEGATIVE,
  VO_MAX_WORDS,
  type Cluster,
  type HouseType,
} from './bible';
import { AMBIENCE, FRAMES, LIGHT_ORDER, LIGHTS, MOVES, VIDEO_GRADE } from './cinematography';
import { ARCHITECT_REF_CATALOG, type ArchitectRef } from './ref-catalog';
import { VIDEO_FORMATS, type Funnel, type HookType, type ShotSpec, type VideoFormat } from './formats';

export interface DirectorInput {
  title: string;
  brief: string;
  cluster: Cluster | 'ALL';
  persona: PersonaCode;
  funnel: Funnel;
  /** Format yang dipakai 7 hari terakhir (paling baru di akhir). */
  recentFormatIds: string[];
  /** Jenis hook video terakhir (paling baru di akhir) agar pembuka tidak monoton. */
  recentHookTypes?: string[];
  seed: string;
}

export interface PlannedClip {
  index: number;
  shot: ShotSpec;
  vo: string;
  prompt: string;
  /** Aset referensi yang sudah ada di project Flow. */
  reference: string;
  /** Transisi MASUK ke klip ini (klip 1 = tanpa transisi). */
  transitionIn: Transition;
}

/**
 * Transisi antarklip (disetujui user 2026-12-03 dari contoh): `fade` (dissolve) untuk scene yang
 * bersambung; `fadeblack` untuk pindah babak — luar <-> dalam rumah atau lompatan waktu >= 2 tingkat.
 */
export type Transition = 'none' | 'fade' | 'fadeblack';
export function transitionBetween(a: ShotSpec, b: ShotSpec): Transition {
  const jump = Math.abs(LIGHT_ORDER[b.light] - LIGHT_ORDER[a.light]) >= 2;
  return FRAMES[a.frame].exterior !== FRAMES[b.frame].exterior || jump ? 'fadeblack' : 'fade';
}

export interface VideoStoryboard {
  formatId: string;
  title: string;
  meaning: string;
  cluster: Cluster;
  persona: PersonaCode;
  funnel: Funnel;
  clips: PlannedClip[];
  /** Jenis hook = narasi klip 1 (diucapkan & jadi subtitle). */
  hookType: HookType;
  /** Backsound sistem (Omni dilarang membuat musik): pagi/siang = segar, senja/malam = hangat. */
  bgmMood: BgmMood;
  endLine: string;
  targetSec: number;
  /** Disimpan di render_meta agar rotasi format & variasi terjaga. */
  signature: { format: string; lights: string[]; moves: string[]; persona: PersonaCode; hook: HookType };
}

const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const NAGOYA_ONLY = /clubhouse|pool|kolam|mini golf|golf/i;
/** Klip terakhir wajib menutup cerita dengan undangan lembut yang diucapkan (P-198 R4). */
export const SOFT_INVITE = /\b(datang|lihat|melihat|melihatnya|rasakan|coba|bayangkan)\b|ke sini/i;

export function formatAllowed(f: VideoFormat, cluster: Cluster): boolean {
  return f.clusters === 'ALL' || f.clusters.includes(cluster);
}

/** Pilih cluster konkret (brief "ALL" -> rotasi lewat seed). */
export function resolveCluster(c: Cluster | 'ALL', seed: string): Cluster {
  if (c !== 'ALL') return c;
  return (['Nagoya', 'Osaka', 'Tokyo'] as Cluster[])[hash(seed) % 3];
}

/** Pilih tipe rumah (Gold 75 / Platinum 95 / Diamond 110) dari brief atau rotasi seed. */
export function resolveHouseType(text: string, seed: string): HouseType {
  if (/110|diamond/i.test(text)) return 'DIAMOND';
  if (/95|plat/i.test(text)) return 'PLATINUM';
  if (/75|gold/i.test(text)) return 'GOLD';
  return (['GOLD', 'PLATINUM', 'DIAMOND'] as HouseType[])[hash(`${seed}:type`) % 3];
}

/**
 * Pilih render arsitek (katalog v2) untuk setiap klip — WAJIB ada untuk semua klip (keputusan user, P-198).
 * Mode Bahan menyalin komposisi + arsitektur + cahaya referensi, jadi pemilihan berurutan:
 * cluster benar (Osaka/Tokyo boleh render kawasan bersama) -> jenis shot cocok -> cahaya paling dekat ->
 * tipe rumah (Nagoya) -> potret 9:16 -> belum dipakai di video ini -> rotasi seed.
 */
export function resolveReferences(cluster: Cluster, houseType: HouseType, shots: ShotSpec[], seed = ''): ArchitectRef[] {
  const score = (shot: ShotSpec, i: number, r: ArchitectRef) => {
    const clusterRank =
      r.cluster === cluster || r.cluster === 'ANY' ? 0 : r.cluster === 'OsakaTokyo' && cluster !== 'Nagoya' ? 1 : cluster !== 'Nagoya' && r.cluster !== 'Nagoya' ? 3 : 99;
    const frameRank = r.frames.indexOf(shot.frame);
    if (clusterRank === 99 || frameRank < 0) return Infinity;
    const lightGap = FRAMES[shot.frame].exterior ? Math.abs(LIGHT_ORDER[r.light] - LIGHT_ORDER[shot.light]) + (r.light === shot.light ? 0 : 0.5) : 0;
    return clusterRank * 4 + frameRank * 3 + lightGap * 4 + (r.type && r.type !== houseType ? 2 : 0) + (r.portrait ? 0 : 1) + (hash(`${seed}:${i}:${r.key}`) % 100) / 120;
  };
  const options = shots.map((shot, i) => {
    const list = ARCHITECT_REF_CATALOG.map((r) => ({ r, s: score(shot, i, r) }))
      .filter((x) => Number.isFinite(x.s))
      .sort((x, y) => x.s - y.s)
      .slice(0, 30);
    if (!list.length) throw new Error(`tidak ada render arsitek untuk ${cluster} ${shot.frame}`);
    return list;
  });
  // Kombinasi terbaik untuk satu video: render tidak berulang & waktu (cahaya render) hanya maju.
  let best: { refs: ArchitectRef[]; s: number } | null = null;
  const walk = (i: number, picked: ArchitectRef[], s: number, lastOrder: number) => {
    if (best && s >= best.s) return;
    if (i === shots.length) {
      best = { refs: [...picked], s };
      return;
    }
    for (const o of options[i]) {
      if (picked.some((p) => p.key === o.r.key)) continue;
      const order = LIGHT_ORDER[lightFromReference(shots[i], o.r).light];
      if (order < lastOrder) continue;
      picked.push(o.r);
      walk(i + 1, picked, s + o.s, order);
      picked.pop();
    }
  };
  walk(0, [], 0, 0);
  // Tanpa kombinasi lolos: pilihan terbaik per klip (pemeriksa storyboard akan menandai).
  return best ? (best as { refs: ArchitectRef[] }).refs : options.map((o) => o[0].r);
}

/**
 * Cahaya klip eksterior = cahaya render (Bahan menyalin cahaya referensi; prompt yang melawan kalah, P-198).
 * Hujan dibiarkan (cuaca, bukan jam). Interior memakai cahaya siang format (semua render interior siang).
 */
export function lightFromReference(shot: ShotSpec, ref: ArchitectRef): ShotSpec {
  if (!FRAMES[shot.frame].exterior || shot.light === 'RAIN_OVERCAST' || shot.light === ref.light) return shot;
  return { ...shot, light: ref.light };
}

/** Satu klip (dipakai tes lama): sama dengan resolveReferences untuk satu shot. */
export function resolveReference(cluster: Cluster, houseType: HouseType, shot: ShotSpec): string {
  return resolveReferences(cluster, houseType, [shot])[0].file;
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
 * Format: harus cocok cluster DAN funnel slot (TOFU rasa, MOFU bukti dalam cerita, BOFU undangan);
 * tidak dipakai 7 hari terakhir; skor topik & persona, hook yang baru dipakai dihindari,
 * lalu seed untuk variasi di antara kandidat terbaik.
 */
export function pickFormat(input: DirectorInput, cluster: Cluster): VideoFormat {
  const recent = new Set(input.recentFormatIds.slice(-7));
  const recentHooks = new Set((input.recentHookTypes || []).slice(-3));
  const allowed = VIDEO_FORMATS.filter((f) => formatAllowed(f, cluster));
  const byFunnel = allowed.filter((f) => f.funnels.includes(input.funnel));
  const base = byFunnel.length ? byFunnel : allowed;
  const fresh = base.filter((f) => !recent.has(f.id));
  const pool = fresh.length ? fresh : base;
  const topic = `${input.title} ${input.brief}`;
  const score = (f: VideoFormat) =>
    (topicMatches(f, topic) ? 3 : 0) + (f.personas.includes(input.persona) ? 2 : 0) - (recentHooks.has(f.hookType) ? 2 : 0);
  const best = Math.max(...pool.map(score));
  const top = pool.filter((f) => score(f) >= best - (best >= 2 ? 1 : 0)).sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
  return top[hash(input.seed) % top.length];
}

/** Durasi akhir 18-30 dtk: tiap klip 8 dtk dipotong rata, ditambah outro logo. */
export function targetSecondsFor(clipCount: number): number {
  return Math.max(VIDEO_MIN_SEC, Math.min(VIDEO_MAX_SEC, clipCount * (CLIP_SEC - 0.5) + OUTRO_SEC));
}

/**
 * Profil suara narator dikunci SAMA di setiap klip (keputusan user 2026-12-03: tetap suara Omni, wanita hangat
 * seperti klip 2 video sistem pertama). Omni membuat suara baru per klip; deskripsi tetap mempersempit variasi.
 */
export const NARRATOR_VOICE = 'one warm, calm Indonesian female narrator, soft low-mid pitch, unhurried pace';

/**
 * Prompt Flow per klip. Urutan disengaja: gerak kamera & komposisi dulu (model video paling patuh
 * pada bagian awal), lalu aksi, cahaya + grading, kunci arsitektur (referensi Bahan tetap jangkar
 * bentuk rumah), emosi, audio, larangan.
 */
export function compileClipPrompt(shot: ShotSpec, vo: string, cluster: Cluster, ctx: { first: boolean; last: boolean; ref?: ArchitectRef }): string {
  const frame = FRAMES[shot.frame];
  // Tanpa nama diri (cluster/jalan/kota): Omni menulisnya sebagai teks di layar (pilot sistem 2026-12-03).
  // Cluster tetap dikunci lewat referensi arsitek & ARCHITECTURE_LOCK.
  const clusterNote = !frame.exterior
    ? ''
    : shot.frame === 'CLUBHOUSE'
      ? 'Setting: the clubhouse of a calm gated townhouse estate.'
      : 'Setting: a calm, green gated townhouse estate in a tropical Indonesian town.';
  const motion =
    shot.move === 'LOCKED_OFF'
      ? 'one locked-off frame, verticals straight'
      : 'one continuous move, clearly visible from the very first frame to the last, verticals straight';
  return [
    `SHOT: vertical 9:16 cinematic real-estate film, ${CLIP_SEC} seconds. CAMERA: ${MOVES[shot.move]}; ${motion}.`,
    // Bahan menyalin komposisi referensi: FRAME menjelaskan render yang dilampirkan, bukan memaksa sudut lain.
    `FRAME: ${ctx.ref ? `keep the composition of the attached render: ${ctx.ref.desc}` : frame.text}.${clusterNote ? ` ${clusterNote}` : ''}`,
    `ACTION: ${shot.action}.`,
    `LIGHT: ${LIGHTS[shot.light]}. ${VIDEO_GRADE}`,
    frame.exterior
      ? VIDEO_ARCHITECTURE_LOCK
      : shot.frame === 'DETAIL'
        ? 'Macro detail inside the same Japandi townhouse: warm teak wood, ivory stucco, matte black metal.'
        : VIDEO_INTERIOR_LOCK,
    `MOOD: evoke ${shot.emotion}${ctx.first ? '; HOOK: stunning and already moving from the first frame' : ''}${ctx.last ? '; end on a calm, lingering frame' : ''}.`,
    `AUDIO: only ${NARRATOR_VOICE} saying exactly: "${vo}" between second 1 and 6. Ambience: ${AMBIENCE[shot.light]}. NO music, no piano, no singing, no sound effects, no other speech.`,
    VIDEO_NEGATIVE,
  ].join('\n');
}

/**
 * Pemeriksa storyboard: soft selling, fakta cluster, durasi, panjang prompt, dan kesinambungan alur
 * (tanpa shot kembar, skala berganti, waktu hanya maju). Kosong = lolos.
 */
export function checkStoryboard(sb: VideoStoryboard): string[] {
  const issues: string[] = [];
  const clips = sb.clips;
  const frames = clips.map((c) => c.shot.frame);
  if (new Set(frames).size < frames.length) issues.push(`frame berulang: ${frames.join(',')}`);
  const refs = clips.map((c) => c.reference).filter(Boolean);
  if (new Set(refs).size < refs.length) issues.push(`referensi arsitek berulang: ${refs.join(',')}`);
  if (clips.length > 1 && new Set(frames.map((f) => FRAMES[f].scale)).size < 2) issues.push('semua klip skala sama');
  for (let i = 1; i < clips.length; i++) {
    const a = clips[i - 1].shot;
    const b = clips[i].shot;
    if (LIGHT_ORDER[b.light] < LIGHT_ORDER[a.light]) issues.push(`klip ${i}-${i + 1} waktu mundur (${a.light} -> ${b.light})`);
  }
  if (new Set(clips.map((c) => c.vo)).size < clips.length) issues.push('narasi berulang antarklip');
  if (clips.length && !SOFT_INVITE.test(clips[clips.length - 1].vo)) issues.push('klip terakhir tanpa undangan lembut (cerita menggantung)');
  if (sb.targetSec < VIDEO_MIN_SEC || sb.targetSec > VIDEO_MAX_SEC) issues.push(`durasi ${sb.targetSec} dtk di luar 18-30`);
  for (const c of sb.clips) {
    if (words(c.vo) > VO_MAX_WORDS) issues.push(`narasi klip ${c.index} lebih dari ${VO_MAX_WORDS} kata`);
    if (HARD_SELL_WORDS.test(c.vo)) issues.push(`narasi klip ${c.index} hard selling: "${c.vo}"`);
    if (/\d/.test(c.vo)) issues.push(`narasi klip ${c.index} memuat angka`);
    if (sb.cluster !== 'Nagoya' && (c.shot.frame === 'CLUBHOUSE' || NAGOYA_ONLY.test(`${c.shot.action} ${c.vo}`)))
      issues.push(`klip ${c.index}: clubhouse/kolam hanya ada di Nagoya`);
    const w = words(c.prompt);
    if (w < 120 || w > 300) issues.push(`prompt klip ${c.index} ${w} kata (target 120-300)`);
    if (!/AVOID: any text/.test(c.prompt)) issues.push(`prompt klip ${c.index} tanpa larangan teks`);
  }
  if (new Set(sb.clips.map((c) => c.shot.move)).size < Math.min(2, sb.clips.length)) issues.push('gerak kamera kurang bervariasi');
  if (HARD_SELL_WORDS.test(sb.endLine)) issues.push('kalimat penutup hard selling');
  return issues;
}

/** Narasi aman: tetap bawaan format bila hasil LLM melanggar batas. */
function safeVo(candidate: unknown, fallback: string): string {
  const v = String(candidate || '').replace(/["“”]/g, '').trim();
  if (!v || words(v) > VO_MAX_WORDS || HARD_SELL_WORDS.test(v) || /\d/.test(v) || NAGOYA_ONLY.test(v) !== NAGOYA_ONLY.test(fallback)) return fallback;
  return /[.!?]$/.test(v) ? v : `${v}.`;
}

/** Backsound tanpa drum: siang -> hangat/tenang, senja/malam -> mellow/haru (dirotasi seed). Kunci = BGM_TRACKS. */
export type BgmMood = 'warm' | 'haru' | 'fresh' | 'tenang';
export function bgmMoodFor(shots: ShotSpec[], seed = ''): BgmMood {
  const day = shots.filter((s) => s.light === 'SOFT_MORNING' || s.light === 'BRIGHT_INTERIOR').length;
  const pair: BgmMood[] = day * 2 > shots.length ? ['fresh', 'tenang'] : ['warm', 'haru'];
  return pair[hash(`${seed}:bgm`) % 2];
}

/** Peran funnel untuk penulis narasi (riset 2026-12-03, plan-video-v2-megah.md §8). */
const FUNNEL_ROLE: Record<Funnel, string> = {
  TOFU: 'TOFU — orang baru; bangun rasa dan rasa penasaran, murni momen tanpa fakta',
  MOFU: 'MOFU — sedang menimbang; perlihatkan bukti nyata (ruang, garasi, keamanan, lokasi) yang terasa lewat momen',
  BOFU: 'BOFU — hampir memutuskan; undangan lembut untuk datang melihat langsung, rasa memiliki; harga ditampilkan sistem di kartu akhir, bukan di narasi',
};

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
    const n = format.shots.length;
    const role = (i: number) => (i === 0 ? 'HOOK (kalimat pertama yang didengar & dibaca: konkret, menyentuh situasi nyata penonton, memancing "itu aku banget" atau rasa ingin tahu; boleh pertanyaan; bukan klaim kosong)' : i === n - 1 ? 'PENUTUP (menjawab pertanyaan/janji di HOOK klip 1 lalu menutup dengan undangan lembut yang diucapkan, mis. "datang dan rasakan sendiri"; tanpa harga/promo; jangan hanya deskripsi)' : 'PERJALANAN (penonton masuk ke cerita)');
    const prompt = `Kamu copywriter iklan properti premium yang ahli soft selling untuk Reels Instagram. Tulis ulang narasi suara untuk ${n} klip video "${format.title}".
Makna terselubung: ${format.meaning}. Persona penonton: ${persona.meaning}. Tahap funnel: ${FUNNEL_ROLE[input.funnel]}.
Konteks slot kalender: ${input.title} — ${input.brief.slice(0, 200)}.
Aturan:
- ${n} kalimat dibaca berurutan harus menjadi SATU alur cerita yang nyambung (pembuka -> perjalanan -> penutup), bukan kalimat lepas; jangan mengulang kata kunci atau pola kalimat yang sama antarklip.
- Tiap narasi 1 kalimat, maksimal ${VO_MAX_WORDS} kata (harus selesai diucapkan dalam 5 detik), sapaan "kamu", bahasa Indonesia hangat & natural sehari-hari (jangan kata aneh atau terjemahan kaku).
- TANPA harga, angka, promo, diskon, booking, ajakan membeli; jual perasaan dan momen, fitur hanya sebagai bagian cerita; selaras dengan aksi di layar.
Klip:
${format.shots.map((s, i) => `${i + 1}. peran: ${role(i)}; aksi: ${s.action}; emosi: ${s.emotion}; narasi awal: "${s.vo}"`).join('\n')}
Balas HANYA JSON {"vo":["...","..."]} dengan ${n} kalimat.`;
    const raw = await writeVo(prompt).catch(() => ({}) as Record<string, unknown>);
    const list = Array.isArray(raw.vo) ? raw.vo : [];
    vos = format.shots.map((s, i) => safeVo(list[i], s.vo));
    const last = vos.length - 1;
    if (!SOFT_INVITE.test(vos[last])) vos[last] = format.shots[last].vo;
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
  const houseType = resolveHouseType(`${input.title} ${input.brief}`, input.seed);
  const refs = resolveReferences(cluster, houseType, format.shots, input.seed);
  const shots = format.shots.map((s, i) => lightFromReference(s, refs[i]));
  const clips: PlannedClip[] = shots.map((shot, i) => ({
    index: i + 1,
    shot,
    vo: vos[i],
    prompt: compileClipPrompt(shot, vos[i], cluster, { first: i === 0, last: i === shots.length - 1, ref: refs[i] }),
    reference: refs[i].file,
    transitionIn: i === 0 ? 'none' : transitionBetween(shots[i - 1], shot),
  }));
  return {
    formatId: format.id,
    title: format.title,
    meaning: format.meaning,
    cluster,
    persona: input.persona,
    funnel: input.funnel,
    clips,
    hookType: format.hookType,
    bgmMood: bgmMoodFor(shots, input.seed),
    endLine: persona.endLine,
    targetSec: targetSecondsFor(clips.length),
    signature: { format: format.id, lights: shots.map((s) => s.light), moves: shots.map((s) => s.move), persona: input.persona, hook: format.hookType },
  };
}

/**
 * Kartu akhir per funnel — ditulis SISTEM dari pricelist resmi, bukan AI (prinsip BOFU: lembut di suara,
 * jelas di kartu). TOFU hanya kalimat penutup; MOFU + ajakan survei; BOFU + harga mulai per cluster & booking.
 * Pricelist kedaluwarsa -> tanpa angka.
 */
export function endCardFor(funnel: Funnel, cluster: string, endLine: string, today = new Date().toISOString().slice(0, 10)): string[] {
  const line1 = endLine.trim();
  if (funnel === 'TOFU') return line1 ? [line1] : [];
  if (funnel === 'MOFU') return [line1, 'Jadwalkan survei privat via WhatsApp'].filter(Boolean);
  if (today > PRICELIST_PERIOD.validUntil) return [line1, 'Pricelist terbaru & survei via WhatsApp'].filter(Boolean);
  const prices = PLAYBOOK_UNIT_CATALOG.filter((u) => u.cluster === cluster).map((u) => u.priceCashIdr);
  const min = prices.length ? Math.min(...prices) : PLAYBOOK_UNIT_CATALOG[0].priceCashIdr;
  const label = min >= 1e9 ? `Rp${String(Math.round(min / 1e8) / 10).replace('.', ',')} Miliar` : `Rp${Math.round(min / 1e6)} Jutaan`;
  return [line1, `${cluster} mulai ${label}`, 'Booking Rp5 Juta · Survei via WhatsApp'].filter(Boolean);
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
