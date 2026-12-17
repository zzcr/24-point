import { serve } from '@hono/node-server';
import { createApp } from './app';

const port = Number(process.env.PORT ?? 3000);
const app = createApp({ contentVersion: () => 0 });

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`starsprout-server listening on http://localhost:${info.port}`);
});
