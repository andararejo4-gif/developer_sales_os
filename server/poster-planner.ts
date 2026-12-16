// =====================================================================
// POSTER PLANNER - merencanakan gambar satu slot (banner tunggal / carousel).
// LLM lebih dulu; bila gagal atau lambat, jatuh ke rancangan deterministik dari bank
// yang sama sehingga konten terjadwal tetap tersedia tepat waktu.
// =====================================================================

import { DENAH_FACTS, isHarshHook, type UnitType } from './visual-bible';
import {
  ARCHITECTURE_LOCK,
  NO_PEOPLE_CLAUSE,
  OPTIONAL_PEOPLE_CLAUSE,
  POVS,
  pickCarouselPovs,
  pickRv2ReferenceForPov,
  shouldIncludePeople,
  type PovId,
} from './pov-library';
import {
  buildCardPromptBlock,
  pickCardStyleForSlide,
  pickLogoForSlide,
  type CardStyleId,
  type LogoPosition,
  type LogoStyle,
} from './card-library';
import {
  EXAMPLE_HEADS,
  MOFU_COVERS,
  POSTER_HOOKS,
  PROOFS,
  TOFU_STORIES,
  type Lines,
  type Point,
} from './poster-copy';
import {
  BARS,
  EXACT_HOUSES,
  FACTS,
  FOOTERS,
  HERMES_MAX_PROMPT,
  ICONS,
  LAYOUTS,
  LIGHT_MATERIAL_IDS,
  LIGHT_THEME_IDS,
  LUXURY_LIGHT,
  MASTER_HEAD,
  MASTER_TAIL,
  MATERIALS,
  ORNAMENTS,
  PANELS,
  RIBBONS,
  SKY_SUFFIX,
  THEMES,
  TYPO_RULE,
  askWriter,
  barText,
  checkBrief,
  compileBannerPrompt,
  expectedTexts,
  requestBrief,
  signatureOf,
  type CardSignature,
  type PosterBrief,
  type PosterConcept,
  type PosterSceneKind,
} from './poster-engine';

export const POSTER_MODEL = 'Nano Banana 3';
/** Aset yang sudah ada di project Google Flow (akun acc1). */
export const POSTER_REFERENCE = 'ref-fasad-potret.jpg';
/** Flat 5 lembar: 4 slide carousel + 1 poster penutup di akhir. */
export const CAROUSEL_SLIDES = 5;

export interface RenderMeta {
  model: string;
  reference?: string;
  /** Kunci render rv2 (mis. N01, I09, NC01) untuk anti-repeat 14 hari. */
  refKey?: string;
  sceneKind?: PosterSceneKind;
  logoPosition?: LogoPosition;
  logoStyle?: LogoStyle;
  allowSkyStretch?: boolean;
  layout: 'banner' | 'cover' | 'content' | 'denah';
  unitType?: UnitType;
  pov?: PovId;
  cardStyle?: CardStyleId;
  expected: string[];
  signature?: CardSignature;
  /** Judul slide, dicatat agar tidak terulang. */
  headline: string;
  attempt: number;
}

export interface PlannedImage {
  prompt: string;
  kicker: string;
  headline: string;
  subheadline: string;
  meta: RenderMeta;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Urutan deterministik dari daftar, berbeda untuk tiap seed. */
function shuffled<T>(list: T[], seed: string): T[] {
  return list
    .map((v, i) => ({ v, k: hash(`${seed}:${i}`) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.v);
}

const keyOf = (l: Lines) => `${l[0]} ${l[1]}`.toLowerCase();

/**
 * Pilih judul yang belum dipakai SE mana pun (`used`: lama -> baru, 14 hari).
 * Bila bank habis, pakai yang paling lama tidak muncul.
 */
function chooseLines(list: Lines[], used: string[], seed: string): Lines {
  const order = shuffled(list, seed);
  return order.find((l) => !used.includes(keyOf(l))) || [...order].sort((a, b) => used.lastIndexOf(keyOf(a)) - used.lastIndexOf(keyOf(b)))[0];
}

function storyFor(concept: PosterConcept) {
  const about = `${concept.pillarLabel} ${concept.pillarFocus}`;
  const list = Object.values(TOFU_STORIES);
  return list.find((x) => x.match.test(concept.pillarLabel)) || list.find((x) => x.match.test(about)) || TOFU_STORIES.ARSITEKTUR;
}

const inScope = (scope: string, concept: PosterConcept) => scope === 'ALL' || scope === concept.cluster;

/** Rancangan tanpa LLM: selalu lolos checkBrief; aturan "jangan mirip" dilonggarkan bertahap bila buntu. */
export function fallbackBrief(concept: PosterConcept, recent: CardSignature[], used: string[], seed: string): PosterBrief {
  const pillar = storyFor(concept);
  const factPool = [...new Set([...pillar.facts, ...shuffled(Object.keys(FACTS), `${seed}:f`)])].filter((id) => inScope(FACTS[id].scope, concept));
  const ribbon = inScope(RIBBONS[pillar.ribbon].scope, concept) ? pillar.ribbon : 'JAPANDI_SKH';
  const [hook1, hook2] = chooseLines(POSTER_HOOKS, used, `${seed}:h`);
  const bars = concept.stage === 'BOFU' ? ['PRICE'] : shuffled(BARS.filter((b) => b !== 'PRICE'), `${seed}:b`);
  // Hook bank sudah diperiksa terpisah (dan dijaga `used`), jadi di sini hanya desain card yang diuji.
  const design = recent.map((r) => ({ ...r, hook: '' }));
  for (const keep of [design, design.slice(-1), []]) {
    for (let i = 0; i < 400; i++) {
      const s = `${seed}:${i}`;
      const pick = (list: object, k: string) => shuffled(Object.keys(list), `${s}:${k}`)[0];
      // Prioritas Putih-Cerah Megah (80% terang, 20% senja/blue hour sebagai variasi).
      const preferLight = hash(`${s}:lt`) % 5 !== 0;
      const themePool = preferLight ? [...LIGHT_THEME_IDS.filter((t) => t !== 'AIRY_INTERIOR_SUNLIGHT')] : Object.keys(THEMES);
      const matPool = preferLight ? [...LIGHT_MATERIAL_IDS] : Object.keys(MATERIALS);
      const layout = pick(LAYOUTS, 'l');
      const bar = bars[i % bars.length];
      const facts = factPool.filter((id) => !(bar === 'PLACE' && id.startsWith('LOK_')));
      const brief: PosterBrief = {
        theme: shuffled(themePool, `${s}:t`)[0],
        hook1: 'Pulang',
        hook2: 'Lalu Tenang',
        ribbon,
        panel: pick(PANELS, 'p'),
        icon: pick(ICONS, 'i'),
        material: shuffled(matPool, `${s}:m`)[0],
        ornament: pick(ORNAMENTS, 'o'),
        layout,
        factIds: facts.slice(0, LAYOUTS[layout].count),
        bar,
        footer: pick(FOOTERS, 'r'),
      };
      if (checkBrief(brief, concept, keep).length === 0) return { ...brief, hook1, hook2 };
    }
  }
  throw new Error('rancangan cadangan tidak ditemukan');
}

/** Brief dari LLM dengan batas waktu; gagal/lambat = cadangan. */
async function briefFor(concept: PosterConcept, recent: CardSignature[], used: string[], seed: string, budgetMs: number): Promise<PosterBrief> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const brief = await Promise.race([
      requestBrief(concept, recent).then((r) => r.brief),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`LLM melewati ${Math.round(budgetMs / 1000)} detik`)), budgetMs);
      }),
    ]);
    if (!used.includes(keyOf([brief.hook1, brief.hook2]))) return brief;
    const [hook1, hook2] = chooseLines(POSTER_HOOKS, used, `${seed}:h`);
    return { ...brief, hook1, hook2 };
  } catch (err) {
    console.warn('[poster-planner] pakai rancangan cadangan:', err instanceof Error ? err.message : String(err));
    return fallbackBrief(concept, recent, used, seed);
  } finally {
    clearTimeout(timer);
  }
}

/** Hitung teks yang benar-benar diminta pada prompt `buildCardPromptBlock` untuk `bannerImage`. */
function expectedBannerTexts(b: PosterBrief, concept: PosterConcept, cardId: CardStyleId): string[] {
  const bar = barText(b.bar, concept.cluster);
  const hasPoints = b.factIds.length > 0;
  const includeSubline = cardId !== 'SIDE_GLASS_STACK' && !(cardId === 'FLOATING_PILLS' && hasPoints) && !(cardId === 'TOP_METRIC_PLAQUES' && hasPoints);
  const includePoints = cardId !== 'HERO_METRIC_OPEN';
  const includeBar =
    Boolean(bar) &&
    (cardId === 'BOTTOM_EMERALD_CARD' ||
      cardId === 'HERO_METRIC_OPEN' ||
      cardId === 'SLIM_IVORY_FLOATING_BAR' ||
      cardId === 'CORNER_BESPOKE_GRID');
  const includeFooter =
    !(cardId === 'EDITORIAL_OPEN' && hasPoints) && !(cardId === 'CORNER_BESPOKE_GRID' && includeBar);
  return [
    b.hook1,
    b.hook2,
    ...(includeSubline ? [RIBBONS[b.ribbon].text] : []),
    ...(includePoints ? b.factIds.flatMap((id) => [FACTS[id].title, FACTS[id].sub]) : []),
    ...(includeBar && bar ? [bar.small, bar.big] : []),
    ...(includeFooter ? [FOOTERS[b.footer]] : []),
  ];
}

interface SlideVisualOpts {
  cluster: PosterConcept['cluster'];
  seed: string;
  slideIndex: number;
  totalSlides: number;
  usedRefKeys?: Set<string>;
  usedLogoCombos?: Set<string>;
}

const isDarkThemeId = (themeId: string) => !(LIGHT_THEME_IDS as readonly string[]).includes(themeId);

const INTERIOR_ONLY_HOOK_RE = /\b(dapur|meja makan|ruang keluarga|ruang tamu|kamar|di dalam)\b/i;

function logoSafeZoneClause(pos: LogoPosition): string {
  if (pos === 'top-left') {
    return 'LOGO SAFE ZONE: keep the top-left corner (top 14% height, left 42% width) 100% empty clean sky/background with ZERO text; start the headline lower (below top 15% of frame) or right-aligned so the logo never overlaps text.';
  }
  if (pos === 'top-right') {
    return 'LOGO SAFE ZONE: keep the top-right corner (top 14% height, right 42% width) 100% empty clean sky/background with ZERO text; start the headline lower (below top 15% of frame) or left-aligned so the logo never overlaps text.';
  }
  return 'LOGO SAFE ZONE: keep the top-center strip (top 14% height, middle 46% width) 100% empty clean sky/background with ZERO text; start the headline cleanly below top 15% of frame.';
}

function fitHookToScene(brief: PosterBrief, sceneKind: PosterSceneKind, seed: string): PosterBrief {
  const joined = `${brief.hook1} ${brief.hook2}`;
  if (sceneKind !== 'INTERIOR' && INTERIOR_ONLY_HOOK_RE.test(joined)) {
    const safeHooks = POSTER_HOOKS.filter((h) => !INTERIOR_ONLY_HOOK_RE.test(`${h[0]} ${h[1]}`));
    const [hook1, hook2] = chooseLines(safeHooks.length ? safeHooks : POSTER_HOOKS, [], `${seed}:sceneHook`);
    return { ...brief, hook1, hook2 };
  }
  return brief;
}

function bannerImage(
  brief: PosterBrief,
  concept: PosterConcept,
  povId?: PovId,
  cardStyleOverride?: CardStyleId,
  opts?: SlideVisualOpts
): PlannedImage {
  const activePovId: PovId = povId || 'FRONTAL_2UNIT_HERO';
  const pov = POVS[activePovId];
  const sceneBrief = fitHookToScene(brief, pov.sceneKind, opts?.seed || `${concept.cluster}:${brief.hook1}`);
  const cardId: CardStyleId = cardStyleOverride || (pov.allowCardless ? 'SLIM_IVORY_FLOATING_BAR' : 'SLIM_IVORY_FLOATING_BAR');
  const rv2 = pickRv2ReferenceForPov({
    povId: activePovId,
    cluster: concept.cluster,
    usedRefKeys: opts?.usedRefKeys,
    seed: opts?.seed || `${concept.cluster}:${sceneBrief.hook1}`,
  });
  if (rv2 && opts?.usedRefKeys) opts.usedRefKeys.add(rv2.key);
  const refFile = rv2?.file || pov.reference;
  const useRef = process.env.FLOW_USE_REFERENCE === 'true' && Boolean(refFile);
  const themeId = pov.sceneKind === 'INTERIOR' ? 'AIRY_INTERIOR_SUNLIGHT' : sceneBrief.theme;
  const theme = THEMES[themeId] || THEMES.GOLDEN_MORNING_LUXURY;
  const logoChoice = pickLogoForSlide({
    cardId,
    pov,
    slideIndex: opts?.slideIndex ?? 4,
    totalSlides: opts?.totalSlides ?? 5,
    isDarkTheme: isDarkThemeId(themeId),
    usedCombos: opts?.usedLogoCombos,
  });
  const prompt = finish([
    MASTER_HEAD,
    'Format: Instagram closing marketing poster, vertical 3:4.',
    useRef && rv2
      ? `STRICT ARCHITECTURAL PRESERVATION: elevated directly from the attached architect render (${rv2.desc}). Preserve exact building geometry, roof pitch, openings, proportions, and materials.`
      : useRef
        ? EXACT_HOUSES
        : '',
    pov.sceneKind === 'FACADE' || pov.sceneKind === 'STREET' ? ARCHITECTURE_LOCK : '',
    pov.camera,
    pov.rowRule,
    NO_PEOPLE_CLAUSE,
    theme.scene + (pov.sceneKind === 'INTERIOR' ? '' : SKY_SUFFIX),
    isDarkThemeId(themeId) ? LUXURY_LIGHT : '',
    MASTER_TAIL,
    TYPO_RULE,
    logoSafeZoneClause(logoChoice.logoPosition),
    ...buildCardPromptBlock({
      cardId,
      pov,
      headline1: sceneBrief.hook1,
      headline2: sceneBrief.hook2,
      subline: RIBBONS[sceneBrief.ribbon].text,
      inkRule: theme.ink,
      materialDesc: MATERIALS[sceneBrief.material],
      panelShapeDesc: PANELS[sceneBrief.panel],
      iconStyleDesc: ICONS[sceneBrief.icon],
      ornamentDesc: ORNAMENTS[sceneBrief.ornament],
      points: sceneBrief.factIds.map((id) => ({
        icon: FACTS[id].icon,
        title: FACTS[id].title,
        sub: FACTS[id].sub,
      })),
      goldBar: barText(sceneBrief.bar, concept.cluster),
      footerText: FOOTERS[sceneBrief.footer],
    }),
  ].filter(Boolean));
  return {
    prompt,
    kicker: '',
    headline: `${sceneBrief.hook1} ${sceneBrief.hook2}`,
    subheadline: RIBBONS[sceneBrief.ribbon].text,
    meta: {
      model: POSTER_MODEL,
      reference: useRef ? refFile : undefined,
      refKey: rv2?.key,
      sceneKind: pov.sceneKind,
      logoPosition: logoChoice.logoPosition,
      logoStyle: logoChoice.logoStyle,
      layout: 'banner',
      pov: activePovId,
      cardStyle: cardId,
      expected: expectedBannerTexts(sceneBrief, concept, cardId),
      signature: { ...signatureOf(sceneBrief), pov: activePovId, cardStyle: cardId },
      headline: `${sceneBrief.hook1} ${sceneBrief.hook2}`,
      attempt: 0,
    },
  };
}

export interface PlanInput {
  concept: PosterConcept;
  /** Tanda tangan desain terakhir (lama -> baru), semua SE. */
  recent: CardSignature[];
  /** Judul yang sudah dipakai 14 hari terakhir (lama -> baru), semua SE. */
  used: string[];
  /** Kunci render rv2 yang sudah dipakai 14 hari terakhir (anti-repeat visual). */
  recentRefKeys?: string[];
  seed: string;
  budgetMs: number;
}

export async function planBanner(p: PlanInput): Promise<PlannedImage[]> {
  const brief = await briefFor(p.concept, p.recent, p.used, p.seed, p.budgetMs);
  const usedRefKeys = new Set(p.recentRefKeys || []);
  const bannerPovs: PovId[] = ['FRONTAL_2UNIT_HERO', 'FRONTAL_3UNIT_BRIGHT', 'DIAGONAL_STREET', 'GATE_BOULEVARD_EXCLUSIVE'];
  const povId = shuffled(bannerPovs, `${p.seed}:singlePov`)[0];
  const cardId = pickCardStyleForSlide({
    pov: POVS[povId],
    role: 'banner',
    usedCardsInCarousel: new Set<CardStyleId>(),
    seedIndex: hash(`${p.seed}:singleCard`),
  });
  return [
    bannerImage(brief, p.concept, povId, cardId, {
      cluster: p.concept.cluster,
      seed: p.seed,
      slideIndex: 0,
      totalSlides: 1,
      usedRefKeys,
      usedLogoCombos: new Set<string>(),
    }),
  ];
}

// --------------------------------------------------------------------- carousel (Flat 5 slides: 4 carousel + 1 poster)

const SWIPE = 'GESER UNTUK SELENGKAPNYA';
const PANEL_KEYS = Object.keys(PANELS);
const MATERIAL_KEYS = Object.keys(MATERIALS);
const ICON_KEYS = Object.keys(ICONS);
const ORNAMENT_KEYS = Object.keys(ORNAMENTS);

function rotateBriefForSlide(brief: PosterBrief, slideIndex: number): PosterBrief {
  if (slideIndex === 0) return brief;
  return {
    ...brief,
    panel: PANEL_KEYS[(PANEL_KEYS.indexOf(brief.panel) + slideIndex) % PANEL_KEYS.length],
    material: MATERIAL_KEYS[(MATERIAL_KEYS.indexOf(brief.material) + slideIndex) % MATERIAL_KEYS.length],
    icon: ICON_KEYS[(ICON_KEYS.indexOf(brief.icon) + slideIndex) % ICON_KEYS.length],
    ornament: ORNAMENT_KEYS[(ORNAMENT_KEYS.indexOf(brief.ornament) + slideIndex) % ORNAMENT_KEYS.length],
  };
}

function sceneForPov(brief: PosterBrief, povId: PovId, includePeople: boolean, rv2Desc?: string, useRef?: boolean): string[] {
  const pov = POVS[povId];
  const isInterior = pov.sceneKind === 'INTERIOR';
  const isFacadeOrStreet = pov.sceneKind === 'FACADE' || pov.sceneKind === 'STREET';
  const themeId = isInterior ? 'AIRY_INTERIOR_SUNLIGHT' : brief.theme;
  const theme = THEMES[themeId] || THEMES.GOLDEN_MORNING_LUXURY;
  const lines = [
    MASTER_HEAD,
    'Format: Instagram carousel slide, vertical 3:4.',
    useRef && rv2Desc
      ? `STRICT ARCHITECTURAL PRESERVATION: elevated directly from the attached architect render (${rv2Desc}). Preserve exact building/room geometry, proportions, openings, and materials.`
      : useRef
        ? EXACT_HOUSES
        : '',
    isFacadeOrStreet ? ARCHITECTURE_LOCK : '',
    pov.camera,
    pov.rowRule,
    includePeople ? OPTIONAL_PEOPLE_CLAUSE : NO_PEOPLE_CLAUSE,
    theme.scene + (isInterior ? '' : SKY_SUFFIX),
    isDarkThemeId(themeId) ? LUXURY_LIGHT : '',
    MASTER_TAIL,
  ];
  return lines.filter(Boolean);
}

function finish(lines: string[]): string {
  const prompt = lines.join('\n');
  if (prompt.length > HERMES_MAX_PROMPT) throw new Error(`Prompt slide ${prompt.length} karakter, batas ${HERMES_MAX_PROMPT}`);
  return prompt;
}

function slide(
  prompt: string[],
  head: Lines,
  sub: string,
  meta: Pick<RenderMeta, 'layout' | 'expected' | 'unitType' | 'pov' | 'cardStyle' | 'signature' | 'refKey' | 'sceneKind' | 'logoPosition' | 'logoStyle' | 'reference'>
): PlannedImage {
  const headline = `${head[0]} ${head[1]}`;
  return {
    prompt: finish(prompt),
    kicker: '',
    headline,
    subheadline: sub,
    meta: {
      model: POSTER_MODEL,
      headline,
      attempt: 0,
      ...meta,
    },
  };
}

function resolveSlideAssets(povId: PovId, cardId: CardStyleId, brief: PosterBrief, opts: SlideVisualOpts) {
  const pov = POVS[povId];
  const rv2 = pickRv2ReferenceForPov({
    povId,
    cluster: opts.cluster,
    usedRefKeys: opts.usedRefKeys,
    seed: `${opts.seed}:s${opts.slideIndex}`,
  });
  if (rv2 && opts.usedRefKeys) opts.usedRefKeys.add(rv2.key);
  const refFile = rv2?.file || pov.reference;
  const useRef = process.env.FLOW_USE_REFERENCE === 'true' && Boolean(refFile);
  const themeId = pov.sceneKind === 'INTERIOR' ? 'AIRY_INTERIOR_SUNLIGHT' : brief.theme;
  const theme = THEMES[themeId] || THEMES.GOLDEN_MORNING_LUXURY;
  const logoChoice = pickLogoForSlide({
    cardId,
    pov,
    slideIndex: opts.slideIndex,
    totalSlides: opts.totalSlides,
    isDarkTheme: isDarkThemeId(themeId),
    usedCombos: opts.usedLogoCombos,
  });
  return { pov, rv2, refFile: useRef ? refFile : undefined, useRef, theme, logoChoice };
}

function coverImage(brief: PosterBrief, head: Lines, povId: PovId, cardId: CardStyleId, includePeople: boolean, opts: SlideVisualOpts): PlannedImage {
  const ribbon = RIBBONS[brief.ribbon].text;
  const { pov, rv2, refFile, useRef, theme, logoChoice } = resolveSlideAssets(povId, cardId, brief, opts);
  return slide(
    [
      ...sceneForPov(brief, povId, includePeople, rv2?.desc, useRef),
      TYPO_RULE,
      logoSafeZoneClause(logoChoice.logoPosition),
      ...buildCardPromptBlock({
        cardId,
        pov,
        headline1: head[0],
        headline2: head[1],
        subline: ribbon,
        inkRule: theme.ink,
        materialDesc: MATERIALS[brief.material],
        panelShapeDesc: PANELS[brief.panel],
        iconStyleDesc: ICONS[brief.icon],
        ornamentDesc: ORNAMENTS[brief.ornament],
        footerText: SWIPE,
      }),
    ],
    head,
    ribbon,
    {
      layout: 'cover',
      pov: povId,
      cardStyle: cardId,
      reference: refFile,
      refKey: rv2?.key,
      sceneKind: pov.sceneKind,
      logoPosition: logoChoice.logoPosition,
      logoStyle: logoChoice.logoStyle,
      signature: { ...signatureOf(brief), pov: povId, cardStyle: cardId },
      expected: [head[0], head[1], ribbon, SWIPE],
    }
  );
}

/** Slide isi: POV unik + card adaptif on-the-spot + render asli rv2. */
function pointsImage(
  brief: PosterBrief,
  head: Lines,
  points: Point[],
  povId: PovId,
  cardId: CardStyleId,
  includePeople: boolean,
  opts: SlideVisualOpts
): PlannedImage {
  const { pov, rv2, refFile, useRef, theme, logoChoice } = resolveSlideAssets(povId, cardId, brief, opts);
  return slide(
    [
      ...sceneForPov(brief, povId, includePeople, rv2?.desc, useRef),
      TYPO_RULE,
      logoSafeZoneClause(logoChoice.logoPosition),
      ...buildCardPromptBlock({
        cardId,
        pov,
        headline1: head[0],
        headline2: head[1],
        inkRule: theme.ink,
        materialDesc: MATERIALS[brief.material],
        panelShapeDesc: PANELS[brief.panel],
        iconStyleDesc: ICONS[brief.icon],
        ornamentDesc: ORNAMENTS[brief.ornament],
        points: points.map(([icon, title, sub]) => ({ icon, title, sub })),
      }),
    ],
    head,
    points.map((x) => `${x[1]}: ${x[2]}`).join(' · '),
    {
      layout: 'content',
      pov: povId,
      cardStyle: cardId,
      reference: refFile,
      refKey: rv2?.key,
      sceneKind: pov.sceneKind,
      logoPosition: logoChoice.logoPosition,
      logoStyle: logoChoice.logoStyle,
      signature: { ...signatureOf(brief), pov: povId, cardStyle: cardId },
      expected: [head[0], head[1], ...points.flatMap((x) => [x[1], x[2]])],
    }
  );
}

const factPoints = (ids: string[]): Point[] => ids.map((id) => [FACTS[id].icon, FACTS[id].title, FACTS[id].sub]);

/** Slide denah: AI menggambar suasana & judul dengan POV unik; denah ASLI ditempel poster-composer. */
function denahImage(brief: PosterBrief, unitType: UnitType, povId: PovId, opts: SlideVisualOpts): PlannedImage {
  const head: Lines = ['Denah Asli', `Tipe ${unitType}`];
  const { pov, rv2, refFile, useRef, theme, logoChoice } = resolveSlideAssets(povId, 'EDITORIAL_OPEN', brief, opts);
  return slide(
    [
      ...sceneForPov(brief, povId, false, rv2?.desc, useRef),
      'COMPOSITION, from top to bottom: 0-16% ABSOLUTELY EMPTY open sky (no text, no logo, no plaque); 18-35% the headline; the house below, its lower part calm because a real floor-plan panel will cover the lower 60%. No card, no panel, no other text.',
      TYPO_RULE,
      `- HEADLINE, two stacked centred lines, bold high-contrast luxury serif: line 1 "${head[0]}", line 2 slightly larger "${head[1]}"; ${theme.ink}. Under line 2 a fine gold stroke.`,
    ],
    head,
    DENAH_FACTS[unitType].title,
    {
      layout: 'denah',
      unitType,
      pov: povId,
      cardStyle: 'EDITORIAL_OPEN',
      reference: refFile,
      refKey: rv2?.key,
      sceneKind: pov.sceneKind,
      logoPosition: logoChoice.logoPosition,
      logoStyle: logoChoice.logoStyle,
      signature: { ...signatureOf(brief), pov: povId, cardStyle: 'EDITORIAL_OPEN' },
      expected: head,
    }
  );
}

/** TOFU (4 slide cerita + 1 poster penutup = 5 lembar): sampul, 2 tips, contoh nyata. */
function tofuSlides(
  p: PlanInput,
  brief: PosterBrief,
  povs: PovId[],
  usedCards: Set<CardStyleId>,
  usedRefKeys: Set<string>,
  usedLogoCombos: Set<string>
): PlannedImage[] {
  const story = storyFor(p.concept);
  const cover = chooseLines(story.covers, p.used, `${p.seed}:c`);
  const used = [...p.used, keyOf(cover)];
  const tips = shuffled(story.tips, `${p.seed}:t`)
    .sort((a, b) => used.lastIndexOf(keyOf(a.head)) - used.lastIndexOf(keyOf(b.head)))
    .slice(0, 2);
  const facts = story.facts.filter((id) => inScope(FACTS[id].scope, p.concept)).slice(0, 3);
  const mkOpts = (slideIndex: number): SlideVisualOpts => ({
    cluster: p.concept.cluster,
    seed: p.seed,
    slideIndex,
    totalSlides: CAROUSEL_SLIDES,
    usedRefKeys,
    usedLogoCombos,
  });

  const coverCard = pickCardStyleForSlide({ pov: POVS[povs[0]], role: 'cover', usedCardsInCarousel: usedCards, seedIndex: hash(`${p.seed}:c0`) });
  usedCards.add(coverCard);

  const slides: PlannedImage[] = [
    coverImage(rotateBriefForSlide(brief, 0), cover, povs[0], coverCard, shouldIncludePeople(povs[0], 0, p.seed), mkOpts(0)),
  ];

  tips.forEach((tip, i) => {
    const idx = i + 1;
    const card = pickCardStyleForSlide({ pov: POVS[povs[idx]], role: 'content', usedCardsInCarousel: usedCards, seedIndex: hash(`${p.seed}:c${idx}`) });
    usedCards.add(card);
    slides.push(pointsImage(rotateBriefForSlide(brief, idx), tip.head, tip.points, povs[idx], card, shouldIncludePeople(povs[idx], idx, p.seed), mkOpts(idx)));
  });

  const exCard = pickCardStyleForSlide({ pov: POVS[povs[3]], role: 'content', usedCardsInCarousel: usedCards, seedIndex: hash(`${p.seed}:c3`) });
  usedCards.add(exCard);
  slides.push(
    pointsImage(
      rotateBriefForSlide(brief, 3),
      chooseLines(EXAMPLE_HEADS, used, `${p.seed}:x`),
      factPoints(facts),
      povs[3],
      exCard,
      shouldIncludePeople(povs[3], 3, p.seed),
      mkOpts(3)
    )
  );
  return slides;
}

/** MOFU (4 slide cerita + 1 poster penutup = 5 lembar): sampul, 2 bukti, denah asli. */
function mofuSlides(
  p: PlanInput,
  brief: PosterBrief,
  unitType: UnitType,
  povs: PovId[],
  usedCards: Set<CardStyleId>,
  usedRefKeys: Set<string>,
  usedLogoCombos: Set<string>
): PlannedImage[] {
  const about = `${p.concept.pillarLabel} ${p.concept.pillarFocus}`;
  const usable = Object.entries(PROOFS).filter(([, x]) => inScope(x.scope, p.concept));
  const fresh = ([, x]: (typeof usable)[number]) => x.heads.filter((h) => p.used.includes(keyOf(h))).length;
  const ranked = [
    ...usable.filter(([, x]) => x.match.test(about)),
    ...shuffled(usable.filter(([, x]) => !x.match.test(about)), `${p.seed}:p`).sort((a, b) => fresh(a) - fresh(b)),
  ];
  const proofs = ranked.slice(0, 2);
  const mkOpts = (slideIndex: number): SlideVisualOpts => ({
    cluster: p.concept.cluster,
    seed: p.seed,
    slideIndex,
    totalSlides: CAROUSEL_SLIDES,
    usedRefKeys,
    usedLogoCombos,
  });

  const coverCard = pickCardStyleForSlide({ pov: POVS[povs[0]], role: 'cover', usedCardsInCarousel: usedCards, seedIndex: hash(`${p.seed}:mc0`) });
  usedCards.add(coverCard);

  const slides: PlannedImage[] = [
    coverImage(rotateBriefForSlide(brief, 0), chooseLines(MOFU_COVERS, p.used, `${p.seed}:c`), povs[0], coverCard, shouldIncludePeople(povs[0], 0, p.seed), mkOpts(0)),
  ];

  proofs.forEach(([id, x], i) => {
    const idx = i + 1;
    const card = pickCardStyleForSlide({ pov: POVS[povs[idx]], role: 'content', usedCardsInCarousel: usedCards, seedIndex: hash(`${p.seed}:mc${idx}`) });
    usedCards.add(card);
    slides.push(
      pointsImage(
        rotateBriefForSlide(brief, idx),
        chooseLines(x.heads, p.used, `${p.seed}:${id}`),
        factPoints(x.facts),
        povs[idx],
        card,
        shouldIncludePeople(povs[idx], idx, p.seed),
        mkOpts(idx)
      )
    );
  });

  slides.push(denahImage(rotateBriefForSlide(brief, 3), unitType, povs[3], mkOpts(3)));
  return slides;
}

/** Flat 5 lembar: 4 foto carousel unik (5 scene berbeda + render rv2 berbeda + card & logo adaptif) + 1 poster penutup. */
export async function planCarousel(p: PlanInput, unitType: UnitType): Promise<PlannedImage[]> {
  const brief = await briefFor(p.concept, p.recent, p.used, p.seed, p.budgetMs);
  const recentCoverPovs = p.recent.map((r) => r.pov).filter((x): x is string => Boolean(x));
  const povs = pickCarouselPovs({
    count: CAROUSEL_SLIDES,
    seed: p.seed,
    recentCoverPovs,
    includeInterior: true,
  });
  const usedCards = new Set<CardStyleId>();
  const usedRefKeys = new Set<string>(p.recentRefKeys || []);
  const usedLogoCombos = new Set<string>();
  const story =
    p.concept.stage === 'TOFU'
      ? tofuSlides(p, brief, povs, usedCards, usedRefKeys, usedLogoCombos)
      : mofuSlides(p, brief, unitType, povs, usedCards, usedRefKeys, usedLogoCombos);

  const used = [...p.used, ...story.map((x) => x.headline.toLowerCase())];
  const [hook1, hook2] = used.includes(keyOf([brief.hook1, brief.hook2]))
    ? chooseLines(POSTER_HOOKS, used, `${p.seed}:z`)
    : [brief.hook1, brief.hook2];
  const poster: PosterBrief = { ...rotateBriefForSlide(brief, 4), hook1, hook2, bar: 'PRICE' };
  const closingCard = pickCardStyleForSlide({
    pov: POVS[povs[4]],
    role: 'banner',
    usedCardsInCarousel: usedCards,
    seedIndex: hash(`${p.seed}:close`),
  });
  return [
    ...story,
    bannerImage(poster, p.concept, povs[4], closingCard, {
      cluster: p.concept.cluster,
      seed: `${p.seed}:close`,
      slideIndex: 4,
      totalSlides: CAROUSEL_SLIDES,
      usedRefKeys,
      usedLogoCombos,
    }),
  ];
}

/** Caption mengikuti isi slide. LLM dulu, gagal/melanggar = susunan baku dari judul slide. */
export async function writeCaption(concept: PosterConcept, images: PlannedImage[], budgetMs: number): Promise<string> {
  const body = images.slice(0, -1);
  const list = body.map((x) => `- ${x.headline}${x.subheadline ? ` (${x.subheadline})` : ''}`).join('\n');
  const plain = `${body[0].headline}.\n\n${body
    .slice(1)
    .map((x) => `• ${x.headline}`)
    .join('\n')}\n\nSimpan dulu supaya mudah dicari lagi. Kalau ingin melihat langsung suasananya, kabari kami lewat pesan ya.`;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const raw = await Promise.race([
      askWriter(
        [
          {
            role: 'user',
            content: `Tulis caption Instagram berbahasa Indonesia untuk carousel hunian premium. Pembaca: ${concept.audience}. Isi slide:\n${list}\n\nAturan: 450-800 huruf, baris pertama menarik dan hangat, paragraf pendek dan mengalir seperti bercerita kepada teman (JANGAN menulis kata "slide", penomoran, atau menyalin judul mentah), mengikuti urutan dan isi slide saja (jangan menambah fakta, angka, harga, jarak, atau janji baru), maksimal 3 emoji, akhiri ajakan halus untuk menyimpan atau bertanya. Tanpa hashtag, tanpa mendesak, tanpa menyindir. Balas HANYA JSON {"caption":""}`,
          },
        ],
        0.8
      ),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('caption lambat')), budgetMs);
      }),
    ]);
    const caption = String(raw.caption || '').trim();
    const allowed = new Set(list.match(/\d+/g) || []);
    const newNumber = (caption.match(/\d+/g) || []).some((x) => !allowed.has(x));
    if (caption.length < 200 || caption.length > 1200 || newNumber || /#|slide|\bpasti\b|dijamin|bebas banjir|investasi/i.test(caption) || isHarshHook(caption)) return plain;
    return caption;
  } catch {
    return plain;
  } finally {
    clearTimeout(timer);
  }
}

// Re-export Kalender Konten v2 Full-AI Archetype & Holiday Planner
export {
  buildContentCalendarV2,
  pickWeeklyVideoSlot,
  type CalendarSlotV2,
  type ContentArchetypeV2,
  type LoveLetterPointRef,
} from './content-calendar-v2';
export {
  detectHolidayForDate,
  listUpcomingHolidays,
  type HolidayMatch,
} from './indonesia-holidays';
export {
  generateArchetypeScriptWithAi,
  buildArchetypeNanoBananaPrompts,
  saveCalendarAssetToBank,
  type AiCarouselScript,
  type ArchetypePlannedImage,
} from './poster-archetype-ai';
