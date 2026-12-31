// Calculs purs : aucune lecture de l'écran ni du stockage, tout est testable avec « node --test ».
export const DEVISES = ['MUR', 'KES', 'EUR', 'USD'];

// Taux : { MUR, KES, USD } = combien vaut 1 EUR
export const TAUX_SECOURS = { MUR: 50.728, KES: 138.174, USD: 1.0627, d: '2026-12-30' };
export const taux = (r, c) => c === 'EUR' ? 1 : r[c];
export const conv = (montant, de, vers, r) => de === vers ? montant : montant / taux(r, de) * taux(r, vers);

export const decimales = c => c === 'EUR' || c === 'USD' ? 2 : 0;
export const arrondi = (a, c) => { const k = 10 ** decimales(c); return Math.round((a + Number.EPSILON * Math.sign(a)) * k) / k || 0; };
export const nombre = s => {
  let t = String(s ?? '').replace(/[\s\u202f\u00a0]/g, '').replace(/^[−–]/, '-');
  // « 1,234.50 » ou « 1.234,50 » : le dernier signe est la décimale
  const v = t.lastIndexOf(','), p = t.lastIndexOf('.');
  if (v >= 0 && p >= 0) t = v > p ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else t = t.replace(',', '.');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};
export const somme = l => l.reduce((a, x) => a + x, 0);
export const cle = t => String(t ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');

export const iso = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

/* Les données sont une table plate { identifiant: objet }. La première lettre donne le type :
   r_ réglages, c_ catégorie, a_ compte, g_ groupe, m_ mois, i_ revenu, e_ dépense, v_ virement, s_ remboursement */
export const liste = (D, type) => Object.entries(D).filter(([k]) => k[0] === type && k[1] === '_').map(([id, o]) => ({ ...o, id }));
// Une famille (f) regroupe des catégories (p = sa famille). Les dépenses vont toujours dans une catégorie, jamais dans la famille.
export const familles = D => liste(D, 'c').filter(c => c.f && !c.off).sort((a, b) => a.o - b.o || a.n.localeCompare(b.n));
export const familleDe = (D, id) => { const p = D[D[id]?.p]; return p?.f && !p.off ? D[id].p : ''; };
export const categories = (D, tout) => liste(D, 'c').filter(c => !c.f && (tout || !c.off)).sort((a, b) => a.o - b.o || a.n.localeCompare(b.n));
export const comptes = (D, tout) => liste(D, 'a').filter(a => tout || !a.off).sort((a, b) => a.o - b.o);
export const groupes = (D, tout) => liste(D, 'g').filter(g => tout || !g.off).sort((a, b) => a.o - b.o);
// Mois commencés, dans l'ordre. Un mois « prevu » est préparé à l'avance : il ne commence qu'à la paie.
export const moisPrevu = D => liste(D, 'm').filter(m => m.prevu).sort((a, b) => a.id < b.id ? -1 : 1)[0];
export const mois = D => liste(D, 'm').filter(m => !m.prevu).sort((a, b) => a.de < b.de ? -1 : a.de > b.de ? 1 : a.id < b.id ? -1 : 1);

// Même jour, n mois plus tard ou plus tôt (le 31 devient le dernier jour du mois)
export const decaler = (jour, n) => { const [y, m, d] = jour.split('-').map(Number), fin = new Date(y, m + n, 0).getDate(); return iso(new Date(y, m - 1 + n, Math.min(d, fin))); };
export const veille = jour => { const [y, m, d] = jour.split('-').map(Number); return iso(new Date(y, m - 1, d - 1)); };
// Un mois va d'une paie à la veille de la suivante. Une dépense d'avant le premier mois compte dans le premier.
export const moisDe = (M, date) => { let r = M[0]; for (const m of M) if (m.de <= date) r = m; return r; };

// Ma part d'une dépense : seule elle compte dans le budget
export const maPart = (e, D) => D[e.cat]?.pro ? 0 : e.parts ? e.parts.moi || 0 : e.amt;

// Partage : mode 'eq' (égal), 'pt' (parts), 'ex' (montants). Le reste des arrondis va à la première personne concernée.
export const partager = (total, cur, qui, mode, val = {}) => {
  // montant négatif (remboursement, avoir) : même partage, signe inversé
  if (total < 0) return Object.fromEntries(Object.entries(partager(-total, cur, qui, mode, val)).map(([p, v]) => [p, -v || 0]));
  const o = {};
  if (mode === 'ex') { for (const p of qui) o[p] = val[p] || 0; return o; }
  const poids = qui.map(p => mode === 'eq' ? (val[p] === 0 ? 0 : 1) : val[p] ?? 1), n = somme(poids);
  if (!(n > 0)) { for (const p of qui) o[p] = 0; return o; }
  // un partage en roupies garde deux décimales : 100 / 3 ne doit rien perdre
  let reste = Math.round(total * 100);
  qui.forEach((p, i) => { const v = Math.floor(Math.round(total * 100) * poids[i] / n); o[p] = v; reste -= v; });
  for (let i = 0; reste > 0; i = (i + 1) % qui.length) if (poids[i] > 0) { o[qui[i]]++; reste--; }
  for (const p of qui) o[p] /= 100;
  return o;
};

export const depensesDe = (D, m, M = mois(D)) => liste(D, 'e').filter(e => moisDe(M, e.d)?.id === m.id);
export const revenusDe = (D, m) => liste(D, 'i').filter(i => i.m === m.id).sort((a, b) => a.o - b.o);

// Bilan d'un mois, dans la devise « vers ». Les dépenses gardent le taux de leur jour, le budget celui du mois.
export const bilan = (D, m, vers = m.cur, M) => {
  const cats = {}, shops = {}, devs = {}, k = v => conv(v, m.cur, vers, m.r);
  let sansMagasin = 0, avance = 0;
  for (const e of depensesDe(D, m, M)) {
    if (D[e.cat]?.pro) { avance += conv(e.amt, e.cur, vers, e.r); continue; }
    const v = conv(maPart(e, D), e.cur, vers, e.r);
    if (!v) continue;
    cats[e.cat] = (cats[e.cat] || 0) + v;
    devs[e.cur] = (devs[e.cur] || 0) + v;
    if (e.shop) shops[e.shop] = (shops[e.shop] || 0) + v; else sansMagasin += v;
  }
  // une catégorie supprimée garde son budget dans les mois où elle a servi
  const plan = {};
  for (const [c, v] of Object.entries(m.plan || {})) if (v && D[c] && !D[c].pro && (!D[c].off || cats[c])) plan[c] = k(v);
  // att : revenu à venir. Dans un mois préparé à l'avance, rien n'est encore reçu.
  const I = revenusDe(D, m), rev = l => somme(l.map(i => conv(i.amt, i.cur, vers, i.r))), encaisse = m.prevu ? 0 : rev(I.filter(i => !i.att));
  // mis de côté : virements vers un compte d'épargne (ep), moins ce qui en ressort
  let mis = 0; const L = M || mois(D);
  if (!m.prevu) for (const v of liste(D, 'v')) if (moisDe(L, v.d)?.id === m.id) { const a = D[v.de], z = D[v.vers], r = v.r || m.r; if (z?.ep && !a?.ep) mis += conv(v.in, z.cur, vers, r); else if (a?.ep && !z?.ep) mis -= conv(v.out, a.cur, vers, r); }
  // rep : reste du mois d'avant, déjà compté dans ses revenus
  const report = rev(I.filter(i => i.rep)), revenus = rev(I), prevu = somme(Object.values(plan)), depense = somme(Object.values(cats));
  return { revenus, encaisse, avenir: revenus - encaisse, mis, prevu, depense, reste: prevu - depense, epargne: revenus - prevu, report, plan, cats, shops, devs, sansMagasin, avance };
};

// Virements du mois qui touchent l'épargne : v = montant signé, dans la devise du compte d'épargne
export const epargnes = (D, m, M = mois(D)) => liste(D, 'v').filter(v => !!D[v.de]?.ep !== !!D[v.vers]?.ep && moisDe(M, v.d)?.id === m.id).map(v => D[v.vers]?.ep ? { id: v.id, d: v.d, a: v.vers, o: v.de, v: v.in, t: v.t } : { id: v.id, d: v.d, a: v.de, o: v.vers, v: -v.out, t: v.t }).sort((x, y) => x.d < y.d ? 1 : x.d > y.d ? -1 : (y.t || 0) - (x.t || 0));

// Moyenne dépensée par catégorie sur les « n » mois d'avant m
export const moyennes = (D, m, n = 3) => {
  const M = mois(D), k = M.findIndex(x => x.id === m.id), avant = (k < 0 ? M : M.slice(0, k)).slice(-n), o = {};
  for (const x of avant) for (const [c, v] of Object.entries(bilan(D, x, m.cur, M).cats)) o[c] = (o[c] || 0) + v / avant.length;
  return o;
};

// Tout ce qui a changé un compte depuis son solde de départ : v = montant signé, dans la devise du compte
export const mouvements = (D, id) => {
  const a = D[id], l = [], c = x => conv(x.amt, x.cur, a.cur, x.r);
  for (const [k, x] of Object.entries(D)) {
    if (k[0] === 'i' && x.acc === id && !x.hs && !x.att && !D[x.m]?.prevu) l.push({ id: k, d: D[x.m]?.de || a.d, v: c(x) });
    else if (k[0] === 'e' && x.acc === id && x.by === 'moi' && !x.hs && x.d >= a.d) l.push({ id: k, d: x.d, v: -(x.deb ?? c(x)) });
    else if (k[0] === 'v' && !x.hs && x.d >= a.d) { if (x.de === id) l.push({ id: k, d: x.d, v: -x.out }); if (x.vers === id) l.push({ id: k, d: x.d, v: x.in }); }
    else if (k[0] === 's' && x.acc === id) l.push({ id: k, d: x.d, v: c(x) * (x.dir === 'in' ? 1 : -1) });
  }
  return l;
};
export const solde = (D, id) => D[id].start + somme(mouvements(D, id).map(x => x.v));

// Compte du quotidien : celui choisi, sinon celui dont le nom le dit, sinon le premier qui n'est pas de l'épargne
export const compteDaily = D => { const A = comptes(D), n = A.filter(a => !a.ep); return A.find(a => a.id === D.r_0?.daily) || n.find(a => /daily|quotidien|courant/.test(cle(a.n))) || n[0] || A[0]; };
// Compte proposé d'office pour une devise : celui du quotidien d'abord, l'épargne en dernier
export const comptePour = (D, cur) => { const j = compteDaily(D), A = [j, ...comptes(D).filter(a => !a.ep), ...comptes(D)].filter(Boolean); return A.find(a => a.cur === cur && !(a.ep && a.id !== j.id)) || j; };
// Ce qui est sorti d'un compte pendant un mois, dans la devise du compte
export const sorties = (D, id, m, M = mois(D)) => { const a = D[id], ici = x => x.d >= a.d && moisDe(M, x.d)?.id === m.id;
  return somme(liste(D, 'e').filter(e => e.acc === id && e.by === 'moi' && !e.hs && ici(e)).map(e => e.deb ?? conv(e.amt, e.cur, a.cur, e.r))) + somme(liste(D, 'v').filter(v => v.de === id && !v.hs && ici(v)).map(v => v.out)); };

/* Total des comptes à la fin de chaque mois : on part du total d'aujourd'hui et on remonte, en défaisant ce qui est entré et sorti.
   est : avant la date des soldes saisis, c'est une estimation. On s'arrête (null) devant un mois sans revenu noté : le calcul serait faux. */
export const totaux = (D, vers, r, M = mois(D)) => {
  const A = comptes(D), flux = M.map(() => 0), rang = Object.fromEntries(M.map((m, i) => [m.id, i])), quand = d => rang[moisDe(M, d)?.id], ok = x => !D[x.acc]?.off;
  const plus = (i, x, s) => { if (i !== undefined && ok(x)) flux[i] += s * (x.deb !== undefined && D[x.acc] ? conv(x.deb, D[x.acc].cur, vers, x.r) : conv(x.amt, x.cur, vers, x.r)); };
  for (const i of liste(D, 'i')) if (!i.att && !i.rep) plus(rang[i.m], i, 1);
  for (const e of liste(D, 'e')) if (e.by === 'moi') plus(quand(e.d), e, -1);
  for (const s of liste(D, 's')) plus(quand(s.d), s, s.dir === 'in' ? 1 : -1);
  const depuis = A.filter(a => a.start).map(a => a.d).sort().at(-1) || '', T = M.map(() => null); let t = somme(A.map(a => conv(solde(D, a.id), a.cur, vers, r)));
  for (let i = M.length - 1; i >= 0; i--) {
    const est = i < M.length - 1 && veille(M[i + 1].de) < depuis; T[i] = { v: t, est }; t -= flux[i];
    if (i && veille(M[i].de) < depuis && !revenusDe(D, M[i]).some(x => !x.att && !x.rep)) break;
  }
  return T;
};

/* Qui doit quoi : une ligne par groupe et personne, avec un solde par devise.
   Positif = on me doit. Garder chaque devise évite qu'une dette remboursée réapparaisse quand les taux bougent. */
export const TRAVAIL = 'Travail';
export const dettes = D => {
  const o = {};
  const plus = (g, p, cur, v) => { if (v) { const x = o[g + '|' + p] ??= { g, p, c: {} }; x.c[cur] = (x.c[cur] || 0) + v; } };
  for (const e of liste(D, 'e')) {
    if (D[e.cat]?.pro) { if (e.by === 'moi' && !(e.imp && D[e.cat].pd)) plus('pro', TRAVAIL, e.cur, e.amt); } // pd : catégorie passée « travail » après coup, les dépenses importées sont supposées réglées
    else if (e.parts) {
      if (e.by === 'moi') { for (const p in e.parts) if (p !== 'moi') plus(e.grp, p, e.cur, e.parts[p]); }
      else plus(e.grp, e.by, e.cur, -(e.parts.moi || 0));
    }
  }
  for (const s of liste(D, 's')) for (const cur in s.c) plus(s.g, s.p, cur, -s.c[cur]);
  for (const x of Object.values(o)) for (const cur in x.c) if (Math.abs(x.c[cur]) < .005) delete x.c[cur];
  return Object.values(o);
};
export const totalDette = (x, vers, r) => somme(Object.entries(x.c).map(([c, v]) => conv(v, c, vers, r)));
// Un remboursement efface chaque devise à proportion du montant rendu
export const reglement = (x, montant, cur, r) => {
  const t = Math.abs(totalDette(x, cur, r)), seuil = 10 ** -decimales(cur) / 2 + 1e-9;
  const k = Math.abs(montant - t) <= seuil ? 1 : montant / t;
  return Object.fromEntries(Object.entries(x.c).map(([c, v]) => [c, k === 1 ? v : v * k]));
};

export const magasins = D => { const n = {}; for (const e of liste(D, 'e')) if (e.shop) n[e.shop] = (n[e.shop] || 0) + 1; return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b)); };
export const magasinConnu = (D, t) => { const q = cle(t); return magasins(D).find(x => cle(x) === q) || String(t ?? '').trim().replace(/\s+/g, ' '); };
const derniere = (D, f) => liste(D, 'e').filter(f).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : (b.t || 0) - (a.t || 0))[0];
export const derniereDe = derniere;

export const csv = D => {
  const q = v => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s) && !/^-?[\d,]+$/.test(s)) s = "'" + s; return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const n = v => String(Math.round(v * 100) / 100).replace('.', ',');
  const L = [['Date', 'Magasin', 'Note', 'Catégorie', 'Regroupement', 'Montant', 'Devise', 'Ma part', 'Montant en EUR', 'Compte', 'Payé par', 'Groupe']];
  for (const e of liste(D, 'e').sort((a, b) => a.d < b.d ? -1 : 1)) L.push([e.d, e.shop, e.n, D[e.cat]?.n, D[familleDe(D, e.cat)]?.n, n(e.amt), e.cur, n(maPart(e, D)), n(conv(e.amt, e.cur, 'EUR', e.r)), e.by === 'moi' ? D[e.acc]?.n : '', e.by === 'moi' ? 'Moi' : e.by, D[e.grp]?.n]);
  return '\ufeff' + L.map(l => l.map(q).join(';')).join('\r\n');
};
