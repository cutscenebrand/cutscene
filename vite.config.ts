import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv, type Plugin} from 'vite';
import fs from 'fs';
import {allFiles, homeHead, homeWords, readItems} from './src/server/discovery';

/** Describes the shop to search engines and AI assistants, and writes their pages into the build. */
const discovery = (site: string): Plugin => {
  let out = 'dist', building = false;
  const items = () => { const data = JSON.parse(fs.readFileSync('public/static-data.json', 'utf8')); return readItems(data.products ?? [], Object.fromEntries((data.collections ?? []).map((c: any) => [c.id, c.name]))); };
  return {
    name: 'cutscene-discovery',
    configResolved(config) { out = config.build.outDir; building = config.command === 'build'; },
    transformIndexHtml: (html) => html.replace('</title>', () => `</title>\n    ${homeHead(site, items()[0]?.picture)}`).replace('<div id="root"></div>', () => `<div id="root"></div>\n    ${homeWords(site)}`),
    closeBundle() {
      if (!building) return;
      for (const [file, text] of allFiles(site, items())) { const to = path.join(out, file); fs.mkdirSync(path.dirname(to), {recursive: true}); fs.writeFileSync(to, text); }
    },
  };
};

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    base: '/',
    plugins: [react(), tailwindcss(), discovery((env.PUBLIC_SITE_URL || 'https://yossamr.github.io/cutscene-store').replace(/\/+$/, ''))],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        'node-fetch': 'cross-fetch',
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
