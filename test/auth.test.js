import assert from 'node:assert/strict';
import { timingSafeEqual } from 'node:crypto';
import test from 'node:test';
import { Auth } from '../src/auth.js';

test('Basic authentication accepts only the configured credentials', (t) => {
  // Node exposes the Workers comparison primitive through node:crypto.
  t.mock.method(globalThis, 'crypto', () => ({ subtle: { timingSafeEqual } }), { getter: true });

  const auth = new Auth({ USERNAME: 'alice', PASSWORD: 'cal:dav' });
  function authenticate(credentials) {
    const request = new Request('https://example.test/', {
      headers: { Authorization: 'Basic ' + btoa(credentials) },
    });
    return auth.authenticate(request);
  }

  assert.deepEqual(authenticate('alice:cal:dav'), { success: true, username: 'alice' });
  for (const credentials of [
    'alice:',          // empty
    'alice:cal:da',    // shorter prefix
    'alice:cal:davx',  // longer, with the entire password as a prefix
    'alice:cal:dax',   // same length, wrong last byte
    'bob:cal:dav',     // correct password for the wrong username
  ]) {
    assert.deepEqual(authenticate(credentials), { success: false }, credentials);
  }
});
