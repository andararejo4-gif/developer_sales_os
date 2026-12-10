import { describe, expect, it } from 'bun:test';
import type { PersonaCode } from '../src/lib/kb/playbook-v1-2-knowledge';
import type { Cluster } from '../server/video-director/bible';
import { FRAMES } from '../server/video-director/cinematography';
import {
  checkSellingStoryboard,
  chooseDelivery,
  planSellingVideo,
  PRESENTER_ASSET,
  priceWords,
  SELL_VO_MAX_SYL,
  SELL_VO_MIN_SYL,
  syllables,
  terbilang,
  type Delivery,
} from '../server/video-director/selling';

const CLUSTERS: Cluster[] = ['Nagoya', 'Osaka', 'Tokyo'];
const PERSONAS: PersonaCode[] = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'LAINNYA'];
const FUNNELS = ['TOFU', 'MOFU', 'BOFU'] as const;
const base = { recentDeliveries: [] as Delivery[], recentHooks: [], today: '2026-12-04' };

describe('angka diucapkan sebagai kata', () => {
  it('terbilang', () => {
    expect(terbilang(88)).toBe('delapan puluh delapan');
    expect(terbilang(110)).toBe('seratus sepuluh');
    expect(terbilang(15)).toBe('lima belas');
    expect(terbilang(63)).toBe('enam puluh tiga');
  });
  it('harga: "di bawah" hanya bila benar', () => {
    expect(priceWords(698_000_000)).toBe('di bawah tujuh ratus juta');
    expect(priceWords(860_000_000)).toBe('di bawah sembilan ratus juta');
    expect(priceWords(830_000_000)).toBe('delapan ratus tiga puluh juta');
    expect(priceWords(990_000_000)).toBe('di bawah satu miliar');
    expect(priceWords(1_040_000_000)).toBe('satu miliaran');
    expect(priceWords(1_235_000_000)).toBe('satu koma dua miliaran');
  });
});

describe('video jualan v4 (presenter & POV)', () => {
  it('semua kombinasi lolos pemeriksa', () => {
    let n = 0;
    for (const cluster of CLUSTERS)
      for (const persona of PERSONAS)
        for (const funnel of FUNNELS)
          for (const delivery of ['PRESENTER', 'POV'] as Delivery[])
            for (const seed of ['a', 'b', 'c', 'd']) {
              const sb = planSellingVideo({ ...base, cluster, persona, funnel, delivery, seed: `${cluster}${persona}${seed}` });
              expect({ id: `${cluster}/${persona}/${funnel}/${delivery}/${seed}`, issues: checkSellingStoryboard(sb) }).toEqual({
                id: `${cluster}/${persona}/${funnel}/${delivery}/${seed}`,
                issues: [],
              });
              n++;
            }
    expect(n).toBe(504);
  });

  it('fakta harga & LT/LB sesuai pricelist unit', () => {
    const sb = planSellingVideo({ ...base, cluster: 'Nagoya', persona: 'P1', funnel: 'BOFU', delivery: 'POV', seed: 'x' });
    expect(sb.clips[1].vo).toContain(terbilang(sb.unit.lt));
    expect(sb.unit.cluster).toBe('Nagoya');
  });

  it('presenter melampirkan aset presenter; POV tidak', () => {
    const p = planSellingVideo({ ...base, cluster: 'Osaka', persona: 'P2', funnel: 'TOFU', delivery: 'PRESENTER', seed: 's' });
    const v = planSellingVideo({ ...base, cluster: 'Osaka', persona: 'P2', funnel: 'TOFU', delivery: 'POV', seed: 's' });
    expect(p.clips.every((c) => c.reference.endsWith(`|${PRESENTER_ASSET}`))).toBe(true);
    expect(v.clips.every((c) => !c.reference.includes('|'))).toBe(true);
    expect(p.model).toContain('Veo');
  });

  it('prompt tanpa larangan gerak lama; eksterior satu jam', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const sb = planSellingVideo({ ...base, cluster: 'Nagoya', persona: 'P1', funnel: 'TOFU', seed });
      expect(sb.clips.every((c) => !c.prompt.includes('Animate only'))).toBe(true);
      expect(new Set(sb.clips.filter((c) => FRAMES[c.frame].exterior).map((c) => c.light)).size).toBe(1);
    }
  });

  it('ada interior, urutan hook -> luar -> dalam -> penutup', () => {
    const sb = planSellingVideo({ ...base, cluster: 'Tokyo', persona: 'P4', funnel: 'MOFU', seed: 't' });
    expect(sb.clips.map((c) => c.beat)).toEqual(['HOOK', 'BUKTI_LUAR', 'BUKTI_DALAM', 'PENUTUP']);
    expect(FRAMES[sb.clips[2].frame].exterior).toBe(false);
  });

  it('pricelist kedaluwarsa: tanpa harga', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const sb = planSellingVideo({ ...base, today: '2027-01-05', cluster: 'Nagoya', persona: 'P1', funnel: 'BOFU', seed });
      expect(sb.priceShown).toBe(false);
      expect(sb.hook).not.toBe('HARGA');
      expect(checkSellingStoryboard(sb)).toEqual([]);
    }
  });

  it('rotasi cara membawakan', () => {
    expect(chooseDelivery({ recentDeliveries: ['PRESENTER'], funnel: 'TOFU' })).toBe('POV');
    expect(chooseDelivery({ recentDeliveries: ['POV'], funnel: 'BOFU' })).toBe('PRESENTER');
    expect(chooseDelivery({ recentDeliveries: [], funnel: 'TOFU' })).toBe('PRESENTER');
    expect(chooseDelivery({ recentDeliveries: [], funnel: 'BOFU' })).toBe('POV');
  });

  it('unit yang disebut judul slot dipakai', () => {
    const sb = planSellingVideo({ ...base, cluster: 'Nagoya', persona: 'P4', funnel: 'BOFU', seed: 'q', topic: 'Penawaran Nagoya A.06: Cash Rp800 Juta' });
    expect(sb.unit.label.startsWith('Nagoya A.06')).toBe(true);
  });

  it('durasi 20-30 dtk', () => {
    const sb = planSellingVideo({ ...base, cluster: 'Nagoya', persona: 'P1', funnel: 'TOFU', seed: 'z' });
    expect(sb.targetSec).toBeGreaterThanOrEqual(20);
    expect(sb.targetSec).toBeLessThanOrEqual(30);
  });
});

describe('fakta resmi saja (brosur + pricelist, user 2026-12-04)', () => {
  const all = CLUSTERS.flatMap((cluster) =>
    PERSONAS.flatMap((persona) =>
      FUNNELS.flatMap((funnel) =>
        (['PRESENTER', 'POV'] as Delivery[]).flatMap((delivery) =>
          ['a', 'b', 'c', 'd'].map((seed) => planSellingVideo({ ...base, cluster, persona, funnel, delivery, seed }))
        )
      )
    )
  );

  it('semua video pakai Veo 3.1 - Lite', () => {
    expect(new Set(all.map((sb) => sb.model))).toEqual(new Set(['Veo 3.1 - Lite']));
  });

  it('tanpa klaim lama yang tidak terbukti (SHM, plafon 3,8, stasiun, mal)', () => {
    const vo = all.flatMap((sb) => sb.clips.map((c) => c.vo)).join('\n');
    expect(vo).not.toMatch(/SHM|sertifikat|plafon|koma delapan|stasiun|mal |carport/i);
  });

  it('kamar & garasi sesuai tipe (bila disebut)', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const t110 = planSellingVideo({ ...base, cluster: 'Nagoya', persona: 'P1', funnel: 'MOFU', seed, topic: 'Nagoya B.06' }).clips.map((c) => c.vo).join(' ');
      if (/kamar tidur/.test(t110)) expect(t110).not.toMatch(/tiga kamar tidur/i);
      if (/garasi/.test(t110) && !/garasi di dalam/.test(t110)) expect(t110).toContain('garasi dua mobil');
      const t75 = planSellingVideo({ ...base, cluster: 'Nagoya', persona: 'P1', funnel: 'MOFU', seed, topic: 'Nagoya B.02' }).clips.map((c) => c.vo).join(' ');
      if (/kamar tidur/.test(t75)) expect(t75).not.toMatch(/empat kamar tidur/i);
    }
  });

  it('promo & skema bayar hilang setelah pricelist kedaluwarsa', () => {
    for (const funnel of FUNNELS) {
      const sb = planSellingVideo({ ...base, today: '2027-01-05', cluster: 'Osaka', persona: 'P2', funnel, seed: 'z' });
      expect(['LOKASI', 'CLUBHOUSE', 'KELUARGA', 'AMAN']).toContain(sb.hook);
      expect(sb.clips.map((c) => c.vo).join(' ')).not.toMatch(/juta|miliar|ditanggung|bonus|cicil|harganya/);
    }
  });
});

describe('LB mengikuti pricelist (keputusan user 2026-12-04)', () => {
  it('Nagoya A.06: bila luas disebut, tanah 88 & bangunan 95', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const vo = planSellingVideo({ ...base, cluster: 'Nagoya', persona: 'P4', funnel: 'BOFU', seed, topic: 'Nagoya A.06' }).clips.map((c) => c.vo).join(' ');
      if (/bangunan/.test(vo)) expect(vo).toContain('sembilan puluh lima');
      if (/tanah/i.test(vo)) expect(vo).toContain('delapan puluh delapan');
    }
  });
});

describe('kalimat selalu beda & nada ajakan', () => {
  const input = { ...base, cluster: 'Osaka' as Cluster, persona: 'P2' as PersonaCode, funnel: 'BOFU' as const, delivery: 'PRESENTER' as Delivery, seed: 's1' };

  it('video berikutnya tidak mengulang kalimat video sebelumnya', () => {
    const recentLines: string[] = [];
    const seen: string[][] = [];
    for (let i = 0; i < 4; i++) {
      const sb = planSellingVideo({ ...input, seed: `s${i}`, recentLines: [...recentLines], recentHooks: seen.map((v) => v[0]) as any });
      const lines = sb.clips.map((c) => c.vo);
      for (const l of lines) expect(recentLines).not.toContain(l);
      recentLines.push(...lines);
      seen.push([sb.hook]);
    }
  });

  it('pembuka bervariasi antar slot', () => {
    const hooks = new Set<string>();
    for (const funnel of FUNNELS) for (let i = 0; i < 12; i++) hooks.add(planSellingVideo({ ...input, funnel, seed: `v${i}` }).clips[0].vo);
    expect(hooks.size).toBeGreaterThanOrEqual(15);
  });

  it('dialog tunggal mengalir ala v4 (tanpa pecah then) + suku kata rapat di PRESENTER & POV', () => {
    for (const delivery of ['PRESENTER', 'POV'] as Delivery[]) {
      for (let i = 0; i < 20; i++) {
        const sb = planSellingVideo({ ...input, delivery, funnel: FUNNELS[i % 3], seed: `t${i}` });
        for (const c of sb.clips) {
          expect(c.prompt).toContain('DIALOGUE: ');
          expect(c.prompt).not.toMatch(/"\s*\([^)]+\)\s*then\s*"/);
          expect(c.prompt).not.toContain('monotone or flat voice');
          expect(c.vo.toLowerCase()).not.toContain('water heater');
          const syl = syllables(c.vo);
          expect(syl).toBeGreaterThanOrEqual(SELL_VO_MIN_SYL);
          expect(syl).toBeLessThanOrEqual(SELL_VO_MAX_SYL);
        }
        if (delivery === 'PRESENTER') {
          expect(sb.clips[0].prompt).toContain('natural confident body language');
        }
        expect(sb.clips[3].prompt).toContain('lifting warmly and brightly on the invitation at the end');
      }
    }
  });

  it('hook clubhouse untuk Osaka memakai render clubhouse Nagoya', () => {
    for (let i = 0; i < 40; i++) {
      const sb = planSellingVideo({ ...input, funnel: 'TOFU', seed: `c${i}` });
      if (sb.hook === 'CLUBHOUSE') {
        expect(sb.clips[0].frame).toBe('CLUBHOUSE');
        return;
      }
    }
    throw new Error('hook CLUBHOUSE tidak pernah terpilih');
  });
});
