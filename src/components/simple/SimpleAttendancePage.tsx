import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Clock, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { PageErrorState, PageLoadingState } from '../ui/PageStateView';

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
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 10000);
    return () => window.clearInterval(timer);
  }, []);

  const loadTodayAttendance = useCallback(async () => {
    setLoadingExisting(true);
    try {
      const res = await fetch(`/api/today-tasks?projectId=${encodeURIComponent(projectId)}`);
      const json = await res.json().catch(() => ({}));
      const att = json?.simpleSummary?.myAttendance;
      if (res.ok && att?.checkInAt) {
        setSavedAt(att.checkInAt);
        setPhotoDataUrl(att.photoUrl || '');
      }
    } finally {
      setLoadingExisting(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadTodayAttendance();
  }, [loadTodayAttendance]);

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
      const checkInTime = savedAt || new Date().toISOString();
      const method = savedAt && isEditingExisting ? 'PATCH' : 'POST';
      const res = await fetch('/api/se/field-logs', {
        method,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: JSON.stringify(
          method === 'PATCH'
            ? { photoDataUrl }
            : {
                projectId,
                seEmail: userEmail,
                seName: userName,
                logType: 'attendance',
                photoDataUrl,
                payload: {
                  checkInTime,
                  photoDataUrl,
                  onTime: isInWindow,
                  source: 'simple-attendance',
                },
              }
        ),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'Gagal menyimpan absen.');
      }
      setSavedAt(checkInTime);
      setIsEditingExisting(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim absen. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAttendance = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const session = loadAuthSession();
      const res = await fetch('/api/se/field-logs', {
        method: 'DELETE',
        credentials: 'include',
        headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal menghapus absen.');
      setSavedAt(null);
      setPhotoDataUrl('');
      setIsEditingExisting(false);
      setConfirmDelete(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus absen.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingExisting) {
    return <PageLoadingState message="Memeriksa status absen hari ini..." />;
  }

  if (savedAt && !isEditingExisting) {
    return (
      <div className="max-w-lg mx-auto space-y-5 pb-8">
        <div className="bg-white border-2 border-lime-700/40 rounded-2xl p-6 text-center space-y-4">
          <div className="mx-auto size-16 rounded-2xl bg-lime-100 text-olive grid place-items-center">
            <CheckCircle2 className="size-9" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold text-espresso">Absen Hari Ini Tercatat</h1>
            <p className="text-base text-warmmuted">
              Pukul{' '}
              <strong className="text-espresso">
                {new Date(savedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })} WIB
              </strong>{' '}
              untuk {projectName}.
            </p>
          </div>
          {photoDataUrl && (
            <img
              src={photoDataUrl}
              alt="Foto absen hari ini"
              className="w-full max-w-xs mx-auto aspect-square object-cover rounded-2xl border-2 border-warmborder"
            />
          )}
          {error && <PageErrorState message={error} />}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={onGoHome}
              className="w-full min-h-[54px] px-6 rounded-2xl bg-terracotta text-white text-lg font-extrabold hover:opacity-95"
            >
              Lanjut ke Beranda
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsEditingExisting(true)}
                className="min-h-[48px] px-4 rounded-xl border-2 border-warmborder bg-white text-espresso text-sm font-extrabold inline-flex items-center justify-center gap-1.5 hover:bg-sandstone"
              >
                <Pencil className="size-4" aria-hidden="true" />
                <span>Edit Foto</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[48px] px-4 rounded-xl border-2 border-rose-300 bg-rose-50 text-rose-800 text-sm font-extrabold inline-flex items-center justify-center gap-1.5 hover:bg-rose-100"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span>Hapus Absen</span>
              </button>
            </div>
          </div>
        </div>

        {confirmDelete && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi hapus absen hari ini"
            className="fixed inset-0 z-50 bg-black/70 p-4 grid place-items-center"
            onClick={() => setConfirmDelete(false)}
          >
            <div className="w-full max-w-md bg-white rounded-3xl border-2 border-rose-300 p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-extrabold text-rose-900">Hapus Absen Hari Ini?</h2>
              <p className="text-base text-espresso">
                Data absen Anda hari ini akan dihapus sehingga Anda bisa melakukan absen ulang dari awal.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 min-h-[48px] rounded-xl border-2 border-warmborder bg-white text-espresso text-base font-bold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDeleteAttendance()}
                  className="flex-1 min-h-[48px] rounded-xl bg-rose-700 text-white text-base font-extrabold disabled:opacity-50"
                >
                  {submitting ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-5 pb-8">
      <header className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-2">
        <p className="text-sm font-bold text-terracotta">
          {isEditingExisting ? 'Edit Foto Absen Hari Ini' : 'Langkah 1 Harian'}
        </p>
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

        <div className="flex gap-2.5">
          {isEditingExisting && (
            <button
              type="button"
              onClick={() => setIsEditingExisting(false)}
              className="min-h-[56px] px-5 rounded-2xl border-2 border-warmborder bg-white text-espresso text-base font-bold"
            >
              Batal
            </button>
          )}
          <button
            type="button"
            disabled={submitting || !photoDataUrl}
            onClick={() => void handleSubmit()}
            className="flex-1 min-h-[56px] px-6 rounded-2xl bg-terracotta text-white text-lg font-extrabold disabled:opacity-50 hover:opacity-95"
          >
            {submitting
              ? 'Menyimpan...'
              : isEditingExisting
              ? 'Simpan Foto Baru'
              : 'Kirim Absen Sekarang'}
          </button>
        </div>
      </section>
    </div>
  );
};
