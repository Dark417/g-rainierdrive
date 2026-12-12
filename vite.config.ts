import { defineConfig } from 'vitest/config';
import { reportPlugin } from './tools/dev/report-plugin.ts';
import { sceneryCachePlugin } from './tools/dev/scenery-plugin.ts';

export default defineConfig({
  plugins: [reportPlugin(), sceneryCachePlugin()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
