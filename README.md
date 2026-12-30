# All Things Money

Budget au mois, comptes, dépenses partagées et statistiques, en MUR, KES, EUR et USD. Site statique installable sur l'écran d'accueil, sans étape de construction.

- `js/calculs.js` : tous les calculs, sans écran ni stockage.
- `js/donnees.js` : données sur l'appareil. `js/synchro.js` : copie dans le compte (Firebase, le même projet qu'All Things Food).
- `js/taux.js` : taux de change du jour, [exchange-api](https://github.com/fawazahmed0/exchange-api).
- `js/app.js` : les écrans. `sw.js` : ouverture hors connexion.

Aucune donnée personnelle n'est dans ce dépôt. La clé Firebase de `synchro.js` est publique par nature : ce sont les règles de `firestore.rules.txt` qui protègent les données. Elles sont à ajouter à celles du projet, dans la console Firebase, à l'intérieur de `match /databases/{database}/documents { … }`.

## Avant chaque mise en ligne

`npm run version` met à jour `sw.js`, sinon les téléphones gardent l'ancienne version. Puis `npm test`, et `node tests/app.cjs` avec Playwright. `tests/synchro.cjs` demande le simulateur Firebase.

Polices Figtree et Bagel Fat One : licences dans `donnees/`.
