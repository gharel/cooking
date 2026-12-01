import { annoncer } from '../../app/annonces';
import { Dialogue } from '../../app/Dialogue';
import { Icone } from '../../app/icones';
import { codeFavori } from '../../domaine/favori';
import { plateforme } from '../../domaine/installation';

/** Installer le favori « Vers Fournée » (spec 011, partie A ; ADR 0006), une fois par navigateur. */
export function FavoriFournee({ onFermer }: { onFermer: () => void }) {
  const code = codeFavori(`${location.origin}${location.pathname}`);
  const p = plateforme(navigator.userAgent, navigator.maxTouchPoints);
  async function copier() {
    try {
      await navigator.clipboard.writeText(code);
      annoncer('Code du favori copié.');
    } catch {
      annoncer('Copie impossible : sélectionnez le lien « Vers Fournée » et copiez son adresse.');
    }
  }
  return (
    <Dialogue
      id="titre-favori"
      surtitre="Importer en un geste"
      titre="Le favori « Vers Fournée »"
      onFermer={onFermer}
      etroit
      pied={
        <button type="button" class="bouton bouton-primaire" onClick={onFermer}>
          Compris
        </button>
      }
    >
      <p class="aide">
        Un favori à ajouter une fois à votre navigateur. Sur la page d’une recette, touchez-le : il lit la
        recette sur la page même et l’ouvre dans Fournée, prête à relire. Rien ne passe par un autre service.
      </p>
      <div class="actions">
        {p === 'autre' && (
          <a
            class="bouton bouton-secondaire lien-favori"
            href={code}
            title="Glissez ce lien dans la barre de favoris"
            onClick={(e) => {
              e.preventDefault();
              annoncer('Glissez ce lien dans la barre de favoris : il sert sur les pages de recettes.');
            }}
          >
            <Icone nom="cocotte" />
            Vers Fournée
          </a>
        )}
        <button type="button" class="bouton bouton-secondaire" onClick={() => void copier()}>
          <Icone nom="copie" />
          Copier le code du favori
        </button>
      </div>
      {p === 'autre' && (
        <ol class="etapes-aide">
          <li>Glissez le lien « Vers Fournée » dans la barre de favoris du navigateur.</li>
          <li>Sur la page d’une recette, cliquez sur ce favori.</li>
        </ol>
      )}
      {p === 'ios' && (
        <ol class="etapes-aide">
          <li>Touchez « Copier le code du favori ».</li>
          <li>
            Ajoutez cette page à vos signets (Partager, puis « Ajouter un signet »), puis modifiez ce signet :
            nommez-le « Vers Fournée » et collez le code à la place de l’adresse.
          </li>
          <li>Sur la page d’une recette, ouvrez vos signets et touchez « Vers Fournée ».</li>
        </ol>
      )}
      {p === 'android' && (
        <ol class="etapes-aide">
          <li>Touchez « Copier le code du favori ».</li>
          <li>
            Ajoutez cette page aux favoris, puis modifiez ce favori : nommez-le « Vers Fournée » et collez le
            code à la place de l’adresse.
          </li>
          <li>
            Sur la page d’une recette, tapez « Vers Fournée » dans la barre d’adresse et choisissez le favori.
          </li>
        </ol>
      )}
      {p === 'ios' && (
        <p class="aide">
          Le favori ouvre Fournée dans le navigateur. Fournée installée sur l’écran d’accueil garde ses
          propres données : la recette arrive dans la Fournée du navigateur.
        </p>
      )}
      <p class="aide">
        Une page sans recette lisible le dit : copiez alors son texte et collez-le dans « Depuis une page web
        ».
      </p>
    </Dialogue>
  );
}
