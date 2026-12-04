// Kuis Pengetahuan Produk untuk SE Baru (10 Soal Pilihan Ganda dari Knowledge Base)

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
  source_citation: string;
}

/** Fakta resmi Desember 2026 (docs/fakta-resmi-2026-12.md). Versi lama: docs/backup/quiz-engine.2026-12-04.ts.bak. */
export const PRODUCT_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    question: "Apa konsep desain rumah The Park Townhouse Sukoharjo?",
    options: ["Modern Klasik Eropa", "Japandi Modern 2 lantai", "Minimalis Industri 1 lantai", "Joglo Tradisional Jawa"],
    correctOptionIndex: 1,
    explanation: "Rumah 2 lantai bergaya Japandi Modern dengan garasi dalam.",
    source_citation: "Keterangan unit & 99 Keunggulan",
  },
  {
    id: 2,
    question: "Tipe apa saja yang tersedia di Cluster Nagoya?",
    options: ["Hanya T95", "T60 dan T70", "T75, T95, dan T110", "T120 dan T150"],
    correctOptionIndex: 2,
    explanation: "Nagoya: T75 (LT 63), T95 (LT 88), T110 (LT 99).",
    source_citation: "Pricelist Konsumen Desember 2026",
  },
  {
    id: 3,
    question: "Berapa harga cash keras termurah di The Park Townhouse (Desember 2026)?",
    options: ["Rp580.000.000", "Rp650.000.000", "Rp698.000.000", "Rp830.000.000"],
    correctOptionIndex: 2,
    explanation: "Nagoya B.02/B.03/B.04 (T75, LT 63) cash keras Rp698.000.000, belum PPN.",
    source_citation: "Pricelist Konsumen Desember 2026",
  },
  {
    id: 4,
    question: "Berapa jarak dan waktu tempuh ke RSUD Sukoharjo?",
    options: ["12 km / 25 menit", "2,1 km / ±4 menit", "7,5 km / 15 menit", "500 m / 2 menit"],
    correctOptionIndex: 1,
    explanation: "RSUD Sukoharjo 2,1 km, sekitar 4 menit.",
    source_citation: "Brosur Lokasi",
  },
  {
    id: 5,
    question: "Bagaimana skema cash tempo dari developer?",
    options: ["DP 30%, cicil 6 bulan", "DP 40%, sisa dicicil rata 12 atau 24 bulan", "Tanpa DP, cicil 5 tahun", "Tidak ada cash tempo"],
    correctOptionIndex: 1,
    explanation: "Cash tempo 12/24 bulan: DP 40%, sisa dicicil sama rata.",
    source_citation: "Pricelist Konsumen Desember 2026",
  },
  {
    id: 6,
    question: "Berapa booking fee dan bagaimana statusnya?",
    options: ["Rp1.000.000, hangus", "Rp5.000.000, bagian dari DP", "Rp10.000.000, terpisah dari DP", "Gratis"],
    correctOptionIndex: 1,
    explanation: "Booking fee Rp5.000.000 per unit dan merupakan bagian dari DP.",
    source_citation: "Pricelist Konsumen Desember 2026",
  },
  {
    id: 7,
    question: "Berapa kamar tidur dan kamar mandi pada tipe T110?",
    options: ["2 KT, 1 KM", "3 KT, 2 KM", "4 KT, 3 KM", "5 KT, 4 KM"],
    correctOptionIndex: 2,
    explanation: "T110: 4 kamar tidur, 3 kamar mandi, garasi 2 mobil. T75/T95: 3 KT, 2 KM.",
    source_citation: "Keterangan unit (user)",
  },
  {
    id: 8,
    question: "Biaya apa yang ditanggung developer pada pricelist Desember?",
    options: ["PPN", "Biaya KPR", "Biaya balik nama (BPHTB, PPJB, AJB)", "Tidak ada"],
    correctOptionIndex: 2,
    explanation: "Biaya balik nama (BPHTB, PPJB, AJB) ditanggung developer; harga belum termasuk PPN.",
    source_citation: "Pricelist Konsumen Desember 2026",
  },
  {
    id: 9,
    question: "Berapa daya listrik PLN per unit?",
    options: ["900 VA", "1.300 VA, siap upgrade 2.200/4.400 VA", "3.500 VA", "5.500 VA"],
    correctOptionIndex: 1,
    explanation: "PLN 1.300 VA dan siap upgrade ke 2.200 atau 4.400 VA.",
    source_citation: "Brosur Spesifikasi",
  },
  {
    id: 10,
    question: "Fasilitas apa yang ada di clubhouse?",
    options: ["Kolam renang, gym, F&B, mini golf, game center", "Hanya taman bermain", "Lapangan futsal dan masjid", "Belum ada fasilitas"],
    correctOptionIndex: 0,
    explanation: "Clubhouse (di Nagoya, untuk semua penghuni): kolam renang, gym, F&B, mini golf 9 hole, game center.",
    source_citation: "Brosur Clubhouse & 99 Keunggulan",
  },
];

export function gradeQuiz(answers: { [questionId: number]: number }): {
  score: number;
  total: number;
  correctCount: number;
  passed: boolean;
  results: { questionId: number; correct: boolean; explanation: string }[];
} {
  let correctCount = 0;
  const results = PRODUCT_QUIZ_QUESTIONS.map(q => {
    const selected = answers[q.id];
    const isCorrect = selected === q.correctOptionIndex;
    if (isCorrect) correctCount++;
    return {
      questionId: q.id,
      correct: isCorrect,
      explanation: q.explanation
    };
  });

  const score = Math.round((correctCount / PRODUCT_QUIZ_QUESTIONS.length) * 100);
  return {
    score,
    total: PRODUCT_QUIZ_QUESTIONS.length,
    correctCount,
    passed: score >= 80, // Lulus minimal 80
    results
  };
}
