import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

export type MigrationPresetType = 'auto' | 'units' | 'leads' | 'bookings' | 'payments';

interface PreviewSheet {
  name: string;
  headerRowIndex: number;
  headers: string[];
  totalRows: number;
  rows: Record<string, string>[];
  detectedType: 'units' | 'leads' | 'bookings' | 'payments';
  suggestedMapping: Record<string, string>;
}

interface TargetFieldSpec {
  key: string;
  label: string;
  required?: boolean;
}

interface CommitSummary {
  total: number;
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
}

interface ExcelMigrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTargetType?: MigrationPresetType;
  projects: Array<{ id: string; nama: string }>;
  activeProjectId: string;
  onSuccess?: (targetType: 'units' | 'leads' | 'bookings' | 'payments') => void;
}

const TARGET_TYPE_LABELS: Record<MigrationPresetType, string> = {
  auto: 'Deteksi Otomatis (Semua Format)',
  units: 'Stok Unit & Harga',
  leads: 'Lead & Pipeline Prospek',
  bookings: 'Booking / SPKB Berjalan',
  payments: 'Riwayat & Jadwal Pembayaran',
};

export const ExcelMigrationModal: React.FC<ExcelMigrationModalProps> = ({
  isOpen,
  onClose,
  defaultTargetType = 'auto',
  projects,
  activeProjectId,
  onSuccess,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [projectId, setProjectId] = useState<string>(activeProjectId || projects[0]?.id || '');
  const [targetType, setTargetType] = useState<MigrationPresetType>(defaultTargetType);
  const [fileName, setFileName] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const [sheets, setSheets] = useState<PreviewSheet[]>([]);
  const [targetFieldsMap, setTargetFieldsMap] = useState<Record<string, TargetFieldSpec[]>>({});
  const [selectedSheetIdx, setSelectedSheetIdx] = useState(0);
  const [activeCommitType, setActiveCommitType] = useState<'units' | 'leads' | 'bookings' | 'payments'>('leads');
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [duplicateMode, setDuplicateMode] = useState<'upsert' | 'skip'>('upsert');
  const [historicalMode, setHistoricalMode] = useState<boolean>(true);

  const [summary, setSummary] = useState<CommitSummary | null>(null);
  const [commitErrors, setCommitErrors] = useState<Array<{ rowNumber: number; reason: string }>>([]);

  const selectedSheet = sheets[selectedSheetIdx] || null;
  const activeFields = useMemo(
    () => targetFieldsMap[activeCommitType] || [],
    [targetFieldsMap, activeCommitType]
  );

  if (!isOpen) return null;

  const authHeaders = () => {
    const session = loadAuthSession();
    return {
      'Content-Type': 'application/json',
      ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
    };
  };

  const resetModal = () => {
    setStep(1);
    setFileName('');
    setSheets([]);
    setMapping({});
    setErrorMsg('');
    setSummary(null);
    setCommitErrors([]);
  };

  const handleClose = () => {
    resetModal();
    onClose();
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setErrorMsg('');
    setFileName(file.name);
    setIsLoading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file dari perangkat.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/migration/excel/preview', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          fileName: file.name,
          fileBase64: base64,
          projectId: projectId || activeProjectId,
          targetType,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Gagal membaca file Excel.');
        return;
      }
      const loadedSheets: PreviewSheet[] = Array.isArray(data.sheets) ? data.sheets : [];
      if (loadedSheets.length === 0) {
        setErrorMsg('File tidak memiliki data tabel yang terbaca.');
        return;
      }
      setSheets(loadedSheets);
      setTargetFieldsMap(data.targetFields || {});
      setSelectedSheetIdx(0);
      const first = loadedSheets[0];
      const effectiveType = targetType === 'auto' ? first.detectedType : targetType;
      setActiveCommitType(effectiveType);
      setMapping(first.suggestedMapping || {});
      setStep(2);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses file.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSheetChange = (idx: number) => {
    setSelectedSheetIdx(idx);
    const next = sheets[idx];
    if (!next) return;
    const effectiveType = targetType === 'auto' ? next.detectedType : targetType;
    setActiveCommitType(effectiveType);
    setMapping(next.suggestedMapping || {});
  };

  const handleCommit = async () => {
    if (!selectedSheet) return;
    const resolvedProject = projectId || activeProjectId;
    if (!resolvedProject) {
      setErrorMsg('Pilih proyek tujuan terlebih dahulu.');
      return;
    }
    setErrorMsg('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/migration/excel/commit', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          projectId: resolvedProject,
          targetType: activeCommitType,
          duplicateMode,
          historicalMode,
          mapping,
          rows: selectedSheet.rows,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Gagal menyinkronkan data ke database.');
        return;
      }
      setSummary(data.summary);
      setCommitErrors(Array.isArray(data.errors) ? data.errors : []);
      setStep(3);
      onSuccess?.(activeCommitType);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim data ke server.');
    } finally {
      setIsLoading(false);
    }
  };

  const downloadErrorsCsv = () => {
    if (commitErrors.length === 0) return;
    const lines = ['Baris,Alasan', ...commitErrors.map((e) => `${e.rowNumber},"${e.reason.replace(/"/g, '""')}"`)];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `error-migrasi-${activeCommitType}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#0D1A14] border border-emerald-200/80 dark:border-emerald-900/60 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-gradient-to-r from-[#0B3D2E] to-[#115E46] text-white rounded-t-3xl">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-2xl bg-white/15 grid place-items-center">
              <FileSpreadsheet className="size-5 text-emerald-200" />
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">Impor &amp; Migrasi Data Excel</h3>
              <p className="text-xs text-emerald-100/85">
                Langkah {step} dari 3 — Dukungan segala format .xlsx, .xlsm, dan .csv
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="size-9 rounded-xl bg-white/10 hover:bg-white/20 grid place-items-center cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Stepper Indicator */}
        <div className="px-5 pt-4 pb-2 flex items-center gap-2 text-xs font-semibold">
          {[
            { num: 1, label: '1. Pilih & Upload' },
            { num: 2, label: '2. Mapping & Preview' },
            { num: 3, label: '3. Hasil Sinkronisasi' },
          ].map((s) => (
            <div
              key={s.num}
              className={`flex-1 py-2 px-3 rounded-xl text-center border transition-colors ${
                step === s.num
                  ? 'bg-[#D4EFE0] text-[#0B3D2E] border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700'
                  : step > s.num
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900'
                  : 'bg-slate-50 text-slate-400 border-slate-200 dark:bg-slate-900/40 dark:border-slate-800'
              }`}
            >
              {s.label}
            </div>
          ))}
        </div>

        <div className="p-5 space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-espresso dark:text-emerald-100 mb-1.5">
                    Proyek Tujuan
                  </label>
                  <select
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-warmborder dark:border-emerald-900 bg-white dark:bg-[#13261D] text-xs font-medium text-espresso dark:text-white"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-espresso dark:text-emerald-100 mb-1.5">
                    Jenis Data yang Diimpor
                  </label>
                  <select
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value as MigrationPresetType)}
                    className="w-full h-10 px-3 rounded-xl border border-warmborder dark:border-emerald-900 bg-white dark:bg-[#13261D] text-xs font-medium text-espresso dark:text-white"
                  >
                    {(Object.keys(TARGET_TYPE_LABELS) as MigrationPresetType[]).map((k) => (
                      <option key={k} value={k}>
                        {TARGET_TYPE_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex flex-col items-center justify-center gap-3 p-8 rounded-2xl border-2 border-dashed border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/35 transition-colors cursor-pointer">
                {isLoading ? (
                  <>
                    <Loader2 className="size-9 text-emerald-700 dark:text-emerald-400 animate-spin" />
                    <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                      Membaca struktur sheet &amp; mendeteksi kolom {fileName}...
                    </span>
                  </>
                ) : (
                  <>
                    <div className="size-12 rounded-2xl bg-[#D4EFE0] dark:bg-emerald-900/60 grid place-items-center">
                      <Upload className="size-6 text-[#0B3D2E] dark:text-emerald-300" />
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-bold text-espresso dark:text-white">
                        Klik untuk unggah file Excel / CSV
                      </p>
                      <p className="text-xs text-warmmuted dark:text-emerald-200/70 mt-1">
                        Format bebas (.xlsx, .xlsm, .csv, maks 12 MB). Sistem otomatis mendeteksi baris header &amp; kolom.
                      </p>
                    </div>
                  </>
                )}
                <input
                  type="file"
                  accept=".xlsx,.xlsm,.csv"
                  className="hidden"
                  disabled={isLoading}
                  onChange={(e) => void handleFileChange(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && selectedSheet && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                <div className="text-xs">
                  <span className="font-bold text-[#0B3D2E] dark:text-emerald-300">{fileName}</span>
                  <span className="text-warmmuted dark:text-emerald-200/70 ml-2">
                    ({selectedSheet.totalRows} baris terbaca · header di baris {selectedSheet.headerRowIndex + 1})
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {sheets.length > 1 && (
                    <select
                      value={selectedSheetIdx}
                      onChange={(e) => handleSheetChange(Number(e.target.value))}
                      className="h-9 px-2.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#13261D] text-xs font-semibold"
                    >
                      {sheets.map((s, idx) => (
                        <option key={s.name} value={idx}>
                          Sheet: {s.name} ({s.totalRows})
                        </option>
                      ))}
                    </select>
                  )}
                  <select
                    value={activeCommitType}
                    onChange={(e) =>
                      setActiveCommitType(e.target.value as 'units' | 'leads' | 'bookings' | 'payments')
                    }
                    className="h-9 px-2.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#13261D] text-xs font-semibold"
                  >
                    <option value="units">Target: Stok Unit</option>
                    <option value="leads">Target: Lead &amp; Pipeline</option>
                    <option value="bookings">Target: Booking / SPKB</option>
                    <option value="payments">Target: Pembayaran</option>
                  </select>
                </div>
              </div>

              {/* Column Mapping Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {activeFields.map((field) => (
                  <div
                    key={field.key}
                    className="p-2.5 rounded-xl border border-warmborder dark:border-emerald-900/70 bg-white dark:bg-[#112119]"
                  >
                    <label className="block text-[11px] font-bold text-espresso dark:text-emerald-100 mb-1">
                      {field.label} {field.required && <span className="text-red-500">*</span>}
                    </label>
                    <select
                      value={mapping[field.key] || ''}
                      onChange={(e) =>
                        setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="w-full h-8 px-2 rounded-lg border border-warmborder dark:border-emerald-900 bg-sandstone/40 dark:bg-[#0D1A14] text-xs"
                    >
                      <option value="">-- Abaikan --</option>
                      {selectedSheet.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {/* Duplicate & Historical Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#112119] border border-warmborder dark:border-emerald-900/60 text-xs">
                <div>
                  <span className="block font-bold text-espresso dark:text-emerald-100 mb-1.5">
                    Jika Data Sudah Ada (Duplikat):
                  </span>
                  <div className="flex gap-3">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={duplicateMode === 'upsert'}
                        onChange={() => setDuplicateMode('upsert')}
                      />
                      <span>Perbarui (Upsert)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={duplicateMode === 'skip'}
                        onChange={() => setDuplicateMode('skip')}
                      />
                      <span>Lewati (Skip)</span>
                    </label>
                  </div>
                </div>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={historicalMode}
                    onChange={(e) => setHistoricalMode(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="block text-espresso dark:text-emerald-100">
                      Tandai Data Migrasi Historis
                    </strong>
                    <span className="text-[11px] text-warmmuted dark:text-emerald-200/70">
                      Tidak memicu hitung komisi ulang &amp; tidak mengirim notifikasi massal ke pembeli.
                    </span>
                  </span>
                </label>
              </div>

              {/* Sample Preview Table */}
              <div className="overflow-x-auto rounded-2xl border border-warmborder dark:border-emerald-900/60">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-emerald-50 dark:bg-emerald-950/60 text-[#0B3D2E] dark:text-emerald-200">
                    <tr>
                      <th className="px-2.5 py-2 font-bold">#</th>
                      {selectedSheet.headers.slice(0, 7).map((h) => (
                        <th key={h} className="px-2.5 py-2 font-bold whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warmborder dark:divide-emerald-950">
                    {selectedSheet.rows.slice(0, 5).map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-2.5 py-1.5 text-warmmuted">{idx + 1}</td>
                        {selectedSheet.headers.slice(0, 7).map((h) => (
                          <td key={h} className="px-2.5 py-1.5 whitespace-nowrap max-w-[160px] truncate">
                            {row[h] || '-'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 h-10 rounded-xl border border-warmborder dark:border-emerald-800 text-xs font-semibold hover:bg-sandstone/50 cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void handleCommit()}
                  className="inline-flex items-center gap-2 px-5 h-10 rounded-xl bg-[#0B3D2E] hover:bg-[#115E46] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {isLoading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  <span>Sinkronkan {selectedSheet.totalRows} Baris ke DSOS</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && summary && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="size-7 text-emerald-600 shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-[#0B3D2E] dark:text-emerald-200">
                    Sinkronisasi Data Selesai
                  </h4>
                  <p className="text-xs text-warmmuted dark:text-emerald-300/80">
                    Total {summary.total} baris diproses untuk proyek terpilih dan tercatat di Audit Trail.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                  <div className="text-xl font-black text-emerald-700 dark:text-emerald-300">
                    {summary.inserted}
                  </div>
                  <div className="text-[11px] font-semibold text-warmmuted">Data Baru</div>
                </div>
                <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900">
                  <div className="text-xl font-black text-blue-700 dark:text-blue-300">
                    {summary.updated}
                  </div>
                  <div className="text-[11px] font-semibold text-warmmuted">Diperbarui</div>
                </div>
                <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                  <div className="text-xl font-black text-amber-700 dark:text-amber-300">
                    {summary.skipped}
                  </div>
                  <div className="text-[11px] font-semibold text-warmmuted">Dilewati</div>
                </div>
                <div className="p-3 rounded-2xl bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900">
                  <div className="text-xl font-black text-red-700 dark:text-red-300">
                    {summary.failed}
                  </div>
                  <div className="text-[11px] font-semibold text-warmmuted">Gagal</div>
                </div>
              </div>

              {commitErrors.length > 0 && (
                <div className="p-3 rounded-2xl border border-red-200 dark:border-red-900 bg-red-50/40 dark:bg-red-950/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-red-700 dark:text-red-300">
                      Detail Baris Gagal ({commitErrors.length})
                    </span>
                    <button
                      type="button"
                      onClick={downloadErrorsCsv}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-red-700 dark:text-red-300 hover:underline cursor-pointer"
                    >
                      <Download className="size-3.5" />
                      <span>Unduh CSV Error</span>
                    </button>
                  </div>
                  <div className="max-h-36 overflow-y-auto text-[11px] space-y-1 text-red-800 dark:text-red-200">
                    {commitErrors.map((e, i) => (
                      <div key={i}>
                        Baris {e.rowNumber}: {e.reason}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetModal}
                  className="px-4 h-10 rounded-xl border border-warmborder dark:border-emerald-800 text-xs font-semibold cursor-pointer"
                >
                  Impor File Lain
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 h-10 rounded-xl bg-[#0B3D2E] text-white text-xs font-bold cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
