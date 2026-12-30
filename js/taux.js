// Taux de change : une mesure par jour, gardée sur l'appareil. Source : github.com/fawazahmed0/exchange-api (domaine public).
import { TAUX_SECOURS, iso } from './calculs.js';
const CLE = 'atm-taux';
let T = {};
try { T = JSON.parse(localStorage.getItem(CLE)) || {}; } catch {}
const sources = j => [`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${j}/v1/currencies/eur.min.json`, `https://${j}.currency-api.pages.dev/v1/currencies/eur.min.json`];
const lire = o => { const e = o?.eur, r = { MUR: e?.mur, KES: e?.kes, USD: e?.usd }; if (!Object.values(r).every(v => Number.isFinite(v) && v > 0)) throw Error('taux illisibles'); return { ...r, d: /^\d{4}-\d\d-\d\d$/.test(o.date) ? o.date : iso() }; };
const chercher = async j => { let err; for (const u of sources(j)) try { const q = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (!q.ok) throw Error('HTTP ' + q.status); return lire(await q.json()); } catch (e) { err = e; } throw err; };
const garder = () => { const k = Object.keys(T).sort(); for (const j of k.slice(0, -120)) delete T[j]; try { localStorage.setItem(CLE, JSON.stringify(T)); } catch {} };
export const nets = r => ({ MUR: r.MUR, KES: r.KES, USD: r.USD, d: r.d });

// Derniers taux connus, tout de suite, même hors connexion
export const actuels = () => { const k = Object.keys(T).sort().pop(); return k ? T[k] : TAUX_SECOURS; };
let le = 0;
export const rafraichir = async force => {
  if (!force && T[iso()] && Date.now() - le < 6 * 3600e3) return false;
  const r = await chercher('latest'); le = Date.now(); T[iso()] = r; garder(); return true;
};
// Taux du jour d'une dépense. Un jour passé est demandé à la source, sinon on prend le plus proche connu.
export const du = async jour => {
  if (jour >= iso()) return actuels();
  if (T[jour]) return T[jour];
  try { const r = await chercher(jour); T[jour] = r; garder(); return r; } catch { return actuels(); }
};
export const connu = jour => jour >= iso() ? actuels() : T[jour] || null;
