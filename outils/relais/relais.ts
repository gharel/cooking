/**
 * Relais de Fournée (spec 011, partie A ; ADR 0005), déployé comme Cloudflare Worker : va chercher une page
 * de recette et ne renvoie que sa recette schema.org (JSON-LD). Ne garde rien, n’envoie aucun cookie.
 *
 * GET /?adresse=https://… → 200 { recette, adresse } ou une erreur { erreur: 'adresse' | 'origine' |
 * 'injoignable' | 'delai' | 'refus' | 'trop-gros' | 'aucune-recette' }.
 */

const ORIGINES = new Set(['https://gharel.github.io']);
/** Développement et tests : `npm run dev`, `npm run apercu`, ports des tests e2e. */
const ORIGINE_LOCALE = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;
const TAILLE_MAX = 3_000_000;
const DELAI_MS = 8000;
const AGENT = 'Mozilla/5.0 (compatible; FourneeRelais/1.0; +https://gharel.github.io/cooking/)';

type Json = null | boolean | number | string | Json[] | { [cle: string]: Json };
type Chercher = (adresse: string, options: RequestInit) => Promise<Response>;

export const origineAutorisee = (origine: string): boolean =>
  ORIGINES.has(origine) || ORIGINE_LOCALE.test(origine);

/** Une adresse web complète, `http` ou `https` seulement ; sinon null. */
export function adresseAcceptee(texte: string): URL | null {
  try {
    const u = new URL(texte.trim());
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname !== '' ? u : null;
  } catch {
    return null;
  }
}

/** Tous les objets d’un JSON-LD : listes et `@graph` compris. */
function* noeuds(json: Json): Generator<{ [cle: string]: Json }> {
  if (Array.isArray(json)) for (const x of json) yield* noeuds(x);
  else if (json && typeof json === 'object') {
    yield json;
    const graphe = json['@graph'];
    if (graphe !== undefined) yield* noeuds(graphe);
  }
}

const estRecette = (n: { [cle: string]: Json }): boolean => {
  const type = n['@type'];
  return type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'));
};

/** La première recette schema.org trouvée dans les blocs JSON-LD d’une page, ou null. */
export function extraireRecette(html: string): { [cle: string]: Json } | null {
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let json: Json;
    try {
      json = JSON.parse((m[1] ?? '').trim()) as Json;
    } catch {
      continue;
    }
    for (const n of noeuds(json)) if (estRecette(n)) return n;
  }
  return null;
}

/** Lit le corps d’une réponse sans dépasser `max` octets. */
async function lireLimite(reponse: Response, max: number): Promise<string> {
  const lecteur = reponse.body?.getReader();
  if (!lecteur) return '';
  const morceaux: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await lecteur.cancel();
      throw new Error('trop-gros');
    }
    morceaux.push(value);
  }
  const tout = new Uint8Array(total);
  let position = 0;
  for (const m of morceaux) {
    tout.set(m, position);
    position += m.byteLength;
  }
  return new TextDecoder().decode(tout);
}

function repondre(corps: Json | null, statut: number, origine: string | null): Response {
  const entetes: Record<string, string> = { 'cache-control': 'no-store', vary: 'Origin' };
  if (corps !== null) entetes['content-type'] = 'application/json; charset=utf-8';
  if (origine) {
    entetes['access-control-allow-origin'] = origine;
    entetes['access-control-allow-methods'] = 'GET';
  }
  return new Response(corps === null ? null : JSON.stringify(corps), { status: statut, headers: entetes });
}

export async function traiter(requete: Request, chercher: Chercher = fetch): Promise<Response> {
  const origine = requete.headers.get('Origin');
  const autorisee = origine && origineAutorisee(origine) ? origine : null;
  if (requete.method === 'OPTIONS') return repondre(null, 204, autorisee);
  if (requete.method !== 'GET') return repondre({ erreur: 'methode' }, 405, autorisee);
  if (!autorisee) return repondre({ erreur: 'origine' }, 403, null);
  const adresse = adresseAcceptee(new URL(requete.url).searchParams.get('adresse') ?? '');
  if (!adresse) return repondre({ erreur: 'adresse' }, 400, autorisee);

  let page: Response;
  try {
    page = await chercher(adresse.href, {
      headers: { accept: 'text/html,application/xhtml+xml', 'user-agent': AGENT },
      redirect: 'follow',
      signal: AbortSignal.timeout(DELAI_MS),
    });
  } catch (e) {
    const delai = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return repondre({ erreur: delai ? 'delai' : 'injoignable' }, 502, autorisee);
  }
  if (!page.ok) return repondre({ erreur: 'refus', statut: page.status }, 502, autorisee);
  let html: string;
  try {
    html = await lireLimite(page, TAILLE_MAX);
  } catch {
    return repondre({ erreur: 'trop-gros' }, 502, autorisee);
  }
  const recette = extraireRecette(html);
  if (!recette) return repondre({ erreur: 'aucune-recette' }, 404, autorisee);
  return repondre({ recette, adresse: page.url || adresse.href }, 200, autorisee);
}

export default { fetch: (requete: Request): Promise<Response> => traiter(requete) };
