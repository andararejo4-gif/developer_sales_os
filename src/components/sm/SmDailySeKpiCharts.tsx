import React from 'react';
import type { SmTeamSeReportRow } from '../../lib/exporters/daily-report-exporter';
import {
  SM_DAILY_SE_KPI_METRICS,
  formatOfficialKpiScore,
  kpiBarPercent,
  seDailyKpiOwnMax,
  seDailyKpiValues,
  seReportKpiLabel,
  seReportKpiRows,
  seReportKpiScore,
  seReportKpiTier,
  type SmDailySeKpiKey,
} from '../../lib/sm-daily-se-kpi';

const METRIC_TONE: Record<SmDailySeKpiKey, string> = {
  call: 'bg-espresso',
  connected: 'bg-olive',
  canvassing: 'bg-terracotta',
  content: 'bg-espresso/70',
  gps: 'bg-terracotta/80',
  leads: 'bg-olive',
  qualified: 'bg-olive/80',
  visits: 'bg-espresso/80',
  bookings: 'bg-terracotta',
  followups: 'bg-olive/70',
};

export const SmDailySeKpiCard: React.FC<{ se: SmTeamSeReportRow }> = ({ se }) => {
  const values = seDailyKpiValues(se);
  const max = seDailyKpiOwnMax(values);
  const kpiLabel = seReportKpiLabel(se);
  const score = formatOfficialKpiScore(seReportKpiScore(se));
  const rows = seReportKpiRows(se);

  return (
    <div className="rounded-xl border border-warmborder bg-white p-2.5 space-y-2.5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="text-[11px] font-bold text-espresso">KPI {kpiLabel}</div>
          <div className="text-lg font-extrabold text-espresso tabular-nums leading-none mt-0.5">
            {score}
            <span className="text-xs font-bold text-warmmuted">/100</span>
          </div>
        </div>
        <div className="text-[10px] font-semibold text-warmmuted text-right max-w-[70%]">
          {seReportKpiTier(se) || `Skor KPI ${kpiLabel.toLowerCase()} (13 item Playbook)`}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5 text-[10px]">
        <div className="rounded-lg bg-sandstone/60 px-2 py-1.5">
          <div className="text-warmmuted">BANT ≥ 7</div>
          <div className="font-extrabold text-espresso tabular-nums">{se.kpiQualifiedCount ?? '—'}</div>
        </div>
        <div className="rounded-lg bg-sandstone/60 px-2 py-1.5">
          <div className="text-warmmuted">Kunjungan</div>
          <div className="font-extrabold text-espresso tabular-nums">{se.kpiVisitsCount ?? '—'}</div>
        </div>
        <div className="rounded-lg bg-sandstone/60 px-2 py-1.5">
          <div className="text-warmmuted">Booking</div>
          <div className="font-extrabold text-espresso tabular-nums">{se.kpiBookingsCount ?? '—'}</div>
        </div>
        <div className="rounded-lg bg-sandstone/60 px-2 py-1.5">
          <div className="text-warmmuted">Net Sales</div>
          <div className="font-extrabold text-espresso tabular-nums">{se.kpiNetSalesCount ?? '—'}</div>
        </div>
        <div className="rounded-lg bg-sandstone/60 px-2 py-1.5">
          <div className="text-warmmuted">Lead hari ini</div>
          <div className="font-extrabold text-espresso tabular-nums">{se.kpiLeadsToday ?? '—'}</div>
        </div>
        <div className="rounded-lg bg-sandstone/60 px-2 py-1.5">
          <div className="text-warmmuted">WA SLA</div>
          <div className="font-extrabold text-espresso tabular-nums">{se.kpiWaSla == null ? '—' : `${se.kpiWaSla}%`}</div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[10px] text-left border-collapse">
          <thead>
            <tr className="text-warmmuted border-b border-warmborder">
              <th className="py-1 pr-2 font-semibold">Komponen</th>
              <th className="py-1 pr-2 font-semibold">Bobot</th>
              <th className="py-1 pr-2 font-semibold">Target</th>
              <th className="py-1 pr-2 font-semibold">Capaian</th>
              <th className="py-1 text-right font-semibold">Poin</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-1.5 text-warmmuted">
                  Rincian KPI belum tersedia.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.komponen} className="border-b border-warmborder/50 last:border-0">
                  <td className="py-1 pr-2 font-semibold text-espresso">{row.komponen}</td>
                  <td className="py-1 pr-2 text-warmmuted">{row.bobot}</td>
                  <td className="py-1 pr-2 text-warmmuted">{row.target}</td>
                  <td className="py-1 pr-2 text-espresso">{row.capaian}</td>
                  <td className="py-1 text-right font-bold text-espresso tabular-nums">{row.poin}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div>
        <div className="text-[10px] font-semibold text-warmmuted mb-1.5">Capaian periode laporan</div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-x-3 gap-y-1.5">
          {SM_DAILY_SE_KPI_METRICS.map((metric) => {
            const value = values[metric.key];
            const pct = kpiBarPercent(value, max);
            return (
              <div key={metric.key} className="space-y-0.5">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-warmmuted truncate">{metric.label}</span>
                  <span className="font-bold text-espresso tabular-nums">{value}</span>
                </div>
                <div
                  className="h-1.5 rounded-full bg-sandstone overflow-hidden"
                  role="meter"
                  aria-label={`${se.seName} ${metric.label} ${value}`}
                  aria-valuemin={0}
                  aria-valuemax={Math.max(max, value)}
                  aria-valuenow={value}
                >
                  <div
                    className={`h-full rounded-full ${METRIC_TONE[metric.key]}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};