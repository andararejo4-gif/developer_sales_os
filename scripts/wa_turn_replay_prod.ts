// Replay kasus chat nyata (Des 2026) lewat turn-engine + aturan tahap pipeline. Jalankan di server yang bisa akses 9router.
import { composeTurnReply, type ChatTurn } from '../server/wa-turn-engine';
import { nextPipelineStage } from '../server/wa-baileys';

const at = (m: number) => new Date(Date.UTC(2026, 11, 1, 2, m)).toISOString();
const t = (from: ChatTurn['from'], text: string, m: number): ChatTurn => ({ from, text, at: at(m) });

const cases: Array<{ name: string; stage: string; unit: string; turns: ChatTurn[] }> = [
  {
    name: 'Survei tanpa jam',
    stage: 'CONTACTED',
    unit: 'Cluster Tokyo (unit belum dipilih)',
    turns: [
      t('customer', 'Halo, saya mau tanya untuk the park townhouse, cluster tokyo', 0),
      t('sales', 'Halo, saya Nefa dari The Park Townhouse Sukoharjo. Cluster Tokyo ada tipe Gold (3 KT) dan Diamond (4 KT). Bapak/Ibu lebih tertarik tipe berapa kamar?', 1),
      t('customer', '4 kamar bu. Apakah saya bisa survey hari sabtu?', 5),
    ],
  },
  {
    name: 'Survei dengan jam',
    stage: 'APPOINTMENT',
    unit: 'Cluster Tokyo (unit belum dipilih)',
    turns: [
      t('customer', '4 kamar bu. Apakah saya bisa survey hari sabtu?', 5),
      t('sales', 'Bapak/Ibu Jae, untuk tipe Diamond 4 kamar boleh, Sabtu rencananya datang jam berapa?', 6),
      t('customer', 'Bagaimana jika jam 4 sore bu?', 8),
    ],
  },
  {
    name: 'Unit B 1 cash keras, tanya persiapan & pelunasan',
    stage: 'APPOINTMENT',
    unit: 'Tokyo A.01 (LT 72/LB 90 · Signature 3KT)',
    turns: [
      t('customer', 'Saya ambil unit B 1 cluster tokyo, bayar cash keras saja', 10),
      t('sales', 'Baik Bapak/Ibu Jae, Tokyo B.01 dengan cash keras ya. Nanti saya bantu siapkan prosesnya.', 11),
      t('customer', 'Apa saja yg perlu saya siapkan? Dan kapan pelunasannya?', 13),
    ],
  },
  {
    name: 'Kirim bukti transfer',
    stage: 'APPOINTMENT',
    unit: 'Tokyo B.01 (Modern Japandi)',
    turns: [
      t('sales', 'Bapak/Ibu Jae, untuk booking fee Rp5.000.000 ditransfer ke rekening resmi PT Andara Rejo Makmur ya.', 20),
      t('customer', 'Berikut bukti transfernya', 23),
    ],
  },
  {
    name: 'Persona pengusaha',
    stage: 'CONTACTED',
    unit: '',
    turns: [
      t('sales', 'Halo Bapak/Ibu Budi, rumahnya nanti untuk ditempati keluarga atau keperluan lain?', 30),
      t('customer', 'Buat keluarga mas, saya punya toko bangunan di Grogol, maunya bayar cash. Garasi muat 2 mobil?', 33),
    ],
  },
];

const now = new Date(Date.UTC(2026, 11, 1, 3, 0));
for (const c of cases) {
  const started = Date.now();
  const r = await composeTurnReply({
    turns: c.turns,
    salutation: c.name === 'Persona pengusaha' ? 'Bapak/Ibu Budi' : 'Bapak/Ibu Jae',
    seName: 'Raka',
    stage: c.stage,
    persona: 'LAINNYA',
    unitInterest: c.unit,
    paymentScheme: '',
    now,
  });
  const customerText = c.turns.filter((x) => x.from === 'customer').slice(-1).map((x) => x.text).join(' ');
  const stage = nextPipelineStage({ current: c.stage, intent: r.reading?.intent || '', customerText, bantTotal: 3 });
  console.log(`\n### ${c.name} (${Date.now() - started} ms)`);
  console.log(`intent=${r.reading?.intent} mode=${r.mode} persona=${r.persona ?? '-'} tahap ${c.stage} -> ${stage}`);
  console.log(`draf: ${r.draft}`);
  if (r.issues.length) console.log(`issues (jatuh ke cadangan): ${r.issues.join(' | ')}`);
}
process.exit(0);
