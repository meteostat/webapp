import { defineConfig } from 'vitest/config';

// Unit tests for the content pipeline, redirects and worker helpers (Node environment, no Vue)
export default defineConfig({
  test: {
    environment: 'node',
    include: ['plugins/**/*.test.ts', 'src/**/*.test.ts'],
    testTimeout: 30000
  }
});
