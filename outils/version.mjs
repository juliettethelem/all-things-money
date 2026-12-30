// À lancer avant chaque mise en ligne : écrit la liste des fichiers et une version tirée de leur contenu dans sw.js
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { createHash } from 'node:crypto';
const ici = new URL('..', import.meta.url), l = d => readdirSync(new URL(d, ici)).filter(f => !f.startsWith('LICENCE')).sort().map(f => d + f);
const F = ['index.html', 'style.css', 'manifest.webmanifest', ...l('js/'), ...l('donnees/'), ...l('icones/')], h = createHash('sha256');
for (const f of F) h.update(f).update(readFileSync(new URL(f, ici)));
const sw = new URL('sw.js', ici), avant = readFileSync(sw, 'utf8'), apres = avant.replace(/^const V = .*$/m, `const V = 'atm-${h.digest('hex').slice(0, 10)}', FICHIERS = ${JSON.stringify(['./', ...F.slice(1)])};`);
if (process.argv[2] === '--verifier') { if (avant !== apres) { console.error('sw.js n’est pas à jour : lance « npm run version »'); process.exit(1); } } else writeFileSync(sw, apres);
