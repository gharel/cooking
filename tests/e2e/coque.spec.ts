import { expect, test } from '@playwright/test';
import { ECRANS, TAILLES, ascenseursParasites, debordement, ouvrir, violationsAxe } from './outils';

// Un test par écran, taille et thème : une seule analyse axe par test. Les cinq écrans dans un même test
// dépassaient les 30 s allouées quand la machine était chargée (autre session qui lance ses tests).
for (const theme of ['light', 'dark'] as const) {
  for (const taille of TAILLES) {
    for (const ecran of ECRANS) {
      test(`${ecran.nom} à ${taille.width} px en thème ${theme} : mise en page et accessibilité`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: theme });
        await page.setViewportSize(taille);
        await ouvrir(page, `#${ecran.id}`);
        await expect(page).toHaveTitle(`${ecran.nom}\u00a0· Fournée`);
        await expect(page.locator('main h1')).toHaveCount(1);
        expect(await debordement(page), 'débordement').toBe(0);
        expect(await ascenseursParasites(page), 'ascenseurs').toEqual([]);
        expect(await violationsAxe(page), 'axe').toEqual([]);
      });
    }
  }
}

test('la navigation affiche l’écran, marque le lien et place le focus sur le titre', async ({ page }) => {
  await ouvrir(page);
  const navigation = page.getByRole('navigation', { name: 'Navigation principale' });
  for (const ecran of ECRANS) {
    await navigation.getByRole('link', { name: ecran.nom }).click();
    await expect(page).toHaveURL(new RegExp(`#${ecran.id}$`));
    await expect(navigation.getByRole('link', { name: ecran.nom })).toHaveAttribute('aria-current', 'page');
    await expect(navigation.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(page.locator('main h1')).toBeFocused();
  }
});

test('#reste ouvre Frigo sur l’onglet « Ce qu’il reste »', async ({ page }) => {
  await ouvrir(page, '#reste');
  await expect(page).toHaveTitle('Frigo\u00a0· Fournée');
  await expect(page.getByRole('tab', { name: 'Ce qu’il reste' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toHaveCount(1);
  expect(await ascenseursParasites(page)).toEqual([]);
});

test('les onglets de Frigo se parcourent au clavier', async ({ page }) => {
  await ouvrir(page, '#frigo');
  const plats = page.getByRole('tab', { name: 'Plats préparés' });
  const reste = page.getByRole('tab', { name: 'Ce qu’il reste' });
  await expect(plats).toHaveAttribute('aria-selected', 'true');
  await plats.focus();
  await page.keyboard.press('ArrowRight');
  await expect(reste).toBeFocused();
  await expect(reste).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(plats).toHaveAttribute('aria-selected', 'true');
});

test('une ancre inconnue affiche Semaine', async ({ page }) => {
  await ouvrir(page, '#nimporte-quoi');
  await expect(page).toHaveTitle('Semaine\u00a0· Fournée');
});

test('le lien d’évitement mène au contenu sans changer d’écran', async ({ page }) => {
  await ouvrir(page, '#courses');
  await page.keyboard.press('Tab');
  const lien = page.getByRole('link', { name: 'Aller au contenu' });
  await expect(lien).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await expect(page).toHaveTitle('Courses\u00a0· Fournée');
});

test('la maquette de référence reste en ligne', async ({ request }) => {
  const reponse = await request.get('maquette/');
  expect(reponse.status()).toBe(200);
  expect(await reponse.text()).toContain('<title>Semaine · Fournée</title>');
});

test('le texte affiché suit la typographie française (espaces insécables)', async ({ page }) => {
  await ouvrir(page);
  const sousTitre = await page.locator('main .sous-titre').first().textContent();
  expect(sousTitre).toContain('\u00a0·');
  expect(sousTitre).not.toMatch(/ [:;!?·]/);
});

test('les attributs lus (aria-label, title, placeholder) suivent aussi la typographie française', async ({
  page,
}) => {
  await ouvrir(page);
  for (const ecran of ECRANS) {
    await page.evaluate((id) => (location.hash = id), ecran.id);
    await expect(page.locator('main h1').first()).toBeVisible();
    const fautes = await page.evaluate(() =>
      [...document.querySelectorAll('[aria-label], [title], [placeholder]')].flatMap((e) =>
        ['aria-label', 'title', 'placeholder']
          .map((a) => e.getAttribute(a) ?? '')
          .filter((v) => / [:;!?»]|« /.test(v)),
      ),
    );
    expect(fautes, `${ecran.id} : espace ordinaire avant la ponctuation`).toEqual([]);
  }
});

// Une pilule à rayon infini (999px) devient un ovale disgracieux quand son texte passe sur deux lignes.
test('sur téléphone, les boutons et pastilles gardent un arrondi propre, même sur deux lignes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await ouvrir(page);
  for (const ecran of ECRANS) {
    await page.evaluate((id) => (location.hash = id), ecran.id);
    const mesures = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.bouton, .pastille')]
        .filter((e) => e.getClientRects().length > 0)
        .map((e) => ({
          texte: e.textContent?.trim() ?? '',
          rayon: parseFloat(getComputedStyle(e).borderTopLeftRadius),
        })),
    );
    expect(
      mesures.filter((m) => m.rayon > 28),
      `rayons sur ${ecran.id}`,
    ).toEqual([]);
  }
});

test('aucune requête vers une autre origine (polices comprises)', async ({ page }) => {
  const externes: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost')) externes.push(r.url());
  });
  await ouvrir(page);
  await page.evaluate(() => document.fonts.ready);
  expect(externes).toEqual([]);
  const polices = await page.evaluate(() =>
    [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')),
  );
  expect(polices).toEqual(expect.arrayContaining(['Inter Variable']));
});
