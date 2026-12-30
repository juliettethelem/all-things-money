// Import du modèle Excel. Le fichier est lu sur l'appareil, il n'est envoyé nulle part.
import * as C from './calculs.js';
const tag = (n, t) => [...n.getElementsByTagNameNS('*', t)], xml = t => new DOMParser().parseFromString(t, 'application/xml');
const ouvrirZip = tampon => {
  const o = new Uint8Array(tampon), v = new DataView(tampon), txt = new TextDecoder(); let fin = o.length - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--; if (fin < 0) throw Error('pas un fichier Excel');
  const F = {}; let p = v.getUint32(fin + 16, true);
  for (let i = v.getUint16(fin + 10, true); i > 0; i--) { const n = v.getUint16(p + 28, true); F[txt.decode(o.subarray(p + 46, p + 46 + n))] = { m: v.getUint16(p + 10, true), t: v.getUint32(p + 20, true), g: v.getUint32(p + 24, true), d: v.getUint32(p + 42, true) }; p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  const lire = async nom => { const f = F[nom]; if (!f) return ''; if (f.g > 3e7) throw Error('fichier trop gros'); const d = f.d + 30 + v.getUint16(f.d + 26, true) + v.getUint16(f.d + 28, true), b = o.subarray(d, d + f.t); return f.m ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : txt.decode(b); };
  return { noms: Object.keys(F), lire };
};
export const lireXlsx = async tampon => {
  const { lire } = ouvrirZip(tampon);
  const cl = xml(await lire('xl/workbook.xml')), liens = Object.fromEntries(tag(xml(await lire('xl/_rels/workbook.xml.rels')), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/')]));
  const S = tag(xml(await lire('xl/sharedStrings.xml') || '<a/>'), 'si').map(s => tag(s, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')), d1904 = /^(1|true)$/.test(tag(cl, 'workbookPr')[0]?.getAttribute('date1904') || '');
  const R = {};
  for (const f of tag(cl, 'sheet')) {
    const id = [...f.attributes].find(a => a.localName === 'id' && a.name !== 'sheetId')?.value, L = [];
    for (const r of tag(xml(await lire(liens[id])), 'row')) { const l = []; let k = 0; for (const c of tag(r, 'c')) { const ref = c.getAttribute('r')?.match(/^[A-Z]+/)?.[0]; if (ref) k = [...ref].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1; const t = c.getAttribute('t'), val = tag(c, 'v')[0]?.textContent; l[k++] = t === 's' ? S[+val] : t === 'inlineStr' ? tag(c, 't').map(x => x.textContent).join('') : t === 'str' ? val : t === 'e' || val == null || val === '' ? '' : +val; } L[(+r.getAttribute('r') || L.length + 1) - 1] = l; }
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

/* Prépare l'import sans rien enregistrer. Les identifiants viennent du contenu : réimporter le même fichier n'ajoute rien. */
export const analyser = (D, { R, d1904 }, auj = C.iso()) => {
  const E = [], M = [], err = [], neuves = new Map, vus = {}, cats = C.categories(D), dep = table(R['depenses'], 'date', 'montant', 'cat'); let deja = 0;
  if (!dep) throw Error('modèle inconnu');
  const existe = new Set(C.liste(D, 'e').filter(e => !e.imp).map(e => [e.d, e.amt, e.cur].join('|')));
  const ajoute = (d, amt, cur, cat, shop, n) => {
    const q = C.cle(cat), c = cats.find(x => C.cle(x.n) === q); if (c?.pro) return 'remboursé par le travail, à ne pas compter';
    if (existe.has([d, amt, cur].join('|'))) { deja++; return ''; }
    const t = [d, amt, cur, q, C.cle(shop), C.cle(n)].join('|'), k = vus[t] = (vus[t] || 0) + 1, id = 'e_x' + empreinte(t + '|' + k); if (D[id]) { deja++; return ''; }
    if (!c && !neuves.has(q)) neuves.set(q, { id: 'c_x' + empreinte(q), n: String(cat).trim().slice(0, 40) });
    E.push({ id, d, amt, cur, cat: c?.id || neuves.get(q).id, shop: String(shop ?? '').trim().replace(/\s+/g, ' ').slice(0, 60), n: String(n ?? '').trim().slice(0, 120) }); return '';
  };
  const c = Object.fromEntries(['date', 'montant', 'devise', 'cat', 'mag', 'note'].map(k => [k, dep.col(k)]));
  for (const { l, n } of dep.lignes) {
    const g = k => c[k] < 0 ? '' : l[c[k]] ?? ''; if (![g('date'), g('montant'), g('mag'), g('note'), g('cat')].some(plein)) continue;
    const d = jour(g('date'), d1904), a = mt(g('montant')), cur = devise(g('devise')), pb = !d ? 'date illisible' : d > auj ? 'date dans le futur' : d < '2024-03-02' ? 'date trop ancienne' : !Number.isFinite(a) || !a || Math.abs(a) > 1e12 ? 'montant illisible' : !cur ? 'devise inconnue' : !plein(g('cat')) ? 'catégorie manquante' : ajoute(d, Math.round(a * 100) / 100, cur, g('cat'), g('mag'), g('note')); if (pb) err.push(`Dépenses, ligne ${n} : ${pb}`);
  }
  const fx = table(R['charges fixes'], 'cat', 'janv'), an = +String((R['charges fixes'] || []).flat().find(x => /année/i.test(x)) || '').match(/\d{4}/)?.[0] || 2026;
  if (fx) for (const { l, n } of fx.lignes) { const cat = l[fx.col('cat')]; if (!plein(cat)) continue; const cur = devise(l[fx.col('devise')]); MOIS.forEach((m, i) => { const v = l[fx.col(m)]; if (!plein(v)) return; const a = mt(v), d = `${an}-${String(i + 1).padStart(2, '0')}-05`, pb = !cur ? 'devise inconnue' : !Number.isFinite(a) ? 'montant illisible' : !a ? '' : d > auj ? 'mois pas encore commencé' : ajoute(d, Math.round(a * 100) / 100, cur, cat, '', ''); if (pb) err.push(`Charges fixes, ligne ${n}, ${m} : ${pb}`); }); }
  // mois de paie : ceux du fichier, puis de quoi couvrir la dépense la plus ancienne
  const avant = C.mois(D), proche = d => [...avant, ...M].find(m => Math.abs(new Date(m.de) - new Date(d)) < 12 * 864e5), pm = table(R['mois'], 'date');
  const premiere = E.reduce((a, e) => e.d < a ? e.d : a, '9999');
  if (pm) for (const { l, n } of pm.lignes) { const v = l[pm.col('date')]; if (!plein(v)) continue; const d = jour(v, d1904), rv = l[pm.col('rev')], a = plein(rv) ? mt(rv) : 0, cur = devise(l[pm.col('devise')]); if (!d || d > auj || d < '2024-03-02' || !Number.isFinite(a) || !cur) { err.push(`Mois, ligne ${n} : date, montant ou devise illisible`); continue; } if (proche(d)) { if (a) err.push(`Mois, ligne ${n} : ce mois existe déjà dans l’app, revenu non repris`); continue; } M.push({ id: 'm_x' + empreinte(d), de: d, rev: a, cur }); }
  if (!E.length && !M.some(m => m.rev)) M.length = 0;
  // sans rien de plus ancien ni dépense, un mois vide ne sert à rien
  M.sort((a, b) => a.de < b.de ? -1 : 1); while (M.length && !M[0].rev && M[1] && M[1].de <= premiere) M.shift();
  let bord = [...avant, ...M].map(m => m.de).sort()[0]; if (E.length && bord) for (let k = 1, b0 = bord; bord > premiere && k < 60; k++) { bord = C.decaler(b0, -k); M.push({ id: 'm_x' + empreinte(bord), de: bord, rev: 0, cur: 'MUR' }); }
  return { E, M, err, deja, neuves: [...neuves.values()] };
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
