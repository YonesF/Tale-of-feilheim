import { defineConfig } from 'vite';

import { refreshDesktop } from './scripts/lib/desktop-watch.ts';

export default defineConfig({
  plugins: [refreshDesktop()],
  // Relative URLs, so the built game in dist/ runs from any folder or host path.
  base: './',
  build: {
    target: 'es2022',
    // public/assets already holds the panel images, so the bundles get their own folder.
    assetsDir: 'bundle',
  },
  server: {
    port: 5173,
    // Keep production credentials out of the game preview, including Windows .txt extensions.
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/GEMINIAPI.env*'] },
  },
});
