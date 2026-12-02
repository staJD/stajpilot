(function (root) {
  'use strict';
  const listCount = 20;
  const slotsPerList = 20;
  const maxBank = 125;
  const maxName = 32;
  const maxNameBytes = maxName * 3;
  const header = [0x53, 0x50, 0x53, 0x45, 1]; // SPSE, version 1
  const maxBytes = header.length + listCount * (1 + maxNameBytes + slotsPerList);
  const digits = value => String(value).padStart(2, '0');
  const empty = () => Array.from({ length: listCount }, (_, i) => ({
    name: `Setlist ${digits(i + 1)}`,
    banks: Array(slotsPerList).fill(null),
  }));
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

  function validate(lists) {
    if (!Array.isArray(lists) || lists.length !== listCount) {
      throw new Error('The file must contain exactly 20 setlists.');
    }
    for (const list of lists) {
      if (!list || typeof list.name !== 'string' ||
          list.name.length > maxName || !list.name.trim() ||
          decoder.decode(encoder.encode(list.name)) !== list.name) {
        throw new Error('The file contains an invalid setlist name.');
      }
      if (!Array.isArray(list.banks) || list.banks.length !== slotsPerList) {
        throw new Error('Each setlist must contain exactly 20 slots.');
      }
      for (const bank of list.banks) {
        if (bank !== null && (!Number.isInteger(bank) || bank < 1 || bank > maxBank)) {
          throw new Error('Bank numbers must be between 1 and 125.');
        }
      }
    }
    return lists;
  }

  function encode(lists) {
    const bytes = [...header];
    for (const list of validate(lists)) {
      const name = encoder.encode(list.name);
      bytes.push(name.length, ...name, ...list.banks.map(value => value ?? 0));
    }
    return Uint8Array.from(bytes);
  }

  function decode(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length > maxBytes ||
        header.some((value, i) => bytes[i] !== value)) {
      throw new Error('Not a supported StajPilot .stajset file.');
    }
    let offset = header.length;
    const lists = Array.from({ length: listCount }, () => {
      const size = bytes[offset++];
      if (!size || size > maxNameBytes || offset + size + slotsPerList > bytes.length) {
        throw new Error('The setlist file is incomplete or damaged.');
      }
      const name = decoder.decode(bytes.subarray(offset, offset + size));
      offset += size;
      const banks = Array.from(bytes.subarray(offset, offset + slotsPerList), bank => bank || null);
      offset += slotsPerList;
      return { name, banks };
    });
    if (offset !== bytes.length) throw new Error('The setlist file has unexpected data.');
    return validate(lists);
  }

  function filename(date = new Date()) {
    const day = `${date.getFullYear()}-${digits(date.getMonth() + 1)}-${digits(date.getDate())}`;
    return `StajPilot_Setlists_${day}.stajset`;
  }

  const api = { listCount, slotsPerList, maxBank, maxName, maxBytes, digits,
    empty, encode, decode, filename };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StajSetlistFile = api;
})(globalThis);
