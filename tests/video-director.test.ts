import { describe, expect, it } from 'bun:test';
import { VIDEO_FORMATS } from '../server/video-director/formats';
import { checkStoryboard, compileClipPrompt, pickFormat, planVideo, subtitlesFor, targetSecondsFor } from '../server/video-director/director';
import type { Cluster } from '../server/video-director/bible';

const base = { title: 'Reels harian', brief: 'tur rumah', persona: 'P1' as const, funnel: 'TOFU' as const, recentFormatIds: [] as string[], seed: 'seed-1' };

describe('perpustakaan format video (soft selling, variasi harian)', () => {
  it('minimal 30 format unik dengan 2-4 shot', () => {
    expect(VIDEO_FORMATS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(VIDEO_FORMATS.map((f) => f.id)).size).toBe(VIDEO_FORMATS.length);
    for (const f of VIDEO_FORMATS) {
      expect(f.shots.length).toBeGreaterThanOrEqual(2);
      expect(f.shots.length).toBeLessThanOrEqual(4);
    }
  });

  it('setiap format lolos pemeriksa untuk setiap cluster yang diizinkan', () => {
    for (const f of VIDEO_FORMATS) {
      for (const cluster of (f.clusters === 'ALL' ? ['Nagoya', 'Osaka', 'Tokyo'] : f.clusters) as Cluster[]) {
        const clips = f.shots.map((s, i) => ({ index: i + 1, shot: s, vo: s.vo, reference: 'ref-fasad-potret.jpg', prompt: compileClipPrompt(s, s.vo, cluster, { first: i === 0, last: false }) }));
        const issues = checkStoryboard({ formatId: f.id, cluster, clips, endLine: 'Ada rumah yang menunggu ceritamu.', targetSec: targetSecondsFor(clips.length) } as any);
        expect(`${f.id}/${cluster}: ${issues.join(' | ')}`).toBe(`${f.id}/${cluster}: `);
      }
    }
  });

  it('clubhouse/kolam tidak pernah dipilih untuk Osaka/Tokyo', () => {
    for (const cluster of ['Osaka', 'Tokyo'] as Cluster[]) {
      for (let i = 0; i < 40; i++) {
        const f = pickFormat({ ...base, cluster, seed: `s${i}` }, cluster);
        expect(f.shots.some((s) => s.frame === 'CLUBHOUSE')).toBe(false);
      }
    }
  });

  it('rotasi: format yang dipakai 7 hari terakhir tidak dipilih lagi', () => {
    const recent = VIDEO_FORMATS.slice(0, 7).map((f) => f.id);
    for (let i = 0; i < 30; i++) expect(recent).not.toContain(pickFormat({ ...base, cluster: 'Nagoya', recentFormatIds: recent, seed: `r${i}` }, 'Nagoya').id);
  });
});

describe('storyboard & narasi', () => {
  it('narasi LLM yang hard selling atau terlalu panjang diganti narasi bawaan', async () => {
    const sb = await planVideo({ ...base, cluster: 'Osaka' }, async () => ({
      vo: ['Beli sekarang, harga mulai 698 juta!', 'Kalimat ini sengaja dibuat sangat panjang sekali melebihi lima belas kata agar ditolak oleh pemeriksa narasi', 'Pulang yang tenang.'],
    }));
    expect(checkStoryboard(sb)).toEqual([]);
    expect(sb.clips[0].vo).not.toMatch(/beli|harga|698/i);
  });

  it('durasi 18-30 dtk dan subtitle mengikuti narasi per klip', async () => {
    const sb = await planVideo({ ...base, cluster: 'Tokyo' });
    expect(sb.targetSec).toBeGreaterThanOrEqual(18);
    expect(sb.targetSec).toBeLessThanOrEqual(30);
    const subs = subtitlesFor(sb);
    expect(subs.length).toBe(sb.clips.length);
    expect(subs[subs.length - 1].endSec).toBeLessThanOrEqual(sb.targetSec);
    expect(subs[0].text.replace(/\n/g, ' ')).toBe(sb.clips[0].vo);
  });

  it('prompt mengulang kunci arsitektur & larangan teks di setiap klip eksterior', async () => {
    const sb = await planVideo({ ...base, cluster: 'Nagoya' });
    for (const c of sb.clips) {
      expect(c.prompt).toContain('AVOID: any text');
      expect(c.prompt).toContain(`"${c.vo}"`);
      expect(['ref-fasad-potret.jpg', 'ref-fasad-baris.jpg', '']).toContain(c.reference);
      if (c.reference === '') expect(c.prompt).not.toContain('HOUSE (match the attached reference');
    }
  });
});
