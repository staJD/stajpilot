const { test } = require('node:test');
const assert = require('node:assert/strict');
const file = require('./setlist-file.js');

test('whole-book roundtrip preserves numbers, names, holes, and duplicates', () => {
  const lists = file.empty();
  lists[0].name = '\uacf5\uc5f0';
  lists[0].banks[0] = 14;
  lists[0].banks[4] = 14;
  lists[10].banks[19] = 1;
  lists[19].name = 'Encore';
  lists[19].banks[0] = 125;
  lists[19].banks[19] = 99;
  assert.deepEqual(file.decode(file.encode(lists)), lists);
  assert.equal(file.filename(new Date(2026, 11, 2, 12)), 'StajPilot_Setlists_2026-12-02.stajset');
});

test('wire bytes have an independent v1 fixture', () => {
  const names = ['First', ...Array(18).fill('Empty'), 'Last'];
  const buffer = Buffer.concat([
    Buffer.from([0x53, 0x50, 0x53, 0x45, 1]),
    ...names.flatMap((name, index) => {
      const banks = Buffer.alloc(20);
      if (index === 19) banks[19] = 125;
      return [Buffer.from([name.length]), Buffer.from(name), banks];
    }),
  ]);
  const lists = file.decode(buffer);
  assert.equal(lists[19].name, 'Last');
  assert.equal(lists[19].banks[19], 125);
  assert.equal(lists[18].banks[19], null);
  assert.deepEqual(Buffer.from(file.encode(lists)), buffer);
});

test('bad version, malformed UTF-8, invalid bank and trailing data are rejected', () => {
  const good = file.encode(file.empty());
  const badVersion = good.slice();
  badVersion[4] = 2;
  const badName = good.slice();
  badName[6] = 0xff;
  const badBank = good.slice();
  badBank[badBank.length - 1] = 126;
  for (const bytes of [badVersion, badName, badBank, good.slice(0, -1), Uint8Array.of(...good, 0)]) {
    assert.throws(() => file.decode(bytes));
  }
  assert.throws(() => file.encode(file.empty().slice(0, 19)));
});
