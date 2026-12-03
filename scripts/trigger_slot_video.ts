// Picu generate media 1 slot kalender lewat jalur worker produksi (MEMAKAI KREDIT FLOW — hanya dengan izin user).
// Sama dengan tombol generate di aplikasi: enqueueSlotMediaViaHermes -> pollActiveHermesJobs -> syncSlotFromQueue
// (composer). Jeda HERMES_MEDIA_PAUSED dibuka HANYA di proses ini; API pm2 tetap dijeda, jadi slot lain tidak jalan.
// Jalankan di folder app server: node trigger.mjs <seEmail> <slotId>
import { readFileSync } from 'node:fs';

for (const line of readFileSync('.env', 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
process.env.HERMES_MEDIA_PAUSED = 'false';

const [seEmail, slotId] = process.argv.slice(2);
if (!seEmail || !slotId) throw new Error('pakai: node trigger.mjs <seEmail> <slotId>');

const { sql } = await import('../server/db');
const worker = await import('../server/content-media-worker');
const log = (...a: unknown[]) => console.log(`[trigger ${new Date().toISOString().slice(11, 19)}]`, ...a);

const pending = await sql`SELECT count(*)::int AS n FROM sales_os.media_render_queue WHERE status IN ('PENDING','PROCESSING','LOCAL_PENDING') AND NOT (se_email = ${seEmail} AND slot_id = ${slotId})`;
if (pending[0].n > 0) throw new Error(`antrean berisi ${pending[0].n} job slot lain — batal agar tidak ikut terproses`);

const health = await worker.getHermesHealth();
log('hermes', JSON.stringify(health));

const [row] = await sql`SELECT * FROM sales_os.se_content_slots WHERE se_email = ${seEmail} AND slot_id = ${slotId}`;
if (!row) throw new Error('slot tidak ditemukan');
const enq = await worker.enqueueSlotMediaViaHermes({
  seEmail,
  slotId,
  format: String(row.format),
  funnelStage: String(row.funnel_stage || 'TOFU'),
  title: String(row.title || ''),
  brief: String(row.brief || ''),
  visualPrompt: String(row.visual_prompt || row.brief || ''),
  durationSeconds: Number(row.duration_seconds ?? 20),
  slideDeck: Array.isArray(row.slide_deck) ? row.slide_deck : undefined,
});
await sql`
  UPDATE sales_os.se_content_slots
  SET media_status = ${enq.ok ? 'GENERATING' : 'FAILED'}, target_media_count = ${enq.targetCount},
      hermes_job_ids = ${sql.json(enq.jobs as any)}, media_urls = '[]'::jsonb, media_error = ${enq.error || null}, updated_at = NOW()
  WHERE se_email = ${seEmail} AND slot_id = ${slotId}
`;
if (!enq.ok) throw new Error(enq.error);
const q = await sql`SELECT slide_index, render_meta->>'videoFormat' AS f, render_meta->>'vo' AS vo, render_meta->>'transition' AS tr, render_meta->>'reference' AS ref, render_meta->>'bgmMood' AS bgm, prompt
  FROM sales_os.media_render_queue WHERE se_email = ${seEmail} AND slot_id = ${slotId} AND status = 'PENDING' ORDER BY slide_index`;
for (const r of q) log(`klip ${r.slide_index} [${r.f}] tr=${r.tr} bgm=${r.bgm} ref=${r.ref}\n  VO: ${r.vo}\n  PROMPT: ${r.prompt}`);

const started = Date.now();
while (Date.now() - started < 90 * 60_000) {
  await worker.pollActiveHermesJobs();
  const [s] = await sql`SELECT media_status, media_urls, media_error FROM sales_os.se_content_slots WHERE se_email = ${seEmail} AND slot_id = ${slotId}`;
  const st = await sql`SELECT slide_index, status FROM sales_os.media_render_queue WHERE se_email = ${seEmail} AND slot_id = ${slotId} AND status <> 'CANCELLED' ORDER BY slide_index`;
  log(s.media_status, st.map((x: any) => `${x.slide_index}:${x.status}`).join(' '));
  if (['READY', 'FAILED'].includes(String(s.media_status))) {
    log('SELESAI', s.media_status, JSON.stringify(s.media_urls), s.media_error || '');
    break;
  }
  await new Promise((r) => setTimeout(r, 15_000));
}
await sql.end();
process.exit(0);
