import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/tests/**/*.test.ts'],
    env: { AUTOSERVICE_TEST_MEMORY: '1' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/config/**', 'src/tests/**', 'src/server.ts'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: { lines: 60, statements: 60, functions: 60, branches: 60 },
    },
  },
});
