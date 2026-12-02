(() => {
  'use strict';
  const file = globalThis.StajSetlistFile;
  const get = id => document.getElementById(id);
  const name = get('setlist-name');
  const picker = get('import-file');
  const dialog = get('import-dialog');
  const songPicker = get('song-file');
  const bankDialog = get('bank-dialog');
  const bankSearch = get('bank-search');
  const bankResults = get('bank-results');
  const status = get('status');
  const storageKey = 'stajpilot_web_setlist_book_v1';
  let lists = file.empty();
  let active = 0;
  let pendingImport = null;
  let songReference = null;
  let songReadRevision = 0;
  let bankSlot = null;

  function show(message, error = false) {
    status.textContent = message;
    status.classList.toggle('error', error);
  }

  function persist(message) {
    try {
      localStorage.setItem(storageKey, btoa(String.fromCharCode(...file.encode(lists))));
      show(message);
    } catch (_) {
      show('Browser storage unavailable. Export to keep your changes.', true);
    }
  }

  const setButtons = Array.from({ length: file.listCount }, (_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    const number = document.createElement('span');
    number.textContent = file.digits(index + 1);
    button.append(number);
    button.addEventListener('click', () => {
      if (active !== index) {
        active = index;
        render();
      }
    });
    get('setlists').append(button);
    return button;
  });

  function commitBank(position, bank) {
    if (lists[active].banks[position] !== bank) {
      lists[active].banks[position] = bank;
      updateCounts();
      updateTile(position);
      persist('Saved in this browser');
    } else if (status.classList.contains('error')) show('');
  }

  const slots = Array.from({ length: file.slotsPerList }, (_, index) => {
    const tile = document.createElement('div');
    tile.className = 'bank-slot';
    const number = document.createElement('span');
    number.className = 'bank-number';
    number.textContent = file.digits(index + 1);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button quiet slot-bank';
    button.setAttribute('aria-haspopup', 'dialog');
    const copy = document.createElement('span');
    copy.className = 'slot-bank-copy';
    const value = document.createElement('span');
    value.className = 'slot-bank-value';
    const song = document.createElement('span');
    song.className = 'slot-bank-song';
    const mark = document.createElement('span');
    mark.className = 'picker-mark';
    mark.setAttribute('aria-hidden', 'true');
    copy.append(value, song);
    button.append(copy, mark);
    button.addEventListener('click', () => selectBank(index));
    tile.append(number, button);
    get('slots').append(tile);
    return { tile, button, value, song };
  });

  function updateTile(index) {
    const { tile, button, value, song } = slots[index];
    const bank = lists[active].banks[index];
    const title = songReference?.names.get(bank);
    tile.classList.toggle('filled', bank !== null);
    value.textContent = bank === null ? 'Select bank' : `Bank ${file.digits(bank)}`;
    song.hidden = !title;
    song.textContent = title ?? '';
    button.title = title ?? '';
    button.setAttribute('aria-label', `Slot ${index + 1}: ${value.textContent}${title ? ` - ${title}` : ''}`);
  }

  function updateSongReference() {
    const source = get('song-source');
    source.textContent = songReference
      ? `${songReference.names.size} named banks \u00b7 ${songReference.filename}` : 'Song list (optional)';
    source.title = songReference?.filename ?? '';
    get('unload-songs').hidden = songReference === null;
    renderSlots();
  }

  function selectBank(index) {
    bankSlot = index;
    bankSearch.value = '';
    get('bank-dialog-title').textContent = `Select bank for slot ${file.digits(index + 1)}`;
    get('clear-bank').disabled = lists[active].banks[index] === null;
    renderBankChoices();
    bankDialog.showModal();
    const selected = bankResults.querySelector('[aria-current="true"]');
    if (selected) bankResults.scrollTop = selected.getBoundingClientRect().top - bankResults.getBoundingClientRect().top;
  }

  function pickBank(bank) {
    if (bankSlot === null) return;
    const position = bankSlot;
    bankSlot = null;
    commitBank(position, bank);
    bankDialog.close();
  }

  function renderBankChoices() {
    const query = bankSearch.value.trim().toLocaleLowerCase();
    const current = lists[active].banks[bankSlot];
    const choices = [];
    for (let bank = 1; bank <= file.maxBank; bank++) {
      const name = songReference?.names.get(bank) ?? '';
      const bankLabel = `Bank ${file.digits(bank)}`;
      if (!name.toLocaleLowerCase().includes(query) &&
          !bankLabel.toLowerCase().includes(query) && String(bank) !== query) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button quiet bank-choice';
      button.dataset.bank = String(bank);
      button.setAttribute('aria-current', String(bank === current));
      const number = document.createElement('span');
      number.className = 'choice-bank';
      number.textContent = bankLabel;
      button.append(number);
      if (name) {
        const title = document.createElement('span');
        title.className = 'choice-name';
        title.textContent = name;
        button.append(title);
      }
      button.addEventListener('click', () => pickBank(bank));
      choices.push(button);
    }
    get('bank-result-count').textContent = choices.length
      ? `${choices.length} ${choices.length === 1 ? 'bank' : 'banks'}` : 'No matching banks.';
    bankResults.replaceChildren(...choices);
    bankResults.scrollTop = 0;
  }

  function updateCounts() {
    const used = lists.map(list => list.banks.filter(bank => bank !== null).length);
    get('book-count').textContent = `${used.filter(count => count > 0).length} / ${file.listCount} setlists filled`;
    get('slot-count').textContent = `${used[active]} / ${file.slotsPerList} slots filled`;
    setButtons.forEach((button, index) => {
      button.classList.toggle('has-banks', used[index] > 0);
      button.setAttribute('aria-pressed', String(index === active));
      button.setAttribute('aria-label', `Setlist ${file.digits(index + 1)}: ${lists[index].name}`);
      button.title = lists[index].name;
    });
  }

  function renderSlots() {
    slots.forEach((_, index) => updateTile(index));
  }

  function render() {
    get('setlist-label').textContent = `SETLIST ${file.digits(active + 1)}`;
    name.value = lists[active].name;
    renderSlots();
    updateCounts();
  }

  name.addEventListener('change', () => {
    const value = name.value.trim();
    const previous = lists[active].name;
    name.value = previous;
    if (!value) {
      show('Enter a name for this setlist.', true);
      return;
    }
    if (previous === value) return;
    lists[active].name = value;
    try {
      file.encode(lists);
    } catch (error) {
      lists[active].name = previous;
      show(error.message, true);
      return;
    }
    name.value = value;
    updateCounts();
    persist('Saved in this browser');
  });

  get('import-button').addEventListener('click', () => picker.click());
  get('load-songs').addEventListener('click', () => songPicker.click());
  get('unload-songs').addEventListener('click', () => {
    ++songReadRevision;
    songReference = null;
    updateSongReference();
    show('Song list unloaded. Bank assignments are unchanged.');
    get('load-songs').focus();
  });
  songPicker.addEventListener('change', async () => {
    const selected = songPicker.files[0];
    songPicker.value = '';
    if (!selected) return;
    const revision = ++songReadRevision;
    try {
      if (selected.size > 2_000_000) throw new Error('The Song file is too large.');
      const source = globalThis.StajPilotSongFile.decode(await selected.text());
      const banks = globalThis.StajPilotSongs.parseDocument(source, { allowLong: true });
      if (revision !== songReadRevision) return;
      const names = new Map();
      for (const song of banks) {
        const title = song?.songName.trim();
        if (title) names.set(song.bank, title);
      }
      songReference = { filename: selected.name, names };
      updateSongReference();
      show(names.size ? '' : 'No song names in this file. All bank numbers are still available.');
    } catch (error) {
      if (revision === songReadRevision) show(error.message, true);
    }
  });
  bankSearch.addEventListener('input', renderBankChoices);
  bankSearch.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    const text = bankSearch.value.trim();
    if (/^\d{1,3}$/.test(text) && Number(text) >= 1 && Number(text) <= file.maxBank) {
      pickBank(Number(text));
    } else if (bankResults.childElementCount === 1) {
      pickBank(Number(bankResults.firstElementChild.dataset.bank));
    }
  });
  get('clear-bank').addEventListener('click', () => pickBank(null));
  get('cancel-bank').addEventListener('click', () => { bankSlot = null; bankDialog.close(); });
  bankDialog.addEventListener('cancel', () => { bankSlot = null; });
  picker.addEventListener('change', async () => {
    const selected = picker.files[0];
    picker.value = '';
    if (!selected) return;
    try {
      if (selected.size > file.maxBytes) throw new Error('This .stajset file is too large.');
      pendingImport = file.decode(new Uint8Array(await selected.arrayBuffer()));
      const used = pendingImport.filter(list => list.banks.some(bank => bank !== null)).length;
      get('import-summary').textContent =
        `${selected.name} \u00b7 ${used} of 20 setlists contain banks. Blank slots are also restored.`;
      dialog.showModal();
    } catch (error) {
      pendingImport = null;
      show(error.message, true);
    }
  });
  dialog.addEventListener('cancel', () => { pendingImport = null; });
  dialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const incoming = pendingImport;
    pendingImport = null;
    dialog.close();
    if (event.submitter?.value !== 'replace' || !incoming) return;
    lists = incoming;
    render();
    persist('Imported all 20 setlists');
  });
  get('export-button').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([file.encode(lists)], { type: 'application/octet-stream' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = file.filename();
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    show('Exported all 20 setlists');
  });

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) lists = file.decode(Uint8Array.from(atob(saved), char => char.charCodeAt(0)));
  } catch (_) {
    show('The saved setlists could not be opened. Import a backup to restore them.', true);
  }
  render();
})();
