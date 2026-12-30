// Données sur l'appareil. Tout changement passe par poser / oter, pour être enregistré puis synchronisé.
import { DEVISES } from './calculs.js';
const CLE = 'atm-donnees';
export let D = {};
try { D = JSON.parse(localStorage.getItem(CLE)) || {}; } catch {}
const abonnes = [];
export const surChangement = f => abonnes.push(f);
export let erreurStockage = false;
export const enregistrer = () => { try { localStorage.setItem(CLE, JSON.stringify(D)); erreurStockage = false; } catch { erreurStockage = true; } };
const prevenir = () => { enregistrer(); for (const f of abonnes) f(); };
const net = ({ id, ...o }) => { for (const k in o) if (o[k] === undefined) delete o[k]; return o; };
export const nouvelId = t => t + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const poser = (id, o) => { D[id] = net(o); prevenir(); return id; };
export const poserTout = l => { for (const [id, o] of l) o ? D[id] = net(o) : delete D[id]; prevenir(); };
export const oter = id => { const o = D[id]; delete D[id]; prevenir(); return o; };
// Venu de la synchro : enregistré sans être renvoyé
export const recu = l => { for (const [id, o] of l) o ? D[id] = o : delete D[id]; enregistrer(); };
export const vider = () => { for (const k in D) delete D[k]; try { localStorage.removeItem(CLE); } catch {} };

export const CATEGORIES = [['loyer', 'Loyer', 1], ['elec', 'Électricité', 1], ['net', 'Internet', 1], ['tel', 'Téléphone', 1], ['abo', 'Abonnements', 1], ['bank', 'Frais bancaires', 1], ['courses', 'Courses'], ['resto', 'Restaurants'], ['clope', 'Cigarettes'], ['shop', 'Shopping'], ['cado', 'Cadeaux'], ['soin', 'Soins perso'], ['lois', 'Loisirs'], ['sport', 'Sport'], ['ess', 'Essence'], ['auto', 'Frais voiture'], ['trans', 'Transports'], ['doc', 'Médecin'], ['pharma', 'Pharmacie'], ['chg', 'Frais de change'], ['pro', 'Remboursé par le travail', 0, 1]];
export const SUGGESTIONS = ['Eau', 'Assurances', 'Voyages', 'Visa et permis', 'Maison', 'Imprévus', 'Impôts'];
const LOGEMENT = ['c_loyer', 'c_elec', 'c_net'], FAMILLE = ['c_appart', { n: 'Appart', f: true, o: -1 }];
export const VERSION = 2;
export const catsDeDepart = () => [FAMILLE, ...CATEGORIES.map(([k, n, fix, pro], o) => ['c_' + k, { n, fix: !!fix, pro: !!pro, o, ...(LOGEMENT.includes('c_' + k) && { p: 'c_appart' }) }])];
// Données d'avant les regroupements : le logement passe dans « Appart ». Fait une seule fois.
export const mettreAJour = () => {
  if (!D.r_0 || D.r_0.v >= VERSION) return false;
  const l = Object.keys(D).filter(k => k[0] === 'c' && !D[k].off && !D[k].f && !D[k].p && (LOGEMENT.includes(k) || /^eau$/i.test(D[k].n)));
  poserTout([['r_0', { ...D.r_0, v: VERSION }], ...(l.length && !D.c_appart ? [FAMILLE] : []), ...l.map(k => [k, { ...D[k], p: 'c_appart' }])]); return true;
};

// Une copie importée ou reçue ne doit contenir que des formes connues
const txt = (v, n = 80) => typeof v === 'string' && v.length <= n, num = v => typeof v === 'number' && Number.isFinite(v), dev = v => DEVISES.includes(v), jour = v => /^\d{4}-\d\d-\d\d$/.test(v);
const tx = r => r && ['MUR', 'KES', 'USD'].every(c => num(r[c]) && r[c] > 0);
const table = (o, f) => o && typeof o === 'object' && !Array.isArray(o) && Object.values(o).every(f);
const FORMES = {
  r: o => dev(o.base), c: o => txt(o.n), a: o => txt(o.n) && dev(o.cur) && num(o.start) && jour(o.d), g: o => txt(o.n) && Array.isArray(o.qui) && o.qui.every(p => txt(p)),
  m: o => jour(o.de) && dev(o.cur) && tx(o.r) && table(o.plan, num), i: o => txt(o.n) && num(o.amt) && dev(o.cur) && tx(o.r) && txt(o.m),
  e: o => jour(o.d) && num(o.amt) && dev(o.cur) && tx(o.r) && txt(o.cat) && txt(o.by) && (o.deb === undefined || num(o.deb)) && (!o.parts || table(o.parts, num)) && (!o.shop || txt(o.shop)) && (!o.n || txt(o.n, 200)),
  v: o => txt(o.de) && txt(o.vers) && num(o.out) && num(o.in) && jour(o.d), s: o => num(o.amt) && dev(o.cur) && tx(o.r) && txt(o.g) && txt(o.p) && table(o.c, num) && ['in', 'out'].includes(o.dir) };
export const valide = (id, o) => { try { return /^[rcagmievs]_[a-z0-9]+$/.test(id) && !!FORMES[id[0]](o); } catch { return false; } };
