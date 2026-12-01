// Pilot 1 klip video (9:16, 8 detik, 720p) lewat Hermes Flow API dengan DNA arsitektur The Park Townhouse.
// Strict 1 klip saja, ditarik ke lokal docs/poster-engine/video-pilot/pilot_1.mp4.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ARCHITECTURE_LOCK, ROW_CONTINUITY_RULE } from '../server/pov-library';

const OUT_DIR = path.resolve(process.cwd(), 'docs', 'poster-engine', 'video-pilot');
mkdirSync(OUT_DIR, { recursive: true });

const HERMES = (process.env.HERMES_API_URL || 'https://hermes.giivepro.com').replace(/\/+$/, '');
const KEY = process.env.FLOW_API_KEY || 'kzjsGMv5mYYaku8Teb5ATc9ZxyJAqWVVJZLA3iQI';
const headers = { 'Content-Type': 'application/json', 'X-API-Key': KEY };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const prompt = [
  'Cinematic vertical 9:16 real estate Reels video (8 seconds), smooth slow gimbal push-in along the paved cluster lane of The Park Townhouse Sukoharjo at golden-to-blue-hour sunset.',
  ARCHITECTURE_LOCK,
  ROW_CONTINUITY_RULE,
  'CAMERA MOTION: starting from a low diagonal street angle on the right foreground, gliding smoothly leftward past the continuous row of 5 identical Japandi 2-storey townhouses (slanted roofs rising to the right, warm teak louvers, glowing trapezoid 2nd-floor windows revealing cozy sofa and pendant lamp inside, indoor teak garage with parked luxury SUV, warm garden bollard lights, wet paving reflecting golden sunset light). Natural warm Indonesian ambience, photorealistic 8K architectural cinematography, no text, no watermark.',
].join(' ');

writeFileSync(path.join(OUT_DIR, 'pilot_1_prompt.txt'), prompt, 'utf8');

const health = (await (await fetch(`${HERMES}/health`)).json()) as { queue_size?: number; chrome_ready?: boolean };
console.log('[VideoPilot] Hermes health:', health);

const t0 = Date.now();
const started = (await (
  await fetch(`${HERMES}/v1/generate`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      type: 'video',
      prompt,
      aspect: '9:16',
      duration: '8',
      resolution: '720p',
      count: 1,
    }),
  })
).json()) as { job_id?: string; detail?: string };

if (!started.job_id) {
  console.error('[VideoPilot] GAGAL enqueue:', started);
  process.exit(1);
}

console.log(`[VideoPilot] Enqueued job_id=${started.job_id}. Menunggu render & ekstraksi MP4...`);

let job: { status?: string; error?: string; files?: string[] } = {};
for (let i = 0; i < 96 && !['done', 'failed'].includes(String(job.status)); i++) {
  await sleep(5000);
  job = (await (await fetch(`${HERMES}/v1/jobs/${started.job_id}`, { headers })).json().catch(() => job)) as typeof job;
  if (i % 6 === 0) {
    console.log(`[VideoPilot] ${Math.round((Date.now() - t0) / 1000)}s status=${job.status}`);
  }
}

const secs = Math.round((Date.now() - t0) / 1000);
if (job.status !== 'done' || !job.files?.length) {
  console.error(`[VideoPilot] GAGAL (${secs}s):`, job.error || job.status);
  writeFileSync(path.join(OUT_DIR, 'result.json'), JSON.stringify({ ok: false, jobId: started.job_id, secs, job }, null, 2));
  process.exit(1);
}

const mediaUrl = `${HERMES}/v1/media/${job.files[0]}`;
const buf = Buffer.from(await (await fetch(mediaUrl, { headers })).arrayBuffer());
const outPath = path.join(OUT_DIR, 'pilot_1.mp4');
writeFileSync(outPath, buf);

const summary = {
  ok: true,
  jobId: started.job_id,
  secs,
  remoteFile: job.files[0],
  localFile: outPath,
  sizeBytes: buf.length,
  sizeMb: Number((buf.length / (1024 * 1024)).toFixed(2)),
};
writeFileSync(path.join(OUT_DIR, 'result.json'), JSON.stringify(summary, null, 2));
console.log('[VideoPilot] DONE!', summary);
