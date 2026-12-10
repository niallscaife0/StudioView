const {test,expect}=require('@playwright/test');
test('diagnostic mobile : géométrie, défilement et hit-test des commandes',async({page},info)=>{
 test.skip(info.project.name!=='mobile-emulated','Diagnostic mobile uniquement');
 await page.goto('/accrochages');
 await page.getByRole('button',{name:'Nouvelle salle'}).click();
 await page.getByLabel('Nom de la salle').fill('Diagnostic mobile');
 await page.getByRole('button',{name:'Créer la salle'}).click();
 await page.getByRole('button',{name:'Nouvel accrochage'}).click();
 await expect(page.locator('.plan-view svg')).toBeVisible();
 const measurements=[];
 for(const selector of ['.studio-bar .view-switch','.mobile-workspace-switch','.studio-left','.studio-right','.variant-bar','.variant-actions button']){
  const loc=page.locator(selector).first();
  await loc.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  const data=await loc.evaluate(el=>{
   const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right}};
   const desc=e=>e?{tag:e.tagName,cls:e.getAttribute('class'),rect:rect(e)}:null;
   const r=el.getBoundingClientRect(),x=Math.max(0,Math.min(innerWidth-1,r.x+r.width/2)),y=Math.max(0,Math.min(innerHeight-1,r.y+r.height/2));
   return {target:desc(el),hit:desc(document.elementFromPoint(x,y)),stack:document.elementsFromPoint(x,y).slice(0,5).map(desc),containsHit:el.contains(document.elementFromPoint(x,y)),viewport:{width:innerWidth,height:innerHeight,scrollX,scrollY,documentWidth:document.documentElement.scrollWidth,documentHeight:document.documentElement.scrollHeight,visual:visualViewport?{width:visualViewport.width,height:visualViewport.height,offsetTop:visualViewport.offsetTop,offsetLeft:visualViewport.offsetLeft,scale:visualViewport.scale}:null},overflow:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>(visualViewport?.width??innerWidth)+2&&getComputedStyle(e).position!=='fixed'}).slice(0,25).map(desc),panels:[...document.querySelectorAll('.studio-bar,.studio-body,.studio-center,.studio-panel,.variant-bar')].map(desc)};
  });
  measurements.push({selector,...data});
 }
 await info.attach('mobile-layout.json',{body:JSON.stringify(measurements,null,2),contentType:'application/json'});
 console.log('MOBILE_LAYOUT '+JSON.stringify(measurements));
 const widths=measurements.map(m=>m.viewport.documentWidth-(m.viewport.visual?.width??m.viewport.width));
 expect(Math.max(...widths)).toBeLessThanOrEqual(2);
 const nav=page.getByRole('navigation',{name:'Espace de travail mobile'});
 await nav.getByRole('button',{name:'Observer',exact:true}).click();
 await expect(page.locator('.studio-left')).toBeHidden();
 await expect(page.locator('.studio-right')).toBeHidden();
 await expect(page.locator('.plan-view svg')).toBeVisible();
 await nav.getByRole('button',{name:'Placer',exact:true}).click();
 await expect(page.locator('.studio-left')).toBeVisible();
 await expect(page.locator('.studio-right')).toBeHidden();
 await nav.getByRole('button',{name:'Régler',exact:true}).click();
 await expect(page.locator('.studio-right')).toBeVisible();
 await expect(page.locator('.studio-left')).toBeHidden();
});
