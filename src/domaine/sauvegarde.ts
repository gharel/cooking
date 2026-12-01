import { ajouterJours, aujourdhui, dateSansJour, type DateISO } from './dates';
import type { Fournee } from './fournee';
import type { Recette } from './modele';
import { REGLAGES_PAR_DEFAUT, type Reglages } from './reglages';

/** Où en est la sauvegarde des recettes (export) sur cet appareil. */
export interface EtatSauvegarde {
  /** Date et heure (ISO) du dernier export complet ; null s’il n’y en a jamais eu. */
  derniere: string | null;
  /** « Plus tard » : pas de rappel avant ce jour. */
  reporteeJusquA: DateISO | null;
}

export const ETAT_SAUVEGARDE_VIDE: EtatSauvegarde = { derniere: null, reporteeJusquA: null };

/** Âge de la plus ancienne modification non sauvegardée avant un rappel ; durée d’un « Plus tard ». */
export const DELAI_RAPPEL_JOURS = 7;

const JOUR_MS = 86_400_000;

/**
 * Recette créée ou modifiée après la dernière sauvegarde. Une recette de départ jamais modifiée se
 * réinstalle d’elle-même : inutile de la sauvegarder.
 */
export function estASauvegarder(r: Recette, derniere: string | null): boolean {
  if (r.origine.type === 'depart' && r.modifieLe === r.creeLe) return false;
  if (derniere === null) return true;
  return !(Date.parse(r.modifieLe) <= Date.parse(derniere));
}

export interface RappelSauvegarde {
  /** Recettes qui n’existent que sur cet appareil. */
  nombre: number;
  derniere: string | null;
}

/** Rappel à afficher maintenant, ou null : rien à sauvegarder, modifications trop récentes ou rappel reporté. */
export function rappelSauvegarde(
  recettes: readonly Recette[],
  etat: EtatSauvegarde,
  maintenant: Date,
): RappelSauvegarde | null {
  const liste = recettes.filter((r) => estASauvegarder(r, etat.derniere));
  if (liste.length === 0) return null;
  if (etat.reporteeJusquA && aujourdhui(maintenant) < etat.reporteeJusquA) return null;
  // Une date illisible compte comme ancienne : mieux vaut un rappel de trop qu’une recette perdue.
  const dates = liste.map((r) => Date.parse(r.modifieLe)).map((d) => (Number.isFinite(d) ? d : -Infinity));
  if (maintenant.getTime() - Math.min(...dates) < DELAI_RAPPEL_JOURS * JOUR_MS) return null;
  return { nombre: liste.length, derniere: etat.derniere };
}

// Sauvegarde complète : ce qu’on coche (spec 010) -------------------------------------------------------

export type Partie = 'recettes' | 'photos' | 'semaine' | 'historique' | 'frigo' | 'adresses' | 'reglages';

export const PARTIES: readonly { id: Partie; nom: string }[] = [
  { id: 'recettes', nom: 'Recettes' },
  { id: 'photos', nom: 'Photos des recettes' },
  { id: 'semaine', nom: 'Semaine en cours' },
  { id: 'historique', nom: 'Historique des sessions' },
  { id: 'frigo', nom: 'Frigo, congélateur et ce qu’il reste' },
  { id: 'adresses', nom: 'Nos adresses' },
  { id: 'reglages', nom: 'Réglages' },
];

export const TOUTES_LES_PARTIES: ReadonlySet<Partie> = new Set(PARTIES.map((p) => p.id));

/** Ce qu’il y a à sauvegarder ou à importer ; une clé absente : partie absente (du fichier). */
export interface Inventaire {
  recettes?: readonly Pick<Recette, 'origine'>[];
  /** Taille de chaque photo, en octets. */
  photos?: readonly number[];
  semaine?: Pick<Fournee, 'sessionLe' | 'plats' | 'repas'> | null;
  historique?: readonly unknown[];
  plats?: readonly unknown[];
  restes?: readonly unknown[];
  adresses?: readonly unknown[];
  reglages?: unknown;
}

export interface LignePartie {
  id: Partie;
  nom: string;
  /** « 24 recettes, dont 3 à vous » ; vide si la partie n’a rien. */
  detail: string;
  /** Quelque chose à exporter ou à importer. */
  disponible: boolean;
  /** À l’import, remplace ce que l’appareil a (au lieu d’ajouter). */
  remplace: boolean;
}

const nombre = (n: number, singulier: string, pluriel: string) => `${n} ${n > 1 ? pluriel : singulier}`;

/** « 350 ko », « 2,1 Mo » */
export function tailleLisible(octets: number): string {
  if (octets < 1_000_000) return `${Math.max(1, Math.round(octets / 1000))} ko`;
  return `${(octets / 1_000_000).toFixed(1).replace('.', ',')} Mo`;
}

/** Semaine avec quelque chose dedans : un plat, ou un repas prévu (recette, plat, à l’extérieur). */
export const semaineRemplie = (f: Pick<Fournee, 'plats' | 'repas'> | null | undefined): boolean =>
  !!f && (f.plats.length > 0 || f.repas.some((r) => r.recetteId || r.platId || r.dehors));

/** Une ligne par partie, dans l’ordre de `PARTIES` : seulement les parties présentes dans `inv`. */
export function lignesParties(inv: Inventaire): LignePartie[] {
  const lignes: LignePartie[] = [];
  const ajouter = (id: Partie, detail: string) => {
    const nom = PARTIES.find((p) => p.id === id)?.nom ?? id;
    lignes.push({
      id,
      nom,
      detail,
      disponible: detail !== '',
      remplace: id === 'semaine' || id === 'reglages',
    });
  };
  if (inv.recettes) {
    const aVous = inv.recettes.filter((r) => r.origine.type !== 'depart').length;
    const n = inv.recettes.length;
    ajouter(
      'recettes',
      n === 0 ? '' : nombre(n, 'recette', 'recettes') + (aVous ? `, dont ${aVous} à vous` : ''),
    );
  }
  if (inv.photos) {
    const octets = inv.photos.reduce((s, t) => s + t, 0);
    const n = inv.photos.length;
    ajouter('photos', n === 0 ? '' : `${nombre(n, 'photo', 'photos')}, environ ${tailleLisible(octets)}`);
  }
  if (inv.semaine !== undefined) {
    const s = inv.semaine;
    const plats = s?.plats.length ? nombre(s.plats.length, 'plat', 'plats') : 'aucun plat';
    ajouter(
      'semaine',
      s && semaineRemplie(s)
        ? `Semaine du ${dateSansJour(ajouterJours(s.sessionLe, 1))} au ${dateSansJour(ajouterJours(s.sessionLe, 7))}, ${plats}`
        : '',
    );
  }
  if (inv.historique) {
    const n = inv.historique.length;
    ajouter('historique', n === 0 ? '' : nombre(n, 'session terminée', 'sessions terminées'));
  }
  if (inv.plats || inv.restes) {
    const p = inv.plats?.length ?? 0;
    const r = inv.restes?.length ?? 0;
    const morceaux = [p ? nombre(p, 'plat', 'plats') : '', r ? nombre(r, 'ingrédient', 'ingrédients') : ''];
    ajouter('frigo', morceaux.filter(Boolean).join(', '));
  }
  if (inv.adresses) {
    const n = inv.adresses.length;
    ajouter('adresses', n === 0 ? '' : nombre(n, 'adresse', 'adresses'));
  }
  if (inv.reglages !== undefined) ajouter('reglages', 'Foyer, équipement, placard, prénoms, heure du dîner');
  return lignes;
}

/** Réglages jamais touchés : ceux d’une installation neuve. */
export function reglagesParDefaut(r: Reglages): boolean {
  const d = REGLAGES_PAR_DEFAUT;
  return (
    r.personnes === d.personnes &&
    r.placard.length === d.placard.length &&
    r.placard.every((c) => d.placard.includes(c)) &&
    r.equipement.feux === d.equipement.feux &&
    r.equipement.fours === d.equipement.fours &&
    r.participants.join('\n') === d.participants.join('\n') &&
    r.laveVaisselle === d.laveVaisselle &&
    r.heureDiner === d.heureDiner
  );
}

/** Coche ou décoche une partie ; les photos ne vont pas sans les recettes. */
export function cocher(choix: ReadonlySet<Partie>, partie: Partie, coche: boolean): Set<Partie> {
  const suivant = new Set(choix);
  if (coche) suivant.add(partie);
  else suivant.delete(partie);
  if (!suivant.has('recettes')) suivant.delete('photos');
  return suivant;
}

/** Export : tout ce qui a quelque chose. */
export const choixExport = (lignes: readonly LignePartie[]): Set<Partie> =>
  new Set(lignes.filter((l) => l.disponible).map((l) => l.id));

/**
 * Import : tout ce que le fichier apporte, sauf la semaine et les réglages quand l’appareil a déjà les siens
 * (ils les remplaceraient) : à cocher soi-même.
 */
export function choixImport(
  lignes: readonly LignePartie[],
  appareil: { semaineRemplie: boolean; reglagesParDefaut: boolean },
): Set<Partie> {
  return new Set(
    lignes
      .filter((l) => l.disponible)
      .filter((l) => !(l.id === 'semaine' && appareil.semaineRemplie))
      .filter((l) => !(l.id === 'reglages' && !appareil.reglagesParDefaut))
      .map((l) => l.id),
  );
}

export interface Ajout {
  ajoutes: number;
  ignores: number;
}

/** Ce qu’un import a changé. */
export interface BilanImport {
  recettes?: Ajout;
  photos?: number;
  semaine?: boolean;
  historique?: Ajout;
  plats?: Ajout;
  restes?: Ajout;
  adresses?: Ajout;
  reglages?: boolean;
}

/** « Sauvegarde importée : 3 recettes ajoutées (21 déjà présentes), semaine remplacée. » */
export function texteBilan(b: BilanImport): string {
  const ajout = (a: Ajout | undefined, s: string, p: string, ajoute: string, present: string) => {
    if (!a || (a.ajoutes === 0 && a.ignores === 0)) return '';
    const deja = `déjà ${present}${a.ignores > 1 ? 's' : ''}`;
    // « 3 adresses déjà présentes » plutôt que « 0 adresse ajoutée (3 déjà présentes) ».
    if (a.ajoutes === 0) return `${nombre(a.ignores, s, p)} ${deja}`;
    const ajoutes = `${nombre(a.ajoutes, s, p)} ${ajoute}${a.ajoutes > 1 ? 's' : ''}`;
    return a.ignores ? `${ajoutes} (${a.ignores} ${deja})` : ajoutes;
  };
  const morceaux = [
    ajout(b.recettes, 'recette', 'recettes', 'ajoutée', 'présente'),
    b.photos ? nombre(b.photos, 'photo', 'photos') : '',
    b.semaine ? 'semaine remplacée' : '',
    ajout(b.historique, 'session', 'sessions', 'ajoutée', 'présente'),
    ajout(b.plats, 'plat', 'plats', 'ajouté', 'présent'),
    ajout(b.restes, 'ingrédient', 'ingrédients', 'ajouté', 'présent'),
    ajout(b.adresses, 'adresse', 'adresses', 'ajoutée', 'présente'),
    b.reglages ? 'réglages remplacés' : '',
  ].filter(Boolean);
  return morceaux.length
    ? `Sauvegarde importée : ${morceaux.join(', ')}.`
    : 'Sauvegarde importée : rien de nouveau.';
}

/** « 1er décembre 2026 à 10 h 05 », dans le fuseau de l’appareil. */
export function dateDuFichier(exporteLe: string): string {
  const d = new Date(exporteLe);
  if (Number.isNaN(d.getTime())) return 'date inconnue';
  return `${dateSansJour(aujourdhui(d))} ${d.getFullYear()} à ${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
}
