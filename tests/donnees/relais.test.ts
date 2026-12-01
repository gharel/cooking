import { afterEach, describe, expect, it } from 'vitest';
import { chercherRecette } from '../../src/donnees/relais';

const globalTest = globalThis as { fourneeRelais?: string };
afterEach(() => {
  delete globalTest.fourneeRelais;
});

const json =
  (corps: unknown, statut = 200) =>
  async () =>
    new Response(JSON.stringify(corps), { status: statut, headers: { 'content-type': 'application/json' } });

describe('import par adresse : client du relais', () => {
  it('sans relais en ligne, rien n’est demandé', async () => {
    globalTest.fourneeRelais = '';
    let appele = false;
    const r = await chercherRecette('https://exemple.fr/tarte', async () => {
      appele = true;
      return new Response('{}');
    });
    expect(r.ok).toBe(false);
    expect(appele).toBe(false);
  });

  it('demande la recette au relais, adresse encodée', async () => {
    globalTest.fourneeRelais = 'https://relais.exemple/';
    let appel = '';
    const r = await chercherRecette(' https://exemple.fr/tarte?x=1&y=2 ', async (url) => {
      appel = url;
      return json({ recette: { name: 'Tarte' }, adresse: 'https://exemple.fr/tarte?x=1&y=2' })();
    });
    expect(appel).toBe('https://relais.exemple/?adresse=https%3A%2F%2Fexemple.fr%2Ftarte%3Fx%3D1%26y%3D2');
    expect(r).toEqual({ ok: true, recette: { name: 'Tarte' }, adresse: 'https://exemple.fr/tarte?x=1&y=2' });
  });

  it('traduit les erreurs en messages qui proposent le collage', async () => {
    globalTest.fourneeRelais = 'https://relais.exemple/';
    const message = async (chercher: (url: string) => Promise<Response>, adresse = 'https://exemple.fr') => {
      const r = await chercherRecette(adresse, chercher);
      return r.ok ? '' : r.message;
    };
    expect(await message(json({ erreur: 'aucune-recette' }, 404))).toContain('pas de recette lisible');
    expect(await message(json({ erreur: 'refus' }, 502))).toContain('Collez le texte');
    expect(await message(json({ erreur: 'inconnue' }, 500))).toContain('n’a pas pu être lue');
    expect(
      await message(async () => {
        throw new TypeError('réseau');
      }),
    ).toContain('ne répond pas');
    expect(await message(json({}), 'exemple.fr')).toContain('http:// ou https://');
  });
});
