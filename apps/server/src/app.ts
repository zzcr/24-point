import { Hono } from 'hono';
import { HealthSchema } from '@starsprout/shared';

export interface ServerDeps {
  contentVersion: () => number;
}

export function createApp(deps: ServerDeps) {
  const app = new Hono();

  app.get('/api/health', (c) => {
    const body = HealthSchema.parse({
      ok: true,
      service: 'starsprout-server',
      contentVersion: deps.contentVersion(),
    });
    return c.json(body);
  });

  app.notFound((c) => c.json({ error: { code: 'not_found', message: '接口不存在' } }, 404));

  return app;
}

export type AppType = ReturnType<typeof createApp>;
