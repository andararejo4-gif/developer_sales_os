// Katalog referensi arsitek v2 (render asli dari Drive "THE PARK TOWNHOUSE", manifest
// docs/poster-engine/ref-v2/manifest.json). Di mode Bahan Flow, referensi menentukan komposisi, arsitektur
// DAN cahaya klip — prompt hanya mengatur gerak kamera & suasana. Maka setiap klip WAJIB berangkat dari salah satu
// render ini (keputusan user 2026-12-03, P-198). Tag dicek mata dari lembar kontak; render berteks besar
// (papan nama, neon, dinding logo) dan model mentah tidak dimasukkan.
import type { Cluster, HouseType } from './bible';
import type { FrameId, LightId } from './cinematography';

export type RefCluster = Cluster | 'OsakaTokyo' | 'ANY';

export interface ArchitectRef {
  key: string;
  /** Nama aset di project Flow. */
  file: string;
  cluster: RefCluster;
  /** Jenis shot yang bisa dilayani; urutan = paling cocok dulu. */
  frames: FrameId[];
  /** Cahaya render (klip mengikuti ini). */
  light: LightId;
  portrait: boolean;
  type?: HouseType;
  /** Komposisi render (EN) — dipakai sebagai FRAME di prompt agar prompt tidak melawan referensi. */
  desc: string;
}

const R = (
  key: string,
  cluster: RefCluster,
  frames: FrameId[],
  light: LightId,
  portrait: boolean,
  desc: string,
  type?: HouseType
): ArchitectRef => ({ key, file: `rv2-${key}.jpg`, cluster, frames, light, portrait, desc, ...(type ? { type } : {}) });

const HOUSE: FrameId[] = ['FACADE_HERO', 'GARAGE_ENTRY', 'TERRACE'];

export const ARCHITECT_REF_CATALOG: ArchitectRef[] = [
  // Nagoya — deretan & fasad
  R('N01', 'Nagoya', ['STREET_ROW'], 'GOLDEN_HOUR', false, 'eye-level three-quarter view along the lane of identical two-storey townhouses with pink tabebuia trees'),
  R('N03', 'Nagoya', ['STREET_ROW'], 'GOLDEN_HOUR', false, 'low three-quarter view down the paving-block lane with the townhouse row on one side'),
  R('N04', 'Nagoya', ['STREET_ROW'], 'BLUE_HOUR', false, 'eye-level view along the townhouse row, a tabebuia tree in front of the nearest house'),
  R('N08', 'Nagoya', ['STREET_ROW'], 'GOLDEN_HOUR', false, 'three-quarter view of the nearest townhouse and the long row behind it with tabebuia trees'),
  R('N18', 'Nagoya', ['STREET_ROW'], 'BLUE_HOUR', false, 'close three-quarter view of a townhouse entrance with the row receding along the lane'),
  R('N31', 'Nagoya', ['STREET_ROW'], 'GOLDEN_HOUR', false, 'wide view along the curving lane of townhouses with tabebuia trees'),
  R('N34', 'Nagoya', ['STREET_ROW'], 'BLUE_HOUR', false, 'three-quarter view along the townhouse row toward the far end of the lane'),
  R('N38', 'Nagoya', ['STREET_ROW'], 'BLUE_HOUR', true, 'vertical view down the long lane of townhouses with tabebuia trees'),
  R('N20', 'Nagoya', ['STREET_ROW', 'AERIAL'], 'GOLDEN_HOUR', false, 'slightly elevated three-quarter view along the townhouse facades and carports at dusk'),
  R('N05', 'Nagoya', ['FACADE_HERO'], 'BLUE_HOUR', false, 'frontal view of a pair of townhouses with mono-pitch roofs and indoor garages', 'DIAMOND'),
  R('N27', 'Nagoya', ['FACADE_HERO'], 'BLUE_HOUR', false, 'frontal view of the townhouse facades with indoor garages and tabebuia trees', 'DIAMOND'),
  R('N06', 'Nagoya', ['FACADE_HERO'], 'BLUE_HOUR', false, 'frontal view of the townhouse pair with tabebuia trees and indoor garages', 'GOLD'),
  R('N28', 'Nagoya', ['FACADE_HERO'], 'BLUE_HOUR', false, 'frontal view of the townhouse row with warm windows and indoor garages', 'GOLD'),
  R('N07', 'Nagoya', ['FACADE_HERO'], 'BLUE_HOUR', false, 'frontal view of the wider townhouse pair with indoor garages', 'PLATINUM'),
  R('N29', 'Nagoya', ['FACADE_HERO'], 'BLUE_HOUR', false, 'frontal view of the townhouse facades with tall slanted windows', 'PLATINUM'),
  R('N30', 'Nagoya', ['FACADE_HERO'], 'BLUE_HOUR', false, 'frontal view of the townhouse facades and carports at dusk', 'PLATINUM'),
  R('N16', 'Nagoya', ['FACADE_HERO'], 'BLUE_HOUR', false, 'frontal view of two townhouses with a small passage between them'),
  R('N22', 'Nagoya', ['FACADE_HERO'], 'BLUE_HOUR', false, 'frontal view of three townhouses with tabebuia trees and warm windows'),
  R('N24', 'Nagoya', ['FACADE_HERO', 'STREET_ROW', 'GARAGE_ENTRY'], 'BLUE_HOUR', false, 'frontal view of the townhouse row with warm windows and cars in the carports'),
  R('N09', 'Nagoya', HOUSE, 'GOLDEN_HOUR', true, 'vertical three-quarter view of one townhouse with its indoor garage, entrance and tabebuia tree'),
  R('N10', 'Nagoya', HOUSE, 'BLUE_HOUR', true, 'vertical three-quarter view of one townhouse, the garage and the wooden entrance'),
  R('N11', 'Nagoya', HOUSE, 'BLUE_HOUR', true, 'vertical view of a townhouse front with the carport and tabebuia trees'),
  R('N12', 'Nagoya', HOUSE, 'BLUE_HOUR', true, 'vertical view of a townhouse front with the garage and entrance'),
  // Nagoya — gerbang & clubhouse
  R('N13', 'Nagoya', ['GATE'], 'GOLDEN_HOUR', false, 'frontal view of the cluster gate canopy with the lane behind it'),
  R('N14', 'Nagoya', ['GATE'], 'GOLDEN_HOUR', false, 'three-quarter view of the cluster gate at sunset with open fields beside it'),
  R('N17', 'Nagoya', ['GATE'], 'BLUE_HOUR', false, 'three-quarter view of the wooden gate canopy at dusk'),
  R('N25', 'Nagoya', ['GATE'], 'NIGHT_AMBIENT', false, 'frontal view of the illuminated gate canopy at night'),
  R('N37', 'Nagoya', ['GATE'], 'BLUE_HOUR', true, 'vertical frontal view of the gate canopy with the lane behind it'),
  R('N15', 'Nagoya', ['CLUBHOUSE'], 'GOLDEN_HOUR', false, 'three-quarter view of the clubhouse building at the end of the lane at sunset'),
  R('N26', 'Nagoya', ['CLUBHOUSE'], 'SOFT_MORNING', false, 'three-quarter view of the clubhouse building in daylight'),
  R('N32', 'Nagoya', ['CLUBHOUSE'], 'SOFT_MORNING', false, 'wide view of the clubhouse and the townhouse lane in daylight'),
  R('N35', 'Nagoya', ['CLUBHOUSE'], 'BLUE_HOUR', false, 'clubhouse garden with mini-golf green and loungers at dusk'),
  R('N39', 'Nagoya', ['CLUBHOUSE'], 'BLUE_HOUR', true, 'vertical view of the clubhouse garden with mini-golf green at dusk'),
  R('NC01', 'Nagoya', ['CLUBHOUSE'], 'BLUE_HOUR', false, 'clubhouse swimming pool with the clubhouse terrace behind it at dusk'),
  // Osaka & Tokyo — rumah
  R('OT06', 'Osaka', ['STREET_ROW', 'FACADE_HERO', 'GARAGE_ENTRY'], 'GOLDEN_HOUR', false, 'eye-level view down the paving-block lane between the townhouse rows with tabebuia trees'),
  R('OT13', 'Osaka', ['STREET_ROW', 'FACADE_HERO', 'GARAGE_ENTRY'], 'GOLDEN_HOUR', false, 'view along the lane with townhouse fronts on both sides and tabebuia trees'),
  R('OT05', 'Tokyo', ['STREET_ROW', 'FACADE_HERO', 'GARAGE_ENTRY'], 'BLUE_HOUR', false, 'view along the lane with the townhouse fronts and tabebuia trees'),
  R('OT10', 'OsakaTokyo', ['GATE'], 'BLUE_HOUR', false, 'view along the entrance lane with patterned paving toward the townhouses behind the gate'),
  R('OT14', 'OsakaTokyo', ['AERIAL', 'STREET_ROW'], 'GOLDEN_HOUR', false, 'elevated view over the townhouse rows and the lane at sunset'),
  R('OT36', 'OsakaTokyo', ['AERIAL'], 'GOLDEN_HOUR', true, 'vertical aerial view over the townhouse rows and the surrounding green town'),
  // Osaka & Tokyo — gerbang & boulevard
  R('OT03', 'Osaka', ['GATE'], 'GOLDEN_HOUR', false, 'three-quarter view of the Osaka cluster gate canopy at sunset'),
  R('OT04', 'Osaka', ['GATE'], 'GOLDEN_HOUR', false, 'close view of the gate canopy with the barrier and cars entering'),
  R('OT07', 'Osaka', ['GATE'], 'BLUE_HOUR', false, 'three-quarter view of the Osaka gate canopy and the patterned paving at dusk'),
  R('OT08', 'Tokyo', ['GATE'], 'BLUE_HOUR', false, 'three-quarter view of the Tokyo gate canopy at dusk'),
  R('OT09', 'Tokyo', ['GATE'], 'BLUE_HOUR', false, 'view of the Tokyo gate canopy and the patterned paving at dusk'),
  R('OT01', 'OsakaTokyo', ['GATE'], 'GOLDEN_HOUR', false, 'view along the boulevard entrance road toward the clusters at sunset'),
  R('OT02', 'OsakaTokyo', ['GATE'], 'GOLDEN_HOUR', false, 'boulevard with the two gate canopies facing each other over patterned paving'),
  R('OT15', 'OsakaTokyo', ['GATE'], 'BLUE_HOUR', false, 'arched glass canopy over the boulevard entrance with patterned paving'),
  R('OT17', 'OsakaTokyo', ['GATE'], 'GOLDEN_HOUR', false, 'wide view under the arched entrance canopy toward the gate'),
  R('OT24', 'OsakaTokyo', ['GATE'], 'BLUE_HOUR', false, 'gate canopy with the star-patterned paving at dusk'),
  R('OT30', 'OsakaTokyo', ['GATE'], 'BLUE_HOUR', false, 'symmetrical view under the arched canopy down the boulevard'),
  R('OT31', 'OsakaTokyo', ['GATE'], 'BLUE_HOUR', true, 'vertical symmetrical view under the arched canopy down the boulevard'),
  R('OT32', 'OsakaTokyo', ['GATE'], 'BLUE_HOUR', true, 'vertical view through the arched canopy toward the lane'),
  R('OT34', 'OsakaTokyo', ['GATE'], 'BLUE_HOUR', true, 'vertical frontal view of the gate canopy at dusk'),
  R('OT37', 'OsakaTokyo', ['GATE'], 'BLUE_HOUR', true, 'vertical view of the gate canopy with a car entering'),
  // Interior (semua render interior = siang)
  R('I09', 'ANY', ['INTERIOR_LIVING', 'DETAIL'], 'BRIGHT_INTERIOR', true, 'vertical view of the double-height living room with black pendant lights, sofas and round teak tables'),
  R('I03', 'ANY', ['INTERIOR_LIVING'], 'BRIGHT_INTERIOR', false, 'wide view of the double-height living room, sofas, pendant lights and the teak staircase wall'),
  R('I06', 'ANY', ['INTERIOR_KITCHEN', 'DETAIL'], 'BRIGHT_INTERIOR', true, 'vertical view of the teak kitchen with open shelves and a high ceiling'),
  R('I01', 'ANY', ['INTERIOR_KITCHEN'], 'BRIGHT_INTERIOR', false, 'view of the L-shaped teak kitchen with open shelves'),
  R('I07', 'ANY', ['INTERIOR_KITCHEN'], 'BRIGHT_INTERIOR', true, 'vertical view of the straight kitchen wall with white and teak cabinets'),
  R('I02', 'ANY', ['INTERIOR_KITCHEN'], 'BRIGHT_INTERIOR', false, 'view of the straight kitchen wall with white and teak cabinets and a fridge'),
  R('I12', 'ANY', ['INTERIOR_KITCHEN'], 'BRIGHT_INTERIOR', true, 'vertical view of the dining corner with a teak table and white chairs'),
  R('I16', 'ANY', ['INTERIOR_KITCHEN'], 'BRIGHT_INTERIOR', true, 'vertical view of the dining space with a teak table under a teak ceiling'),
  R('I08', 'ANY', ['INTERIOR_BEDROOM', 'DETAIL'], 'BRIGHT_INTERIOR', true, 'vertical view of the bedroom with teak wardrobe, vanity and soft bedding'),
  R('I04', 'ANY', ['INTERIOR_BEDROOM'], 'BRIGHT_INTERIOR', false, 'view of the bedroom with teak wardrobe, vanity and padded headboard'),
  R('I15', 'ANY', ['TERRACE'], 'BRIGHT_INTERIOR', true, 'vertical view of the inner garden courtyard with a water wall, small pool and lawn under a skylight'),
];

const byKey = new Map(ARCHITECT_REF_CATALOG.map((r) => [r.key, r]));
export function refByFile(file: string): ArchitectRef | undefined {
  return ARCHITECT_REF_CATALOG.find((r) => r.file === file) || byKey.get(file);
}

/** Render ini menampilkan rumah dengan jelas (boleh untuk shot rumah). */
export function showsHouses(r: ArchitectRef): boolean {
  return r.frames.some((f) => f === 'FACADE_HERO' || f === 'STREET_ROW' || f === 'GARAGE_ENTRY' || f === 'AERIAL');
}
