require('dotenv').config({ quiet: true });
const { Client } = require('pg');

function parse(key, pooled) {
  const url = new URL(process.env[key] ?? '');
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      !url.hostname.endsWith('.neon.tech') ||
      url.hostname.split('.')[0].endsWith('-pooler') !== pooled ||
      !['require', 'verify-full'].includes(url.searchParams.get('sslmode')) ||
      !url.username || !url.password || url.pathname.length < 2) {
    throw new Error(key + ' must use an authenticated, encrypted Neon ' + (pooled ? 'pooled' : 'direct') + ' endpoint.');
  }
  return url;
}

async function inspect(connectionString, label) {
  const client = new Client({ connectionString, connectionTimeoutMillis: 8000, query_timeout: 8000 });
  try {
    await client.connect();
    const { rows } = await client.query(`SELECT current_setting('transaction_read_only') AS read_only,
      current_database() AS database, current_schema() AS schema,
      to_regclass('_prisma_migrations') IS NOT NULL AS has_migrations,
      (SELECT count(*)::int FROM pg_catalog.pg_tables WHERE schemaname = current_schema()) AS tables`);
    if (rows[0].read_only !== 'off' || !rows[0].schema) throw new Error();
    console.log(label + ' reachable, writable transaction mode, ' + rows[0].tables + ' tables, Prisma history ' +
      (rows[0].has_migrations ? 'present.' : 'absent.'));
    return rows[0];
  } catch {
    throw new Error(label + ' connectivity or database state check failed.');
  } finally {
    await client.end().catch(() => undefined);
  }
}

async function main() {
  let pooled;
  let direct;
  try {
    pooled = parse('DATABASE_URL', true);
    direct = parse('DIRECT_URL', false);
  } catch {
    throw new Error('Set valid Neon pooled DATABASE_URL and direct DIRECT_URL with TLS before migration.');
  }
  if (pooled.hostname.replace('-pooler.', '.') !== direct.hostname || pooled.pathname !== direct.pathname ||
      pooled.username !== direct.username || pooled.port !== direct.port) {
    throw new Error('Neon pooled and direct URLs must identify the same endpoint, database and role.');
  }
  const a = await inspect(pooled.toString(), 'Pooled connection');
  const b = await inspect(direct.toString(), 'Direct connection');
  if (a.database !== b.database || a.schema !== b.schema) throw new Error('Database or schema mismatch.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
