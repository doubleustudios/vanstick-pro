import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths, so the build works at https://<owner>.github.io/vanstick-pro/
  // and from any other folder it is served from.
  base: './',
  build: {
    // Phaser alone is about 1.2 MB minified; that is expected for this game.
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
  },
});
