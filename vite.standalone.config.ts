import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const standaloneHtml = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Visão Challenge Standalone</title>
    <style>
      :root {
        color-scheme: dark;
        --game-width: 720;
        --game-height: 1280;
      }

      * {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        min-height: 100%;
        background:
          radial-gradient(circle at top, rgba(141, 179, 75, 0.1), transparent 28%),
          #02060d;
        font-family: Arial, sans-serif;
      }

      body {
        display: grid;
        place-items: center;
        padding: 20px;
      }

      .shell {
        position: relative;
        width: min(
          calc(var(--game-width) * 1px),
          calc(100dvh * var(--game-width) / var(--game-height)),
          calc(100vw - 40px)
        );
        aspect-ratio: var(--game-width) / var(--game-height);
        border-radius: 24px;
        overflow: hidden;
        background: #07111f;
        box-shadow:
          0 28px 64px rgba(0, 0, 0, 0.65),
          0 0 0 1px rgba(141, 179, 75, 0.12);
      }

      #game-root {
        width: 100%;
        height: 100%;
      }

      #game-root canvas {
        display: block;
        max-width: 100%;
        max-height: 100%;
      }

      .fullscreen-btn {
        position: absolute;
        right: 10px;
        bottom: 10px;
        width: 42px;
        height: 42px;
        border: none;
        border-radius: 10px;
        background: rgba(0, 0, 0, 0.5);
        color: #fff;
        cursor: pointer;
        font-size: 18px;
      }
    </style>
    <script src="./assets/standalone.js" defer></script>
  </head>
  <body>
    <div class="shell" id="game-shell">
      <div id="game-root"></div>
      <button class="fullscreen-btn" id="fullscreen-btn" type="button" aria-label="Tela cheia">
        ⛶
      </button>
    </div>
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
      entry: resolve(__dirname, 'src/game/standalone.ts'),
      formats: ['iife'],
      name: 'VisaoGameStandalone',
      fileName: () => 'standalone.js'
    },
    rollupOptions: {
      output: {
        entryFileNames: 'assets/standalone.js',
        inlineDynamicImports: true
      }
    }
  }
});
