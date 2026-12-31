// Deux appareils et le simulateur Firebase (auth 9099, firestore 8085), projet demo-money
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const racine = path.join(__dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => fs.readFile(path.join(racine, q.url.split(/[?#]/)[0].replace(/\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(q.url.split(/[?#]/)[0]) || '.html'] || 'text/plain' }); r.end(d); }));
const FB = { key: 'x', pid: 'demo-money', id: 'http://127.0.0.1:9099/identitytoolkit.googleapis.com', st: 'http://127.0.0.1:9099/securetoken.googleapis.com', fs: 'http://127.0.0.1:8085' };
(async () => {
  await new Promise(f => srv.listen(0, f)); const U = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), err = [];
  const app = async () => { const c = await b.newContext({ bypassCSP: true, viewport: { width: 390, height: 844 } }); await c.route(/^https:/, r => r.abort()); await c.addInitScript(x => localStorage.setItem('atm-test', JSON.stringify(x)), FB); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => err.push(e.message)); await p.goto(U); return p; };
  const D = p => p.evaluate(() => JSON.parse(localStorage['atm-donnees'] || '{}')), ok = p => p.click('#df button.solid'), sync = p => p.evaluate(async () => { const m = await import('./js/synchro.js'); document.activeElement?.blur(); for (let i = 0; m.etat.cours && i < 80; i++) await new Promise(f => setTimeout(f, 50)); await m.synchro(); return [m.etat.err, m.enAttente()]; });
  const entrer = async (p, bouton, mail) => { await p.click(`[data-a=${bouton}]`); await p.fill('#d-email', mail); await p.fill('#d-mdp', 'motdepasse1'); await ok(p); };
  const dep = async (p, m, s) => { await p.click('[data-a=dep]'); await p.fill('#d-amt', m); await p.fill('#d-shop', s); await ok(p); };
  const mail = `a${Date.now()}@ex.test`, a = await app(); await entrer(a, 'inscrire', mail); await a.waitForSelector('[data-a=cpt]');
  await a.click('[data-a=cpt]'); await a.fill('#d-n', 'Banque'); await a.fill('#d-amt', '1000'); await ok(a); await a.click('[data-a=premier]'); await a.fill('#p-c_courses', '500'); await a.click('.fin [data-go=mois]'); await dep(a, '100', 'Winners'); assert.deepEqual(await sync(a), ['', 0]);
  // deuxième appareil : tout arrive
  const z = await app(); await entrer(z, 'connecter', mail); await z.waitForSelector('[data-exp]'); assert.deepEqual(await D(z), await D(a));
  // changements des deux côtés, sur le même objet et hors connexion
  await z.context().setOffline(true); await dep(z, '50', 'Jumbo'); await z.click('.two [data-go=preparer]'); await z.fill('#p-c_resto', '300'); assert.equal((await sync(z))[0], 'réseau');
  await a.click('.two [data-go=preparer]'); await a.fill('#p-c_courses', '700'); await a.click('.fin [data-go=mois]'); await a.click('[data-exp]'); await a.click('[data-sup]'); assert.deepEqual(await sync(a), ['', 0]);
  await z.context().setOffline(false); assert.deepEqual(await sync(z), ['', 0]); await sync(a); const x = await D(a); assert.deepEqual(await D(z), x);
  const m = Object.values(x).find(o => o.plan), e = Object.values(x).filter(o => o.by); assert.deepEqual([m.plan.c_courses, m.plan.c_resto], [700, 300]); assert.deepEqual(e.map(o => o.shop), ['Jumbo']);
  // appareil avec ses propres données : on demande avant de remplacer
  const w = await app(); await w.click('[data-a=sans]'); await w.click('[data-a=cpt]'); await w.fill('#d-n', 'Autre'); await ok(w); await w.click('[data-a=premier]'); await w.click('.fin [data-go=mois]'); await w.click('[data-go=reglages]'); await entrer(w, 'connecter', mail); await w.waitForSelector('text=Garder les données du compte ?'); await w.click('.fin [data-fermer]'); assert.ok(Object.values(await D(w)).some(o => o.n === 'Autre')); await entrer(w, 'connecter', mail); await w.click('text=Garder celles du compte'); await w.waitForFunction(() => /Jumbo/.test(localStorage['atm-donnees'])); assert.deepEqual(await D(w), x);
  // tout effacer sur un appareil l'efface aussi sur l'autre
  await sync(a); await sync(z); const garde = await D(a); await a.click('[data-go=reglages]'); await a.click('[data-a=raz]'); await a.click('.rouge'); await a.waitForSelector('text=Pour commencer'); assert.deepEqual(await sync(a), ['', 0]); await sync(z); assert.deepEqual(await D(z), await D(a)); assert.ok(!Object.keys(await D(z)).some(k => 'eaimv'.includes(k[0]))); await z.waitForSelector('text=Pour commencer');
  await a.click('[data-a=annuler]'); await sync(a); await sync(z); assert.deepEqual(await D(z), garde); await sync(w);
  // déconnexion : l'appareil est vidé, le compte garde tout
  await w.click('nav [data-go=mois]'); await w.click('[data-go=reglages]'); await w.click('[data-a=sortir]'); await w.waitForSelector('text=Me déconnecter ?'); await ok(w); await w.waitForSelector('[data-a=sans]'); assert.deepEqual(await D(w), {});
  // une autre personne ne peut ni lire ni écrire ; mauvais mot de passe
  const s = await a.evaluate(() => JSON.parse(localStorage['atm-synchro']).uid), autre = await (await fetch(`${FB.id}/v1/accounts:signUp?key=x`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'b' + mail, password: 'motdepasse1', returnSecureToken: true }) })).json(), u = `${FB.fs}/v1/projects/demo-money/databases/(default)/documents/argent/${s}/docs`;
  for (const h of [{}, { Authorization: 'Bearer ' + autre.idToken }]) { assert.equal((await fetch(u, { headers: h })).status, 403); assert.equal((await fetch(u + '?documentId=x_1', { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: '{"fields":{}}' })).status, 403); }
  await w.click('[data-a=connecter]'); await w.fill('#d-email', mail); await w.fill('#d-mdp', 'faux12345'); await ok(w); await w.waitForSelector('text=E-mail ou mot de passe incorrect.');
  assert.deepEqual(err, []); console.log('synchro ok'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
