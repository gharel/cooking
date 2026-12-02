# AGENTS.md : Fournée (batch cooking)

Consignes pour les agents de code (Claude Code, Codex, Copilot…) et pour les humains qui travaillent sur ce dépôt. Le produit est décrit dans `docs/PLAN.md`, l’analyse des applications existantes dans `docs/BENCHMARK.md`, les décisions dans `docs/adr/`.

Les demandes explicites de l’utilisateur priment sur ce document.

## État du projet

**Version 1 livrée** les 25 et 26 novembre 2026 : lots 0 à 5 du plan, une spec par lot (`docs/specs/001` à `006`), toutes au statut « livrée ». Les lots 2 à 5 ont été validés par délégation (objectif donné par l’utilisateur : « livrer l’application en suivant le plan et les décisions prises ») ; les choix faits en route sont écrits dans chaque spec et dans les ADR. La maquette reste en ligne (https://gharel.github.io/cooking/maquette/), mais n’est plus la référence visuelle depuis le socle shadcn du 1er décembre 2026.

**Lot 6 livré** le 26 novembre 2026 (spec `007`, ADR `0003`) : widget « Ce soir », plan B (adresses, roulette), rappel du dîner et agenda `.ics`, recettes du soir, session à plusieurs (prénoms, charge partagée), hygiène et ménage dans le déroulé.

**Lot 7 livré** le 26 novembre 2026 (spec `008`) : repas « À l’extérieur » (ponctuel, ou tous les midis, tous les soirs de la semaine) et bouton « Installer ».

**Rattrapage du 26 novembre 2026 (version 1.3)** : specs 004 à 006 revérifiées et closes ; tests de la session en direct ; budget de démarrage ramené à 51,9 ko ; Session, Frigo et Editeur découpés ; captures refaites depuis l’application ; **lot 8** (spec `009`) : rappel de sauvegarde des recettes.

**Version 1.4** (1er décembre 2026) : **lot 9** (spec `010`, ADR `0004`) sauvegarde complète en cochant ce qu’on exporte ; **lot 10** (spec `011`, ADR `0005`) dicter la recette, « Depuis une photo » (lecture du téléphone) ; la lecture de photo dans l’application reste reportée. **Version 1.5** (même jour) : l’import depuis une page web passe par le favori « Vers Fournée » (ADR 0006), sans serveur ni compte ; le relais (ADR 0005) est abandonné. **Version 1.6** (2 décembre 2026) : **lot 11** (spec `012`) ergonomie, après une analyse de l’interface : Semaine plus courte, « Annuler » après une étape terminée, articles libres dans les courses, recherche par ingrédient, menus « Importer » et « Plus d’actions », portions de la fiche, repas en lignes (sept colonnes sur grand écran), frigo et carte « Maintenant » plus calmes. Spec `013` (même jour) : « Foyer de N personnes », dans l’en-tête de Semaine, mène au réglage du foyer. Toute nouvelle fonctionnalité repart d’une spec `docs/specs/014-…`.

**Nom et licence** (1er décembre 2026) : « Fournée » est le nom définitif ; le code est sous licence MIT (`LICENSE`, `package.json`).

## Le produit

Une application web responsive (téléphone d’abord), locale d’abord, pour le batch cooking : choisir les recettes de la semaine, faire les courses, **mener la session de cuisine grâce à un déroulé calculé** (étapes de plusieurs recettes fusionnées par poste : plan de travail, feux, four, refroidissement), suivre les plats au frigo et au congélateur, **finir ce qu’il reste** (idées et mini-session anti-gaspi) et garder **les recettes de famille ou maison** telles qu’on les raconte. Thème clair, sombre ou système. Interface et contenus en français.

## Organisation

```
index.html                 Métadonnées, script du thème en ligne (avant l’affichage), point de montage
src/main.tsx               Polices, styles, routage par ancre, montage, typographie, service worker
src/app/                   Coque, routage, thème, icônes, typographie du DOM, écrans à la demande (aLaDemande),
                           état partagé en signaux (bibliotheque-, fournee-, historique-, session-, stock-, soir-,
                           sauvegarde-etat), alarme, partage, rappel de sauvegarde ; soir-etat (adresses, rappel
                           du dîner) se charge à part ; session-etat (ordonnanceur) n’est jamais importé au démarrage
src/domaine/               Logique pure, sans DOM, testée : modèle, dictionnaire, ingrédients, structuration,
                           durées, bibliothèque, validation, dates, portions, fournée (répartition, alertes),
                           courses, ordonnanceur (hygiène et ménage compris), session (direct), stock (frigo,
                           rappels, restes), idées, soir (dîner du jour, roulette, adresses, agenda .ics),
                           schema-org (import web), partage (statistiques, textes), sauvegarde (rappel, parties
                           à cocher), dictée, favori « Vers Fournée » (script et réception), typographie
src/donnees/               IndexedDB (Dexie, schéma v3), recettes, photos, fournées, réglages, adresses, sauvegarde,
                           export et import (recettes seules ou sauvegarde complète)
src/ecrans/                Un écran par fichier, chargé à la demande ; ses parties dans frigo/, recettes/, semaine/,
                           session/ (un fichier par panneau ou dialogue, plus un commun pour les petites fonctions)
src/styles/                jetons.css (seul fichier où une couleur est écrite), base, composants, coque, un par écran
public/favicon.svg         Logo cocotte (Lucide) ; icônes PWA générées au build (pwa-assets.config.ts)
maquette/index.html        Maquette de départ (données fictives, ancienne charte), copiée dans dist/maquette/
outils/budget.js           Poids du JavaScript de démarrage (60 ko gzip au plus)
outils/captures.js         Captures de docs/captures/ depuis l’application construite (données fictives)
tests/domaine/             Vitest ; ordonnanceur.test.ts vérifie ses propriétés avec fast-check ;
                           depart.test.ts compare l’annexe 002 aux données
tests/donnees/             Vitest + fake-indexeddb : installation, duplication, suppression, export et import
tests/e2e/                 Playwright + axe-core ; iphone.spec.ts tourne dans WebKit (iPhone 13)
docs/                      PLAN.md, BENCHMARK.md, adr/ (décisions), specs/ (une par fonctionnalité), captures/
```

Les recettes de départ (`src/donnees/recettes-de-depart.ts`) sont la source unique : l’annexe `docs/specs/002-recettes-de-depart.md` en est générée par `npm run annexe` ; ne jamais la modifier à la main. Les durées « actif » et « total » sont calculées (`src/domaine/durees.ts`), jamais écrites à la main.

## Commandes

| Commande                                 | Rôle                                                                                     |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| `npm install`                            | Dépendances **et hooks git** (`check` avant commit, `test:e2e` et `budget` avant push)   |
| `npx playwright install chromium webkit` | Navigateurs des tests e2e (une fois)                                                     |
| `npm run dev`                            | Serveur de développement Vite (http://localhost:5173/)                                   |
| `npm run check`                          | ESLint, Prettier, TypeScript, html-validate, Vitest                                      |
| `npm run test:e2e`                       | Build puis Playwright + axe : 5 écrans × 5 tailles × 2 thèmes, thème, hors ligne, iPhone |
| `npm run budget`                         | Poids du JavaScript de démarrage, après un build                                         |
| `npm run annexe`                         | Régénère l’annexe des recettes de départ après une modification des données              |
| `npm run captures`                       | Refait les captures de `docs/captures/`, après un build                                  |
| `npm run build`                          | Build de production dans `dist/` (base `/cooking/`, maquette comprise)                   |
| `npm run apercu`                         | Sert `dist/` sur http://localhost:4182/cooking/ ; `PORT_E2E` change le port des tests    |

## Façon de travailler

1. **Lire avant d’écrire** : `docs/PLAN.md`, la spec concernée dans `docs/specs/` et les fichiers touchés.
2. **Une fonctionnalité = une spec courte** (`docs/specs/NNN-nom.md` : contexte, critères d’acceptation vérifiables, hors périmètre), validée par l’utilisateur, **puis les tests, puis le code**.
3. **Une décision structurante** (dépendance d’exécution, format de données, stockage, hébergement) = un ADR dans `docs/adr/NNNN-titre.md`. Pas de nouvelle dépendance sans besoin concret.
4. **Petits changements ciblés**, un sujet par commit. Fonctions pures dans `src/domaine/`, effets de bord aux bords.
5. **Sous-agents** seulement si l’utilisateur le demande ; leur attribuer des fichiers distincts.
6. **Ce fichier est la mémoire partagée du projet** : le mettre à jour quand une règle ou une commande change, en restant court. `CLAUDE.md` ne fait que l’importer.
7. **Rendre compte honnêtement** : ce qui a changé, ce qui a été vérifié, ce qui ne l’a pas été. Ne jamais annoncer un parcours navigateur, un test ou un déploiement non exécuté.

## Règles

- **Français partout** : identifiants, commentaires, textes affichés, messages de commit (Conventional Commits : `feat(session): …`, `fix(courses): …`).
- **Typographie** : apostrophe ’, guillemets « », points de suspension … ; pas de tiret cadratin ni demi-cadratin (trait d’union `-`, deux-points ou point médian `·`). Écrire des espaces ordinaires : la fonction de typographie (comme `src/lib/typo.ts` du quiz) les rend insécables à l’affichage (avant `: ; ! ? » · % €`, après `«`, entre un nombre et son unité, dans « 14 h 05 »). Les attributs `aria-label`, `title` et `placeholder` passent aussi par cette fonction (`src/app/typographie-dom.ts`, depuis le 2 décembre 2026) ; dans `document.title` et le HTML statique, écrire `&nbsp;` ou `\u00a0`. Dans le code, toujours la séquence d’échappement `\u00a0`, jamais le caractère insécable lui-même (invisible ; ESLint le refuse avec `no-irregular-whitespace`). Un outil qui écrit des fichiers à partir de JSON transforme cette séquence en vrai caractère : vérifier avec `npm run lint`.
- **Socle commun des applis perso** (décidé le 1er décembre 2026 : les six applis de https://gharel.github.io/perso/ harmonisées sur shadcn/ui ; remplace la charte propre à l’appli) : `src/styles/socle-shadcn.css` est une copie du maître `perso/socle/socle-shadcn.css`, à ne pas modifier ici (le modifier dans `perso`, puis le recopier dans les six applis). Inter (`@fontsource-variable/inter`, choisie le 1er décembre 2026 pour sa sobriété), fond neutre blanc ou presque noir, contrôles de 36 px (44 px au doigt), rayons 8 px (contrôles), 14 px (cartes) et 12 px (pastilles), boutons principal, contour, fantôme et destructif, onglets shadcn pour les choix exclusifs, libellés en casse de phrase (aucun surtitre en capitales), barre latérale dès 900 px et onglets en bas sur téléphone, bouton de thème fantôme en haut à droite. L’appli ne pose que sa couleur de marque (`--marque`, `--marque-sombre`) et ses couleurs de données. Liste des corrections : `perso/docs/harmonisation-shadcn.md`. Fournée : terracotta en marque ; `jetons.css` garde les couleurs des recettes et des états. La maquette reste en ligne mais n’est plus la référence visuelle.
- **Pilules** (boutons, pastilles, filtres, étiquettes) : rayon égal à la moitié de la hauteur d’une ligne (22 px pour un bouton de 44 px, 12 px pour une pastille), **jamais 999px** : sur téléphone, une étiquette qui passe sur deux lignes doit rester un rectangle arrondi propre, avec un peu de marge verticale. Un test e2e le vérifie à 360 px.
- **Pas d’emoji** : icônes SVG en sprite (dessin Lucide, licence ISC) dans `src/app/icones.tsx`, toujours décoratives (`aria-hidden`).
- **Routage par ancre** (`#semaine`, `#reste`…) dans `src/app/routage.ts` : pas de réécriture d’adresse sur GitHub Pages. Une ancre inconnue affiche Semaine. Un lien interne qui n’est pas un écran (lien d’évitement) empêche le changement d’ancre.
- **Couleurs** : uniquement des jetons (`--fond`, `--texte`, `--primaire`…, `--r-<recette>` pour les couleurs de recettes), définis en clair et en sombre. Contraste AA vérifié pour tout texte (4,5:1) et toute bordure de contrôle (3:1), dans les deux thèmes.
- **Thème commun aux outils de gharel.github.io** (règle « Thème commun aux outils » de `www/pro/AGENTS.md`) : choix gardé dans `localStorage` sous `skazy-outils:theme` (`"light"` ou `"dark"` en JSON ; pas de clé = système), appliqué par un script en ligne du `<head>` avant l’affichage ; bouton `#bouton-theme` à trois états (système, clair, sombre) nommé exactement `Thème : celui du système. Changer de thème` (puis `clair`, `sombre`), espace insécable avant les deux-points ; événements `storage` et `pageshow` (persisted) écoutés. Le clair choisi impose `color-scheme: only light`. `<meta name="darkreader-lock" />` suit `<meta name="color-scheme" content="light dark" />` : sans ce verrou, le mode nuit de Brave sur iPhone (Dark Reader) repeint la page.
- **Responsive** : barre d’onglets en bas sur téléphone (zones sûres `env(safe-area-inset-*)`), barre latérale à partir de 900 px. Cibles d’au moins 44 px (36 px pour les boutons secondaires compacts). Aucun défilement horizontal de la page ; la frise de session défile dans son propre cadre.
- **Accessibilité** : WCAG 2.2 AA, navigation au clavier, focus visible, `prefers-reduced-motion` respecté, une seule `h1` par écran, le focus va sur la `h1` après un changement d’écran.
- **Hors ligne** : `vite-plugin-pwa` (Workbox, `autoUpdate`, `clientsClaim`, `skipWaiting`) met tout le site en cache, sauf la maquette et les sous-ensembles de polices inutiles au français. La navigation vers `/maquette/` n’est jamais servie par l’application (`navigateFallbackDenylist`).
- **Données** : locales (IndexedDB), aucun compte, aucune télémétrie, aucune ressource distante à l’exécution (polices auto-hébergées par `@fontsource-variable` ; la maquette, elle, charge Google Fonts), sauf une, choisie par l’utilisateur et dite à l’écran : le service de reconnaissance vocale du navigateur quand on dicte. Export et import JSON versionnés ; un import invalide est refusé sans rien écraser. Schéma Dexie versionné (`src/donnees/base.ts`) : toute évolution ajoute une version, sa migration et un test. Le stockage persistant est demandé ; s’il est refusé, un avertissement (masquable) conseille l’installation et l’export.
- **Recettes de famille** : le texte saisi est conservé à l’identique et toujours consultable ; la structuration (étapes, durées, postes) n’est qu’une proposition, enregistrée seulement après relecture, et toute valeur devinée est signalée comme telle. Ne jamais réécrire ni « corriger » le texte d’origine.
- **Dépôt public** : aucune vraie recette de famille, photo, nom de proche ni donnée personnelle dans le dépôt, les tests ou les captures. Exemples fictifs seulement. Exception voulue par l’utilisateur (26 novembre 2026) : les prénoms de test des participants sont « Guillaume » et « Hélène ».
- **Sécurité alimentaire** : les durées de conservation sont des valeurs par défaut prudentes (3 jours au frigo, 3 mois au congélateur), modifiables par recette et accompagnées de leur source. Ne jamais présenter l’application comme un avis sanitaire.
- **Ordonnanceur** : fonction pure et déterministe (`src/domaine/ordonnanceur.ts`). Toute modification garde les propriétés testées avec fast-check : dépendances respectées, aucun feu ni cuisinier en double emploi, 2 plats au plus et une seule température par four, durée au moins égale au chemin critique, tâches figées respectées. La session en direct (`src/domaine/session.ts`) fige les tâches réellement commencées (dépendances finies, cuisinier libre) et recalcule le reste à partir de « maintenant ». Une tâche active va à la personne libre qui a le moins travaillé. `ajouterHygiene` ajoute lavage des mains, vaisselle, nettoyage et rangement, et fait passer les légumes avant la viande crue ; le lavage de la planche fait partie de la découpe crue (même personne). Les options d’une session sont figées à son lancement.
- **Écritures de la fournée** : toujours par `modifierFournee` (`src/app/fournee-etat.ts`), qui applique en mémoire puis met l’écriture en file ; ne jamais écrire la fournée courante directement, sous peine d’écraser une modification plus récente.
- **Écrans à la demande** : chaque écran est un morceau séparé (`aLaDemande`), préchargé après le premier affichage ; le budget de démarrage (60 ko) le vérifie. Un nouvel écran suit le même chemin.
- **Partage et import** : un fichier de recette partagé est un export Fournée (`fournee-recettes`, version 1 : sous-recettes et photos comprises) ; l’import web lit le JSON-LD schema.org collé, ou celui qu’envoie le favori « Vers Fournée » (ADR 0006 : script `src/domaine/favori.ts` exécuté sur la page de la recette, recette dans l’ancre `#importer=…`, lue au démarrage par `src/domaine/import-favori.ts`, puis éditeur ouvert directement) ; les partages reçus arrivent en `?titre=&texte=&adresse=` (Web Share Target), préremplis. Le script du favori reste en JavaScript simple, sans dépendance ni commentaire `//` (il tient sur une ligne).
- **Reconnaissance de texte** : dans l’application, reportée (ADR 0002 ; partie B2 de la spec 011) ; « Depuis une photo » conduit à la lecture du téléphone (« Analyser le texte » sur iPhone, Google Lens sur Android).
- **Dictée** : Web Speech API (`SpeechRecognition`, `fr-FR`), seulement où elle existe (sinon l’astuce du micro du clavier) ; le texte dicté s’ajoute à la fin du champ, jamais à la place ; explication de la confidentialité avant la première dictée (`localStorage`, `fournee:dictee-expliquee`).
- **Ce soir** : le dîner du jour vient d’abord du choix de dernière minute (réglages, valable le jour dit), puis du planning (fournée courante, puis semaine de la dernière session). Les recettes « du soir » se cuisinent le jour même : courses oui, session et alertes de conservation non. Notification seulement application ouverte ou en arrière-plan ; l’agenda `.ics` est la voie sûre (ADR 0003). Liens des adresses : `http` ou `https` seulement.
- **Repas à l’extérieur** : drapeau `dehors` du repas (absent = à la maison, sans migration) ; un tel repas n’a ni recette ni plat, ne compte pas dans les repas à couvrir, est sauté par la répartition, n’a ni rappel ni événement d’agenda. Les cases « Midis » et « Soirs » se déduisent des repas.
- **Installation** : `beforeinstallprompt` capté au démarrage (`src/app/installation.ts`) ; sans lui, marche à suivre (iPhone, Android) ; pas de bouton sur ordinateur sans invitation ni une fois installée. Sur iPhone, l’application installée a son propre stockage : le dire.
- **Courses** : les articles tapés à la main sont le champ facultatif `libres` de la fournée (absent = aucun, sans migration ; découpés par `decouperArticles`), cochés sous la clé `cleLibre(id)` ; ils comptent dans la progression et dans Semaine, et passent en tête du texte partagé.
- **Session en direct** : `agir` rend l’état d’avant l’action ; « Annuler » (10 s, dans l’annonce) le rétablit par `revenirA`, sans effet si la session a changé.
- **Menus** : `src/ecrans/recettes/MenuActions.tsx`, motif « disclosure » (bouton `aria-expanded`, liste de boutons, Échap et clic ailleurs referment, focus rendu au bouton) ; pas de `role="menu"`.
- **Sauvegarde** (specs 009 et 010, ADR 0004) : « Exporter » fait cocher les parties (recettes, photos, semaine en cours, historique, frigo et restes, adresses, réglages) d’un fichier `fournee-sauvegarde`, version 1 ; une clé absente = partie non exportée ; jamais le thème, la notification du dîner ni les repères techniques. L’import ajoute sans écraser (même identifiant : l’appareil gagne), sauf la semaine et les réglages qui remplacent, cochés d’office seulement si l’appareil n’a rien ; une transaction, puis tous les signaux sont relus. Un export qui contient les recettes note sa date (`reglages`, clé `sauvegarde`) ; le rappel (Semaine, Recettes) compte les recettes créées ou modifiées depuis, sauf les recettes de départ intactes, attend 7 jours, et « Exporter maintenant » exporte tout ; « Plus tard » le reporte de 7 jours.
- **Budget de démarrage** : 53,8 ko sur 60 (2 décembre 2026 : deux icônes de plus, chevron et points ; 53,3 ko avant, 51,9 ko avant le socle shadcn). Ni l’ordonnanceur ni le dictionnaire ne doivent revenir au démarrage : ce qui est chargé par `main.tsx` (états, réglages) n’importe pas `session-etat` ni `domaine/courses` (la liste du placard par défaut vit dans `domaine/reglages`). Un nouvel ajout au démarrage doit se payer ailleurs ou passer par un morceau à la demande.
- **Dépendances** : `overrides.glob` (14.x) corrige une faille de `glob` 11 tiré par `workbox-build` (outil de build seulement) ; à retirer quand `workbox-build` passera à `glob` 14. TypeScript 7 attend `typescript-eslint` (qui s’arrête à 6.0), Babel 8 attend `@preact/preset-vite` (qui exige Babel 7).

## Vérification

- Logique : tester un résultat observable, les cas limites, la non-mutation ; tests déterministes, sans réseau ni horloge réelle (minuteurs avec une horloge simulée).
- Interface : 360, 390, 820, 1280 et 1920 px, en clair et en sombre ; pas de défilement horizontal, aucun texte coupé, axe sans violation. Pour un souci de couleurs sur téléphone, penser d’abord à Brave iOS (Dark Reader) et le reproduire avec le paquet `darkreader` injecté dans Playwright WebKit (iPhone).
- Tests e2e stables sous charge (autre session qui lance ses tests en même temps) : une seule analyse axe par test (découper par écran ou par vue plutôt qu’enchaîner) ; `test.slow()` seulement pour un scénario qui démarre un second navigateur ; viser un élément par son identifiant quand une fenêtre rendue dans la même zone ajoute son propre titre ; attendre l’adresse (`toHaveURL`) avant de recharger après une navigation. Vérifié le 1er décembre 2026 avec deux séries en parallèle (`--workers=8`, `--repeat-each=2`). Si un serveur d’aperçu occupe déjà le port 4182, Playwright le réutilise et teste une autre version : lancer avec `PORT_E2E` sur un port libre.
- Captures dans `docs/captures/`, sans données personnelles : `npm run build && npm run captures` après un changement visible.

## Git et publication

- Dépôt public `gharel/cooking`. La branche `main` est publiée sur https://gharel.github.io/cooking/ par `.github/workflows/pages.yml` (Node 24, `npm ci`, `check`, `test:e2e`, `budget`, puis `dist/`) : un push sur `main` est une publication. Vérifier le workflow et la page publiée avant d’annoncer un déploiement réussi.
- Environnement GitHub `github-pages` : seule la branche `main` peut publier (règle ajoutée à la création du dépôt).
- Actions épinglées par SHA (commentaire avec la version), comme dans Captif.
- Ne pas committer `node_modules/`, `dist/`, `dev-dist/`, rapports de tests, `.env`, identifiants ni réglages d’IDE.
- Fins de ligne LF partout (`.gitattributes`, Prettier `endOfLine: lf`), même avec `core.autocrlf=true`.
- Pas de `push --force`, de `reset --hard` ni de réécriture d’historique sans demande explicite.
