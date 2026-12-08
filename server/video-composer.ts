// ============================================================================
// BRANDED REELS VIDEO COMPOSER (FFMPEG) - DEVELOPER SALES OS
// Klip Omni (narator + suasana, TANPA musik) -> grading 1080x1920 -> transisi dissolve/fadeblack
// -> backsound sistem dengan ducking -> subtitle mengikuti suara narator -> outro logo + kartu akhir.
// Rencana: docs/poster-engine/plan-video-v2-megah.md §9 (acuan /opt/video-clipper-agy di hades).
// ============================================================================

import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const FFMPEG_BIN =
  process.env.FFMPEG_PATH ||
  (process.platform === 'win32'
    ? 'C:\\Users\\user\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-8.1.2-full_build\\bin\\ffmpeg.exe'
    : 'ffmpeg');

const FFPROBE_BIN =
  process.env.FFPROBE_PATH ||
  (process.platform === 'win32'
    ? FFMPEG_BIN.replace(/ffmpeg\.exe$/i, 'ffprobe.exe')
    : 'ffprobe');

const BRAND_DIR = path.resolve(process.cwd(), 'public', 'brand');
const LOGO_PARK_PATH = path.join(BRAND_DIR, 'logo-the-park.png');
const OUTRO_VIDEO_PATH = process.env.VIDEO_OUTRO_PATH || path.join(BRAND_DIR, 'outro-the-park.mp4');
const BGM_DIR = process.env.VIDEO_BGM_DIR || path.join(BRAND_DIR, 'bgm');

/** Font pertama yang ada; kosong = fontconfig default. */
function fontOpt(candidates: string[]): string {
  const found = candidates.find((f) => existsSync(f));
  return found ? `fontfile='${found.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:')}':` : '';
}
// Font dibawa sendiri (Poppins, OFL) agar tampilan sama di laptop & server; DejaVu hanya cadangan.
const FONT_SUB = fontOpt([path.join(BRAND_DIR, 'fonts', 'Poppins-SemiBold.ttf'), '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']);
const FONT_CARD = fontOpt([path.join(BRAND_DIR, 'fonts', 'Poppins-Medium.ttf'), '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']);

/** Resolusi akhir 1080x1920: klip Omni 720p di-upscale lanczos agar tajam di layar HP. */
const OUT_W = 1080;
const OUT_H = 1920;

/**
 * Grading yang sama untuk semua klip (permintaan user 2026-12-03: warna megah, tajam, gradasi tegas):
 * vibrance mengangkat warna yang masih pucat tanpa membakar yang sudah jenuh, kontras ringan, unsharp tipis.
 */
const GRADE_FILTER = `scale=${OUT_W}:${OUT_H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${OUT_W}:${OUT_H},vibrance=intensity=0.22,eq=contrast=1.06:saturation=1.08:gamma=0.98,unsharp=5:5:0.65:5:5:0,fps=30,setsar=1,format=yuv420p`;

/** Transisi antarklip (disetujui user dari contoh 2026-12-03). */
export type ClipTransition = 'none' | 'fade' | 'fadeblack';
const TRANSITION_SEC: Record<Exclude<ClipTransition, 'none'>, number> = { fade: 0.7, fadeblack: 0.9 };

/**
 * Backsound sistem (Omni dilarang membuat musik). Lagu Incompetech CC BY 4.0 dari agent clipper hades:
 * kredit wajib dicantumkan di caption (`credit`). `lufs` = kekerasan terukur, untuk menyamakan level antarlagu.
 */
export const BGM_TRACKS = {
  // Tema disetujui user 2026-12-03: mellow / haru / tenang / hangat, TANPA drum (Airport Lounge dkk. ditolak).
  warm: { file: 'mellow_touching_moments.mp3', lufs: -28.1, credit: 'Music: "Touching Moments Two - Higher" by Kevin MacLeod (incompetech.com), CC BY 4.0' },
  haru: { file: 'haru_bittersweet.mp3', lufs: -16.3, credit: 'Music: "Bittersweet" by Kevin MacLeod (incompetech.com), CC BY 4.0' },
  fresh: { file: 'hangat_heartwarming.mp3', lufs: -17.9, credit: 'Music: "Heartwarming" by Kevin MacLeod (incompetech.com), CC BY 4.0' },
  tenang: { file: 'tenang_meditation_02.mp3', lufs: -23.0, credit: 'Music: "Meditation Impromptu 02" by Kevin MacLeod (incompetech.com), CC BY 4.0' },
} as const;
export type BgmMood = keyof typeof BGM_TRACKS;
/** Musik ±13 dB di bawah narator (-16 LUFS), turun lagi saat narator bicara. */
const BGM_BED_GAIN = 0.22;
/**
 * Pad outro tanpa drum (dibuat sekali dengan ffmpeg `aevalsrc`: akor D-A-C#-E hangat + denting 880 Hz
 * di 0,75 dtk saat logo menajam + aecho). Dipakai bila lagu utama dipakai.
 */
const OUTRO_PAD_PATH = path.join(BGM_DIR, 'outro_pad.wav');
const OUTRO_PAD_GAIN = 0.9;

export interface SubtitleSegment {
  startSec: number;
  endSec: number;
  text: string;
}

/** Teks aman untuk drawtext (kutip & backslash dibuang, titik dua diganti, koma & persen di-escape). */
function dt(text: string): string {
  return text.replace(/['\\]/g, '').replace(/:/g, ' ').replace(/,/g, '\\,').replace(/%/g, '\\%');
}

/** Pecah teks menjadi maks `maxLines` baris dengan panjang <= max karakter. */
function wrapLines(text: string, max: number, maxLines = 2): string[] {
  const lines: string[] = [''];
  for (const word of text.trim().split(/\s+/)) {
    const cur = lines[lines.length - 1];
    if ((cur + ' ' + word).trim().length > max && cur && lines.length < maxLines) lines.push(word);
    else lines[lines.length - 1] = (cur + ' ' + word).trim();
  }
  return lines;
}

const r2 = (n: number) => Number(n.toFixed(2));

async function probeDuration(inputPath: string, fallbackSec: number): Promise<number> {
  try {
    const { stdout } = await execFileAsync(
      FFPROBE_BIN,
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', inputPath],
      { timeout: 15000 }
    );
    const val = Number.parseFloat(stdout.trim());
    return Number.isFinite(val) && val > 0.5 ? val : fallbackSec;
  } catch {
    return fallbackSec;
  }
}

/**
 * Normalisasi 1 klip: grading 1080x1920 30fps; audio stereo 44.1 kHz, highpass, level disamakan
 * (-16 LUFS) supaya suara narator & suasana tidak naik-turun antarscene. Fade audio hanya di awal video;
 * sambungan antarklip diurus acrossfade.
 */
async function normalizeClip(inputPath: string, outputPath: string, maxSec: number, isFirst: boolean): Promise<number> {
  const dur = Math.min(await probeDuration(inputPath, maxSec), maxSec);
  const audio =
    `aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,highpass=f=95,` +
    `equalizer=f=3000:t=q:w=1.2:g=2.0,` +
    `acompressor=threshold=-22dB:ratio=2.2:attack=12:release=140,` +
    `loudnorm=I=-16:TP=-2:LRA=7,aresample=44100${isFirst ? ',afade=t=in:st=0:d=0.06' : ''}`;
  const common = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100'];
  try {
    await execFileAsync(
      FFMPEG_BIN,
      ['-y', '-i', inputPath, '-t', String(r2(dur)), '-filter_complex', `[0:v]${GRADE_FILTER}[v];[0:a]${audio}[a]`, '-map', '[v]', '-map', '[a]', ...common, outputPath],
      { timeout: 120000 }
    );
  } catch {
    // Klip tanpa stream audio: isi hening agar rantai crossfade tetap jalan.
    await execFileAsync(
      FFMPEG_BIN,
      ['-y', '-i', inputPath, '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100', '-t', String(r2(dur)),
        '-filter_complex', `[0:v]${GRADE_FILTER}[v]`, '-map', '[v]', '-map', '1:a', ...common, '-shortest', outputPath],
      { timeout: 120000 }
    );
  }
  return dur;
}

/**
 * Waktu narator bicara di dalam klip (detik): pita suara manusia (250-3500 Hz) + silencedetect.
 * Gagal/terlalu pendek -> perkiraan aman (0.6 .. durasi-1.2).
 */
async function detectSpeech(clipPath: string, dur: number): Promise<{ start: number; end: number }> {
  const fallback = { start: 0.6, end: Math.max(1.5, dur - 1.2) };
  try {
    const { stderr } = await execFileAsync(
      FFMPEG_BIN,
      ['-hide_banner', '-i', clipPath, '-af', 'highpass=f=250,lowpass=f=3500,silencedetect=n=-30dB:d=0.35', '-f', 'null', '-'],
      { timeout: 30000 }
    );
    const starts = [...stderr.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
    const ends = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
    // Suara mulai di akhir hening pertama yang dimulai ~0; berakhir di awal hening terakhir yang menyentuh ujung klip.
    const start = starts.length && starts[0] < 0.2 && ends.length ? ends[0] : 0.3;
    // Hanya hening yang menyentuh ujung klip (tanpa silence_end, atau berakhir di ujung) = akhir ucapan;
    // jeda di antara dua kalimat bukan akhir (bug pilot P-203: "Yuk, jadwalkan survei" terpotong).
    const lastStart = starts.length ? starts[starts.length - 1] : dur;
    const trailing = starts.length > 0 && (ends.length < starts.length || ends[ends.length - 1] >= dur - 0.3);
    const end = trailing && lastStart > start + 0.8 ? lastStart : dur - 0.3;
    if (end - start < 1) return fallback;
    return { start: r2(Math.max(0.2, start)), end: r2(Math.min(dur - 0.2, end)) };
  } catch {
    return fallback;
  }
}

/**
 * Normalisasi video outro resmi (public/brand/outro-the-park.mp4) ke 1080x1920 30fps + audio -16 LUFS
 * tanpa mengubah warna asli outro.
 */
/**
 * Sound logo outro sintetis (keputusan user 2026-12-04: tanpa suara bawaan outro, efek halus ala outro brand besar):
 * whoosh lembut (pink noise tersaring, naik-turun) -> chime akord Cmaj7 dengan gema -> pad hangat C3/G3,
 * semuanya fade-out mulus di ujung. Dibangkitkan ffmpeg (deterministik, tanpa berkas/lisensi musik).
 */
export function outroSfxFilter(dur: number): string {
  const S = 'sample_rate=44100';
  const chime = [523.25, 659.25, 783.99, 987.77, 1046.5].map(
    (f, i) => `sine=frequency=${f}:duration=${r2(dur)}:${S},volume=${i === 4 ? 0.08 : 0.16},afade=t=in:d=0.02,afade=t=out:st=0.03:d=${r2(dur - 0.8)}:curve=exp[c${i}]`
  );
  return [
    `anoisesrc=color=pink:amplitude=0.6:duration=1.4:${S},highpass=f=300,lowpass=f=1800,afade=t=in:d=0.8:curve=qsin,afade=t=out:st=0.75:d=0.65:curve=qsin,volume=0.09[wh]`,
    ...chime,
    `sine=frequency=2093:duration=${r2(dur)}:${S},tremolo=f=5:d=0.6,volume=0.04,afade=t=in:d=0.3,afade=t=out:st=0.4:d=${r2(dur - 1.2)}:curve=exp[sh]`,
    '[c0][c1][c2][c3][c4][sh]amix=inputs=6:normalize=0,aecho=0.8:0.6:90|180|300:0.35|0.22|0.12,adelay=700:all=1[ch]',
    `sine=frequency=130.81:duration=${r2(dur)}:${S},volume=0.06[p0]`,
    `sine=frequency=196:duration=${r2(dur)}:${S},volume=0.04[p1]`,
    `[p0][p1]amix=inputs=2:normalize=0,afade=t=in:st=0.4:d=0.8:curve=qsin,afade=t=out:st=${r2(dur - 1.6)}:d=1.5:curve=qsin[pd]`,
    `[wh][ch][pd]amix=inputs=3:normalize=0:duration=longest,atrim=0:${r2(dur)},aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,` +
      `loudnorm=I=-20:TP=-3:LRA=11,aresample=44100,afade=t=out:st=${r2(dur - 0.8)}:d=0.8:curve=qsin[a]`,
  ].join(';');
}

async function normalizeOutroVideo(
  inputPath: string,
  outputPath: string,
  trim?: { startSec: number; durSec: number; sfx?: boolean }
): Promise<number> {
  const full = await probeDuration(inputPath, 9.97);
  const dur = trim ? Math.min(trim.durSec, Math.max(0.5, full - trim.startSec)) : full;
  const vFilter = `scale=${OUT_W}:${OUT_H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${OUT_W}:${OUT_H},fps=30,setsar=1,format=yuv420p`;
  const aFilter = `aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,loudnorm=I=-16:TP=-2:LRA=9,aresample=44100,afade=t=out:st=${r2(Math.max(0.5, dur - 0.35))}:d=0.35`;
  await execFileAsync(
    FFMPEG_BIN,
    [
      '-y', ...(trim ? ['-ss', String(trim.startSec), '-t', String(r2(dur))] : []), '-i', inputPath,
      '-filter_complex', `[0:v]${vFilter}[v];${trim?.sfx ? outroSfxFilter(dur) : `[0:a]${aFilter}[a]`}`,
      '-map', '[v]', '-map', '[a]',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '160k', '-ar', '44100',
      outputPath,
    ],
    { timeout: 120000 }
  );
  return dur;
}

/**
 * Outro seamless (cadangan bila public/brand/outro-the-park.mp4 tidak ditemukan):
 * frame terakhir melarut ke latar blur emerald gelap (#0B3D2E@0.78), logo The Park di tengah.
 */
async function buildSeamlessBlurOutroClip(lastClipPath: string, outputPath: string, durationSec: number): Promise<void> {
  const lastFramePath = `${outputPath}.lastframe.png`;
  await execFileAsync(FFMPEG_BIN, ['-y', '-sseof', '-0.12', '-i', lastClipPath, '-frames:v', '1', lastFramePath], { timeout: 20000 });
  const filter = [
    `[0:v]format=rgba,scale=${OUT_W}:${OUT_H},setsar=1,split=2[bg_raw][bg_blur_src]`,
    `[bg_blur_src]gblur=sigma=40,drawbox=x=0:y=0:w=iw:h=ih:color=#0B3D2E@0.78:t=fill,fade=t=in:st=0:d=0.60:alpha=1[bg_blur]`,
    `[bg_raw][bg_blur]overlay=0:0:shortest=1[bg_done]`,
    `[1:v]format=rgba,scale=690:-1,pad=iw+180:ih+180:90:90:color=0x00000000,split=2[l_blur_src][l_sharp_src]`,
    `[l_blur_src]gblur=sigma=36,fade=t=in:st=0.55:d=0.18:alpha=1,fade=t=out:st=0.72:d=0.25:alpha=1[l_blur]`,
    `[l_sharp_src]fade=t=in:st=0.72:d=0.25:alpha=1[l_sharp]`,
    `[bg_done][l_blur]overlay=(W-w)/2:(H-h)/2-120:shortest=1[step1]`,
    `[step1][l_sharp]overlay=(W-w)/2:(H-h)/2-120:shortest=1,format=yuv420p[vout]`,
  ].join(';');
  try {
    await execFileAsync(
      FFMPEG_BIN,
      [
        '-y',
        '-loop', '1', '-t', String(durationSec), '-i', lastFramePath,
        '-loop', '1', '-t', String(durationSec), '-i', LOGO_PARK_PATH,
        '-f', 'lavfi', '-t', String(durationSec), '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
        '-filter_complex', filter,
        '-map', '[vout]', '-map', '2:a',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30',
        '-c:a', 'aac', '-b:a', '160k', '-ar', '44100',
        '-shortest',
        outputPath,
      ],
      { timeout: 60000 }
    );
  } finally {
    await fs.rm(lastFramePath, { force: true }).catch(() => {});
  }
}

/**
 * Rakit Reels bermerek dari 2-4 klip Omni.
 * - `narrations` (disarankan): narasi per klip; subtitle diselaraskan dengan suara narator yang terdeteksi.
 * - `subtitles`: jalur lama (waktu sudah dihitung pemanggil), dipakai bila `narrations` kosong.
 * - `transitions[i]`: transisi MASUK ke klip i (`fade` dissolve / `fadeblack`); default dissolve.
 * - `bgmMood`: backsound sistem; kosong = tanpa backsound.
 */
export async function composeBrandedReelsVideo(params: {
  clipPaths: string[];
  outputMp4Path: string;
  narrations?: string[];
  subtitles?: SubtitleSegment[];
  transitions?: ClipTransition[];
  bgmMood?: BgmMood;
  /** Tidak lagi membatasi durasi (klip dipakai utuh maks 8 dtk); dipertahankan untuk kompatibilitas. */
  targetTotalSec?: number;
  /** Kalimat penutup persona (baris 1 kartu akhir bila endCard kosong). */
  endLine?: string;
  /** Baris kartu akhir dari sistem (bukan AI), mis. harga resmi BOFU. */
  endCard?: string[];
  /** Video jualan v4: potong tiap klip tepat setelah ucapan selesai (maks 8 dtk). */
  trimToSpeech?: boolean;
  /** Video jualan v4: durasi dissolve antarklip (default per jenis transisi). */
  transitionSec?: number;
  /** Video jualan v4: potongan outro resmi (bagian kartu kontak); `sfx` = ganti suara outro dengan sound logo sintetis. */
  outroTrim?: { startSec: number; durSec: number; sfx?: boolean };
}): Promise<string> {
  const workDir = path.dirname(params.outputMp4Path);
  const baseName = path.basename(params.outputMp4Path, '.mp4');
  const tmpDir = path.join(workDir, `tmp_${baseName}`);
  await fs.mkdir(tmpDir, { recursive: true });

  const endCard = (params.endCard?.length ? params.endCard : params.endLine ? [params.endLine] : [])
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3);
  const outroSec = endCard.length > 1 ? 3.8 : 3.0;
  const n = params.clipPaths.length;

  try {
    // 1) Normalisasi + deteksi suara per klip.
    const clips: Array<{ path: string; dur: number; trimStart: number; speech: { start: number; end: number } }> = [];
    for (let i = 0; i < n; i++) {
      const p = path.join(tmpDir, `clip_${i + 1}.mp4`);
      // Video jualan: pangkas hening awal berlebih (>0,35 dtk -> sisakan 0,15 dtk, maks 0,7 dtk) dan
      // potong klip tepat setelah ucapan selesai (+0,35 dtk sebelum dissolve), agar ritme tetap rapat.
      const dur = await normalizeClip(params.clipPaths[i], p, 8.0, i === 0);
      // Deteksi batas ucap pada klip mentah sebelum kompresi/loudnorm mengangkat noise floor.
      const rawSpeech = await detectSpeech(params.clipPaths[i], dur);
      const trimStart = params.trimToSpeech && rawSpeech.start > 0.35 ? r2(Math.min(rawSpeech.start - 0.15, 0.7)) : 0;
      const speech = { start: r2(Math.max(0, rawSpeech.start - trimStart)), end: r2(Math.max(1, rawSpeech.end - trimStart)) };
      const avail = r2(Math.max(0.5, dur - trimStart));
      const used = params.trimToSpeech ? Math.min(avail, Math.max(4.5, r2(speech.end + 0.35 + (params.transitionSec ?? 0)))) : dur;
      clips.push({ path: p, dur: used, trimStart, speech });
    }

    // 2) Sambung klip dengan xfade (gambar) + acrossfade (suara); catat awal tiap klip di timeline.
    const starts: number[] = [0];
    let mergedPath = clips[0].path;
    let clipsEnd = clips[0].dur;
    if (n > 1) {
      const inputs = clips.flatMap((c) => ['-i', c.path]);
      // Video & audio dipotong serempak (trimStart..trimStart+dur) agar lip-sync tetap terkunci.
      const chain: string[] = clips.flatMap((c, i) => {
        const endT = r2(c.trimStart + c.dur);
        return [
          `[${i}:v]trim=start=${c.trimStart}:end=${endT},setpts=PTS-STARTPTS[tv${i}]`,
          `[${i}:a]atrim=start=${c.trimStart}:end=${endT},asetpts=PTS-STARTPTS[ta${i}]`,
        ];
      });
      let vCur = '[tv0]';
      let aCur = '[ta0]';
      let acc = clips[0].dur;
      for (let i = 1; i < n; i++) {
        const tr = params.transitions?.[i] && params.transitions[i] !== 'none' ? (params.transitions[i] as 'fade' | 'fadeblack') : 'fade';
        const d = params.transitionSec ?? TRANSITION_SEC[tr];
        const off = r2(acc - d);
        starts.push(off);
        chain.push(`${vCur}[tv${i}]xfade=transition=${tr}:duration=${d}:offset=${off}[xv${i}]`);
        chain.push(`${aCur}[ta${i}]acrossfade=d=${d}:c1=qsin:c2=qsin[xa${i}]`);
        vCur = `[xv${i}]`;
        aCur = `[xa${i}]`;
        acc = off + clips[i].dur;
      }
      clipsEnd = r2(acc);
      mergedPath = path.join(tmpDir, 'clips_merged.mp4');
      await execFileAsync(
        FFMPEG_BIN,
        ['-y', ...inputs, '-filter_complex', chain.join(';'), '-map', vCur, '-map', aCur,
          '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', mergedPath],
        { timeout: 180000 }
      );
    }

    // 3) Outro: pakai video outro resmi (outro-the-park.mp4) dengan dissolve halus 0.6 dtk (gambar & suara).
    //    Jika file outro resmi tidak ada, jatuh ke outro blur cadangan.
    const outroPath = path.join(tmpDir, 'outro.mp4');
    const fullPath = path.join(tmpDir, 'full.mp4');
    const useOfficialOutro = existsSync(OUTRO_VIDEO_PATH);
    let totalSec: number;
    if (useOfficialOutro) {
      const officialDur = await normalizeOutroVideo(OUTRO_VIDEO_PATH, outroPath, params.outroTrim);
      const trDur = params.outroTrim ? 0.35 : 0.6;
      const off = r2(Math.max(0.1, clipsEnd - trDur));
      await execFileAsync(
        FFMPEG_BIN,
        [
          '-y', '-i', mergedPath, '-i', outroPath,
          '-filter_complex', `[0:v][1:v]xfade=transition=fade:duration=${trDur}:offset=${off}[v];[0:a][1:a]acrossfade=d=${trDur}:c1=qsin:c2=qsin[a]`,
          '-map', '[v]', '-map', '[a]',
          '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
          '-c:a', 'aac', '-b:a', '160k', '-ar', '44100',
          fullPath,
        ],
        { timeout: 180000 }
      );
      totalSec = r2(off + officialDur);
    } else {
      await buildSeamlessBlurOutroClip(mergedPath, outroPath, outroSec);
      const concatListPath = path.join(tmpDir, 'concat.txt');
      await fs.writeFile(concatListPath, [mergedPath, outroPath].map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'), 'utf-8');
      await execFileAsync(
        FFMPEG_BIN,
        ['-y', '-f', 'concat', '-safe', '0', '-i', concatListPath, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', fullPath],
        { timeout: 120000 }
      );
      totalSec = r2(clipsEnd + outroSec);
    }

    // 4) Subtitle: ikuti suara narator per klip; tidak tumpang tindih dengan klip berikutnya.
    const subs: SubtitleSegment[] = params.narrations?.length
      ? clips
          .map((c, i) => {
            const nextStart = i + 1 < n ? starts[i + 1] + 0.1 : clipsEnd - 0.1;
            const start = r2(starts[i] + c.speech.start);
            const end = r2(Math.min(starts[i] + c.speech.end + 0.35, nextStart));
            return { startSec: start, endSec: Math.max(end, start + 1), text: params.narrations?.[i] || '' };
          })
          .filter((s) => s.text.trim())
      : (params.subtitles || []).filter((s) => s.text.trim());

    const draw: string[] = [];
    // Narasi panjang (video jualan) dipecah per 2 baris dan ditampilkan bergiliran, waktu sebanding jumlah huruf.
    const pages = subs.flatMap((sub) => {
      const all = wrapLines(sub.text.replace(/\n/g, ' '), 28, Infinity);
      const groups: string[][] = [];
      for (let k = 0; k < all.length; k += 2) groups.push(all.slice(k, k + 2));
      const total = all.join('').length || 1;
      let t = sub.startSec;
      return groups.map((g) => {
        const len = ((sub.endSec - sub.startSec) * g.join('').length) / total;
        const page = { startSec: r2(t), endSec: r2(t + len), lines: g };
        t += len;
        return page;
      });
    });
    for (const page of pages) {
      const alpha = `min(1,min((t-${page.startSec})/0.15,(${page.endSec}-t)/0.15))`;
      page.lines.forEach((line, idx) => {
        const y = Math.round(OUT_H * 0.7) + idx * 64 - (page.lines.length - 1) * 32;
        draw.push(
          `drawtext=${FONT_SUB}text='${dt(line)}':fontcolor=white:fontsize=48:shadowx=0:shadowy=2:shadowcolor=black@0.75:borderw=1:bordercolor=black@0.35:x=(w-text_w)/2:y=${y}:alpha='${alpha}':enable='between(t,${page.startSec},${page.endSec})'`
        );
      });
    }
    // Jangan tumpuk teks endCard bila memakai video outro resmi (sudah memuat logo & kontak lengkap).
    if (!useOfficialOutro) {
      endCard.forEach((line, i) => {
        const st = r2(clipsEnd + 1.0 + i * 0.3);
        draw.push(
          `drawtext=${FONT_CARD}text='${dt(line)}':fontcolor=white@${i === 0 ? '1.0' : '0.88'}:fontsize=${i === 0 ? 46 : 38}:shadowx=0:shadowy=2:shadowcolor=black@0.6:x=(w-text_w)/2:y=${1230 + i * 70}:alpha='min(1,max(0,(t-${st})/0.4))':enable='gte(t,${st})'`
        );
      });
    }

    // 5) Audio: TANPA musik BGM (keputusan user 2026-12-03: cukup suara manusia + suasana sekitar
    //    + audio asli video outro resmi), disamakan level akhir ke -14 LUFS.
    const vf = `[0:v]${draw.length ? draw.join(',') : 'null'}[vout]`;
    const af = '[0:a]loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.95[aout]';

    await execFileAsync(
      FFMPEG_BIN,
      [
        '-y',
        '-i', fullPath,
        '-filter_complex', `${vf};${af}`,
        '-map', '[vout]', '-map', '[aout]',
        '-t', String(totalSec),
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', '30',
        '-c:a', 'aac', '-b:a', '160k', '-ar', '44100',
        '-movflags', '+faststart',
        params.outputMp4Path,
      ],
      { timeout: 240000 }
    );

    return params.outputMp4Path;
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
