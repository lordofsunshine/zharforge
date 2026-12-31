import test from 'node:test';
import assert from 'node:assert/strict';
import { isSqliteConstraintError } from '../server/errors.js';

test('SQLite constraint errors cover node:sqlite and legacy codes', () => {
  assert.equal(isSqliteConstraintError({ code: 'SQLITE_CONSTRAINT_UNIQUE', message: 'UNIQUE constraint failed: bots.token_fingerprint' }), true);
  assert.equal(isSqliteConstraintError({ code: 'ERR_SQLITE_ERROR', errcode: 19, message: 'UNIQUE constraint failed: users.id' }), true);
  assert.equal(isSqliteConstraintError({ message: 'constraint failed', errcode: 19 }), true);
  assert.equal(isSqliteConstraintError({ code: 'ERR_SQLITE_ERROR', errcode: 5, message: 'database is locked' }), false);
  assert.equal(isSqliteConstraintError(new Error('database is locked')), false);
});
