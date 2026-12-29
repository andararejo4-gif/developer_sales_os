import { sql } from './db';
import { getTenantSalesTargets } from './sales-report-metrics';
import { getWaStatusForSe } from './wa-baileys';
import { getWibClock } from './content-media-worker';

const QUALIFIED_STAGES = ['QUALIFIED', 'APPOINTMENT', 'VISITED', 'HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'];
const VISIT_STAGES = ['VISITED', 'HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'];
const BOOKING_STAGES = ['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'];

export function isSeQualifiedLead(lead: { bant_total?: unknown; stage?: unknown }): boolean {
  return (
    Number(lead.bant_total) >= 7 ||
    QUALIFIED_STAGES.includes(String(lead.stage || ''))
  );
}

export function isSeVisitLead(lead: { visited_at?: unknown; stage?: unknown }): boolean {
  return Boolean(lead.visited_at) || VISIT_STAGES.includes(String(lead.stage || ''));
}

export function isSeBookingLead(lead: { booking_fee_paid?: unknown; stage?: unknown }): boolean {
  return Boolean(lead.booking_fee_paid) || BOOKING_STAGES.includes(String(lead.stage || '').toUpperCase());
}

export type SeKpiPeriodKey = 'harian' | 'minggu' | 'bulan';

export function resolveSeKpiPeriod(startDate: string, endDate: string): SeKpiPeriodKey {
  if (startDate === endDate) return 'harian';
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 'harian';
  const days = Math.round((end - start) / 86400000) + 1;
  if (days <= 7) return 'minggu';
  return 'bulan';
}

export function kpiPeriodLabel(periodKey: SeKpiPeriodKey): string {
  if (periodKey === 'harian') return 'Harian';
  if (periodKey === 'minggu') return 'Mingguan';
  return 'Bulanan';
}

export type SeKpiReportRow = {
  komponen: string;
  bobot: string;
  target: string;
  capaian: string;
  poin: string;
  note?: string;
};

type SeDashboardPayload = Awaited<ReturnType<typeof buildRealSeDashboardData>>;

export function pickSeKpiForPeriod(data: SeDashboardPayload, periodKey: SeKpiPeriodKey) {
  const kpiLabel = kpiPeriodLabel(periodKey);

  if (periodKey === 'harian') {
    const period = data.periods.harian;
    const trackable = data.dailyReportItems.filter(
      (item) => item.targetNum !== null && Number(item.targetNum) > 0
    );
    const share = trackable.length > 0 ? 100 / trackable.length : 0;
    const kpiRows: SeKpiReportRow[] = trackable.map((item) => {
      const val = Number((item as { realisasiNum?: number }).realisasiNum ?? item.realisasi) || 0;
      const tgt = Number(item.targetNum) || 1;
      const ratio = Math.min(1, val / tgt);
      const bobotPct = share > 0 ? `${share.toFixed(1)}%` : '—';
      return {
        komponen: String(item.item).replace(/^\d+\.\s*/, ''),
        bobot: bobotPct,
        target: String(item.target),
        capaian: String(item.realisasi),
        poin: (ratio * share).toFixed(1),
      };
    });
    return {
      kpiPeriod: periodKey,
      kpiLabel,
      kpiPoin: Number(period.score),
      kpiKategori: String(period.tier),
      kpiRows,
    };
  }

  if (periodKey === 'minggu') {
    const period = data.periods.minggu;
    const weeklyTarget = Math.max(1, Number(period.leadsTarget || data.targetConfig?.weeklyLeadTarget || 48));
    const leads = Number(period.leadsCount);
    const qualified = Number(period.qualifiedCount);
    const visits = Number(data.metrics.visitsCount);
    const bookings = Number(period.bookingsCount);
    const leadRatio = Math.min(1, leads / weeklyTarget);
    const qualRatio = Math.min(1, qualified / 12);
    const visitRatio = Math.min(1, visits / 4);
    const bookingRatio = Math.min(1, bookings / 1);
    const kpiRows: SeKpiReportRow[] = [
      {
        komponen: `Lead Valid (${data.targetConfig?.weeklyWorkingDays ?? 6} Hari Kerja)`,
        bobot: '35%',
        target: `${weeklyTarget} lead`,
        capaian: `${leads} lead (${Math.round(leadRatio * 100)}%)`,
        poin: (leadRatio * 35).toFixed(1),
      },
      {
        komponen: 'Prospek BANT ≥ 7',
        bobot: '25%',
        target: '12 prospek',
        capaian: `${qualified} prospek (${Math.round(qualRatio * 100)}%)`,
        poin: (qualRatio * 25).toFixed(1),
      },
      {
        komponen: 'Kunjungan Lokasi / Tour',
        bobot: '20%',
        target: '4 kunjungan',
        capaian: `${visits} kunjungan (${Math.round(visitRatio * 100)}%)`,
        poin: (visitRatio * 20).toFixed(1),
      },
      {
        komponen: 'Booking (Rp5 jt)',
        bobot: '20%',
        target: '1 booking',
        capaian: `${bookings} booking (${Math.round(bookingRatio * 100)}%)`,
        poin: (bookingRatio * 20).toFixed(1),
      },
    ];
    return {
      kpiPeriod: periodKey,
      kpiLabel,
      kpiPoin: Number(period.score),
      kpiKategori: String(period.tier),
      kpiRows,
    };
  }

  return {
    kpiPeriod: periodKey,
    kpiLabel,
    kpiPoin: Number(data.scorecard.totalPoints),
    kpiKategori: String(data.scorecard.category),
    kpiRows: data.scorecard.rows as SeKpiReportRow[],
  };
}

export function toWibDateStr(d: Date | string = new Date()): string {
  const dateObj = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(dateObj.getTime())) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  }
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(dateObj);
}

/**
 * Menghitung 100% indikator Dashboard SE, Scorecard Bulanan (§6.4), & 13 Item Laporan Harian (§13.1)
 * secara real & otomatis dari database PostgreSQL sales_os.
 */
export async function buildRealSeDashboardData(seEmail: string, seName: string, tenantId: string) {
  const scopedTenantId = String(tenantId || '').trim();
  if (!scopedTenantId) {
    throw new Error('tenantId wajib untuk menghitung KPI SE.');
  }
  const leads = await sql`
    SELECT * FROM sales_os.pipeline_leads
    WHERE tenant_id = ${scopedTenantId}
      AND LOWER(owner_se_email) = LOWER(${seEmail})
    ORDER BY created_at DESC
  `;

  const waStatus = await getWaStatusForSe(seEmail, seName);

  const todayStr = toWibDateStr(new Date());
  const weekAgoDate = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  const weekStartStr = toWibDateStr(weekAgoDate);
  const monthPrefix = todayStr.slice(0, 7);

  const targetConfig = await getTenantSalesTargets(tenantId);
  const dailyRows = await sql`
    SELECT * FROM sales_os.se_daily_notes
    WHERE tenant_id = ${scopedTenantId}
      AND LOWER(se_email) = LOWER(${seEmail})
      AND report_date = ${todayStr}::date
    LIMIT 1
  `;
  const recentDailyRows = await sql`
    SELECT * FROM sales_os.se_daily_notes
    WHERE tenant_id = ${scopedTenantId}
      AND LOWER(se_email) = LOWER(${seEmail})
      AND report_date >= (${todayStr}::date - INTERVAL '30 days')
    ORDER BY report_date DESC
  `;

  const daily = dailyRows[0] || recentDailyRows[0] || {
    dial_count: 0,
    connected_call_count: 0,
    canvassing_contacts: 0,
    canvassing_brochures: 0,
    canvassing_leads: 0,
    posted_reels: 0,
    posted_wa_status: 0,
    posted_stories: 0,
    hambatan_bantuan: '',
    item_notes: {},
  };

  const validLeads = leads.filter((l) => l.validity_status === 'VALID');
  const activeValidLeads = validLeads.filter((l) => String(l.stage) !== 'CLOSED_LOST');
  const needsCompletionLeads = leads.filter((l) => l.validity_status === 'PERLU_DILENGKAPI');

  const getLeadWibDate = (l: any) => toWibDateStr(String(l.created_at));
  const getLeadUpdatedWibDate = (l: any) => toWibDateStr(String(l.updated_at || l.created_at));

  const leadsTodayValid = validLeads.filter(
    (l) => getLeadWibDate(l) === todayStr || getLeadUpdatedWibDate(l) === todayStr
  );
  const leadsCreatedTodayValid = validLeads.filter((l) => getLeadWibDate(l) === todayStr);
  const leadsWeekValid = validLeads.filter((l) => getLeadWibDate(l) >= weekStartStr);
  const leadsMonthValid = validLeads.filter((l) => getLeadWibDate(l).startsWith(monthPrefix));

  const qualifiedProspects = validLeads.filter(isSeQualifiedLead);
  const qualifiedToday = leadsTodayValid.filter(isSeQualifiedLead);
  const qualifiedWeek = leadsWeekValid.filter(isSeQualifiedLead);
  const qualifiedMonth = leadsMonthValid.filter(isSeQualifiedLead);

  const appointments = validLeads.filter(
    (l) =>
      Boolean(l.appointment_at) ||
      ['APPOINTMENT', 'VISITED', 'HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(
        String(l.stage)
      )
  );

  const visits = validLeads.filter(isSeVisitLead);

  const writtenOffers = validLeads.filter(
    (l) =>
      Boolean(l.written_offer_sent) ||
      ['HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(String(l.stage))
  );

  const hotProspects = validLeads.filter(
    (l) =>
      String(l.grade) === 'A' ||
      ['HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(String(l.stage))
  );

  const warmProspects = validLeads.filter(
    (l) =>
      !hotProspects.some((h) => h.id === l.id) &&
      (String(l.grade) === 'B' || Number(l.bant_total) >= 7)
  );

  const bookings = validLeads.filter(isSeBookingLead);

  const netSales = validLeads.filter(
    (l) => Boolean(l.dp_or_sp3k_verified) || String(l.stage) === 'PPJB_AKAD'
  );

  const netSalesRevenueIdr = netSales.reduce(
    (sum, l) => sum + Number(l.unit_price_idr || 650000000),
    0
  );

  const activePipelineValueIdr = activeValidLeads.reduce(
    (sum, l) => sum + Number(l.unit_price_idr || 650000000),
    0
  );

  const referrals = validLeads.filter((l) =>
    String(l.source || '').toLowerCase().includes('referral')
  );

  const dayNamesId = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const wibNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const todayDayName = dayNamesId[wibNow.getUTCDay()] || 'Senin';

  const [todayFieldRows, todayRouteRows, todaySlotRows, todayManualRows] = await Promise.all([
    sql`
      SELECT log_type, created_at
      FROM sales_os.se_field_logs
      WHERE tenant_id = ${scopedTenantId}
        AND LOWER(se_email) = LOWER(${seEmail})
        AND (created_at AT TIME ZONE 'Asia/Jakarta')::date = ${todayStr}::date
      ORDER BY created_at DESC
    `.catch(() => [] as any[]),
    sql`
      SELECT waypoints
      FROM sales_os.se_custom_routes
      WHERE LOWER(se_email) = LOWER(${seEmail}) AND day_name = ${todayDayName}
        AND EXISTS (
          SELECT 1 FROM sales_os.app_users u
          WHERE LOWER(u.email) = LOWER(${seEmail}) AND u.tenant_id = ${scopedTenantId}
        )
      LIMIT 1
    `.catch(() => [] as any[]),
    sql`
      SELECT status, day_number, media_status, platform, format
      FROM sales_os.se_content_slots
      WHERE LOWER(se_email) = LOWER(${seEmail})
        AND (report_date = ${todayStr}::date OR day_number = ${getWibClock().dayOfMonth})
        AND EXISTS (
          SELECT 1 FROM sales_os.app_users u
          WHERE LOWER(u.email) = LOWER(${seEmail}) AND u.tenant_id = ${scopedTenantId}
        )
    `.catch(() => [] as any[]),
    sql`
      SELECT category, activity_note
      FROM sales_os.daily_manual_activities
      WHERE tenant_id = ${scopedTenantId}
        AND LOWER(user_email) = LOWER(${seEmail})
        AND activity_date = ${todayStr}::date
    `.catch(() => [] as any[]),
  ]);

  const checkInRow = todayFieldRows.find((r: any) => r.log_type === 'CHECK_IN');
  const checkOutRow = todayFieldRows.find((r: any) => r.log_type === 'CHECK_OUT');
  const routeWps: any[] = Array.isArray(todayRouteRows[0]?.waypoints) ? todayRouteRows[0].waypoints : [];
  const routeVisitedCount = routeWps.filter((w) => Boolean(w?.visited)).length;
  const uploadedSlotRows = todaySlotRows.filter((s: any) => s.status === 'SUDAH_POSTING');
  const slotsUploadedToday = uploadedSlotRows.length;
  const slotsReadyToPostToday = todaySlotRows.filter(
    (s: any) => s.media_status === 'READY' && s.status !== 'SUDAH_POSTING'
  ).length;

  const canvassingPipelineLeads = validLeads.filter((l) =>
    /canvassing|kanvasing|ott/i.test(String(l.source || ''))
  );
  const autoCanvassingContacts =
    routeVisitedCount +
    todayFieldRows.filter((r: any) => /canvass|visit|field/i.test(String(r.log_type || ''))).length +
    todayManualRows.filter((a: any) => /canvass|kanvasing/i.test(String(a.category || ''))).length;
  const autoCanvassingBrochures = todayManualRows.filter((a: any) =>
    /brosur|brochure/i.test(String(a.category || ''))
  ).length;
  const autoCanvassingLeads = canvassingPipelineLeads.length;

  const totalCanvassingContacts = autoCanvassingContacts + Number(daily.canvassing_contacts || 0);
  const totalCanvassingBrochures = autoCanvassingBrochures + Number(daily.canvassing_brochures || 0);
  const totalCanvassingLeads = autoCanvassingLeads + Number(daily.canvassing_leads || 0);

  let autoReels = 0;
  let autoWaStatus = 0;
  let autoStories = 0;
  for (const s of uploadedSlotRows) {
    const pf = `${String(s.platform || '')} ${String(s.format || '')}`.toLowerCase();
    if (/reel|tiktok|youtube|shorts|video/.test(pf)) autoReels += 1;
    else if (/wa|whatsapp|status/.test(pf)) autoWaStatus += 1;
    else autoStories += 1;
  }
  for (const a of todayManualRows) {
    const cat = `${String(a.category || '')} ${String(a.activity_note || '')}`.toLowerCase();
    if (/reel|tiktok|shorts/.test(cat)) autoReels += 1;
    else if (/wa status|whatsapp status/.test(cat)) autoWaStatus += 1;
    else if (/post|konten|story|ig/.test(cat)) autoStories += 1;
  }

  const totalPostedReels = autoReels + Number(daily.posted_reels || 0);
  const totalPostedWaStatus = autoWaStatus + Number(daily.posted_wa_status || 0);
  const totalPostedStories = autoStories + Number(daily.posted_stories || 0);
  const totalPostingToday = totalPostedReels + totalPostedWaStatus + totalPostedStories;

  const pipelineWaOutboundCount = leads.filter(
    (l) => Boolean(l.last_sales_message) || Number(l.interaction_count || 0) > 1
  ).length;
  const pipelineWaInboundCount = leads.filter(
    (l) => String(l.lead_origin) === 'WA_BAILEYS' || Boolean(l.last_customer_message)
  ).length;

  const effectiveWaInbound = Math.max(
    waStatus.metrics.totalInboundMessages,
    pipelineWaInboundCount
  );
  const effectiveWaOutbound = Math.max(
    waStatus.metrics.totalOutboundMessages,
    pipelineWaOutboundCount
  );
  const totalWaChats = Math.max(
    effectiveWaInbound + effectiveWaOutbound,
    validLeads.length
  );

  // Scorecard Bulanan Resmi 7 Komponen (Playbook §6.4 Hal. 17)
  const capPct = (val: number, target: number, maxPct = 150) =>
    target > 0 ? Math.min(maxPct, Math.round((val / target) * 100)) : 0;

  const bookingPct = capPct(bookings.length, 2, 150);
  const bookingPoints = Number(((bookingPct / 100) * 35).toFixed(1));

  const netSalesPct = capPct(netSales.length, 1, 150);
  const netSalesPoints = Number(((netSalesPct / 100) * 20).toFixed(1));

  const visitPct = capPct(visits.length, 15, 150);
  const visitPoints = Number(((visitPct / 100) * 15).toFixed(1));

  const prospectPct = capPct(qualifiedProspects.length, 50, 150);
  const prospectPoints = Number(((prospectPct / 100) * 10).toFixed(1));

  // Kepatuhan aktivitas harian (rata-rata progres 5 aktivitas inti)
  const actCompliancePct = Math.min(
    100,
    Math.round(
      (Math.min(1, validLeads.length / Math.max(1, targetConfig.dailyLeadTarget)) * 25 +
        Math.min(1, totalWaChats / 10) * 25 +
        Math.min(1, Number(daily.dial_count || 0) / 30) * 20 +
        Math.min(1, totalCanvassingContacts / 30) * 15 +
        Math.min(1, totalPostingToday / 9) * 15)
    )
  );
  const actPoints = Number(((actCompliancePct / 100) * 10).toFixed(1));

  const crmQualityPct =
    leads.length > 0
      ? Math.round(
          ((validLeads.length / leads.length) * 0.5 +
            (waStatus.metrics.slaCompliancePercent / 100) * 0.5) *
            100
        )
      : 100;
  const crmPoints = Number(((crmQualityPct / 100) * 5).toFixed(1));

  const referralPct = capPct(referrals.length, 12, 100);
  const referralPoints = Number(((referralPct / 100) * 5).toFixed(1));

  const totalScorecardPoints = Number(
    (
      bookingPoints +
      netSalesPoints +
      visitPoints +
      prospectPoints +
      actPoints +
      crmPoints +
      referralPoints
    ).toFixed(1)
  );

  const scorecardCategory =
    totalScorecardPoints >= 120
      ? 'Bintang (≥ 120 · Bonus Prestasi & Prioritas Lead Premium)'
      : totalScorecardPoints >= 100
      ? 'Tercapai (100–119 · Insentif Penuh)'
      : totalScorecardPoints >= 80
      ? 'Mendekati (80–99 · Coaching Mingguan)'
      : totalScorecardPoints >= 60
      ? 'Di Bawah Target (60–79 · Pendampingan SM)'
      : 'Tahap Awal / Perlu Akselerasi (< 60 Poin)';

  const scorecardRows = [
    {
      komponen: 'Booking (Closing Awal Rp5 Juta)',
      bobot: '35%',
      target: '2 unit',
      capaian: `${bookings.length} unit (${bookingPct}%)`,
      poin: bookingPoints.toFixed(1),
      note: 'Maks. 150% · Sumber: Pipeline tahap Booking',
    },
    {
      komponen: 'Net Sales (DP Lunas / SP3K Akad)',
      bobot: '20%',
      target: '1 unit',
      capaian: `${netSales.length} unit (${netSalesPct}%)`,
      poin: netSalesPoints.toFixed(1),
      note: 'Sumber: Pipeline tahap PPJB/Akad',
    },
    {
      komponen: 'Kunjungan Lokasi / Video-Call Tour',
      bobot: '15%',
      target: '15 kunjungan',
      capaian: `${visits.length} (${visitPct}%)`,
      poin: visitPoints.toFixed(1),
      note: 'Sumber: Pipeline tahap Visited',
    },
    {
      komponen: 'Prospek Terkualifikasi (BANT ≥ 7/12)',
      bobot: '10%',
      target: '50 prospek',
      capaian: `${qualifiedProspects.length} (${prospectPct}%)`,
      poin: prospectPoints.toFixed(1),
      note:
        qualifiedProspects.length > 0
          ? `Tercatat: ${qualifiedProspects.map((q) => `${q.full_name} (BANT ${q.bant_total})`).slice(0, 2).join(', ')}`
          : 'Sumber: Lead Valid dengan BANT ≥ 7',
    },
    {
      komponen: 'Kepatuhan Aktivitas (Call, Chat, Canvassing, Posting)',
      bobot: '10%',
      target: '≥ 90% patuh',
      capaian: `${actCompliancePct}% indeks`,
      poin: actPoints.toFixed(1),
      note: 'Dihitung otomatis dari aktivitas harian SE',
    },
    {
      komponen: 'Kualitas CRM & Waktu Respons WA ≤ 5 Menit',
      bobot: '5%',
      target: '100% & ≤ 5 mnt',
      capaian: `${crmQualityPct}% (SLA ${waStatus.metrics.slaCompliancePercent}%)`,
      poin: crmPoints.toFixed(1),
      note:
        waStatus.metrics.avgResponseSeconds !== null
          ? `Rata-rata balas WA: ${waStatus.metrics.avgResponseSeconds} dtk`
          : `${validLeads.length}/${leads.length || 1} lead lengkap & tervalidasi AI`,
    },
    {
      komponen: 'Referral Diperoleh & Kepuasan Pelanggan',
      bobot: '5%',
      target: '12 nama',
      capaian: `${referrals.length} nama (${referralPct}%)`,
      poin: referralPoints.toFixed(1),
      note: 'Sumber: Lead dengan kanal Referral',
    },
  ];

  const itemNotes = (daily.item_notes || {}) as Record<string, string>;
  const latestValidLeadSummary =
    validLeads.length > 0
      ? validLeads
          .slice(0, 2)
          .map((l) => `${l.full_name} (${l.source}${l.content_code ? ' · ' + l.content_code : ''})`)
          .join(', ')
      : 'Belum ada lead di pipeline';

  // 13 Item Laporan Harian SE Resmi (Playbook §13.1 Hal. 30) - Otomatis Terisi dari Pipeline & Aktivitas
  const dailyReportItems = [
    {
      id: 1,
      cat: 'prospek',
      item: '1. Lead baru valid (sumber + kode konten)',
      target: `${targetConfig.dailyLeadTarget} lead`,
      targetNum: targetConfig.dailyLeadTarget,
      realisasiNum: leadsTodayValid.length,
      realisasi:
        leadsTodayValid.length > 0
          ? `${leadsTodayValid.length} lead`
          : `${validLeads.length} di pipeline (${leadsCreatedTodayValid.length} baru hari ini)`,
      catatan:
        itemNotes['1'] ||
        (needsCompletionLeads.length > 0
          ? `${validLeads.length} valid (${latestValidLeadSummary}), ${needsCompletionLeads.length} perlu dilengkapi`
          : `Tercatat: ${latestValidLeadSummary}`),
    },
    {
      id: 2,
      cat: 'outreach',
      item: '2. Dial / percakapan telepon tersambung',
      target: '30 / 12',
      targetNum: 30,
      realisasiNum: Number(daily.dial_count || 0),
      realisasi: `${Number(daily.dial_count || 0)} / ${Number(daily.connected_call_count || 0)}`,
      catatan: itemNotes['2'] || 'Klik tombol + untuk mencatat panggilan telepon hari ini',
    },
    {
      id: 3,
      cat: 'outreach',
      item: '3. Chat WA personal / follow-up (Baileys)',
      target: '50 / 20',
      targetNum: 50,
      realisasiNum: totalWaChats,
      realisasi: `${totalWaChats} / ${effectiveWaOutbound}`,
      catatan:
        itemNotes['3'] ||
        `Lead aktif: ${validLeads.length} · Masuk: ${effectiveWaInbound} · Follow-Up: ${effectiveWaOutbound} · SLA ≤5m: ${waStatus.metrics.slaCompliancePercent}%`,
    },
    {
      id: 4,
      cat: 'outreach',
      item: '4. Canvassing: kontak / brosur / lead berizin',
      target: '30 / 50 / 5',
      targetNum: 30,
      realisasiNum: totalCanvassingContacts,
      realisasi: `${totalCanvassingContacts} / ${totalCanvassingBrochures} / ${totalCanvassingLeads}`,
      catatan:
        itemNotes['4'] ||
        `Auto DB: ${autoCanvassingContacts} rute/kunjungan, ${autoCanvassingLeads} lead · Manual: ${Number(daily.canvassing_contacts || 0)}/${Number(daily.canvassing_brochures || 0)}/${Number(daily.canvassing_leads || 0)}`,
    },
    {
      id: 5,
      cat: 'outreach',
      item: '5. Posting pribadi: Reel / WA Status / Story',
      target: '1 / 5 / 3',
      targetNum: 9,
      realisasiNum: totalPostingToday,
      realisasi: `${totalPostedReels} / ${totalPostedWaStatus} / ${totalPostedStories}`,
      catatan:
        itemNotes['5'] ||
        `Total ${totalPostingToday}/9 konten · Auto DB: ${autoReels + autoWaStatus + autoStories} · Manual: ${Number(daily.posted_reels || 0) + Number(daily.posted_wa_status || 0) + Number(daily.posted_stories || 0)}`,
    },
    {
      id: 6,
      cat: 'prospek',
      item: '6. Prospek baru terkualifikasi (BANT ≥ 7/12)',
      target: '2 prospek',
      targetNum: 2,
      realisasiNum: qualifiedProspects.length,
      realisasi: String(qualifiedProspects.length),
      catatan:
        itemNotes['6'] ||
        (qualifiedProspects.length > 0
          ? qualifiedProspects
              .slice(0, 2)
              .map((q) => `${q.full_name} (BANT ${q.bant_total}/12 · Grade ${q.grade})`)
              .join(', ')
          : 'Belum ada prospek BANT ≥ 7 di Pipeline'),
    },
    {
      id: 7,
      cat: 'prospek',
      item: '7. Appointment dibuat (janji tanggal & jam pasti)',
      target: '1 janji',
      targetNum: 1,
      realisasiNum: appointments.length,
      realisasi: String(appointments.length),
      catatan:
        itemNotes['7'] ||
        (appointments.length > 0
          ? appointments.map((a) => `${a.full_name} (${a.unit_interest})`).slice(0, 2).join(', ')
          : 'Tercatat otomatis saat tahap lead diubah ke Appointment'),
    },
    {
      id: 8,
      cat: 'prospek',
      item: '8. Kunjungan lokasi / video-call tour hari ini',
      target: '1 kunjungan',
      targetNum: 1,
      realisasiNum: visits.length,
      realisasi: String(visits.length),
      catatan:
        itemNotes['8'] ||
        (visits.length > 0
          ? visits.map((v) => `${v.full_name} (${v.unit_interest})`).slice(0, 2).join(', ')
          : 'Tercatat otomatis saat tahap lead diubah ke Visited'),
    },
    {
      id: 9,
      cat: 'closing',
      item: '9. Penawaran / simulasi tertulis terkirim',
      target: '2 penawaran',
      targetNum: 2,
      realisasiNum: writtenOffers.length,
      realisasi: String(writtenOffers.length),
      catatan:
        itemNotes['9'] ||
        (writtenOffers.length > 0
          ? writtenOffers.map((w) => `${w.full_name} (${w.payment_scheme})`).slice(0, 2).join(', ')
          : 'Tercatat otomatis saat tombol Penawaran Tertulis dicentang di Pipeline'),
    },
    {
      id: 10,
      cat: 'closing',
      item: '10. Hot prospek (BANT ≥ 10/12 · Grade A)',
      target: '2 hot',
      targetNum: 2,
      realisasiNum: hotProspects.length,
      realisasi: String(hotProspects.length),
      catatan:
        itemNotes['10'] ||
        (hotProspects.length > 0
          ? hotProspects.map((h) => `${h.full_name} (${h.unit_interest})`).slice(0, 2).join(', ')
          : warmProspects.length > 0
          ? `${warmProspects.length} Prospek Grade B siap dinaikkan ke Grade A (${warmProspects[0].full_name})`
          : 'Belum ada hot prospek Grade A'),
    },
    {
      id: 11,
      cat: 'closing',
      item: '11. Booking (Rp5 jt) / proses dokumen KPR',
      target: '1 booking',
      targetNum: 1,
      realisasiNum: bookings.length,
      realisasi: String(bookings.length),
      catatan:
        itemNotes['11'] ||
        (bookings.length > 0
          ? `${bookings.length} unit booking (${bookings.map((b) => b.full_name).slice(0, 2).join(', ')}), ${netSales.length} Net Sales`
          : 'Belum ada booking terverifikasi'),
    },
    {
      id: 12,
      cat: 'prospek',
      item: '12. Nama referral diperoleh',
      target: '1 nama',
      targetNum: 1,
      realisasiNum: referrals.length,
      realisasi: String(referrals.length),
      catatan:
        itemNotes['12'] ||
        (referrals.length > 0
          ? referrals.map((r) => r.full_name).slice(0, 3).join(', ')
          : 'Tercatat otomatis untuk lead dengan sumber Referral'),
    },
    {
      id: 13,
      cat: 'closing',
      item: '13. Hambatan & bantuan yang dibutuhkan dari TL/SM',
      target: 'Catatan',
      targetNum: null,
      realisasi: daily.hambatan_bantuan || itemNotes['13'] ? 'Terisi' : '-',
      catatan: daily.hambatan_bantuan || itemNotes['13'] || '',
    },
  ];

  // Hitung Skor KPI Harian & Mingguan secara terpisah agar switch Harian / Minggu / Bulan akurat
  const dailyTrackableItems = dailyReportItems.filter((item) => item.targetNum !== null && item.targetNum > 0);
  const dailyProgressSum = dailyTrackableItems.reduce((sum, item) => {
    const val = Number(item.realisasiNum ?? item.realisasi) || 0;
    const tgt = Number(item.targetNum) || 1;
    return sum + Math.min(1, val / tgt);
  }, 0);
  const dailyKpiScore =
    dailyTrackableItems.length > 0
      ? Number(((dailyProgressSum / dailyTrackableItems.length) * 100).toFixed(1))
      : 0;
  const dailyTier =
    dailyKpiScore >= 85
      ? 'Target Harian Tercapai'
      : dailyKpiScore >= 50
      ? 'Progres Harian Baik'
      : dailyKpiScore > 0
      ? 'Perlu Akselerasi Hari Ini'
      : 'Belum Ada Aktivitas Hari Ini';

  const weeklyLeadRatio = Math.min(1, leadsWeekValid.length / Math.max(1, targetConfig.weeklyLeadTarget));
  const weeklyQualRatio = Math.min(1, qualifiedWeek.length / 12);
  const weeklyVisitRatio = Math.min(1, visits.length / 4);
  const weeklyBookingRatio = Math.min(1, bookings.length / 1);
  const weeklyKpiScore = Number(
    (
      weeklyLeadRatio * 35 +
      weeklyQualRatio * 25 +
      weeklyVisitRatio * 20 +
      weeklyBookingRatio * 20
    ).toFixed(1)
  );
  const weeklyTier =
    weeklyKpiScore >= 85
      ? 'Target Mingguan Tercapai'
      : weeklyKpiScore >= 50
      ? 'Progres Mingguan Baik'
      : weeklyKpiScore > 0
      ? 'Tahap Awal Minggu Ini'
      : 'Belum Ada Aktivitas Minggu Ini';

  const dailyRowWeight = dailyTrackableItems.length > 0 ? 100 / dailyTrackableItems.length : 0;
  const dailyScorecardRows = dailyTrackableItems.map((item) => {
    const val = Number(item.realisasiNum ?? item.realisasi) || 0;
    const tgt = Number(item.targetNum) || 1;
    const ratio = Math.min(1, val / tgt);
    return {
      komponen: item.item.replace(/^\d+\.\s*/, ''),
      bobot: `${dailyRowWeight.toFixed(1)}%`,
      target: item.target,
      capaian: `${item.realisasi} / ${item.target}`,
      poin: (ratio * dailyRowWeight).toFixed(1),
      note: item.catatan || '',
    };
  });

  const weeklyScorecardRows = [
    {
      komponen: `Lead Valid Minggu Ini (${targetConfig.weeklyWorkingDays} Hari Kerja)`,
      bobot: '35%',
      target: `${targetConfig.weeklyLeadTarget} lead`,
      capaian: `${leadsWeekValid.length} lead (${Math.round(weeklyLeadRatio * 100)}%)`,
      poin: (weeklyLeadRatio * 35).toFixed(1),
      note: '7 hari terakhir (WIB)',
    },
    {
      komponen: 'Prospek Terkualifikasi (BANT ≥ 7)',
      bobot: '25%',
      target: '12 prospek',
      capaian: `${qualifiedWeek.length} prospek (${Math.round(weeklyQualRatio * 100)}%)`,
      poin: (weeklyQualRatio * 25).toFixed(1),
      note: 'Sumber: Lead Valid minggu ini dengan BANT ≥ 7',
    },
    {
      komponen: 'Kunjungan Lokasi / Video-Call Tour',
      bobot: '20%',
      target: '4 kunjungan',
      capaian: `${visits.length} kunjungan (${Math.round(weeklyVisitRatio * 100)}%)`,
      poin: (weeklyVisitRatio * 20).toFixed(1),
      note: 'Sumber: Pipeline tahap Visited',
    },
    {
      komponen: 'Booking (Closing Awal Rp5 Juta)',
      bobot: '20%',
      target: '1 unit',
      capaian: `${bookings.length} unit (${Math.round(weeklyBookingRatio * 100)}%)`,
      poin: (weeklyBookingRatio * 20).toFixed(1),
      note: 'Sumber: Pipeline tahap Booking',
    },
  ];

  // Ringkasan per Periode (Harian, Minggu, Bulan) agar tombol switch di Kartu KPI berfungsi real
  const periods = {
    harian: {
      title: 'Skor KPI Harian',
      leadCardTitle: 'Lead Aktif & Baru Hari Ini',
      leadsCount: leadsTodayValid.length,
      leadsTarget: targetConfig.dailyLeadTarget,
      leadsSubtext: `Total Pipeline Aktif: ${validLeads.length} Lead Valid${
        needsCompletionLeads.length > 0 ? ` · ${needsCompletionLeads.length} Perlu Dilengkapi` : ''
      }`,
      qualifiedCount: qualifiedProspects.length,
      hotCount: hotProspects.length,
      warmCount: warmProspects.length,
      bookingsCount: bookings.length,
      score: dailyKpiScore,
      maxScore: 100,
      tier: dailyTier,
      meta: `${leadsTodayValid.length} Baru Hari Ini (${validLeads.length} Aktif) · ${qualifiedProspects.length} Prospek BANT ≥ 7 · ${bookings.length} Booking`,
      rows: dailyScorecardRows,
    },
    minggu: {
      title: 'Skor KPI Mingguan (7 Hari)',
      leadCardTitle: 'Lead Valid Minggu Ini',
      leadsCount: leadsWeekValid.length,
      leadsTarget: targetConfig.weeklyLeadTarget,
      leadsSubtext: `7 Hari Terakhir (WIB) · Total Aktif: ${validLeads.length} Lead Valid`,
      qualifiedCount: qualifiedWeek.length,
      hotCount: hotProspects.length,
      warmCount: warmProspects.length,
      bookingsCount: bookings.length,
      score: weeklyKpiScore,
      maxScore: 100,
      tier: weeklyTier,
      meta: `${leadsWeekValid.length} Lead Minggu Ini · ${qualifiedWeek.length} Prospek BANT ≥ 7 · ${bookings.length} Booking`,
      rows: weeklyScorecardRows,
    },
    bulan: {
      title: 'Skor KPI Bulanan',
      leadCardTitle: 'Lead Valid Bulan Ini',
      leadsCount: leadsMonthValid.length,
      leadsTarget: targetConfig.monthlyLeadTarget,
      leadsSubtext: `Bulan ${monthPrefix} · Total Aktif: ${validLeads.length} Lead Valid`,
      qualifiedCount: qualifiedMonth.length,
      hotCount: hotProspects.length,
      warmCount: warmProspects.length,
      bookingsCount: bookings.length,
      score: totalScorecardPoints,
      maxScore: 100,
      tier: scorecardCategory,
      meta: `${leadsMonthValid.length} Lead Bulan Ini · ${qualifiedMonth.length} Prospek BANT ≥ 7 · ${bookings.length} Booking`,
      rows: scorecardRows,
    },
  };

  // Quick Status Harian SE (menggunakan hasil query DB di atas)

  const urgentLeads = validLeads.filter((l: any) => {
    const isWa =
      l.lead_origin === 'WA_BAILEYS' || /whatsapp inbound|baileys/i.test(String(l.source || ''));
    const noReplyYet = !String(l.last_sales_message || '').trim();
    return (isWa && noReplyYet) || (l.stage === 'NEW' && noReplyYet);
  });

  return {
    seEmail,
    seName,
    todayWib: todayStr,
    targetConfig,
    quickStatus: {
      checkedIn: Boolean(checkInRow),
      checkedOut: Boolean(checkOutRow),
      checkInTime: checkInRow?.created_at || null,
      routeDayName: todayDayName,
      routeVisitedCount,
      routeTotalCount: routeWps.length,
      slotsUploadedToday,
      slotsTotalToday: Math.max(3, todaySlotRows.length > 0 ? Math.min(3, todaySlotRows.length) : 3),
      slotsReadyToPostToday,
      urgentLeadsCount: urgentLeads.length,
      urgentLeadPreviews: urgentLeads.slice(0, 3).map((l: any) => ({
        id: String(l.id),
        fullName: String(l.full_name || 'Prospek'),
        phoneWa: String(l.phone_wa || ''),
        unitInterest: String(l.unit_interest || ''),
      })),
      reportSavedAt: daily.updated_at || null,
    },
    periods,
    metrics: {
      leadsTodayValidCount: leadsTodayValid.length,
      leadsCreatedTodayValidCount: leadsCreatedTodayValid.length,
      leadsWeekValidCount: leadsWeekValid.length,
      leadsMonthValidCount: leadsMonthValid.length,
      totalValidLeadsCount: validLeads.length,
      needsCompletionLeadsCount: needsCompletionLeads.length,
      qualifiedProspectsCount: qualifiedProspects.length,
      warmProspectsCount: warmProspects.length,
      appointmentsCount: appointments.length,
      visitsCount: visits.length,
      writtenOffersCount: writtenOffers.length,
      hotProspectsCount: hotProspects.length,
      bookingsCount: bookings.length,
      netSalesCount: netSales.length,
      netSalesRevenueIdr,
      activePipelineValueIdr,
      monthlyTargetRevenueIdr: 1700000000, // Target 2 unit/SE (~Rp1,7 Miliar)
      referralsCount: referrals.length,
      canvassingLeadsCount: totalCanvassingLeads,
      totalPostingToday,
      targetPostingToday: 9,
      waInboundMessages: effectiveWaInbound,
      waOutboundMessages: effectiveWaOutbound,
      totalWaInteractions: totalWaChats,
      waAvgResponseSeconds: waStatus.metrics.avgResponseSeconds,
      waSlaCompliancePercent: waStatus.metrics.slaCompliancePercent,
      waConnectionStatus: waStatus.status,
      waConnectedPhone: waStatus.phoneNumber,
    },
    scorecard: {
      totalPoints: totalScorecardPoints,
      category: scorecardCategory,
      rows: scorecardRows,
    },
    dailyReportItems,
    dailyActivityCounters: {
      dialCount: Number(daily.dial_count || 0),
      connectedCallCount: Number(daily.connected_call_count || 0),
      canvassingContacts: Number(daily.canvassing_contacts || 0),
      canvassingBrochures: Number(daily.canvassing_brochures || 0),
      canvassingLeads: Number(daily.canvassing_leads || 0),
      postedReels: Number(daily.posted_reels || 0),
      postedWaStatus: Number(daily.posted_wa_status || 0),
      postedStories: Number(daily.posted_stories || 0),
      hambatanBantuan: String(daily.hambatan_bantuan || ''),
    },
  };
}

const SM_KPI_VIEW_ROLES = new Set([
  'SM',
  'SALES_MANAGER',
  'TL',
  'ADMIN',
  'DIREKSI',
  'IT',
  'SUPERADMIN',
  'SUPERADMIN_IT',
]);

export function isSalesManagerRole(role: string): boolean {
  const normalized = String(role || '').toUpperCase();
  return normalized === 'SM' || normalized === 'SALES_MANAGER';
}

export function canViewTenantSeKpis(role: string): boolean {
  return SM_KPI_VIEW_ROLES.has(String(role || '').toUpperCase());
}

export type TenantSeUser = {
  id: string;
  email: string;
  name: string;
  staffCode: string;
};

export async function listTenantActiveSe(tenantId: string): Promise<TenantSeUser[]> {
  const scopedTenantId = String(tenantId || '').trim();
  if (!scopedTenantId) return [];
  const rows = await sql`
    SELECT id, email, name, COALESCE(to_jsonb(app_users)->>'staff_code', '') AS staff_code
    FROM sales_os.app_users
    WHERE tenant_id = ${scopedTenantId}
      AND role = 'SE'
      AND is_active = TRUE
      AND deleted_at IS NULL
    ORDER BY name ASC
  `;
  return rows.map((r: any) => ({
    id: String(r.id),
    email: String(r.email),
    name: String(r.name),
    staffCode: String(r.staff_code || ''),
  }));
}

export async function resolveTenantSe(
  tenantId: string,
  seEmail: string
): Promise<TenantSeUser | null> {
  const scopedTenantId = String(tenantId || '').trim();
  const email = String(seEmail || '').trim().toLowerCase();
  if (!scopedTenantId || !email) return null;
  const rows = await sql`
    SELECT id, email, name, COALESCE(to_jsonb(app_users)->>'staff_code', '') AS staff_code
    FROM sales_os.app_users
    WHERE tenant_id = ${scopedTenantId}
      AND role = 'SE'
      AND is_active = TRUE
      AND deleted_at IS NULL
      AND LOWER(email) = ${email}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    staffCode: String(row.staff_code || ''),
  };
}

function toSmKpiSnapshot(se: TenantSeUser, data: Awaited<ReturnType<typeof buildRealSeDashboardData>>) {
  return {
    seId: se.id,
    seEmail: se.email,
    seName: se.name,
    staffCode: se.staffCode,
    scorecardPoin: data.scorecard.totalPoints,
    scorecardKategori: data.scorecard.category,
    scorecardRows: data.scorecard.rows,
    metrics: data.metrics,
    periods: data.periods,
    quickStatus: data.quickStatus,
    dailyActivityCounters: data.dailyActivityCounters,
    laporanHariIni: data.quickStatus.reportSavedAt ? 'tepat_waktu' : 'belum_kirim',
  };
}

export async function buildSmSeKpiBoard(tenantId: string) {
  const scopedTenantId = String(tenantId || '').trim();
  const seUsers = await listTenantActiveSe(scopedTenantId);
  const items = await Promise.all(
    seUsers.map(async (se) => {
      const data = await buildRealSeDashboardData(se.email, se.name, scopedTenantId);
      return toSmKpiSnapshot(se, data);
    })
  );
  return {
    tenantId: scopedTenantId,
    totalSe: items.length,
    items,
  };
}

export async function buildSmSeKpiDetail(tenantId: string, seEmail: string) {
  const se = await resolveTenantSe(tenantId, seEmail);
  if (!se) return null;
  const data = await buildRealSeDashboardData(se.email, se.name, tenantId);
  return {
    se,
    data,
  };
}
