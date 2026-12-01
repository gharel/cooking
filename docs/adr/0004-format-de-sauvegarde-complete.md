# ADR 0004 : format de la sauvegarde complète

- Statut : **accepté** (avec la spec 010, validée par l’utilisateur le 1er décembre 2026)
- Date : 2026-12-01

## Contexte

L’export actuel (`fournee-recettes`, version 1) ne contient que `recettes` et `photos`. Il sert à deux choses : sauvegarder sa bibliothèque et partager une recette avec un proche. La spec 010 veut une sauvegarde qui peut contenir aussi la semaine en cours, l’historique des sessions, le frigo, ce qu’il reste, les adresses et les réglages, chaque partie au choix.

## Décision

Un nouveau format, à côté de l’ancien :

```json
{
  "format": "fournee-sauvegarde",
  "version": 1,
  "exporteLe": "2026-12-01T10:00:00.000Z",
  "contenu": {
    "recettes": [],
    "photos": [],
    "semaine": null,
    "historique": [],
    "plats": [],
    "restes": [],
    "adresses": [],
    "reglages": {}
  }
}
```

- Une clé absente de `contenu` veut dire « non exportée » ; une liste vide veut dire « exportée, mais vide ». L’import ne propose que les parties présentes.
- `recettes` et `photos` ont la forme de l’export actuel (photos en base 64 avec leur type). `semaine` est la fournée non terminée (ou `null`), `historique` les fournées terminées, `plats` et `restes` les tables du même nom, `adresses` la table des adresses, `reglages` la valeur de la clé `reglages`, sans `notificationDiner`.
- Une version plus récente que celle que l’application connaît est refusée avec un message qui invite à mettre Fournée à jour. Une clé inconnue est ignorée.
- `fournee-recettes`, version 1, reste lu à l’import et reste le format du fichier de recette partagée.

## Alternatives écartées

- **Passer `fournee-recettes` en version 2** : un proche qui n’a pas encore la mise à jour ne pourrait plus lire une recette partagée, et le partage se mélangerait à la sauvegarde.
- **Un fichier par partie** : pénible sur téléphone (plusieurs téléchargements, plusieurs fichiers à retrouver).
- **Une archive zip** (photos à part, plus léger) : une dépendance de plus pour un gain qui ne compte que sur des centaines de photos.

## Conséquences

- Le schéma de la base ne change pas : pas de migration.
- Un même fichier sert à changer de téléphone (tout coché) ou à envoyer ses recettes (recettes seules).
- Chaque partie a sa fonction de vérification dans `src/domaine/validation.ts`, testée, comme les recettes aujourd’hui.
