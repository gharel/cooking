import { expect, test, type Page } from '@playwright/test';
import { debordement, violationsAxe } from './outils';

/** Reconnaissance vocale simulée : chaque démarrage dicte « faire revenir les oignons », puis s’arrête sur stop(). */
const FAUSSE_RECONNAISSANCE = `
  class FausseReconnaissance {
    constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; }
    start() {
      window.langueDictee = this.lang;
      const resultat = (texte, fini) => Object.assign([{ transcript: texte }], { isFinal: fini });
      setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [resultat('faire revenir', false)] }), 30);
      setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [resultat('faire revenir les oignons', true)] }), 120);
    }
    stop() { setTimeout(() => this.onend && this.onend(), 10); }
  }
  window.SpeechRecognition = FausseReconnaissance;
`;
const SANS_RECONNAISSANCE = `
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
  window.SpeechRecognition = undefined;
  window.webkitSpeechRecognition = undefined;
`;

async function nouvelleRecette(page: Page) {
  await page.goto('./#recettes');
  await page.getByRole('button', { name: 'Nouvelle recette' }).click();
  const editeur = page.getByRole('dialog', { name: /recette/i }).first();
  await expect(editeur.getByLabel('La recette, telle qu’on la raconte')).toBeVisible();
  return editeur;
}

test('dicter : le texte s’ajoute à la fin, après une explication la première fois', async ({ page }) => {
  await page.addInitScript({ content: FAUSSE_RECONNAISSANCE });
  const editeur = await nouvelleRecette(page);
  const champ = editeur.getByLabel('La recette, telle qu’on la raconte');
  await champ.fill('Cuire les pâtes.');
  await editeur.getByRole('button', { name: 'Dicter' }).click();
  await expect(editeur.locator('.dictee-explication')).toContainText('Apple ou Google');
  await editeur.getByRole('button', { name: 'Commencer la dictée' }).click();
  await expect(champ).toHaveValue('Cuire les pâtes. Faire revenir les oignons');
  expect(await page.evaluate(() => (window as unknown as { langueDictee: string }).langueDictee)).toBe(
    'fr-FR',
  );
  await editeur.getByRole('button', { name: 'Arrêter la dictée' }).click();
  await expect(editeur.getByRole('button', { name: 'Dicter' })).toBeVisible();
  // Déjà expliqué : la dictée démarre tout de suite, et ajoute encore à la fin.
  await editeur.getByRole('button', { name: 'Dicter' }).click();
  await expect(editeur.locator('.dictee-explication')).toHaveCount(0);
  await expect(champ).toHaveValue('Cuire les pâtes. Faire revenir les oignons faire revenir les oignons');
});

test('sans reconnaissance vocale : pas de bouton, une astuce pour le micro du clavier', async ({ page }) => {
  await page.addInitScript({ content: SANS_RECONNAISSANCE });
  const editeur = await nouvelleRecette(page);
  await expect(editeur.getByRole('button', { name: 'Dicter' })).toHaveCount(0);
  await expect(editeur).toContainText('le micro du clavier de votre téléphone permet aussi de dicter');
});

test('depuis une photo : la marche à suivre dépend de l’appareil', async ({ page, browser }) => {
  let editeur = await nouvelleRecette(page);
  await editeur.getByRole('button', { name: 'Depuis une photo' }).click();
  let aide = page.getByRole('dialog', { name: 'Depuis une photo de la fiche' });
  await expect(aide).toContainText('Outil Capture d’écran');
  await aide.getByRole('button', { name: 'Compris' }).click();
  await expect(aide).toHaveCount(0);
  await expect(editeur.getByLabel('La recette, telle qu’on la raconte')).toBeFocused();

  const iphone = await (
    await browser.newContext({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    })
  ).newPage();
  editeur = await nouvelleRecette(iphone);
  await editeur.getByRole('button', { name: 'Depuis une photo' }).click();
  aide = iphone.getByRole('dialog', { name: 'Depuis une photo de la fiche' });
  await expect(aide).toContainText('Analyser le texte');
  await iphone.context().close();
});

for (const theme of ['light', 'dark'] as const) {
  test(`dictée et aide photo à 360 px en thème ${theme}`, async ({ page }) => {
    await page.addInitScript({ content: FAUSSE_RECONNAISSANCE });
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 360, height: 740 });
    const editeur = await nouvelleRecette(page);
    await editeur.getByRole('button', { name: 'Dicter' }).click();
    await expect(editeur.locator('.dictee-explication')).toBeVisible();
    expect(await debordement(page)).toBe(0);
    expect(await violationsAxe(page)).toEqual([]);
    await editeur.getByRole('button', { name: 'Depuis une photo' }).click();
    await expect(page.getByRole('dialog', { name: 'Depuis une photo de la fiche' })).toBeVisible();
    expect(await debordement(page)).toBe(0);
    expect(await violationsAxe(page)).toEqual([]);
  });
}

// Import par adresse (partie A) : un faux relais remplace celui de Cloudflare.
const RELAIS = 'https://relais.test/';
const TARTE = {
  '@type': 'Recipe',
  name: 'Tarte aux pommes',
  recipeYield: '6',
  recipeIngredient: ['1 pâte brisée', '4 pommes', '50 g de sucre'],
  recipeInstructions: [
    { '@type': 'HowToStep', text: 'Étaler la pâte.' },
    { '@type': 'HowToStep', text: 'Cuire 35 min à 180 °C.' },
  ],
};

async function brancherRelais(page: Page, statut: number, json: unknown): Promise<string[]> {
  const demandes: string[] = [];
  await page.addInitScript({ content: `window.fourneeRelais = '${RELAIS}';` });
  await page.route(`${RELAIS}**`, async (route) => {
    demandes.push(new URL(route.request().url()).searchParams.get('adresse') ?? '');
    await route.fulfill({ status: statut, json, headers: { 'access-control-allow-origin': '*' } });
  });
  return demandes;
}

async function ouvrirImportWeb(page: Page) {
  await page.goto('./#recettes');
  await page.getByRole('button', { name: 'Depuis une page web' }).click();
  return page.getByRole('dialog', { name: 'Depuis une page web' });
}

test('importer depuis une adresse : la recette arrive dans l’éditeur, avec sa page d’origine', async ({
  page,
}) => {
  const demandes = await brancherRelais(page, 200, { recette: TARTE, adresse: 'https://exemple.fr/tarte' });
  const dialogue = await ouvrirImportWeb(page);
  await expect(dialogue).toContainText('relais de Fournée');
  await dialogue.getByLabel('Adresse de la page').fill('https://exemple.fr/tarte');
  await dialogue.getByRole('button', { name: 'Importer depuis l’adresse' }).click();
  const editeur = page.getByRole('dialog').filter({ has: page.getByLabel('Nom') });
  await expect(editeur.getByLabel('Nom')).toHaveValue('Tarte aux pommes');
  await expect(editeur.getByLabel('Portions')).toHaveValue('6');
  expect(demandes).toEqual(['https://exemple.fr/tarte']);
  await editeur.getByRole('button', { name: 'Enregistrer la recette' }).click();
  await expect(page.locator('main h1')).toHaveText('Tarte aux pommes');
  await expect(page.getByRole('link', { name: 'Page d’origine' })).toHaveAttribute(
    'href',
    'https://exemple.fr/tarte',
  );
});

test('importer depuis une adresse : une page sans recette laisse le collage', async ({ page }) => {
  await brancherRelais(page, 404, { erreur: 'aucune-recette' });
  const dialogue = await ouvrirImportWeb(page);
  await dialogue.getByLabel('Adresse de la page').fill('https://exemple.fr/blog');
  await dialogue.getByRole('button', { name: 'Importer depuis l’adresse' }).click();
  await expect(dialogue.getByRole('alert')).toContainText('pas de recette lisible');
  await expect(dialogue.getByLabel('Code de la page ou texte de la recette')).toBeVisible();
});

test('une page partagée vers Fournée s’importe toute seule', async ({ page }) => {
  await brancherRelais(page, 200, { recette: TARTE, adresse: 'https://exemple.fr/tarte' });
  await page.goto('./?titre=Tarte&adresse=https%3A%2F%2Fexemple.fr%2Ftarte');
  await expect(page.getByLabel('Nom')).toHaveValue('Tarte aux pommes');
});

test('sans relais en ligne : pas d’import par adresse, le collage comme avant', async ({ page }) => {
  const dialogue = await ouvrirImportWeb(page);
  await expect(dialogue.getByRole('button', { name: 'Importer depuis l’adresse' })).toHaveCount(0);
  await expect(dialogue.getByLabel('Code de la page ou texte de la recette')).toBeVisible();
  await expect(dialogue.getByLabel('Adresse de la page (facultatif)')).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`import par adresse à 360 px en thème ${theme}`, async ({ page }) => {
    await brancherRelais(page, 404, { erreur: 'aucune-recette' });
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 360, height: 740 });
    const dialogue = await ouvrirImportWeb(page);
    await dialogue.getByLabel('Adresse de la page').fill('https://exemple.fr/blog');
    await dialogue.getByRole('button', { name: 'Importer depuis l’adresse' }).click();
    await expect(dialogue.getByRole('alert')).toBeVisible();
    expect(await debordement(page)).toBe(0);
    expect(await violationsAxe(page)).toEqual([]);
  });
}
