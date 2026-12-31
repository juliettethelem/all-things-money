// Import du modèle Excel. Le fichier est lu sur l'appareil, il n'est envoyé nulle part.
import * as C from './calculs.js';
import { catsDeDepart, SUGGESTIONS } from './donnees.js';
const tag = (n, t) => [...n.getElementsByTagNameNS('*', t)], xml = t => new DOMParser().parseFromString(t, 'application/xml');
// Une erreur que l'app sait expliquer
const refus = t => Object.assign(Error(t), { clair: t });
// Décompression faite ici, pour ne pas dépendre du navigateur
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = DB.map((_, i) => i < 2 ? 0 : (i >> 1) - 1), ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
export const degonfler = (o, taille) => {
  const s = new Uint8Array(taille); let n = 0, p = 0, b = 0, k = 0;
  const bits = q => { while (k < q) { if (p >= o.length) throw refus('Le fichier est abîmé ou incomplet.'); b |= o[p++] << k; k += 8; } const r = b & ((1 << q) - 1); b >>>= q; k -= q; return r; };
  const arbre = L => { const c = new Uint16Array(16), d = new Uint16Array(16), y = []; for (const l of L) if (l) c[l]++; for (let i = 1; i < 16; i++) d[i] = d[i - 1] + c[i - 1]; L.forEach((l, i) => { if (l) y[d[l]++] = i; }); return { c, y }; };
  const lit = a => { let code = 0, un = 0, i = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = a.c[l]; if (code - c < un) return a.y[i + code - un]; i += c; un = (un + c) << 1; code <<= 1; } throw refus('Le fichier est abîmé ou incomplet.'); };
  for (let fin = 0; !fin;) {
    fin = bits(1); const t = bits(2); let A, B;
    if (!t) { b = k = 0; const l = o[p] | o[p + 1] << 8; p += 4; s.set(o.subarray(p, p + l), n); p += l; n += l; continue; }
    if (t === 1) { A = arbre(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); B = arbre(Array(30).fill(5)); }
    else { const h = bits(5) + 257, d = bits(5) + 1, c = bits(4) + 4, q = Array(19).fill(0), L = []; for (let i = 0; i < c; i++) q[ORD[i]] = bits(3); const a = arbre(q); while (L.length < h + d) { const x = lit(a); if (x < 16) L.push(x); else { const v = x === 16 ? L.at(-1) : 0; for (let r = x === 16 ? 3 + bits(2) : x === 17 ? 3 + bits(3) : 11 + bits(7); r; r--) L.push(v); } } A = arbre(L.slice(0, h)); B = arbre(L.slice(h)); }
    for (let x; (x = lit(A)) !== 256;) if (x < 256) s[n++] = x; else { const l = LB[x - 257] + bits(LX[x - 257]), y = lit(B), d = DB[y] + bits(DX[y]); for (let i = 0; i < l; i++, n++) s[n] = s[n - d]; }
  }
  return s;
};
const ouvrirZip = tampon => {
  const o = new Uint8Array(tampon), v = new DataView(tampon), txt = new TextDecoder(); let fin = o.length - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--; if (fin < 0) throw refus('Ce n’est pas un fichier Excel (.xlsx).');
  const F = {}; let p = v.getUint32(fin + 16, true);
  for (let i = v.getUint16(fin + 10, true); i > 0; i--) { const n = v.getUint16(p + 28, true); F[txt.decode(o.subarray(p + 46, p + 46 + n))] = { m: v.getUint16(p + 10, true), t: v.getUint32(p + 20, true), g: v.getUint32(p + 24, true), d: v.getUint32(p + 42, true) }; p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  const lire = async nom => { const f = F[nom]; if (!f) return ''; if (f.g > 3e7) throw refus('Le fichier est trop gros.'); const d = f.d + 30 + v.getUint16(f.d + 26, true) + v.getUint16(f.d + 28, true), b = o.subarray(d, d + f.t); return txt.decode(f.m ? degonfler(b, f.g) : b); };
  return { noms: Object.keys(F), lire };
};
const lireCsv = tampon => {
  let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(tampon); } catch { t = new TextDecoder('windows-1252').decode(tampon); }
  const tete = t.split(/\r?\n/).find(l => /date/i.test(l) && /montant/i.test(l)); if (!tete) throw refus('Ce n’est pas un fichier Excel (.xlsx).');
  const sep = [';', '\t', ','].sort((a, b) => tete.split(b).length - tete.split(a).length)[0], L = [[]]; let c = '', q = false;
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += x; i++; } else q = false; } else if (x === '"') q = true; else if (x === sep || x === '\n') { L.at(-1).push(c.trim()); c = ''; if (x === '\n') L.push([]); } else c += x; }
  L.at(-1).push(c.trim()); return { R: { depenses: L }, d1904: false };
};
export const lireXlsx = async tampon => {
  const debut = new Uint8Array(tampon, 0, Math.min(8, tampon.byteLength));
  if (!debut.length) throw refus('Le fichier est vide. S’il est dans iCloud, ouvre-le une fois dans Fichiers, puis réessaie.');
  if (debut[0] === 0xd0 && debut[1] === 0xcf) throw refus('C’est un ancien fichier Excel (.xls) ou un fichier avec mot de passe. Enregistre-le en .xlsx, sans mot de passe.');
  if (debut[0] !== 80 || debut[1] !== 75) return lireCsv(tampon);
  const { noms, lire } = ouvrirZip(tampon);
  if (noms.some(n => /\.iwa$|^Index\.zip$/i.test(n))) throw refus('C’est un fichier Numbers. Dans Numbers, touche les trois points, puis Exporter, Excel. Choisis ensuite ce nouveau fichier ici.');
  if (!noms.includes('xl/workbook.xml')) throw refus('Ce n’est pas un fichier Excel (.xlsx).');
  const cl = xml(await lire('xl/workbook.xml')), liens = Object.fromEntries(tag(xml(await lire('xl/_rels/workbook.xml.rels')), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/')]));
  const S = tag(xml(await lire('xl/sharedStrings.xml') || '<a/>'), 'si').map(s => tag(s, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')), d1904 = /^(1|true)$/.test(tag(cl, 'workbookPr')[0]?.getAttribute('date1904') || '');
  const R = {};
  for (const f of tag(cl, 'sheet')) {
    const id = [...f.attributes].find(a => a.localName === 'id' && a.name !== 'sheetId')?.value, L = [];
    for (const r of tag(xml(await lire(liens[id])), 'row')) { const l = []; let k = 0; for (const c of tag(r, 'c')) { const ref = c.getAttribute('r')?.match(/^[A-Z]+/)?.[0]; if (ref) k = [...ref].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1; const t = c.getAttribute('t'), val = tag(c, 'v')[0]?.textContent; l[k++] = t === 's' ? S[+val] : t === 'inlineStr' ? tag(c, 't').map(x => x.textContent).join('') : t === 'str' || t === 'd' ? val ?? '' : t === 'e' || val == null || val === '' ? '' : +val; } L[(+r.getAttribute('r') || L.length + 1) - 1] = l; }
    R[C.cle(f.getAttribute('name'))] = Array.from(L, l => Array.from(l || [], x => x ?? ''));
  }
  return { R, d1904 };
};
const jour = (v, d1904) => {
  let y, m, d; if (typeof v === 'number') { if (v < 30000 || v > 80000) return ''; const t = new Date(Date.UTC(1899, 11, 30 + Math.floor(v) + (d1904 ? 1462 : 0))); [y, m, d] = [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; }
  else { const t = String(v).trim(), a = t.match(/^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4}|\d{2})$/), b = t.match(/^(\d{4})-(\d\d)-(\d\d)/); if (a) [d, m, y] = [+a[1], +a[2], +a[3] + (a[3].length === 2 ? 2000 : 0)]; else if (b) [y, m, d] = [+b[1], +b[2], +b[3]]; else return ''; }
  const x = new Date(y, m - 1, d); return x.getMonth() === m - 1 && x.getDate() === d ? C.iso(x) : '';
};
const mt = v => typeof v === 'number' ? v : C.nombre(String(v).replace(/(mur|kes|eur|usd|rs|€|\$)/gi, '')), plein = v => String(v ?? '').trim() !== '';
const devise = v => { const t = String(v || 'MUR').trim().toUpperCase(); return C.DEVISES.find(d => d === t) || ({ '€': 'EUR', $: 'USD', RS: 'MUR' })[t]; };
const table = (L, ...besoin) => { const i = (L || []).findIndex(l => besoin.every(b => l.some(c => C.cle(c).startsWith(b)))); if (i < 0) return null; const T = L[i].map(C.cle), col = n => T.findIndex(t => t.startsWith(n)); return { col, lignes: L.slice(i + 1).map((l, k) => ({ l, n: i + k + 2 })) }; };
const empreinte = t => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of t) { const x = c.codePointAt(0); a = Math.imul(a ^ x, 2654435761); b = Math.imul(b ^ x, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
export const MOIS = ['janv', 'fevr', 'mars', 'avr', 'mai', 'juin', 'juil', 'aout', 'sept', 'oct', 'nov', 'dec'];

// Numbers renomme les feuilles (« Dépenses - Tableau 1 ») : on se fie au début du nom, puis aux titres des colonnes
const feuille = (R, nom) => R[nom] || R[Object.keys(R).find(k => k.startsWith(nom))];
const trouver = R => {
  const T = Object.entries(R).filter(([k, L]) => !k.startsWith('mode d') && !L.slice(0, 4).some(l => l.some(c => /all things money/i.test(c)))).map(([k, L]) => [k, table(L, 'date', 'montant', 'cat'), L]), bons = T.filter(t => t[1]), n = bons.filter(t => t[0].startsWith('depenses'));
  if (bons.length) return (n.length ? n : bons).map(t => t[1]);
  // titres effacés : l'ordre des colonnes du modèle
  const L = T.find(t => t[0].startsWith('depenses'))?.[2], i = L ? L.findIndex(l => jour(l[0]) && Number.isFinite(mt(l[1])) && plein(l[1]) && plein(l[3])) : -1;
  if (i >= 0) return [{ col: k => ['date', 'montant', 'devise', 'cat', 'mag', 'note'].indexOf(k), lignes: L.slice(i).map((l, k) => ({ l, n: i + k + 1 })) }];
  throw refus(`Je ne trouve pas les colonnes Date, Montant et Catégorie. Feuilles du fichier : ${Object.keys(R).join(', ') || 'aucune'}.`);
};

/* Prépare l'import sans rien enregistrer. Les identifiants viennent du contenu : réimporter le même fichier n'ajoute rien. */
export const analyser = (D, { R, d1904 }, auj = C.iso()) => {
  const E = [], M = [], err = [], neuves = new Map, vus = {}, cats = C.categories(D), deps = trouver(R); let deja = 0;
  const existe = new Set(C.liste(D, 'e').filter(e => !e.imp).map(e => [e.d, e.amt, e.cur].join('|')));
  const idCat = nom => { const q = C.cle(nom), c = cats.find(x => C.cle(x.n) === q); if (!c && !neuves.has(q)) neuves.set(q, { id: 'c_x' + empreinte(q), n: String(nom).trim().slice(0, 40) }); return c?.id || neuves.get(q).id; };
  const ajoute = (d, amt, cur, cat, shop, n) => {
    const q = C.cle(cat);
    if (existe.has([d, amt, cur].join('|'))) { deja++; return ''; }
    const t = [d, amt, cur, q, C.cle(shop), C.cle(n)].join('|'), k = vus[t] = (vus[t] || 0) + 1, id = 'e_x' + empreinte(t + '|' + k); if (D[id]) { deja++; return ''; }
    E.push({ id, d, amt, cur, cat: idCat(cat), shop: String(shop ?? '').trim().replace(/\s+/g, ' ').slice(0, 60), n: String(n ?? '').trim().slice(0, 120) }); return '';
  };
  for (const dep of deps) { const c = Object.fromEntries(['date', 'montant', 'devise', 'cat', 'mag', 'note'].map(k => [k, dep.col(k)]));
  for (const { l, n } of dep.lignes) {
    const g = k => c[k] < 0 ? '' : l[c[k]] ?? ''; if (![g('date'), g('montant'), g('mag'), g('note'), g('cat')].some(plein)) continue;
    const d = jour(g('date'), d1904), a = mt(g('montant')), cur = devise(g('devise')), pb = !d ? 'date illisible' : d > auj ? 'date dans le futur' : d < '2024-03-02' ? 'date trop ancienne' : !Number.isFinite(a) || !a || Math.abs(a) > 1e12 ? 'montant illisible' : !cur ? 'devise inconnue' : !plein(g('cat')) ? 'catégorie manquante' : ajoute(d, Math.round(a * 100) / 100, cur, g('cat'), g('mag'), g('note')); if (pb) err.push(`Dépenses, ligne ${n} : ${pb}`);
  } }
  const FX = feuille(R, 'charges fixes'), fx = table(FX, 'cat', 'janv'), an = +String((FX || []).flat().find(x => /année/i.test(x)) || '').match(/\d{4}/)?.[0] || 2026;
  if (fx) for (const { l, n } of fx.lignes) { const cat = l[fx.col('cat')]; if (!plein(cat)) continue; const cur = devise(l[fx.col('devise')]); MOIS.forEach((m, i) => { const v = l[fx.col(m)]; if (!plein(v)) return; const a = mt(v), d = `${an}-${String(i + 1).padStart(2, '0')}-05`, pb = !cur ? 'devise inconnue' : !Number.isFinite(a) ? 'montant illisible' : !a ? '' : d > auj ? 'mois pas encore commencé' : ajoute(d, Math.round(a * 100) / 100, cur, cat, '', ''); if (pb) err.push(`Charges fixes, ligne ${n}, ${m} : ${pb}`); }); }
  // mois de paie : ceux du fichier, puis de quoi couvrir la dépense la plus ancienne
  const avant = C.mois(D), proche = d => [...avant, ...M].find(m => Math.abs(new Date(m.de) - new Date(d)) < 12 * 864e5), pm = table(feuille(R, 'mois'), 'date');
  const premiere = E.reduce((a, e) => e.d < a ? e.d : a, '9999');
  if (pm) for (const { l, n } of pm.lignes) {
    const v = l[pm.col('date')]; if (!plein(v)) continue; const d = jour(v, d1904), rv = l[pm.col('rev')], a = plein(rv) ? mt(rv) : 0, cur = devise(l[pm.col('devise')]);
    if (!d || d < '2024-03-02' || !Number.isFinite(a) || !cur) { err.push(`Mois, ligne ${n} : date, montant ou devise illisible`); continue; } if (d > auj) { if (a) err.push(`Mois, ligne ${n} : paie pas encore reçue`); continue; }
    let m = proche(d); if (m && !M.includes(m)) { if (a) err.push(`Mois, ligne ${n} : ce mois existe déjà dans l’app, revenu non repris`); continue; }
    if (!m) M.push(m = { id: 'm_x' + empreinte(d), de: d, revs: [] }); if (a) m.revs.push({ amt: Math.round(a * 100) / 100, cur });
  }
  // la situation de départ : comptes avec leur solde du jour, budget du mois en cours
  const A = [], B = [], connus = new Set(C.comptes(D).map(c => C.cle(c.n))), dejaC = [], pc = table(feuille(R, 'comptes'), 'compte', 'solde'), pb = table(feuille(R, 'categories'), 'cat', 'budget');
  if (pc) for (const { l, n } of pc.lignes) {
    const nom = String(l[pc.col('compte')] ?? '').trim().slice(0, 40), sv = l[pc.col('solde')], q = C.cle(nom), v = plein(sv) ? mt(sv) : NaN, cur = devise(l[pc.col('devise')]); if (!nom && !plein(sv)) continue;
    if (!nom || !Number.isFinite(v) || Math.abs(v) > 1e12 || !cur) { err.push(`Comptes, ligne ${n} : ${!nom ? 'nom manquant' : !cur ? 'devise inconnue' : plein(sv) ? 'solde illisible' : 'solde manquant'}`); continue; }
    if (connus.has(q)) { dejaC.push(nom); continue; } connus.add(q); A.push({ id: 'a_x' + empreinte(q + auj + Object.keys(D).length), n: nom, cur, solde: Math.round(v * 100) / 100, ep: /^(o|y|x|1|v)/.test(C.cle(l[pc.col('epar')])) });
  }
  if (pb) for (const { l, n } of pb.lignes) { const nom = l[pb.col('cat')], v = l[pb.col('budget')]; if (!plein(nom) || !plein(v)) continue; const a = mt(v); if (!Number.isFinite(a) || a < 0) err.push(`Catégories, ligne ${n} : budget illisible`); else if (a) { const id = idCat(nom); if (!B.some(b => b.cat === id)) B.push({ cat: id, amt: a }); } }
  // premier démarrage : il faut au moins le mois en cours ; sinon un mois vide ne sert à rien
  const utile = E.length || M.some(m => m.revs.length), nu = !avant.length && (utile || A.length || B.length);
  if (!utile) { M.sort((a, b) => a.de < b.de ? -1 : 1); M.splice(0, nu ? M.length - 1 : M.length); }
  if (nu && !M.length) { const d = auj.slice(0, 8) + '01'; M.push({ id: 'm_x' + empreinte(d), de: d, revs: [] }); }
  M.sort((a, b) => a.de < b.de ? -1 : 1); while (M.length && !M[0].revs.length && M[1] && M[1].de <= premiere) M.shift();
  let bord = [...avant, ...M].map(m => m.de).sort()[0]; if (E.length && bord) for (let k = 1, b0 = bord; bord > premiere && k < 60; k++) { bord = C.decaler(b0, -k); M.push({ id: 'm_x' + empreinte(bord), de: bord, revs: [] }); }
  // les catégories deviennent celles du fichier : les anciennes, jamais utilisées, partent
  const depart = !avant.length, lc = table(feuille(R, 'categories'), 'cat'), Q = [], garde = new Set([...E.map(e => e.cat), ...B.map(b => b.cat)]);
  if (lc && (depart || pb)) {
    const miennes = new Set([...catsDeDepart().map(c => c[1].n), ...SUGGESTIONS].map(C.cle));
    for (const { l } of lc.lignes) { const nom = l[lc.col('cat')]; if (plein(nom) && !miennes.has(C.cle(nom))) garde.add(idCat(nom)); }
    for (const e of C.liste(D, 'e')) garde.add(e.cat);
    for (const m of C.liste(D, 'm')) for (const k in m.plan || {}) if (m.plan[k]) garde.add(k);
    if (garde.size) { Q.push(...cats.filter(c => !garde.has(c.id))); Q.push(...C.familles(D).filter(g => !cats.some(c => garde.has(c.id) && C.familleDe(D, c.id) === g.id))); }
  }
  // une catégorie « hors budget » présente dans le fichier redevient une dépense normale
  const P = C.liste(D, 's').some(x => x.g === 'pro') ? [] : cats.filter(c => c.pro && [...E, ...B].some(x => x.cat === c.id)).map(c => c.id);
  const listeCats = [...cats.filter(c => !Q.includes(c)), ...neuves.values()].map(c => c.n);
  return { E, M, A, B, Q: Q.map(c => ({ id: c.id, n: c.n })), P, listeCats, dejaC, depart, err, deja, neuves: [...neuves.values()] };
};

/* Le tableau à remplir : le modèle, avec les catégories de l'app dans la liste déroulante */
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = o => { let c = ~0; for (const x of o) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
export const tableau = async (tampon, cats) => {
  const { noms, lire } = ouvrirZip(tampon), cl = xml(await lire('xl/workbook.xml')), f = tag(cl, 'sheet').find(x => C.cle(x.getAttribute('name')) === 'categories'), id = [...f.attributes].find(a => a.localName === 'id' && a.name !== 'sheetId').value;
  const page = tag(xml(await lire('xl/_rels/workbook.xml.rels')), 'Relationship').find(r => r.getAttribute('Id') === id).getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'), net = t => t.replace(/[\x00-\x1f]/g, ' ').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const enc = new TextEncoder(), corps = [], index = []; let pos = 0;
  for (const nom of noms) {
    let t = await lire(nom); if (nom === page) t = t.replace(/<c r="A(\d+)"( s="\d+")?[^>]*?(?:\/>|>.*?<\/c>)/gs, (tout, r, s = '') => r < 2 ? tout : cats[r - 2] ? `<c r="A${r}"${s} t="inlineStr"><is><t>${net(cats[r - 2])}</t></is></c>` : `<c r="A${r}"${s}/>`);
    const n = enc.encode(nom), d = enc.encode(t), e = new DataView(new ArrayBuffer(26)); e.setUint16(0, 20, true); e.setUint16(2, 2048, true); e.setUint16(8, 33, true); e.setUint32(10, crc(d), true); e.setUint32(14, d.length, true); e.setUint32(18, d.length, true); e.setUint16(22, n.length, true);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); new Uint8Array(c.buffer).set(new Uint8Array(e.buffer), 6); c.setUint32(42, pos, true);
    corps.push(new Uint8Array([80, 75, 3, 4]), e, n, d); index.push(c, n); pos += 30 + n.length + d.length;
  }
  const taille = index.reduce((a, x) => a + x.byteLength, 0), z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, noms.length, true); z.setUint16(10, noms.length, true); z.setUint32(12, taille, true); z.setUint32(16, pos, true);
  return new Blob([...corps, ...index, z]);
};
