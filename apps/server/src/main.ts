import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app';
import { openDb, seedIfEmpty } from './db';

const port = Number(process.env.PORT ?? 3000);
const dbPath = process.env.DATABASE_PATH ?? './data/starsprout.db';
mkdirSync(dirname(dbPath), { recursive: true });
const { db } = openDb(dbPath);
if (process.env.CONTENT_SEED_ON_BOOT !== 'false') {
  const seeded = seedIfEmpty(db);
  console.log(seeded ? 'seeded question banks from packages/content' : 'database already has content');
}
const app = createApp({
  db,
  adminPasswordHash: process.env.ADMIN_PASSWORD_HASH ?? '',
  sessionSecret: process.env.SESSION_SECRET ?? '',
  secureCookies: process.env.NODE_ENV === 'production',
});

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`starsprout-server listening on http://localhost:${info.port}`);
});
