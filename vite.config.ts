import { defineConfig } from 'vite';

function resolveBasePath(): string {
  if (process.env.VITE_BASE_PATH) {
    return process.env.VITE_BASE_PATH;
  }
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
  if (process.env.GITHUB_ACTIONS === 'true' && repo) {
    return `/${repo}/`;
  }
  return './';
}

export default defineConfig({
  base: resolveBasePath(),
  server: {
    open: false,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
