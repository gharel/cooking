import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { Dialogue } from '../../app/Dialogue';
import { Icone } from '../../app/icones';
import { telechargerExport } from '../../app/sauvegarde-etat';
import { choixExport, lignesParties, type LignePartie, type Partie } from '../../domaine/sauvegarde';
import { obtenirBase } from '../../donnees/base';
import { inventaireAppareil, lireDonneesAppareil } from '../../donnees/echange';
import { ListeParties } from './ListeParties';

/** « Exporter » (Recettes) : choisir ce que contient la sauvegarde (spec 010). */
export const exportOuvert = signal(false);

function DialogueExportOuvert() {
  const [lignes, setLignes] = useState<LignePartie[] | null>(null);
  const [choix, setChoix] = useState<Set<Partie>>(new Set());
  const fermer = () => (exportOuvert.value = false);
  useEffect(() => {
    void lireDonneesAppareil(obtenirBase()).then((d) => {
      const l = lignesParties(inventaireAppareil(d));
      setLignes(l);
      setChoix(choixExport(l));
    });
  }, []);
  async function telecharger() {
    await telechargerExport(choix);
    fermer();
  }
  return (
    <Dialogue
      id="titre-export"
      surtitre="Sauvegarde"
      titre="Que voulez-vous exporter ?"
      onFermer={fermer}
      etroit
      pied={
        <>
          <button type="button" class="bouton bouton-secondaire" onClick={fermer}>
            Annuler
          </button>
          <button
            type="button"
            class="bouton bouton-primaire"
            disabled={choix.size === 0}
            onClick={() => void telecharger()}
          >
            <Icone nom="exporter" />
            Télécharger
          </button>
        </>
      }
    >
      <p class="aide">
        Un seul fichier, à garder hors du téléphone (ordinateur, nuage, courriel). Tout cocher sert à changer
        d’appareil ; les recettes seules, à les envoyer à un proche.
      </p>
      {lignes ? (
        <ListeParties lignes={lignes} choix={choix} onChoix={setChoix} vide="rien pour l’instant" />
      ) : (
        <p class="aide">Lecture de vos données…</p>
      )}
    </Dialogue>
  );
}

export function DialogueExport() {
  return exportOuvert.value ? <DialogueExportOuvert /> : null;
}
