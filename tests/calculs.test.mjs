import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../js/calculs.js';
const r = { MUR: 50, KES: 140, USD: 1.05 }, r2 = { MUR: 60, KES: 100, USD: 1.2 };
const base = () => ({ r_0: { base: 'MUR' }, c_a: { n: 'Courses', o: 0 }, c_p: { n: 'Travail', pro: true, o: 1 }, c_f: { n: 'Loyer', fix: true, o: 2 },
  a_1: { n: 'Banque', cur: 'MUR', start: 1000, d: '2026-12-24', o: 0 }, a_2: { n: 'M-Pesa', cur: 'KES', start: 5000, d: '2026-12-24', o: 1 },
  g_1: { n: 'Coloc', qui: ['Léa', 'Sam'], o: 0 }, m_1: { de: '2026-12-24', cur: 'MUR', r, plan: { c_a: 1000, c_f: 5000 } }, i_1: { n: 'Salaire', m: 'm_1', amt: 10000, cur: 'MUR', r, acc: 'a_1', o: 0 } });
const e = o => ({ d: '2026-12-25', amt: 300, cur: 'MUR', cat: 'c_a', by: 'moi', acc: 'a_1', r, ...o });
test('nombres saisis', () => { assert.equal(C.nombre('1 234,5'), 1234.5); assert.equal(C.nombre('1,234.50'), 1234.5); assert.equal(C.nombre('1.234,50'), 1234.5); assert.ok(Number.isNaN(C.nombre('abc'))); assert.ok(Number.isNaN(C.nombre('12abc'))); assert.ok(Number.isNaN(C.nombre(''))); });
test('conversion', () => { assert.equal(C.conv(100, 'EUR', 'MUR', r), 5000); assert.equal(C.conv(140, 'KES', 'MUR', r), 50); });
test('partage : la somme fait toujours le total', () => { for (const t of [100, 0.01, 99.99, 12000, 33.33]) for (const m of ['eq', 'pt']) assert.equal(Math.round(C.somme(Object.values(C.partager(t, 'MUR', ['moi', 'a', 'b'], m, m === 'pt' ? { moi: 2, a: 1, b: 4 } : {}))) * 100), Math.round(t * 100)); assert.deepEqual(C.partager(100, 'MUR', ['moi', 'a', 'b'], 'eq', { b: 0 }), { moi: 50, a: 50, b: 0 }); });
test('mois de paie', () => { const M = [{ id: 'm1', de: '2026-11-24' }, { id: 'm2', de: '2026-12-22' }]; assert.equal(C.moisDe(M, '2026-12-21').id, 'm1'); assert.equal(C.moisDe(M, '2026-12-22').id, 'm2'); assert.equal(C.moisDe(M, '2026-01-01').id, 'm1'); });
test('seule ma part compte, le travail reste hors budget', () => { const D = base(); D.e_1 = e({ grp: 'g_1', parts: { moi: 100, 'Léa': 100, Sam: 100 }, shop: 'Winners' }); D.e_2 = e({ cat: 'c_p', amt: 80 }); const b = C.bilan(D, C.mois(D)[0]); assert.equal(b.depense, 100); assert.equal(b.avance, 80); assert.equal(b.epargne, 4000); assert.equal(b.reste, 5900); assert.deepEqual(b.shops, { Winners: 100 }); assert.equal(C.solde(D, 'a_1'), 1000 + 10000 - 300 - 80); });
test('épargne probable baisse quand on dépasse', () => { const D = base(); D.e_1 = e({ amt: 1500 }); assert.equal(C.bilan(D, C.mois(D)[0]).probable, 3500); });
test('une dépense garde le taux de son jour', () => { const D = base(); D.e_1 = e({ amt: 140, cur: 'KES', acc: 'a_2' }); D.e_2 = e({ amt: 100, cur: 'KES', acc: 'a_2', r: r2 }); assert.equal(C.bilan(D, C.mois(D)[0]).depense, 50 + 60); assert.equal(C.solde(D, 'a_2'), 4760); });
test('soldes : payé par un autre, revenu déjà compté, dépense antérieure, débit réel', () => { const D = base(); D.i_1.hs = true; D.e_1 = e({ by: 'Léa', grp: 'g_1', parts: { moi: 100, 'Léa': 200 } }); assert.equal(C.solde(D, 'a_1'), 1000); D.e_2 = e({ d: '2026-12-01' }); assert.equal(C.solde(D, 'a_1'), 1000); D.e_3 = e({ amt: 10, cur: 'USD', deb: 512 }); assert.equal(C.solde(D, 'a_1'), 488); D.v_1 = { de: 'a_1', vers: 'a_2', out: 100, in: 280, d: '2026-12-26' }; assert.equal(C.solde(D, 'a_1'), 388); assert.equal(C.solde(D, 'a_2'), 5280); });
test('dettes dans plusieurs devises et remboursements', () => {
  const D = base(); D.e_1 = e({ amt: 300, cur: 'KES', grp: 'g_1', parts: { moi: 100, 'Léa': 100, Sam: 100 } }); D.e_2 = e({ by: 'Léa', grp: 'g_1', amt: 20, cur: 'MUR', parts: { moi: 10, 'Léa': 10 } });
  let l = C.dettes(D).find(x => x.p === 'Léa'); assert.deepEqual(l.c, { KES: 100, MUR: -10 });
  const t = C.totalDette(l, 'MUR', r); assert.ok(Math.abs(t - (100 / 140 * 50 - 10)) < 1e-9);
  D.s_1 = { g: 'g_1', p: 'Léa', dir: 'in', amt: C.arrondi(t, 'MUR'), cur: 'MUR', r, acc: 'a_1', c: C.reglement(l, C.arrondi(t, 'MUR'), 'MUR', r) };
  l = C.dettes(D).find(x => x.p === 'Léa'); assert.deepEqual(l.c, {}); assert.equal(C.totalDette(l, 'MUR', r2), 0);
  let s = C.dettes(D).find(x => x.p === 'Sam'); D.s_2 = { g: 'g_1', p: 'Sam', dir: 'in', amt: 40, cur: 'KES', r, acc: 'a_2', c: C.reglement(s, 40, 'KES', r) }; s = C.dettes(D).find(x => x.p === 'Sam'); assert.ok(Math.abs(s.c.KES - 60) < 1e-9); });
test('avance du travail remboursée', () => { const D = base(); D.e_1 = e({ cat: 'c_p', amt: 80 }); const x = C.dettes(D)[0]; assert.equal(x.g, 'pro'); assert.deepEqual(C.reglement(x, 80, 'MUR', r), { MUR: 80 }); });
test('magasins sans doublon', () => { const D = base(); D.e_1 = e({ shop: 'Supermarché' }); assert.equal(C.magasinConnu(D, '  supermarche '), 'Supermarché'); assert.equal(C.magasinConnu(D, 'Jumbo'), 'Jumbo'); });
test('moyennes des mois précédents', () => { const D = base(); D.m_2 = { de: '2027-01-24', cur: 'KES', r, plan: {} }; D.e_1 = e({ amt: 50 }); assert.ok(Math.abs(C.moyennes(D, C.mois(D)[1]).c_a - 140) < 1e-9); });
test('catégorie supprimée : budget gardé seulement si elle a servi', () => { const D = base(); D.c_a.off = true; assert.equal(C.bilan(D, C.mois(D)[0]).prevu, 5000); D.e_1 = e({}); assert.equal(C.bilan(D, C.mois(D)[0]).prevu, 6000); });
test('export Excel', () => { const D = base(); D.e_1 = e({ shop: 'A;"B"', n: '=1+1' }); const t = C.csv(D); assert.ok(t.includes('"A;""B"""')); assert.ok(t.includes("'=1+1")); });
