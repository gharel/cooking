import { cocher, type LignePartie, type Partie } from '../../domaine/sauvegarde';

/** Les cases de la sauvegarde, communes à l’export et à l’import. */
export function ListeParties({
  lignes,
  choix,
  onChoix,
  vide,
  avertir = false,
}: {
  lignes: readonly LignePartie[];
  choix: ReadonlySet<Partie>;
  onChoix: (choix: Set<Partie>) => void;
  /** Détail d’une partie sans rien : « rien pour l’instant », « vide dans ce fichier ». */
  vide: string;
  /** À l’import : dire quelles parties remplacent celles de l’appareil. */
  avertir?: boolean;
}) {
  return (
    <fieldset class="parties">
      <legend class="visuellement-cache">Parties de la sauvegarde</legend>
      {lignes.map((l) => {
        const desactivee = !l.disponible || (l.id === 'photos' && !choix.has('recettes'));
        const idDetail = `detail-partie-${l.id}`;
        return (
          <label key={l.id} class={`partie${desactivee ? ' partie-desactivee' : ''}`}>
            <input
              type="checkbox"
              checked={choix.has(l.id)}
              disabled={desactivee}
              aria-describedby={idDetail}
              onChange={(e) => onChoix(cocher(choix, l.id, e.currentTarget.checked))}
            />
            <span class="partie-texte">
              <span class="partie-nom">{l.nom}</span>
              <span class="partie-detail" id={idDetail}>
                {l.disponible ? l.detail : vide}
                {avertir && l.remplace && l.disponible && (
                  <span class="partie-remplace">
                    {l.id === 'semaine'
                      ? 'Remplace la semaine en cours de cet appareil.'
                      : 'Remplacent les réglages de cet appareil.'}
                  </span>
                )}
              </span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
