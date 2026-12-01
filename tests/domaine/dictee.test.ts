import { describe, expect, it } from 'vitest';
import { ajouterDictee } from '../../src/domaine/dictee';

describe('dictée', () => {
  it('ajoute à la fin sans rien remplacer, avec une espace', () => {
    expect(ajouterDictee('Cuire les pâtes', 'puis égoutter')).toBe('Cuire les pâtes puis égoutter');
    expect(ajouterDictee('Cuire les pâtes ', 'puis égoutter')).toBe('Cuire les pâtes puis égoutter');
  });

  it('met une majuscule en début de phrase', () => {
    expect(ajouterDictee('', 'faire revenir les oignons')).toBe('Faire revenir les oignons');
    expect(ajouterDictee('Cuire 10 min.', 'ajouter la crème')).toBe('Cuire 10 min. Ajouter la crème');
    expect(ajouterDictee('Pour la pâte :\n', 'mélanger la farine')).toBe(
      'Pour la pâte :\nMélanger la farine',
    );
  });

  it('nettoie les espaces et ignore un morceau vide', () => {
    expect(ajouterDictee('Saler', '  et   poivrer ')).toBe('Saler et poivrer');
    expect(ajouterDictee('Saler', '   ')).toBe('Saler');
  });
});
