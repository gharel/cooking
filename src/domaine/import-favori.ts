/** Ancre posée par le favori « Vers Fournée » (voir `favori.ts`). Chargé au démarrage : rester minuscule. */
export const PREFIXE_FAVORI = '#importer=';

/** Au-delà, ce n’est plus une recette : on ne lit pas. */
const TAILLE_MAX = 500_000;

/**
 * Lit la recette envoyée par le favori : `{ recette, adresse }` dans l’ancre. Renvoie le texte à donner à
 * l’import web (le JSON de la recette) et l’adresse de la page, ou null si l’ancre n’en vient pas ou est abîmée.
 */
export function lireImportFavori(ancre: string): { texte: string; adresse: string } | null {
  if (!ancre.startsWith(PREFIXE_FAVORI) || ancre.length > TAILLE_MAX) return null;
  let donnees: unknown;
  try {
    donnees = JSON.parse(decodeURIComponent(ancre.slice(PREFIXE_FAVORI.length)));
  } catch {
    return null;
  }
  if (!donnees || typeof donnees !== 'object') return null;
  const { recette, adresse } = donnees as { recette?: unknown; adresse?: unknown };
  if (!recette || typeof recette !== 'object') return null;
  const page = typeof adresse === 'string' && /^https?:\/\//i.test(adresse) ? adresse : '';
  return { texte: JSON.stringify(recette), adresse: page };
}
