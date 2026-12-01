import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const ECRANS = [
  { id: 'semaine', nom: 'Semaine' },
  { id: 'courses', nom: 'Courses' },
  { id: 'session', nom: 'Session' },
  { id: 'frigo', nom: 'Frigo' },
  { id: 'recettes', nom: 'Recettes' },
] as const;

export const TAILLES = [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
] as const;

export const NOMS_THEME = {
  systeme: 'Thème\u00a0: celui du système. Changer de thème',
  light: 'Thème\u00a0: clair. Changer de thème',
  dark: 'Thème\u00a0: sombre. Changer de thème',
} as const;

/** Ouvre l’application et attend la coque. */
export async function ouvrir(page: Page, ancre = ''): Promise<void> {
  await page.goto(`./${ancre}`);
  await expect(page.locator('main h1')).toHaveCount(1);
}

export async function violationsAxe(page: Page): Promise<string[]> {
  const resultat = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return resultat.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

export function debordement(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

/**
 * Cadres qui défilent sans l’avoir voulu (un ascenseur pour un pixel, par exemple) : tout élément
 * visible dont le contenu dépasse alors qu’il peut défiler. Seuls la frise de session (en largeur)
 * et le corps de l’éditeur de recette (en hauteur) ont le droit de défiler.
 */
export function ascenseursParasites(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const permis = [
      { selecteur: '.frise-defilement', sens: 'x' },
      { selecteur: '.editeur-corps', sens: 'y' },
    ];
    const defile = (valeur: string) => valeur === 'auto' || valeur === 'scroll';
    const trouves: string[] = [];
    for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
      if (el.getClientRects().length === 0) continue;
      const style = getComputedStyle(el);
      const sens = [
        defile(style.overflowX) && el.scrollWidth > el.clientWidth ? 'x' : '',
        defile(style.overflowY) && el.scrollHeight > el.clientHeight ? 'y' : '',
      ].filter((s) => s && !permis.some((p) => p.sens === s && el.matches(p.selecteur)));
      if (sens.length === 0) continue;
      const nom = el.className && typeof el.className === 'string' ? `.${el.className.split(' ')[0]}` : '';
      trouves.push(`${el.tagName.toLowerCase()}${nom} (${sens.join(', ')})`);
    }
    return trouves;
  });
}

/** Bibliothèque : menu « Importer », puis « Depuis une page web ». */
export async function ouvrirImportWeb(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Importer', exact: true }).click();
  await page.getByRole('button', { name: 'Depuis une page web' }).click();
}

/** Fiche : une action du menu « Plus d’actions » (Partager, Imprimer, Dupliquer, Supprimer). */
export async function actionFiche(page: Page, nom: string): Promise<void> {
  await page.getByRole('button', { name: 'Plus d’actions' }).click();
  await page.getByRole('button', { name: nom, exact: true }).click();
}
