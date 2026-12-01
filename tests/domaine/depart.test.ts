import { describe, expect, it } from 'vitest';
import { correspond, filtrerRecettes, ingredientCorrespondant } from '../../src/domaine/bibliotheque';
import { dureeTotale } from '../../src/domaine/durees';
import { verifierRecette } from '../../src/domaine/validation';
import { recettesDeDepart } from '../../src/donnees/recettes-de-depart';
import { genererAnnexe } from '../outils/annexe';

const recettes = recettesDeDepart();

describe('recettes de départ', () => {
  it('sont 13 recettes de session et 11 du soir, pour 4 portions, aux identifiants uniques', () => {
    expect(recettes.filter((r) => !r.soir)).toHaveLength(13);
    expect(recettes.filter((r) => r.soir).map((r) => r.nom)).toEqual([
      'One pot pasta',
      'Salade composée',
      'Baguettes garnies',
      'Pâtes carbonara',
      'Soupe aux légumes',
      'Fajitas au poulet',
      'Croque-monsieur',
      'Wraps au poulet',
      'Soupe pho',
      'Pad thaï',
      'Ramen',
    ]);
    expect(new Set(recettes.map((r) => r.id)).size).toBe(24);
    expect(recettes.every((r) => r.portions === 4)).toBe(true);
  });

  it('sont toutes valides', () => {
    expect(recettes.flatMap((r) => verifierRecette(r, r.id))).toEqual([]);
  });

  it('ont tous leurs ingrédients reconnus, avec un rayon (sauf la sous-recette)', () => {
    const inconnus = recettes.flatMap((r) =>
      r.ingredients.filter((i) => i.rayon === 'autre' && !i.recetteId).map((i) => `${r.nom} : ${i.texte}`),
    );
    expect(inconnus).toEqual([]);
  });

  it('se terminent toutes : durée totale positive, sous-recette existante', () => {
    const ids = new Set(recettes.map((r) => r.id));
    for (const r of recettes) {
      expect(dureeTotale(r), r.nom).toBeGreaterThan(0);
      for (const e of r.etapes) if (e.sousRecetteId) expect(ids.has(e.sousRecetteId)).toBe(true);
    }
  });

  it.each([
    ['vegetarien', 4],
    ['four', 7],
    ['congelable', 12],
    ['rapide', 3],
  ] as const)('filtre %s : %i recettes', (filtre, attendu) => {
    expect(recettes.filter((r) => !r.soir && correspond(r, filtre)).length).toBe(attendu);
  });

  it('se retrouvent par la recherche, sans accents', () => {
    expect(filtrerRecettes(recettes, 'gratin', []).map((r) => r.nom)).toEqual([
      'Gratin d’aubergines à la feta',
      'Gratin dauphinois',
    ]);
    // Le nom d’abord, puis les recettes trouvées par un ingrédient (« bouillon de légumes »).
    expect(filtrerRecettes(recettes, 'legumes', []).map((r) => r.nom)).toEqual([
      'Soupe aux légumes',
      'Tian de légumes corse',
      'Dahl de lentilles',
      'One pot pasta',
    ]);
  });

  it('se retrouvent par un ingrédient, qui est alors cité', () => {
    const avecPoireau = filtrerRecettes(recettes, 'poireau', []);
    expect(avecPoireau.length).toBeGreaterThan(0);
    for (const r of avecPoireau) expect(ingredientCorrespondant(r, 'poireau')).toMatch(/poireau/i);
    const dahl = recettes.find((r) => r.id === 'depart-dahl');
    if (!dahl) throw new Error('dahl absent');
    expect(ingredientCorrespondant(dahl, 'bouillon')).toBe('50 cl de bouillon de légumes');
    // Le nom correspond : rien à citer ; une seule lettre : pas de recherche dans les ingrédients.
    expect(ingredientCorrespondant(dahl, 'dahl')).toBeNull();
    expect(ingredientCorrespondant(dahl, 'b')).toBeNull();
  });

  it('marquent le dessalage de la morue « à anticiper la veille »', () => {
    const brandade = recettes.find((r) => r.id === 'depart-brandade');
    expect(brandade?.etapes[0]?.anticiper).toBe('veille');
  });

  it('correspondent à l’annexe de la spec (npm run annexe pour la régénérer)', async () => {
    await expect(genererAnnexe(recettes)).toMatchFileSnapshot('../../docs/specs/002-recettes-de-depart.md');
  });
});
