import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { nouvelleFournee, type Fournee } from '../../src/domaine/fournee';
import type { Recette } from '../../src/domaine/modele';
import { REGLAGES_PAR_DEFAUT } from '../../src/domaine/reglages';
import { TOUTES_LES_PARTIES, cocher, type Partie } from '../../src/domaine/sauvegarde';
import type { Plat, Reste } from '../../src/domaine/stock';
import { lireFichier, type ContenuSauvegarde } from '../../src/domaine/validation';
import { BaseFournee } from '../../src/donnees/base';
import { exporterSauvegarde, importerSauvegarde, lireDonneesAppareil } from '../../src/donnees/echange';
import { enregistrerReglages, lireReglages } from '../../src/donnees/fournees';
import { enregistrerPhoto, installerRecettesDeDepart } from '../../src/donnees/recettes';

let base: BaseFournee;
let vierge: BaseFournee;
let numero = 0;

beforeEach(() => {
  base = new BaseFournee(`echange-${numero++}`);
  vierge = new BaseFournee(`echange-${numero++}`);
});
afterEach(async () => {
  await base.delete();
  await vierge.delete();
});

const plat: Plat = {
  id: 'plat-1',
  recetteId: 'depart-dahl',
  nom: 'Dahl de lentilles',
  portions: 4,
  lieu: 'frigo',
  prepareLe: '2026-11-29',
  limite: '2026-12-02',
  fourneeId: null,
};
const reste: Reste = {
  id: 'reste-1',
  nom: 'courgette',
  cle: 'courgette',
  quantite: 0.5,
  unite: null,
  vite: true,
  ajouteLe: '2026-11-30',
};

/** Un appareil bien rempli : une recette à soi avec photo, une semaine, une session passée, frigo, adresse. */
async function remplir(b: BaseFournee): Promise<{ recette: Recette; semaine: Fournee }> {
  await installerRecettesDeDepart(b);
  const photo = await enregistrerPhoto(b, new Blob(['image de la fiche'], { type: 'image/jpeg' }));
  const modele = (await b.recettes.get('depart-dahl')) as Recette;
  const recette: Recette = {
    ...modele,
    id: 'recette-mamie',
    nom: 'Dahl de la maison',
    origine: { type: 'famille', de: 'Mamie', mot: null, source: null },
    photos: [photo],
  };
  await b.recettes.add(recette);
  const semaine = {
    ...nouvelleFournee('fournee-en-cours', '2026-11-25', '2026-11-25T10:00:00.000Z'),
    plats: [{ recetteId: 'depart-dahl', portions: 4 }],
  };
  const terminee: Fournee = {
    ...nouvelleFournee('fournee-passee', '2026-11-18', '2026-11-18T10:00:00.000Z'),
    statut: 'terminee',
  };
  await b.fournees.bulkAdd([semaine, terminee]);
  await b.plats.add(plat);
  await b.restes.add(reste);
  await b.adresses.add({
    id: 'a-lucie',
    nom: 'Chez Lucie',
    type: 'Pizzas',
    adresse: '',
    telephone: '',
    lien: '',
  });
  await enregistrerReglages(b, {
    ...REGLAGES_PAR_DEFAUT,
    personnes: 3,
    participants: ['Guillaume', 'Hélène'],
    notificationDiner: true,
  });
  return { recette, semaine };
}

/** Comme un vrai fichier : passage par le JSON, puis la lecture d’un fichier importé. */
async function fichier(b: BaseFournee, choix: ReadonlySet<Partie>): Promise<ContenuSauvegarde> {
  const lu = lireFichier(JSON.parse(JSON.stringify(await exporterSauvegarde(b, choix))));
  if (!lu.ok) throw new Error(lu.erreurs.join(' ; '));
  return lu.contenu;
}

describe('sauvegarde complète', () => {
  it('tout exporter puis importer sur un appareil vierge redonne les mêmes données', async () => {
    await remplir(base);
    const contenu = await fichier(base, TOUTES_LES_PARTIES);
    const bilan = await importerSauvegarde(vierge, contenu, TOUTES_LES_PARTIES);
    expect(bilan).toEqual({
      recettes: { ajoutes: 25, ignores: 0 },
      photos: 1,
      semaine: true,
      historique: { ajoutes: 1, ignores: 0 },
      plats: { ajoutes: 1, ignores: 0 },
      restes: { ajoutes: 1, ignores: 0 },
      adresses: { ajoutes: 1, ignores: 0 },
      reglages: true,
    });
    const avant = await lireDonneesAppareil(base);
    const apres = await lireDonneesAppareil(vierge);
    const parId = <T extends { id: string }>(l: T[]) => [...l].sort((a, b) => a.id.localeCompare(b.id));
    expect(parId(apres.recettes)).toEqual(parId(avant.recettes));
    expect(apres.semaine).toEqual(avant.semaine);
    expect(apres.historique).toEqual(avant.historique);
    expect(apres.plats).toEqual(avant.plats);
    expect(apres.restes).toEqual(avant.restes);
    expect(apres.adresses).toEqual(avant.adresses);
    expect(apres.photos.map((p) => [p.id, p.blob.size, p.blob.type])).toEqual(
      avant.photos.map((p) => [p.id, p.blob.size, p.blob.type]),
    );
    // La notification du dîner dépend de l’autorisation donnée sur chaque appareil.
    expect(apres.reglages).toEqual({ ...avant.reglages, notificationDiner: false });
  });

  it('le fichier ne contient que les parties cochées', async () => {
    await remplir(base);
    const sauvegarde = await exporterSauvegarde(base, new Set<Partie>(['adresses', 'reglages']));
    expect(Object.keys(sauvegarde.contenu)).toEqual(['adresses', 'reglages']);
    expect(sauvegarde.contenu.reglages).not.toHaveProperty('notificationDiner');
  });

  it('sans les photos, les recettes n’en citent aucune', async () => {
    const { recette } = await remplir(base);
    const contenu = await fichier(base, cocher(TOUTES_LES_PARTIES, 'photos', false));
    expect(contenu.photos).toBeUndefined();
    expect(contenu.recettes?.find((r) => r.id === recette.id)?.photos).toEqual([]);
  });

  it('importer sans les photos : la recette ajoutée ne cite pas une photo absente', async () => {
    const { recette } = await remplir(base);
    const contenu = await fichier(base, TOUTES_LES_PARTIES);
    await importerSauvegarde(vierge, contenu, new Set<Partie>(['recettes']));
    expect((await vierge.recettes.get(recette.id))?.photos).toEqual([]);
    expect(await vierge.photos.count()).toBe(0);
  });

  it('n’écrase jamais une recette, un plat ou une adresse déjà sur l’appareil', async () => {
    const { recette } = await remplir(base);
    const contenu = await fichier(base, TOUTES_LES_PARTIES);
    await vierge.recettes.add({ ...recette, nom: 'Ma version', photos: [] });
    await vierge.plats.add({ ...plat, portions: 1 });
    const bilan = await importerSauvegarde(vierge, contenu, TOUTES_LES_PARTIES);
    expect(bilan.recettes).toEqual({ ajoutes: 24, ignores: 1 });
    expect(bilan.plats).toEqual({ ajoutes: 0, ignores: 1 });
    expect((await vierge.recettes.get(recette.id))?.nom).toBe('Ma version');
    expect((await vierge.plats.get(plat.id))?.portions).toBe(1);
  });

  it('la semaine importée remplace celle de l’appareil ; les réglages gardent la notification de l’appareil', async () => {
    const { semaine } = await remplir(base);
    const contenu = await fichier(base, TOUTES_LES_PARTIES);
    await vierge.fournees.add(nouvelleFournee('fournee-locale', '2026-11-30', '2026-11-30T09:00:00.000Z'));
    await enregistrerReglages(vierge, { ...REGLAGES_PAR_DEFAUT, notificationDiner: true });
    await importerSauvegarde(vierge, contenu, new Set<Partie>(['semaine', 'reglages']));
    const enCours = (await vierge.fournees.toArray()).filter((f) => f.statut !== 'terminee');
    expect(enCours.map((f) => f.id)).toEqual([semaine.id]);
    const reglages = await lireReglages(vierge);
    expect(reglages.personnes).toBe(3);
    expect(reglages.notificationDiner).toBe(true);
  });

  it('une partie non cochée à l’import ne touche à rien', async () => {
    await remplir(base);
    const contenu = await fichier(base, TOUTES_LES_PARTIES);
    await vierge.fournees.add(nouvelleFournee('fournee-locale', '2026-11-30', '2026-11-30T09:00:00.000Z'));
    const bilan = await importerSauvegarde(vierge, contenu, new Set<Partie>(['adresses']));
    expect(bilan).toEqual({ adresses: { ajoutes: 1, ignores: 0 } });
    expect((await vierge.fournees.toArray()).map((f) => f.id)).toEqual(['fournee-locale']);
    expect(await vierge.recettes.count()).toBe(0);
  });
});
