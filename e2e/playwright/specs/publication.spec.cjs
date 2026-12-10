const {test,expect}=require('@playwright/test');
test('partages désactivés : aucun lien créé en mode local',async({page})=>{
 await page.goto('/partages');
 await expect(page.getByRole('heading',{name:'Partages privés'})).toBeVisible();
 await expect(page.getByRole('status')).toContainText('Publication externe désactivée');
 await expect(page.getByRole('button',{name:'Créer le lien privé'})).toHaveCount(0);
});
test('route visiteur indépendante et fermée lorsque le partage est désactivé',async({page})=>{
 let calls=0;
 await page.route('**/functions/v1/visit',async route=>{calls++;await route.abort();});
 await page.goto('/visite#'+'a'.repeat(64));
 await expect(page.getByRole('heading',{name:'Visite privée'})).toBeVisible();
 await expect(page.getByRole('alert')).toContainText('Lien indisponible');
 await expect(page.getByRole('navigation',{name:'Navigation principale'})).toHaveCount(0);
 expect(calls).toBe(0);
});
