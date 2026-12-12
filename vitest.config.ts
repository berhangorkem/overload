import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.ts'],
    coverage: { provider: 'v8', include: ['src/domain/**', 'src/data/queries.ts'] },
  },
});
