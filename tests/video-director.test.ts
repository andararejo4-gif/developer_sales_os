import { describe, expect, it } from 'bun:test';
import { VIDEO_FORMATS } from '../server/video-director/formats';
import { bgmMoodFor, checkStoryboard, compileClipPrompt, endCardFor, lightFromReference, NARRATOR_VOICE, pickFormat, planVideo, resolveReference, resolveReferences, SOFT_INVITE, subtitlesFor, targetSecondsFor, transitionBetween } from '../server/video-director/director';
import { BGM_TRACKS } from '../server/video-composer';
import { ARCHITECT_REF_CATALOG, showsHouses } from '../server/video-director/ref-catalog';
import { FRAMES } from '../server/video-director/cinematography';
import type { HouseType } from '../server/video-director/bible';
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
        for (const houseType of ['GOLD', 'PLATINUM', 'DIAMOND'] as HouseType[]) {
          // Sama dengan planVideo: render arsitek untuk SETIAP klip, cahaya eksterior mengikuti render.
          const refs = resolveReferences(cluster, houseType, f.shots, 'seed');
          const shots = f.shots.map((s, i) => lightFromReference(s, refs[i]));
          const clips = shots.map((s, i) => ({ index: i + 1, shot: s, vo: s.vo, reference: refs[i].file, prompt: compileClipPrompt(s, s.vo, cluster, { first: i === 0, last: i === shots.length - 1, ref: refs[i] }) }));
          const issues = checkStoryboard({ formatId: f.id, cluster, clips, endLine: 'Ada rumah yang menunggu ceritamu.', targetSec: targetSecondsFor(clips.length) } as any);
          expect(`${f.id}/${cluster}/${houseType}: ${issues.join(' | ')}`).toBe(`${f.id}/${cluster}/${houseType}: `);
        }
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

  it('prompt mengulang kunci arsitektur & larangan teks serta referensi arsitek sesuai cluster/ruang', async () => {
    const sb = await planVideo({ ...base, cluster: 'Nagoya' });
    for (const c of sb.clips) {
      expect(c.prompt).toContain('AVOID: any text');
      expect(c.prompt).toContain(`"${c.vo}"`);
      expect(c.reference).toMatch(/^rv2-[A-Z0-9]+\.jpg$/);
      expect(c.prompt).toContain('keep the composition of the attached render');
      expect(c.prompt).toContain(NARRATOR_VOICE);
    }
  });
});

describe('alur v2: kesinambungan, funnel, hook, kartu akhir', () => {
  it('pemeriksa menolak klip kembar (frame + referensi sama) seperti pilot GOLDEN_KE_BLUE lama', () => {
    const s = VIDEO_FORMATS[0].shots[0];
    const row = { ...s, frame: 'STREET_ROW' as const, light: 'GOLDEN_HOUR' as const };
    const hero = { ...s, frame: 'FACADE_HERO' as const, light: 'BLUE_HOUR' as const };
    const night = { ...row, light: 'NIGHT_AMBIENT' as const, vo: 'Tenang dan terjaga.' };
    const clips = [row, hero, night].map((shot, i) => ({ index: i + 1, shot, vo: `${shot.vo} ${i}`, reference: i === 1 ? 'rv2-N05.jpg' : 'rv2-N01.jpg', prompt: compileClipPrompt(shot, shot.vo, 'Nagoya', { first: i === 0, last: i === 2 }) }));
    const issues = checkStoryboard({ cluster: 'Nagoya', clips, endLine: 'x.', targetSec: 25 } as any).join(' | ');
    expect(issues).toContain('frame berulang');
    expect(issues).toContain('referensi arsitek berulang');
  });

  it('pemeriksa menolak waktu mundur (malam lalu golden hour)', () => {
    const f = VIDEO_FORMATS.find((x) => x.id === 'ANAK_MANDIRI')!;
    const shots = [f.shots[0], f.shots[2], f.shots[1]];
    const clips = shots.map((shot, i) => ({ index: i + 1, shot, vo: shot.vo, reference: resolveReference('Osaka', 'GOLD', shot), prompt: compileClipPrompt(shot, shot.vo, 'Osaka', { first: i === 0, last: i === 2 }) }));
    expect(checkStoryboard({ cluster: 'Osaka', clips, endLine: 'x.', targetSec: 25 } as any).join(' | ')).toContain('waktu mundur');
  });

  it('format selalu cocok funnel slot; BOFU tersedia >= 8 untuk tiap cluster', () => {
    for (const cluster of ['Nagoya', 'Osaka', 'Tokyo'] as Cluster[]) {
      expect(VIDEO_FORMATS.filter((f) => f.funnels.includes('BOFU') && (f.clusters === 'ALL' || f.clusters.includes(cluster))).length).toBeGreaterThanOrEqual(8);
      for (const funnel of ['TOFU', 'MOFU', 'BOFU'] as const) {
        for (let i = 0; i < 20; i++) expect(pickFormat({ ...base, funnel, cluster, seed: `f${i}` }, cluster).funnels).toContain(funnel);
      }
    }
  });

  it('hook = narasi klip 1: konkret, <= 12 kata, tanpa angka; tidak ada teks hook terpisah', async () => {
    for (const f of VIDEO_FORMATS) {
      for (const s of f.shots) expect(s.vo.split(/\s+/).length).toBeLessThanOrEqual(12);
      expect(f.shots[0].vo).not.toMatch(/\d|harga|promo|diskon/i);
      expect((f as any).hookText).toBeUndefined();
    }
    const sb = await planVideo({ ...base, cluster: 'Nagoya', funnel: 'BOFU' });
    expect(sb.signature.hook).toBe(sb.hookType);
  });

  it('prompt tanpa nama diri (Omni menulisnya jadi teks di layar)', async () => {
    for (const cluster of ['Nagoya', 'Osaka', 'Tokyo'] as const) {
      const sb = await planVideo({ ...base, cluster });
      for (const c of sb.clips) {
        const noAudio = c.prompt.replace(/AUDIO:.*$/m, '');
        expect(noAudio).not.toMatch(/Nagoya|Osaka|Tokyo|Sukoharjo|Sudirman|Tentara Pelajar|Jl\./);
      }
    }
  });

  it('audio prompt: hanya narator + suasana, musik dilarang', async () => {
    const sb = await planVideo({ ...base, cluster: 'Tokyo' });
    for (const c of sb.clips) {
      expect(c.prompt).toContain('NO music');
      expect(c.prompt).not.toMatch(/piano underneath/);
    }
  });

  it('transisi: dissolve untuk scene bersambung, fadeblack untuk luar<->dalam atau lompatan waktu', async () => {
    const S = VIDEO_FORMATS[0].shots[0];
    const row = { ...S, frame: 'STREET_ROW' as const, light: 'GOLDEN_HOUR' as const };
    expect(transitionBetween(row, { ...row, frame: 'FACADE_HERO', light: 'BLUE_HOUR' })).toBe('fade');
    expect(transitionBetween(row, { ...row, frame: 'INTERIOR_LIVING', light: 'WARM_EVENING' })).toBe('fadeblack');
    expect(transitionBetween({ ...row, light: 'SOFT_MORNING' }, { ...row, frame: 'GATE', light: 'GOLDEN_HOUR' })).toBe('fadeblack');
    const sb = await planVideo({ ...base, cluster: 'Nagoya' });
    expect(sb.clips[0].transitionIn).toBe('none');
    for (const c of sb.clips.slice(1)) expect(['fade', 'fadeblack']).toContain(c.transitionIn);
  });

  it('backsound: pagi/siang segar, senja/malam hangat', () => {
    const S = VIDEO_FORMATS[0].shots[0];
    for (const seed of ['a', 'b', 'c', 'd']) {
      expect(['fresh', 'tenang']).toContain(bgmMoodFor([{ ...S, light: 'SOFT_MORNING' }, { ...S, light: 'BRIGHT_INTERIOR' }, { ...S, light: 'GOLDEN_HOUR' }], seed));
      expect(['warm', 'haru']).toContain(bgmMoodFor([{ ...S, light: 'GOLDEN_HOUR' }, { ...S, light: 'BLUE_HOUR' }, { ...S, light: 'NIGHT_AMBIENT' }], seed));
    }
    for (const m of ['warm', 'haru', 'fresh', 'tenang'] as const) expect(BGM_TRACKS[m].file).toBeTruthy();
  });

  it('hook yang baru dipakai dihindari bila ada alternatif', () => {
    for (let i = 0; i < 20; i++) {
      const f = pickFormat({ ...base, cluster: 'Nagoya', recentHookTypes: ['POV', 'PERTANYAAN', 'PERSONA'], seed: `h${i}` }, 'Nagoya');
      expect(['POV', 'PERTANYAAN', 'PERSONA']).not.toContain(f.hookType);
    }
  });

  it('prompt: kamera di baris pertama, grading & cahaya megah ikut', async () => {
    const sb = await planVideo({ ...base, cluster: 'Nagoya' });
    for (const c of sb.clips) {
      expect(c.prompt.split('\n')[0]).toContain('CAMERA:');
      expect(c.prompt).toContain('GRADE:');
    }
  });

  it('kartu akhir: harga hanya BOFU, dari pricelist sistem; kedaluwarsa tanpa angka', () => {
    expect(endCardFor('TOFU', 'Nagoya', 'Pulang yang tenang.')).toEqual(['Pulang yang tenang.']);
    expect(endCardFor('MOFU', 'Nagoya', 'Pulang yang tenang.').join(' ')).not.toMatch(/\d/);
    const bofu = endCardFor('BOFU', 'Nagoya', 'Pulang yang tenang.', '2026-12-10');
    expect(bofu[1]).toBe('Nagoya mulai Rp698 Jutaan');
    expect(bofu[2]).toContain('Booking Rp5 Juta');
    expect(endCardFor('BOFU', 'Nagoya', 'x.', '2027-01-02').join(' ')).not.toMatch(/Rp\d/);
  });
});

describe('v3: render arsitek wajib, suara terkunci, cerita tertutup (P-198)', () => {
  it('setiap klip setiap format memakai render katalog yang cocok cluster & jenis shot; shot rumah hanya render yang menampilkan rumah', () => {
    for (const f of VIDEO_FORMATS) {
      for (const cluster of (f.clusters === 'ALL' ? ['Nagoya', 'Osaka', 'Tokyo'] : f.clusters) as Cluster[]) {
        for (const seed of ['a', 'b', 'c']) {
          const refs = resolveReferences(cluster, 'GOLD', f.shots, seed);
          refs.forEach((r, i) => {
            const shot = f.shots[i];
            expect(r.frames).toContain(shot.frame);
            if (cluster === 'Nagoya') expect(['Nagoya', 'ANY']).toContain(r.cluster);
            else expect(r.cluster).not.toBe('Nagoya');
            if (['FACADE_HERO', 'STREET_ROW', 'GARAGE_ENTRY', 'AERIAL'].includes(shot.frame)) expect(showsHouses(r)).toBe(true);
          });
        }
      }
    }
  });

  it('interior hanya siang (render interior semua siang) & katalog tanpa nama file ganda', () => {
    for (const f of VIDEO_FORMATS) for (const s of f.shots) if (!FRAMES[s.frame].exterior) expect(['SOFT_MORNING', 'BRIGHT_INTERIOR']).toContain(s.light);
    expect(new Set(ARCHITECT_REF_CATALOG.map((r) => r.file)).size).toBe(ARCHITECT_REF_CATALOG.length);
  });

  it('klip terakhir setiap format menutup dengan undangan lembut; LLM yang menggantung diganti bawaan', async () => {
    for (const f of VIDEO_FORMATS) expect(`${f.id}: ${SOFT_INVITE.test(f.shots[f.shots.length - 1].vo)}`).toBe(`${f.id}: true`);
    const sb = await planVideo({ ...base, cluster: 'Nagoya' }, async () => ({ vo: ['Pagi yang tenang di rumah.', 'Cahaya masuk perlahan.', 'Hari pun berakhir.'] }));
    expect(SOFT_INVITE.test(sb.clips[sb.clips.length - 1].vo)).toBe(true);
  });
});

