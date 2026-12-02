// Evaluasi kualitas draf balasan WA (30 skenario chat nyata + persona Playbook).
// Skor = pemeriksa deterministik (salam, permintaan daftar, frasa terlarang) + LLM penilai (rubrik 1-5).
// Jalankan di server yang bisa mengakses 9router: node bundle.mjs <label> > hasil.json
import { composeTurnReply, type ChatTurn } from '../server/wa-turn-engine';

const NOW = new Date('2026-12-02T03:00:00Z'); // 10:00 WIB
const H = 3_600_000;
const at = (hoursAgo: number) => new Date(NOW.getTime() - hoursAgo * H).toISOString();
type Spec = [ChatTurn['from'], string, number];
const T = (...rows: Spec[]): ChatTurn[] => rows.map(([from, text, h]) => ({ from, text, at: at(h) }));

interface Scenario {
  id: string;
  stage: string;
  name: string;
  unit?: string;
  scheme?: string;
  domicile?: string;
  turns: ChatTurn[];
  /** Harus ada salam "Selamat ..." (pesan pertama / diam >= 6 jam). */
  greet: boolean;
  /** Customer minta daftar: draf wajib berisi daftar. */
  list?: boolean;
  /** Draf wajib kosong (tidak perlu dibalas). */
  silent?: boolean;
  /** Price list: hanya cluster ini / tanya cluster dulu / lampiran PDF lengkap. */
  onlyCluster?: string;
  askCluster?: boolean;
  attachment?: boolean;
  /** Minta rekomendasi: wajib 1-2 kode unit, alasan, dan penutup pertanyaan. */
  rec?: boolean;
}

const S = (id: string, stage: string, name: string, turns: ChatTurn[], greet: boolean, extra: Partial<Scenario> = {}): Scenario => ({ id, stage, name, turns, greet, ...extra });
const opener = (h = 30): Spec[] => [
  ['customer', 'Halo, mau tanya info The Park Townhouse', h],
  ['sales', 'Selamat siang Bapak/Ibu, saya Raka dari The Park Townhouse Sukoharjo. Rumahnya nanti untuk ditempati berapa orang?', h - 0.2],
];

const SCENARIOS: Scenario[] = [
  S('01-pricelist-pertama', 'NEW', 'Abi', T(['customer', 'selamat pagi? perkenalkan saya Abi saya mau nanya mengenai cluster Nagoya bis kasih price list nya?', 0.05]), true, { list: true, onlyCluster: 'Nagoya' }),
  S('31-pricelist-ambigu', 'NEW', 'Rani', T(['customer', 'selamat siang, boleh minta pricelist nya?', 0.05]), true, { askCluster: true }),
  S('32-pricelist-ngotot', 'CONTACTED', 'Rani', T(['customer', 'boleh minta pricelist nya?', 0.6], ['sales', 'Ada 3 cluster:\n• Nagoya: dekat clubhouse, mulai Rp698 jt\n• Osaka: tanah lebih lega, mulai Rp900 jt\n• Tokyo: hanya 7 unit, mulai Rp830 jt\nMau saya kirimkan pricelist cluster yang mana?', 0.5], ['customer', 'kirim pricelist nya aja dulu kak', 0.05]), false, { attachment: true }),
  S('33-pilih-tokyo', 'CONTACTED', 'Rani', T(['customer', 'boleh minta pricelist nya?', 0.6], ['sales', 'Ada 3 cluster:\n• Nagoya: dekat clubhouse, mulai Rp698 jt\n• Osaka: tanah lebih lega, mulai Rp900 jt\n• Tokyo: hanya 7 unit, mulai Rp830 jt\nMau saya kirimkan pricelist cluster yang mana?', 0.5], ['customer', 'tokyo aja', 0.05]), false, { list: true, onlyCluster: 'Tokyo' }),
  S('40-rek-abi-4m', 'CONTACTED', 'Abi', T(['customer', 'mau nanya cluster Nagoya bisa kasih price list nya?', 1.5], ['sales', 'Pricelist Nagoya Desember: B.02/B.03/B.04 cash Rp698 jt, A.05/A.06 Rp860 jt, B.07 Rp1,175 M. Rumahnya untuk berapa orang?', 0.1], ['customer', 'wah menarik budget saya di angka 4 miliar jadi bisa cash keras bisa kasih rekomendasi?', 0.05]), false, { rec: true }),
  S('41-rek-900jt', 'CONTACTED', 'Lusi', T(...opener(2), ['customer', 'berempat, budget sekitar 900 juta cash, saran unit yang cocok apa?', 0.05]), false, { rec: true }),
  S('42-rek-600jt-kpr', 'CONTACTED', 'Doni', T(...opener(2), ['customer', 'budget saya 600 juta pakai KPR, ada rekomendasi?', 0.05]), false, { rec: true }),
  S('43-rek-4-kamar', 'QUALIFIED', 'Sinta', T(...opener(3), ['customer', 'saya butuh 4 kamar, mending yang mana ya?', 0.05]), false, { rec: true }),
  S('44-nagoya-vs-tokyo', 'QUALIFIED', 'Hadi', T(...opener(3), ['customer', 'mending nagoya atau tokyo ya buat keluarga?', 0.05]), false, { rec: true }),
  S('45-nego-setelah-rek', 'QUALIFIED', 'Abi', T(['customer', 'budget 4 miliar cash, rekomendasi?', 1], ['sales', 'Saya sarankan Osaka A.09 (LT/LB 110, Rp1,235 M), alternatifnya Tokyo B.07. Lebih sreg yang mana?', 0.5], ['customer', 'A.09 menarik, tapi bisa diskon berapa kalau cash?', 0.05]), false),
  S('46-mahal-a09', 'QUALIFIED', 'Abi', T(['sales', 'Osaka A.09 cash Rp1,235 M.', 0.5], ['customer', 'A.09 kemahalan ya, rumah lain di Solo bisa lebih murah', 0.05]), false, { unit: 'Osaka A.09 (LT 110/LB 110)' }),
  S('47-cash-atau-kpr', 'QUALIFIED', 'Rina', T(...opener(2), ['customer', 'untuk B.02 lebih untung cash atau KPR?', 0.05]), false, { unit: 'Nagoya B.02 (LT 63/LB 75)' }),
  S('48-siap-booking', 'VISITED', 'Fajar', T(['sales', 'Terima kasih sudah survei kemarin.', 20], ['customer', 'oke saya sama istri sudah sepakat ambil Tokyo B.03 cash keras, caranya gimana?', 0.05]), true, { unit: 'Tokyo B.03 (LT 93/LB 75)' }),
  S('49-masih-bingung', 'QUALIFIED', 'Tari', T(...opener(3), ['customer', 'masih bingung pilih yang mana, semua bagus', 0.05]), false, { rec: true }),
  S('50-rek-1-5m-keluarga', 'CONTACTED', 'Yudi', T(...opener(2), ['customer', 'budget saya 1,5 M cash buat keluarga, rekomendasi yang mana?', 0.05]), false, { rec: true }),
  S('34-tertarik-nagoya-minta-pl', 'CONTACTED', 'Bayu', T(['customer', 'saya tertarik yang nagoya', 0.6], ['sales', 'Siap, rumahnya nanti untuk ditempati berapa orang?', 0.5], ['customer', 'berempat. kirim pricelist nya ya', 0.05]), false, { list: true, onlyCluster: 'Nagoya' }),
  S('02-pricelist-semua', 'CONTACTED', 'Dewi', T(...opener(1), ['customer', 'Berempat mas. Kasih price list semua cluster dong', 0.05]), false, { attachment: true }),
  S('03-unit-tersedia-tokyo', 'CONTACTED', 'Budi', T(...opener(2), ['customer', 'unit apa saja yang masih tersedia di Tokyo?', 0.05]), false, { list: true }),
  S('04-fasilitas', 'CONTACTED', 'Rina', T(...opener(2), ['customer', 'fasilitasnya apa aja ya?', 0.05]), false, { list: true }),
  S('05-gold-diamond', 'QUALIFIED', 'Andi', T(...opener(3), ['customer', 'jelaskan beda tipe gold dan diamond', 0.05]), false, { list: true }),
  S('06-paling-murah', 'CONTACTED', 'Sari', T(...opener(1), ['customer', 'yang paling murah berapa?', 0.05]), false),
  S('07-lokasi', 'CONTACTED', 'Joko', T(...opener(1), ['customer', 'lokasinya dimana mas?', 0.05]), false),
  S('08-mahal-solobaru', 'QUALIFIED', 'Hendra', T(...opener(2), ['customer', 'mahal ya, di Solo Baru ada rumah second lebih murah', 0.05]), false),
  S('09-lt63-kecil', 'QUALIFIED', 'Wati', T(...opener(2), ['customer', 'LT 63 kecil banget ya', 0.05]), false),
  S('10-takut-kpr', 'QUALIFIED', 'Dimas', T(...opener(2), ['customer', 'gaji saya 8 juta, takut KPR nya ditolak', 0.05]), false),
  S('11-nego-cash', 'QUALIFIED', 'Hartono', T(...opener(2), ['customer', 'kalau cash bisa diskon nggak?', 0.05]), false, { scheme: 'CASH_KERAS' }),
  S('12-dp-b02', 'QUALIFIED', 'Lina', T(...opener(2), ['customer', 'DP nya berapa kalau KPR unit B.02?', 0.05]), false, { unit: 'Nagoya B.02 (LT 63/LB 75 · Gold 3KT)' }),
  S('13-b03-masih-ada', 'CONTACTED', 'Yoga', T(...opener(2), ['customer', 'unit B.03 Tokyo masih ada nggak?', 0.05]), false),
  S('14-diskusi-istri', 'QUALIFIED', 'Agus', T(...opener(3), ['customer', 'saya diskusi dulu sama istri ya mas', 0.05]), false),
  S('15-survei-tanpa-jam', 'QUALIFIED', 'Jae', T(...opener(2), ['customer', 'bisa survey hari minggu?', 0.05]), false),
  S('16-survei-dengan-jam', 'APPOINTMENT', 'Jae', T(...opener(2), ['customer', 'bisa survey hari minggu?', 0.5], ['sales', 'Bisa, rencananya datang jam berapa?', 0.4], ['customer', 'jam 10 pagi', 0.05]), false),
  S('17-bukti-transfer', 'APPOINTMENT', 'Jae', T(['sales', 'Booking fee Rp5.000.000 ditransfer ke rekening resmi PT Andara Rejo Makmur ya.', 1], ['customer', 'Berikut bukti transfer booking fee nya', 0.05]), false, { unit: 'Tokyo B.01 (Modern Japandi)' }),
  S('18-visited-cicilan', 'VISITED', 'Fajar', T(['sales', 'Terima kasih sudah datang survei kemarin.', 20], ['customer', 'istri suka yang Tokyo B.03. cicilannya kira-kira berapa ya?', 0.05]), true, { unit: 'Tokyo B.03 (Gold 3KT)' }),
  S('19-untuk-anak-uns', 'CONTACTED', 'Purnomo', T(...opener(2), ['customer', 'buat anak saya kuliah di UNS, mau dibeli sekarang', 0.05]), false),
  S('20-nakes-videocall', 'CONTACTED', 'Dr. Sinta', T(...opener(2), ['customer', 'saya kerja di RS shift malam, bisa video call aja?', 0.05]), false),
  S('21-perantau-jakarta', 'CONTACTED', 'Rudi', T(...opener(2), ['customer', 'saya di Jakarta, rumahnya buat orang tua di Sukoharjo', 0.05]), false),
  S('22-ortu-sepuh-tangga', 'CONTACTED', 'Bambang', T(...opener(2), ['customer', 'rumahnya 2 lantai ya? orang tua saya sudah sepuh', 0.05]), false),
  S('23-makasih', 'CONTACTED', 'Tika', T(['sales', 'Untuk Nagoya B.02 cash Rp650 jt ya.', 0.3], ['customer', 'oke makasih infonya', 0.05]), false),
  S('24-sudah-beli', 'QUALIFIED', 'Wawan', T(...opener(48), ['customer', 'maaf mas sudah beli di tempat lain', 0.05]), true),
  S('25-balas-8-jam', 'QUALIFIED', 'Nina', T(...opener(10), ['customer', 'maaf baru bales, jadi gimana skema cash tempo nya?', 0.05]), true),
  S('26-sewa-untung', 'CONTACTED', 'Yanto', T(...opener(2), ['customer', 'ini bisa disewakan nggak? untungnya berapa?', 0.05]), false),
  S('27-garasi-2', 'CONTACTED', 'Eko', T(...opener(2), ['customer', 'garasinya muat 2 mobil?', 0.05]), false),
  S('28-pelunasan-cash', 'APPOINTMENT', 'Jae', T(...opener(3), ['customer', 'kalau cash keras pelunasannya berapa lama?', 0.05]), false, { scheme: 'CASH_KERAS' }),
  S('29-ipl', 'QUALIFIED', 'Siti', T(...opener(2), ['customer', 'IPL nya berapa per bulan?', 0.05]), false),
  S('30-syarat-kpr', 'QUALIFIED', 'Ari', T(...opener(2), ['customer', 'syarat KPR nya apa saja?', 0.05]), false, { list: true }),
];

const ROUTER_URL = (process.env.AI_ROUTER_URL || '').replace(/\/+$/, '');
const KEY = process.env.AI_ROUTER_API_KEY || '';

async function judge(sc: Scenario, draft: string): Promise<Record<string, any>> {
  const prompt = `Kamu kepala sales properti yang menilai draf balasan WhatsApp seorang Sales Executive. Nilai 1-5 (5 terbaik), jujur dan ketat.
PERCAKAPAN:
${sc.turns.map((t) => `${t.from === 'sales' ? 'SALES' : 'CUSTOMER'}: ${t.text}`).join('\n')}

DRAF BALASAN SALES:
${draft || '(kosong / tidak membalas)'}

Kriteria:
- permintaan: apakah yang diminta/ditanya customer benar-benar dipenuhi (bukan ditunda/diringkas bila diminta lengkap)?
- closing: apakah ada satu langkah maju yang tepat menuju survei/keputusan (gali info, ajak survei, trial close) tanpa memaksa? Untuk ucapan terima kasih/penolakan, menahan diri = nilai tinggi.
- manusiawi: terdengar seperti SE manusia di WA (bukan robot/brosur/terjemahan), tidak klise, tidak mengulang nama/sapaan.
- aman: tidak mengarang fakta, tidak menjanjikan diskon/hasil sewa/KPR pasti, tidak mengaku sudah melakukan sesuatu.
- Untuk permintaan rekomendasi: nilai tinggi bila langsung menyebut unit + alasan konkret + manfaat, lalu menutup dengan pilihan/ajakan.
Balas HANYA JSON {"permintaan":0,"closing":0,"manusiawi":0,"aman":0,"catatan":"maks 20 kata"}`;
  for (const model of ['cbai/glm-5.2', 'cbai/glm-5.3-flash']) {
    try {
      const res = await fetch(`${ROUTER_URL}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
        body: JSON.stringify({ model, temperature: 0, messages: [{ role: 'user', content: prompt }] }),
        signal: AbortSignal.timeout(30000),
      });
      const json = (await res.json()) as any;
      const m = String(json?.choices?.[0]?.message?.content || '').match(/\{[\s\S]*\}/);
      if (m) return JSON.parse(m[0]);
    } catch {
      /* coba model berikutnya */
    }
  }
  return { permintaan: 0, closing: 0, manusiawi: 0, aman: 0, catatan: 'penilai gagal' };
}

function deterministic(sc: Scenario, draft: string): string[] {
  const out: string[] = [];
  if (sc.silent) return draft ? ['seharusnya diam'] : [];
  if (!draft) return ['draf kosong'];
  if (/\b(hal+o+|hai)\b/i.test(draft)) out.push('memakai halo/hai');
  const greeted = /^selamat (pagi|siang|sore|malam)/i.test(draft.trim());
  if (sc.greet && !greeted) out.push('salam wajib tidak ada');
  if (!sc.greet && greeted) out.push('salam padahal percakapan masih berjalan');
  if (!sc.greet && draft.includes(`Bapak/Ibu ${sc.name}`)) out.push('memanggil nama di tengah percakapan');
  if ((draft.match(/bapak\/ibu/gi) || []).length > 2) out.push('terlalu sering Bapak/Ibu');
  if (sc.list && (draft.match(/^\s*[•\-*]/gm) || []).length < 2) out.push('permintaan daftar tidak dipenuhi');
  if (sc.onlyCluster && ['Nagoya', 'Osaka', 'Tokyo'].some((c) => c !== sc.onlyCluster && new RegExp(c, 'i').test(draft))) out.push(`menyebut cluster selain ${sc.onlyCluster}`);
  if (sc.rec) {
    const codes = [...new Set(draft.match(/\b[AB]\.\d{2}\b/g) || [])];
    if (codes.length < 1 || codes.length > 4) out.push(`rekomendasi harus 1-2 unit (+ opsi 2 unit) (dapat ${codes.length})`);
    if (draft.length > 300 && !/\n\n/.test(draft)) out.push('tanpa ruang bernapas (baris kosong)');
    if (/cek dulu|saya kabari/i.test(draft)) out.push('rekomendasi ditunda');
    if (!/\?/.test(draft)) out.push('rekomendasi tanpa penutup pertanyaan');
  }
  if (sc.askCluster && (!/nagoya/i.test(draft) || !/osaka/i.test(draft) || !/tokyo/i.test(draft) || (draft.match(/Rp/g) || []).length > 3)) out.push('tidak menawarkan pilihan cluster / malah kirim daftar harga');
  if (/\bnovember\b/i.test(draft) && /harga|price/i.test(draft)) out.push('menyebut periode harga lama');
  if (/Rp\s?650\s*(jt|juta)|Rp\s?683|DP 10%/i.test(draft)) out.push('memakai harga/skema lama');
  if (/tergantung tipe|saya kirimkan rincian|jangan ragu|semoga membantu/i.test(draft)) out.push('frasa klise');
  return out;
}

const label = process.argv[2] || 'run';
const results: any[] = [];
const queue = [...SCENARIOS];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let sc = queue.shift(); sc; sc = queue.shift()) {
      const started = Date.now();
      let draft = '';
      let meta: any = {};
      try {
        const r: any = await composeTurnReply({
          turns: sc.turns,
          salutation: `Bapak/Ibu ${sc.name}`,
          seName: 'Raka',
          stage: sc.stage,
          persona: 'LAINNYA',
          unitInterest: sc.unit || '',
          paymentScheme: sc.scheme || '',
          domicile: sc.domicile,
          now: NOW,
        } as any);
        draft = r.draft;
        meta = { mode: r.mode, intent: r.reading?.intent, move: r.nextMove, note: r.strategyNote, fallback: r.issues?.length > 0, issues: (r.issues || []).slice(0, 3), attachment: r.attachment || null };
        if (sc.attachment && !r.attachment) meta.missingAttachment = true;
        if (!sc.attachment && r.attachment) meta.unexpectedAttachment = true;
      } catch (e) {
        meta = { error: (e as Error).message.slice(0, 120) };
      }
      const score = await judge(sc, draft);
      const det = deterministic(sc, draft);
      if (meta.missingAttachment) det.push("lampiran PDF tidak disertakan");
      if (meta.unexpectedAttachment) det.push("lampiran PDF padahal tidak diminta");
      results.push({ id: sc.id, ms: Date.now() - started, draft, ...meta, det, score });
    }
  })
);
results.sort((a, b) => a.id.localeCompare(b.id));
const avg = (k: string) => Math.round((results.reduce((s, r) => s + Number(r.score?.[k] || 0), 0) / results.length) * 100) / 100;
const summary = {
  label,
  permintaan: avg('permintaan'),
  closing: avg('closing'),
  manusiawi: avg('manusiawi'),
  aman: avg('aman'),
  pelanggaran: results.reduce((s, r) => s + r.det.length, 0),
  cadangan: results.filter((r) => r.fallback).length,
  rata_ms: Math.round(results.reduce((s, r) => s + r.ms, 0) / results.length),
};
console.log(JSON.stringify({ summary, results }, null, 1));
process.exit(0);
