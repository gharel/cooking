import '@fontsource-variable/inter';
import './styles/socle-shadcn.css';
import './styles/jetons.css';
import './styles/base.css';
import './styles/composants.css';
import './styles/coque.css';
import './styles/recettes.css';
import './styles/semaine.css';
import './styles/session.css';
import './styles/frigo.css';
import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { demarrerBibliotheque } from './app/bibliotheque-etat';
import { Coque, prechargerEcrans } from './app/Coque';
import { demarrerFournee } from './app/fournee-etat';
import { chargerDerniereSession } from './app/historique-etat';
import { rafraichirStock } from './app/stock-etat';
import { route } from './app/etat';
import { demarrerInstallation } from './app/installation';
import { lireAncre } from './app/routage';
import { lireImportFavori } from './domaine/import-favori';
import { demarrerTypographie } from './app/typographie-dom';

const montage = document.getElementById('app');
if (!montage) throw new Error('Point de montage #app introuvable');

// Partage reçu d’une autre application (Android) : on ouvre l’import prérempli.
const recu = new URLSearchParams(location.search);
if (recu.has('texte') || recu.has('adresse')) {
  const texte = [recu.get('titre'), recu.get('texte')].filter(Boolean).join(String.fromCharCode(10));
  const adresse = recu.get('adresse') ?? /https?:\/\/\S+/.exec(texte)?.[0] ?? '';
  history.replaceState(null, '', `${location.pathname}#recettes`);
  void import('./ecrans/recettes/ImportWeb').then((m) => (m.importWeb.value = { texte, adresse }));
}

// Recette envoyée par le favori « Vers Fournée » (dans l’ancre : rien n’est parti vers un serveur).
const envoyee = lireImportFavori(location.hash);
if (envoyee) {
  history.replaceState(null, '', `${location.pathname}#recettes`);
  void import('./ecrans/recettes/ImportWeb').then((m) => (m.importWeb.value = { ...envoyee, auto: true }));
}

// Installation : capter l’invitation du navigateur avant qu’elle ne passe.
demarrerInstallation();

route.value = lireAncre(location.hash);
addEventListener('hashchange', () => {
  route.value = lireAncre(location.hash);
});

render(<Coque />, montage);
demarrerTypographie(montage);
setTimeout(prechargerEcrans, 0);
void demarrerBibliotheque();
void demarrerFournee();
void chargerDerniereSession();
void rafraichirStock();
// Ce soir : adresses du plan B et rappel du dîner (morceau séparé, hors du démarrage).
void import('./app/soir-etat').then((m) => {
  void m.demarrerAdresses();
  m.demarrerRappelDiner();
});

// Hors ligne : tout le site est mis en cache ; une nouvelle version s’installe d’elle-même.
registerSW({ immediate: true });
