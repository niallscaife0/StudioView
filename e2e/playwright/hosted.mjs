import {chromium,devices} from 'playwright';
import assert from 'node:assert/strict';

// Only a temporary visit link reaches the browser. No traces or URL logging.
export async function checkHosted(token,revoked){
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader'],env:{PATH:process.env.PATH,HOME:process.env.HOME}});
 let stage='opening';
 try{
  for(const device of ['Desktop Chrome','Pixel 7']){
   const page=await browser.newPage(devices[device]);
   page.setDefaultTimeout(15000);
   stage=device+' opening';
   await page.goto('https://studioview-v3.niallscaife0.workers.dev/visite#'+token);
   if(revoked){
     stage=device+' revoked';
     await page.getByRole('alert').filter({hasText:/révoqué/}).waitFor();
     assert.equal(await page.locator('canvas').count(),0);
   }else{
     stage=device+' visitor';
     await page.getByRole('heading',{name:'Fixture publication'}).waitFor();
     await page.locator('.room-canvas').waitFor();
     assert.equal(await page.getByRole('navigation').count(),0);
     stage=device+' fullscreen';
     await page.getByRole('button',{name:'Plein écran',exact:true}).click();
     await page.getByRole('button',{name:'Orbitale',exact:true}).click();
     await page.getByRole('button',{name:'Quitter le plein écran'}).click();
     await page.getByRole('tab',{name:'Orbitale',selected:true}).waitFor();
     await page.getByRole('tab',{name:'Immersive'}).click();
     assert.equal(await page.getByRole('alert').count(),0);
   }
   await page.close();
   console.log(device,revoked?'revocation verified':'immersive and orbit verified');
  }
 }catch{throw Error('Hosted V3 check failed at '+stage);}
 finally{await browser.close();}
}
