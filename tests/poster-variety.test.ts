import { describe, expect, it } from 'bun:test';
import { CAROUSEL_SLIDES, planBanner, planCarousel } from '../server/poster-planner';
import { EXACT_HOUSES, HERMES_MAX_PROMPT, type CardSignature, type PosterConcept } from '../server/poster-engine';
import { EMPTY_LAND_REFS, POVS, pickCarouselPovs } from '../server/pov-library';
import { blockingPosterIssues } from '../server/content-media-worker';

describe('Carousel POV & Adaptive Card Variety (Flat 5 Slides = 4 Carousel + 1 Poster)', () => {
  const sampleConcept: PosterConcept = {
    stage: 'TOFU',
    cluster: 'ALL',
    pillarLabel: 'Arsitektur Japandi Modern & Garasi Dalam',
    pillarFocus: 'Townhouse boutique 2 lantai Japandi Modern, garasi dalam, ruang keluarga lega',
    audience: 'Keluarga Muda Sukoharjo',
    motivation: 'Hunian nyaman dekat pusat kota',
  };

  it('CAROUSEL_SLIDES is flat at 5 (4 carousel + 1 closing poster)', () => {
    expect(CAROUSEL_SLIDES).toBe(5);
  });

  it('EXACT_HOUSES no longer locks frontal layout', () => {
    expect(EXACT_HOUSES.toLowerCase()).not.toContain('keep its layout');
  });

  it('pickCarouselPovs produces 5 unique POVs with hero cover/closing and interior focus across 200 seeds', () => {
    for (let i = 0; i < 200; i++) {
      const povs = pickCarouselPovs({ count: 5, seed: `seed-${i}`, includeInterior: true });
      expect(povs.length).toBe(5);
      expect(new Set(povs).size).toBe(5);
      expect(POVS[povs[0]].weight).toBeDefined();
      expect(POVS[povs[4]].weight).toBe('hero');
      expect(povs.some((id) => POVS[id].interiorFocus)).toBe(true);
    }
  });

  it('planCarousel (TOFU & MOFU) returns 5 slides with 5 distinct POVs and valid prompt lengths', async () => {
    const recent: CardSignature[] = [];
    for (const stage of ['TOFU', 'MOFU'] as const) {
      const slides = await planCarousel(
        {
          concept: { ...sampleConcept, stage },
          recent,
          used: [],
          seed: `test-${stage}-01`,
          budgetMs: 1, // force fast deterministic fallback in unit test
        },
        95
      );
      expect(slides.length).toBe(5);
      const povIds = slides.map((s) => s.meta.pov);
      expect(new Set(povIds).size).toBe(5);
      expect(slides[0].meta.layout).toBe('cover');
      expect(slides[4].meta.layout).toBe('banner');
      if (stage === 'MOFU') {
        expect(slides[3].meta.layout).toBe('denah');
      }
      for (const s of slides) {
        expect(s.prompt.length).toBeLessThanOrEqual(HERMES_MAX_PROMPT);
        expect(s.prompt.toLowerCase()).not.toContain('keep its layout');
      }
      if (slides[0].meta.signature) recent.push(slides[0].meta.signature);
    }
  });

  it('expected banner texts match cardless HERO_METRIC_OPEN (no unrendered factIds)', async () => {
    const slides = await planCarousel(
      {
        concept: { ...sampleConcept, stage: 'BOFU', cluster: 'Nagoya' },
        recent: [],
        used: [],
        seed: 'test-hero-expected-02',
        budgetMs: 1,
      },
      95
    );
    const banner = slides[4];
    expect(banner.meta.layout).toBe('banner');
    if (banner.meta.cardStyle === 'HERO_METRIC_OPEN') {
      expect(banner.meta.expected.some((t) => /Desain Japandi|Garasi Dalam|One-Gate/i.test(t))).toBe(false);
    }
  });

  it('blockingPosterIssues catches gable/opposite roofs on exterior slides without false-failing interior', () => {
    expect(
      blockingPosterIssues(['atap pelana', 'ada orang'], {
        pov: 'FRONTAL_2UNIT_HERO',
        layout: 'banner',
        cardStyle: 'BOTTOM_EMERALD_CARD',
        attempt: 1,
      })
    ).toEqual(['atap pelana']);

    expect(
      blockingPosterIssues(['atap berlawanan: left,right', 'baris rumah habis di tepi'], {
        pov: 'DIAGONAL_STREET',
        layout: 'cover',
        cardStyle: 'HERO_METRIC_OPEN',
        attempt: 0,
      })
    ).toEqual(['atap berlawanan: left,right']);

    expect(
      blockingPosterIssues(['arah atap tidak terbaca', 'baris rumah habis di tepi', 'ada orang'], {
        pov: 'INTERIOR_LIVING_TRAPEZOID',
        layout: 'content',
        cardStyle: 'SIDE_GLASS_STACK',
        attempt: 0,
      })
    ).toEqual([]);

    expect(
      blockingPosterIssues(['card tidak utuh', 'kata hilang: tipe'], {
        pov: 'FRONTAL_3UNIT_BRIGHT',
        layout: 'denah',
        cardStyle: 'EDITORIAL_OPEN',
        attempt: 0,
      })
    ).toEqual(['kata hilang: tipe']);

    expect(
      blockingPosterIssues(['arsitektur melenceng (skor 5/10)'], {
        pov: 'CLUBHOUSE_POOL_RESORT',
        sceneKind: 'CLUBHOUSE',
        layout: 'content',
        cardStyle: 'CORNER_BESPOKE_GRID',
        attempt: 1,
      })
    ).toEqual(['arsitektur melenceng (skor 5/10)']);
  });

  it('Art Direction v2: carousel spans distinct sceneKinds, unique rv2 refs (zero empty land), distinct cards & adaptive logos', async () => {
    const slides = await planCarousel(
      {
        concept: { ...sampleConcept, stage: 'TOFU', cluster: 'Nagoya' },
        recent: [],
        used: [],
        recentRefKeys: [],
        seed: 'art-v2-check-01',
        budgetMs: 1,
      },
      95
    );
    expect(slides.length).toBe(5);
    const sceneKinds = new Set(slides.map((s) => s.meta.sceneKind));
    expect(sceneKinds.size).toBeGreaterThanOrEqual(3);
    const refKeys = slides.map((s) => s.meta.refKey).filter(Boolean) as string[];
    expect(refKeys.length).toBe(5);
    expect(new Set(refKeys).size).toBe(5);
    for (const rk of refKeys) expect(EMPTY_LAND_REFS.has(rk)).toBe(false);
    const cards = new Set(slides.map((s) => s.meta.cardStyle));
    expect(cards.size).toBeGreaterThanOrEqual(3);
    const logos = new Set(slides.map((s) => `${s.meta.logoPosition}:${s.meta.logoStyle}`));
    expect(logos.size).toBeGreaterThanOrEqual(3);

    const single = await planBanner({
      concept: { ...sampleConcept, stage: 'BOFU', cluster: 'Nagoya' },
      recent: [],
      used: [],
      recentRefKeys: refKeys,
      seed: 'art-v2-single-01',
      budgetMs: 1,
    });
    expect(single.length).toBe(1);
    expect(single[0].meta.refKey).toBeTruthy();
    expect(single[0].meta.logoPosition).toBeTruthy();
    expect(single[0].meta.logoStyle).toBeTruthy();
  });
});
