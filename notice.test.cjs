const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const notice = fs.readFileSync(path.join(__dirname, 'compatibility-notice.txt'), 'utf8')
  .trim().split(/\n\s*\n/);

for (const page of ['index.html', 'ios/index.html', 'android/index.html', 'support/index.html', 'manual/index.html', 'midi/index.html']) {
  test(`${page} preserves the complete compatibility notice`, () => {
    const html = fs.readFileSync(path.join(__dirname, page), 'utf8');
    const legal = html.match(/<(div|section) class="legal"[^>]*>([\s\S]*?)<\/\1>/);
    assert.ok(legal, 'Missing legal footer');
    const paragraphs = [...legal[2].matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g)]
      .map(match => match[1].trim());
    let previous = -1;
    for (const sentence of notice) {
      assert.equal(paragraphs.filter(text => text === sentence).length, 1);
      const current = paragraphs.indexOf(sentence);
      assert.ok(current > previous, 'Notice order changed');
      previous = current;
    }
    assert.equal(notice.length, 4);
    assert.equal(notice.at(-1), 'Continued updates and support for StajPilot are not guaranteed.');
  });
}

test('home compares connections and sends setup readers to their platform guide', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const overview = html.match(/<section[^>]*id="connections"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(overview, 'Missing connection overview');
  for (const [label, target] of [['Wi-Fi', 'wifi'], ['USB MIDI', 'quick-connect']]) {
    const nav = overview.match(new RegExp(`<nav[^>]*aria-label="${label} guides"[^>]*>([\\s\\S]*?)</nav>`))?.[1];
    assert.ok(nav, `Missing navigation for ${label}`);
    for (const platform of ['ios', 'android']) {
      assert.ok(nav.includes(`href="${platform}/index.html#${target}"`));
    }
  }
  assert.match(overview, /Wi-Fi and USB MIDI support different features/);
  assert.doesNotMatch(overview, /USB-B|USB-A|adapter|MIDI Global Channel|STORE on the PROFILER|Join your PROFILER/);
  assert.doesNotMatch(html, /Preparing for release|Stage 2 launch special|Wi-Fi PILOT editing requires 2\.0\.7/);
});

test('Wi-Fi precautions and the brief operation warning remain available', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const warning = html.match(/<details[^>]*id="wifi-notice"[^>]*>([\s\S]*?)<\/details>/);
  assert.ok(warning, 'Missing Wi-Fi notice');
  for (const text of [
    'Do not connect a USB cable to the KEMPER while using Wi-Fi mode.',
    'Connecting multiple devices to the KEMPER over Wi-Fi is not recommended.',
    'Experimental connection. Kemper does not provide official support for this connection.',
    'Operation may stop at any time, including due to firmware changes.',
    'Hardware stability and compatibility have not been verified.',
    'Please use this connection only if you agree to do so with these limitations in mind.',
  ]) {
    assert.ok(warning[1].includes(text), `Missing Wi-Fi notice text: ${text}`);
  }
  assert.match(html, /class="legal"[^>]*>\s*<p>Wi-Fi is experimental\.[^<]*firmware[^<]*protocol[^<]*stop Wi-Fi operation/);
  assert.match(html, /id="update-2-0-7"/, 'Old links to the Wi-Fi notice should still work');
});

test('platform pages separate USB MIDI from Wi-Fi and link to shared release notes', () => {
  const read = page => fs.readFileSync(path.join(__dirname, page), 'utf8');
  const home = read('index.html');
  assert.match(home, /Stage 3 features are developed for Wi-Fi first/);
  assert.match(home, /Limits on the data the PROFILER sends over USB MIDI/);
  assert.match(home, /id="updates"/);
  for (const version of ['3-0-4', '3-0-3', '3-0-2', '3-0-1', '3-0-0']) assert.ok(home.includes(`id="version-${version}"`));
  for (const [platform, usbPorts] of [
    ['ios', 'PROFILER USB-B only'],
    ['android', 'PROFILER USB-B or compatible USB-A'],
  ]) {
    const html = read(`${platform}/index.html`);
    const nav = html.match(/<nav class="connection-switcher"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav);
    assert.match(nav, /href="#quick-connect">USB MIDI/);
    assert.match(nav, /href="#wifi">Wi-Fi/);
    assert.ok(html.includes(usbPorts));
    assert.match(html, /id="wifi"[\s\S]*?Stage 3 features are developed for Wi-Fi first/);
    assert.ok(html.includes('../index.html#updates'));
    assert.doesNotMatch(html, /Submitted for review|Stage 2 launch special/);
  }
});

test('primary navigation keeps the two editors together on every page', () => {
  const destinations = [
    ['Home', 'index.html'],
    ['iPhone &amp; iPad', 'ios/index.html'],
    ['Android', 'android/index.html'],
    ['Manual', 'manual/index.html'],
    ['Song Editor', 'editor/index.html'],
    ['Setlist Editor', 'setlist-editor/index.html'],
  ];
  for (const page of [
    ...destinations.map(([, target]) => target),
    'midi/index.html', 'support/index.html', 'privacy/index.html',
  ]) {
    const html = fs.readFileSync(path.join(__dirname, page), 'utf8');
    const nav = html.match(/<nav class="site-nav" aria-label="Primary">([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav, page);
    const links = [...nav.matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)];
    assert.deepEqual(links.slice(0, 6).map(link => link[3]), destinations.map(([label]) => label));
    for (const [index, [, target]] of destinations.entries()) {
      const [, href, attributes] = links[index];
      assert.equal(path.normalize(path.join(path.dirname(page), href)), target, page);
      assert.equal(attributes.includes('aria-current="page"'), page === target, page);
    }
    assert.doesNotMatch(nav, /MIDI specification/);
  }
});

test('the MIDI reference stays under the manual', () => {
  const read = page => fs.readFileSync(path.join(__dirname, page), 'utf8');
  const manual = read('manual/index.html');
  const toc = manual.match(/<nav class="doc-toc"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(toc);
  const anchors = [...toc.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
  assert.equal(anchors.length, 12);
  for (const id of anchors) {
    const badge = id === 'usb-sync' ? 'doc-tag usb">USB MIDI' : 'doc-tag">Wi-Fi';
    assert.match(manual, new RegExp(`<section id="${id}">\\s*<h2>[^<]+<span class="${badge}`));
  }
  assert.match(toc, /\.\.\/midi\/index\.html/);
  const midi = read('midi/index.html');
  assert.match(midi, /class="doc-tag">Wi-Fi only/);
  assert.match(midi, /it does not forward the raw MIDI/);
  assert.match(midi, /0&ndash;127 MIDI values/);
});

test('both USB guides link to a dedicated explanation of USB synchronization', () => {
  const read = page => fs.readFileSync(path.join(__dirname, page), 'utf8');
  for (const platform of ['ios', 'android']) {
    assert.match(read(`${platform}/index.html`), /manual\/index.html#usb-sync/);
  }
  const section = read('manual/index.html').match(/<section id="usb-sync">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section);
  for (const text of ['not one-way', 'after a rig change', 'does not continuously poll Fixed FX',
    'does not continuously track knob', 'leaves periodic requests off',
    'avoid frequent millisecond-interval polling just to make USB MIDI controls appear bidirectional',
    'optional Morph position display', 'Leave MORPH set to NONE unless you need the live position display.',
    '<strong>SLOW</strong> (one request every 600 ms)']) assert.ok(section.includes(text));
});

test('home and manual identify Songs, Setlists and FX Scenes as StajPilot features', () => {
  const wording = 'Song Mode, Setlists and FX Scenes are StajPilot features, not built-in KEMPER PROFILER functions.';
  for (const page of ['index.html', 'manual/index.html']) {
    assert.ok(fs.readFileSync(path.join(__dirname, page), 'utf8').includes(wording));
  }
});

test('home and manual link to the Setlist Editor with the app version requirement', () => {
  const read = page => fs.readFileSync(path.join(__dirname, page), 'utf8');
  assert.match(read('index.html'), /href="setlist-editor\/index.html">Open Setlist Editor/);
  const manual = read('manual/index.html');
  assert.match(manual, /href="\.\.\/setlist-editor\/index.html"/);
  assert.match(manual, /20 lists of 20 positions/);
  const editor = read('setlist-editor/index.html');
  assert.match(editor, /id="preview-title">App compatibility/);
  assert.match(editor, /StajPilot 3\.0\.2 or later/);
  assert.ok(editor.indexOf('id="preview-title"') < editor.indexOf('id="book-title"'));
});

test('Looper release notes, manual and MIDI reference agree on the Wi-Fi workflow', () => {
  const read = page => fs.readFileSync(path.join(__dirname, page), 'utf8');
  const release = read('index.html').match(/<article id="version-3-0-3">([\s\S]*?)<\/article>/)?.[1];
  assert.ok(release);
  assert.ok(release.includes('href="manual/index.html#looper"'));
  assert.ok(release.includes('href="midi/index.html#looper-midi"'));
  const manual = read('manual/index.html').match(/<section id="looper">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(manual);
  assert.match(manual, /Not available over USB MIDI/i);
  assert.match(manual, /Use one open Looper panel at a time/);
  assert.match(manual, /href="\.\.\/midi\/index.html#looper-midi"/);
  assert.match(manual, /UNDO \/ REDO/);
  assert.match(manual, /three times within five seconds/);
  assert.doesNotMatch(manual, /Hold STOP for one second/i);
  const midi = read('midi/index.html').match(/<section id="looper-midi">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(midi);
  const rows = [...midi.matchAll(/<tr><th scope="row"><code>(\d+)<\/code><\/th><td>([^<]+)<\/td><td>(.*?)<\/td><\/tr>/g)];
  assert.deepEqual(rows.map(([, cc, action]) => [Number(cc), action]), [
    [102, 'REC / PLAY / DUB'], [103, 'Stop'], [104, 'Trigger'], [105, 'Reverse'],
    [106, 'Speed'], [107, 'Erase loop'], [108, 'StajPilot Looper panel'],
  ]);
  assert.match(rows[2][3], /<code>1<\/code> = press; <code>0<\/code> = release/);
  assert.match(rows[6][3], /<code>0<\/code> = close; <code>1<\/code> = open; <code>2<\/code> = toggle/);
  assert.match(midi, /CC 107 = 1/);
  assert.match(midi, /UNDO \/ REDO<\/strong> is an on-screen control with no assigned StajPilot CC/);
});

test('3.0.4 distinguishes the video mapping from the rotary defaults', () => {
  const read = page => fs.readFileSync(path.join(__dirname, page), 'utf8');
  const release = read('index.html').match(/<article id="version-3-0-4">([\s\S]*?)<\/article>/)?.[1];
  for (const target of ['manual/index.html#rotary', 'manual/index.html#looper', 'midi/index.html#rotary-midi']) {
    assert.ok(release.includes(`href="${target}"`));
  }
  const manual = read('manual/index.html');
  assert.match(manual, /id="rotary"/);
  const reference = read('midi/index.html');
  assert.match(reference, /href="#rotary-midi"/);
  const rotary = reference.match(/<section id="rotary-midi">([\s\S]*?)<\/section>/)?.[1];
  for (const page of [release, manual, rotary]) assert.ok(page.includes('https://www.youtube.com/watch?v=DqRST5FCSSw'));
  const rows = [...rotary.matchAll(/<th scope="row">([A-D])<\/th><td><code>(\d+)<\/code><\/td><td>([^<]+)<\/td><td>([^<]+)<\/td>/g)];
  assert.deepEqual(rows.map(row => row.slice(1)), [
    ['A', '90', 'Gain', 'STAJ'], ['B', '91', 'Rig Volume', 'STAJ'],
    ['C', '92', 'Morph', 'STAJ'], ['D', '93', 'PILOT Selected Knob', 'PILOT'],
  ]);
  assert.match(rotary, /CC 90 = Morph, CC 91&ndash;94 = No action/);
  assert.match(rotary, /<code>0<\/code><\/td><td>Left \/ down/);
  assert.match(rotary, /<code>1&ndash;127<\/code><\/td><td>Right \/ up/);
});
