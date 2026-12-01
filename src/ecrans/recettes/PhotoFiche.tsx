import { Dialogue } from '../../app/Dialogue';
import { plateforme } from '../../domaine/installation';

/**
 * « Depuis une photo » (spec 011, partie B1) : les téléphones lisent déjà le texte d’une photo, sur
 * l’appareil ; on y conduit au lieu de télécharger un moteur de reconnaissance.
 */
export function PhotoFiche({ onFermer }: { onFermer: () => void }) {
  const p = plateforme(navigator.userAgent, navigator.maxTouchPoints);
  return (
    <Dialogue
      id="titre-photo-fiche"
      surtitre="Recette racontée"
      titre="Depuis une photo de la fiche"
      onFermer={onFermer}
      etroit
      pied={
        <button type="button" class="bouton bouton-primaire" onClick={onFermer}>
          Compris
        </button>
      }
    >
      {p === 'ios' && (
        <>
          <p class="aide">L’iPhone lit le texte d’une fiche, imprimée ou bien écrite à la main.</p>
          <ol class="etapes-aide">
            <li>Touchez « Compris », puis le champ « La recette, telle qu’on la raconte ».</li>
            <li>
              Touchez-le encore et choisissez « Analyser le texte » (ou l’icône de texte encadré du clavier).
            </li>
            <li>Visez la fiche : le texte apparaît dans le champ ; touchez « Insérer ».</li>
          </ol>
          <p class="aide">
            Autre façon : dans Photos, ouvrez la photo de la fiche, touchez longuement le texte, puis « Tout
            sélectionner » et « Copier », et collez-le dans le champ.
          </p>
        </>
      )}
      {p === 'android' && (
        <ol class="etapes-aide">
          <li>Ouvrez la photo de la fiche dans Google Photos (ou l’appareil photo) et touchez « Lens ».</li>
          <li>Choisissez « Texte », sélectionnez tout, puis « Copier ».</li>
          <li>Revenez ici et collez le texte dans le champ « La recette, telle qu’on la raconte ».</li>
        </ol>
      )}
      {p === 'autre' && (
        <ol class="etapes-aide">
          <li>
            Sur Mac, ouvrez la photo dans Aperçu ou Photos : son texte se sélectionne et se copie comme celui
            d’une page.
          </li>
          <li>
            Sur Windows, l’Outil Capture d’écran sait copier le texte d’une image (« Actions de texte »).
          </li>
          <li>Collez le texte dans le champ « La recette, telle qu’on la raconte ».</li>
        </ol>
      )}
      <p class="aide">
        Relisez le texte, puis « Proposer les étapes ». La photo peut aussi être gardée avec la recette : «
        Ajouter une photo de la fiche ».
      </p>
    </Dialogue>
  );
}
