# Fournée

Application web de batch cooking : vos recettes (y compris celles de la famille), une session de cuisine orchestrée, un frigo sous contrôle.

> **Version 1.3 en ligne : https://gharel.github.io/cooking/** (installable, utilisable hors ligne). La maquette de départ reste visible sur https://gharel.github.io/cooking/maquette/.

## Ce que fait l’application

| Écran    | Rôle                                                                                                                                                                                                  |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Semaine  | Widget « Ce soir » (dîner du jour, roulette, nos adresses, rappel et agenda) ; plats, repas de la semaine (dont à l’extérieur), alertes, statistiques                                                 |
| Courses  | Liste consolidée par rayon (une ligne par ingrédient, quantités mises à l’échelle), placard, articles cochés, partage                                                                                 |
| Session  | Déroulé calculé à une ou plusieurs personnes (qui fait quoi), hygiène et vaisselle comprises, puis guidage en direct : « Maintenant », minuteurs, frise                                               |
| Frigo    | Plats préparés (fraîcheur, manger, congeler, décongeler) ; « Ce qu’il reste » : idées anti-gaspi et mini-session sans achat                                                                           |
| Recettes | 24 recettes de départ (dont 11 du soir : one pot pasta, pho, pad thaï, ramen…), recettes de famille racontées puis structurées, photos, import web, partage, impression, export, rappel de sauvegarde |

Locale d’abord : pas de compte, pas d’abonnement, données sur l’appareil (exportables). Thème clair, sombre ou système. Bouton « Installer » dans le bandeau (sur iPhone : Partager, puis « Sur l’écran d’accueil »).

## Développement

Node 24. Vite, TypeScript strict, Preact, Dexie (voir `docs/adr/`).

```sh
npm install                              # dépendances et hooks git
npx playwright install chromium webkit   # navigateurs des tests e2e, une fois
npm run dev                              # http://localhost:5173/
npm run check                            # lint, format, types, HTML, tests unitaires
npm run test:e2e                         # build puis tests Playwright + axe
npm run captures                         # refait docs/captures/ (après un build)
```

Un push sur `main` lance les vérifications puis publie le site.

## Documentation

- [Plan produit et technique](docs/PLAN.md)
- [Analyse des applications existantes](docs/BENCHMARK.md)
- [Décisions d’architecture](docs/adr/)
- [Specs des fonctionnalités](docs/specs/) (une par lot ; livrées jusqu’à la 009, rappel de sauvegarde ; proposées pour la suite : la 010, sauvegarde complète, et la 011, import depuis le web, une photo ou la dictée)
- [Consignes pour les agents et les contributeurs](AGENTS.md)

## Licence

MIT : voir [LICENSE](LICENSE).
