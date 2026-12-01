import { useState } from 'preact/hooks';
import { annoncer } from '../app/annonces';
import { recettes } from '../app/bibliotheque-etat';
import { fournee, modifierFournee, modifierReglages, reglages } from '../app/fournee-etat';
import { Icone } from '../app/icones';
import { decouperArticles, listeDeCourses, texteDesCourses, type LigneCourses } from '../domaine/courses';
import { cleLibre, type ArticleLibre } from '../domaine/fournee';
import { platsDuSoir } from '../domaine/soir';
import { dateLongue } from '../domaine/dates';
import { nouvelIdentifiant } from '../donnees/base';

async function partager(texte: string): Promise<void> {
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Courses Fournée', text: texte });
      return;
    }
    await navigator.clipboard.writeText(texte);
    annoncer('Liste copiée : collez-la où vous voulez.');
  } catch (e) {
    if ((e as Error).name !== 'AbortError') annoncer('Partage impossible sur cet appareil.');
  }
}

const CLE_MASQUER = 'fournee:masquer-coches';
const lireMasquer = () => {
  try {
    return localStorage.getItem(CLE_MASQUER) === '1';
  } catch {
    return false;
  }
};

function Article({ ligne, coche }: { ligne: LigneCourses; coche: boolean }) {
  return (
    <li class={`article${coche ? ' coche' : ''}`}>
      <label>
        <input
          type="checkbox"
          checked={coche}
          onChange={(e) => {
            cocher(ligne.cle, e.currentTarget.checked);
          }}
        />
        <span class="article-texte">
          <span class="article-nom">{ligne.texte}</span>
          <span class="article-detail">{ligne.parts.map((p) => `${p.recette} ${p.texte}`).join(' · ')}</span>
        </span>
      </label>
      <button
        type="button"
        class="bouton bouton-texte bouton-petit"
        aria-label={`J’en ai déjà : ${ligne.texte}`}
        onClick={() => void modifierReglages((r) => ({ ...r, placard: [...r.placard, ligne.cle] }))}
      >
        J’en ai
      </button>
    </li>
  );
}

const cocher = (cle: string, oui: boolean) =>
  void modifierFournee((f) => ({
    ...f,
    coches: oui ? [...f.coches, cle] : f.coches.filter((c) => c !== cle),
  }));

/** Article ajouté à la main : à cocher comme les autres, ou à retirer. */
function Libre({ article, coche }: { article: ArticleLibre; coche: boolean }) {
  return (
    <li class={`article${coche ? ' coche' : ''}`}>
      <label>
        <input
          type="checkbox"
          checked={coche}
          onChange={(e) => cocher(cleLibre(article.id), e.currentTarget.checked)}
        />
        <span class="article-texte">
          <span class="article-nom">{article.texte}</span>
        </span>
      </label>
      <button
        type="button"
        class="bouton bouton-icone bouton-discret"
        aria-label={`Retirer ${article.texte}`}
        onClick={() =>
          void modifierFournee((f) => ({
            ...f,
            libres: (f.libres ?? []).filter((a) => a.id !== article.id),
            coches: f.coches.filter((c) => c !== cleLibre(article.id)),
          }))
        }
      >
        <Icone nom="croix" />
      </button>
    </li>
  );
}

/** Pain, lessive, fruits du goûter : ce que les recettes ne disent pas, sur la même liste. */
function AutresArticles({
  libres,
  coches,
}: {
  libres: readonly ArticleLibre[];
  coches: ReadonlySet<string>;
}) {
  const [texte, setTexte] = useState('');
  return (
    <section class="carte rayon autres-articles" aria-labelledby="rayon-libres">
      <h2 id="rayon-libres">
        Autres articles {libres.length > 0 && <span class="compte">{libres.length}</span>}
      </h2>
      <form
        class="ajout-article"
        onSubmit={(e) => {
          e.preventDefault();
          const nouveaux = decouperArticles(texte).map((t) => ({
            id: nouvelIdentifiant('article'),
            texte: t,
          }));
          if (nouveaux.length === 0) return;
          void modifierFournee((f) => ({ ...f, libres: [...(f.libres ?? []), ...nouveaux] }));
          setTexte('');
        }}
      >
        <label class="champ">
          <span class="visuellement-cache">Ajouter un article</span>
          <input
            type="text"
            value={texte}
            maxLength={200}
            autoComplete="off"
            enterKeyHint="done"
            placeholder="Pain, lessive, fruits…"
            onInput={(e) => setTexte(e.currentTarget.value)}
          />
        </label>
        <button type="submit" class="bouton bouton-secondaire">
          <Icone nom="plus" />
          Ajouter
        </button>
      </form>
      {libres.length > 0 && (
        <ul class="articles">
          {libres.map((a) => (
            <Libre key={a.id} article={a} coche={coches.has(cleLibre(a.id))} />
          ))}
        </ul>
      )}
    </section>
  );
}

export function Courses() {
  const [masquer, setMasquer] = useState(lireMasquer);
  const f = fournee.value;
  // Plats de la session, plus les recettes du soir prévues au planning (une portion par personne et par repas).
  const duSoir = f ? platsDuSoir(f, recettes.value, reglages.value.personnes) : [];
  const aAcheter = f ? [...f.plats, ...duSoir] : [];
  const liste = listeDeCourses(aAcheter, recettes.value, reglages.value.placard);
  const coches = new Set(f?.coches ?? []);
  const lignes = liste.rayons.flatMap((r) => r.lignes);
  const libres = f?.libres ?? [];
  const total = lignes.length + libres.length;
  const faites =
    lignes.filter((l) => coches.has(l.cle)).length + libres.filter((a) => coches.has(cleLibre(a.id))).length;

  return (
    <section class="vue" aria-labelledby="titre-courses">
      <div class="entete">
        <div>
          <p class="surtitre">Fournée</p>
          <h1 id="titre-courses" tabIndex={-1}>
            Courses
          </h1>
          <p class="sous-titre">
            {f
              ? `Pour la session du ${dateLongue(f.sessionLe)}${duSoir.length ? ' et les recettes du soir' : ''}`
              : 'Chargement'}{' '}
            · quantités regroupées, rangées par rayon
          </p>
        </div>
        {total > 0 && (
          <div class="actions">
            <button
              type="button"
              class="bouton bouton-secondaire"
              onClick={() => void partager(texteDesCourses(liste, [...coches], libres))}
            >
              <Icone nom="partage" />
              Partager
            </button>
          </div>
        )}
      </div>

      {total === 0 && liste.placard.length === 0 ? (
        <>
          <div class="carte a-venir">
            <span class="rond">
              <Icone nom="courses" />
            </span>
            <div class="a-venir-texte">
              <h2>Rien à acheter pour l’instant</h2>
              <p>
                Ajoutez les plats de la semaine : la liste se construit toute seule, une ligne par ingrédient.
              </p>
              <a class="bouton bouton-primaire" href="#semaine">
                <Icone nom="calendrier" />
                Choisir les plats
              </a>
            </div>
          </div>
          <AutresArticles libres={libres} coches={coches} />
        </>
      ) : (
        <>
          <div class="carte progression-courses">
            <p class="progression-texte">
              <span>
                <strong>
                  {faites} sur {total}
                </strong>{' '}
                articles dans le panier
              </span>
              <span>Disponible hors ligne</span>
            </p>
            <div class="jauge">
              <span style={{ width: `${total ? (faites / total) * 100 : 0}%` }} />
            </div>
            <label class="interrupteur">
              <input
                type="checkbox"
                checked={masquer}
                onChange={(e) => {
                  const oui = e.currentTarget.checked;
                  setMasquer(oui);
                  try {
                    localStorage.setItem(CLE_MASQUER, oui ? '1' : '0');
                  } catch {
                    // préférence non gardée
                  }
                }}
              />
              <span>Masquer les articles cochés</span>
            </label>
          </div>

          <div class={`rayons${masquer ? ' masquer' : ''}`}>
            <AutresArticles libres={libres} coches={coches} />
            {liste.rayons.map((r) => (
              <section key={r.rayon} class="carte rayon" aria-labelledby={`rayon-${r.rayon}`}>
                <h2 id={`rayon-${r.rayon}`}>
                  {r.nom} <span class="compte">{r.lignes.length}</span>
                </h2>
                <ul class="articles">
                  {r.lignes.map((l) => (
                    <Article key={l.cle} ligne={l} coche={coches.has(l.cle)} />
                  ))}
                </ul>
              </section>
            ))}
            {liste.placard.length > 0 && (
              <section class="carte rayon" aria-labelledby="rayon-placard">
                <h2 id="rayon-placard">
                  Au placard <span class="compte">{liste.placard.length}</span>
                </h2>
                <p class="aide">Les basiques supposés à la maison : vérifiez d’un coup d’œil.</p>
                <ul class="placard">
                  {liste.placard.map((l) => (
                    <li key={l.cle}>
                      <span>{l.texte}</span>
                      <button
                        type="button"
                        class="bouton bouton-texte bouton-petit"
                        aria-label={`À acheter : ${l.texte}`}
                        onClick={() =>
                          void modifierReglages((x) => ({
                            ...x,
                            placard: x.placard.filter((c) => c !== l.cle),
                          }))
                        }
                      >
                        À acheter
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </>
      )}
    </section>
  );
}
