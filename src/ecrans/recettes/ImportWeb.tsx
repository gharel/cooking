import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { annoncer } from '../../app/annonces';
import { Dialogue } from '../../app/Dialogue';
import { Icone } from '../../app/icones';
import { analyserIngredient } from '../../domaine/ingredients';
import type { Recette } from '../../domaine/modele';
import { lireRecetteWeb, type RecetteImportee } from '../../domaine/schema-org';
import { nouvelIdentifiant } from '../../donnees/base';
import { adresseRelais, chercherRecette } from '../../donnees/relais';
import { ouvrirEditeur } from './etat-editeur';

/** Import ouvert : contenu déjà connu (partage reçu d’une autre application) ou vide. */
export const importWeb = signal<{ texte: string; adresse: string } | null>(null);

function ImportWebOuvert({
  texteInitial,
  adresseInitiale,
}: {
  texteInitial: string;
  adresseInitiale: string;
}) {
  const [texte, setTexte] = useState(texteInitial);
  const [adresse, setAdresse] = useState(adresseInitiale);
  const [erreur, setErreur] = useState('');
  const [lecture, setLecture] = useState(false);
  const relais = adresseRelais() !== '';
  const fermer = () => (importWeb.value = null);
  /** Une page partagée vers Fournée : avec le relais, l’import de son adresse démarre seul. */
  useEffect(() => {
    if (relais && adresseInitiale) void importerAdresse(adresseInitiale);
  }, []);
  async function importerAdresse(cible = adresse) {
    setErreur('');
    setLecture(true);
    annoncer('Lecture de la page…');
    const resultat = await chercherRecette(cible);
    setLecture(false);
    if (!resultat.ok) {
      setErreur(resultat.message);
      return;
    }
    const lue = lireRecetteWeb(JSON.stringify(resultat.recette), resultat.adresse);
    if (!lue || (lue.ingredients.length === 0 && !lue.instructions)) {
      setErreur(
        'Cette page ne contient pas de recette lisible par Fournée. Collez le texte de la recette ci-dessous.',
      );
      return;
    }
    ouvrir(lue);
  }
  function lire() {
    const lue = lireRecetteWeb(texte, adresse.trim() || null);
    if (!lue || (lue.ingredients.length === 0 && !lue.instructions)) {
      setErreur('Aucune recette trouvée. Collez tout le code de la page, ou le texte de la recette.');
      return;
    }
    ouvrir(lue);
  }
  function ouvrir(lue: RecetteImportee) {
    const maintenant = new Date().toISOString();
    const modele: Recette = {
      id: nouvelIdentifiant('recette'),
      nom: lue.nom,
      sousTitre: null,
      note: null,
      portions: lue.portions ?? 4,
      vegetarien: false,
      soir: false,
      ingredients: lue.ingredients.map((l) => analyserIngredient(l)),
      etapes: [],
      conservation: { frigoJours: 3, congelateurMois: 3 },
      origine: { type: 'web', de: null, mot: null, source: lue.source },
      texteOriginal: lue.instructions || null,
      photos: [],
      creeLe: maintenant,
      modifieLe: maintenant,
    };
    fermer();
    ouvrirEditeur(null, modele);
  }
  return (
    <Dialogue
      id="titre-import-web"
      surtitre="Importer"
      titre="Depuis une page web"
      onFermer={fermer}
      pied={
        <>
          <button type="button" class="bouton bouton-secondaire" onClick={fermer}>
            Annuler
          </button>
          <button
            type="button"
            class={`bouton ${relais ? 'bouton-secondaire' : 'bouton-primaire'}`}
            onClick={lire}
          >
            <Icone nom="etincelles" />
            {relais ? 'Lire le texte collé' : 'Lire la recette'}
          </button>
        </>
      }
    >
      {erreur && (
        <p class="bandeau bandeau-alerte" role="alert">
          {erreur}
        </p>
      )}
      {relais ? (
        <>
          <p class="aide">
            Collez l’adresse de la recette : Fournée la lit. L’adresse passe par le relais de Fournée, qui va
            chercher la page et ne garde rien.
          </p>
          <label class="champ">
            <span>Adresse de la page</span>
            <input
              type="url"
              inputMode="url"
              placeholder="https://"
              value={adresse}
              onInput={(e) => setAdresse(e.currentTarget.value)}
            />
          </label>
          <div class="actions">
            <button
              type="button"
              class="bouton bouton-primaire"
              disabled={lecture || adresse.trim() === ''}
              onClick={() => void importerAdresse()}
            >
              <Icone nom="lien" />
              {lecture ? 'Lecture de la page…' : 'Importer depuis l’adresse'}
            </button>
          </div>
          <p class="aide">Si la page n’a pas de recette lisible, collez son code ou son texte :</p>
          <label class="champ">
            <span>Code de la page ou texte de la recette</span>
            <textarea rows={6} value={texte} onInput={(e) => setTexte(e.currentTarget.value)} />
          </label>
        </>
      ) : (
        <>
          <p class="aide">
            Sur la page de la recette, affichez le code source (ou partagez la page vers Fournée), copiez tout
            et collez-le ici. Le texte d’une recette fonctionne aussi. Le navigateur ne peut pas lire la page
            lui-même.
          </p>
          <label class="champ">
            <span>Code de la page ou texte de la recette</span>
            <textarea rows={8} value={texte} onInput={(e) => setTexte(e.currentTarget.value)} />
          </label>
          <label class="champ">
            <span>Adresse de la page (facultatif)</span>
            <input type="url" value={adresse} onInput={(e) => setAdresse(e.currentTarget.value)} />
          </label>
        </>
      )}
    </Dialogue>
  );
}

export function ImportWeb() {
  const ouvert = importWeb.value;
  return ouvert ? <ImportWebOuvert texteInitial={ouvert.texte} adresseInitiale={ouvert.adresse} /> : null;
}
