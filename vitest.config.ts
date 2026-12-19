import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/tests/**/*.test.ts'],
    exclude: ['tests/integration/**', 'packages/**', 'node_modules/**', 'dist/**'],
  },
});
