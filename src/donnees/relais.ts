/**
 * Adresse du relais de Fournée (ADR 0005), qui lit une page de recette à notre place (CORS). Vide tant qu’il
 * n’est pas en ligne : le champ « Importer depuis l’adresse » n’est alors pas affiché.
 */
export const ADRESSE_RELAIS = '';

/** Les tests e2e branchent un faux relais par `window.fourneeRelais`. */
export const adresseRelais = (): string =>
  (globalThis as { fourneeRelais?: string }).fourneeRelais ?? ADRESSE_RELAIS;

export type ResultatRelais = { ok: true; recette: unknown; adresse: string } | { ok: false; message: string };

const COLLER = 'Collez le texte de la recette ci-dessous.';
const MESSAGES: Record<string, string> = {
  'aucune-recette': `Cette page ne contient pas de recette lisible par Fournée. ${COLLER}`,
  refus: `Ce site refuse de donner la page. ${COLLER}`,
  delai: 'Le site ne répond pas : réessayez plus tard, ou collez le texte de la recette ci-dessous.',
  adresse: 'Cette adresse n’est pas valable : elle doit commencer par http:// ou https://.',
  'trop-gros': `Cette page est trop lourde pour être lue. ${COLLER}`,
  injoignable: `Ce site est injoignable : vérifiez l’adresse. ${COLLER}`,
};

/** Demande au relais la recette d’une page ; un message clair si ce n’est pas possible. */
export async function chercherRecette(
  adresse: string,
  chercher: (url: string) => Promise<Response> = (url) => fetch(url),
): Promise<ResultatRelais> {
  const relais = adresseRelais();
  if (!relais) return { ok: false, message: 'L’import par adresse n’est pas encore disponible.' };
  if (!/^https?:\/\/\S+$/i.test(adresse.trim())) return { ok: false, message: MESSAGES.adresse ?? '' };
  if (globalThis.navigator?.onLine === false)
    return { ok: false, message: `Hors ligne : l’import par adresse a besoin d’une connexion. ${COLLER}` };
  let reponse: Response;
  try {
    reponse = await chercher(`${relais}?adresse=${encodeURIComponent(adresse.trim())}`);
  } catch {
    return { ok: false, message: `Le relais de Fournée ne répond pas. ${COLLER}` };
  }
  let corps: unknown = null;
  try {
    corps = await reponse.json();
  } catch {
    // Réponse illisible : traitée comme une erreur ci-dessous.
  }
  const objet = corps && typeof corps === 'object' ? (corps as Record<string, unknown>) : {};
  if (reponse.ok && objet.recette && typeof objet.recette === 'object')
    return {
      ok: true,
      recette: objet.recette,
      adresse: typeof objet.adresse === 'string' ? objet.adresse : adresse.trim(),
    };
  const code = typeof objet.erreur === 'string' ? objet.erreur : '';
  return { ok: false, message: MESSAGES[code] ?? `La page n’a pas pu être lue. ${COLLER}` };
}
