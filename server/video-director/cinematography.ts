// Perpustakaan sinematografi untuk prompt Google Flow: komposisi frame, gerak kamera, resep cahaya.
// Aturan: SATU gerak kamera per klip, garis vertikal bangunan tegak, tanpa distorsi.

export type FrameId =
  | 'STREET_ROW'
  | 'FACADE_HERO'
  | 'GARAGE_ENTRY'
  | 'GATE'
  | 'AERIAL'
  | 'INTERIOR_LIVING'
  | 'INTERIOR_BEDROOM'
  | 'INTERIOR_KITCHEN'
  | 'DETAIL'
  | 'TERRACE'
  | 'CLUBHOUSE';

export type MoveId =
  | 'SLOW_DOLLY_IN'
  | 'PULL_BACK_REVEAL'
  | 'LATERAL_TRACK'
  | 'CRANE_UP'
  | 'AERIAL_DESCEND'
  | 'SLOW_ORBIT'
  | 'GIMBAL_WALK'
  | 'POV_WALK'
  | 'TILT_UP'
  | 'LOCKED_OFF'
  | 'MACRO_SLIDE';

export type LightId = 'GOLDEN_HOUR' | 'BLUE_HOUR' | 'SOFT_MORNING' | 'BRIGHT_INTERIOR' | 'WARM_EVENING' | 'NIGHT_AMBIENT' | 'RAIN_OVERCAST';

/** Skala shot: klip berurutan wajib beda skala supaya video terasa bergerak maju, bukan mengulang. */
export type ShotScale = 'WIDE' | 'HERO' | 'MEDIUM' | 'INTERIOR' | 'CLOSE';

/** Komposisi & lensa per jenis frame. `exterior` menentukan kunci arsitektur atau interior. */
export const FRAMES: Record<FrameId, { exterior: boolean; scale: ShotScale; text: string }> = {
  STREET_ROW: { exterior: true, scale: 'WIDE', text: 'eye-level 24mm three-quarter view along the quiet cluster lane with the continuous row of identical townhouses receding in depth, pink tabebuia branches framing the foreground, verticals perfectly straight' },
  FACADE_HERO: { exterior: true, scale: 'HERO', text: 'majestic low-angle 24mm three-quarter hero view from one metre high, the facade towering into the sky and the mono-pitch roof soaring upward, centred, verticals straight' },
  GARAGE_ENTRY: { exterior: true, scale: 'MEDIUM', text: '35mm view of the indoor wooden garage bay and the wood-and-glass entrance door of the townhouse' },
  GATE: { exterior: true, scale: 'WIDE', text: '35mm view of the one-gate cluster entrance with a calm security post and a barrier, the townhouse row behind it, no lettering anywhere' },
  AERIAL: { exterior: true, scale: 'WIDE', text: 'high aerial drone view of the townhouse rows and the tree-lined lane, all roofs rising the same direction' },
  TERRACE: { exterior: true, scale: 'MEDIUM', text: '35mm view of the front terrace and grass-block carport with a teak bench' },
  CLUBHOUSE: { exterior: true, scale: 'WIDE', text: '24mm view of the residents’ clubhouse pool and garden next to the townhouse rows' },
  INTERIOR_LIVING: { exterior: false, scale: 'INTERIOR', text: '35mm eye-level view of the double-height living room with minimalist black pendant lights and neutral sofa' },
  INTERIOR_BEDROOM: { exterior: false, scale: 'INTERIOR', text: '35mm view of the serene bedroom with vertical teak headboard panel and warm cove lighting' },
  INTERIOR_KITCHEN: { exterior: false, scale: 'INTERIOR', text: '35mm view of the high-ceiling Japandi kitchen and teak dining space' },
  DETAIL: { exterior: false, scale: 'CLOSE', text: '85mm macro detail with shallow depth of field and creamy background, materials of the same Japandi townhouse (teak, ivory stucco, black aluminium, glass)' },
};

/** Satu gerak kamera sinematik per klip (8 detik, mulus, tanpa guncangan). */
export const MOVES: Record<MoveId, string> = {
  SLOW_DOLLY_IN: 'steady dolly-in toward the subject across the whole shot, gimbal-smooth',
  PULL_BACK_REVEAL: 'steady pull-back that gradually reveals the wider scene',
  LATERAL_TRACK: 'lateral tracking shot parallel to the subject, foreground passing by to create rich parallax',
  CRANE_UP: 'crane-up rising from eye level to a high vantage point over the roofs',
  AERIAL_DESCEND: 'aerial descent from high above toward the lane',
  SLOW_ORBIT: 'quarter orbit around the subject keeping it centred',
  GIMBAL_WALK: 'smooth gimbal walkthrough moving forward at walking pace',
  POV_WALK: 'first-person point-of-view moving forward at calm walking pace, as if the viewer is coming home',
  TILT_UP: 'tilt-up from ground details to the full facade and roofline against the sky',
  LOCKED_OFF: 'locked-off tripod shot, the camera does not move; only the light, air and subject move',
  MACRO_SLIDE: 'macro slider move across the detail',
};

/**
 * Resep cahaya & grading. Kosakata diambil dari tuning cahaya poster/carousel user
 * (`server/visual-bible.ts` LIGHT_RECIPE + LUXURY LIGHTING): gradasi langit tegas, jendela amber,
 * rim light atap, paving basah, warna jenuh & tajam, "never grey, pale or muddy". Diringkas agar
 * perintah gerak kamera tetap terbaca model video.
 */
export const LIGHTS: Record<LightId, string> = {
  GOLDEN_HOUR:
    'majestic golden hour: vivid layered sky graded from deep teal-blue at the top through rose and copper to molten gold at the horizon, cloud edges rim-lit gold; low sun grazing the ivory stucco and teak, golden rim light on every roof edge, warm windows already glowing',
  BLUE_HOUR:
    'majestic blue hour: deep sapphire-teal sky with sculpted clouds and a glowing amber-rose band on the horizon; every window radiates warm amber like a lantern, teak soffit LED strips, wall-washers and garden uplights glowing, mirror-wet paving reflecting the lights',
  SOFT_MORNING:
    'luminous fresh morning: clear soft-blue sky warming to peach at the horizon, low warm sun rays through light mist, dew glistening on fresh green planting, the ivory facade bright and clean',
  BRIGHT_INTERIOR:
    'bright luxurious interior daylight: warm sunlight streaming through the tall windows, glowing teak, crisp clean whites, balanced exposure with the view outside',
  WARM_EVENING:
    'warm luxurious evening interior: pendant lights and hidden cove LEDs glowing amber, deep blue dusk visible through the windows, rich teak tones',
  NIGHT_AMBIENT:
    'elegant night: clean deep navy sky with a last glow on the horizon, warm amber windows, glowing teak soffits, wall-washers and bollard lights, mirror-wet paving reflecting every light',
  RAIN_OVERCAST:
    'cinematic soft rain: moody slate-blue sky, glossy wet surfaces mirroring warm amber window light, fine visible raindrops',
};

/** Grading yang sama untuk semua klip: warna jenuh, tajam, kontras hangat-dingin (permintaan user 2026-12-03). */
export const VIDEO_GRADE =
  'GRADE: rich saturated colours, crisp warm-cool separation, razor-sharp detail, smooth sky gradient; never grey, pale or muddy.';

/** Urutan waktu: dalam satu video waktu hanya boleh maju (pagi -> siang -> senja -> malam). */
export const LIGHT_ORDER: Record<LightId, number> = {
  SOFT_MORNING: 1,
  BRIGHT_INTERIOR: 2,
  RAIN_OVERCAST: 3,
  GOLDEN_HOUR: 3,
  BLUE_HOUR: 4,
  // Lampu interior malam hari menyala sampai larut: setara malam.
  WARM_EVENING: 5,
  NIGHT_AMBIENT: 5,
};

/** Ambience audio yang cocok per cahaya (Omni menghasilkan audio bawaan). */
export const AMBIENCE: Record<LightId, string> = {
  GOLDEN_HOUR: 'birdsong and a soft breeze',
  BLUE_HOUR: 'calm evening ambience and distant crickets',
  SOFT_MORNING: 'morning birds and quiet stillness',
  BRIGHT_INTERIOR: 'quiet room tone',
  WARM_EVENING: 'soft cosy room tone',
  NIGHT_AMBIENT: 'gentle crickets and a quiet night',
  RAIN_OVERCAST: 'soft rain on the roof',
};
