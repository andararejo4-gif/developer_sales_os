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
  shouldIncludePeople,
  type PovId,
} from './pov-library';
import {
  buildCardPromptBlock,
  pickCardStyleForSlide,
  type CardStyleId,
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
} from './poster-engine';

export const POSTER_MODEL = 'Nano Banana Pro';
/** Aset yang sudah ada di project Google Flow (akun acc1). */
export const POSTER_REFERENCE = 'ref-fasad-potret.jpg';
/** Flat 5 lembar: 4 slide carousel + 1 poster penutup di akhir. */
export const CAROUSEL_SLIDES = 5;

export interface RenderMeta {
  model: string;
  reference?: string;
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
      const layout = pick(LAYOUTS, 'l');
      const bar = bars[i % bars.length];
      const facts = factPool.filter((id) => !(bar === 'PLACE' && id.startsWith('LOK_')));
      const brief: PosterBrief = {
        theme: pick(THEMES, 't'),
        hook1: 'Pulang',
        hook2: 'Lalu Tenang',
        ribbon,
        panel: pick(PANELS, 'p'),
        icon: pick(ICONS, 'i'),
        material: pick(MATERIALS, 'm'),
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

function bannerImage(brief: PosterBrief, concept: PosterConcept, povId?: PovId, cardStyleOverride?: CardStyleId): PlannedImage {
  const pov = povId ? POVS[povId] : POVS.FRONTAL_2UNIT_HERO;
  const cardId: CardStyleId = cardStyleOverride || (pov.allowCardless ? 'HERO_METRIC_OPEN' : 'BOTTOM_EMERALD_CARD');
  const useRef = process.env.FLOW_USE_REFERENCE === 'true' && Boolean(pov.reference);
  const prompt = povId
    ? finish([
        MASTER_HEAD,
        'Format: Instagram closing marketing poster, vertical 3:4.',
        useRef ? EXACT_HOUSES : '',
        pov.skyZone !== 'interior-top' ? ARCHITECTURE_LOCK : '',
        pov.camera,
        pov.rowRule,
        NO_PEOPLE_CLAUSE,
        THEMES[brief.theme].scene + SKY_SUFFIX,
        LUXURY_LIGHT,
        MASTER_TAIL,
        TYPO_RULE,
        ...buildCardPromptBlock({
          cardId,
          pov,
          headline1: brief.hook1,
          headline2: brief.hook2,
          subline: RIBBONS[brief.ribbon].text,
          inkRule: THEMES[brief.theme].ink,
          materialDesc: MATERIALS[brief.material],
          panelShapeDesc: PANELS[brief.panel],
          iconStyleDesc: ICONS[brief.icon],
          ornamentDesc: ORNAMENTS[brief.ornament],
          points: brief.factIds.map((id) => ({
            icon: FACTS[id].icon,
            title: FACTS[id].title,
            sub: FACTS[id].sub,
          })),
          goldBar: barText(brief.bar, concept.cluster),
          footerText: FOOTERS[brief.footer],
        }),
      ].filter(Boolean))
    : compileBannerPrompt(brief, concept);
  return {
    prompt,
    kicker: '',
    headline: `${brief.hook1} ${brief.hook2}`,
    subheadline: RIBBONS[brief.ribbon].text,
    meta: {
      model: POSTER_MODEL,
      reference: useRef ? pov.reference : undefined,
      layout: 'banner',
      pov: pov.id as PovId,
      cardStyle: cardId,
      expected: expectedTexts(brief, concept),
      signature: { ...signatureOf(brief), pov: pov.id, cardStyle: cardId },
      headline: `${brief.hook1} ${brief.hook2}`,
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
  seed: string;
  budgetMs: number;
}

export async function planBanner(p: PlanInput): Promise<PlannedImage[]> {
  return [bannerImage(await briefFor(p.concept, p.recent, p.used, p.seed, p.budgetMs), p.concept)];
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

function sceneForPov(brief: PosterBrief, povId: PovId, includePeople: boolean): string[] {
  const pov = POVS[povId];
  const isExterior = pov.skyZone !== 'interior-top';
  const useRef = process.env.FLOW_USE_REFERENCE === 'true' && Boolean(pov.reference);
  const lines = [
    MASTER_HEAD,
    'Format: Instagram carousel slide, vertical 3:4.',
    useRef ? EXACT_HOUSES : '',
    isExterior ? ARCHITECTURE_LOCK : '',
    pov.camera,
    pov.rowRule,
    includePeople ? OPTIONAL_PEOPLE_CLAUSE : NO_PEOPLE_CLAUSE,
    THEMES[brief.theme].scene + SKY_SUFFIX,
    LUXURY_LIGHT,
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
  meta: Pick<RenderMeta, 'layout' | 'expected' | 'unitType' | 'pov' | 'cardStyle' | 'signature'>
): PlannedImage {
  const headline = `${head[0]} ${head[1]}`;
  const pov = meta.pov ? POVS[meta.pov] : undefined;
  const useRef = process.env.FLOW_USE_REFERENCE === 'true';
  return {
    prompt: finish(prompt),
    kicker: '',
    headline,
    subheadline: sub,
    meta: {
      model: POSTER_MODEL,
      reference: useRef ? (pov ? pov.reference : POSTER_REFERENCE) : undefined,
      headline,
      attempt: 0,
      ...meta,
    },
  };
}

function coverImage(brief: PosterBrief, head: Lines, povId: PovId, cardId: CardStyleId, includePeople: boolean): PlannedImage {
  const ribbon = RIBBONS[brief.ribbon].text;
  const pov = POVS[povId];
  return slide(
    [
      ...sceneForPov(brief, povId, includePeople),
      TYPO_RULE,
      ...buildCardPromptBlock({
        cardId,
        pov,
        headline1: head[0],
        headline2: head[1],
        subline: ribbon,
        inkRule: THEMES[brief.theme].ink,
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
      signature: { ...signatureOf(brief), pov: povId, cardStyle: cardId },
      expected: [head[0], head[1], ribbon, SWIPE],
    }
  );
}

/** Slide isi: POV unik + card adaptif (tanpa card bila background bersih, pakai card bila padat). */
function pointsImage(
  brief: PosterBrief,
  head: Lines,
  points: Point[],
  povId: PovId,
  cardId: CardStyleId,
  includePeople: boolean
): PlannedImage {
  const pov = POVS[povId];
  return slide(
    [
      ...sceneForPov(brief, povId, includePeople),
      TYPO_RULE,
      ...buildCardPromptBlock({
        cardId,
        pov,
        headline1: head[0],
        headline2: head[1],
        inkRule: THEMES[brief.theme].ink,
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
      signature: { ...signatureOf(brief), pov: povId, cardStyle: cardId },
      expected: [head[0], head[1], ...points.flatMap((x) => [x[1], x[2]])],
    }
  );
}

const factPoints = (ids: string[]): Point[] => ids.map((id) => [FACTS[id].icon, FACTS[id].title, FACTS[id].sub]);

/** Slide denah: AI menggambar suasana & judul dengan POV unik; denah ASLI ditempel poster-composer. */
function denahImage(brief: PosterBrief, unitType: UnitType, povId: PovId): PlannedImage {
  const head: Lines = ['Denah Asli', `Tipe ${unitType}`];
  return slide(
    [
      ...sceneForPov(brief, povId, false),
      'COMPOSITION, from top to bottom: 0-16% ABSOLUTELY EMPTY open sky (no text, no logo, no plaque); 18-35% the headline; the house below, its lower part calm and slightly darker because a real floor-plan panel will cover the lower 60%. No card, no panel, no other text.',
      TYPO_RULE,
      `- HEADLINE, two stacked centred lines, bold high-contrast Playfair Display serif: line 1 "${head[0]}", line 2 slightly larger "${head[1]}"; ${THEMES[brief.theme].ink}. Under line 2 a fine gold stroke.`,
    ],
    head,
    DENAH_FACTS[unitType].title,
    {
      layout: 'denah',
      unitType,
      pov: povId,
      cardStyle: 'EDITORIAL_OPEN',
      signature: { ...signatureOf(brief), pov: povId, cardStyle: 'EDITORIAL_OPEN' },
      expected: head,
    }
  );
}

/** TOFU (4 slide cerita + 1 poster penutup = 5 lembar): sampul, 2 tips, contoh nyata. */
function tofuSlides(p: PlanInput, brief: PosterBrief, povs: PovId[], usedCards: Set<CardStyleId>): PlannedImage[] {
  const story = storyFor(p.concept);
  const cover = chooseLines(story.covers, p.used, `${p.seed}:c`);
  const used = [...p.used, keyOf(cover)];
  const tips = shuffled(story.tips, `${p.seed}:t`)
    .sort((a, b) => used.lastIndexOf(keyOf(a.head)) - used.lastIndexOf(keyOf(b.head)))
    .slice(0, 2);
  const facts = story.facts.filter((id) => inScope(FACTS[id].scope, p.concept)).slice(0, 3);

  const coverCard = pickCardStyleForSlide({ pov: POVS[povs[0]], role: 'cover', usedCardsInCarousel: usedCards, seedIndex: hash(`${p.seed}:c0`) });
  usedCards.add(coverCard);

  const slides: PlannedImage[] = [
    coverImage(rotateBriefForSlide(brief, 0), cover, povs[0], coverCard, shouldIncludePeople(povs[0], 0, p.seed)),
  ];

  tips.forEach((tip, i) => {
    const idx = i + 1;
    const card = pickCardStyleForSlide({ pov: POVS[povs[idx]], role: 'content', usedCardsInCarousel: usedCards, seedIndex: hash(`${p.seed}:c${idx}`) });
    usedCards.add(card);
    slides.push(pointsImage(rotateBriefForSlide(brief, idx), tip.head, tip.points, povs[idx], card, shouldIncludePeople(povs[idx], idx, p.seed)));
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
      shouldIncludePeople(povs[3], 3, p.seed)
    )
  );
  return slides;
}

/** MOFU (4 slide cerita + 1 poster penutup = 5 lembar): sampul, 2 bukti, denah asli. */
function mofuSlides(p: PlanInput, brief: PosterBrief, unitType: UnitType, povs: PovId[], usedCards: Set<CardStyleId>): PlannedImage[] {
  const about = `${p.concept.pillarLabel} ${p.concept.pillarFocus}`;
  const usable = Object.entries(PROOFS).filter(([, x]) => inScope(x.scope, p.concept));
  const fresh = ([, x]: (typeof usable)[number]) => x.heads.filter((h) => p.used.includes(keyOf(h))).length;
  const ranked = [
    ...usable.filter(([, x]) => x.match.test(about)),
    ...shuffled(usable.filter(([, x]) => !x.match.test(about)), `${p.seed}:p`).sort((a, b) => fresh(a) - fresh(b)),
  ];
  const proofs = ranked.slice(0, 2);

  const coverCard = pickCardStyleForSlide({ pov: POVS[povs[0]], role: 'cover', usedCardsInCarousel: usedCards, seedIndex: hash(`${p.seed}:mc0`) });
  usedCards.add(coverCard);

  const slides: PlannedImage[] = [
    coverImage(rotateBriefForSlide(brief, 0), chooseLines(MOFU_COVERS, p.used, `${p.seed}:c`), povs[0], coverCard, shouldIncludePeople(povs[0], 0, p.seed)),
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
        shouldIncludePeople(povs[idx], idx, p.seed)
      )
    );
  });

  slides.push(denahImage(rotateBriefForSlide(brief, 3), unitType, povs[3]));
  return slides;
}

/** Flat 5 lembar: 4 foto carousel unik + 1 poster penutup di akhir. */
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
  const story =
    p.concept.stage === 'TOFU'
      ? tofuSlides(p, brief, povs, usedCards)
      : mofuSlides(p, brief, unitType, povs, usedCards);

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
  return [...story, bannerImage(poster, p.concept, povs[4], closingCard)];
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
