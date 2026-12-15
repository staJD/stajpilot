const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const captures = {
  'wifi-staj-2-0-7.png': [2000, 1200],
  'wifi-pilot-2-0-7.png': [2000, 1200],
  'wifi-morph-2-0-7.png': [1920, 1080],
  'wifi-tuner-led-2-0-7.png': [1280, 800],
  'manual-looper-3-0-4.png': [1980, 576],
  'manual-rotary-3-0-4.png': [1920, 1080],
};

for (const [name, dimensions] of Object.entries(captures)) {
  test(`${name} retains its original PNG dimensions`, () => {
    const png = fs.readFileSync(path.join(__dirname, 'assets/images', name));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], dimensions);
  });
}

function checkCapture(page, html, name, [width, height] = captures[name]) {
  const link = [...html.matchAll(/<a href="([^"]+)"[^>]*><img src="([^"]+)"([^>]+)>/g)]
    .find(match => path.basename(match[2]) === name);
  assert.ok(link, `Missing linked screenshot: ${name}`);
  assert.equal(link[1], link[2], 'Full-size link must open the displayed capture');
  assert.ok(link[3].includes(`width="${width}" height="${height}"`));
  assert.ok(fs.statSync(path.resolve(__dirname, path.dirname(page), link[2])).size > 0);
}

for (const page of ['index.html', 'ios/index.html', 'android/index.html']) {
  test(`${page} links to the full STAJ capture and the shared illustrated manual`, () => {
    const html = fs.readFileSync(path.join(__dirname, page), 'utf8');
    checkCapture(page, html, 'wifi-staj-2-0-7.png');
    assert.ok(html.includes(`href="${page === 'index.html' ? '' : '../'}manual/index.html"`));
    assert.doesNotMatch(html, /stage2-pilot-photo\.png|(?:ios|android)-main-controller\.png|staj-mode-lenovo-20261023\.png/);
    assert.doesNotMatch(html, /PILOT editing is not available in Wi-Fi mode|does not intercept proprietary/);
    assert.doesNotMatch(html, /custom-tuner-demo\.png/);
  });
}

test('the manual links to full-size STAJ, PILOT, tuner, Looper and ROTARY screens', () => {
  const page = 'manual/index.html';
  const html = fs.readFileSync(path.join(__dirname, page), 'utf8');
  for (const name of ['wifi-staj-2-0-7.png', 'wifi-pilot-2-0-7.png', 'manual-looper-3-0-4.png', 'manual-rotary-3-0-4.png']) {
    checkCapture(page, html, name);
  }
  checkCapture(page, html, 'manual-tuner.jpg', [1600, 900]);
});

test('the iOS USB connection diagram remains in the guide', () => {
  const html = fs.readFileSync(path.join(__dirname, 'ios/index.html'), 'utf8');
  assert.ok(html.includes('ios-usb-connections-v2.png'));
});
