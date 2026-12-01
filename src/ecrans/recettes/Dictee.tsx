import { useEffect, useRef, useState } from 'preact/hooks';
import { annoncer } from '../../app/annonces';
import { Icone } from '../../app/icones';

/** Ce qu’on utilise de la reconnaissance vocale du navigateur (Web Speech API). */
interface ResultatVocal {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}
interface EvenementVocal {
  readonly resultIndex: number;
  readonly results: ArrayLike<ResultatVocal>;
}
interface Reconnaissance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: EvenementVocal) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type ClasseReconnaissance = new () => Reconnaissance;

function classeReconnaissance(): ClasseReconnaissance | undefined {
  const g = globalThis as unknown as {
    SpeechRecognition?: ClasseReconnaissance;
    webkitSpeechRecognition?: ClasseReconnaissance;
  };
  return g.SpeechRecognition ?? g.webkitSpeechRecognition;
}

const CLE_EXPLIQUEE = 'fournee:dictee-expliquee';
function dejaExpliquee(): boolean {
  try {
    return localStorage.getItem(CLE_EXPLIQUEE) === '1';
  } catch {
    return false;
  }
}

const MESSAGES_ERREUR: Record<string, string> = {
  'not-allowed':
    'Le micro est refusé : autorisez-le dans les réglages du navigateur, ou utilisez le micro du clavier.',
  'service-not-allowed':
    'La dictée n’est pas disponible dans ce navigateur : utilisez le micro du clavier du téléphone.',
  'no-speech': 'Rien entendu : touchez « Dicter » et parlez près du téléphone.',
  network: 'La dictée a besoin d’une connexion : utilisez le micro du clavier hors ligne.',
};

/**
 * « Dicter » à côté du champ de la recette racontée (spec 011, partie C) : le texte dicté s’ajoute à la fin,
 * jamais à la place de ce qui est écrit. Sans reconnaissance vocale, une astuce : le micro du clavier.
 */
export function Dictee({ onTexte }: { onTexte: (morceau: string) => void }) {
  const [etat, setEtat] = useState<'repos' | 'explication' | 'ecoute'>('repos');
  const [provisoire, setProvisoire] = useState('');
  const [erreur, setErreur] = useState('');
  const reconnaissance = useRef<Reconnaissance | null>(null);
  const Classe = classeReconnaissance();
  useEffect(() => () => reconnaissance.current?.stop(), []);

  if (!Classe)
    return (
      <p class="aide">
        Astuce : le micro du clavier de votre téléphone permet aussi de dicter la recette dans ce champ.
      </p>
    );

  function demarrer() {
    if (!Classe) return;
    try {
      localStorage.setItem(CLE_EXPLIQUEE, '1');
    } catch {
      // Stockage indisponible (navigation privée) : l’explication reviendra, sans gravité.
    }
    setErreur('');
    const r = new Classe();
    r.lang = 'fr-FR';
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let enCours = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const resultat = e.results[i];
        if (!resultat) continue;
        if (resultat.isFinal) onTexte(resultat[0].transcript);
        else enCours += resultat[0].transcript;
      }
      setProvisoire(enCours);
    };
    r.onerror = (e) => {
      if (e.error === 'aborted') return;
      setErreur(
        MESSAGES_ERREUR[e.error] ?? 'La dictée s’est interrompue. Ce qui a été dicté reste dans le champ.',
      );
    };
    r.onend = () => {
      reconnaissance.current = null;
      setProvisoire('');
      setEtat('repos');
      annoncer('Dictée arrêtée.');
    };
    reconnaissance.current = r;
    setEtat('ecoute');
    try {
      r.start();
      annoncer('Dictée en cours : parlez.');
    } catch {
      setErreur('La dictée n’a pas pu démarrer : utilisez le micro du clavier.');
      setEtat('repos');
    }
  }

  return (
    <div class="dictee">
      {etat === 'ecoute' ? (
        <button
          type="button"
          class="bouton bouton-secondaire bouton-ecoute"
          onClick={() => reconnaissance.current?.stop()}
        >
          <span class="voyant-ecoute" aria-hidden="true" />
          Arrêter la dictée
        </button>
      ) : (
        <button
          type="button"
          class="bouton bouton-secondaire"
          aria-expanded={etat === 'explication'}
          onClick={() => (dejaExpliquee() ? demarrer() : setEtat('explication'))}
        >
          <Icone nom="micro" />
          Dicter
        </button>
      )}
      {etat === 'explication' && (
        <div class="dictee-explication">
          <p>
            La dictée passe par la reconnaissance vocale de votre navigateur : votre voix est envoyée à son
            service (Apple ou Google) pour être transcrite. Fournée elle-même n’envoie rien.
          </p>
          <div class="actions">
            <button type="button" class="bouton bouton-primaire" onClick={demarrer}>
              <Icone nom="micro" />
              Commencer la dictée
            </button>
            <button type="button" class="bouton bouton-secondaire" onClick={() => setEtat('repos')}>
              Annuler
            </button>
          </div>
        </div>
      )}
      {provisoire && <p class="dictee-provisoire">{provisoire}…</p>}
      {erreur && (
        <p class="bandeau bandeau-alerte" role="alert">
          {erreur}
        </p>
      )}
    </div>
  );
}
