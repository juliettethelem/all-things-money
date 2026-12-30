// Refait les icônes à partir du dessin du bocal : node outils/icones.cjs (demande Playwright)
const { chromium } = require('playwright'), { join } = require('path');
(async () => { const { bocal } = await import(join(__dirname, '../js/dessins.js')), b = await chromium.launch();
  for (const t of [180, 192, 512]) { const p = await b.newPage({ viewport: { width: t, height: t } }); await p.setContent(`<style>body{margin:0;background:#e6ece6;display:grid;place-items:center;height:100vh}svg{height:70vh}</style>${bocal('', true)}`); await p.screenshot({ path: join(__dirname, `../icones/bocal-${t}.png`) }); }
  await b.close(); })();
