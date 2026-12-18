// ============================================================================
// SPECIAL SINGLE-POSTER CAMPAIGN ENGINE v6 (MULTI-POV AUTHENTIC ARCHITECTURE)
// 100% pure digambar oleh Nano Banana 3 (TANPA teks buatan sistem).
// Sistem hanya menempel PNG logo resmi di zona aman (poster-composer.py).
//
// Prinsip Utama v6:
// - Multi-POV 100% Arsitektur Asli The Park (65 render rv2-*.jpg):
//     40% Eksterior (Fasad & Jalan Cluster)
//     35% Interior & Taman Dalam (Ruang Tamu Double-Height, Dapur/Makan, Kamar Tidur, Courtyard)
//     25% Fasilitas Resort & Keamanan (Kolam Renang & Gerbang One-Gate)
// - Adaptive Fidelity Prompt per Zona: setiap zona mengunci geometri render rv2
//   yang dilampirkan (interior tidak pernah bentrok dengan deskripsi atap luar).
// - Bold Hook tanpa subheadline kecil + Grand Split Curved Luxury Footer dengan
//   WA resmi 0882-0073-92379 (Mr. Andara • @theparktownhouse).
// - 4 Sumbu Rotasi Anti-Generik: 8 Zona POV × 5 Persona × 3 Sub-Mood Cahaya × 6 Bundle Fakta.
// ============================================================================

import type { LogoPosition, LogoStyle } from './card-library';
import type { CalendarSlotV2 } from './content-calendar-v2';
import type { PovDef } from './pov-library';
import {
  OFFICIAL_CONTACT,
  selectCoherentCampaignBundle,
  type CampaignFact,
  type CoherentCampaignBundle,
} from './verified-campaign-facts';
import {
  pickTypographyPreset,
  type TypographyPresetId,
} from './typography-director';
import { buildLearnedTypographyDirective } from './typography-learning';
import {
  normalizeProjectId,
  visualDnaToPromptFragment,
  type ProjectBrandKit,
  type ProjectSceneZone,
  type ProjectVisualContext,
} from './project-visual-kit';

export type SpecialCampaignStyleId =
  | 'CAMPAIGN_3D_METRIC_COUPLE'
  | 'CAMPAIGN_NEWSPAPER_EDITORIAL'
  | 'CAMPAIGN_DYNAMIC_INVITE_FLOAT'
  | 'CAMPAIGN_LUXURY_SPEC_PHONE';

export const ALL_SPECIAL_CAMPAIGN_STYLES: SpecialCampaignStyleId[] = [
  'CAMPAIGN_3D_METRIC_COUPLE',
  'CAMPAIGN_NEWSPAPER_EDITORIAL',
  'CAMPAIGN_DYNAMIC_INVITE_FLOAT',
  'CAMPAIGN_LUXURY_SPEC_PHONE',
];

export type SpecialSceneZone =
  | 'EXTERIOR_FACADE'
  | 'EXTERIOR_STREET'
  | 'INTERIOR_LIVING'
  | 'INTERIOR_KITCHEN'
  | 'INTERIOR_BEDROOM'
  | 'INNER_COURTYARD'
  | 'POOL_RESORT'
  | 'ONE_GATE_BOULEVARD';

export const ALL_SPECIAL_SCENE_ZONES: SpecialSceneZone[] = [
  'EXTERIOR_FACADE',
  'EXTERIOR_STREET',
  'INTERIOR_LIVING',
  'INTERIOR_KITCHEN',
  'INTERIOR_BEDROOM',
  'INNER_COURTYARD',
  'POOL_RESORT',
  'ONE_GATE_BOULEVARD',
];

interface SceneZoneSpec {
  zone: SpecialSceneZone;
  label: string;
  /** File rv2-*.jpg asli terverifikasi di hades (prioritas portrait untuk 3:4). */
  refs: string[];
  fidelity: (projectName: string, archRef: string) => string;
  composition: string;
  subjectPlacement: string;
  newspaperPhotoContext: string;
}

export const SCENE_ZONE_CATALOG: Record<SpecialSceneZone, SceneZoneSpec> = {
  EXTERIOR_FACADE: {
    zone: 'EXTERIOR_FACADE',
    label: 'Fasad Hero & Garasi Dalam',
    refs: ['rv2-N10.jpg', 'rv2-N09.jpg', 'rv2-N11.jpg', 'rv2-N12.jpg', 'rv2-N05.jpg', 'rv2-N22.jpg'],
    fidelity: (projectName, archRef) =>
      `REFERENCE-GUIDED ARCHITECTURE (${archRef}): MANDATORY preserve the exact authentic ${projectName} exterior from the attached photo (2-story modern tropical townhouse, crisp white upper walls, dark charcoal ground level, asymmetric single-slope roof with warm teak soffit, trapezoid & tall vertical windows, pink tabebuia trees), blended smoothly with natural lighting.`,
    composition:
      'Smooth diagonal architectural showcase of the real townhouse on the right-background with lush tropical greenery and warm light, seamlessly blended into a deep-emerald atmospheric wash on the upper third and left side (zero harsh edges, zero stray pedestrians).',
    subjectPlacement: 'positioned naturally in the right foreground with warm golden rim light and realistic courtyard paving depth',
    newspaperPhotoContext: 'in front of the real townhouse facades under bright morning sky',
  },
  EXTERIOR_STREET: {
    zone: 'EXTERIOR_STREET',
    label: 'Jalan Cluster & Deretan Townhouse',
    refs: ['rv2-N01.jpg', 'rv2-N03.jpg', 'rv2-N08.jpg', 'rv2-OT05.jpg', 'rv2-OT06.jpg'],
    fidelity: (projectName, archRef) =>
      `REFERENCE-GUIDED ARCHITECTURE (${archRef}): MANDATORY preserve the exact ${projectName} continuous townhouse row and paving-block cluster lane with blooming pink tabebuia trees from the attached photo (zero bare empty fields), blended smoothly with natural depth.`,
    composition:
      'Inviting eye-level cluster street perspective of the real townhouse row receding gracefully on the right-background, smoothly transitioning into a rich deep-emerald atmospheric wash across the upper third and left side for crisp typography.',
    subjectPlacement: 'strolling warmly in the right foreground along the neat paving-block cluster lane with golden rim light',
    newspaperPhotoContext: 'along the lush paving-block cluster lane lined with real townhouses',
  },
  INTERIOR_LIVING: {
    zone: 'INTERIOR_LIVING',
    label: 'Interior Ruang Tamu Double-Height',
    refs: ['rv2-I09.jpg', 'rv2-I03.jpg'],
    fidelity: (projectName, archRef) =>
      `REFERENCE-GUIDED ARCHITECTURE (${archRef}): MANDATORY preserve the exact authentic ${projectName} double-height living room interior from the attached photo (tall slanted high ceiling, black pendant lamps, warm teak staircase, beige linen sofas, round teak coffee tables, sunlit interior windows) with Architectural Digest realism.`,
    composition:
      'Warm Architectural Digest interior showcase of the real double-height living room filling the right-and-lower background, smoothly shaded with a translucent deep-emerald luxury wash on the upper-left for effortless white and 3D gold legibility.',
    subjectPlacement: 'relaxed and smiling warmly in the right foreground inside the sunlit double-height living room with soft natural daylight',
    newspaperPhotoContext: 'relaxing joyfully inside the bright double-height living room with teak staircase',
  },
  INTERIOR_KITCHEN: {
    zone: 'INTERIOR_KITCHEN',
    label: 'Interior Dapur Jati & Ruang Makan',
    refs: ['rv2-I06.jpg', 'rv2-I16.jpg', 'rv2-I12.jpg', 'rv2-I07.jpg'],
    fidelity: (projectName, archRef) =>
      `REFERENCE-GUIDED ARCHITECTURE (${archRef}): MANDATORY preserve the exact authentic ${projectName} teak kitchen and dining interior from the attached photo (warm teak cabinetry, open shelves, crisp white counters, high teak ceiling, bright natural daylight) with editorial interior realism.`,
    composition:
      'Sunlit luxury interior view of the real teak kitchen and dining corner on the right-background, seamlessly balanced with a soft deep-emerald atmospheric wash across the upper-left zone so headline and 3D gold numbers pop cleanly.',
    subjectPlacement: 'smiling warmly together in the right foreground beside the sunlit teak dining and kitchen space',
    newspaperPhotoContext: 'enjoying quality time in the bright modern teak kitchen and dining room',
  },
  INTERIOR_BEDROOM: {
    zone: 'INTERIOR_BEDROOM',
    label: 'Interior Kamar Tidur Utama',
    refs: ['rv2-I08.jpg', 'rv2-I04.jpg'],
    fidelity: (projectName, archRef) =>
      `REFERENCE-GUIDED ARCHITECTURE (${archRef}): MANDATORY preserve the exact authentic ${projectName} master bedroom interior from the attached photo (warm teak wardrobe, vanity desk, serene neutral bedding, soft morning sunlight) with boutique hotel realism.`,
    composition:
      'Serene sunlit master bedroom showcase from the attached interior render on the right-background, paired with a smooth deep-emerald gradient wash along the upper-left side for prestigious high-contrast typography.',
    subjectPlacement: 'smiling peacefully in the right foreground inside the warm sunlit master bedroom suite',
    newspaperPhotoContext: 'enjoying the calm sunlit master bedroom with warm teak wardrobe',
  },
  INNER_COURTYARD: {
    zone: 'INNER_COURTYARD',
    label: 'Taman Dalam Courtyard & Water Wall',
    refs: ['rv2-I15.jpg'],
    fidelity: (projectName, archRef) =>
      `REFERENCE-GUIDED ARCHITECTURE (${archRef}): MANDATORY preserve the exact authentic ${projectName} inner garden courtyard from the attached photo (textured water wall, small reflecting pool, lush green lawn, bright natural skylight above) with tranquil tropical realism.`,
    composition:
      'Tranquil tropical inner courtyard showcase featuring the real water wall, greenery, and skylight glow on the right-background, melting smoothly into a deep-emerald atmospheric wash on the upper-left for sharp luxury typography.',
    subjectPlacement: 'standing happily in the right foreground beside the tranquil inner courtyard garden and water wall',
    newspaperPhotoContext: 'enjoying the serene inner courtyard garden with water wall and skylight',
  },
  POOL_RESORT: {
    zone: 'POOL_RESORT',
    label: 'Kolam Renang & Teras Resort',
    refs: ['rv2-NC01.jpg', 'rv2-N39.jpg', 'rv2-N35.jpg', 'rv2-N26.jpg'],
    fidelity: (projectName, archRef) =>
      `REFERENCE-GUIDED ARCHITECTURE (${archRef}): MANDATORY preserve the exact authentic ${projectName} resort swimming pool and terrace pavilion from the attached photo (sparkling turquoise pool water, warm timber deck, sun loungers, lush tropical greenery, modern pavilion architecture) with five-star resort realism.`,
    composition:
      'Five-star tropical resort poolside showcase from the attached render filling the lower-right background with sparkling water reflections, seamlessly blended into a deep-emerald atmospheric gradient across the upper-left for commanding gold and white typography.',
    subjectPlacement: 'enjoying the resort atmosphere in smart-casual linen on the timber deck in the right foreground beside the pool',
    newspaperPhotoContext: 'relaxing on the sunlit timber deck beside the sparkling resort swimming pool',
  },
  ONE_GATE_BOULEVARD: {
    zone: 'ONE_GATE_BOULEVARD',
    label: 'Gerbang One-Gate & Boulevard Eksklusif',
    refs: ['rv2-N37.jpg', 'rv2-OT34.jpg', 'rv2-OT31.jpg', 'rv2-OT37.jpg'],
    fidelity: (projectName, archRef) =>
      `REFERENCE-GUIDED ARCHITECTURE (${archRef}): MANDATORY preserve the exact authentic ${projectName} exclusive One-Gate entrance canopy, patterned paving boulevard, security barrier, and tropical landscaping from the attached photo with prestigious architectural realism.`,
    composition:
      'Prestigious architectural entrance view of the real One-Gate canopy and patterned boulevard on the right-background, smoothly transitioning into a deep-emerald atmospheric wash across the upper third and left for sharp typography.',
    subjectPlacement: 'welcomingly positioned in the right foreground near the exclusive patterned-paving entrance boulevard',
    newspaperPhotoContext: 'standing proudly near the prestigious One-Gate entrance canopy',
  },
};

/** Pemetaan zona POV yang paling selaras dengan masing-masing bundle fakta (40% Eksterior · 35% Interior/Courtyard · 25% Pool/Gate). */
const BUNDLE_ZONE_AFFINITY: Record<string, SpecialSceneZone[]> = {
  HARGA_MASUK_AKAL: ['EXTERIOR_FACADE', 'INTERIOR_LIVING', 'POOL_RESORT', 'EXTERIOR_FACADE', 'INTERIOR_KITCHEN'],
  BOOKING_RESMI: ['EXTERIOR_FACADE', 'ONE_GATE_BOULEVARD', 'INTERIOR_LIVING', 'EXTERIOR_STREET', 'POOL_RESORT'],
  CASH_TEMPO_24: ['INTERIOR_LIVING', 'EXTERIOR_FACADE', 'INTERIOR_KITCHEN', 'POOL_RESORT', 'EXTERIOR_FACADE'],
  LEGALITAS_CLEAR: ['EXTERIOR_FACADE', 'ONE_GATE_BOULEVARD', 'INTERIOR_LIVING', 'EXTERIOR_STREET', 'INTERIOR_BEDROOM'],
  AKSES_SOLO_BARU: ['EXTERIOR_STREET', 'ONE_GATE_BOULEVARD', 'EXTERIOR_FACADE', 'POOL_RESORT', 'EXTERIOR_STREET'],
  KEAMANAN_RUANG: ['ONE_GATE_BOULEVARD', 'INTERIOR_LIVING', 'INNER_COURTYARD', 'POOL_RESORT', 'INTERIOR_BEDROOM'],
};

/** Style SPEC_PHONE lebih cocok dengan shot arsitektur/fasilitas luas di bagian bawah; 3 style lain cocok dengan semua 8 zona. */
const SPEC_PHONE_ALLOWED_ZONES: SpecialSceneZone[] = [
  'EXTERIOR_FACADE',
  'EXTERIOR_STREET',
  'ONE_GATE_BOULEVARD',
  'POOL_RESORT',
];

export type SpecialPaletteId = 'EMERALD_GOLD_SIGNATURE' | 'BRIGHT_EDITORIAL_EMERALD';

interface SpecialPalette {
  id: SpecialPaletteId;
  label: string;
  mood: string;
}

export const SPECIAL_PALETTES: Record<SpecialPaletteId, SpecialPalette> = {
  EMERALD_GOLD_SIGNATURE: {
    id: 'EMERALD_GOLD_SIGNATURE',
    label: 'Deep Emerald & 3D Metallic Gold',
    mood: 'rich deep emerald #0A3D2C atmospheric gradient melting smoothly into the authentic scene, paired with luminous 3D metallic gold #F2D28B typography and bold crisp white headlines',
  },
  BRIGHT_EDITORIAL_EMERALD: {
    id: 'BRIGHT_EDITORIAL_EMERALD',
    label: 'Bright Daylight & Deep Emerald Accents',
    mood: 'luminous warm-ivory daylight photography with crisp deep emerald #0B4634 brand accents and champagne-gold #D4AF5F highlights',
  },
};

const EMERALD_LIGHTING_MOODS = [
  'deep emerald twilight-to-golden-hour atmospheric wash (#083627) with warm architectural glow',
  'fresh tropical morning emerald gradient (#0B4A35) with crisp sunlit daylight and soft depth',
  'warm champagne-emerald late-afternoon wash (#0A3D2C) with soft golden sunbeams and refined shadow depth',
];

const COUPLE_OR_PERSONA_SCENES = [
  'a radiant young Indonesian married couple (late 20s, NO hijab, crisp white linen shirt & cream dress) holding hands and smiling warmly at each other',
  'a happy young Indonesian family (husband, wife NO hijab in warm beige-ivory smart casual, and their cheerful 4yo child) smiling joyfully together',
  'a confident young Indonesian professional couple (early 30s, NO hijab, tailored cream blazer & neat white shirt) smiling warmly while holding a sleek brass house key',
  'an established Indonesian couple (mid 30s, NO hijab, refined earth-tone linen smart-casual) admiring the space with relaxed, proud smiles',
  'a charismatic modern Indonesian woman (late 20s, NO hijab, sleek dark hair, warm ivory-cream linen outfit) smiling warmly toward the camera with natural poised elegance',
];

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

/** Teks harus muat batas karakter; jika tidak, pakai cadangan. TIDAK PERNAH memotong di tengah kata. */
export function fitText(text: string | undefined, max: number, fallback: string): string {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t && t.length <= max ? t : fallback;
}

export function pickSpecialCampaignStyle(
  seed: string,
  excludeStyles?: SpecialCampaignStyleId[]
): SpecialCampaignStyleId {
  const excluded = new Set(excludeStyles || []);
  const ordered = [...ALL_SPECIAL_CAMPAIGN_STYLES].sort(
    (a, b) => stableHash(`${seed}:sp:${a}`) - stableHash(`${seed}:sp:${b}`)
  );
  return ordered.find((s) => !excluded.has(s)) || ordered[0];
}

const PROJECT_TO_LEGACY_ZONE: Record<ProjectSceneZone, SpecialSceneZone> = {
  FASAD_UTAMA: 'EXTERIOR_FACADE',
  JALAN_CLUSTER: 'EXTERIOR_STREET',
  INTERIOR_LIVING: 'INTERIOR_LIVING',
  INTERIOR_KITCHEN_BEDROOM: 'INTERIOR_KITCHEN',
  TAMAN_COURTYARD: 'INNER_COURTYARD',
  GERBANG_FASILITAS: 'ONE_GATE_BOULEVARD',
};

const GENERIC_ZONE_COMPOSITION: Record<SpecialSceneZone, string> = {
  EXTERIOR_FACADE:
    'Smooth architectural showcase of the real project facade on the right-background with natural daylight and tasteful greenery, blending into a clean brand-colored atmospheric wash on the upper third and left side for crisp typography.',
  EXTERIOR_STREET:
    'Inviting eye-level street perspective of the real project row receding gracefully on the right-background, transitioning smoothly into a clean brand-colored atmospheric wash across the upper third and left side for crisp typography.',
  INTERIOR_LIVING:
    'Warm editorial interior showcase of the real living room filling the right-and-lower background, shaded with a subtle translucent brand-colored wash on the upper-left for effortless legibility.',
  INTERIOR_KITCHEN:
    'Sunlit editorial view of the real kitchen and dining space on the right-background, balanced with a soft brand-colored atmospheric wash across the upper-left zone so headline and focal numbers pop cleanly.',
  INTERIOR_BEDROOM:
    'Serene sunlit master bedroom showcase from the attached interior render on the right-background, paired with a smooth brand-colored gradient wash along the upper-left side for high-contrast typography.',
  INNER_COURTYARD:
    'Tranquil tropical courtyard showcase featuring the real garden and skylight glow on the right-background, melting smoothly into a brand-colored atmospheric wash on the upper-left for sharp typography.',
  POOL_RESORT:
    'Resort-style poolside showcase from the attached render filling the lower-right background, seamlessly blended into a brand-colored atmospheric gradient across the upper-left for commanding typography.',
  ONE_GATE_BOULEVARD:
    'Prestigious architectural entrance view of the real project gate and boulevard on the right-background, smoothly transitioning into a brand-colored atmospheric wash across the upper third and left for sharp typography.',
};

function buildNonParkSceneSpec(
  zone: SpecialSceneZone,
  brandKit: ProjectBrandKit,
  archRef: string,
  dnaFragment: string
): SceneZoneSpec {
  const brandName = brandKit.brandName || 'the project';
  const fidelity = archRef
    ? `REFERENCE-GUIDED ARCHITECTURE (${archRef}): MANDATORY preserve the exact authentic ${brandName} architecture from the attached reference photo${
        dnaFragment ? ` (${dnaFragment})` : ''
      }. Never invent different floors, roof form, wall colors, materials, or facilities beyond the reference photo.`
    : `NO attached reference photo: render a clean, believable ${brandName} architectural scene consistent with the project's brand identity and never copy another project's architecture.`;
  return {
    zone,
    label: SCENE_ZONE_CATALOG[zone].label,
    refs: archRef ? [archRef] : [],
    fidelity: () => fidelity,
    composition: `${GENERIC_ZONE_COMPOSITION[zone]} Use brand primary ${brandKit.primaryHex} and accent ${brandKit.accentHex} for all graphic accents.`,
    subjectPlacement: SCENE_ZONE_CATALOG[zone].subjectPlacement,
    newspaperPhotoContext: SCENE_ZONE_CATALOG[zone].newspaperPhotoContext,
  };
}

function selectBundleFromPool(
  pool: CoherentCampaignBundle[],
  points: CalendarSlotV2['sourceLoveLetterPoints'],
  seed: string,
  headlineHint: string
): CoherentCampaignBundle {
  const corpus = points.map((p) => `${p.category} ${p.title} ${p.copy}`).join(' ');
  const scored = pool
    .map((b) => ({
      b,
      score:
        (headlineHint && b.match.test(headlineHint) ? 40 : 0) +
        (b.match.test(corpus) ? 15 : 0) +
        (stableHash(`${seed}:bundle:${b.id}`) % 11),
    }))
    .sort((a, b) => b.score - a.score);
  return scored[0]?.b || pool[0];
}

export function applyBrandPalette(prompt: string, primaryHex: string, accentHex: string): string {
  return prompt
    .replace(/deep[- ]emerald/gi, `brand primary (${primaryHex})`)
    .replace(/emerald-and-gold|emerald\s*&\s*gold|emerald-gold/gi, `brand ${primaryHex} & ${accentHex}`)
    .replace(/#0A3D2C|#0B4634|#083627|#0B4A35/gi, primaryHex)
    .replace(/#F2D28B|#D4AF5F|#D4AF37/gi, accentHex)
    .replace(/\bemerald\b/gi, 'brand-primary')
    .replace(/\bgold\b/gi, 'accent');
}

export function pickSpecialSceneZoneAndRef(params: {
  bundleId: string;
  styleId: SpecialCampaignStyleId;
  seed: string;
  forceSceneZone?: SpecialSceneZone;
  excludeZones?: SpecialSceneZone[];
  visualContext?: ProjectVisualContext;
}): { sceneZone: SpecialSceneZone; archRef: string; spec: SceneZoneSpec } {
  const { bundleId, styleId, seed, forceSceneZone, excludeZones, visualContext } = params;
  const excluded = new Set(excludeZones || []);

  if (visualContext && !visualContext.isDefaultThePark) {
    const mappedZones = visualContext.availableZones
      .map((pz) => ({ pz, lz: PROJECT_TO_LEGACY_ZONE[pz] }))
      .filter((z): z is { pz: ProjectSceneZone; lz: SpecialSceneZone } => Boolean(z.lz));
    const availableLegacyZones = mappedZones.map((z) => z.lz);
    const stylePool =
      styleId === 'CAMPAIGN_LUXURY_SPEC_PHONE'
        ? availableLegacyZones.filter((z) => SPEC_PHONE_ALLOWED_ZONES.includes(z))
        : availableLegacyZones;
    const candidateZones = stylePool.length > 0 ? stylePool : availableLegacyZones;
    const affinity = BUNDLE_ZONE_AFFINITY[bundleId] || ALL_SPECIAL_SCENE_ZONES;
    const affinitySet = new Set(affinity);
    const preferredZones = candidateZones.filter((z) => affinitySet.has(z));
    const basePool = preferredZones.length > 0 ? preferredZones : candidateZones;
    const nonExcluded = basePool.filter((z) => !excluded.has(z));
    const finalPool = nonExcluded.length > 0 ? nonExcluded : basePool;

    if (finalPool.length === 0) {
      const fallbackZone = (forceSceneZone && SCENE_ZONE_CATALOG[forceSceneZone]
        ? forceSceneZone
        : (affinity[0] || 'EXTERIOR_FACADE')) as SpecialSceneZone;
      return {
        sceneZone: fallbackZone,
        archRef: '',
        spec: buildNonParkSceneSpec(fallbackZone, visualContext.brandKit, '', ''),
      };
    }

    const forced = forceSceneZone && finalPool.includes(forceSceneZone) ? forceSceneZone : undefined;
    const zone = forced || finalPool[stableHash(`${seed}:zone:${styleId}`) % finalPool.length];
    const projectZone = mappedZones.find((z) => z.lz === zone)?.pz;
    const assets = projectZone ? visualContext.assetsByZone[projectZone] || [] : [];
    const asset = assets.length > 0
      ? assets[stableHash(`${seed}:ref:${zone}`) % assets.length]
      : undefined;
    const archRef = asset?.fileName || '';
    const dnaFragment = visualDnaToPromptFragment(asset?.extractedVisualDna || '');
    return {
      sceneZone: zone,
      archRef,
      spec: buildNonParkSceneSpec(zone, visualContext.brandKit, archRef, dnaFragment),
    };
  }

  let zone: SpecialSceneZone;
  if (forceSceneZone && SCENE_ZONE_CATALOG[forceSceneZone]) {
    zone = forceSceneZone;
  } else {
    const rawPool = BUNDLE_ZONE_AFFINITY[bundleId] || ALL_SPECIAL_SCENE_ZONES;
    const styleFiltered =
      styleId === 'CAMPAIGN_LUXURY_SPEC_PHONE'
        ? rawPool.filter((z) => SPEC_PHONE_ALLOWED_ZONES.includes(z))
        : rawPool;
    const basePool = styleFiltered.length > 0 ? styleFiltered : SPEC_PHONE_ALLOWED_ZONES;
    const nonExcluded = basePool.filter((z) => !excluded.has(z));
    const finalPool = nonExcluded.length > 0 ? nonExcluded : basePool;
    zone = finalPool[stableHash(`${seed}:zone:${styleId}`) % finalPool.length];
  }

  const spec = SCENE_ZONE_CATALOG[zone];
  const archRef = spec.refs[stableHash(`${seed}:ref:${zone}`) % spec.refs.length];
  return { sceneZone: zone, archRef, spec };
}

export interface SpecialPosterBuildResult {
  styleId: SpecialCampaignStyleId;
  paletteId: SpecialPaletteId;
  sceneZone: SpecialSceneZone;
  typographyPreset: TypographyPresetId;
  archRef: string;
  prompt: string;
  logoPosition: LogoPosition;
  logoStyle: LogoStyle;
  allowSkyStretch: boolean;
  expectedText: string[];
  bundle: CoherentCampaignBundle;
  facts: { hero: CampaignFact; pills: CampaignFact[]; icons: CampaignFact[] };
}

const GRAND_LUXURY_FOOTER = (projectName: string, brandKit?: ProjectBrandKit | null) => {
  if (!brandKit) {
    return (
      `GRAND LUXURY ARCHITECTURAL FOOTER (compact bottom 11-12% of 4:5 1080x1350 canvas, keep >=6% left/right safe inner padding so zero text clips on IG feed/grid, prestigious split curved design — never bloated or clipped): ` +
      `LEFT HALF is a smooth sweeping curved warm-ivory panel edged with a gleaming champagne-gold upper border, featuring a clean emerald WhatsApp/headset icon beside "Hubungi Kami:", crisp bold dark-emerald "${OFFICIAL_CONTACT.whatsappNumber}", and neat "${OFFICIAL_CONTACT.whatsappName} • ${OFFICIAL_CONTACT.instagram}"; ` +
      `RIGHT HALF is a rich deep-emerald (#0A3D2C) luxury bar with a crisp metallic gold top hairline featuring bold champagne-gold "${projectName.toUpperCase()}" and refined ivory "Exclusive Residential & Townhouse".`
    );
  }
  const wa = brandKit.whatsappNumber || '';
  const contactLine = [brandKit.whatsappName || brandKit.brandName, brandKit.instagramHandle]
    .filter(Boolean)
    .join(' • ');
  return (
    `GRAND LUXURY ARCHITECTURAL FOOTER (compact bottom 11-12% of 4:5 1080x1350 canvas, keep >=6% left/right safe inner padding so zero text clips on IG feed/grid, prestigious split curved design — never bloated or clipped): ` +
    `LEFT HALF is a smooth sweeping curved warm-ivory panel edged with a ${brandKit.accentHex} upper border, featuring a clean ${brandKit.primaryHex} WhatsApp/headset icon beside "Hubungi Kami:", crisp bold ${brandKit.primaryHex} "${wa}", and neat "${contactLine}"; ` +
    `RIGHT HALF is a rich ${brandKit.primaryHex} luxury bar with a crisp ${brandKit.accentHex} top hairline featuring bold ${brandKit.accentHex} "${projectName.toUpperCase()}" and refined ivory "${brandKit.tagline || 'Residential Property'}".`
  );
};

const buildStrictTextRule = (whatsappNumber: string) =>
  `TEXT INTEGRITY: render ONLY the exact Indonesian strings in TEXT STRINGS with crisp magazine typography and zero typos. NO tiny filler subtitle beneath the main headline. ONLY use the official WhatsApp number ${whatsappNumber} from TEXT STRINGS (never invent other numbers or URLs). Keep the reserved top logo zone completely clean (no AI-drawn logo — official logo is composited later).`;

export function buildSpecialCampaignPosterPrompt(params: {
  slot: CalendarSlotV2;
  styleId: SpecialCampaignStyleId;
  projectName: string;
  city: string;
  headline: string;
  subheadline: string;
  ctaText: string;
  pov: PovDef;
  archRef: string;
  forceSceneZone?: SpecialSceneZone;
  excludeZones?: SpecialSceneZone[];
  forceTypographyPreset?: TypographyPresetId;
  excludeTypographyPresets?: TypographyPresetId[];
  visualContext?: ProjectVisualContext;
  sanitizer: (text: string) => string;
}): SpecialPosterBuildResult {
  const { slot, styleId, projectName, city, sanitizer } = params;
  const seed = slot.slotId;
  const visualContext = params.visualContext;
  const nonPark = Boolean(visualContext && !visualContext.isDefaultThePark);
  const brandKit = nonPark ? visualContext!.brandKit : null;
  const primaryHex = brandKit?.primaryHex || '#0A3D2C';
  const accentHex = brandKit?.accentHex || '#D4AF37';
  const officialWa = brandKit ? brandKit.whatsappNumber || '' : OFFICIAL_CONTACT.whatsappNumber;
  const officialName = brandKit ? brandKit.whatsappName || brandKit.brandName : OFFICIAL_CONTACT.whatsappName;
  const officialIg = brandKit ? brandKit.instagramHandle || '' : OFFICIAL_CONTACT.instagram;

  const bundle =
    nonPark && visualContext!.dynamicBundles.length > 0
      ? selectBundleFromPool(
          visualContext!.dynamicBundles,
          slot.sourceLoveLetterPoints,
          seed,
          sanitizer(params.headline)
        )
      : selectCoherentCampaignBundle(slot.sourceLoveLetterPoints, seed, sanitizer(params.headline));
  const { sceneZone, archRef, spec } = pickSpecialSceneZoneAndRef({
    bundleId: bundle.id,
    styleId,
    seed,
    forceSceneZone: params.forceSceneZone,
    excludeZones: params.excludeZones,
    visualContext,
  });

  const preferredTypoByStyle: Record<SpecialCampaignStyleId, TypographyPresetId[]> = {
    CAMPAIGN_3D_METRIC_COUPLE: ['PEARL_GOLD_ITALIC_3D', 'CHAMPAGNE_EXTRUDED_PILLS', 'ARCHITECTURAL_MINIMAL_GOLD'],
    CAMPAIGN_NEWSPAPER_EDITORIAL: ['EDITORIAL_SERIF_MAGAZINE'],
    CAMPAIGN_DYNAMIC_INVITE_FLOAT: ['DYNAMIC_TILTED_GLASS', 'PEARL_GOLD_ITALIC_3D'],
    CAMPAIGN_LUXURY_SPEC_PHONE: ['ARCHITECTURAL_MINIMAL_GOLD', 'PEARL_GOLD_ITALIC_3D'],
  };
  const typoPreset = pickTypographyPreset({
    seed: `${seed}:${styleId}`,
    preferred: preferredTypoByStyle[styleId],
    forcePreset: params.forceTypographyPreset,
    excludePresets: params.excludeTypographyPresets,
  });
  const learnedCraft = buildLearnedTypographyDirective('SPECIAL_POSTER');

  const personaScene = COUPLE_OR_PERSONA_SCENES[stableHash(`${seed}:persona`) % COUPLE_OR_PERSONA_SCENES.length];
  const lightingMood = nonPark
    ? `rich ${primaryHex} atmospheric wash with ${accentHex} accent glow and crisp sunlit daylight`
    : EMERALD_LIGHTING_MOODS[stableHash(`${seed}:light`) % EMERALD_LIGHTING_MOODS.length];

  const headline = bundle.headline;
  const urgency = bundle.urgencyLine;
  const cta = bundle.cta;
  const heroBig = bundle.hero.heroBig || bundle.hero.value;
  const heroCaption = bundle.hero.heroCaption || bundle.hero.value;
  const f1 = bundle.pills[0];
  const f2 = bundle.pills[1];
  const footerContactTexts = [
    'Hubungi Kami:',
    officialWa,
    `${officialName}${officialIg ? ` • ${officialIg}` : ''}`,
    projectName.toUpperCase(),
    brandKit?.tagline || 'Exclusive Residential & Townhouse',
  ];
  const sceneFidelity = spec.fidelity(projectName, archRef);
  const footerSpec = GRAND_LUXURY_FOOTER(projectName, brandKit);
  const strictRule = buildStrictTextRule(officialWa);
  const paletteMood = brandKit
    ? `rich ${brandKit.primaryHex} brand atmospheric wash with ${brandKit.accentHex} accents and luminous crisp typography`
    : null;
  const facts = { hero: bundle.hero, pills: bundle.pills, icons: bundle.icons };

  if (styleId === 'CAMPAIGN_3D_METRIC_COUPLE') {
    const paletteId: SpecialPaletteId = 'EMERALD_GOLD_SIGNATURE';
    const metricTexts = [f1.label, f1.bigValue, f1.microUnit, f2.label, f2.bigValue, f2.microUnit].filter(Boolean);
    const texts = [headline, heroCaption, heroBig, ...metricTexts, urgency, cta, ...footerContactTexts];
    const prompt = [
      `Smooth, ultra-clean vertical 4:5 (1080x1350 IG compact) luxury Indonesian real-estate advertising poster for ${projectName} (POV: ${spec.label}, Typography: ${typoPreset.label}).`,
      `VISUAL MOOD: ${lightingMood}.`,
      sceneFidelity,
      `COMPOSITION: ${spec.composition}`,
      `HEADLINE & HERO METRIC (left-to-center): Clean empty deep-emerald top-center zone reserved for the official logo. Headline "${headline}" rendered in ${typoPreset.headlineStyle} Directly beneath it, small crisp label "${heroCaption}" leading into hero figure "${heroBig}" rendered as ${typoPreset.heroMetricStyle}`,
      typoPreset.buildMetricsAndUrgencyBlock({ f1, f2, urgency, cta }),
      `FOREGROUND SUBJECT (lower-right): ${personaScene}, ${spec.subjectPlacement}.`,
      footerSpec,
      learnedCraft,
      strictRule,
      `TEXT STRINGS: ${texts.map((t) => `"${t}"`).join(', ')}.`,
    ].join(' ');

    return {
      styleId,
      paletteId,
      sceneZone,
      typographyPreset: typoPreset.id,
      archRef,
      prompt: nonPark ? applyBrandPalette(prompt, primaryHex, accentHex) : prompt,
      logoPosition: 'top-center',
      logoStyle: 'cardless_white',
      allowSkyStretch: false,
      expectedText: texts,
      bundle,
      facts,
    };
  }

  if (styleId === 'CAMPAIGN_NEWSPAPER_EDITORIAL') {
    const paletteId: SpecialPaletteId = 'BRIGHT_EDITORIAL_EMERALD';
    const masthead = 'KABAR PROPERTI SOLO BARU';
    const dateLine = `${city}, Desember 2026`;
    const newsHeadline = bundle.newspaperHeadline;
    const texts = [masthead, dateLine, newsHeadline, urgency, ...footerContactTexts];
    const prompt = [
      `Smooth editorial 4:5 (1080x1350 IG compact) real-estate campaign photograph for ${projectName} inspired by luxury newspaper cover ads (POV: ${spec.label}, Typography: ${typoPreset.label}).`,
      `VISUAL MOOD: ${paletteMood || SPECIAL_PALETTES[paletteId].mood}.`,
      'SCENE & FRAMING: Two hands in a fresh sage-emerald linen shirt hold a crisp unfolded white broadsheet newspaper toward the camera in a bright sunlit living room with creamy bokeh. Keep the top 15% clean bright cream wall space above the person reserved for the official logo (no hair overlapping top logo zone).',
      `NEWSPAPER FRONT PAGE: Authentic matte paper texture. Serif masthead "${masthead}" between thin emerald rules, date "${dateLine}", headline "${newsHeadline}" in ${typoPreset.headlineStyle} Add a crisp emerald-gold urgency ribbon tag "${urgency}" at the corner of the printed photo.`,
      `PRINTED PHOTO INSIDE NEWSPAPER: Lower half of the newspaper prints a vibrant photo of ${personaScene} ${spec.newspaperPhotoContext}. ${sceneFidelity}`,
      footerSpec,
      learnedCraft,
      strictRule,
      `TEXT STRINGS: ${texts.map((t) => `"${t}"`).join(', ')}.`,
    ].join(' ');

    return {
      styleId,
      paletteId,
      sceneZone,
      typographyPreset: typoPreset.id,
      archRef,
      prompt: nonPark ? applyBrandPalette(prompt, primaryHex, accentHex) : prompt,
      logoPosition: 'top-center',
      logoStyle: 'cardless_emerald',
      allowSkyStretch: false,
      expectedText: texts,
      bundle,
      facts,
    };
  }

  if (styleId === 'CAMPAIGN_DYNAMIC_INVITE_FLOAT') {
    const paletteId: SpecialPaletteId = 'EMERALD_GOLD_SIGNATURE';
    const texts = [headline, heroBig, heroCaption, f1.label, f1.bigValue, urgency, cta, ...footerContactTexts];
    const prompt = [
      `Smooth, energetic 4:5 (1080x1350 IG compact) real-estate invitation poster for ${projectName} with 3D depth and wide-angle dynamic perspective (POV: ${spec.label}, Typography: ${typoPreset.label}).`,
      `VISUAL MOOD: ${lightingMood} transitioning smoothly into the authentic scene below, crisp white & metallic gold typography.`,
      sceneFidelity,
      `HEADLINE: Clean empty top-left emerald zone reserved for the official logo. Headline "${headline}" rendered in ${typoPreset.headlineStyle}`,
      `FOREGROUND HERO SUBJECT (24mm wide-angle): A charismatic young Indonesian woman (27yo, sleek shoulder-length dark hair, NO hijab, warm cream blazer over ivory top, radiant smile) leaning dynamically forward ${spec.newspaperPhotoContext} with ONE open welcoming hand reaching toward the camera, natural golden rim light.`,
      `3D FLOATING CARDS & URGENCY (3:1 number-to-label contrast): Two angled emerald-and-gold frosted glass cards floating beside her — left card features HUGE bold italic "${heroBig}" with small "${heroCaption}", right card features HUGE bold italic "${f1.bigValue}" with small "${f1.label}", plus glowing gold urgency pill "${urgency}" and luminous gold CTA "${cta.toUpperCase()} >".`,
      footerSpec,
      learnedCraft,
      strictRule,
      `TEXT STRINGS: ${texts.map((t) => `"${t}"`).join(', ')}.`,
    ].join(' ');

    return {
      styleId,
      paletteId,
      sceneZone,
      typographyPreset: typoPreset.id,
      archRef,
      prompt: nonPark ? applyBrandPalette(prompt, primaryHex, accentHex) : prompt,
      logoPosition: 'top-left',
      logoStyle: 'cardless_white',
      allowSkyStretch: false,
      expectedText: texts,
      bundle,
      facts,
    };
  }

  // CAMPAIGN_LUXURY_SPEC_PHONE
  const paletteId: SpecialPaletteId = 'BRIGHT_EDITORIAL_EMERALD';
  const specRows = bundle.pills.slice(0, 3).map((f) => `${f.label}: ${f.bigValue} ${f.microUnit}`.trim());
  const iconLabels = bundle.icons.slice(0, 4).map((f) => f.iconLabel);
  const texts = [headline, heroBig, heroCaption, ...specRows, ...iconLabels, urgency, city, cta, ...footerContactTexts];
  const prompt = [
    `Smooth architectural 4:5 (1080x1350 IG compact) real-estate showcase poster for ${projectName} combining crisp editorial info design with tactile 3D foreground props (POV: ${spec.label}, Typography: ${typoPreset.label}).`,
    `VISUAL MOOD: ${paletteMood || SPECIAL_PALETTES[paletteId].mood}, bright morning light transitioning smoothly into the authentic ${spec.label.toLowerCase()} showcase.`,
    sceneFidelity,
    `TOP & HERO CARD: Clean empty top-left bright zone reserved for the official logo. Headline "${headline}" in deep-emerald 3D bold with light-gold edge (${typoPreset.headlineStyle}). Central frosted ivory-emerald glass card with gold border featuring: luminous badge "${heroBig}" ("${heroCaption}"), two angled white-framed Polaroid detail snapshots tucked at the upper corner (no text on photos), three scannable spec lines with 3:1 bold value contrast (${specRows.map((r) => `"${r}"`).join(', ')}), four minimalist gold line icons labeled ${iconLabels.map((l) => `"${l}"`).join(', ')}, and a crisp gold urgency strip "${urgency}".`,
    `LOWER SCENE & SMARTPHONE PROP: Crisp sunlit showcase of the authentic ${projectName} scene across the lower 42%. Overlapping the lower-right foreground, a realistic hand holds a sleek smartphone displaying a clean map pin for "${city}" with a floating emerald-gold CTA card reading "${cta.toUpperCase()} >".`,
    footerSpec,
    learnedCraft,
    strictRule,
    `TEXT STRINGS: ${texts.map((t) => `"${t}"`).join(', ')}.`,
  ].join(' ');

  return {
    styleId,
    paletteId,
    sceneZone,
    typographyPreset: typoPreset.id,
    archRef,
    prompt,
    logoPosition: 'top-left',
    logoStyle: 'cardless_emerald',
    allowSkyStretch: false,
    expectedText: texts,
    bundle,
    facts,
  };
}
