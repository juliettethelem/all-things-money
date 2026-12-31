import * as C from './calculs.js';
import * as T from './taux.js';
import * as N from './donnees.js';
import * as Y from './synchro.js';
import { lireXlsx, analyser, tableau } from './importer.js';
import { ic, bocal } from './dessins.js';
const { D } = N, $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const f = (a, c) => { const v = C.arrondi(a, c), k = v % 1 ? 2 : 0; return v.toLocaleString('fr-FR', { minimumFractionDigits: k, maximumFractionDigits: k }) + '\u00a0' + c; };
// un montant saisi s'affiche avec ses centimes, même en roupies
const fx = (a, c) => (+a.toFixed(2)).toLocaleString('fr-FR', { minimumFractionDigits: a % 1 ? 2 : 0, maximumFractionDigits: 2 }) + '\u00a0' + c;
const jourD = s => { const [y, m, d] = s.split('-'); return new Date(y, m - 1, d); };
const jour = s => jourD(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(s.slice(0, 4) !== C.iso().slice(0, 4) && { year: 'numeric' }) });
const moisC = s => jourD(s).toLocaleDateString('fr-FR', { month: 'short' });
const champ = v => v == null || Number.isNaN(v) ? '' : String(C.arrondi(v * 100, 'MUR') / 100).replace('.', ',');

let vue = 'mois', vm = null, sv = null, pDe = '', pA = '', catG = '', toutE = false, par = 'cat', W = null, F = null, filtre = {}, retourDe = 'mois', auClose = null;
const base = () => D.r_0?.base || 'MUR', R = T.actuels;
const M = () => C.mois(D), tousM = () => [...M(), C.moisPrevu(D)].filter(Boolean), moisVu = () => tousM().find(x => x.id === vm) || M().at(-1);
const b = (a, c, r) => f(C.conv(a, c, base(), r || R()), base());
const nomCat = i => D[i]?.n || 'Sans catégorie';
const brut = id => { const { ...o } = D[id]; return o; };

/* petits éléments */
let tm, annuler = null;
const toast = (t, defaire) => { annuler = defaire || null; const e = $('toast'); e.innerHTML = `<span>${esc(t)}</span>${defaire ? '<button data-a="annuler">Annuler</button>' : ''}`; if (e.matches(':popover-open')) e.hidePopover(); ($('dlg').open ? $('dlg') : document.body).append(e); e.showPopover(); clearTimeout(tm); tm = setTimeout(finToast, defaire ? 6000 : 2800); };
const finToast = () => { annuler = null; if ($('toast').matches(':popover-open')) $('toast').hidePopover(); };
const opts = (a, v) => a.map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
const optDev = v => opts(C.DEVISES.map(c => [c, c]), v);
const optCpt = v => opts(C.comptes(D, true).filter(a => !a.off || a.id === v).map(a => [a.id, `${a.n} (${a.cur})`]), v);
const seg = (k, l, v, st = '') => `<div class="seg" style="${st}">${l.map(([i, n]) => `<button type="button" data-${k}="${i}" aria-pressed="${i === String(v)}">${n}</button>`).join('')}</div>`;
const tete = (t, ret) => `<header>${ret ? `<button class="ic" data-go="${ret}" aria-label="Retour">${ic('ret')}</button>` : ''}<h1 class="tt">${t}</h1></header>`;
const logo = n => `<h1 class="logo">ALL THINGS <b>${n}</b></h1>`;
const ligne = e => { const g = D[e.grp]; return `<li class="dl"><button class="l" data-exp="${e.id}"><span><b>${esc(e.shop || e.n || nomCat(e.cat))}</b><small>${jour(e.d)}, ${esc(nomCat(e.cat))}${e.shop && e.n ? ', ' + esc(e.n) : ''}${e.parts && g ? ', ' + esc(g.n) : ''}${e.by !== 'moi' ? ', payé par ' + esc(e.by) : ''}${e.hs ? ', déjà déduit' : ''}</small></span><span class="r"><b>${fx(e.amt, e.cur)}</b>${e.parts ? `<small>Ta part ${b(e.parts.moi || 0, e.cur, e.r)}</small>` : e.cur !== base() ? `<small>${b(e.amt, e.cur, e.r)}</small>` : ''}</span></button><button type="button" class="ic" data-del="${e.id}" aria-label="Supprimer ${esc(e.shop || e.n || nomCat(e.cat))}, ${fx(e.amt, e.cur)}">${ic('x')}</button></li>`; };
const recent = (x, y) => x.d < y.d ? 1 : x.d > y.d ? -1 : (y.t || 0) - (x.t || 0);
const listeE = (l, max) => l.length ? `<ul class="card">${l.sort(recent).slice(0, max).map(ligne).join('')}</ul>` : '<p class="note">Rien pour l’instant.</p>';
const etatSync = () => { const e = Y.etat.err, n = Y.enAttente(); return !Y.S ? 'Tes données sont seulement sur cet appareil.' : e === 'sortie' ? 'La connexion a expiré : reconnecte-toi. Rien ne sera perdu.' : e === 'refus' ? 'Le compte n’a pas encore accès à son espace : il faut ajouter la règle dans Firebase. Tes données restent sur cet appareil.' : e === 'quota' ? 'Limite gratuite du jour atteinte. La synchro reprendra demain.' : e === 'réseau' ? `Hors connexion. ${n ? 'Tes changements partiront dès que possible.' : ''}` : e ? `La synchro ne répond pas (${esc(e)}). Nouvel essai automatique.` : Y.etat.le ? `Synchronisé à ${new Date(Y.etat.le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.` : 'Synchro en cours…'; };

/* écrans */
const V = {
  bienvenue: () => `<div class="acc-h">${bocal()}${logo('MONEY')}</div><p style="text-align:center;margin-bottom:22px">Ton budget du mois, tes comptes et ce qu’on te doit.</p>
    <div class="fin"><button class="solid wide" data-a="inscrire">Créer mon compte</button><button class="wide" data-a="connecter">J’ai déjà un compte</button><button class="lien" data-a="sans">Commencer sans compte</button></div>
    <p class="note" style="text-align:center">Ton compte All Things Food marche aussi ici.</p><p class="note" style="text-align:center" id="syT">${Y.S ? etatSync() : ''}</p>${Y.S ? '<div class="fin"><button class="wide" data-a="reessayer">Réessayer</button></div>' : ''}`,
  installer: () => tete('Pour commencer') + `<label class="c"><span>Ta devise principale</span><select id="base">${optDev(base())}</select></label>
    <div class="h"><h2>Tes comptes</h2><button data-a="cpt">Ajouter</button></div>${C.comptes(D).length ? listeC() : '<p class="note">Ajoute au moins un compte : banque, M-Pesa, espèces…</p>'}
    <label class="c"><span>Date de ta dernière paie</span><input id="paie1" type="date" max="${C.iso()}" value="${C.iso()}"></label><p class="note">Ton mois va d’une paie à la suivante.</p>
    <div class="fin"><button class="solid wide" data-a="premier" ${C.comptes(D).length ? '' : 'disabled'}>Préparer mon premier mois</button></div>
    <h2>Ou démarrer avec Excel</h2><p class="note">Remplis un tableau avec tes comptes, tes dépenses de l’année, tes paies et ton budget. L’app démarre sur cette base.</p><div class="fin"><button class="wide" data-a="tableau">Télécharger le tableau à remplir</button><button class="wide" data-a="importer">Importer mon tableau Excel</button>${XLSX}</div>`,
  mois() {
    const L = M(), m = moisVu(), i = L.findIndex(x => x.id === m.id), prev = !!m.prevu, dernier = i === L.length - 1, a = C.bilan(D, m, base(), L), w = a.reste < -.5 ? 100 : a.prevu ? Math.max(0, Math.min(100, a.reste / a.prevu * 100)) : 0, B = v => f(v, base()), E = C.depensesDe(D, m, L);
    const rang = c => rangCat(c, a), fini = !dernier && !prev, du = dernier ? C.somme(onMeDoit().map(x => x.v)) : 0, rb = dernier ? rembourse(m, L) : 0, enc = a.encaisse + rb, tot = a.revenus + rb + du, but = fini ? a.encaisse - a.depense : tot - (dernier ? travail(m, L) : 0) - a.prevu, rest = but - a.mis; // mois fini : seul l'argent vraiment reçu compte
    const cats = C.categories(D, true).filter(c => (!c.off || a.cats[c.id]) && !C.familleDe(D, c.id)), fam = C.familles(D).filter(c => enfants(c.id, a).length), q = cats.filter(c => !c.fix && !c.pro).sort((x, y) => (a.cats[y.id] || 0) - (a.cats[x.id] || 0) || x.o - y.o), fix = cats.filter(c => c.fix && !c.pro), pro = cats.filter(c => c.pro);
    return `<header>${bocal('m')}${logo('MONEY')}<button class="ic" data-go="reglages" aria-label="Réglages">${ic('reg')}</button></header>
    ${navMois()}${prev ? '<p class="note" style="text-align:center">Préparé à l’avance. Il commencera quand tu toucheras « J’ai reçu ma paie ».</p>' : ''}
    ${Y.S && ['sortie', 'refus'].includes(Y.etat.err) ? `<p class="note">${etatSync()}</p>` : ''}${N.erreurStockage ? '<p class="err">Le stockage de l’appareil est plein : fais une sauvegarde dans les réglages.</p>' : ''}
    ${dernier ? rondCompte(m, a) : `<div class="rond" style="--w:${w}%${a.reste < -.5 && a.prevu ? ';--c:var(--haut)' : ''}"><div><small>${!a.prevu && !prev ? 'Dépensé' : a.reste < -.5 ? 'Budget dépassé de' : prev ? 'Budget prévu' : 'Budget non dépensé'}</small><b>${sansDev(B(Math.abs(a.reste)))}</b><small>${base()}${a.prevu ? ` sur ${sansDev(B(a.prevu))}<br>de budget` : ''}</small></div></div>${prev || !a.prevu ? '' : `<p class="dep">${B(a.depense)} dépensés</p>`}`}
    <div class="two resume"><button data-a="revs"><b>Revenus</b><span><small>Encaissés</small>${B(enc)}</span>${fini ? '' : `<span><small>À venir</small>${B(a.avenir + du)}</span>`}<span class="bar"><i style="width:${tot > 0 ? Math.max(0, Math.min(100, enc / tot * 100)) : 0}%"></i></span><small>${!fini ? B(tot) + ' en tout' : a.avenir > .5 ? B(a.avenir) + ' non reçus' : 'Tout est reçu'}</small></button>
    <button data-a="epargner" ${prev ? 'disabled' : ''}><b>Épargne</b><span><small>${fini ? 'Épargné' : 'Déjà épargné'}</small>${B(a.mis)}</span><span class="${(fini ? rest : but) < -.5 ? 'non' : ''}"><small>${fini ? 'Restant' : 'Prévu'}</small>${B(fini ? rest : but)}</span><span class="bar"><i style="width:${but > 0 ? Math.max(0, Math.min(100, a.mis / but * 100)) : a.mis > 0 ? 100 : 0}%"></i></span><small>${fini ? B(but) + ' en tout' : rest > .5 ? `Encore ${B(rest)} à épargner` : rest < -.5 ? `${B(-rest)} de trop` : 'Objectif atteint'}</small></button></div>
    <div class="two" style="margin-top:18px;${dernier ? '' : 'grid-template-columns:1fr'}"><button data-go="preparer">Modifier le budget</button>${dernier ? '<button class="solid" data-a="paie">J’ai reçu ma paie</button>' : ''}</div>
    ${fam.map(c => `<h2>${esc(c.n)}</h2><ul class="card">${enfants(c.id, a).map(rang).join('')}</ul>`).join('')}${q.length ? `<h2>Au quotidien</h2><ul class="card">${q.map(rang).join('')}</ul>` : ''}${fix.length ? `<h2>Charges fixes</h2><ul class="card">${fix.map(rang).join('')}</ul>` : ''}
    ${pro.length ? `<h2>Avancé pour le travail</h2><ul class="card">${pro.map(c => `<li><button class="l" data-cat="${c.id}"><span><b>${esc(c.n)}</b><small>Sorti de ton compte, à te faire rembourser</small></span><span class="r">${B(C.somme(E.filter(e => e.cat === c.id).map(e => C.conv(e.amt, e.cur, base(), e.r))))}</span></button></li>`).join('')}</ul>` : ''}
    ${prev ? '' : `<div class="h"><h2><button class="pli" data-a="plier" aria-expanded="${!plie}">Dernières dépenses${ic(plie ? 'bas' : 'haut')}</button></h2><button data-tout>Tout voir</button></div>${plie ? '' : listeE(E, 8)}`}`;
  },
  preparer() {
    const m = moisVu(), moy = C.moyennes(D, m), aMoy = Object.keys(moy).length, L = M(), der = m.prevu || L.length > 1 && [L[0].id, L.at(-1).id].includes(m.id);
    const li = c => `<li class="pl"><label for="p-${c.id}"><b>${esc(c.n)}</b>${aMoy ? `<small>Moyenne ${f(moy[c.id] || 0, m.cur)}</small>` : ''}</label><input id="p-${c.id}" data-plan="${c.id}" inputmode="decimal" autocomplete="off" placeholder="0" value="${champ(m.plan[c.id] || null)}"></li>`, cs = C.categories(D).filter(c => !c.pro);
    return tete('Préparer mon mois', 'mois') + `<div class="dispo"><small>Disponible en économie</small><div class="big" id="dp"></div><small id="dq"></small></div>
    ${navMois()}<div class="h" style="margin-top:14px"><h2>Mes revenus</h2><button data-a="rev">Ajouter</button></div>${C.revenusDe(D, m).length ? `<ul class="card">${C.revenusDe(D, m).map(i => `<li><button class="l" data-rev="${i.id}"><span><b>${esc(i.n)}</b><small>${esc(etatRev(i, m))}</small></span><span class="r"><b>${fx(i.amt, i.cur)}</b>${i.cur !== m.cur ? `<small>${f(C.conv(i.amt, i.cur, m.cur, i.r), m.cur)}</small>` : ''}</span></button></li>`).join('')}</ul>` : '<p class="note">Ajoute ton salaire et tes autres rentrées d’argent.</p>'}
    <div class="h"><h2>Mes estimations, en ${m.cur}</h2>${aMoy ? '<button data-a="moy">Utiliser mes moyennes</button>' : ''}</div>
    ${C.familles(D).map(g => { const l = cs.filter(c => C.familleDe(D, c.id) === g.id); return l.length ? `<div class="h" style="margin-top:16px"><b>${esc(g.n)}</b><b data-tot="${g.id}"></b></div><ul class="card">${l.map(li).join('')}</ul>` : ''; }).join('')}
    <ul class="card" style="margin-top:16px">${(l => l.filter(c => c.fix).concat(l.filter(c => !c.fix)))(cs.filter(c => !C.familleDe(D, c.id))).map(li).join('')}</ul>
    <div class="fin"><button class="solid wide" data-go="mois">C’est prêt</button><button class="wide" data-go="categories">Gérer mes catégories</button>${der ? '<button class="lien" data-a="annulerMois">Supprimer ce mois</button>' : ''}</div>`;
  },
  partage() {
    const d = C.dettes(D), r = R(), t = x => C.totalDette(x, base(), r), on = C.somme(d.map(x => Math.max(0, t(x)))), je = C.somme(d.map(x => Math.max(0, -t(x))));
    const rang = x => { const v = t(x), z = !Object.keys(x.c).length, det = Object.entries(x.c); return `<li><button class="l" ${z ? 'disabled' : ''} data-dette="${esc(x.g + '|' + x.p)}"><span><b>${esc(x.p)}</b><small>${z ? 'Vous êtes à jour' : v >= 0 ? 'Te doit' : 'Tu dois'}</small></span><span class="r ${v < 0 ? 'non' : ''}"><b>${f(Math.abs(v), base())}</b>${det.some(([c]) => c !== base()) ? `<small>${det.map(([c, q]) => (det.length > 1 && q < 0 ? '−' : '') + fx(Math.abs(q), c)).join(' ')}</small>` : ''}</span></button></li>`; };
    const G = C.groupes(D, true).filter(g => !g.off || d.some(x => x.g === g.id && Object.keys(x.c).length)), S = C.liste(D, 's').sort(recent);
    return tete('Partagé') + `<div class="tri" style="grid-template-columns:1fr 1fr"><div><small>On me doit</small><div class="big">${f(on, base())}</div></div><div><small>Je dois</small><div class="big">${f(je, base())}</div></div></div>
    ${G.map(g => `<div class="h"><h2>${esc(g.n)}</h2><span style="display:flex;gap:8px"><button data-grp="${g.id}">Modifier</button><button data-recap="${g.id}">Récap</button></span></div><ul class="card">${[...new Set([...g.qui, ...d.filter(x => x.g === g.id).map(x => x.p)])].map(p => rang(d.find(x => x.g === g.id && x.p === p) || { g: g.id, p, c: {} })).join('')}</ul>`).join('')}
    ${d.some(x => x.g === 'pro') ? `<h2>Travail</h2><ul class="card">${d.filter(x => x.g === 'pro').map(rang).join('')}</ul>` : ''}
    ${G.length ? '<p class="note">Touche une personne pour noter un remboursement.</p>' : '<p class="note">Crée un groupe pour noter les dépenses que tu fais pour plusieurs personnes. Un groupe peut n’avoir qu’une seule autre personne.</p>'}<div class="fin"><button class="wide ${G.length ? '' : 'solid'}" data-a="grp">Créer un groupe</button></div>
    <h2>Dépenses partagées</h2>${listeE(C.liste(D, 'e').filter(e => e.parts), 20)}
    ${S.length ? `<h2>Remboursements</h2><ul class="card">${S.map(s => `<li><button class="l" data-rem="${s.id}"><span><b>${s.dir === 'in' ? esc(s.p) + ' m’a remboursé' : 'J’ai remboursé ' + esc(s.p)}</b><small>${jour(s.d)}${D[s.g] ? ', ' + esc(D[s.g].n) : ''}</small></span><span class="r">${fx(s.amt, s.cur)}</span></button></li>`).join('')}</ul>` : ''}`;
  },
  comptes() {
    const r = R(), dv = devC(), A = C.comptes(D), mv = C.liste(D, 'v').sort(recent);
    return tete('Mes comptes') + `<small>Total de mes comptes</small><div class="big">${f(C.somme(A.map(a => C.conv(C.solde(D, a.id), a.cur, dv, r))), dv)}</div>${seg('dvc', C.DEVISES.map(x => [x, x]), dv)}<div style="margin-top:14px">${listeC(dv)}</div>
    <div class="two" style="margin-top:14px"><button data-a="vir" ${A.length > 1 ? '' : 'disabled'}>Virement ou retrait</button><button data-a="cpt">Ajouter un compte</button></div>
    ${A.length > 1 ? '<p class="note">Un virement entre tes comptes ne compte pas comme une dépense.</p>' : ''}
    ${mv.length ? `<h2>Virements</h2><ul class="card">${mv.slice(0, 20).map(v => `<li><button class="l" data-virt="${v.id}"><span><b>${esc(D[v.de]?.n)} vers ${esc(D[v.vers]?.n)}</b><small>${jour(v.d)}</small></span><span class="r">${fx(v.out, D[v.de]?.cur || dv)}</span></button></li>`).join('')}</ul>` : ''}
    <h2>Taux du ${jour(r.d)}</h2><ul class="card">${C.DEVISES.filter(c => c !== dv).map(c => `<li class="l"><span>1 ${c}</span><span class="r"><b>${C.conv(1, c, dv, r).toLocaleString('fr-FR', { maximumSignificantDigits: 4 })} ${dv}</b></span></li>`).join('')}</ul>`;
  },
  stats() {
    const L = M(), n = L.length - 1, B = v => f(v, base()), [i0, i] = periode(L), P = L.slice(i0, i + 1).map(m => C.bilan(D, m, base(), L)), seul = i0 === i;
    const plus = k => { const o = {}; for (const a of P) for (const c in a[k]) o[c] = (o[c] || 0) + a[k][c]; return o; }, tot = k => C.somme(P.map(a => a[k])), dep = tot('depense'), rev = tot('revenus') - C.somme(P.slice(1).map(a => a.report)), sauve = rev - dep;
    // un seul mois choisi : les graphiques montrent les douze derniers, pour voir l'évolution
    const g0 = seul ? Math.max(0, i - 11) : i0, G = L.slice(g0, i + 1), A = seul ? G.map(m => C.bilan(D, m, base(), L)) : P, vu = Math.max(0, G.findIndex(m => m.id === sv)), k = G.some(m => m.id === sv) ? vu : G.length - 1;
    const tri = o => Object.entries(o).filter(e => Math.abs(e[1]) > .005).sort((x, y) => y[1] - x[1]), cats = plus('cats'), parF = {}; for (const c in cats) { const k = C.familleDe(D, c) || c; parF[k] = (parF[k] || 0) + cats[c]; }
    const top = tri(par === 'cat' ? parF : plus('shops')), large = v => Math.max(0, v / Math.max(top[0]?.[1] || 1, .01) * 100), dv = Object.entries(plus('devs')).sort((x, y) => y[1] - x[1]), sm = tot('sansMagasin'), pc = v => Math.round(v / (dep || 1) * 100);
    const rang = (n, v, w, at) => `<${at ? 'button' : 'div'} class="cat" ${at || ''}><span><span>${esc(n)}</span><span class="v">${B(v)} <small>${pc(v)} %</small></span></span><span class="bar"><i style="width:${Math.max(0, w)}%"></i></span></${at ? 'button' : 'div'}>`;
    const C1 = C.categories(D, true).filter(c => !c.pro && (!c.off || cats[c.id])), cg = C1.some(c => c.id === catG) ? catG : tri(cats)[0]?.[0] || C1[0]?.id, vc = A.map(a => a.cats[cg] || 0);
    return tete('Mes stats') + `<div class="two">${ch('Du mois', `<select id="pDe">${opts(L.map((m, j) => [m.id, jourA(m.de)]), L[i0].id)}</select>`)}${ch('Au mois', `<select id="pA">${opts(L.map((m, j) => [m.id, j === n ? 'aujourd’hui' : jourA(C.veille(L[j + 1].de))]), L[i].id)}</select>`)}</div>
    <h2>${seul ? 'Paie du ' + jour(L[i].de) : `${P.length} mois, du ${jour(L[i0].de)}`}${i === n ? ' à aujourd’hui' : ` au ${jour(C.veille(L[i + 1].de))}`}</h2>
    <div class="tri" style="grid-template-columns:1fr 1fr;gap:16px 8px"><div><small>Revenus</small><b>${B(rev)}</b></div><div><small>Dépensé</small><b>${B(dep)}</b></div><div><small>Épargné</small><b>${B(tot('mis'))}</b></div><div><small>Pas dépensé</small><b>${B(sauve)}${rev ? ` (${Math.round(sauve / rev * 100)} %)` : ''}</b></div></div>
    <h2>Qu’est-ce qui a changé ?</h2>${ecarts(L, i0, i, cats)}
    <h2>Où va mon revenu ?</h2>${revenu(L, G, k, A)}
    ${courbe(L, G, sv)}
    ${cg ? `<h2>Évolution d’une catégorie</h2><select id="catG" aria-label="Catégorie à suivre">${optCat(C1, cg)}</select><div style="margin-top:10px">${barres(L, G, k, nomCat(cg), vc, `En moyenne ${B(C.somme(vc) / vc.length)} par mois`)}</div>` : ''}
    <h2>Où part mon argent</h2>${seg('par', [['cat', 'Catégories'], ['shop', 'Magasins']], par, 'margin:0 0 10px')}
    <div class="card" style="padding:6px 16px 14px">${top.map(([k, v]) => par === 'cat' && D[k]?.f ? rang(nomCat(k), v, large(v), `data-fam="${k}" aria-expanded="${ouvertes.has(k)}"`) + (ouvertes.has(k) ? `<div class="sous">${tri(Object.fromEntries(Object.entries(cats).filter(([c]) => C.familleDe(D, c) === k))).map(([c, w]) => rang(nomCat(c), w, large(w), `data-fcat="${c}"`)).join('')}</div>` : '') : rang(par === 'cat' ? nomCat(k) : k, v, large(v), `data-f${par}="${esc(k)}"`)).join('') || `<p class="note">${par === 'cat' ? 'Aucune dépense.' : 'Aucun magasin noté.'}</p>`}${par === 'shop' && sm > .5 ? `<p class="note">Sans magasin : ${B(sm)}</p>` : ''}</div>
    ${dv.length ? `<h2>Devises utilisées</h2><div class="card" style="padding:6px 16px 14px">${dv.map(([c, v]) => rang(c, v, pc(v))).join('')}</div>` : ''}`;
  },
  depenses: () => tete('Dépenses', retourDe) + `<input id="cherche" type="search" placeholder="Magasin, note, catégorie" aria-label="Chercher une dépense" value="${esc(filtre.q || '')}">
    <div class="two" style="margin-top:10px"><select id="fCat" aria-label="Catégorie"><option value="">Toutes catégories</option>${C.familles(D).map(c => `<option value="${c.id}"${c.id === filtre.cat ? ' selected' : ''}>${esc(c.n)} (tout)</option>`).join('')}${optCat(C.categories(D, true), filtre.cat)}</select><select id="fMois" aria-label="Mois"><option value="">Tous les mois</option>${filtre.ids ? opts([['per', 'Période des stats']], filtre.m) : ''}${opts(M().reverse().map(m => [m.id, 'Paie du ' + jour(m.de)]), filtre.m)}</select></div><div id="res" style="margin-top:14px">${resultats()}</div>`,
  categories() {
    const fl = (id, j, l, nom) => l.length > 1 ? `<span class="fl"><button class="ic" data-haut="${id}" aria-label="Monter ${esc(nom)}" ${j ? '' : 'disabled'}>${ic('haut')}</button><button class="ic" data-bas="${id}" aria-label="Descendre ${esc(nom)}" ${j < l.length - 1 ? '' : 'disabled'}>${ic('bas')}</button></span>` : '';
    const L = C.categories(D), G = C.familles(D), sug = N.SUGGESTIONS.filter(n => !L.some(c => C.cle(c.n) === C.cle(n)));
    const li = (c, j, l) => `<li class="ce"><input id="n-${c.id}" data-cn="${c.id}" maxlength="40" aria-label="Nom de la catégorie" value="${esc(c.n)}">${c.pro ? '<small>Travail</small>' : `<label><input id="f-${c.id}" type="checkbox" data-cf="${c.id}"${c.fix ? ' checked' : ''}>Fixe</label>`}<button class="ic" data-cx="${c.id}" aria-label="Supprimer ${esc(c.n)}">${ic('x')}</button>${`<select id="r-${c.id}" data-cp="${c.id}" class="ds" aria-label="Regroupement de ${esc(c.n)}">${opts([['', 'Sans regroupement'], ...G.map(g => [g.id, 'Dans ' + g.n]), ['pro', 'Remboursé par mon travail']], c.pro ? 'pro' : C.familleDe(D, c.id))}</select>`}${C.familleDe(D, c.id) ? fl(c.id, j, l, c.n) : ''}</li>`;
    const form = (id, t) => `<form id="${id}Add" class="amt" style="grid-template-columns:minmax(0,1fr) auto"><input id="${id}New" maxlength="40" style="font-size:16px;min-height:46px;font-weight:400" placeholder="${t}" aria-label="${t}"><button class="solid">Ajouter</button></form>`;
    return tete('Mes catégories', 'reglages') + `<p class="note" style="margin:0 0 12px">Touche un nom pour le changer. « Fixe » : à payer chaque mois. Les flèches changent l’ordre.</p>
    ${G.map((g, j) => { const l = L.filter(c => C.familleDe(D, c.id) === g.id); return `<div class="famT"><input id="n-${g.id}" data-cn="${g.id}" maxlength="40" aria-label="Nom du regroupement" value="${esc(g.n)}"><button class="ic" data-fx="${g.id}" aria-label="Supprimer le regroupement ${esc(g.n)}">${ic('x')}</button>${fl(g.id, j, G, g.n)}</div>${l.length ? `<ul class="card">${l.map(li).join('')}</ul>` : '<p class="note">Vide. Choisis ce regroupement sous une catégorie pour l’y ranger.</p>'}`; }).join('')}
    ${G.length ? '<h2>Autres catégories</h2>' : ''}<ul class="card">${L.filter(c => !C.familleDe(D, c.id)).map(li).join('')}</ul>
    <h2>Ajouter une catégorie</h2>${form('c', 'Nouvelle catégorie')}${sug.length ? `<div class="chips" style="margin-top:12px">${sug.map(n => `<button data-sug="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}
    <h2>Ajouter un regroupement</h2>${form('f', 'Appart, voiture…')}`;
  },
  magasins: () => tete('Mes magasins', 'reglages') + `<p class="note" style="margin:0 0 12px">Change un nom pour corriger toutes ses dépenses. Donne le même nom à deux magasins pour les réunir.</p>${C.magasins(D).length ? `<ul class="card">${C.magasins(D).map((n, i) => `<li class="ce" style="grid-template-columns:1fr"><input id="mg-${i}" data-mg="${esc(n)}" maxlength="60" aria-label="Nom du magasin" value="${esc(n)}"></li>`).join('')}</ul>` : '<p>Tes magasins apparaîtront ici dès ta première dépense.</p>'}`,
  reglages: () => { let th = ''; try { th = localStorage.getItem('atm-theme') || ''; } catch {} return tete('Réglages', 'mois') + `<label class="c"><span>Devise principale</span><select id="base">${optDev(base())}</select></label><p class="note">Tous les totaux passent dans cette devise. Le budget en cours garde la sienne, le prochain mois prendra la nouvelle.</p>
    <div class="fin"><button class="wide" data-go="categories">Mes catégories</button><button class="wide" data-go="magasins">Mes magasins</button></div>
    <h2>Compte et synchro</h2><p id="syT">${etatSync()}</p>${Y.S ? `<p class="note">${esc(Y.S.e)}</p>` : ''}<div class="fin" style="margin-top:12px">${Y.S ? `${Y.etat.err === 'sortie' ? '<button class="solid wide" data-a="connecter">Me reconnecter</button>' : ''}<button class="wide" data-a="sortir">Me déconnecter</button>` : '<button class="solid wide" data-a="inscrire">Créer mon compte</button><button class="wide" data-a="connecter">J’ai déjà un compte</button>'}</div>
    <h2>Apparence</h2>${seg('theme', [['', 'Auto'], ['light', 'Jour'], ['dark', 'Nuit']], th, 'margin:0')}
    <h2>Mes données</h2><div class="fin" style="margin:0"><button class="wide" data-a="tableau">Télécharger le tableau à remplir</button><button class="wide" data-a="importer">Importer mon tableau Excel</button>${XLSX}${C.liste(D, 'e').some(e => e.imp) ? '<button class="wide" data-a="desimporter">Retirer ce que j’ai importé</button>' : ''}<button class="wide" data-a="csv">Exporter pour Excel</button><button class="wide" data-a="copie">Faire une sauvegarde</button><button class="wide" data-a="restaurer">Restaurer une sauvegarde</button><button class="wide non" data-a="raz">Tout effacer et recommencer</button><input id="fichier" type="file" accept="application/json,.json" hidden></div>
    <p class="note" style="margin-top:20px">Taux de change du ${jour(R().d)}, mis à jour chaque jour.</p>`; }
};
const sansDev = t => t.replace(/\u00a0[A-Z]+$/, '');
// Le cercle du mois en cours : l'argent qui reste vraiment sur le compte du quotidien
const rondCompte = (m, a) => {
  const c = C.compteDaily(D); if (!c) return '<p class="note">Ajoute un compte pour voir ce qu’il te reste.</p>';
  const v = C.solde(D, c.id), out = Math.max(0, C.sorties(D, c.id, m)), w = v < 0 ? 100 : v ? v / (v + out) * 100 : 0, B = x => f(x, base());
  return `<button class="rond" data-a="daily" style="--w:${w}%${v < 0 ? ';--c:var(--haut)' : ''}"><span><small>${v < 0 ? 'À découvert de' : 'Il te reste'}</small><b>${sansDev(f(Math.abs(v), c.cur))}</b><small>${c.cur}${c.cur !== base() ? `, soit ${b(Math.abs(v), c.cur)}` : ''}</small><small class="nomC">${esc(c.n)}</small></span></button><p class="dep">Budget : ${B(a.depense)} dépensés sur ${B(a.prevu)}${a.reste < -.5 ? `<br><span class="non">Dépassé de ${B(-a.reste)}</span>` : ''}${a.avance > .5 ? `<br>Plus ${B(a.avance)} avancés pour le travail` : ''}</p>`;
};
// Les flèches mènent aux mois voisins ; aux deux bouts, elles proposent d'en ajouter un
const navMois = () => {
  const L = tousM(), m = moisVu(), i = L.findIndex(x => x.id === m.id), S = L[i + 1], t = m.prevu ? 'Mois prochain' : !S || S.prevu ? 'Depuis ta paie du ' + jour(m.de) : `${jour(m.de)} au ${jour(C.veille(S.de))}`;
  return `<div class="navm"><button class="ic" ${i ? `data-vm="${L[i - 1].id}"` : 'data-a="avant"'} aria-label="${i ? 'Mois précédent' : 'Ajouter le mois d’avant'}">${ic('ret')}</button><b>${t}</b>${m.prevu ? '<span class="ic"></span>' : `<button class="ic" ${S ? `data-vm="${S.id}"` : 'data-a="apres"'} aria-label="${S ? 'Mois suivant' : 'Préparer le mois prochain'}">${ic('suiv')}</button>`}</div>`;
};
const etatRev = (i, m) => (m.prevu || i.att ? 'À venir sur ' : i.hs ? 'Déjà dans le solde de ' : 'Reçu sur ') + (D[i.acc]?.n || '');
// Copie d'un mois : même budget et mêmes revenus, à ajuster
const copier = (m, champs, cur, r, rev) => { const id = N.nouvelId('m'), plan = {}; for (const c of C.categories(D)) if (m.plan[c.id]) plan[c.id] = C.arrondi(C.conv(m.plan[c.id], m.cur, cur, r), cur); return [id, [[id, { ...champs, cur, r, plan }], ...C.revenusDe(D, m).filter(i => !i.rep).map((i, k) => [N.nouvelId('i'), { n: i.n, m: id, amt: i.amt, cur: i.cur, acc: D[i.acc] && !D[i.acc].off ? i.acc : C.comptes(D)[0]?.id, r, o: Date.now() + k, ...(typeof rev === 'function' ? rev(i) : rev) }])]]; };
const enfants = (f, a) => C.categories(D, true).filter(c => C.familleDe(D, c.id) === f && (!c.off || a.cats[c.id])), ouvertes = new Set();
// Monter ou descendre un regroupement, ou une catégorie dans le sien
const deplacer = (id, sens) => {
  const l = (D[id].f ? C.familles(D) : C.categories(D).filter(c => C.familleDe(D, c.id) === C.familleDe(D, id))).map(c => c.id), j = l.indexOf(id), k = j + sens; if (j < 0 || k < 0 || k >= l.length) return;
  let o = l.map(x => D[x].o ?? 0); if (o.some((x, q) => q && x <= o[q - 1])) o = l.map((x, q) => q); [l[j], l[k]] = [l[k], l[j]];
  N.poserTout(l.map((x, q) => [x, o[q]]).filter(([x, v]) => D[x].o !== v).map(([x, v]) => [x, { ...brut(x), o: v }])); dessiner(); (document.querySelector(`[data-${sens < 0 ? 'haut' : 'bas'}="${id}"]:enabled`) || document.querySelector(`[data-${sens < 0 ? 'bas' : 'haut'}="${id}"]`))?.focus({ preventScroll: true });
};
// Période des stats : deux mois de paie, le mois en cours par défaut
const periode = L => { const n = L.length - 1, x = L.findIndex(m => m.id === pDe), y = L.findIndex(m => m.id === pA), z = y < 0 ? n : y; return [Math.min(x < 0 ? z : x, z), z]; };
const jourA = s => jourD(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
// Graphiques mois par mois. Toucher un mois montre ses montants, qui servent aussi de légende.
const finM = (L, m) => { const s = L[L.findIndex(x => x.id === m.id) + 1]; return s ? 'au ' + jour(C.veille(s.de)) : 'à aujourd’hui'; };
const graph = (L, G, k, leg, col, lu, note = '', cl = '', fond = '') => `<div class="card" style="padding:16px"><small>${jour(G[k].de)} ${finM(L, G[k])}</small><div class="leg">${leg.map(([n, v, c]) => `<span><i class="${c}"></i>${esc(n)} <b>${v}</b></span>`).join('')}</div><div class="mois ${cl}" style="grid-template-columns:repeat(${G.length},minmax(42px,1fr))">${fond}${G.map((m, j) => `<button data-sv="${m.id}" style="grid-area:1/${j + 1}" aria-pressed="${j === k}" aria-label="Du ${jour(m.de)} ${finM(L, m)} : ${esc(lu(j))}"><span>${col(j)}</span>${moisC(m.de)}</button>`).join('')}</div>${note ? `<small>${note}</small>` : ''}</div>`;
const barres = (L, G, k, nom, v, note) => { const mx = Math.max(1, ...v), B = x => f(x, base()); return graph(L, G, k, [[nom, B(v[k]), 'g1']], j => `<i class="g1" style="height:${Math.max(0, v[j] / mx * 100)}%"></i>`, j => `${nom} ${B(v[j])}`, note); };
// Une barre par mois = tout le revenu, partagé en épargné, dépensé et restant
const revenu = (L, G, k, A) => {
  const B = x => f(x, base()), P = A.map((a, j) => { const fini = G[j].id !== L.at(-1).id, rev = fini ? a.encaisse : a.revenus, reste = rev - a.depense - a.mis, tout = Math.max(0, a.depense) + Math.max(0, a.mis) + Math.max(0, reste); return { rev, reste, d: a.depense, e: a.mis, p: x => rev > 0 && tout ? Math.max(0, x) / tout * 100 : 0 }; }), x = P[k], pc = v => x.rev > 0 ? ` (${Math.round(v / x.rev * 100)} %)` : '';
  return graph(L, G, k, [['Épargné', B(x.e) + pc(x.e), 'g2'], ['Dépensé', B(x.d) + pc(x.d), 'g1'], [x.reste < -.5 ? 'Dépassé de' : 'Restant', B(Math.abs(x.reste)) + (x.reste < -.5 ? '' : pc(x.reste)), 'p']], j => P[j].rev > 0 ? [['p', P[j].reste], ['g1', P[j].d], ['g2', P[j].e]].filter(y => P[j].p(y[1]) > .4).map(([c, v]) => `<i class="${c}" style="height:${P[j].p(v)}%"></i>`).join('') : '', j => P[j].rev > 0 ? `épargné ${B(P[j].e)}, dépensé ${B(P[j].d)}, ${P[j].reste < 0 ? 'dépassé de' : 'restant'} ${B(Math.abs(P[j].reste))}` : 'revenu non noté', x.rev > 0 ? `Revenu du mois : ${B(x.rev)}` : 'Aucun revenu noté pour ce mois.', 'pile');
};
// Total de tous les comptes à la fin de chaque mois, toujours en euros
const courbe = (L, G, sel) => {
  const T = C.totaux(D, 'EUR', R(), L), g = G.filter(m => T[L.indexOf(m)]), V = g.map(m => T[L.indexOf(m)]), n = g.length, B = x => f(x, 'EUR'); if (!n) return '';
  const q = g.findIndex(m => m.id === sel), k = q < 0 ? n - 1 : q, lo = Math.min(...V.map(x => x.v)), hi = Math.max(...V.map(x => x.v)), y = v => hi - lo > .5 ? 10 + (v - lo) / (hi - lo) * 80 : 50, pt = j => `${(j + .5) / n * 100},${100 - y(V[j].v)}`, e = V.some(x => x.est), dif = V[n - 1].v - V[0].v;
  const fond = n > 1 ? `<svg class="tr" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${V.slice(1).map((x, j) => `<polyline points="${pt(j)} ${pt(j + 1)}"${V[j].est ? ' stroke-dasharray="4 4"' : ''}/>`).join('')}</svg>` : '';
  return `<h2>Total de mes comptes</h2>` + graph(L, g, k, [[V[k].est ? 'Total estimé' : 'Total', B(V[k].v), 'g1']], j => `<i class="pt" style="bottom:${y(V[j].v)}%"></i>`, j => `${V[j].est ? 'environ ' : ''}${B(V[j].v)}`, `${n > 1 ? `${dif < 0 ? '−' : '+'}${B(Math.abs(dif))} depuis le mois du ${jour(g[0].de).replace(/\.$/, "")}.` : ''}${e ? ' En pointillé : estimé d’après tes revenus et tes dépenses.' : ''}${n < G.length ? ' Pour remonter plus loin, il manque des revenus.' : ''}`, 'lig', fond);
};
// Ce qui a changé : chaque catégorie, par mois, face à la moyenne des mois d'avant
const ecarts = (L, i0, i, cats) => {
  const B = v => f(v, base()), nb = i - i0 + 1, av = L.slice(Math.max(0, i0 - 12), i0).map(m => C.bilan(D, m, base(), L)).filter(a => Object.keys(a.cats).length), moy = {};
  if (!av.length) return '<p class="note">Il faut au moins un mois d’avant avec des dépenses pour comparer.</p>';
  for (const a of av) for (const c in a.cats) moy[c] = (moy[c] || 0) + a.cats[c] / av.length;
  const T = [...new Set([...Object.keys(cats), ...Object.keys(moy)])].map(c => ({ c, v: (cats[c] || 0) / nb, m: moy[c] || 0 })).map(x => ({ ...x, d: x.v - x.m })).filter(x => Math.abs(x.d) >= .5), tot = C.somme(T.map(x => x.d)), sg = d => `${d < 0 ? '−' : '+'}${B(Math.abs(d))}`;
  const l = (toutE ? T : [...T].sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 6)).sort((x, y) => y.d - x.d);
  return `<p class="note" style="margin:0 0 10px">${nb > 1 ? 'Par mois, comparé' : 'Comparé'} à ta moyenne ${av.length > 1 ? `des ${av.length} mois d’avant` : 'du mois d’avant'}.${i === L.length - 1 ? ' Ton mois en cours n’est pas fini : les baisses peuvent encore bouger.' : ''}</p>${T.length ? `<ul class="card">${l.map(x => `<li><button class="l" data-fcat="${x.c}"><span><b>${esc(nomCat(x.c))}</b><small>${B(x.v)}, moyenne ${B(x.m)}</small></span><span class="r ${x.d > 0 ? 'non' : 'bien'}"><b>${sg(x.d)}</b></span></button></li>`).join('')}<li class="l"><span><b>En tout</b></span><span class="r"><b>${sg(tot)}</b></span></li></ul>${T.length > 6 ? `<div class="fin" style="margin-top:10px"><button class="wide" data-a="toutE">${toutE ? 'Voir moins' : 'Voir toutes les catégories'}</button></div>` : ''}` : '<p>Rien n’a changé.</p>'}`;
};
// Ce qu'on me doit maintenant, repris dans les revenus à venir du mois en cours
const onMeDoit = () => C.dettes(D).map(x => ({ ...x, v: C.totalDette(x, base(), R()) })).filter(x => x.v > .5).sort((x, y) => y.v - x.v);
// Ce qu'on m'a déjà remboursé dans le mois : passe de « À venir » à « Encaissés », pour que le total ne bouge pas
const recusDe = (m, L = M()) => C.liste(D, 's').filter(x => x.dir === 'in' && C.moisDe(L, x.d)?.id === m.id);
const rembourse = (m, L) => C.somme(recusDe(m, L).map(x => C.conv(x.amt, x.cur, base(), x.r)));
// Travail : ce qu'il me doit et ce qu'il m'a remboursé ce mois. Ce n'est pas un gain, l'argent est d'abord sorti de mon compte.
const travail = (m, L) => C.somme(onMeDoit().filter(x => x.g === 'pro').map(x => x.v)) + C.somme(recusDe(m, L).filter(x => x.g === 'pro').map(x => C.conv(x.amt, x.cur, base(), x.r)));
// Une ligne de budget
const rangCat = (c, a) => {
  const B = v => f(v, base()), s = a.cats[c.id] || 0, p = a.plan[c.id] || 0, o = a.prevu > 0 && s > p + .5;
  return `<li><button class="cat" data-cat="${c.id}"><span><b>${esc(c.n)}</b><span class="v">${B(s)}${a.prevu ? ` <small>/ ${B(p)}</small>` : ''}</span></span><span class="bar"><i class="${o ? 'o' : ''}" style="width:${!a.prevu ? Math.max(0, Math.min(100, s / (a.depense || 1) * 100)) : p > 0 ? Math.max(0, Math.min(100, s / p * 100)) : s > 0 ? 100 : 0}%"></i></span>${o ? `<small class="non">${p ? 'Dépassé de ' + B(s - p) : 'Pas prévu au budget'}</small>` : c.fix && p && !a.cats[c.id] ? '<small>À payer</small>' : ''}</button></li>`;
};
const optCat = (l, v) => { const G = C.familles(D), o = x => opts(x.map(c => [c.id, c.n]), v); return G.map(g => { const e = l.filter(c => C.familleDe(D, c.id) === g.id); return e.length ? `<optgroup label="${esc(g.n)}">${o(e)}</optgroup>` : ''; }).join('') + (r => G.length ? `<optgroup label="Autres">${o(r)}</optgroup>` : o(r))(l.filter(c => !C.familleDe(D, c.id))); };
// Devise d'affichage de l'écran Comptes : choisie sur place, sans changer la devise principale
let dvc = ''; try { dvc = localStorage.getItem('atm-dev-comptes') || ''; } catch {}
const devC = () => C.DEVISES.includes(dvc) ? dvc : base();
const listeC = (dv = base()) => `<ul class="card">${C.comptes(D).map(a => { const v = C.solde(D, a.id); return `<li><button class="l" data-cpt="${a.id}"><span><b>${esc(a.n)}</b><small>${a.ep ? 'Épargne, ' : ''}${a.cur}</small></span><span class="r ${v < -.005 ? 'non' : ''}"><b>${fx(C.arrondi(v * 100, 'MUR') / 100, a.cur)}</b>${a.cur !== dv ? `<small>${f(C.conv(v, a.cur, dv, R()), dv)}</small>` : ''}</span></button></li>`; }).join('')}</ul>`;
const resultats = () => {
  const q = C.cle(filtre.q), L = M(), l = C.liste(D, 'e').filter(e => (!filtre.cat || e.cat === filtre.cat || C.familleDe(D, e.cat) === filtre.cat) && (!filtre.shop || e.shop === filtre.shop) && (!filtre.m || (filtre.m === 'per' ? filtre.ids.includes(C.moisDe(L, e.d)?.id) : C.moisDe(L, e.d)?.id === filtre.m)) && (!q || C.cle([e.shop, e.n, nomCat(e.cat), D[C.familleDe(D, e.cat)]?.n, D[e.grp]?.n].join(' ')).includes(q)));
  return `${filtre.shop ? `<div class="chips" style="margin-bottom:12px"><button data-a="sansShop" aria-pressed="true">${esc(filtre.shop)} ×</button></div>` : ''}<p class="note" style="margin:0 0 10px">${l.length} dépense${l.length > 1 ? 's' : ''}, ta part : ${f(C.somme(l.map(e => C.conv(C.maPart(e, D), e.cur, base(), e.r))), base())}</p>${listeE(l, filtre.n || 60)}${l.length > (filtre.n || 60) ? '<div class="fin"><button class="wide" data-a="plus">Voir plus</button></div>' : ''}`;
};
const dispo = () => { if (!$('dp')) return; const m = moisVu(), a = C.bilan(D, m, m.cur), p = C.somme(C.categories(D).filter(c => !c.pro).map(c => m.plan[c.id] || 0)); $('dp').textContent = f(a.revenus - p, m.cur); for (const e of document.querySelectorAll('[data-tot]')) e.textContent = f(C.somme(C.categories(D).filter(c => C.familleDe(D, c.id) === e.dataset.tot).map(c => m.plan[c.id] || 0)), m.cur); $('dq').textContent = `${f(a.revenus, m.cur)} de revenus, ${f(p, m.cur)} de budget`; };
const ecran = () => !D.r_0 ? 'bienvenue' : !M().length ? 'installer' : V[vue] && !['bienvenue', 'installer'].includes(vue) ? vue : 'mois';
function dessiner() {
  const v = ecran(), plein = v === 'bienvenue' || v === 'installer', y = scrollY;
  document.body.classList.toggle('sans-nav', plein); $('app').innerHTML = V[v](); dispo();
  const onglet = { preparer: 'mois', depenses: retourDe }[v] || v;
  $('nav').innerHTML = [['mois', 'Mois'], ['partage', 'Partagé'], 0, ['comptes', 'Comptes'], ['stats', 'Stats']].map(x => x ? `<button data-go="${x[0]}"${onglet === x[0] ? ' aria-current="page"' : ''}>${ic(x[0])}${x[1]}</button>` : `<button class="plus" data-a="dep" aria-label="Ajouter une dépense">${ic('plus')}</button>`).join('');
  for (const e of document.querySelectorAll('.mois')) { const x = e.querySelector('[aria-pressed=true]'); if (x) e.scrollLeft = x.offsetLeft - e.offsetLeft - e.clientWidth / 2 + x.offsetWidth / 2; }
  if (scrollY !== y) scrollTo(0, y);
}
const aller = (v, direct) => { if (v !== vue && !direct) history.pushState(null, '', '#' + v); vue = v; dessiner(); scrollTo(0, 0); };
const occupe = () => $('dlg').open || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'checkbox';

/* fenêtres : F garde ce qui est saisi, fen dessine, OK enregistre */
const haut = t => `<div class="top"><h2 id="dT">${t}</h2><button type="button" class="ic" data-fermer aria-label="Fermer">${ic('x')}</button></div>`;
const ch = (l, h) => `<label class="c"><span>${l}</span>${h}</label>`, inp = (k, x = '') => `<input id="d-${k}" data-k="${k}" value="${esc(F[k] ?? '')}" ${x}>`, sel = (k, o, x = '') => `<select id="d-${k}" data-k="${k}" ${x}>${o}</select>`;
const NB = 'inputmode="decimal" autocomplete="off"', boutons = (t, sup) => `<div class="fin"><button class="solid wide">${t}</button>${sup ? `<button type="button" class="wide" data-sup>${sup}</button>` : ''}</div>`;
const XLSX = '<input id="xlsx" type="file" accept=".xlsx,.xls,.csv,.numbers,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" hidden>';
const DEPOT = 'Touche ± si tu retires de l’argent de ton épargne.', RETRAIT = 'Retrait : l’argent revient sur ton compte courant.';
const signe = '<button type="button" class="pm" data-signe aria-label="Changer le signe : plus ou moins">±</button>';
const montant = pm => `<div class="amt${pm ? ' avec' : ''}">${pm ? signe : ''}${inp('amt', NB + ' placeholder="0" aria-label="Montant"')}${sel('cur', optDev(F.cur), 'aria-label="Devise"')}</div>`;
const bascule = (k, t) => `<label class="sw"><span>${t}</span><input id="d-${k}" type="checkbox" data-k="${k}"${F[k] ? ' checked' : ''}></label>`;
const gens = t => [...new Set(String(t || '').split(',').map(x => x.trim().slice(0, 30)).filter(x => x && C.cle(x) !== 'moi'))];
const quiE = () => ['moi', ...(F.grp ? D[F.grp].qui.concat(Object.keys(F.x0 || {}).filter(p => p !== 'moi' && !D[F.grp].qui.includes(p))) : gens(F.gq))];
const parts = () => { const q = quiE(), t = C.nombre(F.amt) || 0, val = Object.fromEntries(q.map(p => [p, F.mode === 'eq' ? F.off[p] ? 0 : 1 : F.mode === 'pt' ? C.nombre(F.q[p] ?? '1') || 0 : C.nombre(F.x[p]) || 0])); return C.partager(t, F.cur, q, F.mode, val); };
const pro = () => !!D[F.cat]?.pro;
const fen = {
  exp() {
    const a = D[F.acc], sh = F.sh && !pro();
    return haut(F.id ? 'Modifier la dépense' : 'Nouvelle dépense') + montant(true) + `<p class="note" id="eq"></p>
    ${ch('Magasin', inp('shop', 'placeholder="Où as-tu payé ?" autocomplete="off" maxlength="60"'))}<div class="chips" id="sg" style="margin-top:8px"></div>
    ${ch('Catégorie', sel('cat', optCat(C.categories(D, true).filter(c => !c.off || c.id === F.cat), F.cat)))}${pro() ? '<p class="note">Elle sort de ton compte et s’ajoute à ce que ton travail te doit. Une fois remboursée, tu reviens à 0.</p>' : ''}
    <div class="two">${ch('Note', inp('n', 'placeholder="Facultatif" autocomplete="off" maxlength="120"'))}${ch('Date', inp('d', `type="date" max="${C.iso()}"`))}</div>
    ${pro() ? '' : bascule('sh', 'Dépense partagée')}
    ${sh ? `${ch('Groupe', sel('grp', opts([...C.groupes(D, true).filter(g => !g.off || g.id === F.grp).map(g => [g.id, g.n]), ['', 'Nouveau groupe…']], F.grp)))}${F.grp ? '' : ch('Nom du groupe', inp('gn', 'placeholder="Coloc, week-end" maxlength="40"')) + ch('Avec qui, séparé par des virgules', inp('gq', 'placeholder="Léa, Sam" autocomplete="off"'))}
      ${quiE().length > 1 ? `${ch('Payé par', sel('by', opts(quiE().map(p => [p, p === 'moi' ? 'Moi' : p]), F.by)))}${seg('mode', [['eq', 'Égal'], ['pt', 'Parts'], ['ex', 'Montants']], F.mode)}
      <div style="margin-top:8px">${quiE().map((p, i) => { const n = p === 'moi' ? 'Moi' : esc(p); return `<div class="mem">${F.mode === 'eq' ? `<label style="grid-column:1/3"><input id="s-${i}" type="checkbox" data-off="${esc(p)}"${F.off[p] ? '' : ' checked'}>${n}</label>` : `<span>${n}</span><input id="s-${i}" ${NB} aria-label="${n}" data-${F.mode === 'pt' ? 'q' : 'x'}="${esc(p)}" value="${esc(F.mode === 'pt' ? F.q[p] ?? '1' : F.x[p] ?? '')}">`}<span data-part="${esc(p)}"></span></div>`; }).join('')}</div>` : ''}` : ''}
    ${sh && F.by !== 'moi' ? '<p class="note">Tes comptes ne bougent pas : ta part s’ajoute à ce que tu dois.</p>' : ch('Depuis le compte', sel('acc', optCpt(F.acc))) + (a && a.cur !== F.cur ? ch(`Montant réellement débité, en ${a.cur}`, inp('deb', NB)) + '<p class="note">Laisse vide pour utiliser le taux du jour.</p>' : '') + bascule('hs', 'Déjà déduit de mon compte') + '<p class="note">Coche si ton solde tient déjà compte de cette dépense : il ne bougera pas.</p>'}` + boutons('Enregistrer', F.id && 'Supprimer');
  },
  cat() { const m = moisVu(), a = C.bilan(D, m, base()), c = D[F.cat], p = a.plan[F.cat] || 0, s = a.cats[F.cat] || 0; return haut(esc(c.n)) + (c.pro ? '' : `<div class="tri" style="margin-bottom:14px"><div><small>Prévu</small><b>${f(p, base())}</b></div><div><small>Dépensé</small><b>${f(s, base())}</b></div><div><small>${p < s ? 'Dépassé' : 'Reste'}</small><b>${f(Math.abs(p - s), base())}</b></div></div>`) + listeE(C.depensesDe(D, m).filter(e => e.cat === F.cat)) + `<div class="fin"><button type="button" class="solid wide" data-depc="${F.cat}">Ajouter une dépense</button></div>`; },
  rev: () => haut(F.id ? 'Modifier le revenu' : 'Nouveau revenu') + montant(true) + ch('Nom', inp('n', 'placeholder="Salaire" maxlength="40"')) + ch('Reçu sur', sel('acc', optCpt(F.acc))) + (D[D[F.id]?.m || moisVu().id].prevu ? '' : bascule('rc', 'Déjà encaissé') + (F.rc ? bascule('cr', 'Ajouter au solde du compte') + '<p class="note">Laisse décoché si le solde que tu as saisi contient déjà cet argent.</p>' : '<p class="note">À venir : le solde du compte bougera quand tu le marqueras comme reçu.</p>')) + boutons('Enregistrer', F.id && 'Supprimer'),
  revs() {
    const m = moisVu(), l = C.revenusDe(D, m), L = M(), X = m.id === L.at(-1).id ? onMeDoit() : [], S = m.prevu ? [] : recusDe(m, L);
    const doit = X.length ? `<h2>On te doit</h2><ul class="card">${X.map(x => `<li class="revL"><button type="button" class="l" data-dette="${esc(x.g + '|' + x.p)}"><span><b>${esc(x.p)}</b><small>${x.g === 'pro' ? 'Avances pour le travail' : esc(D[x.g]?.n || 'Partagé')}</small></span><span class="r"><b>${f(x.v, base())}</b></span></button><button type="button" data-dette="${esc(x.g + '|' + x.p)}" class="solid" aria-label="${esc(x.p)} : c’est reçu">C’est reçu</button></li>`).join('')}</ul><p class="note">Compté dans « À venir ». Une fois reçu, ça passe dans « Encaissés ».</p>` : '';
    const recus = S.length ? `<h2>Déjà remboursé ce mois</h2><ul class="card">${S.map(x => `<li><button type="button" class="l" data-rem="${x.id}"><span><b>${esc(x.p)}</b><small>${jour(x.d)}${D[x.acc] ? ', reçu sur ' + esc(D[x.acc].n) : ''}</small></span><span class="r"><b>${fx(x.amt, x.cur)}</b></span></button></li>`).join('')}</ul>` : '';
    return haut('Mes revenus') + (l.length ? `<ul class="card">${l.map(i => `<li class="revL"><button type="button" class="l" data-rev="${i.id}"><span><b>${esc(i.n)}</b><small>${esc(etatRev(i, m))}</small></span><span class="r"><b>${fx(i.amt, i.cur)}</b></span></button>${i.att && !m.prevu ? `<button type="button" data-recu="${i.id}">C’est reçu</button>` : ''}</li>`).join('')}</ul>` : '<p class="note">Aucun revenu ce mois.</p>') + doit + recus + '<div class="fin"><button type="button" class="solid wide" data-a="rev">Ajouter un revenu</button></div>'; },
  imp() { const x = F.x, l = x.E.map(e => e.d).sort(), n = (k, t) => `${k} ${t}${k > 1 ? 's' : ''}`; return haut(x.depart ? 'Démarrer avec ce fichier' : 'Importer mon tableau') + `${x.A.length ? `<ul class="card" style="margin-bottom:12px">${x.A.map(a => `<li class="l"><span>${esc(a.n)}${a.ep ? '<small>Épargne</small>' : ''}</span><span class="r"><b>${fx(a.solde, a.cur)}</b></span></li>`).join('')}</ul>` : ''}<ul class="card"><li class="l"><span>Dépenses</span><span class="r"><b>${x.E.length}</b>${l.length ? `<small>${jour(l[0])} au ${jour(l.at(-1))}</small>` : ''}</span></li>${C.DEVISES.map(c => [c, x.E.filter(e => e.cur === c)]).filter(y => y[1].length).map(([c, y]) => `<li class="l"><span>Total en ${c}</span><span class="r"><b>${fx(C.somme(y.map(e => e.amt)), c)}</b></span></li>`).join('')}<li class="l"><span>Mois ajoutés</span><span class="r"><b>${x.M.length}</b></span></li>${x.B.length ? `<li class="l"><span>Budget par mois</span><span class="r"><b>${fx(C.somme(x.B.map(b => b.amt)), 'MUR')}</b></span></li>` : ''}</ul>${x.dejaC.length ? `<p class="note">Déjà dans l’app, solde non changé : ${x.dejaC.map(esc).join(', ')}.</p>` : ''}
    ${x.listeCats.length && (x.depart || x.Q.length) ? `<p class="note"><b>Tes catégories :</b> ${x.listeCats.map(esc).join(', ')}.</p>` : x.neuves.length ? `<p class="note">Catégories ajoutées : ${x.neuves.map(c => esc(c.n)).join(', ')}.</p>` : ''}${x.Q.length ? `<p class="note">Retirées, car absentes de ton fichier ou vides : ${x.Q.map(c => esc(c.n)).join(', ')}.</p>` : ''}${x.deja ? `<p class="note">${n(x.deja, 'dépense')} déjà dans l’app, non reprise${x.deja > 1 ? 's' : ''}.</p>` : ''}
    ${x.err.length ? `<details><summary class="non" style="min-height:44px;padding-top:10px;cursor:pointer">${n(x.err.length, 'ligne')} à corriger dans le fichier</summary><p class="note" id="impE">${x.err.slice(0, 60).map(esc).join('<br>')}${x.err.length > 60 ? '<br>…' : ''}</p></details>` : ''}
    <p class="note">Ces dépenses et ces revenus ne changent pas tes soldes, qui en tiennent déjà compte.</p>${x.E.length || x.M.length || x.A.length || x.B.length ? boutons('Importer') : ''}`; },
  impKo: () => haut('Import impossible') + `<p>${esc(F.t)}</p><p class="note">Fichier choisi : ${esc(F.nom)}${F.d ? `<br>Détail : ${esc(F.d)}` : ''}</p><div class="fin"><button type="button" class="solid wide" data-a="importer">Choisir un autre fichier</button></div>`,
  raz() { const n = k => C.liste(D, k).length, li = [[n('e'), 'dépense'], [n('i'), 'revenu'], [C.comptes(D).length, 'compte'], [M().length, 'mois'], [n('v'), 'virement'], [C.groupes(D).length, 'groupe']].filter(x => x[0]).map(([k, t]) => `${k} ${t}${k > 1 && t !== 'mois' ? 's' : ''}`);
    return haut('Tout effacer ?') + `<p>${li.length ? `L’app va effacer : ${li.join(', ')}. ` : ''}Tu repartiras de zéro${Y.S ? ', sur tous tes appareils' : ''}.</p>${bascule('gc', 'Garder mes catégories')}<p class="note">${F.gc ? 'Tes catégories restent comme tu les as réglées.' : 'Les catégories de départ reviendront.'}</p><div class="fin"><button type="button" class="wide" data-a="copie">Faire une sauvegarde d’abord</button><button class="wide rouge">Tout effacer</button><button type="button" class="wide" data-fermer>Annuler</button></div>`; },
  mvt() {
    const a = D[F.id], l = C.mouvements(D, F.id).sort((x, y) => x.d < y.d ? 1 : x.d > y.d ? -1 : (D[y.id].t || D[y.id].o || 0) - (D[x.id].t || D[x.id].o || 0)), n = F.n || 40;
    const quoi = x => { const o = D[x.id], k = x.id[0]; return k === 'e' ? [o.shop || o.n || nomCat(o.cat), nomCat(o.cat), 'exp'] : k === 'i' ? [o.n, 'Revenu', 'rev'] : k === 'v' ? [x.v < 0 ? 'Vers ' + (D[o.vers]?.n || '') : 'Depuis ' + (D[o.de]?.n || ''), 'Virement', 'virt'] : [o.dir === 'in' ? o.p + ' m’a remboursé' : 'J’ai remboursé ' + o.p, 'Remboursement', 'rem']; };
    return haut(esc(a.n)) + `<div class="big">${fx(C.arrondi(C.solde(D, F.id) * 100, 'MUR') / 100, a.cur)}</div><p class="note">Touche une ligne pour la corriger ou la supprimer.</p><ul class="card" style="margin-top:12px">${l.slice(0, n).map(x => { const [t, s, k] = quoi(x); return `<li><button type="button" class="l" data-${k}="${x.id}"><span><b>${esc(t)}</b><small>${jour(x.d)}, ${esc(s)}</small></span><span class="r"><b>${x.v > 0 ? '+' : '−'}${fx(Math.abs(x.v), a.cur)}</b></span></button></li>`; }).join('')}<li class="l"><span><b>Solde de départ</b><small>Saisi le ${jour(a.d)}, corrections comprises</small></span><span class="r">${fx(C.arrondi(a.start * 100, 'MUR') / 100, a.cur)}</span></li></ul>
    <div class="fin">${l.length > n ? '<button type="button" class="wide" data-a="plusMvt">Voir plus</button>' : ''}<button type="button" class="solid wide" data-edit data-cpt="${F.id}">Modifier le compte ou son solde</button></div>`;
  },
  daily: () => haut('Ton compte du quotidien') + `<p>C’est son solde qui s’affiche en grand sur l’accueil.</p>${ch('Compte', sel('acc', optCpt(F.acc)))}` + boutons('Choisir ce compte'),
  choixEp: () => haut('Ton compte d’épargne') + `<p>Sur quel compte mets-tu ton argent de côté ? L’app comptera comme épargné ce que tu y vires.</p>${ch('Compte', sel('acc', opts([...C.comptes(D).map(a => [a.id, `${a.n} (${a.cur})`]), ['', 'Nouveau compte…']], F.acc)))}` + boutons('Choisir ce compte'),
  avant: () => haut('Ajouter le mois d’avant') + `<p>Pour noter tes dépenses passées. Le budget et les revenus sont repris, tu pourras les corriger. Le solde de tes comptes ne bouge pas.</p>${ch('Date de la paie de ce mois-là', inp('d', `type="date" max="${C.veille(M()[0].de)}"`))}` + boutons('Ajouter ce mois'),
  paie: () => haut('J’ai reçu ma paie') + `<p>${C.moisPrevu(D) ? 'Le mois que tu as préparé commence, avec son budget et ses revenus.' : 'Un nouveau mois commence. Tes revenus et ton budget sont repris, tu n’as plus qu’à les ajuster.'}</p>${ch('Date de la paie', inp('d', `type="date" max="${C.iso()}"`))}${F.l.length ? `<h2>Déjà encaissé</h2><p class="note">Coche ce que tu as reçu. Le reste sera « à venir ».</p>${F.l.map((i, k) => `<label class="sw"><span>${esc(i.n)}<br><small>${fx(i.amt, i.cur)}</small></span><input id="rc-${k}" type="checkbox" data-rc="${i.id}"${F.ok.has(i.id) ? ' checked' : ''}></label>`).join('')}` : ''}${F.rj ? `<h2>Ce qu’il te reste</h2><p class="note">Il reste ${fx(C.arrondi(C.solde(D, F.rj) * 100, 'MUR') / 100, D[F.rj].cur)} sur ${esc(D[F.rj].n)}.</p>${bascule('rep', 'L’ajouter aux revenus du nouveau mois')}${F.rep ? ch(`Montant à ajouter, en ${D[F.rj].cur}`, inp('ra', NB)) + '<p class="note">Si ta paie est déjà dans ce solde, enlève-la du montant. Ton solde ne change pas.</p>' : ''}` : ''}` + boutons('Commencer le nouveau mois'),
  dette: () => haut(F.dir === 'in' ? esc(F.p) + ' me rembourse' : 'Je rembourse ' + esc(F.p)) + montant() + `<p class="note">Change le montant si le remboursement est partiel.</p>${ch(F.dir === 'in' ? 'Reçu sur' : 'Depuis', sel('acc', optCpt(F.acc)))}` + boutons('Noter le remboursement'),
  vir() {
    const a = D[F.de], z = D[F.vers], retrait = F.ep && C.nombre(F.amt) < 0, cs = (e, v) => opts(C.comptes(D, true).filter(x => !!x.ep === e && (!x.off || x.id === v)).map(x => [x.id, `${x.n} (${x.cur})`]), v);
    return haut(F.id ? (F.ep ? 'Modifier mon épargne' : 'Modifier le virement') : F.ep ? 'Mettre de côté' : 'Virement ou retrait') + (F.ep ? `<div class="amt solde">${signe}${inp('amt', NB + ' placeholder="0" aria-label="Montant"')}</div><p class="note">En ${a.cur}. <span id="sens">${retrait ? RETRAIT : DEPOT}</span></p>` : '') + `<div class="two">${ch(F.ep ? 'Compte courant' : 'De', sel('de', F.ep ? cs(false, F.de) : optCpt(F.de)))}${ch(F.ep ? 'Épargne' : 'Vers', sel('vers', F.ep ? cs(true, F.vers) : optCpt(F.vers)))}</div>${F.ep ? '' : ch('Montant, en ' + a.cur, inp('amt', NB))}${a.cur !== z.cur ? ch(`Montant ${F.ep ? 'côté épargne' : 'reçu'}, en ${z.cur}`, inp('recu', NB)) + '<p class="note" id="eq"></p>' : ''}${ch('Date', inp('d', `type="date" max="${C.iso()}"`))}${F.ep ? bascule('hs', 'Déjà fait, ne change pas mes soldes') + '<p class="note">Coche si les soldes que tu as saisis tiennent déjà compte de ce virement.</p>' : ''}` + boutons('Enregistrer', F.id && 'Supprimer');
  },
  eps() { const m = moisVu(), l = C.epargnes(D, m); return haut('Mon épargne') + (l.length ? `<ul class="card">${l.map(x => `<li><button type="button" class="l" data-virt="${x.id}"><span><b>${x.v < 0 ? 'Retiré de' : 'Mis sur'} ${esc(D[x.a]?.n || '')}</b><small>${jour(x.d)}</small></span><span class="r"><b>${x.v < 0 ? '−' : '+'}${fx(Math.abs(x.v), D[x.a]?.cur || base())}</b></span></button></li>`).join('')}</ul><p class="note">Touche une ligne pour la modifier ou la supprimer.</p>` : '<p class="note">Rien mis de côté ce mois.</p>') + '<div class="fin"><button type="button" class="solid wide" data-a="mettre">Mettre de côté ou retirer</button></div>'; },
  cpt: () => haut(F.id ? 'Modifier le compte' : 'Nouveau compte') + ch('Nom', inp('n', 'placeholder="Banque, M-Pesa, espèces" maxlength="40"')) + (F.id ? '' : ch('Devise', sel('cur', optDev(F.cur)))) + `<label class="c" for="d-amt"><span>Solde actuel${F.id ? ', en ' + F.cur : ''}</span></label><div class="amt solde">${signe}${inp('amt', NB + ' placeholder="0"')}</div>` + bascule('ep', 'Compte d’épargne') + (F.id ? '<p class="note">Corrige le solde ici s’il ne correspond pas à la réalité.</p>' : '') + boutons('Enregistrer', F.id && 'Supprimer'),
  grp: () => haut(F.id ? 'Modifier le groupe' : 'Nouveau groupe') + ch('Nom', inp('n', 'placeholder="Coloc, week-end" maxlength="40"')) + (F.id ? `<p class="note">Avec ${esc(D[F.id].qui.join(', '))}</p>` : '') + ch(F.id ? 'Ajouter des personnes' : 'Avec qui, séparé par des virgules', inp('qui', 'placeholder="Léa, Sam" autocomplete="off"')) + boutons('Enregistrer', F.id && 'Supprimer le groupe'),
  connexion: () => haut(F.neuf ? 'Créer mon compte' : 'Me connecter') + ch('E-mail', inp('email', 'type="email" autocomplete="username" autocapitalize="off"')) + ch('Mot de passe', inp('mdp', `type="password" autocomplete="${F.neuf ? 'new' : 'current'}-password"`)) + (F.neuf ? '<p class="note">Au moins 8 caractères. Si tu as déjà All Things Food, connecte-toi plutôt avec ce compte.</p>' : '') + `<div class="fin"><button class="solid wide">${F.neuf ? 'Créer mon compte' : 'Me connecter'}</button><button type="button" class="lien" data-a="${F.neuf ? 'connecter' : 'oubli'}">${F.neuf ? 'J’ai déjà un compte' : 'Mot de passe oublié'}</button></div>`,
  sur: () => haut(F.t) + `<p>${F.p}</p>` + boutons(F.ok) + '<div class="fin" style="margin-top:10px"><button type="button" class="wide" data-fermer>Annuler</button></div>'
};
const montrer = () => { $('df')?.remove(); $('dlg').insertAdjacentHTML('afterbegin', `<form id="df" novalidate>${fen[W]()}<p class="err" id="er" role="alert"></p></form>`); if (!$('dlg').open) $('dlg').showModal(); calculer(); };
// Les fenêtres qui montrent une liste : on y revient, au même endroit, après avoir ajouté, corrigé ou supprimé une ligne
const LISTES = ['cat', 'mvt', 'revs', 'eps']; let retour = null;
const ouvrir = (w, x) => { finToast(); if (!$('dlg').open || LISTES.includes(w)) retour = null; else if (LISTES.includes(W)) retour = { W, F, y: $('dlg').scrollTop }; W = w; F = x; montrer(); $('dlg').scrollTop = 0; };
const fermer = () => $('dlg').close();
const redessiner = () => {
  dessiner(); if (!$('dlg').open || !LISTES.includes(W)) return;
  if (W === 'cat' ? !D[F.cat] : W === 'mvt' && (!D[F.id] || D[F.id].off)) return fermer();
  const y = $('dlg').scrollTop; montrer(); $('dlg').scrollTop = y;
};
const finir = () => {
  if (!$('dlg').open || LISTES.includes(W)) return redessiner();
  if (!retour) { fermer(); return dessiner(); }
  const { y } = retour; ({ W, F } = retour); retour = null; redessiner(); $('dlg').scrollTop = y;
};
const sur = (t, p, ok, fn) => ouvrir('sur', { t, p, ok, fn });
function deviner() { // catégorie habituelle du magasin, sauf si elle a été choisie à la main
  if (F.tc || F.id) return; const n = C.magasinConnu(D, F.shop), e = n && C.derniereDe(D, x => x.shop === n); if (e && !D[e.cat]?.off) F.cat = e.cat;
}
function calculer() {
  if (!F) return; const t = C.nombre(F.amt) || 0;
  if (W === 'exp') {
    $('eq').textContent = [F.cur !== base() && `Environ ${b(t, F.cur, F.d && T.connu(F.d))}.`, t < 0 && 'Argent qui te revient : il réduit ta dépense dans cette catégorie.'].filter(Boolean).join(' ');
    const q = C.cle(F.shop), S = C.magasins(D), L = S.some(x => C.cle(x) === q) ? [] : S.filter(x => C.cle(x).includes(q)).slice(0, 4);
    $('sg').innerHTML = L.map(n => `<button type="button" data-shop="${esc(n)}">${esc(n)}</button>`).join(''); $('sg').hidden = !L.length;
    if (F.sh && !pro()) { const o = parts(); for (const e of document.querySelectorAll('[data-part]')) e.textContent = fx(o[e.dataset.part] || 0, F.cur); }
    const a = D[F.acc]; if ($('d-deb')) $('d-deb').placeholder = fx(C.arrondi(C.conv(t, F.cur, a.cur, R()), a.cur), a.cur);
  }
  if ($('sens')) $('sens').textContent = t < 0 ? RETRAIT : DEPOT;
  if (W === 'vir' && $('eq')) $('eq').textContent = `Laisse vide pour ${f(C.conv(Math.abs(t), D[F.de].cur, D[F.vers].cur, R()), D[F.vers].cur)}, au taux du jour.`;
}
const montantSigne = v => { const t = C.nombre(v); return t && Math.abs(t) < 1e12 ? t : 0; };
const non = t => { $('er').textContent = t; $('er').scrollIntoView({ block: 'nearest' }); return true; };
const montantOk = v => { const t = C.nombre(v); return t > 0 && t < 1e12 ? t : 0; };
// Enregistre tout de suite, puis précise le taux si la dépense date d'un autre jour
const preciser = (id, d) => { if (!T.connu(d)) T.du(d).then(r => { const e = D[id]; if (e && e.d === d && r.d !== e.r.d) { N.poser(id, { ...e, r: T.nets(r) }); if (!occupe()) dessiner(); } }); };
const OK = { // renvoie vrai si la fenêtre doit rester ouverte
  exp() {
    const t = montantSigne(F.amt), sh = F.sh && !pro(); if (!t) return non('Indique un montant.'); if (!/^\d{4}-\d\d-\d\d$/.test(F.d)) return non('Indique une date.'); if (F.d > C.iso()) return non('La date est dans le futur.');
    let p, deb; if (sh) {
      if (quiE().length < 2) return non('Indique avec qui tu partages.'); if (!F.grp && !(F.gn || '').trim()) return non('Donne un nom au groupe.');
      if (F.mode !== 'eq' && quiE().some(x => { const s = F.mode === 'pt' ? F.q[x] ?? '1' : F.x[x] || '0', n = C.nombre(s); return !(n >= 0); })) return non('Vérifie les parts saisies.');
      p = parts(); const s = C.somme(Object.values(p)); if (Math.abs(s - t) > .011) return non(`Les parts font ${fx(s, F.cur)} au lieu de ${fx(t, F.cur)}.`);
    }
    const by = sh ? F.by : 'moi', a = D[F.acc]; if (by === 'moi' && !a) return non('Choisis un compte.');
    if (by === 'moi' && a.cur !== F.cur && String(F.deb ?? '').trim()) { deb = Math.abs(C.nombre(F.deb)) * Math.sign(t); if (!deb) return non('Vérifie le montant débité.'); }
    const l = [], avant = F.id && D[F.id], id = F.id || N.nouvelId('e'); let grp = F.grp;
    if (sh && !grp) { grp = N.nouvelId('g'); l.push([grp, { n: F.gn.trim(), qui: gens(F.gq), o: Date.now() }]); }
    const r = avant && avant.d === F.d ? avant.r : T.nets(T.connu(F.d) || R());
    l.push([id, { d: F.d, amt: t, cur: F.cur, cat: F.cat, shop: C.magasinConnu(D, F.shop) || undefined, n: (F.n || '').trim() || undefined, by, acc: by === 'moi' ? F.acc : undefined, hs: by === 'moi' && F.hs || undefined, deb, r, t: avant?.t || Date.now(), ...(sh && { grp, mode: F.mode, parts: p, ...(F.mode === 'pt' && { q: Object.fromEntries(quiE().map(x => [x, C.nombre(F.q[x] ?? '1')])) }) }) }]);
    N.poserTout(l); preciser(id, F.d); toast('Dépense enregistrée' + (by === 'moi' && F.hs ? ', solde inchangé' : by === 'moi' && F.d < a.d ? '. Elle date d’avant le solde de départ : le compte ne bouge pas.' : ''));
  },
  rev() { const t = montantSigne(F.amt); if (!t) return non('Indique un montant.'); if (!D[F.acc]) return non('Choisis un compte.'); const o = F.id && D[F.id], prev = D[o?.m || moisVu().id].prevu; N.poser(F.id || N.nouvelId('i'), { n: F.n.trim() || 'Revenu', m: o?.m || moisVu().id, amt: t, cur: F.cur, acc: F.acc, att: prev || F.rc ? undefined : true, hs: prev || !F.rc || F.cr ? undefined : true, rep: o?.rep, r: o && !o.att ? o.r : T.nets(R()), o: o?.o ?? Date.now() }); },
  paie() {
    const m = M().at(-1); if (!/^\d{4}-\d\d-\d\d$/.test(F.d) || F.d > C.iso()) return non('Indique une date passée ou aujourd’hui.'); if (F.d <= m.de) return non(`Choisis une date après ta dernière paie, le ${jour(m.de)}.`);
    const r = T.nets(R()), p = C.moisPrevu(D), ra = F.rep ? montantOk(F.ra) : 0; if (F.rep && !ra) return non('Indique le montant à ajouter.');
    if (p) N.poserTout([[p.id, { ...brut(p.id), de: F.d, r, prevu: undefined }], ...C.revenusDe(D, p).map(i => [i.id, { ...brut(i.id), r, att: F.ok.has(i.id) ? undefined : true }])]); else N.poserTout(copier(m, { de: F.d }, base(), r, i => ({ att: F.ok.has(i.id) ? undefined : true }))[1]);
    if (ra) N.poser(N.nouvelId('i'), { n: 'Reste du mois d’avant', m: M().at(-1).id, amt: ra, cur: D[F.rj].cur, acc: F.rj, hs: true, rep: true, r, o: Date.now() + 999 });
    vm = sv = null; setTimeout(() => { aller('preparer'); toast('Nouveau mois ouvert'); });
  },
  avant() {
    const m = M()[0]; if (!/^\d{4}-\d\d-\d\d$/.test(F.d) || F.d >= m.de) return non(`Choisis une date avant le ${jour(m.de)}.`);
    const d = F.d, [id, l] = copier(m, { de: d }, m.cur, T.nets(T.connu(d) || R()), { hs: true }); N.poserTout(l); vm = id; toast('Mois ajouté');
    if (!T.connu(d)) T.du(d).then(x => { if (!D[id]) return; const r = T.nets(x); N.poserTout([[id, { ...D[id], r }], ...C.liste(D, 'i').filter(i => i.m === id).map(i => [i.id, { ...brut(i.id), r }])]); if (!occupe()) dessiner(); });
  },
  dette() { const t = montantOk(F.amt), x = C.dettes(D).find(y => y.g === F.g && y.p === F.p); if (!t) return non('Indique un montant.'); if (!D[F.acc]) return non('Choisis un compte.'); const r = T.nets(R()); if (Math.abs(C.totalDette(x, F.cur, r)) < .005) return non('Les montants se compensent déjà.'); N.poser(N.nouvelId('s'), { g: F.g, p: F.p, dir: F.dir, amt: t, cur: F.cur, acc: F.acc, d: C.iso(), t: Date.now(), r, c: C.reglement(x, t, F.cur, r) }); toast('Remboursement noté'); },
  vir() {
    const s = F.ep ? montantSigne(F.amt) : montantOk(F.amt), t = Math.abs(s), a = D[F.de], z = D[F.vers]; if (F.de === F.vers) return non('Choisis deux comptes différents.'); if (!t) return non('Indique un montant.');
    if (!/^\d{4}-\d\d-\d\d$/.test(F.d) || F.d > C.iso()) return non('Indique une date passée ou aujourd’hui.');
    const o = F.id && brut(F.id), r = o && o.d === F.d ? o.r : T.nets(T.connu(F.d) || R()); let q = a.cur === z.cur ? t : C.arrondi(C.conv(t, a.cur, z.cur, r), z.cur); if (a.cur !== z.cur && String(F.recu ?? '').trim()) { q = Math.abs(C.nombre(F.recu)); if (!q || q >= 1e12) return non('Vérifie le montant reçu.'); }
    // un montant négatif est un retrait : le virement part de l'épargne
    N.poser(F.id || N.nouvelId('v'), { ...(s < 0 ? { de: F.vers, vers: F.de, out: q, in: t } : { de: F.de, vers: F.vers, out: t, in: q }), d: F.d, t: o ? o.t : Date.now(), r, hs: F.hs || undefined }); toast(o ? 'Modifié' : s < 0 ? 'Retrait noté' : F.ep ? 'Mis de côté' : 'Virement noté');
  },
  imp() { const btn = $('df').querySelector('.solid'); if (btn.disabled) return true; btn.disabled = true; importer(F.x, t => { if (btn.isConnected) btn.textContent = t; }); return true; },
  raz() {
    const gc = F.gc, avant = Object.keys(D).map(k => [k, brut(k)]), { daily, ...r } = brut('r_0');
    N.poserTout([...Object.keys(D).filter(k => k !== 'r_0' && !(gc && k[0] === 'c')).map(k => [k, null]), ['r_0', r], ...(gc ? [] : N.catsDeDepart())]);
    vm = sv = null; filtre = {}; ouvertes.clear();
    setTimeout(() => { history.replaceState(null, '', '#mois'); aller('mois', true); toast('Tout est effacé', () => { N.poserTout([...Object.keys(D).map(k => [k, null]), ...avant]); vm = sv = null; aller('mois', true); }); });
  },
  daily() { N.poser('r_0', { ...D.r_0, daily: F.acc }); },
  choixEp() { if (!F.acc) { setTimeout(() => ouvrir('cpt', { n: '', cur: base(), amt: '', ep: true })); return; } N.poser(F.acc, { ...brut(F.acc), ep: true }); setTimeout(actions.mettre); },
  cpt() { const n = F.n.trim(), t = String(F.amt).trim() ? C.nombre(F.amt) : 0; if (!n) return non('Donne un nom au compte.'); if (!Number.isFinite(t)) return non('Vérifie le solde.'); if (F.id) { const o = D[F.id]; N.poser(F.id, { ...o, n, ep: F.ep || undefined, start: F.amt === F.amt0 ? o.start : o.start + t - C.solde(D, F.id) }); } else N.poser(N.nouvelId('a'), { n, cur: F.cur, start: t, d: C.iso(), o: Date.now(), ep: F.ep || undefined }); },
  grp() { const n = F.n.trim(), q = gens(F.qui); if (!n) return non('Donne un nom au groupe.'); if (F.id) { const o = D[F.id]; N.poser(F.id, { ...o, n, qui: [...new Set([...o.qui, ...q])] }); } else { if (!q.length) return non('Indique au moins une personne.'); N.poser(N.nouvelId('g'), { n, qui: q, o: Date.now() }); } },
  sur() { const { fn } = F; auClose = null; setTimeout(() => { fn(); if ($('dlg').open && LISTES.includes(W)) redessiner(); }); },
  connexion() { const btn = $('df').querySelector('.solid'), { email, mdp, neuf } = F, e = email.trim(); if (!e || !mdp) return non('Indique ton e-mail et ton mot de passe.'); if (neuf && mdp.length < 8) return non('Choisis un mot de passe d’au moins 8 caractères.'); btn.disabled = true; entrer(e, mdp, neuf, btn); return true; }
};
async function entrer(e, mdp, neuf, btn) {
  try {
    let vide = false;
    if (neuf) await Y.inscrire(e, mdp);
    else if (!await Y.connecter(e, mdp, !!D.r_0, () => new Promise(oui => { sur('Garder les données du compte ?', 'Ce compte a déjà des données. Celles saisies sur cet appareil seront remplacées.', 'Garder celles du compte', () => { vide = true; oui(true); }); auClose = () => oui(false); }))) return;
    if (vide) N.vider();
    if ($('dlg').open) fermer(); document.activeElement?.blur(); await Y.synchro();
    if (!D.r_0 && ['', 'refus'].includes(Y.etat.err)) initialiser();
    dessiner(); toast(Y.etat.err ? 'Compte connecté. La synchro reprendra plus tard.' : 'C’est synchronisé');
  } catch (x) { if ($('dlg').open && W === 'connexion') { btn.disabled = false; non(Y.messageErreur(x)); } else toast(Y.messageErreur(x)); }
}
async function importer(x, dire) {
  // le taux du vrai jour de chaque dépense
  const J = [...new Set([...x.E, ...x.M].map(e => e.d || e.de))], tx = {}, file = [...J]; let n = 0, rate = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { for (let j; j = file.shift();) { const r = await T.du(j); if (!T.connu(j)) rate++; tx[j] = T.nets(r); dire(`Taux de change ${Math.round(++n / J.length * 100)} %`); } }));
  const imp = Date.now(), o0 = Math.max(-1, ...C.categories(D, true).map(c => c.o)), S = {};
  for (const s of C.magasins(D)) S[C.cle(s)] = s;
  N.poserTout(x.A.map((a, k) => [a.id, { n: a.n, cur: a.cur, start: a.solde, d: C.iso(), o: imp + k, ep: a.ep || undefined }]));
  const jr = C.compteDaily(D)?.id;
  N.poserTout([...x.Q.map(c => [c.id, null]), ...x.P.map(id => [id, { ...brut(id), pro: false }]), ...x.neuves.map((c, k) => [c.id, { n: c.n, fix: false, pro: false, o: o0 + 1 + k }]),
    ...x.M.map(m => [m.id, { de: m.de, cur: base(), r: tx[m.de], plan: {}, imp }]), ...x.M.flatMap(m => m.revs.map((v, k) => ['i_' + m.id.slice(2) + (k || ''), { n: 'Revenus', m: m.id, amt: v.amt, cur: v.cur, acc: jr, hs: true, r: tx[m.de], o: imp + k, imp }])),
    ...x.E.map((e, k) => [e.id, { d: e.d, amt: e.amt, cur: e.cur, cat: e.cat, shop: e.shop ? S[C.cle(e.shop)] ??= e.shop : undefined, n: e.n || undefined, by: 'moi', r: tx[e.d], t: imp + k, imp }])]);
  // le budget va au mois en cours, sans écraser ce qui y est déjà
  const m = M().filter(y => !y.prevu).at(-1); if (m && x.B.length) { const o = brut(m.id), plan = { ...o.plan }; for (const y of x.B) if (!plan[y.cat]) plan[y.cat] = C.arrondi(C.conv(y.amt, 'MUR', o.cur, o.r), o.cur); N.poser(m.id, { ...o, plan }); }
  if ($('dlg').open && W === 'imp') fermer(); vm = sv = null; aller(x.depart ? 'mois' : 'stats'); toast(`${x.E.length ? `${x.E.length} dépenses importées` : 'Tableau importé'}${rate ? '. Certains taux sont approximatifs.' : ''}`);
}
const initialiser = () => N.poserTout([['r_0', { base: 'MUR', v: N.VERSION }], ...N.catsDeDepart()]);
const nouvelle = (cat, tc) => {
  const L = M(), v = moisVu(), m = v.prevu ? L.at(-1) : v, suiv = L[L.findIndex(x => x.id === m.id) + 1], c = D[cat], a = C.bilan(D, m, m.cur), sur1 = e => e.by === 'moi' && D[e.acc] && !D[e.acc].off && !D[e.acc].ep, der = C.derniereDe(D, sur1), k = c?.fix && C.derniereDe(D, e => e.cat === cat && sur1(e)), aPayer = c?.fix && !a.cats[cat] && m.plan[cat];
  const cur = aPayer ? m.cur : k ? k.cur : base(), acc = k?.acc || (D[der?.acc]?.cur === cur ? der.acc : C.comptePour(D, cur)?.id);
  return { tc, cat, cur, acc, amt: aPayer ? champ(m.plan[cat]) : '', shop: k?.shop || '', n: '', d: suiv ? C.veille(suiv.de) : C.iso(), sh: false, grp: C.groupes(D)[0]?.id || '', by: 'moi', mode: 'eq', off: {}, q: {}, x: {} };
};
const modifier = id => { const e = D[id], P = e.parts || {}, off = {}; if (e.mode === 'eq') for (const p in P) if (!P[p]) off[p] = 1; ouvrir('exp', { ...e, id, amt: champ(e.amt), deb: champ(e.deb == null ? null : Math.abs(e.deb)), sh: !!e.parts, grp: e.parts ? e.grp : C.groupes(D)[0]?.id || '', acc: e.acc || C.comptePour(D, e.cur)?.id, mode: e.mode || 'eq', off, q: Object.fromEntries(Object.entries(e.q || {}).map(([k, v]) => [k, champ(v)])), x: Object.fromEntries(Object.entries(P).map(([k, v]) => [k, champ(Math.abs(v))])), x0: P }); };
const oterAvec = (id, t) => { const o = N.oter(id); finir(); toast(t, () => { N.poser(id, o); redessiner(); }); };
const ajouterFam = n => { n = n.trim(); if (n) { N.poser(N.nouvelId('c'), { n, f: true, o: Date.now() }); toast(n + ' : regroupement créé'); } };
const ajouterCat = n => { n = n.trim(); if (!n) return; const L = C.categories(D, true), x = L.find(c => C.cle(c.n) === C.cle(n)); if (x && !x.off) return toast('Cette catégorie existe déjà'); x ? N.poser(x.id, { ...D[x.id], off: undefined }) : N.poser(N.nouvelId('c'), { n, fix: false, pro: false, o: Math.max(-1, ...L.map(c => c.o)) + 1 }); toast(n + ' : catégorie ajoutée'); };
const fichier = async (nom, contenu, type) => { const x = new File([contenu], nom, { type }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [x] })) try { return await navigator.share({ files: [x] }); } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(x); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };

let plie = false; try { plie = localStorage.getItem('atm-plie') === '1'; } catch {}
const actions = {
  toutE() { toutE = !toutE; dessiner(); },
  plier() { plie = !plie; try { localStorage.setItem('atm-plie', plie ? '1' : ''); } catch {} dessiner(); document.querySelector('.pli')?.focus({ preventScroll: true }); },
  annuler() { const g = annuler; finToast(); g?.(); },
  sans() { initialiser(); dessiner(); }, inscrire: () => ouvrir('connexion', { neuf: true, email: F?.email || '', mdp: '' }), connecter: () => ouvrir('connexion', { email: F?.email || Y.S?.e || '', mdp: '' }),
  async oubli() { const e = F.email.trim(); if (!e) return non('Indique d’abord ton e-mail.'); try { await Y.oubli(e); toast('Si ce compte existe, un e-mail vient de partir'); } catch (x) { non(Y.messageErreur(x)); } },
  async reessayer() { await Y.synchro(); if (!D.r_0 && ['', 'refus'].includes(Y.etat.err)) initialiser(); dessiner(); },
  async sortir() { await Y.synchro(); const n = Y.enAttente(); sur('Me déconnecter ?', n || Y.etat.err ? `<b>Attention :</b> ${n || 'des'} changement${n === 1 ? '' : 's'} de cet appareil ne ${n === 1 ? 'sera' : 'seront'} pas gardé${n === 1 ? '' : 's'} en ligne. Fais d’abord une sauvegarde.` : 'Tes données restent dans ton compte et sont effacées de cet appareil.', 'Me déconnecter', () => { Y.sortir(); N.vider(); vm = sv = null; history.replaceState(null, '', '#mois'); vue = 'mois'; dessiner(); }); },
  premier() { const d = $('paie1').value; if (!d || d > C.iso()) return toast('Choisis une date passée ou aujourd’hui'); N.poser(N.nouvelId('m'), { de: d, cur: base(), r: T.nets(R()), plan: {} }); vue = 'mois'; aller('preparer'); },
  dep() { const der = C.derniereDe(D, e => !D[e.cat]?.off && !D[e.cat]?.pro && !D[e.cat]?.fix); const L = C.categories(D); if (!L.length) return toast('Ajoute d’abord une catégorie'); if (!C.comptes(D).length) return toast('Ajoute d’abord un compte'); ouvrir('exp', nouvelle(D.c_courses && !D.c_courses.off ? 'c_courses' : der?.cat || L[0].id)); },
  avant: () => ouvrir('avant', { d: C.decaler(M()[0].de, -1) }),
  apres: () => sur('Préparer le mois prochain ?', 'Le budget et les revenus de ce mois sont repris, tu peux les ajuster dès maintenant. Le mois commencera quand tu toucheras « J’ai reçu ma paie ».', 'Préparer', () => { const m = M().at(-1), [id, l] = copier(m, { de: C.decaler(m.de, 1), prevu: true }, base(), T.nets(R())); N.poserTout(l); vm = id; dessiner(); scrollTo(0, 0); }),
  paie() { const l = C.revenusDe(D, C.moisPrevu(D) || M().at(-1)).filter(i => !i.rep), j = C.compteDaily(D), q = j ? C.solde(D, j.id) : 0; ouvrir('paie', { d: C.iso(), l, ok: new Set(l.slice(0, 1).map(i => i.id)), rj: q > .5 ? j.id : '', ra: champ(q), rep: false }); },
  rev() { const m = moisVu(), a = C.comptePour(D, base()); ouvrir('rev', { n: '', amt: '', cur: base(), acc: a?.id, rc: !C.revenusDe(D, m).length, cr: m.de > a?.d }); },
  async tableau() { try { const r = await fetch('donnees/modele.xlsx'); if (!r.ok) throw r; await fichier('ma-situation.xlsx', await tableau(await r.arrayBuffer(), C.categories(D).map(c => c.n)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); } catch (e) { console.warn(e); toast('Le tableau n’a pas pu être préparé. Réessaie avec Internet.'); } },
  importer: () => $('xlsx').click(), raz: () => ouvrir('raz', { gc: true }),
  desimporter() { const l = Object.entries(D).filter(([k, o]) => o.imp && !(k[0] === 'm' && Object.keys(o.plan).length)).map(([k]) => k); sur('Retirer ce que tu as importé ?', `${l.filter(k => k[0] === 'e').length} dépenses, avec leurs mois et revenus, seront supprimées. Tes comptes et ce que tu as saisi à la main restent.`, 'Retirer', () => { N.poserTout(l.map(k => [k, null])); vm = sv = null; dessiner(); toast('Import retiré'); }); },
  plusMvt() { F.n = (F.n || 40) + 100; montrer(); }, revs: () => ouvrir('revs', {}), daily: () => ouvrir('daily', { acc: C.compteDaily(D).id }),
  epargner() {
    const A = C.comptes(D), e = A.some(a => a.ep); if (!e && !C.epargnes(D, moisVu()).length) return ouvrir('choixEp', { acc: A.length > 1 ? A.at(-1).id : '' });
    C.epargnes(D, moisVu()).length ? ouvrir('eps', {}) : actions.mettre();
  },
  mettre() {
    const A = C.comptes(D), e = A.filter(a => a.ep), n = A.filter(a => !a.ep); if (!e.length) return toast('Ajoute d’abord un compte d’épargne'); if (!n.length) return toast('Ajoute d’abord un compte courant');
    const L = M(), m = moisVu(), s = L[L.findIndex(x => x.id === m.id) + 1], j = C.compteDaily(D), de = [j, ...n].find(a => a && !a.ep && a.cur === m.cur) || n[0], q = C.bilan(D, m, de.cur), reste = C.arrondi(q.epargne - q.mis + (m.id === L.at(-1).id ? C.conv(C.somme(onMeDoit().map(x => x.v)) + rembourse(m, L) - travail(m, L), base(), de.cur, R()) : 0), de.cur);
    ouvrir('vir', { ep: true, de: de.id, vers: e[0].id, amt: reste > 0 ? champ(reste) : '', d: s ? C.veille(s.de) : C.iso() });
  },
  moy() { const m = moisVu(), q = C.moyennes(D, m), plan = { ...m.plan }; for (const c of C.categories(D)) if (!c.pro && q[c.id]) plan[c.id] = C.arrondi(q[c.id], m.cur); const avant = brut(m.id); N.poser(m.id, { ...avant, plan }); dessiner(); toast('Moyennes appliquées', () => { N.poser(m.id, avant); dessiner(); }); },
  annulerMois() { const m = moisVu(); sur('Supprimer ce mois ?', m.prevu ? 'Le budget et les revenus préparés seront supprimés.' : `Le mois du ${jour(m.de)}, son budget et ses revenus seront supprimés. Ses dépenses rejoindront le mois ${M()[0].id === m.id ? 'suivant' : 'd’avant'}.`, 'Supprimer ce mois', () => { N.poserTout([[m.id, null], ...C.revenusDe(D, m).map(i => [i.id, null])]); vm = sv = null; aller('mois'); }); },
  grp: () => ouvrir('grp', { n: '', qui: '' }), cpt: () => ouvrir('cpt', { n: '', cur: base(), amt: '' }), vir: () => { const A = C.comptes(D); ouvrir('vir', { de: A[0].id, vers: A[1].id, amt: '', d: C.iso() }); },
  sansShop() { filtre.shop = ''; $('res').innerHTML = resultats(); }, plus() { filtre.n = (filtre.n || 60) + 100; $('res').innerHTML = resultats(); },
  csv: () => fichier(`all-things-money-${C.iso()}.csv`, C.csv(D), 'text/csv'), copie: () => fichier(`all-things-money-${C.iso()}.json`, JSON.stringify({ app: 'all-things-money', v: 1, D }), 'application/json'), restaurer: () => $('fichier').click()
};
const supprimer = {
  vir: () => oterAvec(F.id, 'Virement supprimé'),
  exp: () => oterAvec(F.id, 'Dépense supprimée'), rev: () => oterAvec(F.id, 'Revenu supprimé'),
  cpt() { const id = F.id, sert = Object.values(D).some(o => o.acc === id || o.de === id || o.vers === id); if (sert) return sur('Supprimer ce compte ?', `Il ne comptera plus dans ton total. Tes dépenses passées gardent leur trace.`, 'Supprimer', () => { N.poser(id, { ...D[id], off: true }); dessiner(); }); oterAvec(id, 'Compte supprimé'); },
  grp() { const id = F.id, du = C.dettes(D).some(x => x.g === id && Object.keys(x.c).length); sur('Supprimer ce groupe ?', du ? 'Il reste de l’argent à régler : le groupe disparaîtra quand tout sera remboursé.' : 'Ses dépenses restent dans ton budget.', 'Supprimer', () => { N.poser(id, { ...D[id], off: true }); dessiner(); }); }
};
document.addEventListener('click', ev => {
  const t = ev.target.closest('button'); if (!t) return; const d = t.dataset;
  if ('fermer' in d) return retour ? finir() : fermer(); if ('sup' in d) return supprimer[W]();
  if (d.go) return aller(d.go); if (d.a) return actions[d.a]();
  if ('signe' in d) { const v = String(F.amt ?? '').trim(); F.amt = /^[-−]/.test(v) ? v.slice(1) : '-' + v; const i = $('d-amt'); i.value = F.amt; i.focus(); return calculer(); }
  if (d.fam) { ouvertes.has(d.fam) ? ouvertes.delete(d.fam) : ouvertes.add(d.fam); return dessiner(); }
  if (d.haut || d.bas) return deplacer(d.haut || d.bas, d.haut ? -1 : 1);
  if (d.fx) { const l = C.liste(D, 'c').filter(c => c.p === d.fx), avant = [d.fx, ...l.map(c => c.id)].map(k => [k, brut(k)]); N.poserTout([[d.fx, null], ...l.map(c => [c.id, { ...brut(c.id), p: undefined }])]); dessiner(); return toast('Regroupement supprimé', () => { N.poserTout(avant); dessiner(); }); }
  if (d.mode) { F.mode = d.mode; return montrer(); }
  if (d.shop) { F.shop = d.shop; deviner(); return montrer(); }
  if (d.cat) return ouvrir('cat', { cat: d.cat }); if (d.depc) return ouvrir('exp', nouvelle(d.depc, true)); if (d.exp) return modifier(d.exp);
  if (d.del) { if (D[d.del]) oterAvec(d.del, 'Dépense supprimée'); return; }
  if (d.rev) { const i = D[d.rev]; return ouvrir('rev', { ...i, id: d.rev, amt: champ(i.amt), rc: !i.att, cr: !i.hs }); }
  if (d.recu) { const i = brut(d.recu); N.poser(d.recu, { ...i, att: undefined, hs: undefined, r: T.nets(R()) }); dessiner(); montrer(); return toast(`Ajouté au solde de ${D[i.acc]?.n || 'ton compte'}`); }
  if (d.cpt && vue === 'comptes' && M().length && !('edit' in d)) return ouvrir('mvt', { id: d.cpt });
  if (d.cpt) { const a = D[d.cpt], s = champ(C.solde(D, d.cpt)); return ouvrir('cpt', { id: d.cpt, n: a.n, cur: a.cur, amt: s, amt0: s, ep: !!a.ep }); }
  if (d.grp) return ouvrir('grp', { id: d.grp, n: D[d.grp].n, qui: '' });
  if (d.dette) { const x = C.dettes(D).find(y => y.g + '|' + y.p === d.dette), k = Object.keys(x.c), cur = k.length === 1 ? k[0] : base(), v = C.totalDette(x, cur, R()); return ouvrir('dette', { g: x.g, p: x.p, dir: v >= 0 ? 'in' : 'out', amt: champ(C.arrondi(Math.abs(v) * 100, 'MUR') / 100), cur, acc: C.comptePour(D, cur)?.id }); }
  if (d.rem) return sur('Supprimer ce remboursement ?', 'La somme redeviendra due et le compte sera corrigé.', 'Supprimer', () => oterAvec(d.rem, 'Remboursement supprimé'));
  if (d.virt) {
    const v = D[d.virt], a = D[v.de], z = D[v.vers]; if (!a || !z) return sur('Supprimer ce virement ?', 'Le solde des deux comptes sera corrigé.', 'Supprimer', () => oterAvec(d.virt, 'Virement supprimé'));
    const ep = !!a.ep !== !!z.ep, x = ep && a.ep; return ouvrir('vir', { id: d.virt, ep, de: x ? v.vers : v.de, vers: x ? v.de : v.vers, amt: champ(x ? -v.in : v.out), recu: a.cur !== z.cur ? champ(x ? v.out : v.in) : '', d: v.d, hs: !!v.hs });
  }
  if (d.recap) { const g = D[d.recap], l = C.dettes(D).filter(x => x.g === d.recap && Object.keys(x.c).length).map(x => { const v = C.totalDette(x, base(), R()); return v >= 0 ? `${x.p} me doit ${f(v, base())}` : `Je dois ${f(-v, base())} à ${x.p}`; }), text = `${g.n}\n${l.join('\n') || 'Tout est réglé.'}`; if (navigator.share && matchMedia('(pointer:coarse)').matches) return void navigator.share({ text }).catch(() => {}); return void navigator.clipboard.writeText(text).then(() => toast('Récap copié'), () => toast('Copie refusée par le navigateur')); }
  if (d.dvc) { dvc = d.dvc; try { localStorage.setItem('atm-dev-comptes', dvc); } catch {} return dessiner(); }
  if (d.vm) { vm = d.vm; return dessiner(); } if (d.sv) { sv = d.sv; return dessiner(); } if (d.par) { par = d.par; return dessiner(); }
  if ('tout' in d) { filtre = { m: moisVu().id }; retourDe = 'mois'; return aller('depenses'); }
  if (d.fcat || d.fshop) { filtre = { cat: d.fcat, shop: d.fshop, ...(([L, [x, y]]) => x === y ? { m: L[x].id } : { m: 'per', ids: L.slice(x, y + 1).map(m => m.id) })([M(), periode(M())]) }; retourDe = 'stats'; return aller('depenses'); }
  if ('theme' in d) { try { d.theme ? localStorage.setItem('atm-theme', d.theme) : localStorage.removeItem('atm-theme'); } catch {} theme(d.theme); return dessiner(); }
  if (d.sug) { ajouterCat(d.sug); return dessiner(); }
  if (d.cx) { const id = d.cx, o = D[id], sert = Object.values(D).some(x => x.cat === id || x.plan?.[id]); sert ? N.poser(id, { ...o, off: true }) : N.oter(id); dessiner(); return toast('Catégorie supprimée', () => { N.poser(id, o); dessiner(); }); }
});
document.addEventListener('input', ev => {
  const t = ev.target, d = t.dataset;
  if (d.plan) { const m = moisVu(), v = C.nombre(t.value), plan = { ...m.plan }; v > 0 && v < 1e12 ? plan[d.plan] = v : delete plan[d.plan]; N.poser(m.id, { ...brut(m.id), plan }); return dispo(); }
  if (t.id === 'cherche') { filtre.q = t.value; $('res').innerHTML = resultats(); return; }
  if (!F || !$('dlg').contains(t)) return; if (d.k && t.type !== 'checkbox') F[d.k] = t.value; if (d.q) F.q[d.q] = t.value; if (d.x) F.x[d.x] = t.value; calculer();
});
document.addEventListener('change', async ev => {
  const t = ev.target, d = t.dataset;
  if (t.id === 'base') { N.poser('r_0', { ...D.r_0, base: t.value }); return dessiner(); }
  if (t.id === 'fCat' || t.id === 'fMois') { filtre[t.id === 'fCat' ? 'cat' : 'm'] = t.value; $('res').innerHTML = resultats(); return; }
  if (t.id === 'pDe' || t.id === 'pA') { const L = M(), [x, y] = periode(L), v = L.findIndex(m => m.id === t.value), [p, q] = t.id === 'pDe' ? [v, Math.max(v, y)] : [Math.min(x, v), v]; pDe = L[p].id; pA = q === L.length - 1 ? '' : L[q].id; sv = null; return dessiner(); }
  if (t.id === 'catG') { catG = t.value; return dessiner(); }
  if (d.cn) { const n = t.value.trim(); if (n) N.poser(d.cn, { ...D[d.cn], n }); else t.value = D[d.cn].n; return; }
  if (d.cp) {
    const c = brut(d.cp), versPro = t.value === 'pro';
    if (c.pro && !versPro && C.liste(D, 's').some(s => s.g === 'pro') && C.liste(D, 'e').some(e => e.cat === d.cp)) { toast('Ton travail t’a déjà remboursé : supprime d’abord ces remboursements dans Partagé'); return dessiner(); }
    N.poser(d.cp, versPro ? { ...c, p: undefined, fix: false, pro: true, pd: Date.now() } : { ...c, p: t.value || undefined, pro: false, pd: undefined }); document.activeElement?.blur(); return dessiner(); }
  if (d.cf) return void N.poser(d.cf, { ...D[d.cf], fix: t.checked });
  if (d.mg) { const n = t.value.trim().replace(/\s+/g, ' '); if (!n || n === d.mg) { t.value = d.mg; return; } const autre = C.magasins(D).find(x => x !== d.mg && C.cle(x) === C.cle(n)) || n; N.poserTout(C.liste(D, 'e').filter(e => e.shop === d.mg).map(e => [e.id, { ...D[e.id], shop: autre }])); dessiner(); return toast('Magasin mis à jour'); }
  if (t.id === 'xlsx') { const x = t.files[0]; if (!x) return; let r; try { r = analyser(D, await lireXlsx(await x.arrayBuffer())); } catch (e) { console.warn(e); return ouvrir('impKo', { nom: x.name, t: e.clair || 'Une erreur inattendue s’est produite.', d: e.clair ? '' : `${e.name} : ${e.message}` }); } finally { t.value = ''; } return ouvrir('imp', { x: r }); }
  if (t.id === 'fichier') { const x = t.files[0]; t.value = ''; if (!x) return; let o; try { o = JSON.parse(await x.text()); } catch {} const l = Object.entries(o?.D || {}); if (o?.app !== 'all-things-money' || !l.length || !l.every(([k, v]) => N.valide(k, v))) return toast('Ce fichier n’est pas une sauvegarde de l’app'); return sur('Restaurer cette sauvegarde ?', 'Elle remplace tout ce qui est dans l’app, sur tous tes appareils.', 'Restaurer', () => { N.poserTout([...Object.keys(D).map(k => [k, null]), ...l]); vm = sv = null; aller('mois'); toast('Sauvegarde restaurée'); }); }
  if (!F || !$('dlg').contains(t)) return;
  if (d.rc) { t.checked ? F.ok.add(d.rc) : F.ok.delete(d.rc); return; }
  if (d.off) { t.checked ? delete F.off[d.off] : F.off[d.off] = 1; return calculer(); }
  if (d.k === 'shop') { const c = F.cat; deviner(); if (F.cat !== c) { $('d-cat').value = F.cat; if (pro() || D[c]?.pro) montrer(); } return; }
  if (d.k === 'cat') F.tc = true; if (d.k && t.type === 'checkbox') F[d.k] = t.checked; if (d.k === 'grp') { F.by = 'moi'; F.off = {}; F.q = {}; F.x = {}; F.x0 = {}; } if (W === 'exp' && ['acc', 'cur'].includes(d.k)) F.deb = ''; if (d.k === 'gq' && !quiE().includes(F.by)) F.by = 'moi';
  if (t.tagName === 'SELECT' || ['sh', 'gq', 'rc', 'gc', 'rep'].includes(d.k)) { montrer(); if (!matchMedia('(pointer:coarse)').matches) $(t.id)?.focus(); } // au doigt, redonner le focus rouvrirait la liste
});
document.addEventListener('submit', ev => { ev.preventDefault(); if (ev.target.id === 'fAdd') { ajouterFam($('fNew').value); return dessiner(); } if (ev.target.id === 'cAdd') { ajouterCat($('cNew').value); return dessiner(); } if (OK[W] && !OK[W]()) finir(); });
$('dlg').addEventListener('close', () => { W = F = retour = null; const e = $('toast'); if ($('dlg').contains(e)) { const vu = e.matches(':popover-open'); document.body.append(e); if (vu) e.showPopover(); } const g = auClose; auClose = null; g?.(); });
addEventListener('popstate', () => { if ($('dlg').open) fermer(); aller(location.hash.slice(1) || 'mois', true); });
const theme = t => t ? document.documentElement.dataset.theme = t : delete document.documentElement.dataset.theme;

try { theme(localStorage.getItem('atm-theme') || ''); } catch {}
vue = V[location.hash.slice(1)] ? location.hash.slice(1) : 'mois';
N.surChangement(Y.toucher);
Y.brancher({ occupe, apres: () => { N.mettreAJour(); if (!occupe()) dessiner(); }, maj: () => { const e = $('syT'); if (e) e.innerHTML = etatSync(); } });
N.mettreAJour(); dessiner();
const maj = () => T.rafraichir().then(neuf => { if (neuf && !occupe()) dessiner(); }).catch(() => {});
maj(); Y.synchro(); setInterval(() => { if (!document.hidden) Y.synchro(); }, 15000);
addEventListener('online', () => { maj(); Y.synchro(); });
document.addEventListener('visibilitychange', () => { Y.synchro(document.hidden); if (!document.hidden) { maj(); navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {}); } });
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const avait = !!navigator.serviceWorker.controller; let fait = false;
  // nouvelle version : on recharge, mais jamais pendant une saisie
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!avait || fait) return; fait = true; const go = () => occupe() ? setTimeout(go, 3000) : location.reload(); go(); });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
