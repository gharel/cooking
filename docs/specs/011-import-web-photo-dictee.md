# 011 : importer une recette depuis une adresse web, une photo de fiche ou la dictée

- Statut : **livrée** le 1er décembre 2026 (commits 744b425 et 1ad1d64), après validation par l’utilisateur le même jour (« ok valide les 2 specs, implemente ») avec les recommandations de la fin de la spec. Parties B1 et C en service ; partie A codée et testée, **relais pas encore en ligne** (compte Cloudflare de l’utilisateur à créer, voir ADR 0005) ; partie B2 reportée
- Lot : 10 (voir `docs/PLAN.md`, section 10), en trois parties livrables séparément : A, B et C
- Décisions : voir la fin de la spec (prises avec la validation)

## Contexte

Ce qui existe :

- **« Depuis une page web »** (Recettes) : on colle le code de la page, dont l’application lit la recette au format schema.org (JSON-LD), ou son texte. Partager une page depuis le navigateur vers Fournée installée envoie le titre et l’adresse, mais pas le contenu : un navigateur n’a pas le droit de lire une page d’un autre site (CORS), il faut donc encore copier-coller.
- **Recette racontée** : le champ « La recette, telle qu’on la raconte », puis « Proposer les étapes ». La dictée du clavier du téléphone marche déjà dans ce champ, mais rien ne le dit.
- **Photo de la fiche** : gardée avec la recette, mais pas lue (ADR 0002 : Tesseract.js trop lourd, peu fiable sur l’écriture à la main).

Règle commune aux trois parties : le texte obtenu arrive dans les champs de l’éditeur et reste modifiable jusqu’à l’enregistrement ; une fois enregistré, le texte d’origine est gardé tel quel (règle « Recettes de famille »). La structuration reste une proposition à relire, comme aujourd’hui.

## A. Depuis une adresse web

On colle une adresse (ou on partage la page vers Fournée), et la recette arrive sans copier-coller.

Comme le navigateur ne peut pas lire la page lui-même, il faut un **petit relais** : un service en ligne qui va chercher la page et ne renvoie que la recette. Proposition : un Cloudflare Worker (offre gratuite, environ 50 lignes) qui n’accepte que des adresses `http` ou `https`, limite la taille et le temps de réponse, ne garde rien, ne répond qu’à `gharel.github.io` et renvoie seulement le JSON-LD `Recipe` de la page.

- [x] Dans « Depuis une page web », un champ « Adresse de la page » et « Importer » : la recette (nom, portions, ingrédients, étapes, durées) s’affiche pour relecture, avec l’adresse comme source.
- [x] Une page partagée vers Fournée installée lance l’import de son adresse sans autre geste.
- [x] Page sans recette structurée, site qui refuse, hors ligne ou relais injoignable : un message dit pourquoi, et le collage du texte reste proposé dans le même dialogue.
- [x] Le relais refuse toute adresse qui n’est pas `http` ou `https` et toute réponse trop grosse (tests du relais).
- [x] Le dialogue dit, avant le premier import, que l’adresse passe par le relais de Fournée, qui ne garde rien.

## B. Depuis une photo de la fiche

**B1, sans rien télécharger.** Les téléphones savent déjà lire le texte d’une photo, sur l’appareil : sur iPhone, « Analyser le texte » (iOS 15 et plus, texte imprimé et écriture lisible, en français) ; sur Android, Google Lens, « Copier le texte ». L’application y conduit au lieu de refaire moins bien.

- [x] Dans l’éditeur, à côté du champ « La recette, telle qu’on la raconte », un bouton « Depuis une photo » ouvre une marche à suivre adaptée à l’appareil : sur iPhone, toucher le champ puis « Analyser le texte » et viser la fiche ; sur Android, Google Lens. La photo de la fiche peut toujours être jointe à la recette.
- [x] Le texte inséré par le téléphone est traité comme un texte tapé : « Proposer les étapes » le structure.

**B2, lecture dans l’application (option, reportée après l’essai d’« Analyser le texte »).** Tesseract.js, chargé seulement quand on choisit « Lire la photo » dans l’éditeur : 3 à 5 Mo la première fois, puis disponible hors ligne. Fiable sur un texte imprimé (livre, magazine, page imprimée), peu sur l’écriture à la main.

- [ ] « Lire la photo » sur la photo de la fiche : progression affichée, texte reconnu placé dans le champ, à relire avant d’enregistrer. Annulable.
- [ ] Rien n’est téléchargé tant qu’on n’a pas choisi « Lire la photo » ; le budget de démarrage et le cache hors ligne de départ ne changent pas.
- [ ] Une photo illisible donne un message, pas un texte vide enregistré.

## C. Dicter la recette

Le micro du clavier marche déjà, mais un bouton le rend visible et permet de dicter longtemps sans garder le doigt sur l’écran.

- [x] Un bouton « Dicter » à côté du champ « La recette, telle qu’on la raconte » : le texte dicté s’ajoute au fur et à mesure à la fin du champ, jamais à la place de ce qui est écrit ; « Arrêter » termine. L’écoute est visible et annoncée aux lecteurs d’écran.
- [x] Le bouton n’existe que si le navigateur sait reconnaître la voix en français (Safari sur iPhone et Mac, Chrome sur Android et ordinateur ; à vérifier dans Brave sur iPhone). Ailleurs, une astuce : « Utilisez le micro du clavier ».
- [x] Avant la première dictée, l’application dit que la voix passe par le service de reconnaissance du navigateur (Apple ou Google) ; Fournée elle-même n’envoie rien.
- [x] Micro refusé ou coupure : message, et le texte déjà dicté reste dans le champ.

## Pour les trois parties

- [x] Parcours à 360 px, en clair et en sombre : pas de débordement, aucune violation axe.
- [x] Budget de démarrage inchangé : tout se charge avec l’éditeur ou le dialogue d’import.

Vérification : `tests/relais/relais.test.ts` (adresses, origines, JSON-LD, erreurs), `tests/donnees/relais.test.ts` (client du relais), `tests/domaine/dictee.test.ts`, `tests/e2e/importer-autrement.spec.ts` (dictée avec une reconnaissance simulée, aide photo sur ordinateur et sur iPhone, import par adresse avec un faux relais, page partagée, 360 px en clair et en sombre). Pas vérifié : le relais réel (pas encore déployé), « Analyser le texte » et la dictée sur un vrai iPhone.

## Hors périmètre

Recettes en vidéo (YouTube, TikTok, Instagram) ; import de plusieurs adresses d’un coup ; traduction ; réécriture ou génération de recettes par une IA (hors périmètre du MVP) ; reconnaissance fiable de l’écriture à la main dans l’application.

## Décisions (prises le 1er décembre 2026 : les recommandations ci-dessous)

1. **Relais pour la partie A** : le créer (recommandé : c’est la seule façon d’importer une adresse sans copier-coller) ou garder le copier-coller. S’il est créé, il faut un compte Cloudflare gratuit à ton nom et un jeton pour le déployer ; c’est la première ressource distante de l’application, utilisée seulement à l’import d’une adresse, et elle demande un ADR (0005).
2. **Partie B2** : la livrer avec B1, ou attendre d’avoir essayé « Analyser le texte » sur de vraies fiches (recommandé : B1 ne coûte rien et lit aussi l’écriture lisible ; B2 ajoute 3 à 5 Mo pour l’imprimé seulement). Si B2 est retenue, l’ADR 0002 est révisé.
3. **Ordre** : proposé C (petite, utile tout de suite), puis B1, puis A dès que le relais existe, B2 en dernier si besoin.

## Notes techniques

- A : `outils/relais/` (Worker et ses tests), `src/ecrans/recettes/ImportWeb.tsx` (champ adresse, appel au relais, repli), lecture JSON-LD existante (`src/domaine/schema-org.ts`), arrivée par `?adresse=` (Web Share Target déjà en place).
- B1 : marche à suivre selon la plateforme (`src/domaine/installation.ts` sait déjà distinguer iPhone et Android).
- B2 : `tesseract.js` en import dynamique depuis l’éditeur, données du français servies par le site (pas de ressource tierce), exclues du cache de départ et mises en cache au premier usage.
- C : `SpeechRecognition` ou `webkitSpeechRecognition`, `lang = 'fr-FR'`, résultats intermédiaires affichés à part, seuls les résultats définitifs ajoutés au champ. Tests e2e avec une reconnaissance simulée.
