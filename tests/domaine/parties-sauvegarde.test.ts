import { describe, expect, it } from 'vitest';
import { nouvelleFournee } from '../../src/domaine/fournee';
import { REGLAGES_PAR_DEFAUT } from '../../src/domaine/reglages';
import {
  TOUTES_LES_PARTIES,
  choixExport,
  choixImport,
  cocher,
  dateDuFichier,
  lignesParties,
  reglagesParDefaut,
  semaineRemplie,
  tailleLisible,
  texteBilan,
  type Inventaire,
} from '../../src/domaine/sauvegarde';
import { recettesDeDepart } from '../../src/donnees/recettes-de-depart';

const depart = recettesDeDepart();
const semaine = { ...nouvelleFournee('f1', '2026-11-25', '2026-11-25T10:00:00Z') };
const remplie = { ...semaine, plats: [{ recetteId: 'depart-dahl', portions: 4 }] };
const perso = { origine: { type: 'maison' as const, de: null, mot: null, source: null } };

const complet: Inventaire = {
  recettes: [...depart, perso],
  photos: [1_500_000, 600_000],
  semaine: remplie,
  historique: [{}, {}],
  plats: [{}],
  restes: [{}, {}, {}],
  adresses: [{}, {}, {}],
  reglages: REGLAGES_PAR_DEFAUT,
};

describe('parties de la sauvegarde', () => {
  it('une ligne par partie, avec son compte', () => {
    expect(lignesParties(complet).map((l) => [l.id, l.detail])).toEqual([
      ['recettes', '25 recettes, dont 1 à vous'],
      ['photos', '2 photos, environ 2,1 Mo'],
      ['semaine', 'Semaine du 30 novembre au 6 décembre, 1 plat'],
      ['historique', '2 sessions terminées'],
      ['frigo', '1 plat, 3 ingrédients'],
      ['adresses', '3 adresses'],
      ['reglages', 'Foyer, équipement, placard, prénoms, heure du dîner'],
    ]);
  });

  it('une partie vide n’est pas disponible ; une partie absente du fichier n’a pas de ligne', () => {
    const lignes = lignesParties({ recettes: depart, photos: [], semaine, adresses: [] });
    expect(lignes.map((l) => [l.id, l.disponible])).toEqual([
      ['recettes', true],
      ['photos', false],
      ['semaine', false],
      ['adresses', false],
    ]);
    expect(lignesParties({ semaine: null })[0]?.disponible).toBe(false);
  });

  it('seules la semaine et les réglages remplacent ceux de l’appareil', () => {
    expect(
      lignesParties(complet)
        .filter((l) => l.remplace)
        .map((l) => l.id),
    ).toEqual(['semaine', 'reglages']);
  });

  it('une semaine compte dès qu’un plat ou un repas est prévu', () => {
    expect(semaineRemplie(semaine)).toBe(false);
    expect(semaineRemplie(remplie)).toBe(true);
    const dehors = { ...semaine, repas: semaine.repas.map((r, i) => (i === 0 ? { ...r, dehors: true } : r)) };
    expect(semaineRemplie(dehors)).toBe(true);
    expect(semaineRemplie(null)).toBe(false);
  });

  it('les photos ne vont pas sans les recettes', () => {
    const sans = cocher(TOUTES_LES_PARTIES, 'recettes', false);
    expect(sans.has('photos')).toBe(false);
    expect(cocher(sans, 'photos', true).has('photos')).toBe(false);
    expect(cocher(cocher(sans, 'recettes', true), 'photos', true).has('photos')).toBe(true);
  });

  it('export : tout ce qui a quelque chose est coché', () => {
    expect([...choixExport(lignesParties({ ...complet, adresses: [] }))]).not.toContain('adresses');
    expect(choixExport(lignesParties(complet)).size).toBe(7);
  });

  it('import : semaine et réglages cochés seulement si l’appareil n’a rien de son côté', () => {
    const lignes = lignesParties(complet);
    expect(choixImport(lignes, { semaineRemplie: false, reglagesParDefaut: true }).size).toBe(7);
    const choix = choixImport(lignes, { semaineRemplie: true, reglagesParDefaut: false });
    expect(choix.has('semaine')).toBe(false);
    expect(choix.has('reglages')).toBe(false);
    expect(choix.has('recettes')).toBe(true);
  });

  it('reconnaît des réglages jamais touchés', () => {
    expect(reglagesParDefaut(REGLAGES_PAR_DEFAUT)).toBe(true);
    expect(reglagesParDefaut({ ...REGLAGES_PAR_DEFAUT, notificationDiner: true })).toBe(true);
    expect(reglagesParDefaut({ ...REGLAGES_PAR_DEFAUT, personnes: 4 })).toBe(false);
    expect(reglagesParDefaut({ ...REGLAGES_PAR_DEFAUT, participants: ['Guillaume', 'Hélène'] })).toBe(false);
  });

  it('dit ce qu’un import a changé', () => {
    expect(
      texteBilan({
        recettes: { ajoutes: 3, ignores: 21 },
        photos: 2,
        semaine: true,
        plats: { ajoutes: 1, ignores: 0 },
        adresses: { ajoutes: 0, ignores: 3 },
        reglages: true,
      }),
    ).toBe(
      'Sauvegarde importée : 3 recettes ajoutées (21 déjà présentes), 2 photos, semaine remplacée, 1 plat ajouté, 3 adresses déjà présentes, réglages remplacés.',
    );
    expect(texteBilan({})).toBe('Sauvegarde importée : rien de nouveau.');
    expect(texteBilan({ plats: { ajoutes: 0, ignores: 0 } })).toBe('Sauvegarde importée : rien de nouveau.');
  });

  it('tailles et dates lisibles', () => {
    expect(tailleLisible(350_400)).toBe('350 ko');
    expect(tailleLisible(200)).toBe('1 ko');
    expect(tailleLisible(2_149_000)).toBe('2,1 Mo');
    expect(dateDuFichier(new Date(2026, 11, 1, 10, 5).toISOString())).toBe('1er décembre 2026 à 10 h 05');
    expect(dateDuFichier('hier')).toBe('date inconnue');
  });
});
