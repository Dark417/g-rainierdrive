import { defineConfig } from 'vitest/config';
import { reportPlugin } from './tools/dev/report-plugin.ts';

export default defineConfig({
  plugins: [reportPlugin()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
