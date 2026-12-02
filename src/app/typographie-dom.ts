import { typographier } from '../domaine/typographie';

// [data-brut] : texte à montrer tel que saisi (texte d’origine d’une recette de famille).
const IGNORES = 'script, style, textarea, code, pre, [data-brut]';

// Attributs lus ou affichés (lecteur d’écran, info-bulle, champ vide) : même typographie que le texte.
const ATTRIBUTS = ['aria-label', 'title', 'placeholder'];
const AVEC_ATTRIBUT = ATTRIBUTS.map((a) => `[${a}]`).join(', ');
// Un champ de saisie garde son texte de remplacement typographié ; seul le code et le texte brut sont laissés.
const IGNORES_ATTRIBUTS = 'script, style, code, pre, [data-brut]';

function corrigerTexte(noeud: Text): void {
  const parent = noeud.parentElement;
  if (!parent || parent.closest(IGNORES)) return;
  const corrige = typographier(noeud.data);
  if (corrige !== noeud.data) noeud.data = corrige;
}

function corrigerAttributs(el: Element): void {
  if (el.closest(IGNORES_ATTRIBUTS)) return;
  for (const nom of ATTRIBUTS) {
    const valeur = el.getAttribute(nom);
    if (!valeur) continue;
    const corrige = typographier(valeur);
    if (corrige !== valeur) el.setAttribute(nom, corrige);
  }
}

function corrigerArbre(racine: Node): void {
  if (racine instanceof Text) {
    corrigerTexte(racine);
    return;
  }
  if (racine instanceof Element) {
    corrigerAttributs(racine);
    racine.querySelectorAll(AVEC_ATTRIBUT).forEach(corrigerAttributs);
  }
  const parcours = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  for (let n = parcours.nextNode(); n; n = parcours.nextNode()) corrigerTexte(n as Text);
}

/** Applique la typographie au texte affiché et aux attributs lus, puis à chaque ajout ou modification par Preact. */
export function demarrerTypographie(racine: HTMLElement): void {
  corrigerArbre(racine);
  new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'characterData' && m.target instanceof Text) corrigerTexte(m.target);
      else if (m.type === 'attributes' && m.target instanceof Element) corrigerAttributs(m.target);
      else m.addedNodes.forEach(corrigerArbre);
    }
  }).observe(racine, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRIBUTS,
  });
}
