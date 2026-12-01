/**
 * Ajoute un morceau dicté à la fin du texte, sans rien remplacer : une espace entre les deux (sauf après un
 * retour à la ligne), une majuscule en début de phrase.
 */
export function ajouterDictee(texte: string, dicte: string): string {
  const morceau = dicte.trim().replace(/\s+/g, ' ');
  if (morceau === '') return texte;
  const debutDePhrase = texte.trim() === '' || /[.!?…]\s*$|\n\s*$/.test(texte);
  const ajout = debutDePhrase ? morceau.charAt(0).toLocaleUpperCase('fr-FR') + morceau.slice(1) : morceau;
  if (texte === '' || /\s$/.test(texte)) return texte + ajout;
  return `${texte} ${ajout}`;
}
