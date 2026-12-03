import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@moylabs/core': r('./packages/core/src/index.ts'),
      '@moylabs/engine': r('./packages/engine/src/index.ts'),
      '@moylabs/app': r('./packages/app/src/index.ts'),
      '@moylabs/sdk/browser': r('./packages/sdk/src/browser.ts'),
      '@moylabs/sdk': r('./packages/sdk/src/index.ts')
    }
  },
  test: {
    environment: 'node',
    include: ['packages/*/test/**/*.test.ts'],
    exclude: ['**/*.int.test.ts', '**/node_modules/**']
  }
});
