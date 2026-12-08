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
};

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
}): PovId[] {
  const { count, seed, recentCoverPovs = [], includeInterior = true } = params;
  const heroes = seededShuffle(HERO_POV_IDS, `${seed}:hero`);
  const recentSet = new Set(recentCoverPovs.slice(-HERO_POV_IDS.length + 1));
  const coverPov = heroes.find((id) => !recentSet.has(id)) || heroes[0];
  // Closing poster selalu hero fasad agar rumah tampil megah sebagai penutup.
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
  // 1. Wajib sertakan minimal 1 interior asli (living / kitchen / bedroom / courtyard)
  if (includeInterior && midCount > 0) {
    const interiorCandidates = pool.filter((id) => POVS[id].sceneKind === 'INTERIOR');
    const pick = interiorCandidates[0];
    if (pick) {
      middle.push(pick);
      used.add(pick);
      usedKinds.add('INTERIOR');
    }
  }
  // 2. Prioritaskan kategori scene yang BELUM muncul (CLUBHOUSE, GATE, STREET, dll.) agar tiap slide beda dunia visual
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

  // Susun: [cover, ...middle (interior di tengah agar ritme luar -> dalam -> fasilitas -> closing), closing]
  if (middle.length >= 2 && POVS[middle[0]].sceneKind === 'INTERIOR') {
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
