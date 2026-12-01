import { describe, expect, it } from 'vitest';
import { adresseAcceptee, extraireRecette, origineAutorisee, traiter } from '../../outils/relais/relais';

const RECETTE = { '@type': 'Recipe', name: 'Tarte aux pommes', recipeIngredient: ['4 pommes'] };
const page = (jsonld: unknown) =>
  `<html><head><script type="application/ld+json">${JSON.stringify(jsonld)}</script></head><body>…</body></html>`;

const requete = (
  adresse: string | null,
  origine: string | null = 'https://gharel.github.io',
  methode = 'GET',
) =>
  new Request(`https://relais.exemple/${adresse === null ? '' : `?adresse=${encodeURIComponent(adresse)}`}`, {
    method: methode,
    headers: origine ? { Origin: origine } : {},
  });

const reponse =
  (corps: string, statut = 200) =>
  async () =>
    new Response(corps, { status: statut });
const corps = async (r: Response) => (await r.json()) as Record<string, unknown>;

describe('relais : règles', () => {
  it('n’accepte que des adresses http et https complètes', () => {
    expect(adresseAcceptee('https://exemple.fr/tarte')?.href).toBe('https://exemple.fr/tarte');
    expect(adresseAcceptee(' http://exemple.fr ')?.hostname).toBe('exemple.fr');
    for (const refusee of ['file:///etc/passwd', 'javascript:alert(1)', 'ftp://exemple.fr', 'exemple.fr', ''])
      expect(adresseAcceptee(refusee), refusee).toBeNull();
  });

  it('ne répond qu’aux origines de Fournée', () => {
    expect(origineAutorisee('https://gharel.github.io')).toBe(true);
    expect(origineAutorisee('http://localhost:4182')).toBe(true);
    expect(origineAutorisee('https://gharel.github.io.pirate.fr')).toBe(false);
    expect(origineAutorisee('https://exemple.fr')).toBe(false);
  });

  it('trouve la recette dans le JSON-LD : seule, dans une liste ou dans un @graph', () => {
    expect(extraireRecette(page(RECETTE))?.name).toBe('Tarte aux pommes');
    expect(extraireRecette(page([{ '@type': 'WebSite' }, RECETTE]))?.name).toBe('Tarte aux pommes');
    expect(
      extraireRecette(
        page({ '@graph': [{ '@type': 'Organization' }, { ...RECETTE, '@type': ['Recipe', 'Thing'] }] }),
      )?.name,
    ).toBe('Tarte aux pommes');
    expect(extraireRecette(page({ '@type': 'Article' }))).toBeNull();
    expect(extraireRecette('<script type="application/ld+json">{ cassé</script>')).toBeNull();
  });
});

describe('relais : réponses', () => {
  it('renvoie la seule recette de la page, avec l’en-tête CORS de l’origine', async () => {
    let appel = '';
    const r = await traiter(requete('https://exemple.fr/tarte'), async (url) => {
      appel = url;
      return new Response(page([{ '@type': 'WebSite', name: 'Le site' }, RECETTE]));
    });
    expect(appel).toBe('https://exemple.fr/tarte');
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-origin')).toBe('https://gharel.github.io');
    expect(await corps(r)).toEqual({ recette: RECETTE, adresse: 'https://exemple.fr/tarte' });
  });

  it('refuse une autre origine, une mauvaise adresse ou une autre méthode', async () => {
    const autre = await traiter(requete('https://exemple.fr', 'https://pirate.fr'), reponse(page(RECETTE)));
    expect(autre.status).toBe(403);
    expect(autre.headers.get('access-control-allow-origin')).toBeNull();
    expect((await traiter(requete('https://exemple.fr', null), reponse(page(RECETTE)))).status).toBe(403);
    const mauvaise = await traiter(requete('file:///etc/passwd'), reponse(page(RECETTE)));
    expect([mauvaise.status, (await corps(mauvaise)).erreur]).toEqual([400, 'adresse']);
    expect((await traiter(requete(null), reponse(''))).status).toBe(400);
    expect((await traiter(requete('https://exemple.fr', undefined, 'POST'), reponse(''))).status).toBe(405);
  });

  it('répond à la demande préalable du navigateur (OPTIONS)', async () => {
    const r = await traiter(requete(null, 'http://localhost:5173', 'OPTIONS'), reponse(''));
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
  });

  it('dit pourquoi une page ne donne rien', async () => {
    const erreur = async (chercher: Parameters<typeof traiter>[1]) => {
      const r = await traiter(requete('https://exemple.fr/tarte'), chercher);
      return [r.status, (await corps(r)).erreur];
    };
    expect(await erreur(reponse(page({ '@type': 'Article' })))).toEqual([404, 'aucune-recette']);
    expect(await erreur(reponse('Interdit', 403))).toEqual([502, 'refus']);
    expect(await erreur(reponse('x'.repeat(3_000_001)))).toEqual([502, 'trop-gros']);
    expect(
      await erreur(async () => {
        throw new DOMException('trop long', 'TimeoutError');
      }),
    ).toEqual([502, 'delai']);
    expect(
      await erreur(async () => {
        throw new TypeError('fetch failed');
      }),
    ).toEqual([502, 'injoignable']);
  });
});
