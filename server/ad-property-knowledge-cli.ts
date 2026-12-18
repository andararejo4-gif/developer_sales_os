import postgres from 'postgres';
import { buildPropertyAdBrief, listPropertyTopics, type PropertyBriefRequest, type PropertyKnowledgeInput } from './ad-property-knowledge';

async function loadProjectKnowledge(): Promise<PropertyKnowledgeInput> {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL belum dikonfigurasi.');
  const sql = postgres(process.env.DATABASE_URL, {
    max: 1,
    connect_timeout: 5,
    prepare: false,
    connection: { default_transaction_read_only: 'on' },
  });
  try {
    const [projects, centralRows, stages] = await Promise.all([
      sql`SELECT project_name FROM sales_os.projects_registry WHERE tenant_id = 'andara_rejo_makmur' AND project_id = 'the-park-sukoharjo' LIMIT 1`,
      sql`SELECT title, master_markdown, source_doc_ids, version, updated_at FROM sales_os.ai_central_knowledge WHERE tenant_id = 'andara_rejo_makmur' AND project_id = 'the-park-sukoharjo' LIMIT 1`,
      sql`SELECT status, version, payload FROM sales_os.project_stage_outputs WHERE tenant_id = 'andara_rejo_makmur' AND project_id = 'the-park-sukoharjo' AND stage_key = 'surat_cinta_99' LIMIT 1`,
    ]);
    if (!projects[0]) throw new Error('Proyek The Park tidak ditemukan untuk tenant yang dikonfigurasi.');
    const row = centralRows[0];
    const stage = stages[0];
    return {
      projectId: 'the-park-sukoharjo',
      projectName: String(projects[0].project_name || ''),
      central: row ? {
        title: String(row.title || ''),
        masterMarkdown: String(row.master_markdown || ''),
        sourceDocIds: row.source_doc_ids,
        version: Number(row.version),
        updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
      } : null,
      letterStage: stage ? { status: String(stage.status), version: Number(stage.version), payload: stage.payload } : null,
    };
  } finally {
    await sql.end({ timeout: 2 });
  }
}

async function main() {
  let body = '';
  for await (const chunk of process.stdin) body += chunk;
  const request = JSON.parse(body) as { operation: string; brief?: PropertyBriefRequest };
  if (request.operation !== 'topics' && (request.operation !== 'brief' || !request.brief)) throw new Error('Operasi knowledge tidak valid.');
  let input: PropertyKnowledgeInput;
  try {
    input = await loadProjectKnowledge();
  } catch {
    throw new Error('Tidak dapat memuat knowledge proyek dari database. Periksa koneksi dan konfigurasi.');
  }
  if (request.operation === 'topics') return listPropertyTopics(input);
  return buildPropertyAdBrief(input, request.brief!);
}

main().then(result => {
  process.stdout.write(JSON.stringify({ ok: true, result }) + '\n');
}).catch(error => {
  process.stdout.write(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : 'Permintaan gagal.' }) + '\n');
  process.exitCode = 1;
});
