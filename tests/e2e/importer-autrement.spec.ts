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

// Favori « Vers Fournée » (partie A) : un faux site de recettes, servi par Playwright.
const SITE = 'https://recettes.test/';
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

async function servirSite(page: Page): Promise<void> {
  await page.route(`${SITE}**`, async (route) => {
    const avecRecette = route.request().url().endsWith('/tarte');
    const jsonld = avecRecette
      ? { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', name: 'Recettes' }, TARTE] }
      : { '@context': 'https://schema.org', '@type': 'Article', name: 'Mon blog' };
    await route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="fr"><head><title>Page</title><script type="application/ld+json">${JSON.stringify(jsonld)}</script></head><body><h1>Page</h1></body></html>`,
    });
  });
}

/** Ouvre « Installer le favori » depuis l’import web et renvoie le code du favori. */
async function installerFavori(page: Page): Promise<string> {
  await page.goto('./#recettes');
  await page.getByRole('button', { name: 'Depuis une page web' }).click();
  await page
    .getByRole('dialog', { name: 'Depuis une page web' })
    .getByRole('button', { name: 'Installer le favori' })
    .click();
  const favori = page.getByRole('dialog', { name: 'Le favori « Vers Fournée »' });
  await expect(favori).toBeVisible();
  const code = (await favori.getByRole('link', { name: 'Vers Fournée' }).getAttribute('href')) ?? '';
  expect(code.startsWith('javascript:')).toBe(true);
  return code;
}

/** Ce que fait le navigateur quand on touche le favori : exécuter son script sur la page ouverte. */
const toucherFavori = (page: Page, code: string) =>
  page.evaluate(decodeURIComponent(code.slice('javascript:'.length)));

test('favori « Vers Fournée » : sur la page d’une recette, il l’envoie dans Fournée', async ({ page }) => {
  await servirSite(page);
  const code = await installerFavori(page);
  await page.goto(`${SITE}tarte`);
  await toucherFavori(page, code);
  await expect(page).toHaveURL(/\/cooking\/#recettes$/);
  await expect(page.getByLabel('Nom')).toHaveValue('Tarte aux pommes');
  await expect(page.getByLabel('Portions')).toHaveValue('6');
  await page.getByRole('button', { name: 'Enregistrer la recette' }).click();
  await expect(page.locator('main h1')).toHaveText('Tarte aux pommes');
  await expect(page.getByRole('link', { name: 'Page d’origine' })).toHaveAttribute('href', `${SITE}tarte`);
});

test('favori « Vers Fournée » : une page sans recette le dit, sans quitter la page', async ({ page }) => {
  await servirSite(page);
  const code = await installerFavori(page);
  await page.goto(`${SITE}blog`);
  const alerte = page.waitForEvent('dialog');
  void toucherFavori(page, code);
  const message = await alerte;
  expect(message.message()).toContain('pas de recette lisible');
  await message.accept();
  await expect(page).toHaveURL(`${SITE}blog`);
});

test('favori « Vers Fournée » : son code se copie, et sur iPhone la marche à suivre parle de signets', async ({
  page,
  context,
  browser,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const code = await installerFavori(page);
  await page.getByRole('button', { name: 'Copier le code du favori' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Code du favori copié' })).toBeAttached();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);

  const iphone = await (
    await browser.newContext({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    })
  ).newPage();
  await iphone.goto('./#recettes');
  await iphone.getByRole('button', { name: 'Depuis une page web' }).click();
  await iphone.getByRole('button', { name: 'Installer le favori' }).click();
  const favori = iphone.getByRole('dialog', { name: 'Le favori « Vers Fournée »' });
  await expect(favori).toContainText('Ajouter un signet');
  await expect(favori.getByRole('link', { name: 'Vers Fournée' })).toHaveCount(0);
  await iphone.context().close();
});

for (const theme of ['light', 'dark'] as const) {
  test(`favori « Vers Fournée » à 360 px en thème ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('./#recettes');
    await page.getByRole('button', { name: 'Depuis une page web' }).click();
    await expect(page.getByRole('dialog', { name: 'Depuis une page web' })).toBeVisible();
    expect(await debordement(page)).toBe(0);
    expect(await violationsAxe(page)).toEqual([]);
    await page.getByRole('button', { name: 'Installer le favori' }).click();
    await expect(page.getByRole('dialog', { name: 'Le favori « Vers Fournée »' })).toBeVisible();
    expect(await debordement(page)).toBe(0);
    expect(await violationsAxe(page)).toEqual([]);
  });
}
