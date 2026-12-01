import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { annoncer } from '../../app/annonces';
import { rafraichir } from '../../app/bibliotheque-etat';
import { Dialogue } from '../../app/Dialogue';
import { attendreEcritures, demarrerFournee, fournee, reglages } from '../../app/fournee-etat';
import { chargerDerniereSession } from '../../app/historique-etat';
import { Icone } from '../../app/icones';
import { rafraichirStock } from '../../app/stock-etat';
import {
  choixImport,
  dateDuFichier,
  lignesParties,
  reglagesParDefaut,
  semaineRemplie,
  texteBilan,
  type Partie,
} from '../../domaine/sauvegarde';
import type { ContenuSauvegarde } from '../../domaine/validation';
import { obtenirBase } from '../../donnees/base';
import { importerSauvegarde, inventaireFichier } from '../../donnees/echange';
import { ListeParties } from './ListeParties';

/** Sauvegarde complète lue et vérifiée, en attente du choix de ce qu’on en importe (spec 010). */
export const importOuvert = signal<{ exporteLe: string; contenu: ContenuSauvegarde } | null>(null);

function DialogueImportOuvert({ exporteLe, contenu }: { exporteLe: string; contenu: ContenuSauvegarde }) {
  const lignes = lignesParties(inventaireFichier(contenu));
  const [choix, setChoix] = useState<Set<Partie>>(() =>
    choixImport(lignes, {
      semaineRemplie: semaineRemplie(fournee.value),
      reglagesParDefaut: reglagesParDefaut(reglages.value),
    }),
  );
  const [enCours, setEnCours] = useState(false);
  const fermer = () => (importOuvert.value = null);
  async function importer() {
    setEnCours(true);
    await attendreEcritures();
    const bilan = await importerSauvegarde(obtenirBase(), contenu, choix);
    // Tout ce qui est en mémoire est relu : les écrans montrent tout de suite ce qui vient d’arriver.
    await Promise.all([rafraichir(), demarrerFournee(), rafraichirStock(), chargerDerniereSession()]);
    if (bilan.adresses) await import('../../app/soir-etat').then((m) => m.demarrerAdresses());
    fermer();
    annoncer(texteBilan(bilan));
  }
  return (
    <Dialogue
      id="titre-import"
      surtitre="Sauvegarde"
      titre="Que voulez-vous importer ?"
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
            disabled={choix.size === 0 || enCours}
            onClick={() => void importer()}
          >
            <Icone nom="importer" />
            Importer
          </button>
        </>
      }
    >
      <p class="aide">
        Sauvegarde du {dateDuFichier(exporteLe)}. Ce qui est déjà sur cet appareil est gardé : seul ce qui
        manque est ajouté, sauf la semaine en cours et les réglages, qui remplacent les vôtres si vous les
        cochez.
      </p>
      <ListeParties lignes={lignes} choix={choix} onChoix={setChoix} vide="vide dans ce fichier" avertir />
    </Dialogue>
  );
}

export function DialogueImport() {
  const ouvert = importOuvert.value;
  return ouvert ? <DialogueImportOuvert exporteLe={ouvert.exporteLe} contenu={ouvert.contenu} /> : null;
}
