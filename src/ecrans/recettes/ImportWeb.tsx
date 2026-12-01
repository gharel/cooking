import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { Dialogue } from '../../app/Dialogue';
import { Icone } from '../../app/icones';
import { analyserIngredient } from '../../domaine/ingredients';
import type { Recette } from '../../domaine/modele';
import { lireRecetteWeb, type RecetteImportee } from '../../domaine/schema-org';
import { nouvelIdentifiant } from '../../donnees/base';
import { ouvrirEditeur } from './etat-editeur';
import { FavoriFournee } from './FavoriFournee';

/**
 * Import ouvert : contenu déjà connu (partage reçu d’une autre application, recette envoyée par le favori
 * « Vers Fournée ») ou vide. `auto` : lire tout de suite, sans attendre un geste.
 */
export const importWeb = signal<{ texte: string; adresse: string; auto?: boolean } | null>(null);

function ImportWebOuvert({
  texteInitial,
  adresseInitiale,
  auto,
}: {
  texteInitial: string;
  adresseInitiale: string;
  auto: boolean;
}) {
  const [texte, setTexte] = useState(texteInitial);
  const [adresse, setAdresse] = useState(adresseInitiale);
  const [erreur, setErreur] = useState('');
  const [favori, setFavori] = useState(false);
  const fermer = () => (importWeb.value = null);
  /** Recette envoyée par le favori : elle va droit à l’éditeur. */
  useEffect(() => {
    if (auto) lire();
  }, []);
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
          <button type="button" class="bouton bouton-primaire" onClick={lire}>
            <Icone nom="etincelles" />
            Lire la recette
          </button>
        </>
      }
    >
      {erreur && (
        <p class="bandeau bandeau-alerte" role="alert">
          {erreur}
        </p>
      )}
      <div class="astuce-favori">
        <p>
          <strong>En un geste :</strong> le favori « Vers Fournée » envoie ici la recette de la page que vous
          lisez.
        </p>
        <button type="button" class="bouton bouton-secondaire" onClick={() => setFavori(true)}>
          <Icone nom="lien" />
          Installer le favori
        </button>
      </div>
      <p class="aide">
        Sinon, sur la page de la recette, affichez le code source (ou partagez la page vers Fournée), copiez
        tout et collez-le ici. Le texte d’une recette fonctionne aussi.
      </p>
      <label class="champ">
        <span>Code de la page ou texte de la recette</span>
        <textarea rows={8} value={texte} onInput={(e) => setTexte(e.currentTarget.value)} />
      </label>
      <label class="champ">
        <span>Adresse de la page (facultatif)</span>
        <input type="url" value={adresse} onInput={(e) => setAdresse(e.currentTarget.value)} />
      </label>
      {favori && <FavoriFournee onFermer={() => setFavori(false)} />}
    </Dialogue>
  );
}

export function ImportWeb() {
  const ouvert = importWeb.value;
  return ouvert ? (
    <ImportWebOuvert
      texteInitial={ouvert.texte}
      adresseInitiale={ouvert.adresse}
      auto={ouvert.auto ?? false}
    />
  ) : null;
}
