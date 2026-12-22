// Generator Ekspor HTML & Dokumen Cetak/PDF untuk Surat Cinta 99 Keunggulan
// Memakai layout print-friendly dengan token Warm Terracotta & Sandstone

import { LoveLetterPoint } from './points-data';
import { escapeHtml } from '../security/html-escape';

export function generateLoveLetterHtml(
  projectName: string,
  developerName: string,
  city: string,
  points: LoveLetterPoint[]
): string {
  const safeProjectName = escapeHtml(projectName);
  const safeDeveloperName = escapeHtml(developerName);
  const safeCity = escapeHtml(city);
  // Group by chapter
  const chaptersMap: { [chapter: string]: LoveLetterPoint[] } = {};
  points.forEach((p) => {
    if (!chaptersMap[p.chapter]) chaptersMap[p.chapter] = [];
    chaptersMap[p.chapter].push(p);
  });

  const chaptersHtml = Object.entries(chaptersMap)
    .map(([chapterTitle, chapterPoints]) => `
      <section class="chapter-block">
        <h2 class="chapter-title">
          ${escapeHtml(chapterTitle)}
        </h2>
        <div class="point-grid">
          ${chapterPoints.map(p => `
            <article class="point-card">
              <div class="point-head">
                <span class="point-num">#${escapeHtml(p.number)}</span>
                <h3 class="point-title">${escapeHtml(p.title)}</h3>
                <span class="point-cat">
                  ${escapeHtml(p.category)}
                </span>
              </div>
              <p class="point-body">
                ${escapeHtml(p.narrative)}
              </p>
            </article>
          `).join('')}
        </div>
      </section>
    `).join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Surat Cinta Keunggulan — ${safeProjectName}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400;0,600;0,700;0,800;1,400&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background-color: #F5F2EB;
      color: #1C1917;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    @media (min-width: 768px) {
      body { padding: 48px; }
    }
    .container { max-width: 896px; margin: 0 auto; }
    .action-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 24px;
      margin-bottom: 32px;
      border-bottom: 1px solid #E6E0D4;
    }
    .back-link {
      font-size: 12px;
      font-weight: 700;
      color: #78716C;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .back-link:hover { color: #1C1917; }
    .print-btn {
      padding: 8px 16px;
      border: 0;
      border-radius: 12px;
      background: #B45309;
      color: #FFFFFF;
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
      cursor: pointer;
    }
    .print-btn:hover { background: #92400E; }
    .doc-header { text-align: center; margin-bottom: 48px; }
    .doc-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      background: #FEF3C7;
      color: #B45309;
      border: 1px solid #FDE68A;
      margin-bottom: 12px;
    }
    .doc-title {
      margin: 0 0 8px 0;
      font-size: 30px;
      line-height: 1.15;
      font-weight: 800;
      color: #1C1917;
      letter-spacing: -0.025em;
    }
    .doc-project {
      margin: 0 0 16px 0;
      font-size: 20px;
      font-weight: 700;
      color: #B45309;
    }
    .doc-meta {
      margin: 0 auto;
      max-width: 576px;
      font-size: 12px;
      color: #78716C;
      line-height: 1.5;
    }
    @media (min-width: 768px) {
      .doc-title { font-size: 48px; }
      .doc-project { font-size: 24px; }
      .doc-meta { font-size: 14px; }
    }
    .preamble {
      padding: 24px;
      border-radius: 16px;
      background: #1C1917;
      color: #FFFFFF;
      margin-bottom: 48px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }
    .preamble-title {
      margin: 0 0 8px 0;
      font-size: 14px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #FBBF24;
    }
    .preamble-text {
      margin: 0;
      font-size: 14px;
      color: #E7E5E4;
      line-height: 1.65;
    }
    @media (min-width: 768px) {
      .preamble-text { font-size: 16px; }
    }
    .chapter-block {
      margin-bottom: 40px;
      break-inside: avoid-page;
      page-break-inside: avoid;
    }
    .chapter-title {
      margin: 0 0 24px 0;
      padding-bottom: 8px;
      font-size: 20px;
      font-weight: 700;
      color: #B45309;
      border-bottom: 2px solid #FDE68A;
    }
    .point-grid { display: grid; grid-template-columns: 1fr; gap: 16px; }
    .point-card {
      padding: 16px;
      border-radius: 12px;
      background: #FFFFFF;
      border: 1px solid #E6E0D4;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
    }
    .point-head {
      display: flex;
      align-items: baseline;
      gap: 8px;
      margin-bottom: 6px;
    }
    .point-num {
      font-size: 16px;
      font-weight: 800;
      color: #B45309;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .point-title {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      color: #1C1917;
    }
    .point-cat {
      margin-left: auto;
      font-size: 12px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 4px;
      background: #F5F2EB;
      color: #78716C;
      border: 1px solid #E6E0D4;
      white-space: nowrap;
    }
    .point-body {
      margin: 0;
      padding-left: 28px;
      font-size: 14px;
      color: #44403C;
      line-height: 1.625;
    }
    .doc-footer {
      margin-top: 64px;
      padding-top: 32px;
      border-top: 1px solid #E6E0D4;
      text-align: center;
      font-size: 12px;
      color: #78716C;
    }
    .doc-footer p { margin: 4px 0 0 0; }
    .doc-footer .footer-dev { margin-top: 0; font-weight: 700; color: #1C1917; }
    @media print {
      body { background-color: #ffffff; padding: 12mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .no-print { display: none !important; }
      .page-break { page-break-after: always; }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Action Bar (Hidden on print) -->
    <div class="no-print action-bar">
      <a href="/" class="back-link">
        &larr; Kembali ke Developer Sales OS
      </a>
      <div>
        <button onclick="window.print()" class="print-btn">
          Cetak Dokumen / Simpan PDF
        </button>
      </div>
    </div>

    <!-- Document Header -->
    <header class="doc-header">
      <span class="doc-badge">
        Dokumen Kurasi Resmi Proyek
      </span>
      <h1 class="doc-title">
        SURAT CINTA KEUNGGULAN
      </h1>
      <p class="doc-project">
        ${safeProjectName}
      </p>
      <p class="doc-meta">
        Koleksi ${points.length} Keunggulan Nyata &amp; Faktual Berkelanjutan · Dikurasi oleh Tim Rancang Bangun ${safeDeveloperName} · ${safeCity}
      </p>
    </header>

    <!-- Narrative Preamble -->
    <div class="preamble">
      <h2 class="preamble-title">
        Pengantar dari Pengembang
      </h2>
      <p class="preamble-text">
        Setiap hunian yang kami bangun bukan sekadar kompilasi dinding, atap, dan tanah kavling. Ini adalah kanvas tempat memori keluarga Anda dirajut. Di balik setiap sudut <strong>${safeProjectName}</strong>, terdapat dedikasi rancang bangun, presisi material, dan kenyamanan lingkungan yang kami kurasi secara menyeluruh. Dokumen ini merangkum ${points.length} keunggulan nyata—faktual, terukur, dan bebas dari janji berlebihan—sebagai panduan bagi Anda dalam memilih ruang hidup terbaik untuk masa depan keluarga tercinta.
      </p>
    </div>

    <!-- 99 Points Chapters -->
    <main>
      ${chaptersHtml}
    </main>

    <!-- Document Footer -->
    <footer class="doc-footer">
      <p class="footer-dev">${safeDeveloperName} · ${safeCity}</p>
      <p>Dihasilkan melalui sistem kurasi AI Developer Sales OS (developerproperti.giivepro.com).</p>
      <p>Seluruh data berbasis dokumen legalitas, arsitektur, dan koordinat faktual kawasan.</p>
    </footer>
  </div>
</body>
</html>`;
}
