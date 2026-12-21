import assert from 'node:assert/strict';
import test from 'node:test';
import { CalDAVHandler } from '../src/caldav-handler.js';

test('MKCALENDAR keeps the retired whole-property regexes out of the handler', () => {
  const handlerSource = CalDAVHandler.prototype.handleMkcalendar.toString();
  for (const tag of ['d:displayname', 'c:calendar-description']) {
    const retiredPattern = new RegExp(`<${tag}>(.*?)</${tag}>`, 'i');
    assert.ok(!handlerSource.includes(retiredPattern.source), `Retired regex for ${tag}`);
  }
});

async function createCalendar(properties) {
  let inserted;
  const db = {
    prepare() {
      return {
        bind(...values) {
          return { async run() { inserted = values; } };
        },
      };
    },
  };
  const request = new Request('https://example.test/caldav/work/', {
    method: 'MKCALENDAR',
    body: `<c:mkcalendar xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:d="DAV:">
      <d:set><d:prop>${properties}</d:prop></d:set>
    </c:mkcalendar>`,
  });
  const response = await new CalDAVHandler({ DB: db }).handleMkcalendar(request, 'work');
  assert.equal(response.status, 201);
  const [, , displayName, description] = inserted;
  return { displayName, description };
}

test('stores the first complete value for each property, preserving case and whitespace', async () => {
  const result = await createCalendar(`
    <D:DisplayName> Work </D:DisplayName><d:displayname>Later</d:displayname>
    <C:Calendar-Description>Team schedule</C:Calendar-Description>
    <c:calendar-description>Later</c:calendar-description>`);
  assert.deepEqual(result, { displayName: ' Work ', description: 'Team schedule' });
});

test('uses defaults for absent properties', async () => {
  assert.deepEqual(await createCalendar(''), { displayName: 'work', description: '' });
});

test('uses defaults for unmatched delimiters', async () => {
  const result = await createCalendar(
    '</d:displayname><d:displayname><d:displayname>' +
    '</c:calendar-description><c:calendar-description><c:calendar-description>',
  );
  assert.deepEqual(result, { displayName: 'work', description: '' });
});

test('preserves an explicitly empty display name', async () => {
  assert.deepEqual(await createCalendar('<d:displayname></d:displayname>'), {
    displayName: '', description: '',
  });
});

for (const [label, separator] of Object.entries({
  LF: '\n', CR: '\r', CRLF: '\r\n', LS: '\u2028', PS: '\u2029',
})) {
  test(`skips values spanning ${label} and reads subsequent complete properties`, async () => {
    const result = await createCalendar(`
      <d:displayname>Old${separator}name</d:displayname><d:displayname>New</d:displayname>
      <c:calendar-description>Old${separator}description</c:calendar-description>`);
    assert.deepEqual(result, { displayName: 'New', description: '' });
  });
}
