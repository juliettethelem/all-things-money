/* Synchro par Firestore, en REST, avec le même projet Firebase qu'All Things Food (mêmes comptes).
   Chaque personne n'a accès qu'à argent/{son uid}/docs. Un document par objet, m = heure du serveur.
   S = { uid, rt, e, cur, base: { id: { v, u } }, pend } : base = dernière version commune, pour fusionner les deux côtés. */
import { D, recu, valide } from './donnees.js';
export const FB = { key: 'AIzaSyCFoDYeMDxKHsu7zTFVA3Fq24BSWalkWNk', pid: 'batch-cooking-fdf84', id: 'https://identitytoolkit.googleapis.com', st: 'https://securetoken.googleapis.com', fs: 'https://firestore.googleapis.com' };
// Simulateur Firebase pour les tests, seulement sur cet ordinateur
if (['localhost', '127.0.0.1'].includes(location.hostname)) try { Object.assign(FB, JSON.parse(localStorage.getItem('atm-test'))); } catch {}
const CLE = 'atm-synchro', racine = `projects/${FB.pid}/databases/(default)/documents`;
export let S = null;
try { S = JSON.parse(localStorage.getItem(CLE)); } catch {}
export const etat = { err: '', le: 0, cours: false };
let tok = '', tokT = 0, encore = false, minuteur = 0, occupe = () => false, apres = () => {}, maj = () => {};
export const brancher = o => { ({ occupe, apres, maj } = o); };
const garder = () => { try { S ? localStorage.setItem(CLE, JSON.stringify(S)) : localStorage.removeItem(CLE); } catch {} };
export const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);

const api = async (u, corps, h = {}, vite) => {
  const q = await fetch(u, { method: corps ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...h }, body: corps && JSON.stringify(corps), keepalive: !!vite, signal: AbortSignal.timeout(20000) });
  const o = await q.json().catch(() => ({}));
  if (!q.ok) { const x = (Array.isArray(o) ? o[0] : o)?.error || {}; throw Object.assign(Error(x.message || 'HTTP ' + q.status), { code: q.status, st: x.status || '' }); }
  return o;
};
const compte = (quoi, corps, h) => api(`${FB.id}/v1/accounts:${quoi}?key=${FB.key}`, corps, h);
const jeton = async () => {
  if (tok && Date.now() < tokT) return;
  const s = S, o = await api(`${FB.st}/v1/token?key=${FB.key}`, { grant_type: 'refresh_token', refresh_token: s.rt }).catch(e => { if (e.code === 400 || e.code === 403) e.sortie = true; throw e; });
  if (S !== s) throw Error('compte changé');
  tok = o.id_token; tokT = Date.now() + (o.expires_in - 300) * 1000; if (o.refresh_token) S.rt = o.refresh_token;
};
const prend = o => { tok = o.idToken; tokT = Date.now() + (o.expiresIn - 300) * 1000; };
const fsq = (u, corps, vite) => api(`${FB.fs}/v1/${racine}${u}`, corps, { Authorization: 'Bearer ' + tok }, vite);

// Fusion à trois : on garde ce qui a changé ici, le reste vient de l'autre appareil
export const fusion = (b, l, r) => {
  const c = x => canon(x ?? null);
  if (c(l) === c(r) || b && c(l) === c(b)) return r;
  if (b && c(r) === c(b)) return l;
  if (!l || !r) return l || r;
  const o = {};
  for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) {
    const v = k === 'plan' ? fusion(b?.plan, l.plan, r.plan) : (b ? c(l[k]) !== c(b[k]) : r[k] === undefined) ? l[k] : r[k];
    if (v !== undefined) o[k] = v;
  }
  return o;
};
const parse = v => v == null ? null : JSON.parse(v);
const recevoir = async () => {
  const s = S, t0 = Math.max(0, (s.cur || 0) - 60000);
  const a = await fsq(`/argent/${s.uid}:runQuery`, { structuredQuery: { from: [{ collectionId: 'docs' }], where: { fieldFilter: { field: { fieldPath: 'm' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: new Date(t0).toISOString() } } }, orderBy: [{ field: { fieldPath: 'm' } }] } });
  if (S !== s || occupe()) return false;
  let c1 = s.cur || 0; const neuf = [];
  for (const { document: x } of a) {
    if (!x) continue;
    const id = x.name.split('/').pop(), f = x.fields; c1 = Math.max(c1, Date.parse(f.m.timestampValue));
    if (s.base[id]?.u === x.updateTime) continue;
    let rv = null; try { rv = f.del?.booleanValue ? null : JSON.parse(f.v.stringValue); } catch { continue; }
    if (rv && !valide(id, rv)) continue;
    const pd = s.pend?.[id], b = parse(pd && pd.x === f.x?.stringValue ? pd.v : s.base[id]?.v), l = D[id] ?? null, n = fusion(b, l, rv);
    if (canon(n) !== canon(l)) neuf.push([id, n]);
    s.base[id] = { v: rv ? canon(rv) : null, u: x.updateTime }; if (s.pend) delete s.pend[id];
  }
  s.cur = c1; if (neuf.length) recu(neuf); garder(); if (neuf.length) apres();
  return true;
};
const envoyer = async vite => {
  const s = S, l = [];
  for (const id of new Set([...Object.keys(D), ...Object.keys(s.base)])) { const v = D[id] ? canon(D[id]) : null; if (v !== (s.base[id]?.v ?? null)) l.push([id, v]); }
  if (!l.length) return true;
  // pend : si la réponse se perd en route, on reconnaît notre propre envoi au retour
  s.pend ||= {}; for (const x of l) x.push(Date.now().toString(36) + Math.random().toString(36).slice(2, 8)), s.pend[x[0]] = { x: x[2], v: x[1] }; garder();
  let ok = true;
  const un = async () => { for (let e; e = l.shift();) {
    const [id, v, x] = e, b = s.base[id];
    try {
      const o = await fsq(':commit', { writes: [{ update: { name: `${racine}/argent/${s.uid}/docs/${id}`, fields: { x: { stringValue: x }, ...(v == null ? { del: { booleanValue: true } } : { v: { stringValue: v } }) } }, updateTransforms: [{ fieldPath: 'm', setToServerValue: 'REQUEST_TIME' }], currentDocument: b ? { updateTime: b.u } : { exists: false } }] }, vite);
      s.base[id] = { v, u: o.writeResults[0].updateTime }; delete s.pend[id];
    } catch (e) { if (['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED', 'NOT_FOUND'].includes(e.st)) { ok = false; s.cur = 0; } else { l.length = 0; throw e; } }
  } };
  try { await Promise.all([un(), un(), un(), un()]); } finally { if (S === s) garder(); }
  return ok;
};
export const synchro = async vite => {
  if (!S) return; if (etat.cours) { encore = true; return; }
  etat.cours = true; clearTimeout(minuteur);
  try { await jeton(); for (let n = 0; n < 4; n++) { const r = await recevoir(); if (!S || !r && !S.cur) break; if (await envoyer(vite) || !r) break; } etat.err = ''; etat.le = Date.now(); }
  catch (e) { etat.err = e.sortie ? 'sortie' : e.code === 403 ? 'refus' : e.code === 429 ? 'quota' : e.code ? 'erreur ' + e.code : 'réseau'; }
  finally { etat.cours = false; maj(); if (encore) { encore = false; toucher(); } }
};
export const toucher = () => { if (S) { clearTimeout(minuteur); minuteur = setTimeout(synchro, 1200); } };
export const enAttente = () => S ? Object.keys(D).filter(id => canon(D[id]) !== S.base[id]?.v).length + Object.keys(S.base).filter(id => S.base[id].v && !D[id]).length : 0;

const ouvrir = (o, email) => { prend(o); S = S?.uid === o.localId ? { ...S, rt: o.refreshToken, e: email } : { uid: o.localId, rt: o.refreshToken, e: email, cur: 0, base: {} }; etat.err = ''; etat.le = 0; garder(); };
export const inscrire = async (email, password) => ouvrir(await compte('signUp', { email, password, returnSecureToken: true }), email);
/* demander() est appelé si le téléphone et le compte ont tous les deux des données : vrai = garder celles du compte */
export const connecter = async (email, password, aDesDonnees, demander) => {
  const o = await compte('signInWithPassword', { email, password, returnSecureToken: true });
  if (S?.uid !== o.localId && aDesDonnees) {
    const h = { Authorization: 'Bearer ' + o.idToken };
    const r = await api(`${FB.fs}/v1/${racine}/argent/${o.localId}:runQuery`, { structuredQuery: { from: [{ collectionId: 'docs' }], limit: 1 } }, h);
    if (r.some(x => x.document) && !await demander()) return false;
  }
  ouvrir(o, email); return true;
};
export const oubli = email => compte('sendOobCode', { requestType: 'PASSWORD_RESET', email }, { 'X-Firebase-Locale': 'fr' }).catch(e => { if (!/EMAIL_NOT_FOUND/.test(e.message)) throw e; });
export const sortir = () => { clearTimeout(minuteur); S = null; tok = ''; tokT = 0; etat.err = ''; garder(); };
export const messageErreur = e => /EMAIL_EXISTS/.test(e.message) ? 'Ce compte existe déjà : connecte-toi.' : /INVALID_LOGIN|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(e.message) ? 'E-mail ou mot de passe incorrect.' : /INVALID_EMAIL/.test(e.message) ? 'Cet e-mail n’est pas valide.' : /TOO_MANY/.test(e.message) ? 'Trop d’essais. Attends quelques minutes.' : /WEAK_PASSWORD/.test(e.message) ? 'Choisis un mot de passe plus long.' : e.code === 403 ? 'Le compte n’a pas encore accès à cet espace dans Firebase.' : e.code ? 'Le service ne répond pas (' + e.code + ').' : 'Pas de connexion. Réessaie en ligne.';
