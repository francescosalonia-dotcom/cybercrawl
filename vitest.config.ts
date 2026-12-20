import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/*/test/**/*.test.ts', 'tests/**/*.test.ts'],
    environment: 'node',
    // Balance and generator sweeps run thousands of games; a slow machine must not fail them on time.
    testTimeout: 30_000,
  },
});
