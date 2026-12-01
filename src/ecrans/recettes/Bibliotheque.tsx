import { useRef, useState } from 'preact/hooks';
import { annoncer } from '../../app/annonces';
import { chargee, manquantes, persistant, rafraichir, recettes } from '../../app/bibliotheque-etat';
import { Icone } from '../../app/icones';
import { RappelSauvegarde } from '../../app/RappelSauvegarde';
import { ancreFiche } from '../../app/routage';
import { FILTRES, filtrerRecettes, ingredientCorrespondant, type Filtre } from '../../domaine/bibliotheque';
import { lireFichier as lireFichierImporte } from '../../domaine/validation';
import { obtenirBase } from '../../donnees/base';
import { importer } from '../../donnees/echange';
import { installerRecettesDeDepart } from '../../donnees/recettes';
import { Etiquettes, resume, teinte } from './commun';
import { exportOuvert } from './DialogueExport';
import { importOuvert } from './DialogueImport';
import { ouvrirEditeur } from './etat-editeur';
import { importWeb } from './ImportWeb';
import { MenuActions } from './MenuActions';

const CLE_AVERTISSEMENT = 'fournee:avertissement-stockage-vu';
const avertissementDejaVu = () => {
  try {
    return localStorage.getItem(CLE_AVERTISSEMENT) === '1';
  } catch {
    return false;
  }
};

export function Bibliotheque({ message }: { message?: string | undefined }) {
  const [avertissementVu, setAvertissementVu] = useState(avertissementDejaVu);
  const [texte, setTexte] = useState('');
  const [filtres, setFiltres] = useState<Filtre[]>([]);
  const [erreursImport, setErreursImport] = useState<string[]>([]);
  const fichier = useRef<HTMLInputElement>(null);
  const liste = filtrerRecettes(recettes.value, texte, filtres);
  const total = recettes.value.length;

  const basculer = (f: Filtre) => setFiltres((l) => (l.includes(f) ? l.filter((x) => x !== f) : [...l, f]));

  async function lireFichier(e: Event) {
    const champ = e.currentTarget as HTMLInputElement;
    const choisi = champ.files?.[0];
    champ.value = '';
    if (!choisi) return;
    let donnees: unknown;
    try {
      donnees = JSON.parse(await choisi.text());
    } catch {
      setErreursImport(['Ce fichier n’est pas un fichier JSON lisible.']);
      return;
    }
    // Sauvegarde complète : on choisit ce qu’on en importe ; ancien export : les recettes, comme avant.
    const lecture = lireFichierImporte(donnees);
    if (lecture.ok && lecture.format === 'sauvegarde') {
      setErreursImport([]);
      importOuvert.value = { exporteLe: lecture.exporteLe, contenu: lecture.contenu };
      return;
    }
    const resultat = lecture.ok ? await importer(obtenirBase(), donnees) : lecture;
    if (!resultat.ok) {
      setErreursImport(resultat.erreurs);
      return;
    }
    setErreursImport([]);
    await rafraichir();
    const ignorees = resultat.ignorees.length ? `, ${resultat.ignorees.length} déjà présentes ignorées` : '';
    annoncer(
      `${resultat.ajoutees} recette${resultat.ajoutees > 1 ? 's' : ''} importée${resultat.ajoutees > 1 ? 's' : ''}${ignorees}.`,
    );
  }

  return (
    <section class="vue" aria-labelledby="titre-recettes">
      <div class="entete">
        <div>
          <p class="surtitre">Bibliothèque</p>
          <h1 id="titre-recettes" tabIndex={-1}>
            Recettes
          </h1>
          <p class="sous-titre">
            {chargee.value ? `${total} recette${total > 1 ? 's' : ''}` : 'Chargement'} · des étapes
            structurées pour orchestrer la session
          </p>
        </div>
        <div class="actions actions-principales">
          <button type="button" class="bouton bouton-primaire" onClick={() => ouvrirEditeur(null)}>
            <Icone nom="plus" />
            Nouvelle recette
          </button>
          <MenuActions
            libelle="Importer"
            icone="importer"
            actions={[
              {
                libelle: 'Depuis une page web',
                icone: 'livre',
                faire: () => (importWeb.value = { texte: '', adresse: '' }),
              },
              { libelle: 'Depuis un fichier', icone: 'importer', faire: () => fichier.current?.click() },
            ]}
          />
          <input
            ref={fichier}
            type="file"
            accept=".json,application/json"
            class="visuellement-cache"
            tabIndex={-1}
            aria-hidden="true"
            onChange={lireFichier}
          />
          <button type="button" class="bouton bouton-secondaire" onClick={() => (exportOuvert.value = true)}>
            <Icone nom="exporter" />
            Exporter
          </button>
        </div>
      </div>

      {message && <p class="bandeau bandeau-info">{message}</p>}
      {erreursImport.length > 0 && (
        <div class="bandeau bandeau-alerte" role="alert">
          <p>
            <strong>Import refusé, rien n’a été modifié.</strong>
          </p>
          <ul>
            {erreursImport.slice(0, 5).map((e) => (
              <li key={e}>{e}</li>
            ))}
            {erreursImport.length > 5 && <li>Et {erreursImport.length - 5} autres erreurs.</li>}
          </ul>
        </div>
      )}
      {persistant.value === false && !avertissementVu && (
        <div class="bandeau bandeau-info bandeau-fermable">
          <p>
            Vos recettes restent sur cet appareil, mais le navigateur peut les effacer (sur iPhone, après 7
            jours sans visite). Installez Fournée sur l’écran d’accueil et exportez de temps en temps.
          </p>
          <button
            type="button"
            class="bouton bouton-secondaire bouton-petit"
            onClick={() => {
              setAvertissementVu(true);
              try {
                localStorage.setItem(CLE_AVERTISSEMENT, '1');
              } catch {
                // stockage bloqué : l’avertissement reviendra à la prochaine visite
              }
            }}
          >
            Compris
          </button>
        </div>
      )}
      <RappelSauvegarde />

      <div class="outils-recettes">
        <label class="recherche">
          <Icone nom="recherche" />
          <input
            type="search"
            value={texte}
            onInput={(e) => setTexte(e.currentTarget.value)}
            placeholder="Recette ou ingrédient"
            aria-label="Rechercher une recette ou un ingrédient"
          />
        </label>
        <div class="puces-filtre" role="group" aria-label="Filtres">
          {FILTRES.map((f) => (
            <button
              key={f.id}
              type="button"
              class="puce-filtre"
              aria-pressed={filtres.includes(f.id) ? 'true' : 'false'}
              onClick={() => basculer(f.id)}
            >
              {f.nom}
            </button>
          ))}
        </div>
      </div>

      <p class="visuellement-cache" aria-live="polite">
        {liste.length} recette{liste.length > 1 ? 's' : ''} affichée{liste.length > 1 ? 's' : ''}
      </p>
      {liste.length > 0 ? (
        <ul class="cartes-recettes">
          {liste.map((r) => {
            const avec = ingredientCorrespondant(r, texte);
            return (
              <li key={r.id}>
                <a class={`carte-recette teinte-${teinte(r.id)}`} href={ancreFiche(r.id)}>
                  <span class="carte-recette-visuel">
                    <svg class="icone" aria-hidden="true">
                      <use href={`#i-${r.origine.type === 'famille' ? 'coeur' : 'bol'}`} />
                    </svg>
                  </span>
                  <span class="carte-recette-corps">
                    <span class="carte-recette-titre">{r.nom}</span>
                    {r.sousTitre && <span class="carte-recette-sous-titre">{r.sousTitre}</span>}
                    <span class="meta-recette">{resume(r)}</span>
                    {avec && <span class="meta-recette avec-ingredient">Avec {avec}</span>}
                    <Etiquettes recette={r} />
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        chargee.value && <p class="vide">Aucune recette ne correspond à cette recherche.</p>
      )}

      {manquantes.value > 0 && (
        <p class="reinstaller">
          <button
            type="button"
            class="bouton bouton-secondaire"
            onClick={async () => {
              const n = await installerRecettesDeDepart(obtenirBase(), { manquantesSeulement: true });
              await rafraichir();
              annoncer(`${n} recette${n > 1 ? 's' : ''} de départ réinstallée${n > 1 ? 's' : ''}.`);
            }}
          >
            Réinstaller les recettes de départ manquantes ({manquantes.value})
          </button>
        </p>
      )}
    </section>
  );
}
