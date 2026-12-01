# ADR 0006 : le favori « Vers Fournée » pour importer une page web

- Statut : **accepté** le 1er décembre 2026 (spec 011, partie A ; demande de l’utilisateur : « met tout en place, sans cloudflare »). Remplace l’ADR 0005.
- Date : 2026-12-01

## Contexte

Fournée ne peut pas lire une page d’un autre site (CORS). Le relais de l’ADR 0005 contournait l’obstacle par un service en ligne, mais tout hébergeur (Cloudflare, Vercel, Netlify, Deno) demande un compte, et l’utilisateur n’en veut pas. Un proxy public tiers verrait toutes les adresses importées, sans engagement : écarté.

## Décision

Un favori (bookmarklet), « Vers Fournée », que l’on ajoute une fois au navigateur :

- sur la page d’une recette, il lit les blocs JSON-LD de la page, y trouve l’objet schema.org `Recipe` (seul, dans une liste ou dans un `@graph`) et ouvre Fournée à l’adresse `…/cooking/#importer=<recette et adresse de la page, en JSON encodé>` ;
- l’ancre (`#…`) ne part vers aucun serveur : la recette va de la page à Fournée dans le navigateur ;
- au démarrage, Fournée lit cette ancre (`src/domaine/import-favori.ts` : taille limitée, objet `recette` exigé, source gardée seulement si elle est en `http` ou `https`), remplace l’adresse par `#recettes` et ouvre l’éditeur avec la recette à relire ;
- sans recette lisible, le favori le dit (`alert`) et reste sur la page.

Le script (`src/domaine/favori.ts`) est écrit en JavaScript simple, sans dépendance, et enregistré comme adresse `javascript:` encodée. « Installer le favori » (dans « Depuis une page web ») donne un lien à glisser sur ordinateur et un bouton « Copier le code du favori » pour iPhone et Android.

## Conséquences

- Aucun serveur, aucun compte, aucune ressource distante : la règle « Données » reste entière.
- Il faut installer le favori une fois par navigateur ; sur téléphone, cela passe par un signet dont on remplace l’adresse (marche à suivre affichée).
- Le favori ouvre Fournée dans le navigateur : sur iPhone, l’application installée sur l’écran d’accueil a ses propres données et ne reçoit pas la recette. C’est dit dans la marche à suivre.
- Seules les pages qui publient leur recette en JSON-LD (la plupart des sites de recettes) sont lues ; pour les autres, le collage du texte reste proposé.
- Une page très protégée (politique de sécurité stricte) peut empêcher certains navigateurs d’exécuter un favori : même repli.
