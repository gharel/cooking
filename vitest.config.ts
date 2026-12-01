import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/domaine/**/*.test.ts', 'tests/donnees/**/*.test.ts', 'tests/relais/**/*.test.ts'],
    environment: 'node',
  },
});
