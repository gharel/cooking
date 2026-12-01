# Fournée

Application web de batch cooking : vos recettes (y compris celles de la famille), une session de cuisine orchestrée, un frigo sous contrôle.

> **Version 1.6 en ligne : https://gharel.github.io/cooking/** (installable, utilisable hors ligne). La maquette de départ reste visible sur https://gharel.github.io/cooking/maquette/.

## Ce que fait l’application

| Écran    | Rôle                                                                                                                                                                                                                                                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Semaine  | Widget « Ce soir » (dîner du jour, roulette, nos adresses, rappel et agenda) ; plats, repas de la semaine (dont à l’extérieur), alertes, statistiques                                                                                                                                                                                                   |
| Courses  | Liste consolidée par rayon (une ligne par ingrédient, quantités mises à l’échelle), placard, articles cochés, partage                                                                                                                                                                                                                                   |
| Session  | Déroulé calculé à une ou plusieurs personnes (qui fait quoi), hygiène et vaisselle comprises, puis guidage en direct : « Maintenant », minuteurs, frise                                                                                                                                                                                                 |
| Frigo    | Plats préparés (fraîcheur, manger, congeler, décongeler) ; « Ce qu’il reste » : idées anti-gaspi et mini-session sans achat                                                                                                                                                                                                                             |
| Recettes | 24 recettes de départ (dont 11 du soir : one pot pasta, pho, pad thaï, ramen…), recettes de famille racontées (ou dictées, ou lues depuis une photo avec le téléphone) puis structurées, photos, import web (dont le favori « Vers Fournée », en un geste), partage, impression ; sauvegarde complète en cochant ce qu’on exporte, rappel de sauvegarde |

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

L’import depuis une page web n’utilise aucun serveur : le favori « Vers Fournée » lit la recette sur la page ouverte et l’envoie à l’application dans l’ancre de l’adresse (voir `docs/adr/0006-favori-vers-fournee.md`).

Un push sur `main` lance les vérifications puis publie le site.

## Documentation

- [Plan produit et technique](docs/PLAN.md)
- [Analyse des applications existantes](docs/BENCHMARK.md)
- [Décisions d’architecture](docs/adr/)
- [Specs des fonctionnalités](docs/specs/) (une par lot, toutes livrées ; la 010 pour la sauvegarde complète, la 011 pour la dictée, l’aide photo et le favori « Vers Fournée »)
- [Consignes pour les agents et les contributeurs](AGENTS.md)

## Licence

MIT : voir [LICENSE](LICENSE).
