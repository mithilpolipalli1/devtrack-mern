import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { once } from 'node:events';
import { errors } from '../server/src/middleware/errors.js';
import { app } from '../server/src/app.js';

for (const [ErrorType, expected] of [
  [mongoose.Error.MongooseServerSelectionError, 503],
  [mongoose.mongo.MongoNotConnectedError, 503],
  [TypeError, 500]
]) {
  test('controlled error mapping ' + ErrorType.name, t => {
    Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, value: expected === 503 ? 1 : 0 });
    t.after(() => { delete mongoose.connection.readyState; });
    let status;
    errors(new ErrorType('private detail'), {}, {
      status(value) { status = value; return this; },
      json(body) {
        assert.equal(status, expected);
        assert.equal(body.error.code, expected === 503 ? 'DATABASE_UNAVAILABLE' : 'INTERNAL_ERROR');
        assert.doesNotMatch(JSON.stringify(body), /private detail|stack/);
      }
    });
  });
}

test('JSON syntax versus shape', async t => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const statuses = [];
  for (const body of ['42','null','true','"abc"','{','[]','"'+ 'a'.repeat(131072) +'"']) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/issues', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body
    });
    statuses.push(response.status);
    await response.json();
  }
  assert.deepEqual(statuses, [422,422,422,422,400,422,413]);
});
