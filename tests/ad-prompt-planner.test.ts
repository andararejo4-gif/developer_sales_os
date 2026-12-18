import { describe, expect, it } from 'bun:test';
import { AdPromptPlannerError, brandTerms, expectedSceneRoles, planAdPrompts, type AdPromptBrief } from '../server/ad-prompt-planner';

const brief: AdPromptBrief = {
  product: 'The Park Townhouse',
  audience: 'Keluarga muda',
  objective: 'Perkenalan',
  keyMessage: 'Hunian nyaman dan tenang',
  facts: [],
  sceneCount: 4,
  cluster: 'Nagoya',
  houseType: 'PLATINUM',
};

const continuity = {
  character: 'Rina, wanita 30-an, blus krem, rambut hitam sebahu.',
  route: 'Gerbang cluster, jalan paving, fasad rumah, ruang tamu, lalu gerbang lagi.',
  lightRule: 'EDU blue hour, REVEAL sampai CTA golden hour, interior terang.',
  cameraRule: 'Kamera mengikuti pelan dari belakang tanpa lompatan POV.',
};

const baseScene = {
  hook: 'Pulang yang tenang',
  imagePrompt: 'Rina berjalan pelan dari belakang menyusuri jalan paving.',
  videoPrompt: 'Kamera mendorong pelan mengikuti langkahnya.',
  narration: 'Rumah yang tenang dimulai dari lingkungannya.',
  subtitle: 'Rumah yang tenang dimulai dari lingkungannya.',
  motion: 'push_in',
  durationSec: 6,
  educationPoint: 'Lingkungan tenang adalah kriteria pertama memilih rumah.',
};

const scene = (overrides: Record<string, unknown>) => ({ ...baseScene, ...overrides });

const plan = {
  title: 'Pulang',
  continuity,
  characterReferences: [{ name: 'Rina', imagePrompt: 'Wanita 30-an blus krem rambut hitam' }],
  scenes: [
    scene({ sceneRole: 'EDU', shotType: 'STREET_ROW', light: 'BLUE_HOUR' }),
    scene({
      sceneRole: 'REVEAL', shotType: 'FACADE_HERO', light: 'GOLDEN_HOUR',
      narration: 'The Park Townhouse menghadirkan ketenangan itu.',
      subtitle: 'The Park Townhouse menghadirkan ketenangan itu.',
      educationPoint: '',
    }),
    scene({
      sceneRole: 'PROOF', shotType: 'INTERIOR_LIVING', light: 'BRIGHT_INTERIOR', motion: 'pan_left',
      narration: 'Ruang lapang untuk keluarga The Park Townhouse.',
      subtitle: 'Ruang lapang untuk keluarga The Park Townhouse.',
      educationPoint: '',
    }),
    scene({
      sceneRole: 'CTA', shotType: 'GATE', light: 'GOLDEN_HOUR', motion: 'drift_up',
      narration: 'Hubungi kami untuk melihat The Park Townhouse.',
      subtitle: 'Hubungi kami untuk melihat The Park Townhouse.',
      educationPoint: '',
    }),
  ],
};

const optionsFor = (body: string, status = 200) => ({ apiKey: 'test', fetch: (async () => new Response(body, { status })) as typeof fetch });
const envelope = (content: string, finish_reason = 'stop') => JSON.stringify({ choices: [{ finish_reason, message: { content } }] });

describe('output AI perencana iklan', () => {
  it('menerima JSON berpagar kode dan streaming SSE dengan kontrak edukasi + referensi', async () => {
    const fenced = await planAdPrompts(brief, optionsFor(envelope('```json\n' + JSON.stringify(plan) + '\n```')));
    expect(fenced.title).toBe('Pulang');
    expect(fenced.continuity).toEqual(continuity);
    expect(fenced.characterReferences).toEqual(plan.characterReferences);
    expect(fenced.scenes.map(item => item.sceneRole)).toEqual(['EDU', 'REVEAL', 'PROOF', 'CTA']);
    expect(fenced.scenes[0]).toMatchObject(plan.scenes[0]);
    expect(fenced.scenes[0].referenceFile).toMatch(/^rv2-N\d+\.jpg$/);
    expect(fenced.scenes[0].referenceKey).toBe(fenced.scenes[0].referenceFile.replace(/^rv2-|\.jpg$/g, ''));
    expect(fenced.scenes[0].referenceArchitecture.length).toBeGreaterThan(40);
    expect(new Set(fenced.scenes.map(item => item.referenceKey)).size).toBe(4);
    expect(fenced.scenes[2].referenceFile).toMatch(/^rv2-I/);

    const content = JSON.stringify(plan);
    const sse = [content.slice(0, 30), content.slice(30)].map(part => `data: ${JSON.stringify({ choices: [{ delta: { content: part } }] })}\n\n`).join('') +
      `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`;
    const streamed = await planAdPrompts(brief, optionsFor(sse));
    expect(streamed.scenes[0].referenceFile).toBe(fenced.scenes[0].referenceFile);
  });

  it('meminta strategi emosi, edukasi dulu, cahaya solusi, marketing di akhir, dan menu referensi', async () => {
    let sent = '';
    const capture = { apiKey: 'test', fetch: (async (_url: string, init?: RequestInit) => {
      sent = String(init?.body || '');
      return new Response(envelope(JSON.stringify(plan)), { status: 200 });
    }) as unknown as typeof fetch };
    await planAdPrompts(brief, capture);
    expect(sent).toContain('pain point lembut');
    expect(sent).toContain('tidak menakut-nakuti');
    expect(sent).toContain('tanpa musik');
    expect(sent).toContain('cahaya solusi');
    expect(sent).toContain('adegan 1=EDU, adegan 2=REVEAL, adegan 3=PROOF, adegan 4=CTA');
    expect(sent).toContain('Menu shot + light tersedia');
    expect(sent).toContain('shows');
    expect(sent).toContain('STREET_ROW');
  });

  it('menolak JSON rusak, respons terpotong, dan SSE tidak lengkap', async () => {
    for (const body of [envelope('{'), envelope(JSON.stringify(plan), 'length'), 'data: {"choices":[{"delta":{"content":"{}"}}]}\n\n']) {
      await expect(planAdPrompts(brief, optionsFor(body))).rejects.toMatchObject({ code: 'RESPONSE' });
    }
  });

  it('menolak adegan yang hilang, kosong, salah tipe, atau metadata gerak tidak valid', async () => {
    const badPlans = [
      { ...plan, scenes: [] },
      { ...plan, characterReferences: [] },
      { ...plan, continuity: { ...continuity, route: ' ' } },
      { ...plan, continuity: null },
      { ...plan, scenes: [{ ...plan.scenes[0], hook: '  ' }, ...plan.scenes.slice(1)] },
      { ...plan, scenes: [{ ...plan.scenes[0], subtitle: 12 }, ...plan.scenes.slice(1)] },
      { ...plan, scenes: [{ ...plan.scenes[0], shotType: 'UNKNOWN' }, ...plan.scenes.slice(1)] },
      { ...plan, scenes: [{ ...plan.scenes[0], light: 'NOON' }, ...plan.scenes.slice(1)] },
      { ...plan, scenes: [{ ...plan.scenes[0], motion: 'whip' }, ...plan.scenes.slice(1)] },
      { ...plan, scenes: [{ ...plan.scenes[0], durationSec: 0 }, ...plan.scenes.slice(1)] },
      { ...plan, scenes: [{ ...plan.scenes[0], durationSec: 13 }, ...plan.scenes.slice(1)] },
      { ...plan, scenes: [{ ...plan.scenes[0], sceneRole: 'PROMO' }, ...plan.scenes.slice(1)] },
      { ...plan, scenes: [{ ...plan.scenes[0], educationPoint: '' }, ...plan.scenes.slice(1)] },
      { ...plan, characterReferences: [{ name: 'Ibu', imagePrompt: null }] },
    ];
    for (const bad of badPlans) {
      await expect(planAdPrompts(brief, optionsFor(envelope(JSON.stringify(bad))))).rejects.toMatchObject({ code: 'RESPONSE' });
    }
  });

  it('menolak urutan peran salah, brand di fase edukasi, hard-sell, dan CTA tanpa ajakan', async () => {
    const cases: Record<string, unknown>[] = [
      // marketing di awal (urutan peran salah)
      { ...plan, scenes: [{ ...plan.scenes[0], sceneRole: 'REVEAL', narration: 'The Park Townhouse ada di sini.', subtitle: 'The Park Townhouse ada di sini.', educationPoint: '' }, { ...plan.scenes[1], sceneRole: 'EDU', educationPoint: 'Poin edukasi.' }, ...plan.scenes.slice(2)] },
      // brand muncul di EDU
      { ...plan, scenes: [{ ...plan.scenes[0], narration: 'The Park Townhouse terasa tenang.', subtitle: 'The Park Townhouse terasa tenang.' }, ...plan.scenes.slice(1)] },
      // brand tidak muncul sama sekali di fase marketing
      { ...plan, scenes: [plan.scenes[0], { ...plan.scenes[1], narration: 'Ketenangan itu hadir di sini.', subtitle: 'Ketenangan itu hadir di sini.' }, { ...plan.scenes[2], narration: 'Ruang lapang untuk keluarga.', subtitle: 'Ruang lapang untuk keluarga.' }, { ...plan.scenes[3], narration: 'Hubungi kami untuk informasi.', subtitle: 'Hubungi kami untuk informasi.' }] },
      // hard sell
      { ...plan, scenes: [plan.scenes[0], { ...plan.scenes[1], narration: 'Promo terbatas The Park Townhouse.', subtitle: 'Promo terbatas The Park Townhouse.' }, ...plan.scenes.slice(2)] },
      // CTA tanpa ajakan
      { ...plan, scenes: [...plan.scenes.slice(0, 3), { ...plan.scenes[3], narration: 'The Park Townhouse ada untuk Anda.', subtitle: 'The Park Townhouse ada untuk Anda.' }] },
    ];
    for (const bad of cases) {
      await expect(planAdPrompts(brief, optionsFor(envelope(JSON.stringify(bad))))).rejects.toMatchObject({ code: 'RESPONSE' });
    }
  });

  it('menolak shot/cahaya di luar menu, lompatan cahaya, dan shot berulang berurutan', async () => {
    const cases: Record<string, unknown>[] = [
      // aerial tidak ada di Nagoya
      { ...plan, scenes: [{ ...plan.scenes[0], shotType: 'AERIAL' }, ...plan.scenes.slice(1)] },
      // dua adegan EDU dengan cahaya berbeda
      { ...plan, sceneCount: 5, scenes: [plan.scenes[0], scene({ sceneRole: 'EDU', shotType: 'FACADE_HERO', light: 'GOLDEN_HOUR' }), ...plan.scenes.slice(1)] },
      // perubahan cahaya baru terjadi di PROOF (bukan REVEAL)
      { ...plan, scenes: [plan.scenes[0], { ...plan.scenes[1], light: 'BLUE_HOUR', shotType: 'FACADE_HERO' }, { ...plan.scenes[2], light: 'GOLDEN_HOUR', shotType: 'CLUBHOUSE' }, { ...plan.scenes[3], light: 'GOLDEN_HOUR', shotType: 'GATE' }] },
      // shot sama berurutan
      { ...plan, scenes: [plan.scenes[0], { ...plan.scenes[1], shotType: 'STREET_ROW' }, ...plan.scenes.slice(2)] },
    ];
    for (const bad of cases) {
      await expect(planAdPrompts(brief, optionsFor(envelope(JSON.stringify(bad))))).rejects.toMatchObject({ code: 'RESPONSE' });
    }
  });

  it('menjaga jumlah adegan, menyamakan subtitle, dan memvalidasi 10 adegan (7 EDU + REVEAL + PROOF + CTA)', async () => {
    expect(expectedSceneRoles(10)).toEqual(['EDU', 'EDU', 'EDU', 'EDU', 'EDU', 'EDU', 'EDU', 'REVEAL', 'PROOF', 'CTA']);
    expect(expectedSceneRoles(1)).toEqual(['CTA']);
    expect(expectedSceneRoles(3)).toEqual(['EDU', 'REVEAL', 'CTA']);
    expect(brandTerms('The Park Townhouse')).toEqual(['the park townhouse', 'the park']);
    expect(brandTerms('The Park Townhouse Sukoharjo')).toEqual(['the park townhouse sukoharjo', 'the park townhouse', 'the park']);
    expect(brandTerms('Rumah')).toEqual([]);

    const shots = [
      ['STREET_ROW', 'BLUE_HOUR', 'EDU'],
      ['GATE', 'BLUE_HOUR', 'EDU'],
      ['FACADE_HERO', 'BLUE_HOUR', 'EDU'],
      ['GARAGE_ENTRY', 'BLUE_HOUR', 'EDU'],
      ['INTERIOR_LIVING', 'BRIGHT_INTERIOR', 'EDU'],
      ['INTERIOR_KITCHEN', 'BRIGHT_INTERIOR', 'EDU'],
      ['TERRACE', 'BRIGHT_INTERIOR', 'EDU'],
      ['FACADE_HERO', 'GOLDEN_HOUR', 'REVEAL'],
      ['CLUBHOUSE', 'GOLDEN_HOUR', 'PROOF'],
      ['GATE', 'GOLDEN_HOUR', 'CTA'],
    ];
    const scenes = shots.map(([shotType, light, role], index) => scene({
      shotType, light, sceneRole: role, motion: ['push_in', 'pan_left', 'drift_up'][index % 3],
      narration: role === 'EDU' ? `Pelajaran penting nomor ${index + 1}.` : role === 'CTA' ? 'Hubungi kami untuk melihat The Park Townhouse.' : `The Park Townhouse hadir untuk keluarga ${index + 1}.`,
      subtitle: role === 'EDU' ? `Pelajaran penting nomor ${index + 1}.` : role === 'CTA' ? 'Hubungi kami untuk melihat The Park Townhouse.' : `The Park Townhouse hadir untuk keluarga ${index + 1}.`,
      educationPoint: role === 'EDU' ? `Poin edukasi ${index + 1}.` : '',
    }));
    const result = await planAdPrompts({ ...brief, sceneCount: 10 }, optionsFor(envelope(JSON.stringify({ ...plan, scenes }))));
    expect(result.scenes).toHaveLength(10);
    expect(result.scenes.map(item => item.sceneRole)).toEqual(expectedSceneRoles(10));
    expect(new Set(result.scenes.map(item => item.referenceKey)).size).toBe(10);
    expect(result.scenes.every(item => item.subtitle === item.narration)).toBe(true);
    await expect(planAdPrompts({ ...brief, sceneCount: 9 }, optionsFor(envelope(JSON.stringify({ ...plan, scenes })))))
      .rejects.toMatchObject({ code: 'RESPONSE' });
  });

  it('mengembalikan kegagalan eksplisit tanpa membocorkan respons server', async () => {
    const result = planAdPrompts(brief, optionsFor('private upstream detail', 500));
    await expect(result).rejects.toBeInstanceOf(AdPromptPlannerError);
    await expect(result).rejects.toMatchObject({ code: 'REQUEST', message: '9router menolak permintaan (HTTP 500).' });
  });
});
