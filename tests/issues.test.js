import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { app } from '../server/src/app.js';
import { connectDatabase } from '../server/src/config/db.js';
import { parseSearch } from '../server/src/middleware/validation.js';

test('literal bounded search', () => {
  assert.ok(parseSearch('.*').test('a.*b'));
  assert.ok(!parseSearch('.*').test('abc'));
  for (const value of [{}, ['a'], 'a'.repeat(101)]) assert.throws(() => parseSearch(value));
});

test('isolated HTTP writes and stored history', async t => {
  process.env.NODE_ENV = 'test';
  const db = await connectDatabase();

  assert.equal(db.databaseName, 'devtrack_test');
  const collection = db.collection('issues');
  const ids = [];
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    try { for (const _id of ids) await collection.deleteOne({ _id }); } finally { await mongoose.disconnect(); }
  });

  async function send(body, id, revision, status) {
    const headers = { 'Idempotency-Key': crypto.randomUUID(), 'Content-Type': 'application/json' };
    if (revision !== undefined) headers['X-Issue-Revision'] = String(revision);
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/issues' + (id ? '/' + id : ''), {
      method: id ? 'PATCH' : 'POST', headers,
      body: typeof body === 'string' ? body : JSON.stringify(body)
    });
    const result = await response.json();
    if (response.status === 201) ids.push(new mongoose.Types.ObjectId(result.issue._id));
    if (status) assert.equal(response.status, status, JSON.stringify(result));
    if (!response.ok) {
      assert.ok(result.error.code);
      assert.doesNotMatch(JSON.stringify(result), /mongodb:|stack|node_modules/i);
    }
    return { status: response.status, ...result };
  }

  const task = { title: ' Test ', description: 'Example', type: 'Task', priority: 'High', severity: 'Major' };
  const details = { reproductionSteps: 'Open', expectedBehavior: 'Works', actualBehavior: 'Fails' };
  await send('{', null, null, 400);
  for (const key of ['revision', 'statusHistory', '_id', 'createdAt', 'updatedAt', 'other', 'submissionKey', 'submissionHash', '$set']) {
    await send({ ...task, [key]: 'x' }, null, null, 422);
  }
  for (const invalid of [{ title: ' ' }, { type: 'Bug' }, details, { priority: {} }, { severity: 'None' }]) {
    await send({ ...task, ...invalid }, null, null, 422);
  }
  const { issue } = await send(task, null, null, 201);
  assert.equal(issue.revision, 0);
  assert.equal(issue.title, 'Test');
  assert.equal(issue.statusHistory[0].from, null);
  const id = issue._id;
  await send({ title: 'x' }, 'bad', 0, 400);
  await send({ title: 'x' }, id, undefined, 400);
  await send({ type: 'Bug' }, id, 0, 422);
  await send({ type: 'Bug', ...details }, id, 0, 200);
  await send({ type: 'Task', ...details }, id, 1, 422);
  await send({ type: 'Task' }, id, 1, 200);
  const read = () => collection.findOne({ _id: ids[0] });
  const converted = await read();
  for (const field of Object.keys(details)) assert.ok(!Object.hasOwn(converted, field));
  assert.equal(converted.statusHistory.length, 1);
  await send({ status: 'Resolved' }, id, 0, 409);
  const results = await Promise.all(['Resolved', 'In Progress'].map(status => send({ status }, id, 2)));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const saved = await read();
  assert.equal(saved.revision, 3);
  assert.equal(saved.statusHistory.length, 2);
  assert.equal(saved.statusHistory[1].from, 'Open');
  assert.equal(saved.statusHistory[1].to, saved.status);
  assert.ok(saved.statusHistory[1].changedAt instanceof Date);
  assert.ok(saved.updatedAt >= saved.createdAt);
  await send({ status: saved.status }, id, 3, 200);
  await send({ title: '  Test  ' }, id, 3, 200);
  await send({ title: 'Test' }, id, 2, 409);
  assert.deepEqual(await read(), saved);
  await send({ ...task, type: 'Bug', ...details }, null, null, 201);
});




test('React API client uses the live test server and canonical revision header', async t => {
  process.env.NODE_ENV = 'test';
  const db = await connectDatabase();
  assert.equal(db.databaseName, 'devtrack_test');
  const { api } = await import('../client/src/api.js');
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const original = globalThis.fetch;
  const base = 'http://127.0.0.1:' + server.address().port;
  // Node needs an absolute URL. Preserve the actual network request and headers.
  globalThis.fetch = (path, options) => original(base + path, options);
  let id;
  t.after(async () => {
    globalThis.fetch = original;
    server.close();
    try {
      if (id) await db.collection('issues').deleteOne({ _id: new mongoose.Types.ObjectId(id) });
    } finally { await mongoose.disconnect(); }
  });
  const title = crypto.randomUUID();
  const { issue } = await api.create({ title, description: 'Live client', priority: 'Low', severity: 'Minor', type: 'Task' }, crypto.randomUUID());
  id = issue._id;
  assert.equal((await api.list({ q: title })).total, 1);
  assert.ok((await api.stats()).open >= 1);
  const result = await api.update(id, { status: 'Resolved' }, 0);
  assert.equal(result.issue.revision, 1);
  await assert.rejects(api.remove(id, 0), { status: 409 });
  assert.deepEqual((await api.detail(id)).issue, result.issue);
  assert.equal(await api.remove(id, 1), undefined);
  await assert.rejects(api.detail(id), { status: 404 });
});


test('concurrent create, equivalent replay, changed body and deletion', async t => {
  process.env.NODE_ENV = 'test';
  const db = await connectDatabase();
  const key = crypto.randomUUID();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const collection = db.collection('issues');
  t.after(async () => {
    server.close();
    try { await collection.deleteMany({ submissionKey: key }); }
    finally { await mongoose.disconnect(); }
  });
  const url = 'http://127.0.0.1:' + server.address().port + '/api/issues';
  const body = { title: key, description: ' Test ', priority: 'Low', severity: 'Minor', type: 'Task' };
  const post = changes => fetch(url, {
    method:'POST', headers:{'Content-Type':'application/json','Idempotency-Key':key},
    body:JSON.stringify({...body,...changes})
  });
  const pair = await Promise.all([post(), post()]);
  assert.deepEqual(pair.map(r=>r.status).sort(),[200,201]);
  const [first, second] = await Promise.all(pair.map(r=>r.json()));
  assert.deepEqual(first,second);
  assert.doesNotMatch(JSON.stringify(first),/submissionKey|submissionHash/);
  assert.equal(await collection.countDocuments({submissionKey:key}),1);
  assert.equal((await post({description:'Test',status:'Open'})).status,200);
  assert.equal((await post({description:'Changed'})).status,409);
  assert.equal((await fetch(url+'/'+first.issue._id,{method:'DELETE',headers:{'X-Issue-Revision':'0'}})).status,204);
  assert.equal((await post()).status,201);
});
