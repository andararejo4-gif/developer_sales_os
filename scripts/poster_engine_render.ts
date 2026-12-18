// Uji render: ambil brief dari poster_engine_briefs, generate SATU gambar per brief lewat Hermes, periksa, tempel logo. Tanpa pengulangan.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { inspectPoster } from '../server/poster-engine';

const [dir, outDir, ...ids] = process.argv.slice(2);
const HERMES = (process.env.HERMES_API_URL || 'https://hermes.giivepro.com').replace(/\/+$/, '');
const key = process.env.FLOW_API_KEY || '';
if (!key) throw new Error('FLOW_API_KEY belum diset');
const headers = { 'Content-Type': 'application/json', 'X-API-Key': key };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

for (const [n, id] of ids.entries()) {
  if (n > 0) await sleep(60_000);
  const { expected } = JSON.parse(readFileSync(`${dir}/brief${id}.json`, 'utf8')) as { expected: string[] };
  const prompt = readFileSync(`${dir}/prompt${id}.txt`, 'utf8');
  const health = (await (await fetch(`${HERMES}/health`)).json()) as { queue_size?: number };
  if (health.queue_size !== 0) throw new Error('antrean Hermes sedang dipakai');
  const t = Date.now();
  const started = (await (
    await fetch(`${HERMES}/v1/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ type: 'image', prompt, aspect: '3:4', count: 1, model: 'Nano Banana Pro', reference: 'ref-fasad-baris.jpg' }),
    })
  ).json()) as { job_id?: string };
  let job: { status?: string; error?: string; files?: string[] } = {};
  for (let i = 0; i < 60 && !['done', 'failed'].includes(String(job.status)); i++) {
    await sleep(5000);
    job = await (await fetch(`${HERMES}/v1/jobs/${started.job_id}`, { headers })).json().catch(() => job);
  }
  const secs = Math.round((Date.now() - t) / 1000);
  if (job.status !== 'done' || !job.files?.length) {
    console.log(`#${id} GAGAL ${started.job_id} ${secs}s ${job.error}`);
    continue;
  }
  const buf = Buffer.from(await (await fetch(`${HERMES}/v1/media/${job.files[0]}`, { headers })).arrayBuffer());
  const raw = `${outDir}/engine_${id}_raw.jpg`;
  const final = `${outDir}/engine_${id}.png`;
  writeFileSync(raw, buf);
  writeFileSync(final, buf);
  let logo = 'ok';
  try {
    execFileSync('python', ['server/poster-composer.py', JSON.stringify({ image_path: final, logo_path: 'public/brand/logo-the-park.png', layout: 'banner' })], { stdio: 'pipe' });
  } catch (err) {
    logo = String((err as { stderr?: Buffer }).stderr || err).trim();
  }
  const check = await inspectPoster(buf, expected);
  console.log(`#${id} ${started.job_id} ${secs}s logo=${logo} lolos=${check.ok} ${check.problems.join(' | ')}`);
  writeFileSync(`${dir}/check${id}.json`, JSON.stringify(check, null, 2));
}
