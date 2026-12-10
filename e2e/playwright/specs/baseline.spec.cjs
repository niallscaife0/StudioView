const { test, expect } = require('@playwright/test');
const png = require('../../mkpng.cjs');

async function createArtwork(page) {
  await page.goto('/atelier');
  await page.getByRole('button', { name: 'Ajouter une œuvre' }).click();
  await page.getByLabel('Nom provisoire').fill('Sculpture fictive CI');
  await page.getByRole('button', { name: 'Créer', exact: true }).click();
  await expect(page).toHaveURL(/\/oeuvres\//);
  await expect(page.getByRole('heading', { name: 'Photographies' })).toBeVisible();
}
test('atelier, création et persistance locale après rechargement', async ({ page }) => {
  await createArtwork(page);
  await page.locator('#artwork-height').fill('175');
  await page.locator('.height-field').getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.locator('.height-field')).toContainText('Dimension déclarée');
  await page.reload();
  await expect(page.locator('#artwork-height')).toHaveValue('175');
  await page.goto('/atelier');
  await expect(page.locator('.artwork-card')).toContainText('Sculpture fictive CI');
});
test('photo importée et présentation 2D enregistrable', async ({ page }) => {
  await createArtwork(page);
  await page.locator('.importer input[type=file]').first().setInputFiles({
    name: 'sculpture.png', mimeType: 'image/png',
    buffer: png(100, 200, (x, y) => x > 30 && x < 70 && y > 10 ? [120, 95, 70, 255] : [0, 0, 0, 0])
  });
  await expect(page.locator('.photo-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Créer une présentation' }).click();
  await page.locator('.modal').getByRole('button', { name: 'Ouvrir dans le studio' }).click();
  await expect(page.locator('.stage-canvas')).toBeVisible();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
});
test('salle locale, accrochage et passage plan vers WebGL', async ({ page }) => {
  await page.goto('/accrochages');
  await page.getByRole('button', { name: 'Nouvelle salle' }).click();
  await page.getByLabel('Nom de la salle').fill('Galerie CI');
  await page.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(page.locator('.room-block')).toContainText('Galerie CI');
  await page.getByRole('button', { name: 'Nouvel accrochage' }).click();
  await expect(page.locator('.plan-view svg')).toBeVisible();
  await page.locator('.view-switch .tab').filter({ hasText: 'Salle' }).click();
  await expect(page.locator('.room-canvas')).toBeVisible();
  await expect(page.locator('.room-view .error-box')).toHaveCount(0);
  await page.locator('.view-switch .tab').filter({ hasText: 'Plan' }).click();
  await expect(page.locator('.plan-view svg')).toBeVisible();
});

test('échelle indépendante, sauvegarde explicite et variantes', async ({ page }) => {
  await createArtwork(page);
  await page.locator('#artwork-height').fill('175');
  await page.locator('.height-field').getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.locator('.height-field')).toContainText('Dimension déclarée');
  await page.locator('.importer input[type=file]').first().setInputFiles({
    name: 'sculpture.png', mimeType: 'image/png',
    buffer: png(100, 200, (x, y) => x > 30 && x < 70 && y > 10 ? [120, 95, 70, 255] : [0, 0, 0, 0])
  });
  await expect(page.locator('.photo-card')).toHaveCount(1);
  const artworkUrl = page.url();
  await page.goto('/accrochages');
  await page.getByRole('button', { name: 'Nouvelle salle' }).click();
  await page.getByLabel('Nom de la salle').fill('Galerie échelle');
  await page.getByRole('button', { name: 'Créer la salle' }).click();
  await page.getByRole('button', { name: 'Nouvel accrochage' }).click();
  await page.getByRole('button', { name: 'Placer Sculpture fictive CI dans la salle' }).click();
  await expect(page.locator('#placement-scale')).toHaveValue('1');
  await page.locator('#placement-scale').fill('2');
  await expect(page.locator('.studio-right')).toContainText('Hauteur représentée : 3,50 m');
  await expect(page.locator('.plan-label')).toContainText('3,50 m');
  await page.locator('.studio-actions').getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.reload();
  await page.locator('.item-name').first().click();
  await expect(page.locator('#placement-scale')).toHaveValue('2');
  await page.getByRole('button', { name: 'Dupliquer comme variante' }).click();
  await expect(page.getByRole('tab', { name: 'B', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.locator('.item-name').first().click();
  await page.getByRole('button', { name: 'Échelle réelle' }).click();
  await page.locator('.studio-actions').getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.getByRole('tab', { name: 'A', exact: true }).click();
  await page.locator('.item-name').first().click();
  await expect(page.locator('#placement-scale')).toHaveValue('2');
  await page.goto(artworkUrl);
  await expect(page.locator('#artwork-height')).toHaveValue('175');
});

test('salles indépendantes et sauvegarde explicite par variante', async ({ page }) => {
  await page.goto('/accrochages');
  for (const title of ['Galerie A', 'Galerie B']) {
    await page.getByRole('button', { name: 'Nouvelle salle' }).click();
    await page.getByLabel('Nom de la salle').fill(title);
    await page.getByRole('button', { name: 'Créer la salle' }).click();
    await expect(page.locator('.room-block').filter({ hasText: title })).toBeVisible();
  }
  await page.locator('.room-block').filter({ hasText: 'Galerie A' }).getByRole('button', { name: 'Nouvel accrochage' }).click();
  await expect(page.locator('.plan-view svg')).toBeVisible();
  await page.getByRole('button', { name: 'Dupliquer comme variante' }).click();
  await expect(page.getByRole('tab', { name: 'B', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.getByLabel('Salle de la variante').selectOption({ label: 'Galerie B' });
  await expect(page.locator('.plan-view svg')).toHaveAttribute('aria-label', /Galerie B/);
  await page.locator('.studio-actions').getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.reload();
  await expect(page.locator('.plan-view svg')).toHaveAttribute('aria-label', /Galerie B/);
  await page.getByRole('tab', { name: 'A', exact: true }).click();
  await expect(page.locator('.plan-view svg')).toHaveAttribute('aria-label', /Galerie A/);
});
