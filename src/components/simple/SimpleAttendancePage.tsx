import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Clock, Navigation, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { PageErrorState, PageLoadingState } from '../ui/PageStateView';

interface SimpleAttendancePageProps {
  projectId: string;
  projectName: string;
  userName: string;
  userEmail: string;
  onGoHome: () => void;
  onOpenRoute?: () => void;
}

export const SimpleAttendancePage: React.FC<SimpleAttendancePageProps> = ({
  projectId,
  projectName,
  userName,
  userEmail,
  onGoHome,
  onOpenRoute,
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
    const savedTime = new Date(savedAt).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return (
      <div className="max-w-lg mx-auto space-y-4 pb-8">
        <section className="se-m3-hero rounded-[28px] p-5 text-white shadow-[0_16px_36px_rgba(14,41,26,0.2)] space-y-4">
          <div className="flex items-center gap-3.5">
            <div className="size-13 rounded-2xl bg-[#C6F3D5] text-[#0E291A] grid place-items-center shrink-0">
              <CheckCircle2 className="size-7" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#86EFAC]">
                Absen Tercatat
              </p>
              <h1 className="se-display text-xl font-extrabold text-white truncate">
                Sudah Absen {savedTime} WIB
              </h1>
              <p className="text-xs text-white/80 truncate">{projectName}</p>
            </div>
          </div>

          {photoDataUrl && (
            <img
              src={photoDataUrl}
              alt="Foto absen hari ini"
              className="w-full aspect-[4/3] object-cover rounded-2xl border border-white/20"
            />
          )}
        </section>

        {error && <PageErrorState message={error} />}

        <div className="se-clay-card rounded-[24px] p-4 space-y-2.5">
          {onOpenRoute ? (
            <button
              type="button"
              onClick={onOpenRoute}
              className="w-full min-h-[50px] px-5 rounded-full bg-[#143321] hover:bg-[#15803D] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
            >
              <Navigation className="size-4 text-[#C6F3D5]" aria-hidden="true" />
              <span>Buka Rute Harian</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={onGoHome}
            className={`w-full min-h-[48px] px-5 rounded-full text-sm font-extrabold transition active:scale-[0.98] cursor-pointer ${
              onOpenRoute
                ? 'bg-[#EBF4EE] text-[#143321] border border-[#D4E4D8]'
                : 'bg-[#143321] text-white'
            }`}
          >
            Kembali ke Beranda
          </button>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setIsEditingExisting(true)}
              className="min-h-[44px] px-4 rounded-full border border-[#D4E4D8] bg-white text-[#143321] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:bg-[#F5FAF6] cursor-pointer"
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              <span>Edit Foto</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-[44px] px-4 rounded-full border border-red-200 bg-red-50 text-[#B91C1C] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Hapus Absen</span>
            </button>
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
    <div className="max-w-lg mx-auto space-y-4 pb-8">
      {/* 1 Hero Waktu + Status Glass */}
      <section className="se-m3-hero rounded-[28px] p-5 text-white shadow-[0_16px_36px_rgba(14,41,26,0.2)] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#86EFAC]">
              {isEditingExisting ? 'Edit Foto Absen' : 'Langkah 1 Harian'}
            </p>
            <h1 className="se-display text-2xl font-extrabold text-white mt-0.5">
              Absen Masuk
            </h1>
            <p className="text-xs text-white/80 truncate mt-0.5">{projectName}</p>
          </div>
          <span
            className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-extrabold ${
              isInWindow ? 'bg-[#C6F3D5] text-[#0E291A]' : 'bg-[#FDE68A] text-[#78350F]'
            }`}
          >
            {isInWindow ? 'Tepat Waktu' : 'Di Luar 08.00-08.10'}
          </span>
        </div>

        <div className="se-glass-chip rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock className="size-5 text-[#C6F3D5] shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-white/85">Waktu Sekarang</span>
          </div>
          <span className="se-display text-xl font-extrabold text-white tabular-nums">
            {timeText} WIB
          </span>
        </div>
      </section>

      {error && <PageErrorState title="Absen belum terkirim" message={error} />}

      <section className="se-clay-card rounded-[24px] p-4 sm:p-5 space-y-4">
        <label htmlFor="simple-attendance-photo" className="block text-sm font-extrabold text-espresso">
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
              className="w-full aspect-[4/3] object-cover rounded-2xl border border-[#D4E4D8]"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[44px] px-4 rounded-full border border-[#D4E4D8] bg-[#F5FAF6] text-[#143321] text-xs font-extrabold inline-flex items-center justify-center gap-2 hover:bg-[#DCFCE7] cursor-pointer"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>Ganti Foto</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[170px] rounded-2xl border-2 border-dashed border-[#15803D]/55 bg-[#F0FDF4] text-[#143321] flex flex-col items-center justify-center gap-2.5 p-5 hover:bg-[#DCFCE7]/70 transition cursor-pointer"
          >
            <span className="size-14 rounded-full bg-[#DCFCE7] text-[#15803D] grid place-items-center">
              <Camera className="size-7" aria-hidden="true" />
            </span>
            <span className="text-sm font-extrabold">Ambil / Pilih Foto Absen</span>
            <span className="text-xs text-[#4F6B59]">Ketuk untuk membuka kamera HP</span>
          </button>
        )}

        <div className="flex gap-2.5">
          {isEditingExisting && (
            <button
              type="button"
              onClick={() => setIsEditingExisting(false)}
              className="min-h-[50px] px-5 rounded-full border border-[#D4E4D8] bg-white text-[#143321] text-sm font-bold cursor-pointer"
            >
              Batal
            </button>
          )}
          <button
            type="button"
            disabled={submitting || !photoDataUrl}
            onClick={() => void handleSubmit()}
            className="flex-1 min-h-[50px] px-6 rounded-full bg-[#143321] hover:bg-[#15803D] text-white text-sm font-extrabold disabled:opacity-45 cursor-pointer transition active:scale-[0.98]"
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
