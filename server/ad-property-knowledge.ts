import { createHash } from 'node:crypto';
import { THE_PARK_99_POINTS } from '../src/lib/love-letter/points-data';
import { THE_PARK_KB_FACTS } from '../src/lib/kb/the-park-facts';
import type { AdPromptBrief } from './ad-prompt-planner';

export interface CentralKnowledge {
  title: string;
  masterMarkdown: string;
  sourceDocIds: string[];
  version: number;
  updatedAt: string | null;
}

export interface PropertyKnowledgeInput {
  projectId: string;
  projectName?: string;
  central?: CentralKnowledge | null;
  letterStage?: { status: string; version: number; payload: unknown } | null;
}

export interface KnowledgeTopic {
  id: string;
  label: string;
  text: string;
  citation: string;
  sourceDocIds: string[];
}

export interface LetterTopic {
  id: string;
  number: number;
  title: string;
  category: string;
  narrative: string;
  citation: string;
  verification: 'perlu_dicocokkan_dengan_knowledge';
}

export interface PropertyTopics {
  source: 'central' | 'the_park_kb';
  asOf: string;
  revision: string;
  knowledge: KnowledgeTopic[];
  loveLetter: LetterTopic[];
}

export interface PropertyBriefRequest {
  revision: string;
  topicId: string;
  knowledgeIds: string[];
  audience: string;
  objective: string;
  sceneCount: number;
  language?: string;
  visualDirection?: string;
  callToAction?: string;
}

export class PropertyKnowledgeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PropertyKnowledgeError';
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function listPropertyTopics(input: PropertyKnowledgeInput, asOf = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())): PropertyTopics {
  const central = input?.central;
  const isPark = ['the-park-sukoharjo', 'proj-the-park-01'].includes(input?.projectId);
  if (!text(input?.projectId)) throw new PropertyKnowledgeError('Identitas proyek wajib diisi.');
  const hasCentral = Boolean(text(central?.masterMarkdown));
  let knowledge: KnowledgeTopic[];
  if (hasCentral && central) {
    if (!text(central.title) || !Number.isInteger(central.version) || central.version < 1 ||
        !Array.isArray(central.sourceDocIds) || !central.sourceDocIds.every(id => typeof id === 'string')) {
      throw new PropertyKnowledgeError('Knowledge terpusat tidak valid.');
    }
    const blocks = central.masterMarkdown.split(/\r?\n(?=#{1,3}\s)/).map(block => block.trim()).filter(Boolean);
    knowledge = blocks.map((block, index) => {
      const heading = block.match(/^#{1,3}\s+([^\n]+)/)?.[1]?.trim();
      return {
        id: `knowledge:${index + 1}`,
        label: heading || `Bagian ${index + 1}`,
        text: block,
        citation: `${central.title}, versi ${central.version}, bagian ${index + 1}${central.updatedAt ? `, diperbarui ${central.updatedAt}` : ''}`,
        sourceDocIds: [...central.sourceDocIds],
      };
    });
  } else {
    if (!isPark) throw new PropertyKnowledgeError('Knowledge proyek tidak tersedia.');
    knowledge = THE_PARK_KB_FACTS.filter(f => f.status === 'terverifikasi' && f.boleh_publik && f.source_citation.trim() && (!f.valid_until || f.valid_until >= asOf))
      .map(f => ({
        id: `kb:${f.fact_id}`,
        label: f.key.replace(/_/g, ' '),
        text: f.value,
        citation: `${f.source_citation}; ${f.fact_id}; src/lib/kb/the-park-facts.ts${f.valid_until ? `; berlaku sampai ${f.valid_until}` : ''}`,
        sourceDocIds: [],
      }));
  }
  const stage = input.letterStage;
  const payload = stage?.payload && typeof stage.payload === 'object' ? stage.payload as Record<string, unknown> : null;
  const stagePoints = stage?.status === 'COMPLETED' && Array.isArray(payload?.points) ? payload.points : null;
  const sources = [
    ...(isPark ? [{ points: THE_PARK_99_POINTS, stage: false }] : []),
    ...(stagePoints ? [{ points: stagePoints, stage: true }] : []),
  ];
  const loveLetter: LetterTopic[] = sources.flatMap(source => source.points.flatMap((point, index) => {
    if (!point || typeof point !== 'object') return [];
    const p = point as Record<string, unknown>;
    const title = text(p.title) || text(p.judul);
    const narrative = text(p.narrative) || text(p.description) || text(p.deskripsi) || text(p.copy);
    if (!title || !narrative) return [];
    const number = Number(p.number ?? p.id ?? index + 1);
    if (!Number.isSafeInteger(number) || number < 1) return [];
    return [{ id: `${source.stage ? 'surat-stage' : 'surat'}:${number}`, number, title, category: text(p.category) || text(p.kategori), narrative,
      citation: source.stage ? `Surat Cinta proyek ${input.projectId}, versi ${stage!.version}, poin ${number}` : `src/lib/love-letter/points-data.ts, Surat Cinta The Park #${number}`,
      verification: 'perlu_dicocokkan_dengan_knowledge' as const }];
  }));
  const revision = createHash('sha256').update(JSON.stringify({ projectId: input.projectId, knowledge, loveLetter })).digest('hex');
  return { source: hasCentral ? 'central' : 'the_park_kb', asOf, revision, knowledge, loveLetter };
}

export function buildPropertyAdBrief(input: PropertyKnowledgeInput, request: PropertyBriefRequest, asOf?: string): {
  brief: AdPromptBrief;
  references: KnowledgeTopic[];
  topic: KnowledgeTopic | LetterTopic;
  revision: string;
} {
  const topics = listPropertyTopics(input, asOf);
  if (!request || typeof request.topicId !== 'string' || !text(request.audience) || !text(request.objective) ||
      !Number.isInteger(request.sceneCount) || request.sceneCount < 1 || request.sceneCount > 10 ||
      !Array.isArray(request.knowledgeIds) || !request.knowledgeIds.every(id => typeof id === 'string' && id.trim())) {
    throw new PropertyKnowledgeError('Brief tidak valid; pilih topik, audiens, tujuan, dan 1–10 adegan.');
  }
  if (request.revision !== topics.revision) throw new PropertyKnowledgeError('Knowledge telah berubah; muat ulang pilihan topik.');
  for (const value of [request.language, request.visualDirection, request.callToAction]) {
    if (value !== undefined && !text(value)) throw new PropertyKnowledgeError('Isian opsional harus berupa teks yang tidak kosong.');
  }
  const knowledgeTopic = topics.knowledge.find(t => t.id === request.topicId);
  const topic = knowledgeTopic || topics.loveLetter.find(t => t.id === request.topicId);
  if (!topic) throw new PropertyKnowledgeError('Topik tidak tersedia.');
  const ids = [...new Set([...(knowledgeTopic ? [knowledgeTopic.id] : []), ...request.knowledgeIds])];
  if (!ids.length) throw new PropertyKnowledgeError('Pilih bagian knowledge aktif untuk mendukung topik Surat Cinta.');
  const references = ids.map(id => {
    const entry = topics.knowledge.find(t => t.id === id);
    if (!entry) throw new PropertyKnowledgeError(`Bagian knowledge tidak tersedia: ${id}`);
    return entry;
  });
  return {
    revision: topics.revision,
    topic,
    references,
    brief: {
      product: text(input.projectName) || (topics.source === 'the_park_kb' ? THE_PARK_KB_FACTS.find(f => f.fact_id === 'KB-ID-01')?.value : '') || input.projectId,
      audience: request.audience.trim(),
      objective: request.objective.trim(),
      keyMessage: references[0].text,
      facts: references.map(entry => `${entry.text}\n[Sumber: ${entry.citation}${entry.sourceDocIds.length ? `; dokumen: ${entry.sourceDocIds.join(', ')}` : ''}]`),
      sceneCount: request.sceneCount,
      ...(request.language ? { language: request.language.trim() } : {}),
      ...('title' in topic ? {
        visualDirection: `${request.visualDirection ? `${request.visualDirection.trim()}\n` : ''}Tema editorial Surat Cinta: ${topic.title}. Ini hanya inspirasi, bukan fakta terverifikasi; jangan ulangi atau simpulkan klaim dari judul kecuali didukung fakta yang diberikan.`,
      } : request.visualDirection ? { visualDirection: request.visualDirection.trim() } : {}),
      ...(request.callToAction ? { callToAction: request.callToAction.trim() } : {}),
    },
  };
}
