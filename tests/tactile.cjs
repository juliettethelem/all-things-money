// Au doigt, une liste déroulante ne doit pas reprendre le focus après le choix : node tests/tactile.cjs
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, srv = http.createServer((q, r) => fs.readFile(path.join(__dirname, '..', q.url.split(/[?#]/)[0].replace(/\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(q.url.split(/[?#]/)[0]) || '.html'] || 'text/plain' }); r.end(d); }));
(async () => {
  await new Promise(f => srv.listen(0, f)); const b = await chromium.launch(), c = await b.newContext(devices['iPhone 13']), p = await c.newPage(); p.setDefaultTimeout(5000); await c.route(/^https:/, r => r.abort());
  await p.goto(`http://localhost:${srv.address().port}/`); assert.ok(await p.evaluate(() => matchMedia('(pointer:coarse)').matches));
  await p.tap('[data-a=sans]'); await p.tap('[data-a=cpt]'); await p.fill('#d-n', 'Daily'); await p.fill('#d-amt', '1000'); await p.tap('#df button.solid'); await p.tap('[data-a=premier]'); await p.tap('.fin [data-go=mois]'); await p.tap('[data-a=dep]'); await p.fill('#d-amt', '50');
  for (const [s, v] of [['#d-cat', 'c_resto'], ['#d-cat', 'c_pro'], ['#d-cat', 'c_courses'], ['#d-cur', 'KES']]) { await p.focus(s); await p.selectOption(s, v); assert.equal(await p.inputValue(s), v); assert.notEqual(await p.evaluate(() => document.activeElement.tagName), 'SELECT'); assert.equal(await p.inputValue('#d-amt'), '50'); }
  await p.tap('#df button.solid'); assert.equal(await p.locator('[data-del]').count(), 1); await p.tap('[data-del]'); assert.equal(await p.locator('[data-del]').count(), 0); await p.tap('[data-a=annuler]'); assert.equal(await p.locator('[data-del]').count(), 1);
  // depuis la fenêtre d'une catégorie : elle se ferme, et Annuler reste utilisable
  await p.tap('[data-cat=c_courses]'); await p.tap('#dlg [data-del]'); assert.equal(await p.locator('#dlg').isVisible(), false); assert.equal(await p.locator('#app [data-del]').count(), 0); await p.tap('[data-a=annuler]'); assert.equal(await p.locator('#app [data-del]').count(), 1);
  console.log('tactile ok'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
