import React, { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import type { SmTeamSeReportRow } from '../../lib/exporters/daily-report-exporter';
import {
  SM_DAILY_SE_KPI_METRICS,
  buildSmDailySeKpiCards,
  kpiBarPercent,
  smDailySeKpiMaxima,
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

function KpiBar({
  label,
  value,
  max,
  tone,
}: {
  label: string;
  value: number;
  max: number;
  tone: string;
}) {
  const pct = kpiBarPercent(value, max);
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="text-warmmuted truncate">{label}</span>
        <span className="font-bold text-espresso tabular-nums">{value}</span>
      </div>
      <div
        className="h-1.5 rounded-full bg-sandstone overflow-hidden"
        role="meter"
        aria-label={`${label} ${value}`}
        aria-valuemin={0}
        aria-valuemax={Math.max(max, value)}
        aria-valuenow={value}
      >
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export const SmDailySeKpiCharts: React.FC<{
  seReports: SmTeamSeReportRow[];
  dateLabel: string;
}> = ({ seReports, dateLabel }) => {
  const cards = useMemo(() => buildSmDailySeKpiCards(seReports), [seReports]);
  const maxima = useMemo(() => smDailySeKpiMaxima(cards), [cards]);

  return (
    <section className="space-y-3" aria-labelledby="sm-daily-se-kpi-heading">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 id="sm-daily-se-kpi-heading" className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
            <BarChart3 className="size-4 text-terracotta" />
            Grafik KPI tiap SE
          </h3>
          <p className="text-[11px] text-warmmuted mt-0.5">
            Capaian periode {dateLabel}. Panjang batang dibanding nilai tertinggi di tim.
          </p>
        </div>
        <span className="text-[10px] font-semibold text-warmmuted">{cards.length} SE</span>
      </div>

      {cards.length === 0 ? (
        <div className="rounded-xl border border-warmborder bg-sandstone/40 px-3 py-4 text-center text-xs text-warmmuted">
          Belum ada SE terdaftar di tenant ini.
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-warmborder bg-white p-3 space-y-3">
            <div className="text-[11px] font-bold text-espresso">Perbandingan tim</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {SM_DAILY_SE_KPI_METRICS.map((metric) => (
                <div key={metric.key} className="space-y-1.5">
                  <div className="text-[10px] font-semibold text-warmmuted uppercase tracking-wide">
                    {metric.label}
                  </div>
                  {cards.map((card) => (
                    <KpiBar
                      key={`${metric.key}-${card.seEmail}`}
                      label={card.seName}
                      value={card.values[metric.key]}
                      max={maxima[metric.key]}
                      tone={METRIC_TONE[metric.key]}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {cards.map((card) => (
              <article
                key={card.seEmail}
                className="rounded-xl border border-warmborder bg-white p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-espresso truncate">{card.seName}</div>
                    <div className="text-[10px] text-warmmuted truncate">{card.seEmail}</div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      card.checkedIn ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {card.checkedIn ? 'Hadir' : 'Belum absen'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                  {SM_DAILY_SE_KPI_METRICS.map((metric) => (
                    <KpiBar
                      key={`${card.seEmail}-${metric.key}`}
                      label={metric.label}
                      value={card.values[metric.key]}
                      max={maxima[metric.key]}
                      tone={METRIC_TONE[metric.key]}
                    />
                  ))}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
};
