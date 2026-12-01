import { dureeActive } from './durees';
import { estCongelable, passeAuFour, type Recette } from './modele';
import { normaliser } from './texte';

export type Filtre = 'soir' | 'famille' | 'congelable' | 'vegetarien' | 'four' | 'rapide';

export const FILTRES: readonly { id: Filtre; nom: string }[] = [
  { id: 'soir', nom: 'Du soir' },
  { id: 'famille', nom: 'Famille et maison' },
  { id: 'congelable', nom: 'Congelable' },
  { id: 'vegetarien', nom: 'Végétarien' },
  { id: 'four', nom: 'Four' },
  { id: 'rapide', nom: '15 min actives ou moins' },
];

export function correspond(recette: Recette, filtre: Filtre): boolean {
  switch (filtre) {
    case 'soir':
      return recette.soir;
    case 'famille':
      return recette.origine.type === 'famille' || recette.origine.type === 'maison';
    case 'congelable':
      return estCongelable(recette);
    case 'vegetarien':
      return recette.vegetarien;
    case 'four':
      return passeAuFour(recette);
    case 'rapide':
      return recette.etapes.length > 0 && dureeActive(recette) <= 15;
  }
}

/**
 * Ingrédient qui fait remonter la recette quand son nom ne correspond pas (« poireau » trouve la soupe aux
 * légumes) : la ligne telle qu’écrite, ou null. Deux lettres au moins, sans accents ni casse.
 */
export function ingredientCorrespondant(recette: Recette, texte: string): string | null {
  const cherche = normaliser(texte.trim());
  if (cherche.length < 2 || normaliser(recette.nom).includes(cherche)) return null;
  return recette.ingredients.find((i) => normaliser(i.texte).includes(cherche))?.texte ?? null;
}

/**
 * Recherche sans accents ni casse dans le nom, puis dans les ingrédients ; filtres cumulés. Les recettes dont le
 * nom correspond d’abord, puis celles trouvées par un ingrédient, chacune par ordre alphabétique français.
 */
export function filtrerRecettes(
  recettes: readonly Recette[],
  texte: string,
  filtres: readonly Filtre[],
): Recette[] {
  const cherche = normaliser(texte.trim());
  const parNom = (r: Recette) => normaliser(r.nom).includes(cherche);
  return recettes
    .filter(
      (r) =>
        (parNom(r) || ingredientCorrespondant(r, texte) !== null) && filtres.every((f) => correspond(r, f)),
    )
    .sort((a, b) => Number(parNom(b)) - Number(parNom(a)) || a.nom.localeCompare(b.nom, 'fr'));
}
