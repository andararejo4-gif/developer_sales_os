// Uji art director: buat brief + prompt dari konsep sistem, tanpa generate gambar.
import { PLAYBOOK_BUYER_PERSONAS, type PersonaCode } from '../src/lib/kb/playbook-v1-2-knowledge';
import { compileBannerPrompt, expectedTexts, requestBrief, signatureOf, type CardSignature, type PosterConcept } from '../server/poster-engine';

const concept = (stage: PosterConcept['stage'], cluster: PosterConcept['cluster'], pillarLabel: string, pillarFocus: string, code: PersonaCode): PosterConcept => {
  const p = PLAYBOOK_BUYER_PERSONAS[code];
  return { stage, cluster, pillarLabel, pillarFocus, audience: p.archetype, motivation: p.motivasi };
};
const CONCEPTS: PosterConcept[] = [
  concept('TOFU', 'ALL', 'Arsitektur Japandi Modern & Garasi Dalam', 'Townhouse boutique 2 lantai Japandi Modern, garasi dalam, tata ruang fungsional.', 'P1'),
  concept('MOFU', 'Tokyo', 'Keamanan Berlapis One-Gate RFID & Smart Living', 'One-gate RFID, satpam 24 jam, CCTV 4K, smart door lock, concierge 24/7.', 'P3'),
  concept('BOFU', 'Nagoya', 'Clubhouse Lengkap', 'Clubhouse di Cluster Nagoya: kolam renang, gym, cafe & resto, lounge, mini golf.', 'P2'),
];
const out = process.argv[2];
const recent: CardSignature[] = [];
for (const [i, c] of CONCEPTS.entries()) {
  const t = Date.now();
  try {
    const { brief, attempts } = await requestBrief(c, recent);
    recent.push(signatureOf(brief));
    const prompt = compileBannerPrompt(brief, c);
    await Bun.write(`${out}/brief${i + 1}.json`, JSON.stringify({ concept: c, brief, attempts, expected: expectedTexts(brief, c) }, null, 2));
    await Bun.write(`${out}/prompt${i + 1}.txt`, prompt);
    console.log(`#${i + 1} ${c.stage} ${Math.round((Date.now() - t) / 1000)}s percobaan=${attempts.length} prompt=${prompt.length}`, JSON.stringify(brief));
    attempts.forEach((a) => console.log('   ', a.step, a.issues.join(' | ') || 'lolos', '|', a.scores.map((x) => `${x.hook}=${x.score}`).join('; ')));
  } catch (err) {
    console.log(`#${i + 1} GAGAL`, err instanceof Error ? err.message : err);
  }
}
