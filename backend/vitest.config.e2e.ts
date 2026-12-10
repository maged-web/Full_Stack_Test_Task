import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'e2e-secret-e2e-secret-e2e-secret-e2e-secret',
      JWT_EXPIRES_IN_SECONDS: '3600',
      LOG_LEVEL: 'silent',
    },
    fileParallelism: false,
    hookTimeout: 120_000,
  },
});
