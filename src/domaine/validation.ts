import { RAYONS } from './dictionnaire';
import type { Fournee } from './fournee';
import { ORIGINES, POSTES, type Etape, type Ingredient, type Recette } from './modele';
import type { Reglages } from './reglages';
import type { Adresse } from './soir';
import type { Plat, Reste } from './stock';

/** Recettes seules : ancien export complet, et toujours le fichier d’une recette partagée. */
export const FORMAT_EXPORT = 'fournee-recettes';
export const VERSION_EXPORT = 1;
/** Sauvegarde complète, chaque partie au choix (spec 010, ADR 0004). */
export const FORMAT_SAUVEGARDE = 'fournee-sauvegarde';
export const VERSION_SAUVEGARDE = 1;

export interface PhotoExportee {
  id: string;
  type: string;
  /** Contenu de l’image en base64. */
  donnees: string;
}

export interface Export {
  format: typeof FORMAT_EXPORT;
  version: number;
  exporteLe: string;
  recettes: Recette[];
  photos: PhotoExportee[];
}

export type Lecture = { ok: true; contenu: Export } | { ok: false; erreurs: string[] };

type Objet = Record<string, unknown>;
const estObjet = (v: unknown): v is Objet => typeof v === 'object' && v !== null && !Array.isArray(v);
const estChaine = (v: unknown): v is string => typeof v === 'string';
const estChaineOuNull = (v: unknown): v is string | null => v === null || typeof v === 'string';
const estNombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const estNombreOuNull = (v: unknown): v is number | null => v === null || estNombre(v);
const estBooleen = (v: unknown): v is boolean => typeof v === 'boolean';
const estListeDeChaines = (v: unknown): v is string[] => Array.isArray(v) && v.every(estChaine);

function verifierIngredient(v: unknown, chemin: string, erreurs: string[]): v is Ingredient {
  if (!estObjet(v)) return (void erreurs.push(`${chemin} : un ingrédient doit être un objet`), false);
  const champs: [string, (x: unknown) => boolean][] = [
    ['texte', estChaine],
    ['quantite', estNombreOuNull],
    ['unite', estChaineOuNull],
    ['nom', estChaine],
    ['precision', estChaineOuNull],
    ['facultatif', estBooleen],
    ['cle', estChaine],
    ['rayon', (x) => estChaine(x) && x in RAYONS],
    ['recetteId', estChaineOuNull],
  ];
  let valide = true;
  for (const [nom, test] of champs) {
    if (!test(v[nom])) {
      erreurs.push(`${chemin}.${nom} : valeur invalide`);
      valide = false;
    }
  }
  return valide;
}

function verifierEtape(v: unknown, chemin: string, erreurs: string[]): v is Etape {
  if (!estObjet(v)) return (void erreurs.push(`${chemin} : une étape doit être un objet`), false);
  const champs: [string, (x: unknown) => boolean][] = [
    ['id', estChaine],
    ['texte', estChaine],
    ['poste', (x) => estChaine(x) && x in POSTES],
    ['dureeMin', (x) => estNombre(x) && x >= 0],
    ['active', estBooleen],
    ['apres', estListeDeChaines],
    ['facultative', estBooleen],
    ['anticiper', (x) => x === null || x === 'veille'],
    ['devinee', estBooleen],
    ['sousRecetteId', estChaineOuNull],
  ];
  let valide = true;
  for (const [nom, test] of champs) {
    if (!test(v[nom])) {
      erreurs.push(`${chemin}.${nom} : valeur invalide`);
      valide = false;
    }
  }
  return valide;
}

/** Vérifie une recette champ par champ ; renvoie la liste des erreurs (vide si elle est valide). */
export function verifierRecette(v: unknown, chemin = 'recette'): string[] {
  const erreurs: string[] = [];
  if (!estObjet(v)) return [`${chemin} : une recette doit être un objet`];
  if (!estChaine(v.id) || v.id === '') erreurs.push(`${chemin}.id : identifiant manquant`);
  if (!estChaine(v.nom) || v.nom.trim() === '') erreurs.push(`${chemin}.nom : nom manquant`);
  if (!estNombre(v.portions) || v.portions < 1)
    erreurs.push(`${chemin}.portions : nombre de portions invalide`);
  if (!estBooleen(v.vegetarien)) erreurs.push(`${chemin}.vegetarien : valeur invalide`);
  // Absent des exports d’avant le lot 6 : une recette sans indication n’est pas « du soir ».
  if (v.soir !== undefined && !estBooleen(v.soir)) erreurs.push(`${chemin}.soir : valeur invalide`);
  if (!estChaineOuNull(v.texteOriginal)) erreurs.push(`${chemin}.texteOriginal : valeur invalide`);
  if (!estChaineOuNull(v.sousTitre) || !estChaineOuNull(v.note))
    erreurs.push(`${chemin} : sous-titre ou note invalide`);
  if (!estListeDeChaines(v.photos)) erreurs.push(`${chemin}.photos : liste invalide`);
  if (!estChaine(v.creeLe) || !estChaine(v.modifieLe)) erreurs.push(`${chemin} : dates manquantes`);

  const c = v.conservation;
  if (!estObjet(c) || !estNombre(c.frigoJours) || !estNombreOuNull(c.congelateurMois))
    erreurs.push(`${chemin}.conservation : valeur invalide`);

  const o = v.origine;
  if (
    !estObjet(o) ||
    !(estChaine(o.type) && o.type in ORIGINES) ||
    !estChaineOuNull(o.de) ||
    !estChaineOuNull(o.mot) ||
    !estChaineOuNull(o.source)
  )
    erreurs.push(`${chemin}.origine : valeur invalide`);

  if (!Array.isArray(v.ingredients)) erreurs.push(`${chemin}.ingredients : liste manquante`);
  else v.ingredients.forEach((ing, i) => verifierIngredient(ing, `${chemin}.ingredients[${i}]`, erreurs));

  if (!Array.isArray(v.etapes)) erreurs.push(`${chemin}.etapes : liste manquante`);
  else {
    const valides = v.etapes.filter((e, i) => verifierEtape(e, `${chemin}.etapes[${i}]`, erreurs)) as Etape[];
    const ids = new Set(valides.map((e) => e.id));
    if (ids.size !== valides.length) erreurs.push(`${chemin}.etapes : identifiants en double`);
    for (const e of valides)
      for (const d of e.apres)
        if (!ids.has(d))
          erreurs.push(`${chemin}.etapes : l’étape ${e.id} dépend d’une étape inconnue (${d})`);
  }
  return erreurs;
}

/** Lit un export Fournée (déjà décodé du JSON). Refuse tout fichier dont un seul élément est invalide. */
export function lireExport(donnees: unknown): Lecture {
  if (!estObjet(donnees) || donnees.format !== FORMAT_EXPORT)
    return { ok: false, erreurs: ['Ce fichier n’est pas un export de recettes Fournée.'] };
  if (donnees.version !== VERSION_EXPORT)
    return { ok: false, erreurs: [`Version d’export non prise en charge : ${String(donnees.version)}.`] };
  if (!Array.isArray(donnees.recettes) || !Array.isArray(donnees.photos) || !estChaine(donnees.exporteLe))
    return { ok: false, erreurs: ['Export incomplet : recettes, photos ou date manquantes.'] };

  const erreurs = verifierRecettesEtPhotos(donnees.recettes, donnees.photos, '');
  if (erreurs.length > 0) return { ok: false, erreurs };
  return { ok: true, contenu: donnees as unknown as Export };
}

/** Recettes et photos d’un fichier ; sans photos (`null`), les recettes peuvent en citer : elles sont ignorées. */
function verifierRecettesEtPhotos(recettes: unknown[], photos: unknown[] | null, prefixe: string): string[] {
  const erreurs = recettes.flatMap((r, i) => verifierRecette(r, `${prefixe}recettes[${i}]`));
  if (photos === null) return erreurs;
  photos.forEach((p, i) => {
    if (!estObjet(p) || !estChaine(p.id) || !estChaine(p.type) || !estChaine(p.donnees))
      erreurs.push(`${prefixe}photos[${i}] : photo invalide`);
  });
  const ids = new Set((photos as Objet[]).map((p) => p.id));
  (recettes as Objet[]).forEach((r, i) => {
    if (estObjet(r) && estListeDeChaines(r.photos))
      for (const id of r.photos)
        if (!ids.has(id)) erreurs.push(`${prefixe}recettes[${i}].photos : photo ${id} absente du fichier`);
  });
  return erreurs;
}

// Sauvegarde complète --------------------------------------------------------------------------------

/** Ce que peut contenir une sauvegarde ; une clé absente veut dire « non exportée ». */
export interface ContenuSauvegarde {
  recettes?: Recette[];
  photos?: PhotoExportee[];
  /** Fournée non terminée, ou `null` s’il n’y en avait pas. */
  semaine?: Fournee | null;
  historique?: Fournee[];
  plats?: Plat[];
  restes?: Reste[];
  adresses?: Adresse[];
  /** Sans `notificationDiner`, propre à chaque appareil. */
  reglages?: Omit<Reglages, 'notificationDiner'>;
}

export interface Sauvegarde {
  format: typeof FORMAT_SAUVEGARDE;
  version: number;
  exporteLe: string;
  contenu: ContenuSauvegarde;
}

/** Un fichier lu, quel que soit son format : l’ancien export devient une sauvegarde des seules recettes. */
export type LectureFichier =
  | { ok: true; format: 'recettes' | 'sauvegarde'; exporteLe: string; contenu: ContenuSauvegarde }
  | { ok: false; erreurs: string[] };

type Test = (x: unknown) => boolean;
const estListeDe =
  (test: Test): Test =>
  (x) =>
    Array.isArray(x) && x.every(test);
const ouNull =
  (test: Test): Test =>
  (x) =>
    x === null || test(x);
const estIdentifiant: Test = (x) => estChaine(x) && x !== '';

function verifierChamps(v: unknown, chemin: string, champs: [string, Test][], erreurs: string[]): void {
  if (!estObjet(v)) {
    erreurs.push(`${chemin} : valeur invalide`);
    return;
  }
  for (const [nom, test] of champs) if (!test(v[nom])) erreurs.push(`${chemin}.${nom} : valeur invalide`);
}

const estArticleLibre: Test = (x) => estObjet(x) && estIdentifiant(x.id) && estChaine(x.texte);
const estPlatDeFournee: Test = (x) => estObjet(x) && estChaine(x.recetteId) && estNombre(x.portions);
const estRepas: Test = (x) =>
  estObjet(x) &&
  estChaine(x.jour) &&
  (x.moment === 'midi' || x.moment === 'soir') &&
  estChaineOuNull(x.recetteId) &&
  estChaineOuNull(x.platId) &&
  (x.dehors === undefined || estBooleen(x.dehors));
const estEtatSession: Test = (x) =>
  estObjet(x) &&
  estNombre(x.debut) &&
  estObjet(x.figees) &&
  estListeDeChaines(x.faites) &&
  estNombre(x.prevue) &&
  estNombre(x.sequentielle);
const estBilan: Test = (x) =>
  estObjet(x) &&
  estChaine(x.termineeLe) &&
  ['dureePrevue', 'dureeReelle', 'dureeSequentielle', 'plats', 'portions'].every((k) => estNombre(x[k]));

const CHAMPS_FOURNEE: [string, Test][] = [
  ['id', estIdentifiant],
  ['statut', (x) => x === 'preparation' || x === 'session' || x === 'terminee'],
  ['sessionLe', estChaine],
  ['heure', estChaine],
  ['plats', estListeDe(estPlatDeFournee)],
  ['repas', estListeDe(estRepas)],
  ['coches', estListeDeChaines],
  ['libres', (x) => x === undefined || estListeDe(estArticleLibre)(x)],
  ['veilleFaite', estListeDeChaines],
  ['session', ouNull(estEtatSession)],
  ['bilan', ouNull(estBilan)],
  ['creeLe', estChaine],
  ['modifieLe', estChaine],
];
const CHAMPS_PLAT: [string, Test][] = [
  ['id', estIdentifiant],
  ['recetteId', estChaineOuNull],
  ['nom', estChaine],
  ['portions', estNombre],
  ['lieu', (x) => x === 'frigo' || x === 'congelateur'],
  ['prepareLe', estChaine],
  ['limite', estChaine],
  ['fourneeId', estChaineOuNull],
];
const CHAMPS_RESTE: [string, Test][] = [
  ['id', estIdentifiant],
  ['nom', estChaine],
  ['cle', estChaine],
  ['quantite', estNombreOuNull],
  ['unite', estChaineOuNull],
  ['vite', estBooleen],
  ['ajouteLe', estChaine],
];
const CHAMPS_ADRESSE: [string, Test][] = [
  ['id', estIdentifiant],
  ...(['nom', 'type', 'adresse', 'telephone', 'lien'] as const).map((k): [string, Test] => [k, estChaine]),
];
const CHAMPS_REGLAGES: [string, Test][] = [
  ['personnes', (x) => estNombre(x) && x >= 1],
  ['placard', estListeDeChaines],
  ['equipement', (x) => estObjet(x) && estNombre(x.feux) && estNombre(x.fours) && estNombre(x.cuisiniers)],
  ['participants', (x) => estListeDeChaines(x) && x.length > 0],
  ['laveVaisselle', estBooleen],
  ['heureDiner', estChaine],
  [
    'choixDuSoir',
    ouNull(
      (x) => estObjet(x) && estChaine(x.jour) && estChaineOuNull(x.recetteId) && estChaineOuNull(x.adresseId),
    ),
  ],
];

function verifierListe(v: unknown, nom: string, champs: [string, Test][], erreurs: string[]): void {
  if (!Array.isArray(v)) {
    erreurs.push(`${nom} : liste attendue`);
    return;
  }
  v.forEach((x, i) => verifierChamps(x, `${nom}[${i}]`, champs, erreurs));
}

/** Lit une sauvegarde complète. Une seule partie invalide et tout le fichier est refusé. */
export function lireSauvegarde(donnees: unknown): LectureFichier {
  if (!estObjet(donnees) || donnees.format !== FORMAT_SAUVEGARDE)
    return { ok: false, erreurs: ['Ce fichier n’est pas une sauvegarde Fournée.'] };
  if (!estNombre(donnees.version) || donnees.version > VERSION_SAUVEGARDE)
    return {
      ok: false,
      erreurs: [
        'Cette sauvegarde vient d’une version plus récente de Fournée. Mettez Fournée à jour, puis réessayez.',
      ],
    };
  if (donnees.version !== VERSION_SAUVEGARDE)
    return {
      ok: false,
      erreurs: [`Version de sauvegarde non prise en charge : ${String(donnees.version)}.`],
    };
  if (!estChaine(donnees.exporteLe) || !estObjet(donnees.contenu))
    return { ok: false, erreurs: ['Sauvegarde incomplète : date ou contenu manquants.'] };

  const c = donnees.contenu;
  const erreurs: string[] = [];
  if ('photos' in c && !('recettes' in c)) erreurs.push('photos : présentes sans les recettes');
  if ('recettes' in c) {
    if (!Array.isArray(c.recettes)) erreurs.push('recettes : liste attendue');
    else if ('photos' in c && !Array.isArray(c.photos)) erreurs.push('photos : liste attendue');
    else
      erreurs.push(
        ...verifierRecettesEtPhotos(c.recettes, 'photos' in c ? (c.photos as unknown[]) : null, ''),
      );
  }
  if ('semaine' in c && c.semaine !== null) {
    verifierChamps(c.semaine, 'semaine', CHAMPS_FOURNEE, erreurs);
    if (estObjet(c.semaine) && c.semaine.statut === 'terminee') erreurs.push('semaine : déjà terminée');
  }
  if ('historique' in c) {
    verifierListe(c.historique, 'historique', CHAMPS_FOURNEE, erreurs);
    if (Array.isArray(c.historique) && c.historique.some((f) => estObjet(f) && f.statut !== 'terminee'))
      erreurs.push('historique : une session n’est pas terminée');
  }
  if ('plats' in c) verifierListe(c.plats, 'plats', CHAMPS_PLAT, erreurs);
  if ('restes' in c) verifierListe(c.restes, 'restes', CHAMPS_RESTE, erreurs);
  if ('adresses' in c) verifierListe(c.adresses, 'adresses', CHAMPS_ADRESSE, erreurs);
  if ('reglages' in c) verifierChamps(c.reglages, 'reglages', CHAMPS_REGLAGES, erreurs);
  if (erreurs.length > 0) return { ok: false, erreurs };

  // Seules les parties connues sont gardées : une clé inconnue (version future compatible) est ignorée.
  const contenu: ContenuSauvegarde = {};
  for (const cle of [
    'recettes',
    'photos',
    'semaine',
    'historique',
    'plats',
    'restes',
    'adresses',
    'reglages',
  ] as const)
    if (cle in c) (contenu as Record<string, unknown>)[cle] = c[cle];
  return { ok: true, format: 'sauvegarde', exporteLe: donnees.exporteLe, contenu };
}

/** Lit un fichier importé : sauvegarde complète, ou ancien export des recettes (recette partagée comprise). */
export function lireFichier(donnees: unknown): LectureFichier {
  if (estObjet(donnees) && donnees.format === FORMAT_SAUVEGARDE) return lireSauvegarde(donnees);
  const ancien = lireExport(donnees);
  if (!ancien.ok) return ancien;
  const { recettes, photos, exporteLe } = ancien.contenu;
  return { ok: true, format: 'recettes', exporteLe, contenu: { recettes, photos } };
}
