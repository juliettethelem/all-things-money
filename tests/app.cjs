// Parcours complet dans un navigateur : node tests/app.cjs (demande Playwright). Les taux sont simulés.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const racine = path.join(__dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(racine, q.url.split(/[?#]/)[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'text/plain' }); r.end(d); }); });
const SORTIE = process.env.CAPTURES;
(async () => {
  await new Promise(f => srv.listen(0, f)); const U = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', acceptDownloads: true }), p = await c.newPage(); p.setDefaultTimeout(5000);
  const err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load/.test(m.text()) && err.push(m.text()));
  await p.clock.setFixedTime(new Date('2026-12-30T10:00:00'));
  let n = 0; await c.route('https://cdn.jsdelivr.net/**', r => { n++; const j = r.request().url().match(/api@([^/]+)/)[1]; return r.fulfill({ json: { date: j === 'latest' ? '2026-12-30' : j, eur: { mur: j === '2026-12-26' ? 40 : 50, kes: 140, usd: 1.05 } }, headers: { 'access-control-allow-origin': '*' } }); });
  await c.route(/googleapis/, r => r.abort());
  const t = s => p.locator(s).first().innerText().then(x => x.replace(/[\u202f\u00a0]/g, ' ').replace(/\n+/g, ' ')), va = v => p.click(`nav [data-go=${v}]`), photo = k => SORTIE && p.screenshot({ path: path.join(SORTIE, k + '.png') });
  const ok = () => p.click('#df button.solid'), D = () => p.evaluate(() => JSON.parse(localStorage['atm-donnees'])), large = async v => { const w = await p.evaluate(() => document.documentElement.scrollWidth); assert.ok(w <= p.viewportSize().width, `${v} déborde : ${w}`); };
  await p.goto(U); await photo('0-bienvenue'); await p.click('[data-a=sans]');
  for (const [nom, cur, s] of [['Banque', 'MUR', '100000'], ['M-Pesa', 'KES', '10 000'], ['Espèces', 'MUR', '5000']]) { await p.click('[data-a=cpt]'); await p.fill('#d-n', nom); await p.selectOption('#d-cur', cur); await p.fill('#d-amt', s); await ok(); }
  await p.fill('#paie1', '2026-12-24'); await photo('1-installer'); await p.click('[data-a=premier]');
  await p.click('[data-a=rev]'); await p.fill('#d-n', 'Salaire'); await p.fill('#d-amt', '95 000'); assert.equal(await p.isChecked('#d-cr'), false); await ok();
  await p.fill('#p-c_loyer', '28000'); await p.fill('#p-c_courses', '12000'); await p.fill('#p-c_resto', '7000'); assert.match(await t('#dp'), /48 000 MUR/); await photo('2-preparer');
  await p.click('.fin [data-go=mois]'); assert.match(await t('.resume'), /Encaissés 95 000 MUR À venir 0 MUR.*Prévu 95 000 MUR/);
  // dépense simple avec magasin, le même jour
  await p.click('[data-a=dep]'); await p.fill('#d-amt', '1450,50'); await p.fill('#d-shop', 'Supermarché'); await ok();
  // même magasin écrit autrement, un jour passé : taux de ce jour-là
  await p.click('[data-a=dep]'); await p.fill('#d-amt', '1400'); await p.selectOption('#d-cur', 'KES'); await p.selectOption('#d-acc', { label: 'M-Pesa (KES)' }); await p.fill('#d-shop', 'supermarche'); await p.fill('#d-d', '2026-12-26'); await ok(); await p.waitForTimeout(200);
  let d = await D(); const E = () => Object.values(d).filter(x => x.by); assert.deepEqual([...new Set(E().map(e => e.shop))], ['Supermarché']); assert.equal(E().find(e => e.cur === 'KES').r.MUR, 40);
  // la catégorie suit le magasin
  await p.click('[data-a=dep]'); await p.fill('#d-amt', '800'); await p.fill('#d-shop', 'Chez Paulo'); await p.selectOption('#d-cat', 'c_resto'); await ok();
  await p.click('[data-a=dep]'); await p.locator('#d-shop').pressSequentially('pau'); await p.click('[data-shop="Chez Paulo"]'); assert.equal(await p.inputValue('#d-cat'), 'c_resto');
  // partagée, avec un nouveau groupe créé dans la foulée
  await p.fill('#d-amt', '100'); await p.check('#d-sh'); await p.fill('#d-gn', 'Coloc'); await p.fill('#d-gq', 'Léa, Sam'); await p.locator('#d-gq').blur(); await photo('3-partage'); await ok();
  d = await D(); assert.deepEqual(E().find(e => e.parts).parts, { moi: 33.34, 'Léa': 33.33, Sam: 33.33 });
  // payé par Léa, en parts
  await p.click('[data-a=dep]'); await p.fill('#d-amt', '400'); await p.selectOption('#d-cat', 'c_resto'); await p.check('#d-sh'); await p.selectOption('#d-by', 'Léa'); await p.click('[data-mode=pt]'); await p.fill('#s-0', '2'); await ok();
  // montants exacts faux puis justes
  await p.click('[data-a=dep]'); await p.fill('#d-amt', '90'); await p.check('#d-sh'); await p.click('[data-mode=ex]'); await p.fill('#s-0', '50'); await ok(); assert.match(await t('#er'), /50 MUR au lieu de 90/); await p.fill('#s-2', '40'); await ok();
  // avance pour le travail
  await p.click('[data-a=dep]'); await p.fill('#d-amt', '500'); await p.selectOption('#d-cat', 'c_pro'); assert.equal(await p.locator('#d-sh').count(), 0); await ok();
  assert.doesNotMatch(await t('#app'), /probable/);
  // logement : regroupé, chaque facture à l'intérieur ; puis un remboursement négatif
  assert.match(await t('#app'), /Appart Loyer 0 MUR \/ 28 000 MUR À payer Électricité/); await p.click('[data-cat=c_loyer]'); await p.click('[data-depc]'); assert.equal(await p.inputValue('#d-amt'), '28000'); await p.fill('#d-shop', ''); await ok(); assert.equal(await t('#dT'), 'Loyer'); await photo('6d-section'); await p.click('[data-fermer]'); assert.match(await t('[data-cat=c_loyer]'), /28 000 MUR \/ 28 000 MUR/);
  await p.click('[data-a=dep]'); await p.fill('#d-amt', '28000'); await p.click('[data-signe]'); assert.equal(await p.inputValue('#d-amt'), '-28000'); await p.selectOption('#d-cat', 'c_loyer'); await photo('3b-negatif'); await ok(); assert.match(await t('[data-cat=c_loyer]'), /0 MUR \/ 28 000 MUR/);
  // le cercle montre le solde du compte du quotidien, qu'on peut changer
  assert.match(await t('.rond'), /Il te reste 97 060 MUR Banque/); assert.match(await t('.dep'), /2 934 MUR dépensés sur 47 000 MUR/);
  await p.click('.rond'); await p.selectOption('#d-acc', { label: 'M-Pesa (KES)' }); await ok(); assert.match(await t('.rond'), /10 000 KES, soit 3 571 MUR M-Pesa/); await p.click('.rond'); await p.selectOption('#d-acc', { label: 'Banque (MUR)' }); await ok();
  await photo('4-mois'); await va('partage'); await photo('5-partage'); assert.match(await t('.tri'), /On me doit 573 MUR Je dois 167 MUR/);
  await p.click('[data-dette$="|Léa"]'); assert.equal(await p.inputValue('#d-amt'), '166,67'); await ok(); assert.match(await t('[data-dette$="|Léa"]'), /à jour/);
  await p.click('[data-dette="pro|Travail"]'); await p.fill('#d-amt', '200'); await ok(); assert.match(await t('[data-dette="pro|Travail"]'), /300 MUR/);
  // comptes : 100000 -1450.5 -800 -100 -90 -500 -166.67 +200
  await va('comptes'); assert.match(await t('[data-cpt]'), /97 092,83 MUR/); await p.click('[data-dvc=EUR]'); assert.match(await t('.big'), /EUR/); assert.match(await t('#app'), /1 MUR 0,02 EUR/); await photo('6-comptes'); await va('mois'); assert.match(await t('.resume'), /MUR/); await va('comptes'); assert.match(await t('.big'), /EUR/); await p.click('[data-dvc=MUR]');
  await p.click('[data-a=vir]'); await p.fill('#d-amt', '1000'); await p.selectOption('#d-vers', { label: 'M-Pesa (KES)' }); await ok(); assert.match(await t('.card'), /96 092,83 MUR.*12 800 KES/);
  await p.click('[data-cpt] >> nth=0'); await photo('6b-mouvements'); assert.match(await t('#dlg .card'), /Léa.*−166,67 MUR.*Vers M-Pesa.*−1 000 MUR.*Solde de départ.*100 000 MUR/); await p.click('[data-edit]'); await p.fill('#d-amt', '90000'); await ok(); assert.match(await t('#dlg .big'), /90 000 MUR/); await p.click('[data-fermer]'); assert.match(await t('[data-cpt]'), /90 000 MUR/);
  // stats par magasin puis liste filtrée
  await va('stats'); await p.click('[data-par=shop]'); await photo('7-stats'); await p.click('[data-fshop="Supermarché"]'); assert.match(await t('#res'), /2 dépenses/); await p.fill('#cherche', 'paulo'); assert.match(await t('#res'), /0 dépense/); await p.goBack(); assert.equal(await t('.tt'), 'Mes stats');
  await va('stats'); await p.click('[data-par=cat]');
  // suppression annulable
  await va('mois'); { const a = await D(); await p.click('[data-del] >> nth=0'); assert.equal(await p.locator('#dlg').isVisible(), false); assert.equal(Object.keys(await D()).length, Object.keys(a).length - 1); await p.locator('[data-exp]').first().scrollIntoViewIfNeeded(); await photo('6c-croix'); await p.click('[data-a=annuler]'); assert.deepEqual(await D(), a); await large('croix'); }
  await p.click('[data-exp] >> nth=0'); await p.click('[data-sup]'); await p.click('[data-a=annuler]'); assert.equal(Object.values(await D()).filter(x => x.by).length, 9);
  // renommer un magasin en un autre les réunit ; catégories
  await p.click('[data-go=reglages]'); await photo('8-reglages'); await p.click('[data-go=magasins]'); await p.fill('[data-mg="Chez Paulo"]', 'supermarché'); await p.locator('.tt').click(); await p.waitForTimeout(50); assert.equal(await p.locator('[data-mg]').count(), 1);
  await p.goBack(); await p.click('[data-go=categories]'); await p.click('[data-sug=Voyages]'); await p.click('[data-cx=c_sport]'); await p.waitForTimeout(50); d = await D(); assert.ok(!d.c_sport && Object.values(d).some(x => x.n === 'Voyages'));
  await photo('9-categories'); await p.fill('#n-c_appart', 'Mon appart'); await p.selectOption('#r-c_tel', 'c_appart'); await p.fill('#fNew', 'Voiture'); await p.press('#fNew', 'Enter'); await p.waitForTimeout(50); d = await D(); assert.deepEqual([d.c_appart.n, d.c_tel.p, Object.values(d).filter(x => x.f).length], ['Mon appart', 'c_appart', 2]);
  await p.click('[data-fx=c_appart]'); assert.equal((await D()).c_loyer.p, undefined); await p.click('[data-a=annuler]'); assert.equal((await D()).c_loyer.p, 'c_appart');
  // sauvegarde, puis nouvelle paie en KES
  await p.goBack(); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=copie]')]); const copie = await dl.path(), avant = await D();
  await p.selectOption('#base', 'KES'); await p.clock.setFixedTime(new Date('2027-01-25T10:00:00')); await va('mois'); await p.click('[data-a=paie]'); await p.fill('#d-d', '2026-12-24'); await ok(); assert.match(await t('#er'), /après ta dernière paie/); await p.fill('#d-d', '2027-01-24'); await ok(); await p.waitForTimeout(100);
  assert.match(await t('.dispo'), /134 400 KES/); assert.equal(await p.inputValue('#p-c_loyer'), '78400'); await p.click('[data-a=moy]'); assert.notEqual(await p.inputValue('#p-c_courses'), '33600'); await p.click('[data-a=annuler]'); assert.equal(await p.inputValue('#p-c_courses'), '33600');
  await va('comptes'); assert.match(await t('[data-cpt]'), /185 000 MUR/); // le salaire de janvier s'ajoute
  await va('stats'); assert.equal(await p.locator('[data-per]').count(), 0); assert.equal(await p.locator('.mois >> nth=0 >> [data-sv]').count(), 2); assert.doesNotMatch(await t('#app'), /Prévu/);
  // période choisie, et évolution d'une catégorie
  { const x = await p.locator('#pDe option').first().getAttribute('value'), tout = async () => t('.tri'); const un = await tout(); await p.selectOption('#pDe', x); assert.match(await t('h2'), /2 mois, du 24 déc\./); assert.notEqual(await tout(), un); await p.selectOption('#catG', 'c_courses'); assert.equal(await p.locator('#catG option[value=c_appart]').count(), 0); await p.locator('.mois >> nth=1 >> [data-sv]').first().click(); assert.match(await p.locator('.leg').nth(1).innerText(), /Courses/); assert.equal(await p.locator('.mois').nth(0).locator('[aria-pressed=true]').getAttribute('data-sv'), x); await photo('m-stats'); await p.click('[data-fcat] >> nth=0'); assert.equal(await p.inputValue('#fMois'), 'per'); await p.goBack(); assert.equal(await p.inputValue('#pDe'), x); await p.selectOption('#pA', x); assert.match(await t('h2'), /Paie du 24 déc.*au 23 janv/); }
  await va('mois'); await p.click('.navm button >> nth=0'); assert.match(await t('.navm'), /24 déc\. 2026 au 23 janv/);
  await p.click('.navm button >> nth=1'); await p.click('.two [data-go=preparer]'); await p.click('[data-a=annulerMois]'); await ok(); await p.waitForTimeout(100); assert.equal(Object.keys(await D()).filter(k => k[0] === 'm').length, 1);
  // restauration et rechargement
  await p.click('[data-go=reglages]'); await p.setInputFiles('#fichier', copie); await p.click('#df button.solid'); await p.waitForTimeout(100); assert.deepEqual(await D(), avant); await p.reload(); assert.match(await t('.logo'), /MONEY/);
  // flèches : mois passé ajouté, mois prochain préparé puis commencé à la paie
  await p.waitForTimeout(2900); await va('mois'); const solde = async () => { await va('comptes'); const x = await t('[data-cpt]'); await va('mois'); return x; }, s0 = await solde();
  await p.click('[data-a=avant]'); assert.equal(await p.inputValue('#d-d'), '2026-11-24'); await ok(); assert.match(await t('.navm'), /24 nov\. 2026 au 23 déc/); await p.click('[data-a=dep]'); assert.equal(await p.inputValue('#d-d'), '2026-12-23'); await p.fill('#d-amt', '70'); await ok(); assert.match(await t('.rond'), /46 930/); assert.equal(await solde(), s0);
  await p.click('.navm button >> nth=1'); await p.click('[data-a=apres]'); await ok(); await p.waitForTimeout(50); assert.match(await t('.navm'), /Mois prochain/); await photo('a-prochain'); assert.equal(await solde(), s0); await p.click('.two [data-go=preparer]'); await p.fill('#p-c_courses', '9999'); await p.click('.navm button >> nth=0'); assert.equal(await p.inputValue('#p-c_courses'), '12000'); await va('mois');
  await p.click('[data-a=paie]'); await p.fill('#d-d', '2027-01-24'); await ok(); await p.waitForTimeout(100); assert.equal(await p.inputValue('#p-c_courses'), '9999'); assert.notEqual(await solde(), s0); assert.equal(Object.values(await D()).filter(x => x.plan).length, 3);
  // revenu à venir, puis reçu ; argent mis de côté sur un nouveau compte
  await p.click('[data-a=revs]'); await p.click('[data-a=rev]'); await p.fill('#d-n', 'Prime'); await p.fill('#d-amt', '3000'); assert.equal(await p.isChecked('#d-rc'), false); await ok(); assert.match(await t('#dlg'), /Prime/); await p.click('[data-fermer]'); const c0 = await (async () => { await va('comptes'); const x = await t('[data-cpt]'); await va('mois'); return x; })(); assert.match(await t('.resume'), /À venir 3 000 MUR/); await photo('b-resume');
  await p.click('[data-a=revs]'); await photo('c-revenus'); await p.click('[data-recu]'); await p.click('[data-fermer]'); assert.match(await t('.resume'), /À venir 0 MUR/); await va('comptes'); assert.notEqual(await t('[data-cpt]'), c0); await va('mois');
  await p.click('[data-a=epargner]'); await p.selectOption('#d-acc', ''); await ok(); await p.fill('#d-n', 'Livret'); assert.equal(await p.isChecked('#d-ep'), true); await ok(); await p.click('[data-a=epargner]'); assert.equal(await t('#dT'), 'Mettre de côté'); await photo('d-epargne'); const prevu = async () => +(await t('.resume')).match(/Prévu (-?[\d ]+) MUR/)[1].replace(/ /g, ''), a0 = await prevu(); await p.fill('#d-amt', '10000'); await ok(); assert.match(await t('.resume'), /Déjà épargné 10 000 MUR/); assert.equal(await prevu(), a0 - 10000);
  // corriger ce qui est épargné, retirer avec un montant négatif, annuler
  const livret = async () => { await va('comptes'); const x = (await p.locator('#app').innerText()).replace(/[\u202f\u00a0\n]+/g, ' ').match(/Livret Épargne, MUR ([\d ]+) MUR/)[1]; await va('mois'); return x; };
  await p.click('[data-a=epargner]'); assert.equal(await t('#dT'), 'Mon épargne'); await p.click('#dlg [data-virt]'); assert.equal(await p.inputValue('#d-amt'), '10000'); await p.fill('#d-amt', '8000'); await ok(); assert.equal(await t('#dT'), 'Mon épargne'); assert.match(await t('#dlg'), /\+8 000 MUR/);
  await p.click('[data-a=mettre]'); await p.fill('#d-amt', '3000'); await p.click('[data-signe]'); assert.match(await t('#sens'), /Retrait/); await photo('n-retrait'); await ok(); assert.match(await t('#dlg'), /Retiré de Livret .*−3 000 MUR/); await photo('o-epargne'); await p.click('[data-fermer]'); assert.match(await t('.resume'), /Déjà épargné 5 000 MUR/); assert.equal(await prevu(), a0 - 5000); assert.equal(await livret(), '5 000');
  await p.click('[data-a=epargner]'); await p.locator('#dlg [data-virt]', { hasText: 'Retiré' }).click(); assert.equal(await p.inputValue('#d-amt'), '-3000'); await p.click('[data-sup]'); await p.click('[data-fermer]'); assert.equal(await livret(), '8 000');
  assert.match(await t('.dep'), /sur 44 999/); await p.click('[data-a=dep]'); assert.match(await p.locator('#d-acc option:checked').innerText(), /Banque/); await p.click('[data-fermer]');
  // le reste du mois passe dans les revenus du suivant, seulement si on le demande, et une seule fois
  await p.clock.setFixedTime(new Date('2027-02-26T10:00:00')); const av = await solde(), nr = async () => Object.values(await D()).filter(x => x.rep); await p.click('[data-a=paie]'); assert.equal(await p.isChecked('#d-rep'), false); await p.check('#d-rep'); await photo('p-reste'); await p.fill('#d-ra', '1500'); await ok(); await p.waitForTimeout(100); assert.match(await t('#app'), /Reste du mois d’avant/); assert.deepEqual((await nr()).map(x => [x.amt, x.hs]), [[1500, true]]);
  await p.clock.setFixedTime(new Date('2027-03-26T10:00:00')); await va('mois'); await p.click('[data-a=paie]'); await ok(); await p.waitForTimeout(100); assert.equal((await nr()).length, 1); assert.doesNotMatch(await t('#app'), /Reste du mois d’avant/); await va('mois');
  // réorganiser les regroupements
  await p.click('[data-go=reglages]'); await p.click('[data-go=categories]'); await p.fill('#fNew', 'Vacances'); await p.press('#fNew', 'Enter'); const ordre = () => p.locator('.famT input').evaluateAll(l => l.map(x => x.value)), o0 = await ordre(); assert.equal(o0.at(-1), 'Vacances'); for (let k = 1; k < o0.length; k++) await p.locator('.famT', { has: p.locator('[aria-label="Supprimer le regroupement Vacances"]') }).locator('[data-haut]').click(); assert.deepEqual(await ordre(), ['Vacances', ...o0.slice(0, -1)]); await photo('q-ordre'); await p.click('[data-bas=c_loyer]'); { const l = await p.locator('.ce input[data-cn]').evaluateAll(l => l.map(x => x.id)); assert.ok(l.indexOf('n-c_elec') < l.indexOf('n-c_loyer')); } await p.locator('.famT [data-fx]').first().click(); await p.goBack(); await p.goBack();
  // données de la première version : le logement se range tout seul, une seule fois
  await p.evaluate(() => { const d = JSON.parse(localStorage['atm-donnees']); delete d.r_0.v; for (const k in d) if (d[k].f) delete d[k]; else if (k[0] === 'c') delete d[k].p; localStorage['atm-donnees'] = JSON.stringify(d); }); await p.reload(); await p.waitForTimeout(100); d = await D(); assert.deepEqual([d.c_appart.n, d.c_loyer.p, d.c_elec.p, d.c_courses.p, d.r_0.v], ['Appart', 'c_appart', 'c_appart', undefined, 2]);
  // un nom piégé reste du texte
  await p.click('[data-a=dep]'); await p.fill('#d-amt', '1'); await p.fill('#d-shop', '<img src=x onerror=alert(1)>'); await ok(); assert.equal(await p.locator('#app img').count(), 0);
  for (const w of [340, 390, 1000]) { await p.setViewportSize({ width: w, height: 800 }); for (const v of ['mois', 'partage', 'comptes', 'stats']) { await va(v); await large(v + w); } await va('mois'); await p.click('.two [data-go=preparer]'); await large('preparer' + w); }
  // tout effacer : annulable, avec ou sans les catégories, puis on peut recommencer
  await p.setViewportSize({ width: 390, height: 844 }); await va('mois'); const raz = async garder => { await p.click('[data-go=reglages]'); await p.click('[data-a=raz]'); if (!garder) await p.uncheck('#d-gc'); await photo(garder ? 'h-effacer' : 'i-effacer'); await p.click('.rouge'); await p.waitForSelector('text=Pour commencer'); };
  const plein = await D(), types = o => [...new Set(Object.keys(o).map(k => k[0]))].sort().join(''); await raz(true); d = await D(); assert.equal(types(d), 'cr'); assert.deepEqual(Object.keys(d).filter(k => k[0] === 'c').sort(), Object.keys(plein).filter(k => k[0] === 'c').sort()); assert.equal(d.r_0.base, plein.r_0.base);
  await p.click('[data-a=annuler]'); assert.deepEqual(await D(), plein); await raz(false); d = await D(); assert.equal(types(d), 'cr'); assert.ok(d.c_loyer && !Object.keys(plein).filter(k => k[0] === 'c' && !d[k]).some(k => d[k]));
  await p.click('[data-a=cpt]'); await p.fill('#d-n', 'Neuf'); await p.fill('#d-amt', '500'); await ok(); await p.click('[data-a=premier]'); await p.click('.fin [data-go=mois]'); assert.match(await t('.rond'), /500 MUR Neuf/);
  assert.deepEqual(err, []); console.log('parcours ok, requêtes de taux :', n); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
