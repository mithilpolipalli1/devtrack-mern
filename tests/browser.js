import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import mongoose from 'mongoose';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { app } from '../server/src/app.js';
import { connectDatabase } from '../server/src/config/db.js';

process.env.NODE_ENV = 'test';
const db = await connectDatabase();
assert.equal(db.databaseName, 'devtrack_test');
const issues = db.collection('issues');
const tag = crypto.randomUUID();
const api = app.listen(0, '127.0.0.1');
await once(api, 'listening');
let browser, vite;
try {
  vite = await createServer({ root:'client', server:{ port:0, proxy:{'/api':'http://127.0.0.1:'+api.address().port} } });
  await vite.listen();
  browser = await chromium.launch({ channel:'chrome', headless:true });
  const page = await browser.newPage();
  page.setDefaultTimeout(4500);
  const button = name => page.getByRole('button',{name,exact:true}).click();
  const input = name => page.locator('[name='+name+']');
  const see = text => page.getByText(text,{exact:true}).first().waitFor();
  await page.goto(vite.resolvedUrls.local[0]);

  if (process.argv.includes('--screenshots')) await (await import('./screenshots.js')).capture(page,issues);
  await (await import('./navigation.js')).navigation(page, issues);
  await (await import('./reliability.js')).reliability(page, issues);
  const width = async size => {
    await page.setViewportSize({width:size,height:820});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  };
  const stats = page.locator('dd').first();
  await stats.waitFor();
  const count = Number(await stats.innerText());
  if (!count) await page.getByText(/No issues yet/).waitFor();
  await width(1280);
  const oldStats = Promise.withResolvers();
  const ready = Promise.withResolvers();
  await page.route('**/api/issues/stats',async route=>{
    const response = await route.fetch();
    ready.resolve();
    await oldStats.promise;
    await route.fulfill({response}).catch(()=>{});
  },{times:1});
  await page.reload();
  await ready.promise;
  await button('+ New issue');
  await input('type').selectOption('Bug');
  await input('actualBehavior').fill('lost draft');
  await input('type').selectOption('Task');
  await input('type').selectOption('Bug');
  assert.equal(await input('actualBehavior').inputValue(),'lost draft');
  await width(360);
  await input('title').fill('  ');
  await button('Create issue');
  await see('Title is required.');
  await page.waitForFunction(()=>document.activeElement.id==='title');
  assert.equal(await input('title').getAttribute('aria-describedby'),'title-error');
  assert.equal(await input('title').getAttribute('aria-invalid'),'true');
  await input('title').fill(tag);
  await input('description').fill('test');
  await input('reproductionSteps').fill('steps');
  await input('expectedBehavior').fill('expected');
  await page.route('**/api/issues',route=>route.fulfill({status:422,json:{error:{fields:{description:'Check description'}}}}),{times:1});
  await button('Create issue');
  await see('Check description');
  await page.waitForFunction(()=>document.activeElement.id==='description');
  assert.equal(await input('title').inputValue(),tag);
  console.log('PASS field errors, focus and diagnostics');
  await page.route('**/api/issues',async route=>{
    const result=await route.fetch();
    assert.equal(result.status(),201);
    await route.abort();
  },{times:1});
  await button('Create issue');
  await page.getByText(/Save unconfirmed/).waitFor();

  await button('Create issue');
  await see('Issue created.');
  assert.equal(await page.locator('article h1').innerText(),tag);
  await page.route('**/api/issues/stats',route=>route.fulfill({status:503,json:{error:{message:'Stats unavailable'}}}),{times:1});
  await button('← All issues');
  await page.getByText(/Stats unavailable/).waitFor();
  await button('Retry');
  await stats.waitFor();
  oldStats.resolve();
  await page.waitForTimeout(200);
  assert.equal(Number(await stats.innerText()),count+1);
  assert.equal(await issues.countDocuments({title:tag}),1);
  await see(tag);
  await width(360);
  console.log('PASS lost response retry, refresh recovery and mobile list');
  const search = page.getByRole('searchbox');
  let release;
  const delayed = new Promise(resolve=>{release=resolve;});
  const started = Promise.withResolvers();
  await page.route('**/api/issues?*', async route=>{
    const response=await route.fetch();
    started.resolve();
    await delayed;
    await route.fulfill({response}).catch(()=>{});
  },{times:1});
  await search.fill('absent'+tag);
  await started.promise;
  await search.fill(tag);
  await see(tag);
  release();
  await page.waitForTimeout(200);
  for (const [name,value] of Object.entries({type:'Bug',priority:'Medium',status:'Open'})) {
    await page.getByRole('combobox',{name}).selectOption(value);
  }
  await button(tag);
  await width(360);
  await button('Edit issue');
  await input('status').selectOption('Resolved');
  await input('type').selectOption('Task');
  await page.getByText(/removes all stored/).waitFor();
  const stored=await issues.findOne({title:tag});
  const url=origin()+'/api/issues/'+stored._id;
  function origin() { return new URL(page.url()).origin; }
  const external=await page.request.patch(url,{headers:{'X-Issue-Revision':'0'},data:{priority:'High'}});
  assert.equal(external.status(),200);
  page.on('dialog',dialog=>dialog.accept());
  await button('Save changes');
  await page.getByText(/Another edit/).waitFor();
  assert.equal(await input('status').inputValue(),'Resolved');
  assert.equal(await input('priority').inputValue(),'High');
  await button('Save changes');
  await see('Issue updated.');
  assert.equal(await page.locator('ol li').count(),2);
  assert.match(await page.locator('ol').innerText(),/Open → Resolved/);
  assert.equal((await issues.findOne({title:tag})).actualBehavior,undefined);
  console.log('PASS out-of-order search, filters, conflict rebase, conversion and history');
  await width(1280);
  await button('Delete issue');
  await see('Issue deleted.');
  await stats.waitFor();
  assert.equal(Number(await stats.innerText()),count);
  assert.equal(await issues.countDocuments({title:tag}),0);
  await width(360);
  console.log('PASS deletion and counts');
  for (let i=0;i<11;i++) {
    const response=await page.request.post(origin()+'/api/issues',{
      headers:{'Idempotency-Key':crypto.randomUUID()},
      data:{title:tag,description:String(i),type:'Task',priority:'Low',severity:'Minor'}
    });
    assert.equal(response.status(),201);
  }
  await search.fill(tag);
  await button('Clear filters');
  await search.fill(tag);
  await button('Next');
  await page.waitForFunction(()=>document.querySelectorAll('ul li').length===1);
  await width(360);
  await button('Previous');
  await page.waitForFunction(()=>document.querySelectorAll('ul li').length===10);
  await width(1280);
  console.log('PASS pagination and delayed global counts');
} finally {
  await browser?.close();
  await vite?.close();
  api.close();
  await issues.deleteMany({title:tag});
  await mongoose.disconnect();
}
