import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

test('health, CRUD, global stats and persistence across server processes', { timeout: 25000 }, async t => {
  let child;
  const fixtures = new Map();
  async function start() {
    child = spawn(process.execPath, ['server/src/index.js'], {
      env: { ...process.env, NODE_ENV: 'test' }, stdio: ['ignore', 'pipe', 'inherit']
    });
    await once(child.stdout, 'data', { signal: AbortSignal.timeout(7000) });
  }
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode) return;
    const done = once(child, 'exit');
    child.kill();
    await done;
  }
  async function request(path, status = 200, method = 'GET', body, revision) {
    const headers = { 'Idempotency-Key': crypto.randomUUID(), 'Content-Type': 'application/json' };
    if (revision !== undefined) headers['X-Issue-Revision'] = String(revision);
    const response = await fetch('http://127.0.0.1:3000/api/' + path, {
      method, headers, body: JSON.stringify(body)
    });
    const result = response.status === 204 ? null : await response.json();
    assert.equal(response.status, status, JSON.stringify(result));
    if (method === 'POST' && status === 201) fixtures.set(result.issue._id, result.issue.revision);
    if (status === 204) fixtures.delete(path.split('/')[1]);
    return result;
  }
  await start();
  t.after(async () => {
    try {
      for (const [id, rev] of fixtures) await request('issues/' + id, 204, 'DELETE', undefined, rev);
    } finally { await stop(); }
  });
  assert.deepEqual(await request('health'), { status: 'ok', scope: 'process' });
  const before = await request('issues/stats');
  const tag = crypto.randomUUID();
  const task = { title: 'Search', description: tag + '.*', type: 'Task', priority: 'High', severity: 'Major' };
  const { issue } = await request('issues', 201, 'POST', task);
  const path = 'issues/' + issue._id;
  await stop();
  await start();
  assert.deepEqual((await request(path)).issue, issue);
  const second = await request('issues', 201, 'POST', { ...task, title: tag, description: 'other', status: 'Resolved' });
  const query = 'issues?q=' + tag.toUpperCase();
  assert.equal((await request(query + '.*')).total, 1);
  assert.deepEqual((await request(query + '&type=Task&priority=High&status=Open')).issues, [issue]);
  assert.equal((await request(query + '&priority=Low')).total, 0);
  assert.equal((await request(query + '&limit=1')).issues[0]._id, second.issue._id);
  assert.equal((await request(query + '&limit=1&page=2')).issues[0]._id, issue._id);
  assert.deepEqual(await request('issues/stats?status=Open'), {
    ...before, total: before.total + 2, open: before.open + 1, resolved: before.resolved + 1
  });
  for (const q of ['page=0','limit=101','q=a&q=b','status=bad','type[$ne]=Task','q=' + 'x'.repeat(101)]) {
    await request('issues?' + q, 400);
  }
  await request('issues/bad', 400);
  for (const revision of [undefined, '00','"0"', '-1','9007199254740992']) {
    await request(path, 400, 'DELETE', undefined, revision);
  }
  await request(path, 409, 'DELETE', undefined, 1);
  await request(path, 204, 'DELETE', undefined, 0);
  await request(path, 404);
  await request(path, 404, 'DELETE', undefined, 0);
  await request('issues/' + second.issue._id, 204, 'DELETE', undefined, 0);
  assert.deepEqual(await request('issues/stats'), before);
});
