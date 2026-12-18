import assert from 'node:assert/strict';
import mongoose from 'mongoose';

const samples = [
  ['Document local API setup','Task','Low','Resolved'],
  ['Keep table headings visible on scroll','Task','Medium','Open'],
  ['Export skips the last row','Bug','High','Resolved'],
  ['Add keyboard shortcuts to the editor','Task','Medium','In Progress'],
  ['Search clears after returning from a result','Bug','Medium','Open'],
  ['Invite link expires before the stated deadline','Bug','High','In Progress']
];

export async function capture(page, issues) {
  assert.equal(await issues.countDocuments(),0,'Capture requires an empty dedicated test collection');
  const ids=[];
  const url=new URL('/api/issues',page.url()).href;
  const shot=async name=>{
    assert.equal(await issues.countDocuments(),samples.length);
    await page.mouse.move(0,0);
    await page.screenshot({path:'docs/screenshots/'+name+'.png',fullPage:true});
  };
  try {
    for (const [title,type,priority,status] of samples) {
      const data={title,type,priority,status,description:title,severity:'Moderate'};
      if (type==='Bug') Object.assign(data,{
        reproductionSteps:'Repeat the reported workflow in a new session.',
        expectedBehavior:'The workflow completes without interruption.',
        actualBehavior:title
      });
      if (title===samples.at(-1)[0]) Object.assign(data,{
        status:'Open',severity:'Major',
        description:'A new workspace member cannot accept a valid invitation on the next day.',
        reproductionSteps:'Send a 48-hour invitation. Open the link 24 hours later in a private window.',
        expectedBehavior:'The invitation opens the account setup form.',
        actualBehavior:'The page says the invitation has expired.'
      });
      const response=await page.request.post(url,{headers:{'Idempotency-Key':crypto.randomUUID()},data});
      assert.equal(response.status(),201);
      const id=(await response.json()).issue._id;
      ids.push(new mongoose.Types.ObjectId(id));
      if (data.status!==status) {
        const update=await page.request.patch(url+'/'+id,{headers:{'X-Issue-Revision':'0'},data:{status}});
        assert.equal(update.status(),200);
      }
    }
    await page.setViewportSize({width:1280,height:900});
    await page.reload();
    await page.locator('ul li').nth(5).waitFor();
    await page.locator('dd').first().waitFor();
    assert.deepEqual(await page.locator('ul h3').allTextContents(),samples.map(row=>row[0]).reverse());
    await shot('dashboard');
    await page.getByRole('button',{name:samples.at(-1)[0]}).click();
    await page.locator('ol li').nth(1).waitFor();
    await shot('issue');
    await page.getByRole('button',{name:'← All issues'}).click();
    await page.getByRole('combobox',{name:'type'}).selectOption('Bug');
    await page.locator('ul li').nth(2).waitFor();
    await page.locator('dd').first().waitFor();
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>document.activeElement.blur());
    await shot('mobile');
  } finally {
    for (const _id of ids) await issues.deleteOne({_id});
    await page.setViewportSize({width:1280,height:820});
    await page.reload();
  }
}
