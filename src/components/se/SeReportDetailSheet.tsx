import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ClipboardList, Database, MessageSquarePlus, RefreshCw, SlidersHorizontal, X } from 'lucide-react';
import type { ReportItem, Status } from '../../data';

interface SeReportDetailSheetProps {
  isOpen: boolean;
  onClose: () => void;
  items: ReportItem[];
  evalStatus: (item: ReportItem) => Status;
  onUpdateItem: (id: number, field: 'realisasi' | 'catatan', value: string) => void;
  renderCustomRealisasi: (item: ReportItem) => React.ReactNode;
  onSyncDb: () => Promise<void> | void;
  extraSections?: React.ReactNode;
}

type DetailFilter = 'all' | 'pending' | 'done';

const SHORT_LABELS: Record<number, string> = {
  1: 'Lead Baru',
  2: 'Telepon & Tersambung',
  3: 'Chat WA & Follow-Up',
  4: 'Canvassing Lapangan',
  5: 'Posting Konten Sosmed',
  6: 'Prospek BANT ≥ 7',
  7: 'Janji Temu',
  8: 'Survei Lokasi',
  9: 'Penawaran Tertulis',
  10: 'Hot Prospek',
  11: 'Booking & Berkas',
  12: 'Referral',
};

export const SeReportDetailSheet: React.FC<SeReportDetailSheetProps> = ({
  isOpen,
  onClose,
  items,
  evalStatus,
  onUpdateItem,
  renderCustomRealisasi,
  onSyncDb,
  extraSections,
}) => {
  const [detailFilter, setDetailFilter] = useState<DetailFilter>('all');
  const [detailView, setDetailView] = useState<'items' | 'checklist'>('items');
  const [openNoteId, setOpenNoteId] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const dailyItems = items.filter((r) => r.id !== 13);
  const targetItems = dailyItems.filter((r) => r.targetNum !== null);
  const doneCount = targetItems.filter((r) => evalStatus(r) === 'hit').length;
  const pendingCount = Math.max(0, targetItems.length - doneCount);

  const passesFilter = (r: ReportItem) => {
    if (detailFilter === 'done') return evalStatus(r) === 'hit';
    if (detailFilter === 'pending') return r.targetNum !== null && evalStatus(r) !== 'hit';
    return true;
  };

  const manualItems = dailyItems.filter((r) => [2, 4, 5].includes(r.id) && passesFilter(r));
  const autoItems = dailyItems.filter((r) => ![2, 4, 5].includes(r.id) && passesFilter(r));

  const cleanNoteText = (raw: string) =>
    raw && raw.trim().toLowerCase().startsWith('memuat data real') ? '' : raw;

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncDb();
    } finally {
      setSyncing(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Detail Laporan Harian SE"
      className="fixed inset-0 z-[90] flex items-end md:items-center md:justify-center bg-[#0E291A]/55"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full h-[86dvh] md:h-auto md:max-h-[85vh] md:max-w-2xl rounded-t-[30px] md:rounded-[28px] bg-[#F5FAF6] dark:bg-[#0F1E16] border border-[#143321]/10 dark:border-[#86EFAC]/18 shadow-[0_-18px_50px_rgba(14,41,26,0.28)] dark:shadow-[0_-18px_50px_rgba(0,0,0,0.55)] flex flex-col overflow-hidden"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-[#143321]/20 dark:bg-[#86EFAC]/30 md:hidden shrink-0" aria-hidden="true" />

        <header className="px-5 py-3.5 border-b border-[#143321]/10 dark:border-[#86EFAC]/14 bg-white dark:bg-[#15251C] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="se-display text-base font-extrabold text-[#0E291A] dark:text-[#EEF7F0] truncate">
              Detail Laporan Harian
            </h3>
            <p className="text-xs text-[#4F6B59] dark:text-[#9BB6A4] tabular-nums">
              {doneCount} terisi · {pendingCount} belum tercapai
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail laporan harian"
            className="size-10 rounded-full bg-[#EBF4EE] dark:bg-[#1C3326] text-[#143321] dark:text-[#EEF7F0] hover:bg-[#DCFCE7] dark:hover:bg-[#234130] grid place-items-center shrink-0 cursor-pointer transition active:scale-95"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>

        {/* Sub-switcher + Filter */}
        <div className="px-4 pt-3 pb-2.5 bg-white dark:bg-[#15251C] border-b border-[#143321]/8 dark:border-[#86EFAC]/12 space-y-2.5 shrink-0">
          <div className="grid grid-cols-2 gap-1 rounded-full bg-[#EBF4EE] dark:bg-[#0F1E16] p-1">
            <button
              type="button"
              onClick={() => setDetailView('items')}
              className={`min-h-[38px] rounded-full text-xs font-extrabold transition cursor-pointer ${
                detailView === 'items'
                  ? 'bg-[#143321] dark:bg-[#1F8A48] text-white'
                  : 'text-[#143321] dark:text-[#CBE0D1]'
              }`}
            >
              Item Harian ({dailyItems.length})
            </button>
            <button
              type="button"
              onClick={() => setDetailView('checklist')}
              className={`min-h-[38px] rounded-full text-xs font-extrabold transition cursor-pointer ${
                detailView === 'checklist'
                  ? 'bg-[#143321] dark:bg-[#1F8A48] text-white'
                  : 'text-[#143321] dark:text-[#CBE0D1]'
              }`}
            >
              Checklist Playbook
            </button>
          </div>

          {detailView === 'items' && (
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'pending', label: `Belum (${pendingCount})` },
                  { id: 'done', label: `Terisi (${doneCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDetailFilter(f.id)}
                  className={`min-h-[36px] rounded-full text-[11px] font-bold transition cursor-pointer ${
                    detailFilter === f.id
                      ? f.id === 'pending' && pendingCount > 0
                        ? 'bg-[#DC2626] text-white'
                        : f.id === 'done'
                        ? 'bg-[#15803D] text-white'
                        : 'bg-[#143321] dark:bg-[#1F8A48] text-white'
                      : 'bg-[#F5FAF6] dark:bg-[#192C21] text-[#143321] dark:text-[#CBE0D1] border border-[#D4E4D8] dark:border-[#86EFAC]/16'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {detailView === 'items' ? (
            manualItems.length === 0 && autoItems.length === 0 ? (
              <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-6 text-center space-y-1">
                <CheckCircle2 className="size-7 text-[#16A34A] mx-auto" aria-hidden="true" />
                <p className="text-sm font-extrabold text-[#143321]">Tidak ada item di filter ini</p>
                <p className="text-xs text-[#4F6B59]">Semua item pada kategori ini sudah ditangani.</p>
              </div>
            ) : (
              <>
                {/* BLOK A: Input Manual (3 item dengan kontrol +/- langsung) */}
                {manualItems.length > 0 && (
                  <section className="space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#143321] inline-flex items-center gap-1.5">
                        <SlidersHorizontal className="size-3.5 text-[#15803D]" aria-hidden="true" />
                        Input Manual ({manualItems.length})
                      </span>
                      <span className="text-[10px] font-semibold text-[#4F6B59]">Tap +/- langsung</span>
                    </div>
                    <div className="space-y-2">
                      {manualItems.map((r) => {
                        const isHit = evalStatus(r) === 'hit';
                        const note = cleanNoteText(r.catatan);
                        const isNoteOpen = openNoteId === r.id;
                        return (
                          <div
                            key={r.id}
                            className={`rounded-2xl bg-white border p-3.5 space-y-2.5 ${
                              isHit ? 'border-[#BBF7D0]' : 'border-amber-300/80'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-[#0E291A] truncate">
                                  #{r.id} · {SHORT_LABELS[r.id] || r.item}
                                </p>
                                <p className="text-[11px] text-[#4F6B59] tabular-nums mt-0.5">
                                  Realisasi: <strong className="text-[#0E291A]">{r.realisasi}</strong> · Target {r.target}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                    isHit
                                      ? 'bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]'
                                      : 'bg-red-100 text-[#B91C1C] border border-red-200'
                                  }`}
                                >
                                  {isHit ? 'Terisi' : 'Belum'}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Catatan item"
                                  onClick={() => setOpenNoteId(isNoteOpen ? null : r.id)}
                                  className={`size-8 rounded-full grid place-items-center cursor-pointer ${
                                    note ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#F5FAF6] text-[#4F6B59]'
                                  }`}
                                >
                                  <MessageSquarePlus className="size-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-[#143321]/8">
                              {renderCustomRealisasi(r)}
                            </div>

                            {isNoteOpen && (
                              <input
                                value={note}
                                autoFocus
                                placeholder="Tulis catatan singkat..."
                                onChange={(e) => onUpdateItem(r.id, 'catatan', e.target.value)}
                                className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4E4D8] bg-[#F5FAF6] text-xs text-[#0E291A] focus:bg-white focus:border-[#15803D] focus:outline-none"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* BLOK B: Otomatis Sistem (Grid 2 Kolom Rapi, Tanpa Tumpuk Monoton) */}
                {autoItems.length > 0 && (
                  <section className="space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#143321] inline-flex items-center gap-1.5">
                        <Database className="size-3.5 text-[#15803D]" aria-hidden="true" />
                        Otomatis Sistem ({autoItems.length})
                      </span>
                      <span className="text-[10px] font-semibold text-[#4F6B59]">Ketuk kartu untuk catatan</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {autoItems.map((r) => {
                        const isHit = evalStatus(r) === 'hit';
                        const hasTarget = r.targetNum !== null;
                        const note = cleanNoteText(r.catatan);
                        const isNoteOpen = openNoteId === r.id;
                        return (
                          <div
                            key={r.id}
                            className={`rounded-2xl bg-white border p-3 flex flex-col justify-between gap-2 ${
                              isHit
                                ? 'border-[#BBF7D0]'
                                : hasTarget
                                ? 'border-red-200'
                                : 'border-[#D4E4D8]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setOpenNoteId(isNoteOpen ? null : r.id)}
                              className="text-left space-y-1.5 cursor-pointer w-full"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-black text-[#4F6B59] tabular-nums">#{r.id}</span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
                                    isHit
                                      ? 'bg-[#DCFCE7] text-[#15803D]'
                                      : hasTarget
                                      ? 'bg-red-100 text-[#B91C1C]'
                                      : 'bg-[#EBF4EE] text-[#143321]'
                                  }`}
                                >
                                  {isHit ? 'Terisi' : hasTarget ? 'Belum' : 'Info'}
                                </span>
                              </div>
                              <p className="text-[11px] font-bold text-[#4F6B59] leading-snug line-clamp-1">
                                {SHORT_LABELS[r.id] || r.item}
                              </p>
                              <div className="flex items-baseline justify-between gap-1">
                                <span className="se-display text-lg font-extrabold text-[#0E291A] tabular-nums leading-none truncate">
                                  {r.realisasi}
                                </span>
                                <span className="text-[10px] font-semibold text-[#6B8575] tabular-nums shrink-0">
                                  / {r.target}
                                </span>
                              </div>
                            </button>

                            {isNoteOpen && (
                              <input
                                value={note}
                                autoFocus
                                placeholder="Catatan..."
                                onChange={(e) => onUpdateItem(r.id, 'catatan', e.target.value)}
                                className="w-full min-h-[34px] px-2.5 rounded-lg border border-[#D4E4D8] bg-[#F5FAF6] text-[11px] text-[#0E291A] focus:bg-white focus:border-[#15803D] focus:outline-none"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </>
            )
          ) : (
            <div className="space-y-4">
              {extraSections || (
                <div className="rounded-2xl bg-white border border-[#D4E4D8] p-5 text-center text-xs text-[#4F6B59]">
                  <ClipboardList className="size-6 mx-auto mb-1.5 text-[#15803D]" aria-hidden="true" />
                  Belum ada checklist playbook.
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="px-4 py-3 border-t border-[#143321]/10 dark:border-[#86EFAC]/14 bg-white dark:bg-[#15251C] pb-[calc(0.75rem+env(safe-area-inset-bottom))] grid grid-cols-2 gap-2.5 shrink-0">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSync()}
            className="min-h-[44px] rounded-full bg-[#EBF4EE] dark:bg-[#1C3326] text-[#143321] dark:text-[#EEF7F0] border border-[#D4E4D8] dark:border-[#86EFAC]/18 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`size-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{syncing ? 'Menyinkron...' : 'Sinkronkan DB'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-full bg-[#143321] dark:bg-[#1F8A48] text-white text-xs font-extrabold cursor-pointer hover:bg-[#15803D] dark:hover:bg-[#229B51] transition"
          >
            Selesai
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
};
