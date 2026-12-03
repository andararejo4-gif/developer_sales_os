// Pilot 1 Reels dengan Video Director (MEMAKAI KREDIT FLOW — jalankan hanya dengan izin user).
// Alur sama dengan produksi: storyboard Director -> klip Flow mode Bahan + referensi fasad -> composer.
// Tidak menyentuh antrean media_render_queue dan tidak membuka HERMES_MEDIA_PAUSED.
// Jalankan di server: node pilot.mjs <outDir>
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { askWriter } from '../server/poster-engine';
import { composeBrandedReelsVideo } from '../server/video-composer';
import { endCardFor, planVideo, type VideoStoryboard } from '../server/video-director/director';

const OUT = path.resolve(process.argv[2] || 'tmp_video_pilot');
mkdirSync(OUT, { recursive: true });
const HERMES = (process.env.HERMES_API_URL || 'https://hermes.giivepro.com').replace(/\/+$/, '');
const KEY = process.env.FLOW_API_KEY || '';
const headers = { 'Content-Type': 'application/json', 'X-API-Key': KEY };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (...a: unknown[]) => console.log(`[pilot ${new Date().toISOString().slice(11, 19)}]`, ...a);

// Lanjutkan pilot yang terputus: storyboard & klip yang sudah ada dipakai ulang (hemat kredit).
const sbPath = path.join(OUT, 'storyboard.json');
const sb: VideoStoryboard = existsSync(sbPath) ? JSON.parse(readFileSync(sbPath, 'utf8')) : await planVideo(
  {
    title: 'Reels harian keluarga muda',
    brief: 'rumah pertama keluarga muda, rasa pulang yang tenang',
    cluster: 'Nagoya',
    persona: 'P1',
    funnel: 'TOFU',
    recentFormatIds: [],
    seed: `pilot:${new Date().toISOString().slice(0, 10)}`,
  },
  (prompt) => askWriter([{ role: 'user', content: prompt }], 0.5)
);
writeFileSync(path.join(OUT, 'storyboard.json'), JSON.stringify(sb, null, 2));
log(`format ${sb.formatId} (${sb.title}), ${sb.clips.length} klip, target ${sb.targetSec}s, cluster ${sb.cluster}`);

const clipPaths: string[] = [];
for (const clip of sb.clips) {
  const file = path.join(OUT, `clip_${clip.index}.mp4`);
  if (existsSync(file)) {
    clipPaths.push(file);
    log(`klip ${clip.index}: sudah ada, dilewati`);
    continue;
  }
  let jobId = '';
  for (let tries = 0; tries < 30 && !jobId; tries++) {
    const res = await fetch(`${HERMES}/v1/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ type: 'video', prompt: clip.prompt, aspect: '9:16', duration: '8', resolution: '720p', count: 1, lane: 'manual', reference: clip.reference }),
    });
    if ([409, 423, 429].includes(res.status)) {
      log(`Hermes sibuk/terkunci (${res.status}), tunggu 30s`);
      await sleep(30_000);
      continue;
    }
    const json = (await res.json().catch(() => ({}))) as { job_id?: string };
    if (!json.job_id) throw new Error(`enqueue gagal (${res.status}): ${JSON.stringify(json).slice(0, 200)}`);
    jobId = json.job_id;
  }
  log(`klip ${clip.index}: job ${jobId} (${clip.shot.frame} / ${clip.shot.move} / ${clip.shot.light}) ref=${clip.reference}`);
  let job: { status?: string; error?: string; files?: string[] } = {};
  const t0 = Date.now();
  while (!['done', 'failed'].includes(String(job.status)) && Date.now() - t0 < 14 * 60_000) {
    await sleep(10_000);
    job = (await (await fetch(`${HERMES}/v1/jobs/${jobId}`, { headers })).json().catch(() => job)) as typeof job;
  }
  if (job.status !== 'done' || !job.files?.length) throw new Error(`klip ${clip.index} gagal: ${job.error || job.status}`);
  const buf = Buffer.from(await (await fetch(`${HERMES}/v1/media/${encodeURIComponent(job.files[0])}`, { headers })).arrayBuffer());
  writeFileSync(file, buf);
  clipPaths.push(file);
  // Satu frame tengah per klip untuk ditinjau (fasad, teks, artefak).
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '4', '-i', file, '-frames:v', '1', path.join(OUT, `frame_${clip.index}.jpg`)]);
  log(`klip ${clip.index} selesai ${Math.round((Date.now() - t0) / 1000)}s, ${(buf.length / 1048576).toFixed(2)} MB`);
  await sleep(15_000);
}

const finalPath = path.join(OUT, 'final.mp4');
await composeBrandedReelsVideo({
  clipPaths,
  narrations: sb.clips.map((c) => c.vo),
  transitions: sb.clips.map((c) => c.transitionIn),
  bgmMood: sb.bgmMood,
  outputMp4Path: finalPath,
  endLine: sb.endLine,
  endCard: sb.funnel ? endCardFor(sb.funnel, sb.cluster, sb.endLine) : [],
});
log('SELESAI', finalPath);
process.exit(0);
