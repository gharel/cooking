# 010 : sauvegarde complète, en cochant ce qu’on exporte

- Statut : **livrée** le 1er décembre 2026 (commit 9342a18), après validation par l’utilisateur le même jour (« ok valide les 2 specs, implemente »), sur sa demande : « propose aussi une sauvegarde complète en cochant ce que l’on souhaite exporter »
- Lot : 9 (voir `docs/PLAN.md`, section 10)
- Décision liée : ADR 0004, format de la sauvegarde complète (accepté)

## Contexte

Tout reste sur l’appareil. Aujourd’hui, « Exporter » (Recettes) ne sauve que les recettes et leurs photos (format `fournee-recettes`, version 1) : la semaine en cours, l’historique des sessions, le frigo, ce qu’il reste, les adresses et les réglages disparaissent avec un téléphone perdu, remplacé ou effacé par le navigateur. Le rappel de sauvegarde (spec 009) invite à exporter, mais seulement les recettes.

On veut un seul fichier qui peut tout contenir, et choisir ce qu’on y met : tout pour changer de téléphone, seulement les recettes pour les envoyer à un proche, sans les photos pour un fichier léger.

## Ce qu’on peut cocher

| Case                                 | Contenu                                                                    | Compte affiché                      |
| ------------------------------------ | -------------------------------------------------------------------------- | ----------------------------------- |
| Recettes                             | Toutes les recettes, sous-recettes comprises, texte d’origine et petit mot | « 24 recettes, dont 3 à vous »      |
| Photos des recettes                  | Photos des fiches et des plats (seulement avec les recettes)               | « 5 photos, environ 2,1 Mo »        |
| Semaine en cours                     | Plats choisis, repas de la semaine, courses cochées, session commencée     | « Semaine du 30 novembre, 4 plats » |
| Historique des sessions              | Sessions terminées (bilans, temps gagné)                                   | « 2 sessions terminées »            |
| Frigo, congélateur et ce qu’il reste | Plats préparés et ingrédients notés dans « Ce qu’il reste »                | « 6 plats, 4 ingrédients »          |
| Nos adresses                         | Adresses du plan B                                                         | « 3 adresses »                      |
| Réglages                             | Foyer, équipement, placard, prénoms, lave-vaisselle, heure du dîner        | « Réglages »                        |

Ne sont jamais exportés : le thème (commun aux outils de gharel.github.io, propre à chaque appareil), l’autorisation de notification du dîner (à redonner sur chaque appareil), les repères techniques (recettes et adresses de départ déjà proposées, date de la dernière sauvegarde) et les préférences d’affichage gardées dans le navigateur.

## Critères d’acceptation

**Exporter**

- [x] Dans Recettes, « Exporter » ouvre « Que voulez-vous exporter ? » : les sept cases du tableau, toutes cochées, chacune avec son compte. Une catégorie vide (aucun plat, aucune adresse) est affichée décochée et désactivée, avec « rien pour l’instant ».
- [x] Décocher « Recettes » décoche et désactive « Photos des recettes ».
- [x] « Télécharger » enregistre `fournee-sauvegarde-AAAA-MM-JJ.json`, qui ne contient que les catégories cochées. Rien de coché : « Télécharger » est désactivé.
- [x] Un export qui contient les recettes note la date de sauvegarde et fait disparaître le rappel (spec 009) ; un export sans les recettes ne change rien au rappel.
- [x] « Exporter maintenant » du rappel télécharge, sans dialogue, une sauvegarde de tout : un geste suffit toujours.

**Importer**

- [x] « Importer » accepte une sauvegarde complète : le dialogue dit de quand date le fichier et liste ce qu’il contient, avec les mêmes comptes et les mêmes cases.
- [x] Recettes, photos, historique, plats, ingrédients restants et adresses **s’ajoutent** : un élément déjà présent sur l’appareil (même identifiant) n’est jamais écrasé ; il est ignoré et compté dans le message final (« 3 recettes ajoutées, 21 déjà présentes »).
- [x] « Semaine en cours » et « Réglages » **remplacent** ceux de l’appareil, et le dialogue le dit en clair. Ces deux cases ne sont cochées d’office que si l’appareil n’a encore rien de son côté (semaine sans plat, réglages par défaut).
- [x] Tout s’écrit d’un coup ou rien ne s’écrit : un fichier illisible, d’une version plus récente (« Mettez Fournée à jour, puis réessayez ») ou dont une partie est invalide est refusé avec un message, sans rien modifier.
- [x] Un ancien export de recettes (`fournee-recettes`, version 1) et un fichier de recette partagée s’importent comme aujourd’hui.

**Ensemble**

- [x] Tout exporter, puis importer sur un appareil vierge, redonne les mêmes données, table par table (test des données), sauf la notification du dîner, désactivée.
- [x] Les deux dialogues à 360 px : pas de débordement, aucune violation axe, en clair et en sombre ; cases d’au moins 44 px de haut, libellés cliquables.
- [x] Budget de démarrage inchangé : les dialogues se chargent à la demande, avec l’écran Recettes.

Vérification : `tests/domaine/parties-sauvegarde.test.ts`, `tests/domaine/validation.test.ts` (lecture des deux formats), `tests/donnees/echange.test.ts` (aller-retour complet, rien d’écrasé, remplacement de la semaine et des réglages), `tests/e2e/sauvegarde.spec.ts` (cases, téléchargement partiel, import sur un autre appareil, 360 px en clair et en sombre), `tests/e2e/recettes.spec.ts` (ancien format toujours importé). Pas d’essai sur iPhone.

## Hors périmètre

Sauvegarde automatique ou planifiée, vers un dossier ou un nuage (pas d’API fiable sur iPhone) ; chiffrement par mot de passe ; synchronisation entre appareils ; fusion d’une même recette modifiée sur deux appareils (l’élément de l’appareil est gardé) ; restauration recette par recette ; écran de réglages dédié (les boutons restent dans Recettes).

## Notes techniques

- Format : voir ADR 0004. Le fichier de recette partagée (« Partager » sur une fiche) reste au format `fournee-recettes`, version 1, pour qu’un proche qui n’a pas encore la mise à jour puisse le lire.
- `src/domaine/validation.ts` : lecture des deux formats, une fonction par partie (les vérifications des recettes existent déjà) ; comptes et choix par défaut dans `src/domaine/sauvegarde.ts` (fonctions pures).
- `src/donnees/echange.ts` : `exporterSauvegarde(base, choix)` et `importerSauvegarde(base, contenu, choix)` en une transaction sur les tables concernées. Pas de nouvelle version du schéma Dexie.
- `src/app/sauvegarde-etat.ts` : `telechargerExport` prend le choix (tout par défaut, pour le rappel).
- Dialogues dans `src/ecrans/recettes/` (un fichier chacun), chargés avec l’écran.
- Tests : `tests/domaine/validation.test.ts` et `sauvegarde.test.ts` (lecture, comptes, choix par défaut), `tests/donnees/echange.test.ts` (aller-retour complet, rien d’écrasé, remplacement de la semaine et des réglages, refus sans écriture), `tests/e2e/sauvegarde.spec.ts` (cases, téléchargement, import, 360 px).
- Taille : les photos sont déjà réduites à l’enregistrement ; en base 64 elles pèsent un tiers de plus, d’où le compte en mégaoctets affiché à côté de la case.
