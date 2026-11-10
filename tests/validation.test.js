const test = require('node:test');
const assert = require('node:assert/strict');
const { getPagination, isValidObjectId } = require('../utils/validation');

test('getPagination applies safe defaults and maximum limits', () => {
  assert.deepEqual(getPagination(undefined, undefined), { page: 1, limit: 20 });
  assert.deepEqual(getPagination('-2', '999'), { page: 1, limit: 50 });
  assert.deepEqual(getPagination('3', '10'), { page: 3, limit: 10 });
});

test('isValidObjectId rejects malformed route parameters', () => {
  assert.equal(isValidObjectId('507f1f77bcf86cd799439011'), true);
  assert.equal(isValidObjectId('not-an-object-id'), false);
  assert.equal(isValidObjectId(undefined), false);
});
