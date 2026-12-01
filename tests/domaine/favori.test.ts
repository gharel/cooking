import { describe, expect, it } from 'vitest';
import { codeFavori, scriptFavori } from '../../src/domaine/favori';
import { PREFIXE_FAVORI, lireImportFavori } from '../../src/domaine/import-favori';
import { lireRecetteWeb } from '../../src/domaine/schema-org';

const FOURNEE = 'https://gharel.github.io/cooking/';
const TARTE = {
  '@type': 'Recipe',
  name: 'Tarte aux pommes',
  recipeYield: '6',
  recipeIngredient: ['1 pâte brisée', '4 pommes'],
  recipeInstructions: [{ '@type': 'HowToStep', text: 'Cuire 35 min à 180 °C.' }],
};

/** Exécute le favori contre une fausse page : ses blocs JSON-LD, son adresse ; renvoie où il est parti. */
function executer(blocs: string[], adressePage = 'https://recettes.exemple/tarte') {
  const location = { href: adressePage };
  const alertes: string[] = [];
  const document = {
    querySelectorAll: (selecteur: string) => {
      expect(selecteur).toBe('script[type*="ld+json"]');
      return blocs.map((textContent) => ({ textContent }));
    },
  };
  new Function('document', 'location', 'alert', scriptFavori(FOURNEE))(document, location, (m: string) =>
    alertes.push(m),
  );
  return { partiVers: location.href === adressePage ? null : location.href, alertes };
}

describe('favori « Vers Fournée »', () => {
  it('trouve la recette de la page et l’envoie à Fournée dans l’ancre', () => {
    const { partiVers, alertes } = executer([
      JSON.stringify({ '@type': 'WebSite' }),
      JSON.stringify({ '@graph': [{ '@type': 'Organization' }, { ...TARTE, '@type': ['Recipe', 'Thing'] }] }),
    ]);
    expect(alertes).toEqual([]);
    expect(partiVers?.startsWith(`${FOURNEE}${PREFIXE_FAVORI}`)).toBe(true);
    const recu = lireImportFavori(partiVers?.slice(FOURNEE.length) ?? '');
    expect(recu?.adresse).toBe('https://recettes.exemple/tarte');
    // Fournée lit ensuite la recette reçue comme un JSON-LD collé.
    const lue = lireRecetteWeb(recu?.texte ?? '', recu?.adresse ?? null);
    expect(lue).toMatchObject({
      nom: 'Tarte aux pommes',
      portions: 6,
      source: 'https://recettes.exemple/tarte',
    });
    expect(lue?.ingredients).toEqual(['1 pâte brisée', '4 pommes']);
  });

  it('sur une page sans recette, prévient et ne part pas', () => {
    const { partiVers, alertes } = executer(['{ cassé', JSON.stringify({ '@type': 'Article' })]);
    expect(partiVers).toBeNull();
    expect(alertes[0]).toContain('pas de recette lisible');
  });

  it('s’enregistre comme une adresse javascript: encodée, sur une seule ligne', () => {
    const code = codeFavori(FOURNEE);
    expect(code.startsWith('javascript:')).toBe(true);
    expect(code).not.toMatch(/[\s"<>]/);
    const script = decodeURIComponent(code.slice('javascript:'.length));
    expect(script).not.toContain('\n');
    expect(script).toContain(JSON.stringify(FOURNEE));
  });
});

describe('réception de ce qu’envoie le favori', () => {
  const ancre = (donnees: unknown) => PREFIXE_FAVORI + encodeURIComponent(JSON.stringify(donnees));

  it('donne la recette à lire et l’adresse de la page', () => {
    expect(lireImportFavori(ancre({ recette: TARTE, adresse: 'https://recettes.exemple/tarte' }))).toEqual({
      texte: JSON.stringify(TARTE),
      adresse: 'https://recettes.exemple/tarte',
    });
  });

  it('ignore une autre ancre, une ancre abîmée ou trop grosse', () => {
    expect(lireImportFavori('#recettes')).toBeNull();
    expect(lireImportFavori(`${PREFIXE_FAVORI}%E0%A4%A`)).toBeNull();
    expect(lireImportFavori(ancre('texte'))).toBeNull();
    expect(lireImportFavori(ancre({ adresse: 'https://exemple.fr' }))).toBeNull();
    expect(lireImportFavori(ancre({ recette: { ...TARTE, longue: 'x'.repeat(500_000) } }))).toBeNull();
  });

  it('ne garde comme source qu’une adresse http ou https', () => {
    expect(lireImportFavori(ancre({ recette: TARTE, adresse: 'javascript:alert(1)' }))?.adresse).toBe('');
  });
});
