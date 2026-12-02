# 013 : changer le foyer depuis l’en-tête de Semaine

- Statut : **livrée** le 2 décembre 2026, sur demande de l’utilisateur (« comment changer le nombre de personnes du foyer une fois le nombre défini ? »)
- Pas de nouveau format ni de nouvelle donnée

## Contexte

Depuis la spec 012, le réglage Foyer vit dans la carte « Repas de la semaine », sous les plats et les alertes : sur téléphone, il faut défiler loin pour le trouver, et l’en-tête affiche « Foyer de 2 personnes » sans dire où le changer.

## Critères d’acceptation

- [x] Dans l’en-tête de Semaine, « Foyer de N personnes » est un bouton (souligné, avec un crayon) nommé « Foyer de N personnes : changer le nombre ».
- [x] Un appui fait défiler jusqu’au réglage Foyer de « Repas de la semaine » (sans animation si les animations sont réduites), y met le focus et le souligne un instant.
- [x] Changer le compteur met l’en-tête à jour (« Foyer de 3 personnes »).
- [x] Aucun débordement de 360 à 1920 px, axe sans violation.

## Hors périmètre

Déplacer le réglage lui-même : il reste dans « Repas de la semaine », où il règle les portions par repas (spec 012).

## Notes techniques

`src/ecrans/Semaine.tsx` (bouton `.lien-foyer`, cible `#reglage-foyer`), `src/styles/semaine.css`, test dans `tests/e2e/semaine.spec.ts`.
