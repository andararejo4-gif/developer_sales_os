import { describe, expect, test } from 'bun:test';
import {
  buildOfficialMoneySet,
  detectProjectForInboundMessage,
  formatDynamicPricelist,
  invalidateProjectAiContextCache,
  isTheParkProject,
  resolveProjectAiContext,
  type ProjectAiContext,
  type ProjectUnitItem,
} from '../server/project-knowledge-resolver';
import { recommendUnits, recommendationFallback } from '../server/unit-recommender';
import { checkDraft, objectionFallback, type TurnContext } from '../server/wa-turn-engine';
import { buildContextualFallbackFollowup, buildFollowupContextGuidance } from '../server/ai-engine';
import { sql } from '../server/db';

const GRAND_BOYOLALI_UNITS: ProjectUnitItem[] = [
  {
    code: 'M.01',
    label: 'Merapi M.01 (Tipe 45)',
    cluster: 'Merapi',
    unitType: 'Tipe 45/72',
    lt: 72,
    lb: 45,
    priceCashIdr: 350_000_000,
    priceCt12Idr: 370_000_000,
    priceCt24Idr: 390_000_000,
    priceKprIdr: 365_000_000,
    status: 'available',
  },
  {
    code: 'B.02',
    label: 'Merbabu B.02 (Tipe 65)',
    cluster: 'Merbabu',
    unitType: 'Tipe 65/96',
    lt: 96,
    lb: 65,
    priceCashIdr: 520_000_000,
    priceCt12Idr: 545_000_000,
    priceCt24Idr: 570_000_000,
    priceKprIdr: 540_000_000,
    status: 'available',
  },
];

function makeGrandBoyolaliContext(): ProjectAiContext {
  const knowledgeMarkdown = [
    '# Grand Boyolali Residence',
    'Lokasi: Mojosongo, Boyolali, Jawa Tengah',
    'Fasilitas: Masjid kawasan, taman bermain anak, keamanan 24 jam',
    'Booking Fee Rp2 juta ke rekening Bank Mandiri 1380099887766 a.n PT Boyolali Sejahtera.',
    formatDynamicPricelist(GRAND_BOYOLALI_UNITS, 'Grand Boyolali Residence'),
  ].join('\n');

  return {
    tenantId: 'tenant_boyolali',
    tenantName: 'PT Boyolali Sejahtera',
    projectId: 'grand-boyolali',
    projectName: 'Grand Boyolali Residence',
    projectLocation: 'Mojosongo, Boyolali, Jawa Tengah',
    city: 'Boyolali',
    province: 'Jawa Tengah',
    segment: 'Menengah',
    facilities: 'Masjid kawasan, taman bermain anak, keamanan 24 jam',
    isDefaultThePark: false,
    units: GRAND_BOYOLALI_UNITS,
    allUnitsCount: 2,
    availableUnitsCount: 2,
    knowledgeMarkdown,
    pricelistText: formatDynamicPricelist(GRAND_BOYOLALI_UNITS, 'Grand Boyolali Residence'),
    pricelistFilePath: null,
    pricelistFileName: null,
    officialMoneyMillions: buildOfficialMoneySet(GRAND_BOYOLALI_UNITS, knowledgeMarkdown),
    verifiedBanks: [
      {
        bankName: 'Mandiri',
        accountNumber: '1380099887766',
        accountHolder: 'PT Boyolali Sejahtera',
      },
    ],
    sourceSummary: ['projects_registry', 'project_units', 'company_bank_accounts'],
  };
}

const LEAK_REGEX = /\b(the park|nagoya|osaka|tokyo|sukoharjo|duabelasan|bendosari|jombor|0158829100)\b/i;

describe('Pipeline Per-Project Knowledge Isolation', () => {
  test('isTheParkProject strictly gates legacy The Park default knowledge', () => {
    expect(isTheParkProject('andara_rejo_makmur', 'the-park-sukoharjo')).toBe(true);
    expect(isTheParkProject('andara_rejo_makmur', 'proj-the-park-01')).toBe(true);
    expect(isTheParkProject('andara_rejo_makmur', 'grand-boyolali')).toBe(false);
    expect(isTheParkProject('tenant_boyolali', 'the-park-sukoharjo')).toBe(false);
  });

  test('recommendUnits isolates custom project units with zero The Park bleed', () => {
    const rec = recommendUnits({
      budgetIdr: 400_000_000,
      scheme: 'CASH',
      units: GRAND_BOYOLALI_UNITS,
      projectName: 'Grand Boyolali Residence',
      isDefaultThePark: false,
    });

    expect(rec.primary.cluster).toBe('Merapi');
    expect(rec.primary.code).toBe('M.01');
    expect(rec.primary.price).toBe(350_000_000);
    const joinedReasons = rec.primary.reasons.join(' | ');
    expect(joinedReasons).not.toMatch(LEAK_REGEX);
    expect(joinedReasons).not.toMatch(/sudirman|clubhouse/i);

    const text = recommendationFallback(rec, 400_000_000);
    expect(text).toContain('Merapi');
    expect(text).not.toMatch(LEAK_REGEX);
  });

  test('recommendUnits handles empty non-The Park catalog without falling back to The Park', () => {
    const rec = recommendUnits({
      budgetIdr: 500_000_000,
      scheme: 'CASH',
      units: [],
      projectName: 'Grand Boyolali Residence',
      isDefaultThePark: false,
    });

    expect(rec.primary.label).toBe('Grand Boyolali Residence');
    expect(rec.primary.price).toBe(0);
    expect(rec.primary.reasons.join(' ')).not.toMatch(LEAK_REGEX);
  });

  test('checkDraft accepts active project prices & rejects The Park cross-project leaks', () => {
    const ctxObj = makeGrandBoyolaliContext();
    const turnCtx: TurnContext = {
      turns: [{ from: 'customer', text: 'Harga tipe 45 berapa mas?', at: new Date().toISOString() }],
      salutation: 'Pak Budi',
      seName: 'Raka',
      stage: 'NEW',
      persona: 'P1',
      projectId: ctxObj.projectId,
      projectName: ctxObj.projectName,
      projectLocation: ctxObj.projectLocation,
      projectContext: ctxObj,
    };

    const validDraft =
      'Untuk Grand Boyolali Residence di Mojosongo, tipe Merapi M.01 harga cash Rp350 juta dan KPR Rp365 juta. Mau saya kirimkan simulasinya?';
    expect(checkDraft(validDraft, 'JAWAB', 'TANYA_HARGA', turnCtx)).toEqual([]);

    const leakedClusterDraft =
      'Untuk pilihan di Cluster Nagoya The Park, harga mulai Rp350 juta. Mau lihat lokasinya?';
    expect(checkDraft(leakedClusterDraft, 'JAWAB', 'TANYA_HARGA', turnCtx).join(' | ')).toContain(
      'proyek lain'
    );

    const leakedPriceDraft =
      'Untuk Grand Boyolali Residence, harga mulai Rp698 juta. Mau lihat lokasinya?';
    expect(checkDraft(leakedPriceDraft, 'JAWAB', 'TANYA_HARGA', turnCtx).join(' | ')).toContain(
      'angka tidak resmi'
    );
  });

  test('objectionFallback & buildContextualFallbackFollowup have zero The Park leakage on non-The Park project', () => {
    const ctxObj = makeGrandBoyolaliContext();
    const turnCtx: TurnContext = {
      turns: [{ from: 'customer', text: 'Harganya kemahalan mas', at: new Date().toISOString() }],
      salutation: 'Ibu Sari',
      seName: 'Raka',
      stage: 'NEW',
      persona: 'P1',
      projectId: ctxObj.projectId,
      projectName: ctxObj.projectName,
      projectLocation: ctxObj.projectLocation,
      projectContext: ctxObj,
    };

    const objReply = objectionFallback(turnCtx);
    expect(objReply).toContain('Grand Boyolali Residence');
    expect(objReply).not.toMatch(LEAK_REGEX);

    const waFirstFallback = buildContextualFallbackFollowup({
      fullName: 'Pak Budi Santoso',
      phoneWa: '6281234567890',
      domicile: 'Boyolali',
      source: 'WhatsApp Inbound (Baileys)',
      stage: 'NEW',
      personaCode: 'P1',
      unitInterest: 'Merapi M.01 (Tipe 45)',
      paymentScheme: 'KPR',
      bantB: 2,
      bantA: 2,
      bantN: 2,
      bantT: 2,
      salesNotes: 'Cari rumah 2 kamar di Mojosongo',
      leadOrigin: 'WA_BAILEYS',
      lastCustomerMessage: 'Halo mas, info harga rumah di Grand Boyolali dong',
      interactionCount: 1,
      seName: 'Raka',
      tenantId: ctxObj.tenantId,
      tenantName: ctxObj.tenantName,
      projectId: ctxObj.projectId,
      projectName: ctxObj.projectName,
      projectLocation: ctxObj.projectLocation,
      projectContext: ctxObj,
    });
    expect(waFirstFallback).toContain('Grand Boyolali Residence');
    expect(waFirstFallback).not.toMatch(LEAK_REGEX);

    const manualFallback = buildContextualFallbackFollowup({
      fullName: 'Pak Budi Santoso',
      phoneWa: '6281234567890',
      domicile: 'Boyolali',
      source: 'Walk-in Marketing Gallery',
      stage: 'HOT_NEGOTIATION',
      personaCode: 'P1',
      unitInterest: 'Merapi M.01 (Tipe 45)',
      paymentScheme: 'CASH_KERAS',
      bantB: 3,
      bantA: 2,
      bantN: 3,
      bantT: 2,
      salesNotes: 'Sudah lihat lokasi dan cocok tipe 45',
      leadOrigin: 'MANUAL',
      seName: 'Raka',
      tenantId: ctxObj.tenantId,
      tenantName: ctxObj.tenantName,
      projectId: ctxObj.projectId,
      projectName: ctxObj.projectName,
      projectLocation: ctxObj.projectLocation,
      projectContext: ctxObj,
    });
    expect(manualFallback).toContain('Grand Boyolali Residence');
    expect(manualFallback).toContain('Rp350 juta');
    expect(manualFallback).not.toMatch(LEAK_REGEX);

    const guidance = buildFollowupContextGuidance({
      fullName: 'Pak Budi Santoso',
      phoneWa: '6281234567890',
      domicile: 'Boyolali',
      source: 'OTT Pameran',
      stage: 'APPOINTMENT',
      personaCode: 'P1',
      unitInterest: 'Merapi M.01 (Tipe 45)',
      paymentScheme: 'KPR',
      bantB: 2,
      bantA: 2,
      bantN: 2,
      bantT: 2,
      salesNotes: 'Mau survei Sabtu',
      leadOrigin: 'MANUAL',
      seName: 'Raka',
      tenantId: ctxObj.tenantId,
      tenantName: ctxObj.tenantName,
      projectId: ctxObj.projectId,
      projectName: ctxObj.projectName,
      projectLocation: ctxObj.projectLocation,
      projectContext: ctxObj,
    });
    expect(guidance.guidanceText).toContain('Grand Boyolali Residence');
    expect(guidance.guidanceText).not.toMatch(LEAK_REGEX);
  });

  test('DB integration: resolveProjectAiContext & detectProjectForInboundMessage isolate 2 projects in same tenant', async () => {
    const ts = Date.now();
    const tenantId = `test_iso_kb_${ts}`;
    const projA = `proj-alpha-${ts}`;
    const projB = `proj-beta-${ts}`;

    try {
      await sql`
        INSERT INTO sales_os.tenants (tenant_id, company_name, plan_code, status, owner_email)
        VALUES (${tenantId}, 'PT Uji Isolasi Properti', 'platinum', 'ACTIVE', ${`owner_${ts}@test.local`})
      `;
      await sql`
        INSERT INTO sales_os.projects_registry (
          project_id, tenant_id, slug, project_name, developer_name, city, province, location_label, facilities
        ) VALUES
          (${projA}, ${tenantId}, ${`slug-a-${ts}`}, 'Griya Merapi Asri', 'PT Uji Isolasi Properti', 'Boyolali', 'Jawa Tengah', 'Mojosongo, Boyolali', 'Masjid & Taman'),
          (${projB}, ${tenantId}, ${`slug-b-${ts}`}, 'Klaster Cendana Hills', 'PT Uji Isolasi Properti', 'Semarang', 'Jawa Tengah', 'Tembalang, Semarang', 'Jogging Track & Kolam Koi')
      `;
      await sql`
        INSERT INTO sales_os.project_units (
          tenant_id, project_id, unit_code, cluster, unit_type, lt_sqm, lb_sqm,
          price_cash, price_kpr, status
        ) VALUES
          (${tenantId}, ${projA}, 'A.01', 'Merapi', 'Tipe 45', 72, 45, 350000000, 365000000, 'available'),
          (${tenantId}, ${projB}, 'C.09', 'Cendana', 'Tipe 90', 120, 90, 980000000, 1010000000, 'available')
      `;

      invalidateProjectAiContextCache(tenantId);
      const [ctxA, ctxB] = await Promise.all([
        resolveProjectAiContext(tenantId, projA),
        resolveProjectAiContext(tenantId, projB),
      ]);

      expect(ctxA.isDefaultThePark).toBe(false);
      expect(ctxB.isDefaultThePark).toBe(false);
      expect(ctxA.projectName).toBe('Griya Merapi Asri');
      expect(ctxB.projectName).toBe('Klaster Cendana Hills');

      expect(ctxA.units.length).toBe(1);
      expect(ctxA.units[0].code).toBe('A.01');
      expect(ctxA.units[0].priceCashIdr).toBe(350_000_000);
      expect(ctxA.knowledgeMarkdown).toContain('Griya Merapi Asri');
      expect(ctxA.knowledgeMarkdown).not.toContain('Klaster Cendana Hills');
      expect(ctxA.knowledgeMarkdown).not.toMatch(LEAK_REGEX);

      expect(ctxB.units.length).toBe(1);
      expect(ctxB.units[0].code).toBe('C.09');
      expect(ctxB.units[0].priceCashIdr).toBe(980_000_000);
      expect(ctxB.knowledgeMarkdown).toContain('Klaster Cendana Hills');
      expect(ctxB.knowledgeMarkdown).not.toContain('Griya Merapi Asri');
      expect(ctxB.knowledgeMarkdown).not.toMatch(LEAK_REGEX);

      const detectedB = await detectProjectForInboundMessage({
        tenantId,
        messageText: 'Halo mas, mau tanya pricelist Klaster Cendana Hills Semarang',
      });
      expect(detectedB.projectId).toBe(projB);
      expect(detectedB.ambiguous).toBe(false);

      const detectedAmbiguous = await detectProjectForInboundMessage({
        tenantId,
        messageText: 'Halo mas, mau tanya harga rumah yang ready dong',
      });
      expect(detectedAmbiguous.ambiguous).toBe(true);
      expect(detectedAmbiguous.candidateProjects.length).toBe(2);
    } finally {
      invalidateProjectAiContextCache(tenantId);
      await sql`DELETE FROM sales_os.project_units WHERE tenant_id = ${tenantId}`.catch(() => {});
      await sql`DELETE FROM sales_os.projects_registry WHERE tenant_id = ${tenantId}`.catch(() => {});
      await sql`DELETE FROM sales_os.tenants WHERE tenant_id = ${tenantId}`.catch(() => {});
    }
  });
});
