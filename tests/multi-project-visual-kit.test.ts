import { describe, expect, test } from 'bun:test';
import {
  buildDynamicCampaignBundlesForProject,
  COHERENT_CAMPAIGN_BUNDLES,
} from '../server/verified-campaign-facts';
import {
  normalizeProjectId,
  visualDnaToPromptFragment,
  DEFAULT_PROJECT_ID,
  type ProjectVisualContext,
} from '../server/project-visual-kit';
import { buildSpecialCampaignPosterPrompt } from '../server/special-poster-engine';
import { buildArchetypeNanoBananaPrompts } from '../server/poster-archetype-ai';
import { POVS } from '../server/pov-library';
import type { LoveLetterPointRef } from '../server/content-calendar-v2';

const GRANA_POINTS: LoveLetterPointRef[] = [
  { id: 1, category: 'Lokasi', title: 'Dekat Stasiun KRL', copy: 'Akses 7 menit ke stasiun KRL.' },
  { id: 2, category: 'Fasilitas', title: 'Kolam Renang & Gym', copy: 'Fasilitas lengkap dalam cluster.' },
  { id: 3, category: 'Legalitas', title: 'SHM Pecah per Unit', copy: 'Sertifikat sudah dipecah resmi.' },
  { id: 4, category: 'Keamanan', title: 'One Gate 24 Jam', copy: 'Penjagaan 24 jam dan CCTV.' },
];

const GRANA_DNA = JSON.stringify({
  floors: '2 floors',
  roofForm: 'flat roof with wide overhang',
  roofMaterialColor: 'dark grey concrete',
  wallColorMaterial: 'warm beige stucco',
  accentMaterials: 'teak slats',
  windowStyle: 'wide horizontal windows',
  carport: 'covered double carport',
  landscape: 'minimal tropical garden',
  signatureElements: 'cantilevered balcony',
  cameraAngle: 'three-quarter street view',
});

function makeGranaContext(): ProjectVisualContext {
  const brandKit = {
    projectId: 'grana-harmoni',
    brandName: 'Grana Harmoni',
    tagline: 'Hunian Hangat Keluarga',
    logoUrl: '/api/projects/grana-harmoni/brand-kit/logo',
    logoFilePath: 'public/brand/project-logos/proj_grana_harmoni_logo.png',
    primaryHex: '#123456',
    accentHex: '#EEDD88',
    whatsappNumber: '0812-1111-2222',
    whatsappName: 'Sari',
    instagramHandle: '@granaharmoni',
    galleryAddress: 'Jl. Mawar No. 10, Bandung',
    priceSegment: 'PREMIUM' as const,
  };
  const asset = {
    id: 'asset-1',
    projectId: 'grana-harmoni',
    sceneZone: 'FASAD_UTAMA' as const,
    fileName: 'proj_grana_harmoni_fasad_utama_1.jpg',
    filePath: 'public/brand/project-refs/proj_grana_harmoni_fasad_utama_1.jpg',
    publicUrl: '/api/projects/grana-harmoni/reference-assets/file/proj_grana_harmoni_fasad_utama_1.jpg',
    extractedVisualDna: GRANA_DNA,
    orientation: 'portrait' as const,
  };
  return {
    projectId: 'grana-harmoni',
    isDefaultThePark: false,
    brandKit,
    assetsByZone: { FASAD_UTAMA: [asset] },
    availableZones: ['FASAD_UTAMA'],
    dynamicBundles: buildDynamicCampaignBundlesForProject({
      projectId: 'grana-harmoni',
      brandName: brandKit.brandName,
      tagline: brandKit.tagline,
      priceSegment: 'PREMIUM',
      loveLetterPoints: GRANA_POINTS,
      minPriceIdr: 850_000_000,
      unitTypeSummary: 'Tipe 60 / 72',
      availableUnits: 12,
    }),
    loveLetterPoints: GRANA_POINTS,
  };
}

describe('Multi-project visual kit', () => {
  test('normalizeProjectId memetakan alias The Park & membersihkan input', () => {
    expect(normalizeProjectId('proj-the-park-01')).toBe(DEFAULT_PROJECT_ID);
    expect(normalizeProjectId('The Park')).toBe(DEFAULT_PROJECT_ID);
    expect(normalizeProjectId('')).toBe(DEFAULT_PROJECT_ID);
    expect(normalizeProjectId('  Grana Harmoni!! ')).toBe('granaharmoni');
    expect(normalizeProjectId('../../etc/passwd')).toBe('etcpasswd');
  });

  test('buildDynamicCampaignBundlesForProject default The Park tidak berubah', () => {
    const bundles = buildDynamicCampaignBundlesForProject({
      projectId: 'the-park-sukoharjo',
      brandName: 'The Park Townhouse',
    });
    expect(bundles).toBe(COHERENT_CAMPAIGN_BUNDLES);
  });

  test('buildDynamicCampaignBundlesForProject proyek lain memakai data riil proyek', () => {
    const bundles = buildDynamicCampaignBundlesForProject({
      projectId: 'grana-harmoni',
      brandName: 'Grana Harmoni',
      loveLetterPoints: GRANA_POINTS,
      minPriceIdr: 850_000_000,
      unitTypeSummary: 'Tipe 60 / 72',
      availableUnits: 12,
    });
    expect(bundles.length).toBeGreaterThan(0);
    const text = JSON.stringify(bundles);
    expect(text).toContain('850');
    expect(text).toContain('12');
    expect(text).not.toContain('The Park');
    expect(text).not.toContain('0882-0073-92379');
  });

  test('visualDnaToPromptFragment mengubah DNA JSON terstruktur & teks bebas', () => {
    const frag = visualDnaToPromptFragment(GRANA_DNA);
    expect(frag).toContain('roof form: flat roof with wide overhang');
    expect(frag).toContain('wall color/material: warm beige stucco');
    expect(frag).toContain('signature elements: cantilevered balcony');
    expect(visualDnaToPromptFragment('fasad putih atap miring')).toBe('fasad putih atap miring');
    expect(visualDnaToPromptFragment('')).toBe('');
  });

  test('engine special poster non-Park memakai brand kit, DNA foto, & tanpa nomor The Park', () => {
    const ctx = makeGranaContext();
    const sp = buildSpecialCampaignPosterPrompt({
      slot: {
        slotId: 'grana-single-1',
        archetype: 'BOFU_OFFER_CLOSING',
        mediaFormat: 'SINGLE_POSTER',
        totalSlides: 1,
        sourceLoveLetterPoints: GRANA_POINTS,
      } as any,
      styleId: 'CAMPAIGN_3D_METRIC_COUPLE',
      projectName: 'Grana Harmoni',
      city: 'Jl. Mawar No. 10, Bandung',
      headline: 'Hunian Hangat Keluarga',
      subheadline: '',
      ctaText: '',
      pov: POVS.FRONTAL_2UNIT_HERO,
      archRef: 'proj_grana_harmoni_fasad_utama_1.jpg',
      visualContext: ctx,
      sanitizer: (t) => t,
    });
    expect(sp.archRef).toBe('proj_grana_harmoni_fasad_utama_1.jpg');
    expect(sp.prompt).toContain('0812-1111-2222');
    expect(sp.prompt).toContain('Grana Harmoni');
    expect(sp.prompt).toContain('flat roof with wide overhang');
    expect(sp.prompt).not.toContain('0882-0073-92379');
    expect(sp.prompt).not.toContain('rv2-');
  });

  test('engine special poster default The Park tetap kompatibel penuh', () => {
    const sp = buildSpecialCampaignPosterPrompt({
      slot: {
        slotId: 'park-single-1',
        archetype: 'BOFU_OFFER_CLOSING',
        mediaFormat: 'SINGLE_POSTER',
        totalSlides: 1,
        sourceLoveLetterPoints: GRANA_POINTS,
      } as any,
      styleId: 'CAMPAIGN_3D_METRIC_COUPLE',
      projectName: 'The Park Townhouse',
      city: 'Solo Baru, Sukoharjo',
      headline: 'Hunian Hangat Keluarga',
      subheadline: '',
      ctaText: '',
      pov: POVS.FRONTAL_2UNIT_HERO,
      archRef: 'rv2-N10.jpg',
      forceSceneZone: 'EXTERIOR_FACADE',
      sanitizer: (t) => t,
    });
    expect(sp.archRef).toMatch(/^rv2-N\d+\.jpg$/);
    expect(sp.prompt).toContain('0882-0073-92379');
  });

  test('archetype prompt non-Park memakai reference proyek, logo proyek, & DNA', () => {
    const ctx = makeGranaContext();
    const script = {
      caption: 'Caption Grana Harmoni',
      hashtags: ['#GranaHarmoni'],
      slides: [
        {
          slideNumber: 1,
          role: 'COVER_HOOK',
          hookTop: 'Hunian Hangat Keluarga',
          hookHighlight: 'Nyaman & Tenang',
          bodyCopy: 'Rumah nyaman di Grana Harmoni.',
          ctaBadge: 'Survei Grana Harmoni',
          sceneAction: 'Family walking in a warm residential street',
          cameraPov: 'wide eye-level',
          showsArchitecture: true,
        },
      ],
    };
    const imgs = buildArchetypeNanoBananaPrompts({
      slot: {
        slotId: 'grana-single-1',
        archetype: 'BOFU_OFFER_CLOSING',
        mediaFormat: 'SINGLE_POSTER',
        totalSlides: 1,
        sourceLoveLetterPoints: GRANA_POINTS,
      } as any,
      script: script as any,
      projectName: 'Grana Harmoni',
      city: 'Jl. Mawar No. 10, Bandung',
      visualContext: ctx,
    });
    expect(imgs.length).toBe(1);
    expect(imgs[0].meta.reference).toBe('proj_grana_harmoni_fasad_utama_1.jpg');
    expect(imgs[0].prompt).toContain('0812-1111-2222');
    expect(imgs[0].prompt).toContain('flat roof with wide overhang');
    expect(imgs[0].prompt).not.toContain('0882-0073-92379');
    expect(imgs[0].prompt).not.toContain('rv2-');
  });
});
