import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { debordement, violationsAxe } from './outils';

const rappel = (page: Page) => page.locator('.rappel-sauvegarde');

/** Une recette personnelle, enregistrée le jour où l’horloge a été posée. */
async function creerRecette(page: Page): Promise<void> {
  await page.goto('./#recettes');
  await expect(page.locator('.carte-recette')).toHaveCount(24);
  await page.getByRole('button', { name: 'Nouvelle recette' }).click();
  const editeur = page.getByRole('dialog');
  await editeur.getByLabel('Nom').fill('Soupe de la maison');
  await editeur.getByLabel('La recette, telle qu’on la raconte').fill('Cuire les légumes 20 min. Mixer.');
  await editeur.getByRole('button', { name: 'Proposer les étapes' }).click();
  await editeur.getByRole('button', { name: 'Enregistrer la recette' }).click();
  await expect(page.locator('main h1')).toHaveText('Soupe de la maison');
}

/** Le rappel se lit après la bibliothèque : on lui laisse le temps d’apparaître avant de conclure à son absence. */
async function sansRappel(page: Page): Promise<void> {
  await expect(page.locator('main h1')).toHaveCount(1);
  await page.waitForTimeout(500);
  await expect(rappel(page)).toHaveCount(0);
}

test('rappel de sauvegarde : au bout de 7 jours, « Plus tard », puis « Exporter maintenant »', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-11-20T10:00:00') });
  await creerRecette(page);
  await page.goto('./#semaine');
  await sansRappel(page);

  await page.clock.setSystemTime(new Date('2026-11-27T11:00:00'));
  await page.reload();
  await expect(rappel(page)).toContainText(/1\srecette n’est pas sauvegardée\./);
  await expect(rappel(page)).toContainText('Aucune sauvegarde pour l’instant.');
  await rappel(page).getByRole('button', { name: 'Plus tard' }).click();
  await expect(rappel(page)).toHaveCount(0);
  await expect(page.locator('main h1')).toBeFocused();
  await page.reload();
  await sansRappel(page);

  await page.clock.setSystemTime(new Date('2026-12-04T11:00:00'));
  await page.goto('./#recettes');
  await expect(rappel(page)).toBeVisible();
  const telechargement = page.waitForEvent('download');
  await rappel(page).getByRole('button', { name: 'Exporter maintenant' }).click();
  const fichier = await (await telechargement).path();
  expect(JSON.parse(readFileSync(fichier, 'utf8')).contenu.recettes).toHaveLength(25);
  await expect(rappel(page)).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.carte-recette')).toHaveCount(25);
  await sansRappel(page);
});

for (const theme of ['light', 'dark'] as const) {
  test(`rappel de sauvegarde à 360 px en thème ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 360, height: 740 });
    await page.clock.install({ time: new Date('2026-11-20T10:00:00') });
    await creerRecette(page);
    await page.clock.setSystemTime(new Date('2026-11-28T10:00:00'));
    for (const ancre of ['#semaine', '#recettes']) {
      await page.goto(`./${ancre}`);
      await expect(rappel(page)).toBeVisible();
      expect(await debordement(page), ancre).toBe(0);
      expect(await violationsAxe(page), ancre).toEqual([]);
    }
  });
}

/** Case d’une partie de la sauvegarde ; son nom commence par celui de la partie. */
const caseDe = (dialogue: Locator, nom: string) =>
  dialogue.getByRole('checkbox', { name: new RegExp(`^${nom}`) });

async function ajouterPlat(page: Page, nom: string): Promise<void> {
  await page.goto('./#semaine');
  await page.getByRole('button', { name: 'Ajouter un plat' }).click();
  const dialogue = page.getByRole('dialog');
  await dialogue.getByRole('searchbox').fill(nom);
  await dialogue.getByRole('button', { name: new RegExp(`^${nom}`) }).click();
  await dialogue.getByRole('button', { name: 'Ajouter à la fournée' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

async function importerFichier(page: Page, contenu: string): Promise<Locator> {
  await page.goto('./#recettes');
  await expect(page.locator('.carte-recette').first()).toBeVisible();
  await page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: 'fournee-sauvegarde.json',
    mimeType: 'application/json',
    buffer: Buffer.from(contenu),
  });
  const dialogue = page.getByRole('dialog', { name: 'Que voulez-vous importer ?' });
  await expect(dialogue).toBeVisible();
  return dialogue;
}

const plats = (page: Page) => page.locator('.ligne-plat');

test('sauvegarde complète : cocher ce qu’on exporte, puis choisir ce qu’on importe', async ({
  page,
  browser,
}) => {
  // Deux navigateurs démarrés l’un après l’autre : sous charge, ce scénario dépasse les 30 s par défaut.
  test.slow();
  await creerRecette(page);
  await ajouterPlat(page, 'Chili con carne');
  await page
    .getByRole('group', { name: 'Personnes au foyer' })
    .getByRole('button', { name: /une de plus/ })
    .click();
  await page.goto('./#recettes');
  await page.getByRole('button', { name: 'Exporter' }).click();
  const choix = page.getByRole('dialog', { name: 'Que voulez-vous exporter ?' });
  await expect(caseDe(choix, 'Recettes')).toBeChecked();
  await expect(choix).toContainText(/25\srecettes, dont 1\sà vous/);
  await expect(caseDe(choix, 'Photos des recettes')).toBeDisabled();
  await expect(caseDe(choix, 'Semaine en cours')).toBeChecked();
  await expect(choix).toContainText(/1\splat/);
  await expect(caseDe(choix, 'Historique des sessions')).toBeDisabled();
  await expect(caseDe(choix, 'Nos adresses')).toBeChecked();
  await expect(caseDe(choix, 'Réglages')).toBeChecked();
  // Rien de coché : rien à télécharger.
  for (const nom of ['Recettes', 'Semaine en cours', 'Nos adresses', 'Réglages'])
    await caseDe(choix, nom).uncheck();
  await expect(choix.getByRole('button', { name: 'Télécharger' })).toBeDisabled();
  for (const nom of ['Recettes', 'Semaine en cours', 'Réglages']) await caseDe(choix, nom).check();
  const telechargement = page.waitForEvent('download');
  await choix.getByRole('button', { name: 'Télécharger' }).click();
  const fichier = await telechargement;
  expect(fichier.suggestedFilename()).toMatch(/^fournee-sauvegarde-\d{4}-\d{2}-\d{2}\.json$/);
  const contenu = readFileSync(await fichier.path(), 'utf8');
  expect(Object.keys(JSON.parse(contenu).contenu)).toEqual(['recettes', 'semaine', 'reglages']);

  // Un autre appareil qui a déjà sa semaine : elle n’est remplacée que si on coche la case.
  const autre = await (await browser.newContext()).newPage();
  await ajouterPlat(autre, 'Dahl de lentilles');
  let dialogue = await importerFichier(autre, contenu);
  await expect(dialogue).toContainText('Sauvegarde du');
  await expect(caseDe(dialogue, 'Recettes')).toBeChecked();
  await expect(caseDe(dialogue, 'Semaine en cours')).not.toBeChecked();
  await expect(dialogue).toContainText('Remplace la semaine en cours de cet appareil.');
  await expect(caseDe(dialogue, 'Réglages')).toBeChecked();
  await dialogue.getByRole('button', { name: 'Importer' }).click();
  await expect(autre.getByRole('status').filter({ hasText: /Sauvegarde importée/ })).toHaveText(
    /1\srecette ajoutée \(24\sdéjà présentes\), réglages remplacés\./,
  );
  await expect(autre.locator('.carte-recette')).toHaveCount(25);
  await autre.goto('./#semaine');
  await expect(autre.getByRole('group', { name: 'Personnes au foyer' }).locator('output')).toHaveText('3');
  await expect(plats(autre)).toHaveText([/Dahl de lentilles/]);

  dialogue = await importerFichier(autre, contenu);
  await caseDe(dialogue, 'Semaine en cours').check();
  await dialogue.getByRole('button', { name: 'Importer' }).click();
  await expect(autre.getByRole('status').filter({ hasText: /Sauvegarde importée/ })).toContainText(
    'semaine remplacée',
  );
  await autre.goto('./#semaine');
  await expect(plats(autre)).toHaveText([/Chili con carne/]);
  await autre.context().close();
});

for (const theme of ['light', 'dark'] as const) {
  test(`dialogues de sauvegarde à 360 px en thème ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 360, height: 740 });
    await ajouterPlat(page, 'Chili con carne');
    await page.goto('./#recettes');
    await page.getByRole('button', { name: 'Exporter' }).click();
    const choix = page.getByRole('dialog', { name: 'Que voulez-vous exporter ?' });
    await expect(caseDe(choix, 'Recettes')).toBeChecked();
    expect(await debordement(page)).toBe(0);
    expect(await violationsAxe(page)).toEqual([]);
    const telechargement = page.waitForEvent('download');
    await choix.getByRole('button', { name: 'Télécharger' }).click();
    const contenu = readFileSync(await (await telechargement).path(), 'utf8');
    const dialogue = await importerFichier(page, contenu);
    await expect(caseDe(dialogue, 'Recettes')).toBeChecked();
    expect(await debordement(page)).toBe(0);
    expect(await violationsAxe(page)).toEqual([]);
  });
}
