// Metadata jujur untuk 66 render arsitektur rv2 di jalur iklan video.
// Katalog director (ref-catalog.ts) dipakai bersama jalur kalender konten, jadi
// tag longgar di sana tidak diubah. Modul ini menjadi sumber kebenaran pemilihan
// referensi iklan: jenis shot yang benar-benar tampak, cahaya render, skala kamera,
// zona kesinambungan, dan blok fidelitas arsitektur untuk prompt Flow.
import { ARCHITECT_REF_CATALOG, type ArchitectRef } from './video-director/ref-catalog';
import type { AdLight, AdShotType } from './ad-reference-resolver';

export type AdRefScale = 'wide' | 'medium' | 'close' | 'elevated' | 'aerial';

export interface AdRefMeta {
  key: string;
  /** Jenis shot yang isi gambarnya benar-benar mendukung. */
  scenes: AdShotType[];
  /** Cahaya yang tampak pada render (harus sama dengan katalog). */
  light: AdLight;
  interior: boolean;
  scale: AdRefScale;
  /** Zona/kelompok kesinambungan untuk menjaga alur cerita tetap di tempat yang sama. */
  zone: string;
  /** Blok fidelitas arsitektur (EN) yang ditempel ke prompt Flow. */
  architecture: string;
}

const NAGOYA_ROW =
  'Japandi two-storey townhouses along a paving-block lane with pink tabebuia trees; mono-pitch roofs rising low-left to high-right with charcoal fascia and teak soffits; ivory stucco facade; slanted trapezoid windows with dark frames; warm uplighting; grass-block carport with dark garage shutter; dark stone and wood entrance door.';
const NAGOYA_HOUSE =
  'One Japandi two-storey townhouse with mono-pitch roof rising low-left to high-right, charcoal fascia and teak soffit, ivory stucco facade, slanted trapezoid windows with dark frames, warm uplighting, indoor garage with dark shutter, wooden entrance door, pink tabebuia tree beside the carport on a paving-block lane.';
const NAGOYA_GATE =
  'Cluster gate canopy with dark frame and warm wood ceiling, barrier gate, patterned paving, tropical planting and the townhouse lane visible behind it.';
const NAGOYA_CLUBHOUSE =
  'Japandi clubhouse pavilion with wide mono-pitch roof, ivory walls, teak ceiling and dark frames, surrounded by lawn, tropical planting and paved terrace at the end of the townhouse lane.';
const NAGOYA_GARDEN =
  'Japandi clubhouse garden with mini-golf green, loungers, lawn, tropical planting and the clubhouse pavilion behind.';
const NAGOYA_POOL =
  'Clubhouse swimming pool with calm water, paved pool deck and the Japandi clubhouse terrace behind.';
const OT_LANE =
  'Japandi two-storey townhouses along a paving-block lane with pink tabebuia trees; mono-pitch roofs with charcoal fascia and teak soffits; ivory stucco facade; dark-framed windows; grass-block carports; dark stone and wood entrance doors.';
const OT_GATE =
  'Modern gate canopy with dark frame and warm wood ceiling, barrier gate, patterned paving, tropical planting and the townhouse lane behind it.';
const OT_ARCHED_GATE =
  'Arched glass canopy over the boulevard entrance, patterned paving, barrier gate, tropical planting and the townhouse clusters beyond.';
const INTERIOR_LIVING =
  'Double-height Japandi living room with teak staircase wall, black pendant lights, cream sofas, round teak tables, ivory walls and large windows with soft daylight.';
const INTERIOR_KITCHEN =
  'Japandi kitchen with teak cabinetry and open shelves, white and teak cabinets, high ceiling, clean ivory walls and soft daylight.';
const INTERIOR_DINING =
  'Japandi dining corner with a teak table and white chairs under a teak ceiling, clean ivory walls and soft daylight.';
const INTERIOR_BEDROOM =
  'Japandi bedroom with teak wardrobe, vanity desk, padded headboard, soft neutral bedding and warm wood floor.';
const INTERIOR_COURTYARD =
  'Inner garden courtyard with a water wall, small reflecting pool, lawn and tropical planting under a skylight.';

const M = (
  key: string,
  scenes: AdShotType[],
  light: AdLight,
  interior: boolean,
  scale: AdRefScale,
  zone: string,
  architecture: string
): AdRefMeta => ({ key, scenes, light, interior, scale, zone, architecture });

export const AD_REF_METADATA: Record<string, AdRefMeta> = Object.fromEntries(
  [
    // Nagoya — deretan & fasad
    M('N01', ['STREET_ROW'], 'GOLDEN_HOUR', false, 'wide', 'nagoya-lane', NAGOYA_ROW),
    M('N03', ['STREET_ROW'], 'GOLDEN_HOUR', false, 'wide', 'nagoya-lane', NAGOYA_ROW),
    M('N04', ['STREET_ROW'], 'BLUE_HOUR', false, 'wide', 'nagoya-lane', NAGOYA_ROW),
    M('N08', ['STREET_ROW'], 'GOLDEN_HOUR', false, 'wide', 'nagoya-lane', NAGOYA_ROW),
    M('N18', ['STREET_ROW'], 'BLUE_HOUR', false, 'close', 'nagoya-lane', NAGOYA_ROW),
    M('N31', ['STREET_ROW'], 'GOLDEN_HOUR', false, 'wide', 'nagoya-lane', NAGOYA_ROW),
    M('N34', ['STREET_ROW'], 'BLUE_HOUR', false, 'wide', 'nagoya-lane', NAGOYA_ROW),
    M('N38', ['STREET_ROW'], 'BLUE_HOUR', false, 'wide', 'nagoya-lane', NAGOYA_ROW),
    M('N20', ['STREET_ROW'], 'GOLDEN_HOUR', false, 'elevated', 'nagoya-lane', NAGOYA_ROW),
    M('N05', ['FACADE_HERO'], 'BLUE_HOUR', false, 'wide', 'nagoya-facade', NAGOYA_HOUSE),
    M('N27', ['FACADE_HERO'], 'BLUE_HOUR', false, 'wide', 'nagoya-facade', NAGOYA_HOUSE),
    M('N06', ['FACADE_HERO'], 'BLUE_HOUR', false, 'wide', 'nagoya-facade', NAGOYA_HOUSE),
    M('N28', ['FACADE_HERO'], 'BLUE_HOUR', false, 'wide', 'nagoya-facade', NAGOYA_HOUSE),
    M('N07', ['FACADE_HERO'], 'BLUE_HOUR', false, 'wide', 'nagoya-facade', NAGOYA_HOUSE),
    M('N29', ['FACADE_HERO'], 'BLUE_HOUR', false, 'wide', 'nagoya-facade', NAGOYA_HOUSE),
    M('N30', ['FACADE_HERO'], 'BLUE_HOUR', false, 'wide', 'nagoya-facade', NAGOYA_HOUSE),
    M('N16', ['FACADE_HERO'], 'BLUE_HOUR', false, 'wide', 'nagoya-facade', NAGOYA_HOUSE),
    M('N22', ['FACADE_HERO'], 'BLUE_HOUR', false, 'wide', 'nagoya-facade', NAGOYA_HOUSE),
    M('N24', ['FACADE_HERO', 'GARAGE_ENTRY'], 'BLUE_HOUR', false, 'wide', 'nagoya-facade', NAGOYA_HOUSE),
    M('N09', ['FACADE_HERO', 'GARAGE_ENTRY'], 'GOLDEN_HOUR', false, 'medium', 'nagoya-facade', NAGOYA_HOUSE),
    M('N10', ['FACADE_HERO', 'GARAGE_ENTRY'], 'BLUE_HOUR', false, 'medium', 'nagoya-facade', NAGOYA_HOUSE),
    M('N11', ['FACADE_HERO', 'GARAGE_ENTRY'], 'BLUE_HOUR', false, 'medium', 'nagoya-facade', NAGOYA_HOUSE),
    M('N12', ['FACADE_HERO', 'GARAGE_ENTRY'], 'BLUE_HOUR', false, 'medium', 'nagoya-facade', NAGOYA_HOUSE),
    // Nagoya — gerbang & clubhouse
    M('N13', ['GATE'], 'GOLDEN_HOUR', false, 'wide', 'nagoya-gate', NAGOYA_GATE),
    M('N14', ['GATE'], 'GOLDEN_HOUR', false, 'wide', 'nagoya-gate', NAGOYA_GATE),
    M('N17', ['GATE'], 'BLUE_HOUR', false, 'wide', 'nagoya-gate', NAGOYA_GATE),
    M('N25', ['GATE'], 'NIGHT_AMBIENT', false, 'wide', 'nagoya-gate', NAGOYA_GATE),
    M('N37', ['GATE'], 'BLUE_HOUR', false, 'medium', 'nagoya-gate', NAGOYA_GATE),
    M('N15', ['CLUBHOUSE'], 'GOLDEN_HOUR', false, 'wide', 'nagoya-clubhouse', NAGOYA_CLUBHOUSE),
    M('N26', ['CLUBHOUSE'], 'SOFT_MORNING', false, 'wide', 'nagoya-clubhouse', NAGOYA_CLUBHOUSE),
    M('N32', ['CLUBHOUSE'], 'SOFT_MORNING', false, 'wide', 'nagoya-clubhouse', NAGOYA_CLUBHOUSE),
    M('N35', ['CLUBHOUSE'], 'BLUE_HOUR', false, 'wide', 'nagoya-clubhouse', NAGOYA_GARDEN),
    M('N39', ['CLUBHOUSE'], 'BLUE_HOUR', false, 'medium', 'nagoya-clubhouse', NAGOYA_GARDEN),
    M('NC01', ['CLUBHOUSE'], 'BLUE_HOUR', false, 'wide', 'nagoya-clubhouse', NAGOYA_POOL),
    // Osaka & Tokyo — rumah, gerbang, boulevard, aerial
    M('OT06', ['STREET_ROW'], 'GOLDEN_HOUR', false, 'wide', 'osaka-lane', OT_LANE),
    M('OT13', ['STREET_ROW'], 'GOLDEN_HOUR', false, 'wide', 'osaka-lane', OT_LANE),
    M('OT05', ['STREET_ROW'], 'BLUE_HOUR', false, 'wide', 'tokyo-lane', OT_LANE),
    M('OT14', ['AERIAL'], 'GOLDEN_HOUR', false, 'aerial', 'osaka-tokyo-aerial', OT_LANE),
    M('OT36', ['AERIAL'], 'GOLDEN_HOUR', false, 'aerial', 'osaka-tokyo-aerial', OT_LANE),
    M('OT10', ['GATE'], 'BLUE_HOUR', false, 'wide', 'osaka-gate', OT_GATE),
    M('OT03', ['GATE'], 'GOLDEN_HOUR', false, 'wide', 'osaka-gate', OT_GATE),
    M('OT04', ['GATE'], 'GOLDEN_HOUR', false, 'close', 'osaka-gate', OT_GATE),
    M('OT07', ['GATE'], 'BLUE_HOUR', false, 'wide', 'osaka-gate', OT_GATE),
    M('OT08', ['GATE'], 'BLUE_HOUR', false, 'wide', 'tokyo-gate', OT_GATE),
    M('OT09', ['GATE'], 'BLUE_HOUR', false, 'wide', 'tokyo-gate', OT_GATE),
    M('OT01', ['GATE'], 'GOLDEN_HOUR', false, 'wide', 'osaka-tokyo-boulevard', OT_GATE),
    M('OT02', ['GATE'], 'GOLDEN_HOUR', false, 'wide', 'osaka-tokyo-boulevard', OT_GATE),
    M('OT15', ['GATE'], 'BLUE_HOUR', false, 'wide', 'osaka-tokyo-boulevard', OT_ARCHED_GATE),
    M('OT17', ['GATE'], 'GOLDEN_HOUR', false, 'wide', 'osaka-tokyo-boulevard', OT_ARCHED_GATE),
    M('OT24', ['GATE'], 'BLUE_HOUR', false, 'wide', 'osaka-tokyo-boulevard', OT_ARCHED_GATE),
    M('OT30', ['GATE'], 'BLUE_HOUR', false, 'wide', 'osaka-tokyo-boulevard', OT_ARCHED_GATE),
    M('OT31', ['GATE'], 'BLUE_HOUR', false, 'medium', 'osaka-tokyo-boulevard', OT_ARCHED_GATE),
    M('OT32', ['GATE'], 'BLUE_HOUR', false, 'medium', 'osaka-tokyo-boulevard', OT_ARCHED_GATE),
    M('OT34', ['GATE'], 'BLUE_HOUR', false, 'medium', 'osaka-tokyo-boulevard', OT_ARCHED_GATE),
    M('OT37', ['GATE'], 'BLUE_HOUR', false, 'medium', 'osaka-tokyo-boulevard', OT_ARCHED_GATE),
    // Interior (semua render interior = siang)
    M('I09', ['INTERIOR_LIVING'], 'BRIGHT_INTERIOR', true, 'medium', 'interior-living', INTERIOR_LIVING),
    M('I03', ['INTERIOR_LIVING'], 'BRIGHT_INTERIOR', true, 'wide', 'interior-living', INTERIOR_LIVING),
    M('I06', ['INTERIOR_KITCHEN'], 'BRIGHT_INTERIOR', true, 'medium', 'interior-kitchen', INTERIOR_KITCHEN),
    M('I01', ['INTERIOR_KITCHEN'], 'BRIGHT_INTERIOR', true, 'wide', 'interior-kitchen', INTERIOR_KITCHEN),
    M('I07', ['INTERIOR_KITCHEN'], 'BRIGHT_INTERIOR', true, 'medium', 'interior-kitchen', INTERIOR_KITCHEN),
    M('I02', ['INTERIOR_KITCHEN'], 'BRIGHT_INTERIOR', true, 'wide', 'interior-kitchen', INTERIOR_KITCHEN),
    M('I12', ['INTERIOR_KITCHEN'], 'BRIGHT_INTERIOR', true, 'medium', 'interior-kitchen', INTERIOR_DINING),
    M('I16', ['INTERIOR_KITCHEN'], 'BRIGHT_INTERIOR', true, 'medium', 'interior-kitchen', INTERIOR_DINING),
    M('I08', ['INTERIOR_BEDROOM'], 'BRIGHT_INTERIOR', true, 'medium', 'interior-bedroom', INTERIOR_BEDROOM),
    M('I04', ['INTERIOR_BEDROOM'], 'BRIGHT_INTERIOR', true, 'wide', 'interior-bedroom', INTERIOR_BEDROOM),
    M('I15', ['TERRACE'], 'BRIGHT_INTERIOR', true, 'medium', 'interior-courtyard', INTERIOR_COURTYARD),
  ].map(meta => [meta.key, meta])
);

export function adRefMeta(key: string): AdRefMeta | undefined {
  return AD_REF_METADATA[key];
}

/** Semua key katalog harus punya metadata jujur; dipakai tes dan validasi runtime. */
export function missingAdRefMetadata(catalog: ArchitectRef[] = ARCHITECT_REF_CATALOG): string[] {
  return catalog.filter(ref => !AD_REF_METADATA[ref.key]).map(ref => ref.key);
}
