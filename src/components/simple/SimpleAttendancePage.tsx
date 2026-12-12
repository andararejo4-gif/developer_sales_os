import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { PageErrorState } from '../ui/PageStateView';

interface SimpleAttendancePageProps {
  projectId: string;
  projectName: string;
  userName: string;
  userEmail: string;
  onGoHome: () => void;
}

export const SimpleAttendancePage: React.FC<SimpleAttendancePageProps> = ({
  projectId,
  projectName,
  userName,
  userEmail,
  onGoHome,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 10000);
    return () => window.clearInterval(timer);
  }, []);

  const totalMinutes = now.getHours() * 60 + now.getMinutes();
  const isInWindow = totalMinutes >= 8 * 60 && totalMinutes <= 8 * 60 + 10;
  const timeText = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setError('Ukuran foto maksimal 6 MB. Silakan ambil ulang foto.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    if (!photoDataUrl) {
      setError('Ambil atau pilih foto absen terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const session = loadAuthSession();
      const checkInTime = new Date().toISOString();
      const res = await fetch('/api/se/field-logs', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: JSON.stringify({
          projectId,
          seEmail: userEmail,
          seName: userName,
          logType: 'attendance',
          payload: {
            checkInTime,
            photoDataUrl,
            onTime: isInWindow,
            source: 'simple-attendance',
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'Gagal menyimpan absen.');
      }
      setSavedAt(checkInTime);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim absen. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  if (savedAt) {
    return (
      <div className="max-w-lg mx-auto space-y-5 pb-8">
        <div className="bg-white border-2 border-lime-700/40 rounded-2xl p-6 text-center space-y-4">
          <div className="mx-auto size-16 rounded-2xl bg-lime-100 text-olive grid place-items-center">
            <CheckCircle2 className="size-9" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold text-espresso">Absen Berhasil Disimpan</h1>
            <p className="text-base text-warmmuted">
              Tercatat pukul{' '}
              <strong className="text-espresso">
                {new Date(savedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })} WIB
              </strong>{' '}
              untuk {projectName}.
            </p>
          </div>
          {photoDataUrl && (
            <img
              src={photoDataUrl}
              alt="Foto absen yang baru dikirim"
              className="w-full max-w-xs mx-auto aspect-square object-cover rounded-2xl border-2 border-warmborder"
            />
          )}
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoHome}
              className="w-full min-h-[54px] px-6 rounded-2xl bg-terracotta text-white text-lg font-extrabold hover:opacity-95"
            >
              Lanjut ke Beranda
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-5 pb-8">
      <header className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-2">
        <p className="text-sm font-bold text-terracotta">Langkah 1 Harian</p>
        <h1 className="text-2xl font-extrabold text-espresso">Absen Masuk</h1>
        <p className="text-base text-warmmuted">
          Upload foto kehadiran Anda. Jadwal absen tepat waktu pukul <strong>08.00 - 08.10 WIB</strong>.
        </p>
      </header>

      <section className="bg-white border-2 border-warmborder rounded-2xl p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Clock className="size-6 text-terracotta shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-bold text-warmmuted">Waktu Sekarang</p>
            <p className="text-2xl font-extrabold text-espresso tabular-nums">{timeText} WIB</p>
          </div>
        </div>
        <span
          className={`px-3.5 py-1.5 rounded-xl text-sm font-extrabold ${
            isInWindow ? 'bg-lime-100 text-olive' : 'bg-amber-100 text-terracotta'
          }`}
        >
          {isInWindow ? 'Jam Tepat Waktu' : 'Di Luar 08.00-08.10'}
        </span>
      </section>

      {error && <PageErrorState title="Absen belum terkirim" message={error} />}

      <section className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-4">
        <label htmlFor="simple-attendance-photo" className="block text-base font-extrabold text-espresso">
          Foto Kehadiran (Wajib)
        </label>
        <input
          ref={fileInputRef}
          id="simple-attendance-photo"
          type="file"
          accept="image/*"
          capture="user"
          onChange={handleFileChange}
          className="sr-only"
        />

        {photoDataUrl ? (
          <div className="space-y-3">
            <img
              src={photoDataUrl}
              alt="Pratinjau foto absen"
              className="w-full aspect-square object-cover rounded-2xl border-2 border-warmborder"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[48px] px-4 rounded-xl border-2 border-warmborder bg-white text-espresso text-base font-bold inline-flex items-center justify-center gap-2 hover:bg-sandstone"
            >
              <RefreshCw className="size-5" aria-hidden="true" />
              <span>Ganti Foto</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[140px] rounded-2xl border-2 border-dashed border-terracotta bg-amber-50/50 text-terracotta flex flex-col items-center justify-center gap-2 p-5 hover:bg-amber-50"
          >
            <Camera className="size-9" aria-hidden="true" />
            <span className="text-lg font-extrabold">Ambil / Pilih Foto Absen</span>
            <span className="text-sm text-warmmuted">Ketuk kotak ini untuk membuka kamera HP</span>
          </button>
        )}

        <button
          type="button"
          disabled={submitting || !photoDataUrl}
          onClick={() => void handleSubmit()}
          className="w-full min-h-[56px] px-6 rounded-2xl bg-terracotta text-white text-lg font-extrabold disabled:opacity-50 hover:opacity-95"
        >
          {submitting ? 'Mengirim Absen...' : 'Kirim Absen Sekarang'}
        </button>
      </section>
    </div>
  );
};
