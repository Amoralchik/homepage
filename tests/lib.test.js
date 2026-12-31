'use strict';
// run with: node --test
process.env.TZ = 'Europe/Brussels'; // "local" times below are Brussels times
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../lib.js');

const val = r => (r ? r.value : null);

test('units', () => {
  const cases = {
    '10 km in mi': '6.21371 mi', '10km to miles': '6.21371 mi', '10 in in cm': '25.4 cm', '25.4 cm in in': '10 in', '100 f in c': '37.7778 °C',
    '-40 c to f': '-40 °F', '0 k in c': '-273.15 °C', '1,5 kg in g': '1500 g', '1,000 m in km': '1 km', '2 gb in mb': '2000 MB', '1 GiB in mib': '1024 MiB',
    '90 min in hours': '1.5 h', '5 lbs in kg': '2.26796 kg', '100 km/h in mph': '62.1371 mph', '1 cup in ml': '236.588 ml', '123456789 m in cm': '12345678900 cm',
  };
  for (const [q, want] of Object.entries(cases)) assert.equal(val(L.convertUnits(q)), want, q);
  for (const q of ['5 m in s', 'best 10 in tokyo', '10 things in life', 'km in mi', '10 usd in eur', '3 in 5', '1.2.3 km in mi']) assert.equal(L.convertUnits(q), null, q);
});

test('currency', () => {
  const rates = { EUR: 1, USD: 1.25, GBP: 0.8, JPY: 160 };
  const run = q => val(L.convertCurrency(L.currencyQuery(q), rates));
  assert.equal(run('50 usd in eur'), '40.00 EUR');
  assert.equal(run('$50 to £'), '32.00 GBP');
  assert.equal(run('50€ in usd'), '62.50 USD');
  assert.equal(run('1,000 yen in eur'), '6.25 EUR');
  assert.equal(run('10 pounds in dollars'), '15.63 USD');
  assert.equal(run('10 usd in xxx'), null);
  assert.equal(L.currencyQuery('50 usd in usd'), null);
});

test('time zones', () => {
  const now = Date.UTC(2026, 11, 22, 12, 0);
  const t = (q, o) => val(L.convertTime(q, { now, ...o }));
  assert.equal(t('3pm est in cet'), '21:00');
  assert.equal(t('15:00 london to tokyo'), '00:00 (+1 day)');
  assert.equal(t('9am in new york'), '03:00');
  assert.equal(t('1:30 am tokyo in la'), '08:30 (−1 day)');
  assert.equal(t('time in tokyo'), '21:00');
  assert.equal(t('what time is it in new york?'), '07:00');
  assert.equal(t('3pm est in cet', { h12: true }), '9:00 PM');
  for (const q of ['3 in tokyo', '25:00 in tokyo', '13pm in tokyo', 'time in nowhereland', '3pm in']) assert.equal(t(q), null, q);
});

test('findZone knows cities, old and new spellings', () => {
  for (const c of ['Kolkata', 'kyiv', 'new york', 'Ho Chi Minh', 'Europe/Brussels', 'antwerp', 'utc']) assert.ok(L.wallParts(0, L.findZone(c)).y, c);
  assert.equal(L.findZone('atlantis'), null);
});

test('wallToUtc copes with DST', () => {
  const at = (mo, d, h, mi = 0) => new Date(L.wallToUtc({ y: 2026, mo, d, h, mi }, 'Europe/Brussels')).toISOString().slice(0, 16);
  assert.equal(at(7, 1, 12), '2026-07-01T10:00');
  assert.equal(at(12, 1, 12), '2026-12-01T11:00');
  assert.equal(at(3, 29, 4), '2026-03-29T02:00'); // hours after the jump
  assert.equal(at(3, 29, 1), '2026-03-29T00:00');
  assert.equal(at(3, 29, 2, 30), '2026-03-29T01:30'); // skipped → 03:30 local
  assert.equal(at(10, 25, 12), '2026-10-25T11:00');
});

const cal = body => `BEGIN:VCALENDAR\r\n${body.trim().replace(/\r?\n/g, '\r\n')}\r\nEND:VCALENDAR\r\n`;
const ev = lines => `BEGIN:VEVENT\n${lines}\nEND:VEVENT`;
const between = (ics, from, to) => L.expandEvents(L.parseIcs(ics), Date.parse(from), Date.parse(to))
  .map(e => `${new Date(e.start).toISOString().slice(0, 16)} ${e.title}${e.allDay ? ' *' : ''}`);

test('ics: single, folded, escaped, all-day, alarms, cancelled', () => {
  const ics = cal([
    ev('UID:a\nDTSTART;TZID=America/New_York:20261222T090000\nDTEND;TZID=America/New_York:20261222T100000\nSUMMARY:Call\\, long na\n me\nBEGIN:VALARM\nDTSTART:19990101T000000Z\nSUMMARY:nope\nEND:VALARM'),
    ev('UID:b\nDTSTART;VALUE=DATE:20261220\nDTEND;VALUE=DATE:20261224\nSUMMARY:Trip'),
    ev('UID:c\nDTSTART:20261223T080000Z\nDURATION:PT30M\nSUMMARY:Zulu'),
    ev('UID:d\nDTSTART:20261223T090000Z\nSTATUS:CANCELLED\nSUMMARY:Gone'),
    ev('UID:e\nDTSTART;TZID="W. Europe Standard Time":20261223T120000\nSUMMARY:Outlook'),
  ].join('\n'));
  assert.deepEqual(between(ics, '2026-12-22T00:00Z', '2026-12-25T00:00Z'), [
    '2026-12-19T23:00 Trip *', '2026-12-22T14:00 Call, long name', '2026-12-23T08:00 Zulu', '2026-12-23T11:00 Outlook',
  ]);
  assert.throws(() => L.parseIcs('<html>sign in</html>'));
});

test('ics: weekly rule keeps wall time over DST, with exceptions and a moved one', () => {
  const ics = cal([
    ev('UID:w\nDTSTART;TZID=Europe/Brussels:20260302T100000\nDTEND;TZID=Europe/Brussels:20260302T110000\nRRULE:FREQ=WEEKLY;BYDAY=MO,TH\nEXDATE;TZID=Europe/Brussels:20260326T100000\nSUMMARY:Standup'),
    ev('UID:w\nRECURRENCE-ID;TZID=Europe/Brussels:20260330T100000\nDTSTART;TZID=Europe/Brussels:20260331T150000\nSUMMARY:Moved'),
  ].join('\n'));
  assert.deepEqual(between(ics, '2026-03-22T00:00Z', '2026-04-04T00:00Z'), [
    '2026-03-23T09:00 Standup', '2026-03-31T13:00 Moved', '2026-04-02T08:00 Standup',
  ]);
});

test('ics: other rules', () => {
  const r = (start, rule, from, to) => between(cal(ev(`UID:x\nDTSTART:${start}\nRRULE:${rule}\nSUMMARY:x`)), from, to).map(s => s.slice(0, 10));
  assert.deepEqual(r('20260101T100000Z', 'FREQ=DAILY;COUNT=3', '2026-01-01', '2026-02-01'), ['2026-01-01', '2026-01-02', '2026-01-03']);
  assert.deepEqual(r('20260101T100000Z', 'FREQ=DAILY;INTERVAL=2;UNTIL=20260105T100000Z', '2026-01-01', '2026-02-01'), ['2026-01-01', '2026-01-03', '2026-01-05']);
  assert.deepEqual(r('20260130T100000Z', 'FREQ=MONTHLY', '2026-01-01', '2026-05-01'), ['2026-01-30', '2026-03-30', '2026-04-30']);
  assert.deepEqual(r('20260127T100000Z', 'FREQ=MONTHLY;BYDAY=-1TU', '2026-01-01', '2026-04-01'), ['2026-01-27', '2026-02-24', '2026-03-31']);
  assert.deepEqual(r('20260130T100000Z', 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', '2026-01-01', '2026-04-01'), ['2026-01-30', '2026-02-27', '2026-03-31']);
  assert.deepEqual(r('20240229T100000Z', 'FREQ=YEARLY', '2024-01-01', '2029-01-01'), ['2024-02-29', '2028-02-29']);
  assert.deepEqual(r('20100101T100000Z', 'FREQ=DAILY', '2026-12-22', '2026-12-24'), ['2026-12-22', '2026-12-23']);
  assert.deepEqual(r('20260105T100000Z', 'FREQ=WEEKLY;INTERVAL=2;COUNT=3', '2026-01-01', '2027-01-01'), ['2026-01-05', '2026-01-19', '2026-02-02']);
});

test('site search', () => {
  const sites = [
    { key: 'jira', name: 'Work', url: 'https://example.atlassian.net/issues/?jql={q}' },
    { key: 'g', name: 'Google', url: 'https://www.google.com/search?q=' },
    { key: 'yt', name: 'YouTube', url: 'https://www.youtube.com/results?search_query=' },
    { key: 'so', name: 'Stack Overflow', url: 'https://stackoverflow.com/search?q=' },
    { key: 'x', name: 'X', alias: ['twitter'], url: 'https://x.com/search?q=' },
  ];
  const cases = {
    yo: 'yt', YouTube: 'yt', yt: 'yt', 'youtube.com': 'yt', 'https://www.youtube.com/': 'yt', so: 'so', 'stack over': 'so',
    'stackoverflow.c': 'so', twit: 'x', 'x.com': 'x', jira: 'jira', wor: 'jira', 'example.atl': 'jira', go: 'g',
  };
  for (const [q, want] of Object.entries(cases)) assert.equal((L.matchSite(q, sites) || {}).key, want, q);
  for (const q of ['', 'y', 'some', 'youtube cats', 'tube', 'https://', 'www.']) assert.equal(L.matchSite(q, sites), null, q);
});
