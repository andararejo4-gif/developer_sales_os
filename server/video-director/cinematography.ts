// Perpustakaan sinematografi untuk prompt Google Flow: komposisi frame, gerak kamera, resep cahaya.
// Aturan: SATU gerak kamera per klip, garis vertikal bangunan tegak, tanpa distorsi.
import { VIDEO_INTERIOR_LOCK } from './bible';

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

/** Komposisi & lensa per jenis frame. `exterior` menentukan kunci arsitektur atau interior. */
export const FRAMES: Record<FrameId, { exterior: boolean; text: string }> = {
  STREET_ROW: { exterior: true, text: 'eye-level 24mm view along the quiet cluster lane with the continuous row of identical townhouses, verticals perfectly straight' },
  FACADE_HERO: { exterior: true, text: 'low-angle 24mm hero view of one townhouse facade filling the frame, majestic and symmetrical, verticals straight' },
  GARAGE_ENTRY: { exterior: true, text: '35mm view of the indoor wooden garage bay and the wood-and-glass entrance door of the townhouse' },
  GATE: { exterior: true, text: '35mm view of the one-gate cluster entrance with a calm security post and a barrier, the townhouse row behind it, no lettering anywhere' },
  AERIAL: { exterior: true, text: 'high aerial drone view of the townhouse rows and the tree-lined lane, all roofs rising the same direction' },
  TERRACE: { exterior: true, text: '35mm view of the front terrace and grass-block carport with a teak bench' },
  CLUBHOUSE: { exterior: true, text: '24mm view of the residents’ clubhouse pool and garden next to the townhouse rows' },
  INTERIOR_LIVING: { exterior: false, text: `35mm view of the double-height living room. ${VIDEO_INTERIOR_LOCK}` },
  INTERIOR_BEDROOM: { exterior: false, text: `35mm view of the upstairs bedroom with the large slanted trapezoid window. ${VIDEO_INTERIOR_LOCK}` },
  INTERIOR_KITCHEN: { exterior: false, text: `35mm view of the open kitchen and teak dining table. ${VIDEO_INTERIOR_LOCK}` },
  DETAIL: { exterior: false, text: '85mm macro detail with shallow depth of field and creamy background, materials of the same Japandi townhouse (teak, ivory stucco, black aluminium, glass)' },
};

/** Satu gerak kamera sinematik per klip (8 detik, mulus, tanpa guncangan). */
export const MOVES: Record<MoveId, string> = {
  SLOW_DOLLY_IN: 'slow continuous dolly-in toward the subject over the whole shot, gimbal-smooth',
  PULL_BACK_REVEAL: 'slow pull-back that gradually reveals the wider scene',
  LATERAL_TRACK: 'slow lateral tracking shot parallel to the subject creating gentle parallax',
  CRANE_UP: 'slow crane-up rising from eye level to a high vantage point',
  AERIAL_DESCEND: 'slow aerial descent from high above toward the lane',
  SLOW_ORBIT: 'slow quarter orbit around the subject keeping it centred',
  GIMBAL_WALK: 'smooth gimbal walkthrough moving forward at walking pace',
  POV_WALK: 'first-person point-of-view moving forward at calm walking pace, as if the viewer is coming home',
  TILT_UP: 'slow tilt-up from ground details to the full facade and roofline',
  LOCKED_OFF: 'locked-off tripod shot, the camera does not move; only the light, air and subject move',
  MACRO_SLIDE: 'slow macro slider move across the detail',
};

/** Resep cahaya & grading. */
export const LIGHTS: Record<LightId, string> = {
  GOLDEN_HOUR: 'late golden-hour backlight, warm low sun grazing the teak and ivory surfaces, long soft shadows, gentle haze',
  BLUE_HOUR: 'blue hour twilight, deep blue sky balanced with warm amber light glowing from every window, the hero exterior look',
  SOFT_MORNING: 'soft fresh morning light, low warm sun through light mist, airy and calm',
  BRIGHT_INTERIOR: 'bright and airy interior daylight balanced with the outside view, natural white balance, no blown windows',
  WARM_EVENING: 'warm evening interior lamps and pendant light, cosy amber tones, soft contrast',
  NIGHT_AMBIENT: 'quiet night, warm street lamps and window glow, clean dark sky, calm low contrast',
  RAIN_OVERCAST: 'soft overcast rain, wet reflective surfaces, gentle raindrops, muted cool tones with warm interior glow',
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
