import { describe, expect, it } from 'bun:test';
import { CAROUSEL_SLIDES, planCarousel } from '../server/poster-planner';
import { EXACT_HOUSES, HERMES_MAX_PROMPT, type CardSignature, type PosterConcept } from '../server/poster-engine';
import { POVS, pickCarouselPovs } from '../server/pov-library';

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
      expect(POVS[povs[0]].weight).toBe('hero');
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
});
