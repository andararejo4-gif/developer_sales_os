// ============================================================================
// POV LIBRARY — Memisahkan kunci arsitektur dari variasi sudut pandang kamera.
// Arsitektur (atap miring naik ke kanan, jendela trapesium, kisi teak, garasi
// dalam, cluster berjejer rapat tanpa celah) DIKUNCI; kamera/POV dibebaskan.
// ============================================================================

import { ARCHITECT_REF_CATALOG, type ArchitectRef } from './video-director/ref-catalog';
import type { FrameId } from './video-director/cinematography';
import type { Cluster, PosterSceneKind } from './poster-engine';

export type SkyZone = 'top-wide' | 'top-left' | 'top-right' | 'interior-top';
export type PovWeight = 'hero' | 'support';
export type PeoplePolicy = 'optional' | 'none';

/** Render rv2 yang menampilkan lahan kosong luas (tidak dipakai sebagai shot utama cluster agar tidak terkesan sepi). */
export const EMPTY_LAND_REFS = new Set(['N38', 'N14']);

export interface PovDef {
  id: string;
  label: string;
  camera: string;
  rowRule: string;
  skyZone: SkyZone;
  /** Kategori scene untuk Vision QC & anti-monoton antar slide. */
  sceneKind: PosterSceneKind;
  /** Frame katalog rv2 yang cocok untuk POV ini. */
  refFrames: FrameId[];
  /** Nama aset referensi fallback bila katalog rv2 tidak menemukan kecocokan. */
  reference?: string;
  weight: PovWeight;
  allowPeople: PeoplePolicy;
  allowCardless: boolean;
  /** Fokus interior/furnitur (baik menembus jendela kaca maupun ruang dalam). */
  interiorFocus?: boolean;
  cardOk: string[];
}

/** Kunci arsitektur murni — TANPA mengunci layout/POV frontal dari gambar referensi. */
export const ARCHITECTURE_LOCK =
  'ARCHITECTURE (strict fidelity, adapt ONLY camera angle and lighting): rebuild the EXACT Japandi 2-storey townhouses of The Park Townhouse Sukoharjo from the attached reference. ' +
  'ROOFS (top priority): EVERY roof rises in the SAME direction — low on the LEFT, high peak on the RIGHT, all parallel across every unit and cropped neighbours; deep overhang with warm teak soffit and dark charcoal fascia. NEVER mirror, NEVER two roofs facing each other, NO V-shape, NO symmetric gable. ' +
  'FACADE order left-to-right on every unit: large slanted trapezoid glass window following the roof slope (brightly lit warm interior with visible Japandi sofa, pendant lamp, curtains and indoor plants inside), clean matte ivory stucco panel, tall narrow vertical glass window, vertical warm teak louvers rising to the roofline, slim white blade wall. ' +
  'GROUND FLOOR: dark charcoal stone cladding, recessed indoor wooden garage bay on the left with a polished car, warm wood-and-glass entrance door, small right window, grass-block carport. No text or signage on the houses.';

/** Aturan kontinuitas deretan cluster — melarang keras celah/space kosong di tepi kanan maupun kiri. */
export const ROW_CONTINUITY_RULE =
  'CLUSTER ROW CONTINUITY (mandatory): houses stand side-by-side in ONE continuous terrace row stretching edge-to-edge. ' +
  'The rightmost house MUST be cropped cleanly by the RIGHT edge of the frame and the row continues off-frame — NEVER leave empty land, empty sky, bare wall corner, or empty gap beside the houses on the right side. ' +
  'Only ONE single row of townhouses (nothing opposite or facing it across the street). Straight verticals, natural architectural perspective.';

export const OPTIONAL_PEOPLE_CLAUSE =
  'NATURAL LIFESTYLE PRESENCE: include 1-2 small distant residents seen from behind (e.g. a young couple strolling casually along the paved cluster lane or a child riding a bicycle at golden hour), faces turned away, natural scale, enhancing warmth without blocking any facade.';

export const NO_PEOPLE_CLAUSE =
  'PURE ARCHITECTURAL SCENE: no people, no animals, clean serene cluster atmosphere.';

export const POVS: Record<string, PovDef> = {
  DIAGONAL_STREET: {
    id: 'DIAGONAL_STREET',
    label: 'Diagonal jalan cluster eye-level padat rumah & tabebuia (tanpa lahan kosong)',
    camera:
      'CAMERA & POV: tight eye-level 35mm perspective INSIDE the paving-block cluster lane looking diagonally along the continuous row of identical townhouses and blooming pink tabebuia trees; the architecture, cars, and paving lane fill 100% of the lower frame edge-to-edge — ZERO bare empty field or vacant grass land — with a spacious bright open sky above for typography.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-wide',
    sceneKind: 'STREET',
    refFrames: ['STREET_ROW'],
    reference: 'rv2-N01.jpg',
    weight: 'hero',
    allowPeople: 'optional',
    allowCardless: true,
    interiorFocus: false,
    cardOk: ['TOP_METRIC_PLAQUES', 'HERO_METRIC_OPEN', 'EDITORIAL_OPEN', 'SIDE_FROSTED_GLASS'],
  },
  FRONTAL_3UNIT_BRIGHT: {
    id: 'FRONTAL_3UNIT_BRIGHT',
    label: 'Frontal 3 unit penuh tepi-ke-tepi, pagi cerah',
    camera:
      'CAMERA & POV: balanced eye-level 35mm frontal architectural view capturing the identical townhouses side-by-side filling the entire width edge-to-edge (with neighbouring roofs continuing off both left and right edges), parked cars in each grass-block carport, warm glowing interiors through trapezoid windows, clean bright paving foreground, and a wide luminous morning sky occupying the upper 40% of the frame.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-wide',
    sceneKind: 'FACADE',
    refFrames: ['FACADE_HERO'],
    reference: 'rv2-N22.jpg',
    weight: 'hero',
    allowPeople: 'none',
    allowCardless: true,
    cardOk: ['SLIM_IVORY_FLOATING_BAR', 'TOP_METRIC_PLAQUES', 'EDITORIAL_OPEN', 'FLOATING_PILLS'],
  },
  FRONTAL_2UNIT_HERO: {
    id: 'FRONTAL_2UNIT_HERO',
    label: 'Frontal 2 unit flagship cerah megah',
    camera:
      'CAMERA & POV: majestic eye-level frontal 35mm view close to the terrace row, TWO grand townhouses dominating the middle of the frame while adjacent identical houses continue cleanly at both left and right edges with zero gap, blooming pink tabebuia trees along the curb, bright crisp facades and warm interior glow.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-wide',
    sceneKind: 'FACADE',
    refFrames: ['FACADE_HERO'],
    reference: 'rv2-N05.jpg',
    weight: 'hero',
    allowPeople: 'none',
    allowCardless: false,
    cardOk: ['SLIM_IVORY_FLOATING_BAR', 'BOTTOM_EMERALD_CARD', 'FLOATING_PILLS'],
  },
  THREE_QUARTER_GLOW: {
    id: 'THREE_QUARTER_GLOW',
    label: 'Close-up 3/4 fasad, garasi & jendela trapesium',
    camera:
      'CAMERA & POV: intimate architectural three-quarter view angled gently toward one hero townhouse filling 70% of the frame while the next identical unit continues tightly beside it (zero empty land); crystal-clear trapezoid glass reveals warm furnished Japandi interior and vertical teak louvers.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-left',
    sceneKind: 'FACADE',
    refFrames: ['FACADE_HERO', 'GARAGE_ENTRY'],
    reference: 'rv2-N09.jpg',
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    interiorFocus: true,
    cardOk: ['SIDE_FROSTED_GLASS', 'EDITORIAL_OPEN', 'FLOATING_PILLS', 'CORNER_BESPOKE_GRID'],
  },
  CARPORT_GARAGE_LIFE: {
    id: 'CARPORT_GARAGE_LIFE',
    label: 'Sudut 3/4 garasi dalam kayu & entrance',
    camera:
      'CAMERA & POV: vertical architectural three-quarter shot focused on the ground-floor recessed teak indoor garage bay, grass-block carport, warm wood entrance door, and slanted roofline rising above; identical units continue tightly beside it with zero empty land.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-left',
    sceneKind: 'FACADE',
    refFrames: ['GARAGE_ENTRY'],
    reference: 'rv2-N10.jpg',
    weight: 'support',
    allowPeople: 'optional',
    allowCardless: true,
    cardOk: ['CORNER_BESPOKE_GRID', 'SIDE_FROSTED_GLASS', 'FLOATING_PILLS'],
  },
  LANE_WALK_PERSPECTIVE: {
    id: 'LANE_WALK_PERSPECTIVE',
    label: 'POV pejalan kaki di dalam jalan paving & tabebuia',
    camera:
      'CAMERA & POV: immersive eye-level perspective standing INSIDE the paving-block cluster lane looking down the unbroken row of slanted-roof townhouses and pink tabebuia trees filling the entire width — ZERO empty grass field.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-wide',
    sceneKind: 'STREET',
    refFrames: ['STREET_ROW'],
    reference: 'rv2-N03.jpg',
    weight: 'support',
    allowPeople: 'optional',
    allowCardless: true,
    cardOk: ['TOP_METRIC_PLAQUES', 'EDITORIAL_OPEN', 'SIDE_FROSTED_GLASS'],
  },
  INTERIOR_LIVING_TRAPEZOID: {
    id: 'INTERIOR_LIVING_TRAPEZOID',
    label: 'Interior ruang keluarga double-height (render asli)',
    camera:
      'CAMERA & POV: Architectural Digest interior photography elevated directly from the attached architect render — preserving the exact double-height living room, tall slanted ceiling, black pendant lamps, warm teak staircase, beige linen sofas, round teak coffee tables, and bright daylight windows. Keep the right 58% of the room wide open and unobstructed.',
    rowRule:
      'STRICT ARCHITECTURAL PRESERVATION: preserve exact interior geometry, furniture placement, lighting fixtures, and natural teak/plaster materials from the attached architect render.',
    skyZone: 'interior-top',
    sceneKind: 'INTERIOR',
    refFrames: ['INTERIOR_LIVING'],
    reference: 'rv2-I09.jpg',
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    interiorFocus: true,
    cardOk: ['SIDE_FROSTED_GLASS', 'CORNER_BESPOKE_GRID', 'FLOATING_PILLS'],
  },
  INTERIOR_KITCHEN_DINING: {
    id: 'INTERIOR_KITCHEN_DINING',
    label: 'Interior dapur jati & ruang makan terang (render asli)',
    camera:
      'CAMERA & POV: Architectural Digest interior photography elevated directly from the attached kitchen/dining architect render — preserving the exact teak cabinetry, open shelves, dining table, high ceiling, and crisp natural daylight.',
    rowRule:
      'STRICT ARCHITECTURAL PRESERVATION: preserve exact kitchen/dining layout, cabinetry, ceiling height, and materials from the attached architect render.',
    skyZone: 'interior-top',
    sceneKind: 'INTERIOR',
    refFrames: ['INTERIOR_KITCHEN'],
    reference: 'rv2-I06.jpg',
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    interiorFocus: true,
    cardOk: ['SIDE_FROSTED_GLASS', 'CORNER_BESPOKE_GRID', 'FLOATING_PILLS'],
  },
  INTERIOR_BEDROOM_SUITE: {
    id: 'INTERIOR_BEDROOM_SUITE',
    label: 'Interior kamar tidur utama Japandi (render asli)',
    camera:
      'CAMERA & POV: serene luxury hotel-style bedroom photograph elevated directly from the attached architect render — preserving the exact teak wardrobe, vanity, soft neutral bedding, and bright warm morning sunlight.',
    rowRule:
      'STRICT ARCHITECTURAL PRESERVATION: preserve exact bedroom layout, teak wardrobe, and serene Japandi materials from the attached architect render.',
    skyZone: 'interior-top',
    sceneKind: 'INTERIOR',
    refFrames: ['INTERIOR_BEDROOM'],
    reference: 'rv2-I08.jpg',
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    interiorFocus: true,
    cardOk: ['SIDE_FROSTED_GLASS', 'CORNER_BESPOKE_GRID'],
  },
  INNER_COURTYARD_GARDEN: {
    id: 'INNER_COURTYARD_GARDEN',
    label: 'Taman dalam courtyard + water wall + skylight (render asli)',
    camera:
      'CAMERA & POV: tranquil tropical-Japandi architectural photograph elevated directly from the attached inner courtyard render — preserving the exact water wall, small reflecting pool, lush lawn, and bright natural skylight above.',
    rowRule:
      'STRICT ARCHITECTURAL PRESERVATION: preserve exact courtyard geometry, water wall, greenery, and skylight from the attached architect render.',
    skyZone: 'interior-top',
    sceneKind: 'INTERIOR',
    refFrames: ['TERRACE'],
    reference: 'rv2-I15.jpg',
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    interiorFocus: true,
    cardOk: ['SIDE_FROSTED_GLASS', 'CORNER_BESPOKE_GRID'],
  },
  CLUBHOUSE_POOL_RESORT: {
    id: 'CLUBHOUSE_POOL_RESORT',
    label: 'Clubhouse kolam renang & mini-golf resort (render asli)',
    camera:
      'CAMERA & POV: five-star luxury resort photograph elevated directly from the attached clubhouse/pool architect render — preserving the exact sparkling turquoise swimming pool, timber deck, sun loungers, mini-golf green, and clubhouse pavilion behind it, with bright open upper-left sky for headline.',
    rowRule:
      'STRICT ARCHITECTURAL PRESERVATION: preserve exact clubhouse building, pool geometry, loungers, and tropical green walls from the attached architect render.',
    skyZone: 'top-left',
    sceneKind: 'CLUBHOUSE',
    refFrames: ['CLUBHOUSE'],
    reference: 'rv2-NC01.jpg',
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    cardOk: ['CORNER_BESPOKE_GRID', 'SIDE_FROSTED_GLASS', 'TOP_METRIC_PLAQUES'],
  },
  GATE_BOULEVARD_EXCLUSIVE: {
    id: 'GATE_BOULEVARD_EXCLUSIVE',
    label: 'Gerbang One-Gate & kanopi boulevard eksklusif (render asli)',
    camera:
      'CAMERA & POV: prestigious architectural entrance photograph elevated directly from the attached cluster gate/boulevard render — preserving the exact gate canopy, patterned paving, security barrier, and tropical landscaping, with bright open upper sky for typography.',
    rowRule:
      'STRICT ARCHITECTURAL PRESERVATION: preserve exact gate canopy structure, paving pattern, and entrance proportions from the attached architect render.',
    skyZone: 'top-wide',
    sceneKind: 'GATE',
    refFrames: ['GATE'],
    reference: 'rv2-N37.jpg',
    weight: 'hero',
    allowPeople: 'none',
    allowCardless: true,
    cardOk: ['TOP_METRIC_PLAQUES', 'CORNER_BESPOKE_GRID', 'SLIM_IVORY_FLOATING_BAR'],
  },
  TELE_RHYTHM_ROW: {
    id: 'TELE_RHYTHM_ROW',
    label: 'Lensa tele kompresi ritme atap miring berjejer',
    camera:
      'CAMERA & POV: dramatic telephoto architectural perspective along the continuous row of identical townhouses, stacking the repeating slanted roofs, warm teak louvers, and trapezoid windows tightly edge-to-edge with bright sunlit sky above and ZERO empty land.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-wide',
    sceneKind: 'STREET',
    refFrames: ['STREET_ROW', 'FACADE_HERO'],
    reference: 'rv2-N08.jpg',
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    cardOk: ['TOP_METRIC_PLAQUES', 'SLIM_IVORY_FLOATING_BAR', 'FLOATING_PILLS'],
  },
  AERIAL_CLUSTER_OVERVIEW: {
    id: 'AERIAL_CLUSTER_OVERVIEW',
    label: 'Aerial drone bird-eye deretan cluster hijau (render asli)',
    camera:
      'CAMERA & POV: crisp elevated drone architectural overview elevated directly from the attached aerial architect render — preserving the exact repeating slanted townhouse rooflines, clean cluster paving lane, and lush green neighborhood canopy below, with generous upper sky for headline.',
    rowRule:
      'STRICT ARCHITECTURAL PRESERVATION: preserve exact cluster masterplan layout, parallel mono-pitch roof rhythm, and surrounding greenery from the attached aerial render.',
    skyZone: 'top-wide',
    sceneKind: 'STREET',
    refFrames: ['AERIAL'],
    reference: 'rv2-OT36.jpg',
    weight: 'hero',
    allowPeople: 'none',
    allowCardless: true,
    cardOk: ['HERO_METRIC_OPEN', 'TOP_METRIC_PLAQUES', 'EDITORIAL_OPEN'],
  },
  TWILIGHT_FACADE_GLOW: {
    id: 'TWILIGHT_FACADE_GLOW',
    label: 'Fasad senja blue-hour lampu interior menyala hangat (render asli)',
    camera:
      'CAMERA & POV: dramatic architectural twilight blue-hour shot elevated directly from the attached dusk facade render — preserving exact slanted roofs, dark stone ground floor, warm amber glowing trapezoid windows, soffit downlights, and indoor garage light contrasting against a deep twilight sky.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-wide',
    sceneKind: 'FACADE',
    refFrames: ['FACADE_HERO'],
    reference: 'rv2-N29.jpg',
    weight: 'hero',
    allowPeople: 'none',
    allowCardless: true,
    cardOk: ['HERO_METRIC_OPEN', 'SLIM_IVORY_FLOATING_BAR', 'ROYAL_EMERALD_MARBLE_ARCH'],
  },
  CLUBHOUSE_MINIGOLF_GARDEN: {
    id: 'CLUBHOUSE_MINIGOLF_GARDEN',
    label: 'Taman clubhouse mini-golf & area santai resort (render asli)',
    camera:
      'CAMERA & POV: serene luxury residential amenity photograph elevated directly from the attached clubhouse mini-golf garden render — preserving the exact manicured mini-golf green, lounge seating, warm garden lighting, and lush greenery with clean upper negative space.',
    rowRule:
      'STRICT ARCHITECTURAL PRESERVATION: preserve exact mini-golf green contours, paving, clubhouse terrace, and tropical greenery from the attached architect render.',
    skyZone: 'top-left',
    sceneKind: 'CLUBHOUSE',
    refFrames: ['CLUBHOUSE'],
    reference: 'rv2-N39.jpg',
    weight: 'support',
    allowPeople: 'optional',
    allowCardless: true,
    cardOk: ['SIDE_FROSTED_GLASS', 'CORNER_BESPOKE_GRID', 'TOP_METRIC_PLAQUES'],
  },
  BOULEVARD_ARCH_CANOPY: {
    id: 'BOULEVARD_ARCH_CANOPY',
    label: 'Boulevard kanopi kaca lengkung & paving simetris (render asli)',
    camera:
      'CAMERA & POV: grand symmetrical boulevard architectural photograph elevated directly from the attached arched entrance canopy render — preserving the exact curved glass-and-timber canopy, patterned star paving, and deep welcoming sightline toward the cluster.',
    rowRule:
      'STRICT ARCHITECTURAL PRESERVATION: preserve exact arched canopy structure, paving pattern, and lush boulevard framing from the attached architect render.',
    skyZone: 'top-wide',
    sceneKind: 'GATE',
    refFrames: ['GATE'],
    reference: 'rv2-OT31.jpg',
    weight: 'hero',
    allowPeople: 'none',
    allowCardless: true,
    cardOk: ['HERO_METRIC_OPEN', 'TOP_METRIC_PLAQUES', 'ROYAL_EMERALD_MARBLE_ARCH'],
  },
  INTERIOR_DINING_TEAK: {
    id: 'INTERIOR_DINING_TEAK',
    label: 'Interior ruang makan kayu jati hangat & plafon tinggi (render asli)',
    camera:
      'CAMERA & POV: Architectural Digest dining space photograph elevated directly from the attached dining architect render — preserving the exact solid teak dining table, white minimalist chairs, warm teak ceiling slats, and sunlit spacious feel.',
    rowRule:
      'STRICT ARCHITECTURAL PRESERVATION: preserve exact dining table, chairs, teak ceiling, and natural lighting from the attached architect render.',
    skyZone: 'interior-top',
    sceneKind: 'INTERIOR',
    refFrames: ['INTERIOR_KITCHEN'],
    reference: 'rv2-I16.jpg',
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    interiorFocus: true,
    cardOk: ['SIDE_FROSTED_GLASS', 'CORNER_BESPOKE_GRID', 'FLOATING_PILLS'],
  },
  GATE_NIGHT_ILLUMINATED: {
    id: 'GATE_NIGHT_ILLUMINATED',
    label: 'Gerbang One-Gate eksklusif menyala saat senja/malam (render asli)',
    camera:
      'CAMERA & POV: prestigious twilight security entrance photograph elevated directly from the attached illuminated gate canopy render — preserving the exact timber-and-steel gate canopy, glowing warm architectural uplights, security barrier, and clean dark-blue evening sky above.',
    rowRule:
      'STRICT ARCHITECTURAL PRESERVATION: preserve exact gate canopy proportions, lighting accents, and paving lane from the attached architect render.',
    skyZone: 'top-wide',
    sceneKind: 'GATE',
    refFrames: ['GATE'],
    reference: 'rv2-OT37.jpg',
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    cardOk: ['TOP_METRIC_PLAQUES', 'HERO_METRIC_OPEN', 'SLIM_IVORY_FLOATING_BAR'],
  },
};

export type CarouselLightingMoodId =
  | 'CRISP_MORNING'
  | 'GOLDEN_HOUR_WARM'
  | 'SOFT_EDITORIAL_DAYLIGHT'
  | 'TWILIGHT_BLUE_HOUR';

export interface CarouselLightingMood {
  id: CarouselLightingMoodId;
  label: string;
  directive: string;
}

export const CAROUSEL_LIGHTING_MOODS: Record<CarouselLightingMoodId, CarouselLightingMood> = {
  CRISP_MORNING: {
    id: 'CRISP_MORNING',
    label: 'Crisp Morning',
    directive:
      'LIGHTING MOOD (Crisp Morning): clear luminous morning sunlight, clean sky-blue gradient overhead, crisp natural shadows, fresh vibrant greenery and bright ivory stucco.',
  },
  GOLDEN_HOUR_WARM: {
    id: 'GOLDEN_HOUR_WARM',
    label: 'Golden Hour Warm',
    directive:
      'LIGHTING MOOD (Golden Hour): warm low-angle late-afternoon golden sunlight skimming across the teak louvers and pink tabebuia blossoms, long soft shadows, rich sunlit hospitality warmth.',
  },
  SOFT_EDITORIAL_DAYLIGHT: {
    id: 'SOFT_EDITORIAL_DAYLIGHT',
    label: 'Soft Editorial Daylight',
    directive:
      'LIGHTING MOOD (Soft Editorial Daylight): diffused Architectural Digest gallery daylight, ultra-rich teak wood grain and charcoal stone texture, zero harsh glare, serene luxury magazine clarity.',
  },
  TWILIGHT_BLUE_HOUR: {
    id: 'TWILIGHT_BLUE_HOUR',
    label: 'Twilight Blue Hour',
    directive:
      'LIGHTING MOOD (Twilight Blue Hour): prestigious dusk blue-hour sky with warm 3000K interior lights and soffit downlights glowing invitingly through the trapezoid glass windows and wood garage bay.',
  },
};

export const ALL_LIGHTING_MOOD_IDS = Object.keys(CAROUSEL_LIGHTING_MOODS) as CarouselLightingMoodId[];

export function pickCarouselLightingMood(
  seed: string,
  exclude?: Iterable<CarouselLightingMoodId>
): CarouselLightingMood {
  const excluded = new Set(exclude || []);
  const ordered = seededShuffle(ALL_LIGHTING_MOOD_IDS, `${seed}:light-mood`);
  const chosenId = ordered.find((id) => !excluded.has(id)) || ordered[0];
  return CAROUSEL_LIGHTING_MOODS[chosenId];
}

export type CarouselStoryRhythmId = 'ARRIVAL_TOUR' | 'INSIDE_OUT' | 'MACRO_TO_MICRO' | 'TWILIGHT_LUXURY';

export const ALL_STORY_RHYTHMS: CarouselStoryRhythmId[] = [
  'ARRIVAL_TOUR',
  'INSIDE_OUT',
  'MACRO_TO_MICRO',
  'TWILIGHT_LUXURY',
];

export function pickCarouselStoryRhythm(seed: string): CarouselStoryRhythmId {
  return ALL_STORY_RHYTHMS[hashStr(`${seed}:story-rhythm`) % ALL_STORY_RHYTHMS.length];
}

export type PovId = keyof typeof POVS;
export const ALL_POV_IDS = Object.keys(POVS) as PovId[];
export const HERO_POV_IDS = ALL_POV_IDS.filter((id) => POVS[id].weight === 'hero');
export const SUPPORT_POV_IDS = ALL_POV_IDS.filter((id) => POVS[id].weight === 'support');

function hashStr(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function seededShuffle<T>(items: T[], seed: string): T[] {
  return items
    .map((v, i) => ({ v, k: hashStr(`${seed}:${i}`) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.v);
}

/**
 * Pilih render arsitek asli `rv2-*.jpg` dari katalog 66 render yang paling cocok dengan POV + cluster,
 * bebas lahan kosong (`EMPTY_LAND_REFS`), memprioritaskan orientasi vertikal (`portrait: true`),
 * dan menghindari pengulangan `usedRefKeys` (dalam carousel maupun 14 hari terakhir).
 */
export function pickRv2ReferenceForPov(params: {
  povId: PovId;
  cluster: Cluster;
  usedRefKeys?: Iterable<string>;
  seed: string;
}): ArchitectRef | undefined {
  const pov = POVS[params.povId];
  if (!pov || !pov.refFrames.length) return undefined;
  const used = new Set(params.usedRefKeys || []);
  const clusterMatches = (r: ArchitectRef) => {
    if (r.cluster === 'ANY') return true;
    if (params.cluster === 'ALL') return true;
    if (r.cluster === params.cluster) return true;
    if (r.cluster === 'OsakaTokyo' && (params.cluster === 'Osaka' || params.cluster === 'Tokyo')) return true;
    return false;
  };
  const pool = ARCHITECT_REF_CATALOG.filter(
    (r) => !EMPTY_LAND_REFS.has(r.key) && r.frames.some((f) => pov.refFrames.includes(f))
  );
  if (!pool.length) return undefined;
  const clusterPool = pool.filter(clusterMatches);
  const base = clusterPool.length > 0 ? clusterPool : pool;
  const fresh = base.filter((r) => !used.has(r.key));
  const candidates = fresh.length > 0 ? fresh : base;
  const portraitFirst = candidates.filter((r) => r.portrait);
  const finalPool = portraitFirst.length > 0 ? portraitFirst : candidates;
  return seededShuffle(finalPool, `${params.seed}:rv2:${params.povId}`)[0];
}

/**
 * Pilih `count` POV yang 100% berbeda dalam satu carousel (default 5: 4 slide + 1 poster),
 * dengan keragaman kategori scene nyata (Jalan/Gerbang, Interior, Clubhouse, Fasad) — bukan tampak depan semua.
 */
export function pickCarouselPovs(params: {
  count: number;
  seed: string;
  recentCoverPovs?: string[];
  includeInterior?: boolean;
  rhythm?: CarouselStoryRhythmId;
}): PovId[] {
  const { count, seed, recentCoverPovs = [], includeInterior = true } = params;
  const rhythm = params.rhythm || pickCarouselStoryRhythm(seed);
  const heroes = seededShuffle(HERO_POV_IDS, `${seed}:hero`);
  const recentSet = new Set(recentCoverPovs.slice(-HERO_POV_IDS.length + 1));

  // Pilih cover sesuai pola ritme cerita agar 30 hari tidak monoton (Arrival / Inside-Out / Macro / Twilight)
  const preferredCoverByRhythm: Record<CarouselStoryRhythmId, PovId[]> = {
    ARRIVAL_TOUR: ['BOULEVARD_ARCH_CANOPY', 'GATE_BOULEVARD_EXCLUSIVE', 'DIAGONAL_STREET'],
    INSIDE_OUT: ['INTERIOR_LIVING_TRAPEZOID', 'INTERIOR_DINING_TEAK', 'INNER_COURTYARD_GARDEN'],
    MACRO_TO_MICRO: ['AERIAL_CLUSTER_OVERVIEW', 'DIAGONAL_STREET', 'FRONTAL_3UNIT_BRIGHT'],
    TWILIGHT_LUXURY: ['TWILIGHT_FACADE_GLOW', 'GATE_NIGHT_ILLUMINATED', 'FRONTAL_2UNIT_HERO'],
  };
  const rhythmCoverPool = seededShuffle(preferredCoverByRhythm[rhythm], `${seed}:rcover`);
  const coverPov: PovId =
    rhythmCoverPool.find((id) => POVS[id] && !recentSet.has(id)) ||
    heroes.find((id) => !recentSet.has(id)) ||
    heroes[0];

  // Closing poster selalu hero fasad agar rumah tampil megah sebagai penutup (berbeda dari cover).
  const facadeHeroes = heroes.filter((id) => POVS[id].sceneKind === 'FACADE' && id !== coverPov);
  const closingPov = facadeHeroes[0] || heroes.find((id) => id !== coverPov) || heroes[0];

  const used = new Set<PovId>([coverPov, closingPov]);
  const usedKinds = new Set<PosterSceneKind>([POVS[coverPov].sceneKind]);
  const midCount = Math.max(0, count - 2);
  const pool = seededShuffle(
    ALL_POV_IDS.filter((id) => !used.has(id)),
    `${seed}:mid`
  );

  const middle: PovId[] = [];
  // 1. Wajib sertakan minimal 1 interior asli (living / kitchen / dining / bedroom / courtyard) jika cover belum interior
  if (includeInterior && midCount > 0 && POVS[coverPov].sceneKind !== 'INTERIOR') {
    const interiorCandidates = pool.filter((id) => POVS[id].sceneKind === 'INTERIOR');
    const pick = interiorCandidates[0];
    if (pick) {
      middle.push(pick);
      used.add(pick);
      usedKinds.add('INTERIOR');
    }
  }
  // 2. Prioritaskan kategori scene yang BELUM muncul (CLUBHOUSE, GATE, STREET, FACADE, INTERIOR) agar tiap slide beda dunia visual
  for (const id of pool) {
    if (middle.length >= midCount) break;
    if (!used.has(id) && !usedKinds.has(POVS[id].sceneKind)) {
      middle.push(id);
      used.add(id);
      usedKinds.add(POVS[id].sceneKind);
    }
  }
  // 3. Lengkapi sisa slot dengan POV lain yang belum terpakai
  for (const id of pool) {
    if (middle.length >= midCount) break;
    if (!used.has(id)) {
      middle.push(id);
      used.add(id);
    }
  }

  // Susun: [cover, ...middle (interior di tengah untuk ritme luar -> fasilitas -> dalam -> closing), closing]
  if (rhythm !== 'INSIDE_OUT' && middle.length >= 2 && POVS[middle[0]].sceneKind === 'INTERIOR') {
    const [first, second, ...rest] = middle;
    return [coverPov, second, first, ...rest, closingPov].slice(0, count);
  }
  return [coverPov, ...middle, closingPov].slice(0, count);
}

/** Pilih apakah slide ini menyertakan aktivitas orang (maks 1-2 slide per carousel, hanya jika POV allowPeople='optional'). */
export function shouldIncludePeople(povId: PovId, slideIndex: number, seed: string): boolean {
  const pov = POVS[povId];
  if (!pov || pov.allowPeople !== 'optional') return false;
  return hashStr(`${seed}:ppl:${slideIndex}:${povId}`) % 2 === 0;
}
