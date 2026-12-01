# ADR 0005 : un petit relais pour importer une recette depuis son adresse

- Statut : **accepté** le 1er décembre 2026 (spec 011, partie A, validée par l’utilisateur) ; **mise en ligne en attente** d’un compte Cloudflare
- Date : 2026-12-01

## Contexte

Un navigateur n’a pas le droit de lire une page d’un autre site (CORS) : Fournée ne peut pas aller chercher elle-même la recette d’une adresse. Jusqu’ici, on collait le code ou le texte de la page. La spec 011 veut qu’une adresse suffise.

## Décision

Un relais minimal, `outils/relais/relais.js`, déployé comme Cloudflare Worker (offre gratuite) :

- une seule route, `GET /?adresse=…` ; seules les adresses `http` et `https` sont acceptées ;
- la page est demandée sans cookie ni information sur la personne, avec un délai de 8 secondes et une taille lue limitée à 3 Mo ;
- la réponse ne contient que la recette au format schema.org (`Recipe`) trouvée dans le JSON-LD de la page, ou un code d’erreur (`aucune-recette`, `refus`, `delai`, `adresse`) ;
- il ne garde rien et ne répond qu’aux origines de Fournée (`https://gharel.github.io`, et les ports locaux de développement et de tests).

L’adresse du relais est écrite dans `src/donnees/relais.ts`. Tant qu’elle est vide, le champ « Adresse de la page » n’est pas affiché et l’import reste le collage d’aujourd’hui.

## Conséquences

- Première ressource distante de l’application, utilisée seulement quand on importe une adresse ; le relais voit les adresses importées, rien d’autre. Le dialogue le dit.
- Hors ligne, ou relais injoignable : message et repli sur le collage.
- Mise en ligne, une fois, avec le compte Cloudflare de l’utilisateur : `npx wrangler@4 login`, puis `npx wrangler@4 deploy --config outils/relais/wrangler.toml` ; recopier l’adresse donnée (`https://fournee-relais.<compte>.workers.dev`) dans `src/donnees/relais.ts` et publier.
- Les sites sans JSON-LD `Recipe` ne sont pas lus par le relais : le collage du texte reste proposé.
