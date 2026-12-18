import { describe, expect, it } from 'bun:test';
import { buildPropertyAdBrief, listPropertyTopics, type PropertyKnowledgeInput } from '../server/ad-property-knowledge';

const input: PropertyKnowledgeInput = {
  projectId: 'the-park-sukoharjo',
  projectName: 'Nama proyek dari registry',
  central: { title: 'Knowledge aktif', version: 4, updatedAt: '2026-12-01', sourceDocIds: ['dok-1'], masterMarkdown: '# Lokasi\nKeterangan lokasi dari dokumen.\n\n# Fasilitas\nKeterangan fasilitas dari dokumen.' },
};
const request = (revision: string) => ({ revision, topicId: 'surat:1', knowledgeIds: ['knowledge:1'], audience: 'Keluarga', objective: 'Perkenalan', sceneCount: 3 });

describe('brief iklan dari knowledge aktif', () => {
  it('menyediakan pilihan Surat Cinta dan hanya memakai knowledge pilihan sebagai klaim brief', () => {
    const topics = listPropertyTopics(input);
    expect(topics.loveLetter).toHaveLength(99);
    const result = buildPropertyAdBrief(input, request(topics.revision));
    expect(result.brief.product).toBe(input.projectName);
    expect(result.brief.facts).toHaveLength(1);
    expect(result.brief.facts[0]).toContain('Keterangan lokasi dari dokumen.');
    expect(result.brief.facts[0]).not.toContain('Keterangan fasilitas dari dokumen.');
    expect(result.references[0].sourceDocIds).toEqual(['dok-1']);
    expect(result.topic.id).toBe('surat:1');
    expect(result.brief.visualDirection).toContain(topics.loveLetter[0].title);
    expect(result.brief.visualDirection).toContain('bukan fakta terverifikasi');
    expect(JSON.stringify(result.brief)).not.toContain(topics.loveLetter[0].narrative);
  });

  it('membedakan Surat Cinta viewer dan stage serta mengisolasi proyek lain', () => {
    const stage = { status: 'COMPLETED', version: 7, payload: { points: [{ number: 3, title: 'Judul tersimpan', narrative: 'Isi tersimpan', category: 'Kategori' }] } };
    const topics = listPropertyTopics({ ...input, letterStage: stage });
    expect(topics.loveLetter).toHaveLength(100);
    expect(topics.loveLetter.find(p => p.id === 'surat-stage:3')?.citation).toContain('versi 7');
    expect(topics.loveLetter.find(p => p.id === 'surat:3')).toBeDefined();
    expect(listPropertyTopics({ ...input, projectId: 'proyek-lain' }).loveLetter).toEqual([]);
  });

  it('menolak knowledge kosong, bagian hilang, dan revisi yang telah berubah', () => {
    expect(listPropertyTopics({ ...input, central: { ...input.central!, masterMarkdown: '' } }).source).toBe('the_park_kb');
    expect(() => listPropertyTopics({ ...input, projectId: 'lain', central: null })).toThrow();
    const topics = listPropertyTopics(input);
    expect(() => buildPropertyAdBrief(input, { ...request(topics.revision), knowledgeIds: [] })).toThrow();
    expect(() => buildPropertyAdBrief(input, { ...request(topics.revision), knowledgeIds: ['knowledge:100'] })).toThrow();
    const updated = { ...input, central: { ...input.central!, masterMarkdown: '# Baru\nFakta baru' } };
    expect(() => buildPropertyAdBrief(updated, request(topics.revision))).toThrow();
  });

  it('memakai KB viewer hanya untuk The Park dan mengecualikan fakta kedaluwarsa', () => {
    const park = { projectId: 'the-park-sukoharjo' };
    const before = listPropertyTopics(park, '2026-12-31');
    const after = listPropertyTopics(park, '2027-01-01');
    expect(before.source).toBe('the_park_kb');
    expect(before.knowledge.some(f => f.id === 'kb:KB-TIPE-02')).toBe(true);
    expect(after.knowledge.some(f => f.id === 'kb:KB-TIPE-02')).toBe(false);
    expect(() => buildPropertyAdBrief(park, { ...request(before.revision), knowledgeIds: ['kb:KB-TIPE-02'] }, '2027-01-01')).toThrow();
  });

  it('mengikat topik knowledge ke rujukannya dan tidak menduplikasi bagian', () => {
    const topics = listPropertyTopics(input);
    const result = buildPropertyAdBrief(input, { ...request(topics.revision), topicId: 'knowledge:2', knowledgeIds: ['knowledge:2'] });
    expect(result.references).toHaveLength(1);
    expect(result.brief.keyMessage).toContain('Keterangan fasilitas dari dokumen.');
  });
});
