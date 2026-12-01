import { describe, expect, it } from 'vitest';
import { nouvelleFournee } from '../../src/domaine/fournee';
import { REGLAGES_PAR_DEFAUT } from '../../src/domaine/reglages';
import {
  FORMAT_EXPORT,
  FORMAT_SAUVEGARDE,
  VERSION_EXPORT,
  VERSION_SAUVEGARDE,
  lireExport,
  lireFichier,
} from '../../src/domaine/validation';
import { recettesDeDepart } from '../../src/donnees/recettes-de-depart';

const exportValide = () => ({
  format: FORMAT_EXPORT,
  version: VERSION_EXPORT,
  exporteLe: '2026-11-25T10:00:00.000Z',
  recettes: structuredClone(recettesDeDepart().slice(0, 2)),
  photos: [] as unknown[],
});

describe('lireExport', () => {
  it('accepte un export valide', () => {
    const lecture = lireExport(exportValide());
    expect(lecture.ok).toBe(true);
  });

  it.each([
    ['un autre format', (e: ReturnType<typeof exportValide>) => ({ ...e, format: 'autre' })],
    ['une version inconnue', (e: ReturnType<typeof exportValide>) => ({ ...e, version: 2 })],
    ['sans liste de recettes', (e: ReturnType<typeof exportValide>) => ({ ...e, recettes: undefined })],
  ])('refuse %s', (_, abimer) => {
    expect(lireExport(abimer(exportValide())).ok).toBe(false);
  });

  it('refuse une recette sans nom, un poste inconnu ou une dépendance introuvable, en listant les erreurs', () => {
    const e = exportValide();
    const [premiere, seconde] = e.recettes as unknown as Record<string, unknown>[];
    if (!premiere || !seconde) throw new Error('jeu de test incomplet');
    premiere.nom = ' ';
    const [etape1, etape2] = seconde.etapes as Record<string, unknown>[];
    if (!etape1 || !etape2) throw new Error('jeu de test incomplet');
    etape1.poste = 'micro-ondes';
    etape2.apres = ['inexistante'];
    const lecture = lireExport(e);
    expect(lecture.ok).toBe(false);
    if (!lecture.ok) {
      expect(lecture.erreurs.join('\n')).toMatch(/nom manquant/);
      expect(lecture.erreurs.join('\n')).toMatch(/poste : valeur invalide/);
      expect(lecture.erreurs.join('\n')).toMatch(/étape inconnue \(inexistante\)/);
    }
  });

  it('refuse une recette qui renvoie à une photo absente du fichier', () => {
    const e = exportValide();
    (e.recettes[0] as { photos: string[] }).photos = ['photo-1'];
    expect(lireExport(e).ok).toBe(false);
  });

  it('n’accepte pas autre chose qu’un objet', () => {
    expect(lireExport(null).ok).toBe(false);
    expect(lireExport('texte').ok).toBe(false);
  });
});

const sauvegardeValide = () => {
  const semaine = nouvelleFournee('f-en-cours', '2026-11-25', '2026-11-25T10:00:00.000Z');
  const terminee = {
    ...nouvelleFournee('f-terminee', '2026-11-18', '2026-11-18T10:00:00.000Z'),
    statut: 'terminee' as const,
    bilan: {
      termineeLe: '2026-11-22T17:00:00.000Z',
      dureePrevue: 120,
      dureeReelle: 130,
      dureeSequentielle: 200,
      plats: 3,
      portions: 12,
    },
  };
  const { notificationDiner: _ignore, ...reglages } = REGLAGES_PAR_DEFAUT;
  void _ignore;
  return {
    format: FORMAT_SAUVEGARDE,
    version: VERSION_SAUVEGARDE,
    exporteLe: '2026-12-01T10:00:00.000Z',
    contenu: {
      recettes: structuredClone(recettesDeDepart().slice(0, 2)),
      photos: [] as unknown[],
      semaine,
      historique: [terminee],
      plats: [
        {
          id: 'plat-1',
          recetteId: 'depart-dahl',
          nom: 'Dahl de lentilles',
          portions: 4,
          lieu: 'frigo',
          prepareLe: '2026-11-29',
          limite: '2026-12-02',
          fourneeId: null,
        },
      ],
      restes: [
        {
          id: 'reste-1',
          nom: 'courgette',
          cle: 'courgette',
          quantite: 0.5,
          unite: null,
          vite: true,
          ajouteLe: '2026-11-30',
        },
      ],
      adresses: [{ id: 'a1', nom: 'Chez Lucie', type: 'Pizzas', adresse: '', telephone: '', lien: '' }],
      reglages,
    } as Record<string, unknown>,
  };
};

describe('lireFichier : sauvegarde complète', () => {
  it('accepte une sauvegarde valide et ignore une partie inconnue', () => {
    const fichier = sauvegardeValide();
    fichier.contenu.futur = { rien: true };
    const lu = lireFichier(fichier);
    expect(lu.ok).toBe(true);
    if (!lu.ok) return;
    expect(lu.format).toBe('sauvegarde');
    expect(Object.keys(lu.contenu)).toEqual([
      'recettes',
      'photos',
      'semaine',
      'historique',
      'plats',
      'restes',
      'adresses',
      'reglages',
    ]);
  });

  it('accepte une sauvegarde partielle, et des recettes sans leurs photos', () => {
    const fichier = sauvegardeValide();
    const recettes = fichier.contenu.recettes as { photos: string[] }[];
    if (recettes[0]) recettes[0].photos = ['photo-absente'];
    fichier.contenu = { recettes };
    const lu = lireFichier(fichier);
    expect(lu.ok && Object.keys(lu.contenu)).toEqual(['recettes']);
  });

  it('refuse une version plus récente en invitant à mettre Fournée à jour', () => {
    const lu = lireFichier({ ...sauvegardeValide(), version: VERSION_SAUVEGARDE + 1 });
    expect(lu.ok).toBe(false);
    expect(!lu.ok && lu.erreurs[0]).toContain('Mettez Fournée à jour');
  });

  it('refuse tout le fichier si une seule partie est invalide', () => {
    const casse = (modifier: (c: Record<string, unknown>) => void) => {
      const fichier = sauvegardeValide();
      modifier(fichier.contenu);
      const lu = lireFichier(fichier);
      return lu.ok ? [] : lu.erreurs;
    };
    expect(casse((c) => (((c.plats as { lieu: string }[])[0] ?? { lieu: '' }).lieu = 'cave'))).toEqual([
      'plats[0].lieu : valeur invalide',
    ]);
    expect(casse((c) => ((c.semaine as { statut: string }).statut = 'terminee'))).toEqual([
      'semaine : déjà terminée',
    ]);
    expect(
      casse((c) => (((c.historique as { statut: string }[])[0] ?? { statut: '' }).statut = 'session')),
    ).toEqual(['historique : une session n’est pas terminée']);
    expect(casse((c) => delete c.recettes)).toEqual(['photos : présentes sans les recettes']);
    expect(casse((c) => ((c.reglages as { participants: string[] }).participants = []))).toEqual([
      'reglages.participants : valeur invalide',
    ]);
    expect(casse((c) => (c.adresses = 'aucune'))).toEqual(['adresses : liste attendue']);
    expect(casse((c) => ((c.semaine as { libres: unknown }).libres = [{ id: '', texte: 'Pain' }]))).toEqual([
      'semaine.libres : valeur invalide',
    ]);
    expect(casse((c) => ((c.semaine as { libres: unknown }).libres = [{ id: 'a1', texte: 'Pain' }]))).toEqual(
      [],
    );
  });

  it('lit toujours l’ancien export des recettes', () => {
    const lu = lireFichier(exportValide());
    expect(lu.ok && lu.format).toBe('recettes');
    expect(lu.ok && Object.keys(lu.contenu)).toEqual(['recettes', 'photos']);
    expect(lireFichier({ format: 'autre' }).ok).toBe(false);
  });
});
