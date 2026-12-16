import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // Full-suite runs spawn one worker per file; under Windows resource pressure
    // jsdom suites can exceed the default 5s timeout without product failures.
    testTimeout: 15000,
    hookTimeout: 15000,
    maxWorkers: 8,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
