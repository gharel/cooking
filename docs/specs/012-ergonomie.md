# 012 : ergonomie, écrans plus courts et gestes manquants

- Statut : **livrée** le 2 décembre 2026, sur demande de l’utilisateur (« effectue lot 1 et 2 ») après une analyse de l’interface, des parcours et des fonctionnalités faite le même jour à partir de captures (téléphone 390 px, ordinateur 1280 px)
- Lot : 11 (voir `docs/PLAN.md`, section 10)
- Pas de nouveau format : les articles libres sont un champ facultatif de la fournée (absent = aucun, sans migration)

## Contexte

L’application tenait la route (états vides clairs, alertes « À surveiller », frigo réparti seul, courses par rayon), mais les écrans étaient longs sur téléphone et quelques gestes manquaient : annuler une étape terminée par erreur, ajouter du pain à la liste de courses, chercher par ingrédient.

## Lot 1 : le quotidien

**Semaine**

- La carte Session tient en une ligne (« dimanche 29 novembre à 14 h ») ; le jour et l’heure n’apparaissent qu’après « Changer la date » (bouton `aria-expanded`), et pas pendant une session.
- Les trois chiffres restent sur une ligne, même à 360 px ; « articles à acheter » mène aux courses (le bouton « Voir les courses » disparaît).
- Le réglage Foyer quitte l’en-tête pour la carte « Repas de la semaine », dont il règle le nombre de portions par repas (choix fait en route : plus logique que l’écran Session évoqué dans l’analyse).

**Session**

- « Étape terminée », « Terminé » (minuteur) et « Passer » affichent « Terminé : … » avec « Annuler » pendant 10 s : la session revient à l’état d’avant, les étapes démarrées entre-temps repartent de maintenant.

**Courses**

- Carte « Autres articles » en tête : on tape « pain, lessive ; 1,5 kg de farine » (virgule suivie d’une espace, point-virgule ou retour à la ligne), chaque article se coche et se retire ; ils comptent dans la progression et dans le chiffre de Semaine, passent en tête du texte partagé et suivent la semaine dans la sauvegarde.

**Recherche**

- La recherche (bibliothèque et « Ajouter un plat ») porte sur le nom puis sur les ingrédients, à partir de deux lettres : les recettes dont le nom correspond d’abord, puis celles trouvées par un ingrédient, qui est cité (« Avec 50 cl de bouillon de légumes »).

**Bibliothèque et fiche**

- Bibliothèque : « Nouvelle recette », un menu « Importer » (« Depuis une page web », « Depuis un fichier ») et « Exporter ».
- Fiche : « Ajouter à la fournée », « Modifier » et un menu « Plus d’actions » (Partager, Imprimer, Dupliquer, Supprimer).
- Menu en motif « disclosure » : bouton `aria-expanded`, liste de boutons ; Échap ou un clic ailleurs referme, le focus revient au bouton.
- Sur téléphone, l’action principale prend sa ligne, les autres sont dessous.
- Fiche : compteur « Portions affichées » ; les ingrédients sont recalculés (`texteMisALEchelle`), les sous-recettes gardent leur texte, et une note dit que les étapes gardent les quantités de la recette.

## Lot 2 : les finitions

- Repas de la semaine : une ligne par jour (midi et soir côte à côte) sur téléphone et tablette, sept colonnes dès 1100 px (le dimanche n’est plus seul sur une seconde rangée) ; « À la maison » (nom accessible complet « À la maison cette semaine ») ne passe plus mal à la ligne.
- Carte « Maintenant » : couleur de la recette en liseré à gauche, plus de cadre rouge ; neutre pour une étape sans recette ou commune (hygiène, vaisselle).
- Frise : sur téléphone, 8 px par minute (les étapes courtes restent lisibles) ; « Toutes les étapes, dans l’ordre » repliée par défaut, avec leur nombre.
- Frigo : plus de liseré marron sur chaque carte ; liseré orange pour ce qui est à manger bientôt, rouge le jour même ou au-delà ; « Retirer » devient une icône (poubelle) au bout de la ligne.
- « Ajouter un plat » : filtres de la bibliothèque, étiquettes de chaque recette, pastille « Dans la fournée · 6 portions ».
- Bilan : « Terminée plus tôt que prévu » quand la session a été close avant le quart de la durée prévue (le temps gagné se compte alors sur la durée prévue).
- « Ce qu’il reste » : texte d’exemple raccourci, plus coupé.

## Critères d’acceptation (vérifiés par les tests)

- Unitaires : recherche par ingrédient et ordre des résultats, ingrédient cité ; découpage des articles libres ; texte partagé avec les articles libres ; sauvegarde refusée si un article libre est invalide.
- E2e : date changée à la demande ; filtres et pastille « Dans la fournée » ; articles libres ajoutés, cochés, retirés, gardés au rechargement et comptés dans Semaine ; étape terminée puis annulée ; portions de la fiche et menu refermé par Échap ; toutes les étapes repliées ; parcours existants adaptés aux menus. Axe sans violation et aucun débordement de 360 à 1920 px, en clair et en sombre.

## Hors périmètre

- La semaine à deux téléphones, les courses vers Hometastic, refaire une semaine passée : à spécifier à part.
- Mettre à l’échelle les quantités écrites dans le texte des étapes.
