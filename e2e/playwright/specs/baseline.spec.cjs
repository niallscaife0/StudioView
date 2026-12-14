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
  const surface=page.locator('.room-view');
  const enter=surface.getByRole('button',{name:'Plein écran',exact:true});
  await enter.click();
  await expect(surface).toHaveClass(/room-expanded/);
  await surface.getByRole('button',{name:'Orbitale',exact:true}).click();
  await expect(surface.getByRole('button',{name:'Salle',exact:true})).toBeVisible();
  await surface.getByRole('button',{name:'Quitter le plein écran'}).click();
  await expect(surface).not.toHaveClass(/room-expanded/);
  await expect(page.getByRole('tab',{name:'Orbitale'})).toHaveAttribute('aria-selected','true');
  await page.evaluate(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false,configurable:true}));
  await enter.click();
  await surface.getByRole('button',{name:'Salle',exact:true}).click();
  await page.keyboard.press('Escape');
  await expect(surface).not.toHaveClass(/room-expanded/);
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

// Triangle vertical, géométrie embarquée dans un GLB 2.0 minimal.
function triangleGlb() {
  const pos = Buffer.alloc(36);
  [0,0,0, 1,0,0, 0,1,0].forEach((v,i) => pos.writeFloatLE(v,i*4));
  const json = Buffer.from(JSON.stringify({
    asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0}}]}],
    buffers:[{byteLength:36}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36,target:34962}],
    accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]}]
  }));
  const n = Math.ceil(json.length/4)*4;
  const b = Buffer.alloc(20+n+8+pos.length);
  b.writeUInt32LE(0x46546c67,0); b.writeUInt32LE(2,4); b.writeUInt32LE(b.length,8);
  b.writeUInt32LE(n,12); b.writeUInt32LE(0x4e4f534a,16); b.fill(32,20,20+n); json.copy(b,20);
  b.writeUInt32LE(pos.length,20+n); b.writeUInt32LE(0x004e4942,24+n); pos.copy(b,28+n);
  return b;
}
test('import GLB autonome, persistance et rendu spatial', async ({page}) => {
  await createArtwork(page);
  await page.locator('#artwork-height').fill('175');
  await page.locator('.height-field').getByRole('button',{name:'Enregistrer'}).click();
  await expect(page.locator('.height-field')).toContainText('Dimension déclarée');
  await page.getByLabel('Importer un modèle GLB').setInputFiles({name:'triangle.glb',mimeType:'model/gltf-binary',buffer:triangleGlb()});
  await expect(page.getByText('triangle',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByText('triangle',{exact:true})).toBeVisible();
  await page.goto('/accrochages');
  await page.getByRole('button',{name:'Nouvelle salle'}).click();
  await page.getByLabel('Nom de la salle').fill('Galerie GLB');
  await page.getByRole('button',{name:'Créer la salle'}).click();
  await page.getByRole('button',{name:'Nouvel accrochage'}).click();
  await page.getByRole('button',{name:'Placer Sculpture fictive CI dans la salle'}).click();
  await expect(page.locator('.plan-item')).toHaveCount(1);
  await page.locator('.studio-actions').getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.locator('.view-switch .tab').filter({hasText:'Salle'}).click();
  await expect(page.locator('.room-canvas')).toBeVisible();
  await expect(page.getByText('Chargement des modèles…')).toHaveCount(0);
  await expect(page.locator('.room-view [role=alert]')).toHaveCount(0);
});

test('quatre vues sans changement de composition ni sauvegarde implicite', async ({page}) => {
  await page.goto('/accrochages');
  await page.getByRole('button',{name:'Nouvelle salle'}).click();
  await page.getByLabel('Nom de la salle').fill('Galerie quatre vues');
  await page.getByRole('button',{name:'Créer la salle'}).click();
  await page.getByRole('button',{name:'Nouvel accrochage'}).click();
  await expect(page.locator('.plan-view svg')).toBeVisible();
  for (const [tab,tag] of [['Salle','Simulation spatiale'],['Orbitale','Orbitale orthographique'],['Élévation','Élévation depuis l’entrée']]) {
    await page.getByRole('tab',{name:tab,exact:true}).click();
    await expect(page.locator('.room-canvas')).toBeVisible();
    await expect(page.locator('.room-view .stage-tag')).toHaveText(tag);
    await expect(page.locator('.save-state')).toHaveText('Enregistré');
  }
  await page.getByRole('button',{name:'Zoom avant'}).click();
  await page.getByRole('button',{name:'Recadrer'}).click();
  await page.getByRole('tab',{name:'Plan',exact:true}).click();
  await expect(page.locator('.plan-view svg')).toBeVisible();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
});

test('éclairage indépendant et persistance explicite', async ({page}) => {
  await page.goto('/accrochages');
  await page.getByRole('button',{name:'Nouvelle salle'}).click();
  await page.getByLabel('Nom de la salle').fill('Galerie lumière');
  await page.getByRole('button',{name:'Créer la salle'}).click();
  await page.getByRole('button',{name:'Nouvel accrochage'}).click();
  const ambient = page.getByRole('slider',{name:/Ambiance/});
  await expect(ambient).toHaveValue('0.6');
  await ambient.fill('1.5');
  await page.locator('.studio-actions').getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.reload();
  await expect(ambient).toHaveValue('1.5');
  await page.getByRole('button',{name:'Dupliquer comme variante'}).click();
  await expect(page.getByRole('tab',{name:'B',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(ambient).toHaveValue('1.5');
  await page.getByRole('button',{name:'Éclairage de la salle'}).click();
  await expect(ambient).toHaveValue('0.6');
  await page.locator('.studio-actions').getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.getByRole('tab',{name:'A',exact:true}).click();
  await expect(ambient).toHaveValue('1.5');
  await page.getByRole('tab',{name:'Orbitale',exact:true}).click();
  await expect(page.locator('.room-canvas')).toBeVisible();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
});

test('rotations GLB sur trois axes sauvegardées indépendamment', async ({page}) => {
  await createArtwork(page);
  await page.locator('#artwork-height').fill('175');
  await page.locator('.height-field').getByRole('button',{name:'Enregistrer'}).click();
  await expect(page.locator('.height-field')).toContainText('Dimension déclarée');
  await page.getByLabel('Importer un modèle GLB').setInputFiles({name:'triangle.glb',mimeType:'model/gltf-binary',buffer:triangleGlb()});
  await expect(page.getByText('triangle',{exact:true})).toBeVisible();
  await page.goto('/accrochages');
  await page.getByRole('button',{name:'Nouvelle salle'}).click();
  await page.getByLabel('Nom de la salle').fill('Galerie rotations');
  await page.getByRole('button',{name:'Créer la salle'}).click();
  await page.getByRole('button',{name:'Nouvel accrochage'}).click();
  await page.getByRole('button',{name:'Placer Sculpture fictive CI dans la salle'}).click();
  await page.getByLabel('Rotation X (°)',{exact:true}).fill('30');
  await page.getByLabel('Rotation Z (°)',{exact:true}).fill('-45');
  await page.locator('.studio-actions').getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.reload();
  await page.locator('.item-name').first().click();
  await expect(page.getByLabel('Rotation X (°)',{exact:true})).toHaveValue('30');
  await expect(page.getByLabel('Rotation Z (°)',{exact:true})).toHaveValue('-45');
  await page.getByRole('tab',{name:'Orbitale',exact:true}).click();
  await expect(page.locator('.room-canvas')).toBeVisible();
  await expect(page.getByText('Chargement des modèles…')).toHaveCount(0);
  await expect(page.locator('.room-view [role=alert]')).toHaveCount(0);
  await page.getByRole('button',{name:'Dupliquer comme variante'}).click();
  await expect(page.getByRole('tab',{name:'B',exact:true})).toHaveAttribute('aria-selected','true');
  await page.locator('.item-name').first().click();
  await page.getByRole('button',{name:'Réinitialiser les rotations'}).click();
  await page.locator('.studio-actions').getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.getByRole('tab',{name:'A',exact:true}).click();
  await page.locator('.item-name').first().click();
  await expect(page.getByLabel('Rotation X (°)',{exact:true})).toHaveValue('30');
});

test('comparaison spatiale de deux salles et commandes synchronisées', async ({page}) => {
  await page.goto('/accrochages');
  for(const name of ['Comparaison A','Comparaison B']){
    await page.getByRole('button',{name:'Nouvelle salle'}).click();
    await page.getByLabel('Nom de la salle').fill(name);
    await page.getByRole('button',{name:'Créer la salle'}).click();
    await expect(page.locator('.room-block').filter({hasText:name})).toBeVisible();
  }
  await page.locator('.room-block').filter({hasText:'Comparaison A'}).getByRole('button',{name:'Nouvel accrochage'}).click();
  await page.getByRole('button',{name:'Dupliquer comme variante'}).click();
  await expect(page.getByRole('tab',{name:'B',exact:true})).toHaveAttribute('aria-selected','true');
  await page.getByLabel('Salle de la variante').selectOption({label:'Comparaison B'});
  await page.locator('.studio-actions').getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.getByRole('link',{name:'Comparer les variantes'}).click();
  const left=page.getByRole('article',{name:'Variante spatiale gauche'});
  const right=page.getByRole('article',{name:'Variante spatiale droite'});
  await expect(left.locator('.facts')).toContainText('Comparaison A');
  await expect(right.locator('.facts')).toContainText('Comparaison B');
  await expect(page.locator('.spatial-compare .room-canvas')).toHaveCount(2);
  await expect(page.getByLabel('Synchroniser les points de vue')).toBeChecked();
  await left.getByRole('button',{name:'Zoom avant'}).click();
  await page.getByLabel('Mode',{exact:true}).selectOption('elevation');
  await expect(left.locator('.stage-tag')).toHaveText('Élévation depuis l’entrée');
  await expect(right.locator('.stage-tag')).toHaveText('Élévation depuis l’entrée');
  await page.getByLabel('Synchroniser les points de vue').uncheck();
  await right.getByRole('button',{name:'Recadrer'}).click();
  await expect(page.locator('.spatial-compare [role=alert]')).toHaveCount(0);
  await page.getByRole('tab',{name:'Compositions 2D'}).click();
  await expect(page.getByText(/au moins deux variantes enregistrées/)).toBeVisible();
});

test('points de vue nommés, sauvegarde explicite et restauration', async ({page}) => {
  await page.goto('/accrochages');
  await page.getByRole('button',{name:'Nouvelle salle'}).click();
  await page.getByLabel('Nom de la salle').fill('Galerie observations');
  await page.getByRole('button',{name:'Créer la salle'}).click();
  await page.getByRole('button',{name:'Nouvel accrochage'}).click();
  await page.getByRole('tab',{name:'Orbitale',exact:true}).click();
  await page.getByLabel('Nom du point de vue').fill('Observation orbitale');
  await page.getByRole('button',{name:'Conserver ce point de vue'}).click();
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.reload();
  await page.getByRole('button',{name:'Observation orbitale',exact:true}).click();
  await expect(page.locator('.stage-tag')).toHaveText('Orbitale orthographique');
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.getByRole('button',{name:'Dupliquer comme variante'}).click();
  await expect(page.getByRole('tab',{name:'B',exact:true})).toHaveAttribute('aria-selected','true');
  await page.getByRole('button',{name:'Supprimer le point de vue Observation orbitale'}).click();
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.getByRole('tab',{name:'A',exact:true}).click();
  await expect(page.getByRole('button',{name:'Observation orbitale',exact:true})).toBeVisible();
});

test('archive spatiale indépendante et consultation en lecture seule', async ({page}) => {
  await page.goto('/accrochages');
  await page.getByRole('button',{name:'Nouvelle salle'}).click();
  await page.getByLabel('Nom de la salle').fill('Galerie archive');
  await page.getByRole('button',{name:'Créer la salle'}).click();
  await page.getByRole('button',{name:'Nouvel accrochage'}).click();
  await page.getByLabel('Nom de l’archive').fill('Proposition conservée');
  await page.getByRole('button',{name:'Archiver la variante enregistrée'}).click();
  await expect(page.getByRole('button',{name:'Archiver la variante enregistrée'})).toBeEnabled();
  await expect(page.locator('.toast-error')).toHaveCount(0);
  await page.getByRole('link',{name:'Consulter les archives'}).click();
  await expect(page.getByRole('heading',{name:'Proposition conservée'})).toBeVisible();
  await expect(page.locator('.archive-stage .room-canvas')).toBeVisible();
  await page.getByRole('tab',{name:'Élévation',exact:true}).click();
  await expect(page.locator('.archive-stage .stage-tag')).toHaveText('Élévation depuis l’entrée');
  await page.reload();
  await expect(page.getByRole('heading',{name:'Proposition conservée'})).toBeVisible();
  await page.getByRole('button',{name:'Supprimer cette archive'}).click();
  await page.getByRole('button',{name:'Confirmer la suppression'}).click();
  await expect(page.getByText('Aucune proposition archivée.')).toBeVisible();
});

test('archive non vide : dimensions et médias conservés après modification de la source', async ({page}) => {
  await createArtwork(page);
  const artworkUrl=page.url();
  await page.locator('#artwork-height').fill('175');
  await page.locator('.height-field').getByRole('button',{name:'Enregistrer'}).click();
  await expect(page.locator('.height-field')).toContainText('Dimension déclarée');
  await page.locator('.importer input[type=file]').first().setInputFiles({
    name:'archive-sculpture.png',mimeType:'image/png',
    buffer:png(100,200,(x,y)=>x>30&&x<70&&y>10?[120,95,70,255]:[0,0,0,0])
  });
  await expect(page.locator('.photo-card')).toHaveCount(1);
  await page.goto('/accrochages');
  await page.getByRole('button',{name:'Nouvelle salle'}).click();
  await page.getByLabel('Nom de la salle').fill('Salle archive non vide');
  await page.getByRole('button',{name:'Créer la salle'}).click();
  await page.getByRole('button',{name:'Nouvel accrochage'}).click();
  await page.getByRole('button',{name:'Placer Sculpture fictive CI dans la salle'}).click();
  await expect(page.getByRole('button',{name:'Archiver la variante enregistrée'})).toBeDisabled();
  await page.locator('.studio-actions').getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.locator('.save-state')).toHaveText('Enregistré');
  await page.getByLabel('Nom de l’archive').fill('Sculpture originale');
  await page.getByRole('button',{name:'Archiver la variante enregistrée'}).click();
  await expect(page.getByRole('button',{name:'Archiver la variante enregistrée'})).toBeEnabled();
  await expect(page.locator('.toast-error')).toHaveCount(0);
  await page.getByRole('link',{name:'Consulter les archives'}).click();
  await expect(page.getByRole('heading',{name:'Sculpture originale'})).toBeVisible();
  await page.goto(artworkUrl);
  await page.locator('#artwork-height').fill('250');
  await page.locator('.height-field').getByRole('button',{name:'Enregistrer'}).click();
  await expect(page.locator('#artwork-height')).toHaveValue('250');
  await page.goto('/archives');
  await expect(page.getByRole('heading',{name:'Sculpture originale'})).toBeVisible();
  await expect(page.getByText('Sculpture fictive CI — 1,75 m',{exact:true})).toBeVisible();
  await expect(page.locator('.archive-stage .room-canvas')).toBeVisible();
  await expect(page.locator('.archive-stage [role=alert]')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Sculpture fictive CI — 1,75 m',{exact:true})).toBeVisible();
});

test('collection : sauvegarde, rechargement et suppression sans supprimer l’œuvre',async({page})=>{
 await createArtwork(page);await page.goto('/atelier');await page.getByRole('link',{name:'Collections',exact:true}).click();
 await page.getByLabel('Nom de la collection').fill('Recherche CI');await page.getByRole('button',{name:'Créer la collection'}).click();
 await page.getByRole('checkbox',{name:'Sculpture fictive CI'}).check();await page.getByRole('button',{name:'Enregistrer la collection'}).click();
 await expect(page.getByText('1 œuvre(s)',{exact:true})).toBeVisible();await page.reload();
 await page.getByRole('button',{name:'Recherche CI',exact:true}).click();await expect(page.getByRole('checkbox',{name:'Sculpture fictive CI'})).toBeChecked();
 await page.getByRole('button',{name:'Supprimer la collection',exact:true}).click();await page.getByRole('button',{name:'Confirmer la suppression de la collection'}).click();
 await expect(page.getByRole('button',{name:'Recherche CI',exact:true})).toHaveCount(0);await page.goto('/atelier');await expect(page.locator('.artwork-card')).toContainText('Sculpture fictive CI');
});

test('accueil et création à partir d’une intention de présentation',async({page})=>{
 await page.goto('/');await expect(page.getByRole('heading',{name:'Laboratoire spatial'})).toBeVisible();
 await page.getByRole('link',{name:'Mes présentations'}).click();await expect(page.getByRole('button',{name:'Créer la présentation'})).toBeDisabled();
 await page.getByRole('link',{name:'Gérer les espaces'}).click();
 await page.getByRole('button',{name:'Nouvelle salle'}).click();await page.getByLabel('Nom de la salle').fill('Espace intention');await page.getByRole('button',{name:'Créer la salle'}).click();
 await expect(page.locator('.room-block')).toContainText('Espace intention');
 await page.goto('/presentations');await page.getByLabel('Intention ou titre').fill('Relations entre les volumes');await page.getByRole('button',{name:'Créer la présentation'}).click();
 await expect(page).toHaveURL(/\/accrochages\//);await expect(page.locator('.plan-view svg')).toBeVisible();await expect(page.locator('.save-state')).toHaveText('Enregistré');
});

test('mobile : commandes tactiles masquables et cadrage après changement de viewport',async({page},testInfo)=>{
 test.skip(testInfo.project.name!=='mobile-emulated','Contrôles tactiles uniquement');
 await page.goto('/accrochages');await page.getByRole('button',{name:'Nouvelle salle'}).click();await page.getByLabel('Nom de la salle').fill('Galerie tactile');await page.getByRole('button',{name:'Créer la salle'}).click();await page.getByRole('button',{name:'Nouvel accrochage'}).click();
 await page.getByRole('tab',{name:'Salle',exact:true}).click();await expect(page.locator('.joystick')).toBeVisible();
 await page.getByRole('button',{name:'Masquer les commandes'}).click();await expect(page.locator('.joystick')).toHaveCount(0);await page.getByRole('button',{name:'Afficher les commandes'}).click();await expect(page.locator('.joystick')).toBeVisible();
 await page.getByRole('tab',{name:'Orbitale',exact:true}).click();await page.getByRole('button',{name:'Zoom avant'}).click();await page.setViewportSize({width:780,height:390});await expect(page.locator('.room-canvas')).toBeVisible();await expect(page.locator('.save-state')).toHaveText('Enregistré');
});


test('rendu au repos et réveil sur navigation, mesure de référence', async ({page}, testInfo) => {
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    window.__svFrames = 0;
    window.requestAnimationFrame = cb => raf(t => { window.__svFrames++; cb(t); });
  });
  await page.goto('/accrochages');
  await page.getByRole('button',{name:'Nouvelle salle'}).click();
  await page.getByLabel('Nom de la salle').fill('Galerie benchmark');
  await page.getByRole('button',{name:'Créer la salle'}).click();
  await page.getByRole('button',{name:'Nouvel accrochage'}).click();
  await page.getByRole('tab',{name:'Orbitale',exact:true}).click();
  await expect(page.locator('.room-canvas')).toBeVisible();
  await page.waitForTimeout(1000);
  const a = await page.evaluate(() => window.__svFrames);
  await page.waitForTimeout(1000);
  const b = await page.evaluate(() => window.__svFrames);
  await page.getByRole('button',{name:'Zoom avant'}).click();
  await page.waitForTimeout(600);
  const c = await page.evaluate(() => window.__svFrames);
  const metrics = { profile:testInfo.project.name, idleCallbacksPerSecond:b-a, zoomCallbacks:c-b, canvas:await page.locator('.room-canvas').evaluate(el=>({width:el.width,height:el.height})) };
  await testInfo.attach('render-benchmark.json',{body:JSON.stringify(metrics,null,2),contentType:'application/json'});
  await testInfo.attach('reference-room.png',{body:await page.locator('.room-canvas').screenshot(),contentType:'image/png'});
  expect(b-a).toBeLessThan(15);
  expect(c-b).toBeGreaterThan(0);
  await expect(page.locator('.room-view [role=alert]')).toHaveCount(0);
});
