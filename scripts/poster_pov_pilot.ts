// Pilot 5 gambar berurutan (4 carousel + 1 poster penutup) lewat Hermes Flow API.
// Strict sequential 1-at-a-time dengan jeda cooldown 25 detik antar gambar agar aman.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { planCarousel } from '../server/poster-planner';
import type { PosterConcept } from '../server/poster-engine';

const OUT_DIR = path.resolve(process.cwd(), 'docs', 'poster-engine', 'pov-pilot');
mkdirSync(OUT_DIR, { recursive: true });

const HERMES = (process.env.HERMES_API_URL || 'https://hermes.giivepro.com').replace(/\/+$/, '');
const KEY = process.env.FLOW_API_KEY || 'kzjsGMv5mYYaku8Teb5ATc9ZxyJAqWVVJZLA3iQI';
const headers = { 'Content-Type': 'application/json', 'X-API-Key': KEY };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const concept: PosterConcept = {
  stage: 'TOFU',
  cluster: 'ALL',
  pillarLabel: 'Arsitektur Japandi Modern & Garasi Dalam',
  pillarFocus: 'Townhouse boutique 2 lantai Japandi Modern, garasi dalam, ruang keluarga lega di pusat kota Sukoharjo',
  audience: 'Keluarga Muda Sukoharjo & Solo Baru',
  motivation: 'Ingin hunian modern siap huni, tenang, dan aman untuk keluarga',
};

const slides = await planCarousel(
  {
    concept,
    recent: [],
    used: [],
    seed: 'pilot-v2-5slides-01',
    budgetMs: 1, // deterministik cepat agar hemat waktu
  },
  95
);

console.log(`Planned ${slides.length} slides:`);
slides.forEach((s, i) => {
  console.log(`  [${i + 1}] layout=${s.meta.layout} pov=${s.meta.pov} card=${s.meta.cardStyle} ref=${s.meta.reference || 'none'} | "${s.headline}"`);
});

const onlyArg = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1];
const onlyNums = onlyArg ? new Set(onlyArg.split(',').map((n) => Number(n.trim()))) : null;

const manifest: any[] = [];
let ranCount = 0;

for (const [idx, s] of slides.entries()) {
  const num = idx + 1;
  if (onlyNums && !onlyNums.has(num)) continue;
  if (ranCount > 0) {
    console.log(`[Pilot] Cooldown 25 detik sebelum slide #${num}...`);
    await sleep(25_000);
  }
  ranCount++;

  // Pastikan antrean Hermes kosong sebelum submit
  for (let w = 0; w < 24; w++) {
    const health = (await (await fetch(`${HERMES}/health`)).json().catch(() => ({}))) as { queue_size?: number };
    if (health.queue_size === 0) break;
    console.log(`[Pilot] Menunggu antrean Hermes kosong (queue=${health.queue_size})...`);
    await sleep(5000);
  }

  const t0 = Date.now();
  const payload: Record<string, unknown> = {
    type: 'image',
    prompt: s.prompt,
    aspect: '3:4',
    count: 1,
    model: s.meta.model || 'Nano Banana Pro',
  };
  if (s.meta.reference) payload.reference = s.meta.reference;

  writeFileSync(path.join(OUT_DIR, `slide_${num}_prompt.txt`), s.prompt, 'utf8');

  const started = (await (
    await fetch(`${HERMES}/v1/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    })
  ).json()) as { job_id?: string; detail?: string };

  if (!started.job_id) {
    console.log(`[Pilot] #${num} GAGAL enqueue:`, started);
    manifest.push({ slide: num, ok: false, error: started.detail || 'no job_id', meta: s.meta });
    continue;
  }

  console.log(`[Pilot] #${num} enqueued job_id=${started.job_id} (pov=${s.meta.pov}, card=${s.meta.cardStyle})`);

  let job: { status?: string; error?: string; files?: string[] } = {};
  for (let i = 0; i < 60 && !['done', 'failed'].includes(String(job.status)); i++) {
    await sleep(5000);
    job = (await (await fetch(`${HERMES}/v1/jobs/${started.job_id}`, { headers })).json().catch(() => job)) as typeof job;
  }

  const secs = Math.round((Date.now() - t0) / 1000);
  if (job.status !== 'done' || !job.files?.length) {
    console.log(`[Pilot] #${num} GAGAL (${secs}s): ${job.error || job.status}`);
    manifest.push({ slide: num, ok: false, jobId: started.job_id, secs, error: job.error || job.status, meta: s.meta });
    continue;
  }

  const buf = Buffer.from(await (await fetch(`${HERMES}/v1/media/${job.files[0]}`, { headers })).arrayBuffer());
  const rawPath = path.join(OUT_DIR, `slide_${num}_raw.jpg`);
  const finalPath = path.join(OUT_DIR, `slide_${num}.png`);
  writeFileSync(rawPath, buf);
  writeFileSync(finalPath, buf);

  let logoStatus = 'ok';
  try {
    execFileSync(
      'python',
      [
        'server/poster-composer.py',
        JSON.stringify({
          image_path: finalPath,
          logo_path: 'public/brand/logo-the-park.png',
          layout: s.meta.layout,
        }),
      ],
      { stdio: 'pipe' }
    );
  } catch (err) {
    logoStatus = String((err as { stderr?: Buffer }).stderr || err).trim();
  }

  console.log(`[Pilot] #${num} DONE (${secs}s) -> ${path.basename(finalPath)} | logo=${logoStatus}`);
  manifest.push({
    slide: num,
    ok: true,
    jobId: started.job_id,
    secs,
    rawFile: rawPath,
    finalFile: finalPath,
    logoStatus,
    pov: s.meta.pov,
    cardStyle: s.meta.cardStyle,
    layout: s.meta.layout,
    headline: s.headline,
  });
}

writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
console.log(`[Pilot] Selesai! Manifest tersimpan di ${path.join(OUT_DIR, 'manifest.json')}`);
