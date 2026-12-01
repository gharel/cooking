import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icone, type NomIcone } from '../../app/icones';

export interface ActionMenu {
  libelle: string;
  icone: NomIcone;
  faire: () => void;
}

let compteur = 0;

/**
 * Bouton qui déplie une courte liste d’actions (motif « disclosure » : bouton `aria-expanded`, liste de
 * boutons). Échap ou un clic ailleurs referme ; le focus revient au bouton après Échap ou une action.
 * La liste s’ouvre vers la gauche ou la droite selon la place disponible.
 */
export function MenuActions({
  libelle,
  icone,
  actions,
  etiquette,
}: {
  /** Texte du bouton ; avec `etiquette`, le bouton n’affiche que l’icône. */
  libelle: ComponentChildren;
  icone: NomIcone;
  actions: readonly ActionMenu[];
  /** Nom accessible d’un bouton réduit à son icône. */
  etiquette?: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [aDroite, setADroite] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const [id] = useState(() => `menu-${++compteur}`);

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: PointerEvent) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false);
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOuvert(false);
      bouton.current?.focus();
    };
    document.addEventListener('pointerdown', dehors);
    document.addEventListener('keydown', touche);
    return () => {
      document.removeEventListener('pointerdown', dehors);
      document.removeEventListener('keydown', touche);
    };
  }, [ouvert]);

  function basculer() {
    const rect = racine.current?.getBoundingClientRect();
    // Liste de 240 px : alignée à droite du bouton si elle déborderait de l’écran à droite.
    if (rect) setADroite(rect.left + 240 > document.documentElement.clientWidth - 8);
    setOuvert(!ouvert);
  }

  return (
    <div
      class="menu-actions"
      ref={racine}
      onFocusOut={(e) => {
        if (!racine.current?.contains(e.relatedTarget as Node | null)) setOuvert(false);
      }}
    >
      <button
        ref={bouton}
        type="button"
        class={`bouton bouton-secondaire${etiquette ? ' bouton-icone' : ''}`}
        aria-expanded={ouvert ? 'true' : 'false'}
        aria-controls={id}
        aria-label={etiquette}
        title={etiquette}
        onClick={basculer}
      >
        <Icone nom={icone} />
        {!etiquette && (
          <>
            {libelle}
            <Icone nom="chevron" />
          </>
        )}
      </button>
      <ul id={id} class={`menu-liste${aDroite ? ' a-droite' : ''}`} hidden={!ouvert}>
        {actions.map((a) => (
          <li key={a.libelle}>
            <button
              type="button"
              class="menu-element"
              onClick={() => {
                setOuvert(false);
                bouton.current?.focus();
                a.faire();
              }}
            >
              <Icone nom={a.icone} />
              {a.libelle}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
