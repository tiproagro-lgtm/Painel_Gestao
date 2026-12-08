// Copia um banco SQLite do painel (versão 1.2.0 ou anterior) para o PostgreSQL configurado em DATABASE_URL.
// Uso: npm run migrar-sqlite -- data/painel.sqlite [--demo] [--substituir]
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import { databaseSchema, openDatabase, tables } from './db.js';

const args = process.argv.slice(2);
const demo = args.includes('--demo');
const replace = args.includes('--substituir');
const source = resolve(args.find((arg) => !arg.startsWith('--')) || (demo ? 'data/demo.sqlite' : 'data/painel.sqlite'));
const identityTables = ['access_log', 'meeting_invites'];

if (!existsSync(source)) {
  console.error('Arquivo SQLite não encontrado: ' + source);
  process.exit(1);
}

const sqlite = new DatabaseSync(source, { readOnly: true });
const present = new Set(sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name));
if (!present.has('workspace')) {
  console.error('O arquivo não parece ser um banco do Painel de Gestão (tabela workspace ausente).');
  process.exit(1);
}
const workspace = sqlite.prepare('SELECT mode FROM workspace WHERE id = 1').get();
if (workspace && workspace.mode !== (demo ? 'demo' : 'normal')) {
  console.error(`Este arquivo é do modo "${workspace.mode}". ${demo ? 'Remova' : 'Use'} a opção --demo.`);
  process.exit(1);
}

const db = await openDatabase({ schema: databaseSchema(demo), max: 1 });
const columnsOf = async (table) => (await db.all(
  'SELECT column_name FROM information_schema.columns WHERE table_schema = ? AND table_name = ? ORDER BY ordinal_position',
  db.schema, table)).map((row) => row.column_name);
const plain = (row) => Object.fromEntries(Object.entries(row).map(([key, value]) =>
  [key, value instanceof Uint8Array ? Buffer.from(value) : typeof value === 'bigint' ? Number(value) : value]));

try {
  const summary = await db.transaction(async () => {
    const existing = await db.get('SELECT count(*) AS total FROM workspace');
    if (existing.total && !replace) {
      throw new Error(`O schema "${db.schema}" já tem dados do painel. Use --substituir para apagar e copiar de novo.`);
    }
    await db.exec(`TRUNCATE ${tables.join(', ')} RESTART IDENTITY`);
    const counts = {};
    for (const table of tables) {
      if (!present.has(table)) { counts[table] = 0; continue; }
      const target = await columnsOf(table);
      const sourceColumns = sqlite.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name);
      const columns = target.filter((name) => sourceColumns.includes(name));
      const select = sqlite.prepare(`SELECT ${columns.join(', ')} FROM ${table}`);
      select.setReadBigInts(true);
      const insert = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
      let total = 0;
      for (const row of select.iterate()) {
        const value = plain(row);
        await db.run(insert, ...columns.map((name) => value[name]));
        total++;
      }
      counts[table] = total;
      if (identityTables.includes(table)) {
        await db.get(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), GREATEST((SELECT max(id) FROM ${table}), 1),
          (SELECT max(id) FROM ${table}) IS NOT NULL)`);
      }
    }
    // Conferência: quantidade de linhas e conteúdo do painel iguais aos do SQLite.
    for (const table of tables) {
      const { total } = await db.get(`SELECT count(*) AS total FROM ${table}`);
      if (total !== counts[table]) throw new Error(`Conferência falhou em ${table}: ${total} de ${counts[table]} linhas.`);
    }
    if (workspace) {
      const before = sqlite.prepare('SELECT revision, data FROM workspace WHERE id = 1').get();
      const after = await db.get('SELECT revision, data FROM workspace WHERE id = 1');
      if (after.revision !== before.revision || !isDeepStrictEqual(JSON.parse(after.data), JSON.parse(before.data))) {
        throw new Error('Conferência falhou: os dados do painel ficaram diferentes.');
      }
      for (const { id, content } of sqlite.prepare('SELECT id, content FROM attachments').all()) {
        const copy = await db.get('SELECT content FROM attachments WHERE id = ?', id);
        if (!copy || !Buffer.from(content).equals(copy.content)) throw new Error('Conferência falhou no anexo ' + id + '.');
      }
    }
    return counts;
  });
  console.log(`Migração concluída de ${source} para o schema "${db.schema}":`);
  for (const [table, total] of Object.entries(summary)) console.log(`  ${table.padEnd(22)} ${total}`);
} catch (error) {
  console.error('Migração cancelada, nada foi gravado no PostgreSQL.');
  console.error(error.message);
  process.exitCode = 1;
} finally {
  sqlite.close();
  await db.close();
}
