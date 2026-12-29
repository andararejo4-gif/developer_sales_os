import { describe, expect, test } from 'bun:test';
import path from 'node:path';
import {
  adaptPromptForSunburst,
  getImageProviderConfig,
  normalizeAspectRatio,
  resolveImageReferencePath,
  selectQualityTier,
} from '../server/image-provider';

describe('OpenRouter Sunburst Image Provider', () => {
  test('selectQualityTier memilih high untuk poster spesial & cover/closing, medium untuk isi edukasi', () => {
    expect(selectQualityTier({ layout: 'bofu_hero', specialStyle: 'CAMPAIGN_3D_METRIC_COUPLE' })).toBe('high');
    expect(selectQualityTier({ layout: 'closing_cta', isMandatoryClosingCta: true })).toBe('high');
    expect(selectQualityTier({ layout: 'cover_human' })).toBe('high');
    expect(selectQualityTier({ layout: 'content_edu' })).toBe('medium');
    expect(selectQualityTier({ layout: 'split_compare' })).toBe('medium');
  });

  test('normalizeAspectRatio mempertahankan 4:5 native Sunburst dan memetakan alias', () => {
    expect(normalizeAspectRatio('4:5')).toBe('4:5');
    expect(normalizeAspectRatio('9:16')).toBe('9:16');
    expect(normalizeAspectRatio('portrait')).toBe('4:5');
    expect(normalizeAspectRatio('square')).toBe('1:1');
    expect(normalizeAspectRatio('invalid')).toBe('4:5');
  });

  test('adaptPromptForSunburst menyuntikkan binding input_references dan membersihkan nama model lama', () => {
    const withRef = adaptPromptForSunburst('Render with Nano Banana 3 for The Park Townhouse', {
      hasReference: true,
      referenceCount: 1,
    });
    expect(withRef).toContain('INPUT REFERENCE FIDELITY');
    expect(withRef).toContain('input reference image 1');
    expect(withRef).not.toMatch(/Nano Banana 3/i);

    const noRef = adaptPromptForSunburst('Editorial carousel slide', { hasReference: false });
    expect(noRef).not.toContain('INPUT REFERENCE FIDELITY');
    expect(noRef).toContain('exact spelling');
  });

  test('resolveImageReferencePath menolak path traversal dan menemukan referensi lokal valid', async () => {
    const blocked = await resolveImageReferencePath('../../.env');
    expect(blocked).toBeNull();

    const found = await resolveImageReferencePath('ref-fasad-potret.jpg', 'the-park-sukoharjo');
    expect(found).not.toBeNull();
    expect(path.basename(found!)).toBe('ref-fasad-potret.jpg');
  });

  test('rollback ke hermes bekerja lewat IMAGE_GENERATION_PROVIDER=hermes', () => {
    const prev = process.env.IMAGE_GENERATION_PROVIDER;
    try {
      process.env.IMAGE_GENERATION_PROVIDER = 'hermes';
      expect(getImageProviderConfig().provider).toBe('hermes');
      process.env.IMAGE_GENERATION_PROVIDER = 'openrouter';
      expect(getImageProviderConfig().provider).toBe('openrouter');
    } finally {
      if (prev === undefined) delete process.env.IMAGE_GENERATION_PROVIDER;
      else process.env.IMAGE_GENERATION_PROVIDER = prev;
    }
  });
});
