import { test, expect } from '@playwright/test';
test('progressive renderer accumulates samples and produces nonuniform pixels',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto('/pathtracing-test.html');
  await page.waitForFunction(()=>document.body.dataset.result, {timeout:110000});
  const result=JSON.parse(await page.locator('body').getAttribute('data-result'));
  console.log('GPU_PROBE',JSON.stringify(result),JSON.stringify(errors));
  expect(result.failure).toBeUndefined();
  expect(result.samples).toBeGreaterThanOrEqual(9);
  expect(result.max-result.min).toBeGreaterThan(10);
  expect(result.error).toBe(0);
  expect(errors.filter(e=>/shader|webgl|program|invalid/i.test(e))).toEqual([]);
});
