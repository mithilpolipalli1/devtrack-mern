import assert from 'node:assert/strict';

export async function navigation(page, issues) {
  const click = name => page.getByRole('button',{name,exact:true}).click();
  const field = name => page.locator('[name='+name+']');
  const records = [];
  try {
    for (const type of ['Task','Bug']) {
      const title = crypto.randomUUID();
      records.push(title);
      await click('+ New issue');
      await field('title').fill(title);
      await field('description').fill('original');
      await field('type').selectOption(type);
      if (type==='Bug') {
        for (const name of ['actualBehavior','expectedBehavior','reproductionSteps']) await field(name).fill(name);
      }
      await click('Create issue');
      await page.getByText('Issue created.').waitFor();
      assert.equal(await page.locator('article h1').innerText(),title);
      assert.match(await page.locator('article').innerText(),new RegExp(type));
      assert.equal(await issues.countDocuments({title}),1);
      await click('← All issues');
      console.log('PASS open created',type);
    }
    const [a,b]=records;
    const url = async title => new URL('/api/issues/'+(await issues.findOne({title}))._id,page.url()).href;
    const first=await url(a), second=await url(b);
    const headers={'X-Issue-Revision':'0'};
    await page.getByText(a).waitFor();
    assert.equal((await page.request.patch(first,{headers,data:{description:'fresh'}})).status(),200);
    await click(a);
    await page.getByText('fresh',{exact:true}).waitFor();
    console.log('PASS external update');
    await click('← All issues');
    await page.route(first,route=>route.fulfill({status:503,json:{error:{message:'Read interrupted'}}}),{times:1});
    await click(a);
    await page.getByText(/Read interrupted/).waitFor();
    assert.equal(await page.locator('article').count(),0);
    await click('Retry');
    await page.getByText('fresh',{exact:true}).waitFor();
    console.log('PASS detail retry');
    await click('← All issues');
    const ready=Promise.withResolvers(), release=Promise.withResolvers(), done=Promise.withResolvers();
    await page.route(first,async route=>{
      const response=await route.fetch();
      ready.resolve();
      await release.promise;
      await route.fulfill({response}).catch(()=>{});
      done.resolve();
    },{times:1});
    await click(a);
    await ready.promise;
    await page.getByText('Loading issue…').waitFor();
    await click('← All issues');
    await click(b);
    await page.locator('article h1').waitFor();
    release.resolve();
    await done.promise;
    await page.waitForTimeout(150);
    assert.equal(await page.locator('article h1').innerText(),b);
    console.log('PASS obsolete detail response');
    await click('← All issues');
    await page.getByText(b).waitFor();
    assert.equal((await page.request.delete(second,{headers})).status(),204);
    await click(b);
    await page.getByText('This issue is no longer available.').waitFor();
    await page.getByText(a).waitFor();
    assert.equal(await page.getByText(b).count(),0);
    assert.equal(await page.locator('article').count(),0);
    console.log('PASS external deletion');
  } finally {
    for (const title of records) await issues.deleteOne({title});
    await page.reload();
  }
}
