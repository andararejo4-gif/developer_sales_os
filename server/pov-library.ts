// ============================================================================
// POV LIBRARY — Memisahkan kunci arsitektur dari variasi sudut pandang kamera.
// Arsitektur (atap miring naik ke kanan, jendela trapesium, kisi teak, garasi
// dalam, cluster berjejer rapat tanpa celah) DIKUNCI; kamera/POV dibebaskan.
// ============================================================================

export type SkyZone = 'top-wide' | 'top-left' | 'top-right' | 'interior-top';
export type PovWeight = 'hero' | 'support';
export type PeoplePolicy = 'optional' | 'none';

export interface PovDef {
  id: string;
  label: string;
  camera: string;
  rowRule: string;
  skyZone: SkyZone;
  /** Nama aset referensi yang sudah ada di project Google Flow (atau undefined untuk interior). */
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
    label: 'Diagonal jalan cluster menuju matahari (acuan 1.png)',
    camera:
      'CAMERA & POV: dynamic low-angle 35mm diagonal street perspective standing on the right foreground of the cluster lane looking diagonally leftward along the continuous row of 5 identical townhouses receding toward warm golden sunset light on the far left; the closest unit fills the right side of the frame (cropped cleanly at the right edge) with huge glowing trapezoid windows clearly showing cozy Japandi living-room furniture inside, opening a spacious clean sky pocket on the upper-left for typography.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-left',
    reference: 'ref-fasad-potret.jpg',
    weight: 'hero',
    allowPeople: 'optional',
    allowCardless: true,
    interiorFocus: true,
    cardOk: ['HERO_METRIC_OPEN', 'EDITORIAL_OPEN', 'SIDE_GLASS_STACK', 'FLOATING_PILLS'],
  },
  FRONTAL_3UNIT_BRIGHT: {
    id: 'FRONTAL_3UNIT_BRIGHT',
    label: 'Frontal 3 unit penuh tepi-ke-tepi, langit cerah (acuan peta 3 cluster)',
    camera:
      'CAMERA & POV: balanced eye-level 35mm frontal architectural view capturing THREE full identical townhouses side-by-side filling the entire width edge-to-edge (with neighbouring roofs continuing off both left and right edges), parked cars in each grass-block carport, glowing warm interiors with visible sofas and curtains through every trapezoid window, mirror-wet paving foreground, and a wide clean luminous golden-hour sky occupying the upper 45% of the frame.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-wide',
    reference: 'ref-fasad-baris.jpg',
    weight: 'hero',
    allowPeople: 'none',
    allowCardless: true,
    cardOk: ['EDITORIAL_OPEN', 'FLOATING_PILLS', 'BOTTOM_EMERALD_CARD'],
  },
  FRONTAL_2UNIT_HERO: {
    id: 'FRONTAL_2UNIT_HERO',
    label: 'Frontal 2 unit megah rendah (acuan karousel revisi)',
    camera:
      'CAMERA & POV: majestic low-angle frontal 35mm view close to the terrace row, TWO grand townhouses dominating the middle of the frame while the adjacent identical houses are cleanly cropped at both left and right edges with zero gap, pink flowering trees and warm bollard lights along the curb, rich warm interior glow through every window.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-wide',
    reference: 'ref-fasad-potret.jpg',
    weight: 'hero',
    allowPeople: 'optional',
    allowCardless: false,
    cardOk: ['BOTTOM_EMERALD_CARD', 'FLOATING_PILLS', 'EDITORIAL_OPEN'],
  },
  THREE_QUARTER_GLOW: {
    id: 'THREE_QUARTER_GLOW',
    label: 'Close-up 3/4 jendela trapesium & interior menyala',
    camera:
      'CAMERA & POV: intimate architectural three-quarter close-up (50mm) angled gently from the left-front toward one hero unit filling 70% of the frame while the next identical townhouse continues tightly to the right edge (cropped, zero empty space); crystal-clear glass reveals the warm furnished Japandi 2nd-floor living room (beige L-sofa, wooden coffee table, pendant light, sheer curtains, indoor fiddle-leaf fig) and vertical teak louvers.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-left',
    reference: 'ref-fasad-potret.jpg',
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    interiorFocus: true,
    cardOk: ['EDITORIAL_OPEN', 'SIDE_GLASS_STACK', 'FLOATING_PILLS', 'BOTTOM_EMERALD_CARD'],
  },
  CARPORT_GARAGE_LIFE: {
    id: 'CARPORT_GARAGE_LIFE',
    label: 'Sudut rendah garasi dalam kayu & carport',
    camera:
      'CAMERA & POV: low eye-level architectural shot (28mm) focused on the ground-floor indoor teak garage bay (modern SUV cleanly parked inside under warm recessed downlights), grass-block carport, warm wood-and-glass front door, and glowing 2nd-floor trapezoid window and slanted roof rising above; adjacent identical units continue tightly past both left and right edges.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-wide',
    reference: 'ref-fasad-potret.jpg',
    weight: 'support',
    allowPeople: 'optional',
    allowCardless: false,
    cardOk: ['FLOATING_PILLS', 'BOTTOM_EMERALD_CARD', 'SIDE_GLASS_STACK'],
  },
  LANE_WALK_PERSPECTIVE: {
    id: 'LANE_WALK_PERSPECTIVE',
    label: 'POV pejalan kaki menyusuri jalan paving senja',
    camera:
      'CAMERA & POV: immersive pedestrian-eye-level 35mm perspective standing on the sidewalk looking diagonally down the curved cluster paving lane; warm bollard garden lights, pink flowering trees, and the unbroken row of slanted-roof townhouses fill the right and centre receding into the golden horizon on the left, with glossy wet paving reflections.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-left',
    reference: 'ref-fasad-baris.jpg',
    weight: 'support',
    allowPeople: 'optional',
    allowCardless: true,
    cardOk: ['EDITORIAL_OPEN', 'SIDE_GLASS_STACK', 'FLOATING_PILLS'],
  },
  INTERIOR_LIVING_TRAPEZOID: {
    id: 'INTERIOR_LIVING_TRAPEZOID',
    label: 'Interior ruang keluarga Japandi + jendela trapesium',
    camera:
      'CAMERA & POV: architectural interior photography (24mm, sofa-height eye level) INSIDE the 2nd-floor Japandi modern living room of The Park Townhouse Sukoharjo: slanted high wooden teak ceiling rising to the right, iconic large black-framed slanted trapezoid glass window overlooking golden-hour tropical palm treetops outside, plush warm-beige L-shaped linen sofa, light oak coffee table, woven rug, warm minimalist floor lamp, indoor monstera plant, matte ivory stucco walls, and warm ambient sunlight streaming across wooden flooring. Calm uncluttered upper wall/ceiling zone for clean typography.',
    rowRule:
      'INTERIOR CONSISTENCY: exact architectural match to the townhouse exterior — slanted roof ceiling rising to the right with warm teak wood cladding and matching slanted trapezoid black-framed glass window.',
    skyZone: 'interior-top',
    reference: undefined,
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    interiorFocus: true,
    cardOk: ['SIDE_GLASS_STACK', 'FLOATING_PILLS', 'EDITORIAL_OPEN', 'BOTTOM_EMERALD_CARD'],
  },
  TELE_RHYTHM_ROW: {
    id: 'TELE_RHYTHM_ROW',
    label: 'Lensa tele kompresi ritme atap miring berjejer',
    camera:
      'CAMERA & POV: dramatic 85mm telephoto architectural compression along the single row of 5 identical townhouses, stacking the repeating slanted charcoal roofs, warm teak louvers, and glowing amber trapezoid windows tightly across the entire frame edge-to-edge with rich sunset sky above.',
    rowRule: ROW_CONTINUITY_RULE,
    skyZone: 'top-wide',
    reference: 'ref-fasad-baris.jpg',
    weight: 'support',
    allowPeople: 'none',
    allowCardless: true,
    cardOk: ['EDITORIAL_OPEN', 'BOTTOM_EMERALD_CARD', 'FLOATING_PILLS'],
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
 * Pilih `count` POV yang 100% berbeda dalam satu carousel (default 5: 4 slide + 1 poster).
 * - Slide 0 (cover) & Slide terakhir (poster) selalu POV `hero`.
 * - Slide tengah minimal menyertakan 1 POV dengan `interiorFocus` (furnitur / interior).
 * - Menghindari POV cover yang sudah dipakai dalam `recentCoverPovs` (hingga 12 carousel terakhir).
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
  const closingPov = heroes.find((id) => id !== coverPov) || heroes[0];

  const used = new Set<PovId>([coverPov, closingPov]);
  const midCount = Math.max(0, count - 2);
  const pool = seededShuffle(
    ALL_POV_IDS.filter((id) => !used.has(id)),
    `${seed}:mid`
  );

  const middle: PovId[] = [];
  if (includeInterior && midCount > 0) {
    const interiorCandidate = pool.find((id) => id === 'INTERIOR_LIVING_TRAPEZOID') || pool.find((id) => POVS[id].interiorFocus);
    if (interiorCandidate) {
      middle.push(interiorCandidate);
      used.add(interiorCandidate);
    }
  }
  for (const id of pool) {
    if (middle.length >= midCount) break;
    if (!used.has(id)) {
      middle.push(id);
      used.add(id);
    }
  }

  // Susun: [cover, ...middle (dengan interior di posisi ke-2/3 agar ritme terasa variatif), closing]
  if (middle.length >= 2 && middle[0] === 'INTERIOR_LIVING_TRAPEZOID') {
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
