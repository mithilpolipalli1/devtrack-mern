import assert from 'node:assert/strict';

export async function reliability(page, issues) {
  const click = name => page.getByRole('button',{name,exact:true}).click();
  const field = name => page.locator('[name='+name+']');
  const alert = page.getByRole('alert');
  const endpoint = new URL('/api/issues',page.url()).href;
  const dialog = d => d.accept();
  page.on('dialog',dialog);
  for (const scenario of ['patch','applied','conversion','discard','overlap','delete','retry','present']) {
    const title = crypto.randomUUID();
    const data = {title, description:'original', type:'Bug', priority:'Medium', severity:'Minor',
      reproductionSteps:'steps', expectedBehavior:'expected', actualBehavior:'actual'};
    const result = await page.request.post(endpoint,{headers:{'Idempotency-Key':crypto.randomUUID()},data});
    assert.equal(result.status(),201);
    const url = endpoint+'/'+(await result.json()).issue._id;
    const read = () => issues.findOne({title});
    async function remote(revision,changes) {
      const response = await page.request.patch(url,{headers:{'X-Issue-Revision':String(revision)},data:changes});
      assert.equal(response.status(),200);
    }
    async function lose(status,after) {
      await page.route(url,async route=>{
        assert.equal((await route.fetch()).status(),status);
        if (after) await after();
        await route.abort();
      },{times:1});
    }
    try {
      await page.reload();
      await click(title);
      await click('Edit issue');
      const save = page.getByRole('button',{name:'Save changes'});
      if (scenario==='patch' || scenario==='applied') {
        await field('status').selectOption('Resolved');
        await lose(200,scenario==='patch' ? ()=>remote(1,{status:'In Progress'}) : null);
        await save.click();
        await alert.waitFor();
        assert.match(await alert.innerText(),/Save unconfirmed/);
        if (scenario==='patch') {
          assert.ok(await save.isDisabled());
          await click('Use server Status');
          assert.equal(await field('status').inputValue(),'In Progress');
        } else assert.match(await alert.innerText(),/already present/);
        await save.click();
        await page.getByText('No changes to save.').waitFor();
        const stored = await read();
        assert.equal(stored.status,scenario==='patch' ? 'In Progress':'Resolved');
        assert.equal(stored.revision,scenario==='patch' ? 2:1);
        assert.equal(stored.statusHistory.length,stored.revision+1);
      } else if (scenario==='conversion' || scenario==='discard') {
        await field('actualBehavior').fill('local diagnostic');
        await field('description').fill('local description');
        await remote(0,{type:'Task'});
        await save.click();
        await page.getByText(/Another edit/).waitFor();
        assert.ok(await save.isDisabled());
        await page.getByText('Actual behavior: local diagnostic').waitFor();
        if (scenario==='conversion') {
          await click('Restore Bug');
          await field('expectedBehavior').fill('');
          await save.click();
          await page.getByText('Expected behavior is required.').waitFor();
          await field('expectedBehavior').fill('expected');
        } else await click('Discard diagnostics');
        await save.click();
        await page.getByText('Issue updated.').waitFor();
        const stored=await read();
        assert.equal(stored.description,'local description');
        assert.equal(stored.actualBehavior,scenario==='conversion' ? 'local diagnostic':undefined);
      } else if (scenario==='overlap') {
        await field('description').fill('local');
        await remote(0,{description:'remote'});
        await save.click();
        await click('Keep local Description');
        await remote(1,{priority:'High'});
        await save.click();
        await page.waitForFunction(()=>document.querySelector('#priority').value==='High');
        await save.click();
        await page.getByText('Issue updated.').waitFor();
        assert.equal((await read()).description,'local');
        assert.equal((await read()).priority,'High');
      } else {
        await field('description').fill('updated');
        await save.click();
        await page.getByText('Issue updated.').waitFor();
        const methods=[];
        await page.route(url,async route=>{
          const method=route.request().method();
          methods.push(method);
          if (method==='DELETE' && methods.length===1) {
            if (scenario==='present') await remote(1,{description:'newer'});
            else assert.equal((await route.fetch()).status(),204);
            return route.abort();
          }
          if (scenario==='retry' && methods.length===2) return route.abort();
          await route.continue();
        });
        await click('Delete issue');
        if (scenario==='retry') {
          await page.getByText(/Deletion unconfirmed/).waitFor();
          assert.equal(await page.getByText('Delete issue').count(),0);
          await click('Retry');
        }
        if (scenario==='present') {
          await page.getByText(/Issue still exists/).waitFor();
          await page.getByText('newer',{exact:true}).waitFor();
          assert.equal(await page.getByText('Issue updated.').count(),0);
          await click('Delete issue');
          await page.getByText('Issue deleted.').waitFor();
        } else await page.getByText('Issue is no longer present.').waitFor();
        assert.deepEqual(methods,['DELETE','GET',...(scenario==='retry'?['GET']:scenario==='present'?['DELETE']:[])]);
        assert.equal(await read(),null);
        assert.equal(await page.getByText('Delete issue').count(),0);
        assert.equal(await page.getByText('Issue updated.').count(),0);
        await page.unroute(url);
      }
      console.log('PASS reliability',scenario);
    } finally { await issues.deleteOne({title}); }
  }
  page.off('dialog',dialog);
  await page.reload();
}
