import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

const standaloneHtml = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Visão Challenge Standalone</title>
    <link rel="stylesheet" href="./assets/standalone.css" />
    <script src="./assets/standalone.js" defer><\/script>
  </head>
  <body>
    <div id="app"></div>
  </body>
</html>
`;

export default defineConfig({
  base: './',
  publicDir: 'static',
  resolve: {
    alias: {
      $lib: resolve(__dirname, 'src/lib')
    }
  },
  plugins: [
    svelte(),
    {
      name: 'standalone-html-emitter',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'index.html',
          source: standaloneHtml
        });
      }
    }
  ],
  build: {
    outDir: 'standalone-dist',
    emptyOutDir: true,
    lib: {
      entry: resolve(__dirname, 'src/game/standalone-entry.ts'),
      formats: ['iife'],
      name: 'VisaoGameStandalone',
      fileName: () => 'standalone.js'
    },
    rollupOptions: {
      output: {
        entryFileNames: 'assets/standalone.js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.names?.some((n) => n.endsWith('.css'))) return 'assets/standalone.css';
          return 'assets/[name][extname]';
        },
        inlineDynamicImports: true
      }
    }
  }
});
