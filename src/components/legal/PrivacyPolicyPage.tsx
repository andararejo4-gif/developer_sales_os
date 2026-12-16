import React from 'react';
import { Shield, Lock, Database, Trash2, Mail, ArrowLeft, FileText, CheckCircle2 } from 'lucide-react';

interface PrivacyPolicyPageProps {
  mode?: 'privacy' | 'terms';
}

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({ mode = 'privacy' }) => {
  const isTerms = mode === 'terms';
  const lastUpdated = '16 Desember 2026';
  const appDomain = 'https://developerproperti.giivepro.com';

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 selection:bg-amber-500/30">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-[#0B1120]/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              {isTerms ? <FileText className="h-5 w-5" /> : <Shield className="h-5 w-5" />}
            </div>
            <div>
              <div className="text-sm font-bold tracking-wide text-white">Developer Sales OS</div>
              <div className="text-xs text-slate-400">
                {isTerms ? 'Syarat & Ketentuan Layanan' : 'Kebijakan Privasi & Integrasi Google Drive'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={isTerms ? '/privacy-policy' : '/terms'}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              {isTerms ? 'Kebijakan Privasi' : 'Syarat & Ketentuan'}
            </a>
            <a
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Beranda
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-10">
        {isTerms ? (
          <article className="space-y-8">
            <div className="border-b border-slate-800 pb-6">
              <h1 className="text-2xl font-bold text-white sm:text-3xl">
                Syarat &amp; Ketentuan Layanan — Developer Sales OS
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Berlaku efektif sejak {lastUpdated} &middot; Domain resmi:{' '}
                <span className="text-amber-400">{appDomain}</span>
              </p>
            </div>

            <section className="space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="text-lg font-semibold text-white">1. Ruang Lingkup Layanan</h2>
              <p>
                Developer Sales OS adalah platform perangkat lunak berbasis cloud (SaaS) untuk operasional
                penjualan, manajemen prospek (CRM), katalog unit, laporan tim, dan Bank Konten media bagi
                perusahaan pengembang properti (tenant).
              </p>
            </section>

            <section className="space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="text-lg font-semibold text-white">2. Kepemilikan Data &amp; Penyimpanan Media (Google Drive)</h2>
              <p>
                Seluruh berkas media (foto, video, brosur PDF, dan dokumen pemasaran) yang diunggah melalui
                fitur Bank Konten tetap menjadi milik penuh perusahaan pengembang (tenant) dan disimpan langsung
                di akun Google Drive yang dihubungkan secara sukarela oleh administrator tenant.
              </p>
            </section>

            <section className="space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="text-lg font-semibold text-white">3. Tanggung Jawab Pengguna</h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>Menjaga kerahasiaan akun login, peran akses (RBAC), dan perangkat tim.</li>
                <li>Memastikan konten yang diunggah tidak melanggar hak cipta atau hukum yang berlaku.</li>
                <li>Mengelola kuota penyimpanan dan izin akses akun Google Drive yang dihubungkan.</li>
              </ul>
            </section>

            <section className="space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="text-lg font-semibold text-white">4. Pemutusan Integrasi &amp; Pembatalan</h2>
              <p>
                Administrator tenant dapat memutus integrasi Google Drive kapan saja melalui menu{' '}
                <strong>Bank Konten &rarr; Pengaturan Google Drive</strong> atau langsung melalui halaman izin
                akun Google. Pemutusan integrasi tidak menghapus file yang sudah tersimpan di Google Drive Anda.
              </p>
            </section>
          </article>
        ) : (
          <article className="space-y-8">
            <div className="border-b border-slate-800 pb-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Google API Services User Data Policy Compliant
              </div>
              <h1 className="mt-4 text-2xl font-bold text-white sm:text-3xl">
                Kebijakan Privasi — Developer Sales OS
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Terakhir diperbarui: {lastUpdated} &middot; Platform:{' '}
                <span className="text-amber-400">Developer Sales OS ({appDomain})</span>
              </p>
            </div>

            <section className="space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="text-lg font-semibold text-white">1. Pendahuluan</h2>
              <p>
                Kebijakan Privasi ini menjelaskan bagaimana <strong>Developer Sales OS</strong> mengumpulkan,
                menggunakan, menyimpan, dan melindungi informasi pengguna serta data yang diakses melalui
                integrasi Google Drive API pada fitur <strong>Bank Konten</strong>.
              </p>
            </section>

            <section className="space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Database className="h-5 w-5 text-amber-400" />
                2. Data yang Kami Akses &amp; Ruang Lingkup Izin Google (OAuth Scope)
              </h2>
              <p>
                Saat Administrator/Tim Pemasaran tenant menghubungkan akun Google Drive ke fitur Bank Konten,
                Developer Sales OS hanya meminta izin terbatas (*non-sensitive scope*):
              </p>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-amber-300">
                    https://www.googleapis.com/auth/drive.file
                  </code>{' '}
                  — Hanya memungkinkan Developer Sales OS membuat folder Bank Konten khusus proyek, mengunggah,
                  menampilkan, mengganti nama, dan memindahkan ke Sampah (Trash) file yang dibuat oleh aplikasi
                  ini atau yang secara eksplisit dipilih oleh pengguna. Aplikasi <strong>tidak</strong> membaca,
                  memindai, atau mengubah file pribadi lain di Google Drive Anda di luar folder/file tersebut.
                </li>
                <li>
                  <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-amber-300">
                    openid, email
                  </code>{' '}
                  — Hanya digunakan untuk menampilkan alamat email akun Google yang terhubung di panel
                  pengaturan penyimpanan tenant.
                </li>
              </ul>
              <p>
                Selain data OAuth di atas, kami menyimpan metadata katalog (nama file, tipe media, ukuran,
                kategori, tag funnel, catatan caption, dan ID file Google Drive) di database terisolasi per
                tenant agar pencarian dan filter di halaman Bank Konten berlangsung cepat.
              </p>
            </section>

            <section className="space-y-3 rounded-xl border border-slate-700 bg-slate-900/70 p-5 text-sm leading-relaxed text-slate-200">
              <h2 className="text-base font-semibold text-amber-300">
                3. Kepatuhan Google API Services User Data Policy (Limited Use Disclosure)
              </h2>
              <p>
                Developer Sales OS&rsquo;s use and transfer to any other app of information received from Google
                APIs will adhere to the{' '}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-amber-400 underline hover:text-amber-300"
                >
                  Google API Services User Data Policy
                </a>
                , including the <strong>Limited Use</strong> requirements.
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
                <li>Data Google Drive hanya digunakan untuk menyediakan fitur Bank Konten bagi tim internal tenant.</li>
                <li>Kami <strong>tidak</strong> menjual, menyewakan, atau membagikan data Google pengguna kepada pihak ketiga atau pengiklan.</li>
                <li>Kami <strong>tidak</strong> menggunakan data atau file dari Google Drive pengguna untuk melatih model AI/Machine Learning umum (*generalized AI/ML models*).</li>
              </ul>
            </section>

            <section className="space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Lock className="h-5 w-5 text-amber-400" />
                4. Keamanan Penyimpanan &amp; Enkripsi Token
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  Seluruh <em>OAuth Refresh Token</em> dan <em>Access Token</em> dienkripsi saat disimpan di
                  server menggunakan standar <strong>AES-256-GCM</strong> dan tidak pernah dikirimkan ke
                  browser/klien.
                </li>
                <li>
                  Isolasi data diterapkan secara ketat di level <code>tenant_id</code> dan <code>project_id</code>{' '}
                  sehingga satu perusahaan pengembang tidak pernah dapat melihat atau mengakses Bank Konten milik
                  perusahaan lain.
                </li>
                <li>
                  Pengunggahan file besar dilakukan langsung dari browser ke server Google Drive melalui{' '}
                  <em>Resumable Upload</em> terenkripsi HTTPS (TLS).
                </li>
              </ul>
            </section>

            <section className="space-y-3 text-sm leading-relaxed text-slate-300">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Trash2 className="h-5 w-5 text-amber-400" />
                5. Retensi, Penghapusan Data, &amp; Pencabutan Akses
              </h2>
              <p>Pengguna dan Administrator tenant memegang kendali penuh atas data mereka:</p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Hapus File:</strong> Penghapusan media di Bank Konten memindahkan file ke folder{' '}
                  <em>Sampah (Trash)</em> Google Drive Anda (dapat dipulihkan dalam 30 hari dari Google Drive).
                </li>
                <li>
                  <strong>Putus Koneksi:</strong> Anda dapat memutus koneksi Google Drive kapan saja dari menu{' '}
                  <em>Bank Konten &rarr; Pengaturan Google Drive</em> (sistem akan langsung mencabut token ke
                  Google dan menghapus kredensial tersimpan) atau mencabut akses secara mandiri di{' '}
                  <a
                    href="https://myaccount.google.com/permissions"
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-400 underline hover:text-amber-300"
                  >
                    myaccount.google.com/permissions
                  </a>
                  .
                </li>
                <li>
                  <strong>Permintaan Hapus Data Akun:</strong> Anda dapat mengajukan penghapusan seluruh metadata
                  akun/tenant dengan menghubungi kontak dukungan di bawah.
                </li>
              </ul>
            </section>

            <section className="space-y-3 border-t border-slate-800 pt-6 text-sm leading-relaxed text-slate-300">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Mail className="h-5 w-5 text-amber-400" />
                6. Kontak Privasi &amp; Dukungan
              </h2>
              <p>
                Jika Anda memiliki pertanyaan terkait Kebijakan Privasi, keamanan data, atau integrasi Google
                Drive di <strong>Developer Sales OS</strong>, silakan hubungi tim pengelola platform melalui:
              </p>
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-300">
                <div>
                  <strong>Platform:</strong> Developer Sales OS
                </div>
                <div className="mt-1">
                  <strong>Website:</strong> {appDomain}
                </div>
                <div className="mt-1">
                  <strong>Email Dukungan &amp; Privasi:</strong> support@giivepro.com
                </div>
              </div>
            </section>
          </article>
        )}
      </main>
    </div>
  );
};
