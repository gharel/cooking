/**
 * Le favori « Vers Fournée » (spec 011, partie A ; ADR 0006). Il s’exécute sur la page de la recette, pas
 * dans Fournée : il y trouve la recette schema.org (JSON-LD), puis ouvre Fournée avec la recette dans
 * l’ancre de l’adresse (`#importer=…`), qui ne part vers aucun serveur. Pas de relais, pas de compte.
 *
 * Écrit en JavaScript simple (pas de module, pas de dépendance) : c’est ce texte qui devient le favori.
 */
const SCRIPT = `(function () {
  var app = __FOURNEE__;
  function recette(n) {
    if (!n || typeof n !== 'object') return null;
    if (Array.isArray(n)) {
      for (var i = 0; i < n.length; i++) { var r = recette(n[i]); if (r) return r; }
      return null;
    }
    var t = n['@type'];
    if (t === 'Recipe' || (Array.isArray(t) && t.indexOf('Recipe') >= 0)) return n;
    return n['@graph'] ? recette(n['@graph']) : null;
  }
  var blocs = document.querySelectorAll('script[type*="ld+json"]');
  var trouvee = null;
  for (var i = 0; i < blocs.length && !trouvee; i++) {
    try { trouvee = recette(JSON.parse(blocs[i].textContent)); } catch (e) {}
  }
  if (!trouvee) {
    alert('Fournée\u00a0: pas de recette lisible sur cette page. Copiez son texte, puis collez-le dans «\u00a0Depuis une page web\u00a0».');
    return;
  }
  location.href = app + '#importer=' + encodeURIComponent(JSON.stringify({ recette: trouvee, adresse: location.href }));
})();`;

/** Le script du favori, prêt à exécuter, pour une installation de Fournée donnée. */
export const scriptFavori = (adresseFournee: string): string =>
  SCRIPT.replace('__FOURNEE__', JSON.stringify(adresseFournee));

/** L’adresse `javascript:` à enregistrer comme favori (encodée : les navigateurs la décodent avant de l’exécuter). */
export const codeFavori = (adresseFournee: string): string =>
  `javascript:${encodeURIComponent(scriptFavori(adresseFournee).replace(/\n\s*/g, ' '))}`;
