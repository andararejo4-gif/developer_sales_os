// Generator Kartu Produk 1 Halaman Siap Cetak/PDF (Fase 1A)
import { escapeHtml } from '../security/html-escape';

export function generateProductCardHtml(
  projectName = "The Park Townhouse Sukoharjo",
  developerName = "PT Andara Rejo Makmur"
): string {
  const safeProjectName = escapeHtml(projectName);
  const safeDeveloperName = escapeHtml(developerName);

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Kartu Produk Resmi — ${safeProjectName}</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background-color: #F5F2EB;
      color: #1C1917;
      -webkit-font-smoothing: antialiased;
    }
    @media (min-width: 768px) {
      body { padding: 40px; }
    }
    .sheet {
      max-width: 896px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid #E6E0D4;
      border-radius: 16px;
      padding: 32px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 16px;
      margin-bottom: 24px;
      border-bottom: 1px solid #E6E0D4;
    }
    .toolbar-note { font-size: 12px; font-weight: 700; color: #78716C; }
    .print-btn {
      padding: 6px 16px;
      border: 0;
      border-radius: 8px;
      background: #B45309;
      color: #FFFFFF;
      font-family: inherit;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .print-btn:hover { background: #92400E; }
    .card-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      padding-bottom: 24px;
      border-bottom: 2px solid #E6E0D4;
    }
    .badge {
      display: inline-block;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 10px;
      border-radius: 4px;
      background: #FEF3C7;
      color: #B45309;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .card-title { margin: 4px 0 0 0; font-size: 24px; font-weight: 800; color: #1C1917; }
    .card-sub { margin: 4px 0 0 0; font-size: 12px; color: #78716C; }
    .header-right { text-align: right; }
    .legal-status { display: block; font-size: 12px; font-weight: 700; color: #3F6212; }
    .legal-period { font-size: 11px; color: #78716C; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin: 24px 0; }
    .cluster-box {
      padding: 14px;
      border-radius: 12px;
      background: #F5F2EB;
      border: 1px solid #E6E0D4;
    }
    .cluster-kicker { display: block; font-size: 10px; font-weight: 700; color: #B45309; }
    .cluster-name { margin: 2px 0 0 0; font-size: 14px; font-weight: 700; color: #1C1917; }
    .cluster-dim { margin: 4px 0 0 0; font-size: 12px; font-weight: 600; color: #1C1917; }
    .cluster-meta { margin: 2px 0 0 0; font-size: 11px; color: #78716C; }
    .cluster-price { margin: 8px 0 0 0; font-size: 12px; font-weight: 800; color: #B45309; }
    .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    .specs-section { padding-bottom: 24px; border-bottom: 1px solid #E6E0D4; font-size: 12px; }
    .sec-title {
      margin: 0 0 8px 0;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      color: #78716C;
    }
    .spec-list { margin: 0; padding: 0; list-style: none; color: #44403C; }
    .spec-list li { margin-bottom: 6px; line-height: 1.45; }
    .spec-list li:last-child { margin-bottom: 0; }
    .faq-section { margin: 24px 0; }
    .faq-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; font-size: 12px; }
    .faq-box {
      padding: 12px;
      background: #FFFBEB;
      border-radius: 12px;
      border: 1px solid #FDE68A;
    }
    .faq-q { margin: 0; font-weight: 700; color: #B45309; }
    .faq-a { margin: 4px 0 0 0; font-size: 11px; color: #1C1917; line-height: 1.5; }
    .card-footer {
      padding-top: 16px;
      border-top: 1px solid #E6E0D4;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10px;
      color: #78716C;
    }
    @media print {
      body { background-color: #ffffff; padding: 8mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .sheet { box-shadow: none; border-radius: 0; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="no-print toolbar">
      <span class="toolbar-note">Kartu Produk 1 Halaman &middot; Sumber: Knowledge Base Terverifikasi</span>
      <button onclick="window.print()" class="print-btn">
        Cetak / Simpan PDF
      </button>
    </div>

    <!-- Header -->
    <div class="card-header">
      <div>
        <span class="badge">
          Lembar Fakta Resmi
        </span>
        <h1 class="card-title">${safeProjectName}</h1>
        <p class="card-sub">${safeDeveloperName} &middot; Mandan, Sukoharjo, Jawa Tengah</p>
      </div>
      <div class="header-right">
        <span class="legal-status">Status Legalitas: SHM Pecah</span>
        <span class="legal-period">Periode Berlaku s.d. 31 Des 2026</span>
      </div>
    </div>

    <!-- 3 Clusters & Unit Types Grid -->
    <div class="grid-3">
      <div class="cluster-box">
        <span class="cluster-kicker">Cluster 1</span>
        <h3 class="cluster-name">Nagoya (Diamond)</h3>
        <p class="cluster-dim">LB 75 / LT 90 m² (2 Lantai)</p>
        <p class="cluster-meta">3 KT &middot; 2 KM &middot; Inner Garden</p>
        <p class="cluster-price">Mulai Rp 830 Jt</p>
      </div>
      <div class="cluster-box">
        <span class="cluster-kicker">Cluster 2</span>
        <h3 class="cluster-name">Osaka (Gold)</h3>
        <p class="cluster-dim">LB 60 / LT 72 m² (1 Lantai)</p>
        <p class="cluster-meta">2 KT &middot; 1 KM &middot; Carport</p>
        <p class="cluster-price">Mulai Rp 670 Jt</p>
      </div>
      <div class="cluster-box">
        <span class="cluster-kicker">Cluster 3</span>
        <h3 class="cluster-name">Tokyo (Emerald)</h3>
        <p class="cluster-dim">LB 50 / LT 60 m² (1 Lantai)</p>
        <p class="cluster-meta">2 KT &middot; 1 KM &middot; Compact Luxury</p>
        <p class="cluster-price">Mulai Rp 580 Jt</p>
      </div>
    </div>

    <!-- Spesifikasi Utama & Fasilitas -->
    <div class="grid-2 specs-section">
      <div>
        <h4 class="sec-title">Spesifikasi Bangunan</h4>
        <ul class="spec-list">
          <li><strong>Pondasi:</strong> Batu belah &amp; beton bertulang SNI</li>
          <li><strong>Dinding:</strong> Bata merah ganda plester aci</li>
          <li><strong>Lantai:</strong> Homogeneous tile 60x60 motif marmer</li>
          <li><strong>Plafon:</strong> High ceiling 3,8 meter</li>
          <li><strong>Listrik/Air:</strong> PLN 2.200 VA underground &amp; sumur bor</li>
        </ul>
      </div>
      <div>
        <h4 class="sec-title">Fasilitas Kawasan &amp; Keamanan</h4>
        <ul class="spec-list">
          <li><strong>Keamanan:</strong> One gate system, security 24 jam &amp; CCTV</li>
          <li><strong>Kabel:</strong> Underground utilities bebas kabel udara</li>
          <li><strong>Taman:</strong> Zen garden tematik &amp; children play area</li>
          <li><strong>Jalan:</strong> Paving block K-300 lebar nyaman</li>
          <li><strong>Legalitas:</strong> SHM pecah per kavling &amp; PBG resmi</li>
        </ul>
      </div>
    </div>

    <!-- Jawaban Singkat Keberatan Konsumen (FAQ Ringkas) -->
    <div class="faq-section">
      <h4 class="sec-title" style="margin-bottom:12px;">Jawaban Cepat Keberatan Konsumen (Sales Cheat-Sheet)</h4>
      <div class="faq-grid">
        <div class="faq-box">
          <p class="faq-q">Keberatan: &ldquo;Apakah bisa cicil tanpa bank?&rdquo;</p>
          <p class="faq-a">Bisa. Tersedia skema cash tempo 6, 12, hingga 24 bulan langsung ke developer tanpa verifikasi BI checking.</p>
        </div>
        <div class="faq-box">
          <p class="faq-q">Keberatan: &ldquo;Apakah sertifikat sudah aman?&rdquo;</p>
          <p class="faq-a">Sangat aman. SHM sudah pecah per kavling, bukan sertifikat induk, siap langsung AJB dan balik nama di notaris.</p>
        </div>
      </div>
    </div>

    <!-- Footer Card -->
    <div class="card-footer">
      <span>Dokumen internal resmi sales &middot; Dikeluarkan oleh Developer Sales OS</span>
      <span>WhatsApp Layanan Konsumen: 0812-3456-7890</span>
    </div>
  </div>
</body>
</html>`;
}
