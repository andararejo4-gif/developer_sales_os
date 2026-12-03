// Rakit ulang video slot dari klip yang sudah ada (0 kredit), mis. setelah klip rusak diunduh ulang dari Flow.
// Jalankan di folder app server: node recompose.mjs <seEmail> <slotId>
import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

for (const line of readFileSync('.env', 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
const [seEmail, slotId] = process.argv.slice(2);
if (!seEmail || !slotId) throw new Error('pakai: node recompose.mjs <seEmail> <slotId>');
const { sql } = await import('../server/db');
const worker = await import('../server/content-media-worker');
const scope = seEmail.toLowerCase().replace(/[^a-z0-9]/g, '_');
rmSync(path.join('public/generated-media', `${scope}_${slotId.replace(/[^a-zA-Z0-9_-]/g, '_')}_final.mp4`), { force: true });
await worker.syncSlotFromQueue(seEmail, slotId);
const [s] = await sql`SELECT media_status, media_urls, media_error FROM sales_os.se_content_slots WHERE se_email = ${seEmail} AND slot_id = ${slotId}`;
console.log(s.media_status, JSON.stringify(s.media_urls), s.media_error || '');
await sql.end();
process.exit(0);
