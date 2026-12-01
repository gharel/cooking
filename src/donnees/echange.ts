import type { Fournee } from '../domaine/fournee';
import type { Recette } from '../domaine/modele';
import { completerReglages, type Reglages } from '../domaine/reglages';
import type { Ajout, BilanImport, Inventaire, Partie } from '../domaine/sauvegarde';
import type { Adresse } from '../domaine/soir';
import type { Plat, Reste } from '../domaine/stock';
import {
  FORMAT_EXPORT,
  FORMAT_SAUVEGARDE,
  VERSION_EXPORT,
  VERSION_SAUVEGARDE,
  lireExport,
  type ContenuSauvegarde,
  type Export,
  type PhotoExportee,
  type Sauvegarde,
} from '../domaine/validation';
import type { EntityTable } from 'dexie';
import type { BaseFournee, Photo } from './base';
import { lireReglages } from './fournees';

async function versBase64(blob: Blob): Promise<string> {
  const octets = new Uint8Array(await blob.arrayBuffer());
  let binaire = '';
  for (let i = 0; i < octets.length; i += 0x8000)
    binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(binaire);
}

function depuisBase64(donnees: string, type: string): Blob {
  const binaire = atob(donnees);
  const octets = new Uint8Array(binaire.length);
  for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i);
  return new Blob([octets], { type });
}

/** Toute la bibliothèque, photos comprises, dans un objet prêt à écrire en JSON. */
export async function exporter(base: BaseFournee): Promise<Export> {
  const recettes = await base.recettes.toArray();
  const photos = await base.photos.toArray();
  return {
    format: FORMAT_EXPORT,
    version: VERSION_EXPORT,
    exporteLe: new Date().toISOString(),
    recettes,
    photos: await Promise.all(
      photos.map(async (p) => ({
        id: p.id,
        type: p.blob.type || 'image/jpeg',
        donnees: await versBase64(p.blob),
      })),
    ),
  };
}

export type ResultatImport =
  { ok: true; ajoutees: number; ignorees: string[] } | { ok: false; erreurs: string[] };

/**
 * Importe un export : tout est vérifié avant d’écrire quoi que ce soit. Une recette déjà présente
 * (même identifiant) n’est jamais écrasée : elle est ignorée et signalée.
 */
export async function importer(base: BaseFournee, donnees: unknown): Promise<ResultatImport> {
  const lecture = lireExport(donnees);
  if (!lecture.ok) return lecture;
  const { recettes, photos } = lecture.contenu;
  return base.transaction('rw', base.recettes, base.photos, async () => {
    const presentes = new Set(await base.recettes.toCollection().primaryKeys());
    const nouvelles = recettes.filter((r) => !presentes.has(r.id));
    const ignorees = recettes.filter((r) => presentes.has(r.id)).map((r) => r.nom);
    const utiles = new Set(nouvelles.flatMap((r) => r.photos));
    const aAjouter: Photo[] = photos
      .filter((p) => utiles.has(p.id))
      .map((p) => ({ id: p.id, blob: depuisBase64(p.donnees, p.type) }));
    await base.photos.bulkPut(aAjouter);
    await base.recettes.bulkAdd(nouvelles);
    return { ok: true, ajoutees: nouvelles.length, ignorees };
  });
}

/** Une recette seule, avec ses sous-recettes et leurs photos : à partager avec un proche. */
export async function exporterRecette(base: BaseFournee, id: string): Promise<Export | null> {
  const toutes = await base.recettes.toArray();
  const parId = new Map(toutes.map((r) => [r.id, r]));
  const choisies = new Map<string, (typeof toutes)[number]>();
  const ajouter = (rid: string) => {
    const r = parId.get(rid);
    if (!r || choisies.has(rid)) return;
    choisies.set(rid, r);
    for (const i of r.ingredients) if (i.recetteId) ajouter(i.recetteId);
    for (const e of r.etapes) if (e.sousRecetteId) ajouter(e.sousRecetteId);
  };
  ajouter(id);
  if (choisies.size === 0) return null;
  const recettes = [...choisies.values()];
  const photos = (await base.photos.bulkGet(recettes.flatMap((r) => r.photos))).filter((p): p is Photo =>
    Boolean(p),
  );
  return {
    format: FORMAT_EXPORT,
    version: VERSION_EXPORT,
    exporteLe: new Date().toISOString(),
    recettes,
    photos: await Promise.all(
      photos.map(async (p) => ({
        id: p.id,
        type: p.blob.type || 'image/jpeg',
        donnees: await versBase64(p.blob),
      })),
    ),
  };
}

// Sauvegarde complète (spec 010, ADR 0004) ---------------------------------------------------------

/** Tout ce que l’appareil peut sauvegarder, lu d’un coup (comptes du dialogue d’export). */
export interface DonneesAppareil {
  recettes: Recette[];
  photos: Photo[];
  semaine: Fournee | null;
  historique: Fournee[];
  plats: Plat[];
  restes: Reste[];
  adresses: Adresse[];
  reglages: Reglages;
}

/** La fournée non terminée la plus récente, sans en créer une. */
async function semaineEnCours(base: BaseFournee): Promise<Fournee | null> {
  const enCours = (await base.fournees.toArray()).filter((f) => f.statut !== 'terminee');
  return enCours.sort((a, b) => b.creeLe.localeCompare(a.creeLe))[0] ?? null;
}

export async function lireDonneesAppareil(base: BaseFournee): Promise<DonneesAppareil> {
  const fournees = await base.fournees.toArray();
  return {
    recettes: await base.recettes.toArray(),
    photos: await base.photos.toArray(),
    semaine: await semaineEnCours(base),
    historique: fournees.filter((f) => f.statut === 'terminee'),
    plats: await base.plats.toArray(),
    restes: await base.restes.toArray(),
    adresses: await base.adresses.toArray(),
    reglages: await lireReglages(base),
  };
}

/** Les comptes des cases, à partir des données de l’appareil. */
export const inventaireAppareil = (d: DonneesAppareil): Inventaire => ({
  recettes: d.recettes,
  photos: d.photos.map((p) => p.blob.size),
  semaine: d.semaine,
  historique: d.historique,
  plats: d.plats,
  restes: d.restes,
  adresses: d.adresses,
  reglages: d.reglages,
});

/** Les comptes des cases, à partir d’un fichier (taille des photos estimée d’après le base 64). */
export function inventaireFichier(c: ContenuSauvegarde): Inventaire {
  const inv: Inventaire = {};
  if (c.recettes) inv.recettes = c.recettes;
  if (c.photos) inv.photos = c.photos.map((p) => Math.round((p.donnees.length * 3) / 4));
  if ('semaine' in c) inv.semaine = c.semaine ?? null;
  if (c.historique) inv.historique = c.historique;
  if (c.plats) inv.plats = c.plats;
  if (c.restes) inv.restes = c.restes;
  if (c.adresses) inv.adresses = c.adresses;
  if (c.reglages) inv.reglages = c.reglages;
  return inv;
}

const photoExportee = async (p: Photo): Promise<PhotoExportee> => ({
  id: p.id,
  type: p.blob.type || 'image/jpeg',
  donnees: await versBase64(p.blob),
});

/** Une sauvegarde avec les seules parties choisies ; sans les photos, les recettes n’en citent aucune. */
export async function exporterSauvegarde(
  base: BaseFournee,
  choix: ReadonlySet<Partie>,
  maintenant = new Date(),
): Promise<Sauvegarde> {
  const d = await lireDonneesAppareil(base);
  const contenu: ContenuSauvegarde = {};
  if (choix.has('recettes')) {
    if (choix.has('photos')) {
      contenu.recettes = d.recettes;
      contenu.photos = await Promise.all(d.photos.map(photoExportee));
    } else contenu.recettes = d.recettes.map((r) => ({ ...r, photos: [] }));
  }
  if (choix.has('semaine')) contenu.semaine = d.semaine;
  if (choix.has('historique')) contenu.historique = d.historique;
  if (choix.has('frigo')) {
    contenu.plats = d.plats;
    contenu.restes = d.restes;
  }
  if (choix.has('adresses')) contenu.adresses = d.adresses;
  if (choix.has('reglages')) {
    const reglages: Partial<Reglages> = { ...d.reglages };
    delete reglages.notificationDiner;
    contenu.reglages = reglages as Omit<Reglages, 'notificationDiner'>;
  }
  return {
    format: FORMAT_SAUVEGARDE,
    version: VERSION_SAUVEGARDE,
    exporteLe: maintenant.toISOString(),
    contenu,
  };
}

/** Ajoute ce qui manque (même identifiant : l’élément de l’appareil est gardé) ; renvoie les comptes. */
async function ajouterManquants<T extends { id: string }>(
  table: EntityTable<T, 'id'>,
  elements: readonly T[],
): Promise<Ajout> {
  const presents = new Set<unknown>(await table.toCollection().primaryKeys());
  const nouveaux = elements.filter((e) => !presents.has(e.id));
  await table.bulkAdd(nouveaux);
  return { ajoutes: nouveaux.length, ignores: elements.length - nouveaux.length };
}

/**
 * Importe les parties choisies d’une sauvegarde déjà vérifiée (`lireFichier`), en une seule transaction.
 * Recettes, photos, historique, plats, restes et adresses s’ajoutent ; la semaine et les réglages remplacent
 * ceux de l’appareil (la notification du dîner, elle, reste celle de l’appareil).
 */
export async function importerSauvegarde(
  base: BaseFournee,
  c: ContenuSauvegarde,
  choix: ReadonlySet<Partie>,
): Promise<BilanImport> {
  const tables = [
    base.recettes,
    base.photos,
    base.fournees,
    base.plats,
    base.restes,
    base.adresses,
    base.reglages,
  ];
  return base.transaction('rw', tables, async () => {
    const bilan: BilanImport = {};
    if (choix.has('recettes') && c.recettes) {
      const presentes = new Set(await base.recettes.toCollection().primaryKeys());
      const nouvelles = c.recettes.filter((r) => !presentes.has(r.id));
      const photos =
        choix.has('photos') && c.photos
          ? c.photos.filter((p) => nouvelles.some((r) => r.photos.includes(p.id)))
          : [];
      await base.photos.bulkPut(photos.map((p) => ({ id: p.id, blob: depuisBase64(p.donnees, p.type) })));
      // Une recette ne garde que les photos qui existent après l’import.
      const disponibles = new Set([...(await base.photos.toCollection().primaryKeys())]);
      await base.recettes.bulkAdd(
        nouvelles.map((r) => ({ ...r, photos: r.photos.filter((id) => disponibles.has(id)) })),
      );
      bilan.recettes = { ajoutes: nouvelles.length, ignores: c.recettes.length - nouvelles.length };
      if (photos.length) bilan.photos = photos.length;
    }
    if (choix.has('semaine') && 'semaine' in c) {
      const enCours = (await base.fournees.toArray()).filter((f) => f.statut !== 'terminee');
      await base.fournees.bulkDelete(enCours.map((f) => f.id));
      if (c.semaine) await base.fournees.put(c.semaine);
      bilan.semaine = true;
    }
    if (choix.has('historique') && c.historique)
      bilan.historique = await ajouterManquants(base.fournees, c.historique);
    if (choix.has('frigo')) {
      if (c.plats) bilan.plats = await ajouterManquants(base.plats, c.plats);
      if (c.restes) bilan.restes = await ajouterManquants(base.restes, c.restes);
    }
    if (choix.has('adresses') && c.adresses)
      bilan.adresses = await ajouterManquants(base.adresses, c.adresses);
    if (choix.has('reglages') && c.reglages) {
      const actuels = await lireReglages(base);
      const reglages = completerReglages({ ...c.reglages, notificationDiner: actuels.notificationDiner });
      await base.reglages.put({ cle: 'reglages', valeur: reglages });
      bilan.reglages = true;
    }
    return bilan;
  });
}
