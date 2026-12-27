// Run a throwaway copy of the real static page in Chrome. No npm dependencies.
'use strict';

const { spawnSync } = require('node:child_process');
const { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const chrome = process.env.CHROME_BIN ||
  (process.env.GITHUB_ACTIONS && process.platform === 'linux' ? 'google-chrome' : '');
if (!chrome) {
  console.log('Browser tests skipped. Set CHROME_BIN to a Chrome or Chromium executable to run them.');
  process.exit(0);
}

async function exercise() {
  const $ = (selector) => {
    const element = document.querySelector(selector);
    if (!element) throw new Error('Missing element ' + selector);
    return element;
  };
  const click = (selector) => $(selector).click();
  const enter = (selector, value, event = 'input') => {
    const el = $(selector);
    el.value = value;
    el.dispatchEvent(new Event(event, { bubbles: true }));
  };
  let passed = 0;
  const check = (ok, message) => {
    if (!ok) throw new Error('Check ' + (passed + 1) + ' failed. ' + message);
    passed++;
  };
  const draw = () => click('.primary');
  const value = () => $('#fortune-text').textContent;
  const kicker = () => $('#fortune-kicker').textContent;
  const copy = () => click('#copy-button');
  const copyLabel = () => $('#copy-button').textContent;
  const current = () => document.querySelectorAll('.recall[aria-current=true]');
  const bars = () => document.querySelectorAll('.meter span.active').length;
  const stub = writeText => Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  const initial = [value(), kicker()];
  check($('#clear-history').disabled && $('#copy-button').disabled && !bars(), 'initial state');
  enter('#name', ' 杜鹃 <b>Zoë</b> ');
  enter('#question', '  <b>Friday?</b>  ');
  enter('#mood', 'brave', 'change');
  draw();
  const first = value();
  const power = bars();
  check(first.startsWith('杜鹃 <b>Zoë</b>, ') && !document.querySelector('#fortune-text b'), 'literal name');
  check(kicker().includes('“<b>Friday?</b>”') && !document.querySelector('#fortune-kicker b'), 'literal question');
  check(power >= 2 && power <= 5 && $('#fortune-tag').textContent.startsWith('BRAVE'), 'meter and tag');
  check(current().length === 1 && current()[0].textContent === first, 'current item marked');
  let copied;
  stub(async text => { copied = text; });
  copy();
  await Promise.resolve();
  check(copied === first && !copied.includes('Friday?') && copyLabel() === 'Copied', 'copy answer only');
  enter('#mood', 'sleepy', 'change');
  enter('#question', 'Another!');
  draw();
  check(value() !== first && copyLabel() === 'Copy fortune', 'new result cancels previous label');
  enter('#question', 'draft');
  enter('#name', 'new name');
  click('#history li:nth-child(2) button');
  check(value() === first && bars() === power && kicker().includes('Friday?'), 'recall fixes result and meter');
  check($('#name').value === 'new name' && $('#question').value === 'draft' && $('#mood').value === 'sleepy', 'draft survives recall');
  check(current().length === 1 && current()[0].textContent === first && document.activeElement === $('#copy-button'), 'mark recall and focus');
  stub(() => Promise.reject(new Error('clipboard unavailable')));
  copy();
  await Promise.resolve();
  check(getSelection().toString() === first && copyLabel() === 'Press Ctrl/Cmd+C', 'denied access selects current result');
  let resolve;
  stub(() => new Promise(done => { resolve = done; }));
  copy();
  click('#clear-history');
  resolve();
  await Promise.resolve();
  check(value() === initial[0] && kicker() === initial[1] && !bars(), 'clear transmission and meter');
  check(copyLabel() === 'Copy fortune' && $('#copy-button').disabled, 'late copy cannot revive result');
  check(!current().length && $('#clear-history').disabled && !document.querySelector('.recall'), 'empty history');
  check($('#question').value === 'draft' && $('#name').value === 'new name' && document.activeElement === $('#name'), 'clearing results protects draft and focus');
  enter('#question', 'Q'.repeat(180));
  enter('#name', 'W'.repeat(32));
  const sets = Array.from($('#mood').options, () => new Set());
  for (let i = 0; i < 20; i++) {
    sets.forEach((set, j) => {
      $('#mood').selectedIndex = j;
      draw();
      set.add(value());
    });
  }
  check(sets.every(set => set.size === 20), 'four independent decks');
  check(document.querySelectorAll('.recall').length === 4 && current().length === 1, 'history stays bounded');
  check(document.documentElement.scrollWidth <= document.documentElement.clientWidth, 'long personal text fits screen');
  let reject;
  stub(() => new Promise((_, fail) => { reject = fail; }));
  copy();
  draw();
  reject(new Error('denied'));
  await Promise.resolve();
  check(copyLabel() === 'Copy fortune' && getSelection().toString() !== value(), 'stale failure cannot select new text');
  click('#clear-all');
  check($('#mood').value === 'curious' && !$('#question').value && !$('#name').value, 'reset draft');
  check(!bars() && value() === initial[0] && !current().length && $('#clear-history').disabled, 'reset results');
  draw();
  check(!value().includes('W'.repeat(32)) && !kicker().includes('Q'.repeat(180)), 'old fields never return');
  return passed;
}

async function report() {
  try {
    const n = await exercise();
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth + 1) {
      throw new Error('Page overflow. Width ' + root.clientWidth + ' content ' + root.scrollWidth);
    }
    if (window.firstPageError) throw new Error(window.firstPageError);
    window.parent.document.body.textContent = 'Checks passed ' + n + ' at ' + window.innerWidth;
  } catch (err) {
    window.parent.document.body.textContent = 'Check failure ' + encodeURIComponent(err.stack || err.message);
  }
}

const root = join(__dirname, '..');
const temp = mkdtempSync(join(tmpdir(), 'static-ui-'));
try {
  for (const file of ["app.js","style.css"]) {
    copyFileSync(join(root, file), join(temp, file));
  }
  const entry = join(temp, 'index.html');
  const html = readFileSync(join(root, 'index.html'), 'utf8')
    .replace('<head>', () => '<head><script>addEventListener("error", e => { window.firstPageError ||= e.message || "Script error"; });</script>')
    .replace('</body>', () => '<script>' + exercise + '\nwindow.addEventListener(\'load\', ' + report + ', { once: true });</script></body>');
  for (const width of [320,768,1280]) {
    // A desktop Chrome window may silently clamp 320px to 500px. A same-origin
    // inline frame gives the page the requested CSS viewport, even on a laptop.
    const escaped = html.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    const frame = '<!doctype html><meta charset="utf-8"><body><iframe width="' +
      width + '" height="900" srcdoc="' + escaped + '"></iframe></body>';
    writeFileSync(entry, width < 500 ? frame : html);
    const result = spawnSync(chrome, [
      '--headless', '--window-size=' + width + ',900', '--no-first-run', '--disable-background-networking', '--disable-sync',
      '--user-data-dir=' + join(temp, 'profile-' + width), '--dump-dom', pathToFileURL(entry).href,
    ], { encoding: 'utf8', timeout: 45000, maxBuffer: 8 * 1024 * 1024 });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error('Chrome exited early. ' + result.stderr.slice(-800));
    const output = result.stdout.match(/<body[^>]*>Checks passed (\d+) at (\d+)\s*<\/body>/);
    if (!output) {
      const error = result.stdout.match(/<body[^>]*>Check failure ([^<]*)<\/body>/);
      throw new Error(error ? decodeURIComponent(error[1].trim()) : 'No test result from Chrome');
    }
    if (Number(output[2]) !== width) {
      throw new Error('Expected viewport ' + width + 'px but got ' + output[2] + 'px');
    }
    console.log('Browser checks passed ' + output[1] + ' at ' + output[2] + 'px');
  }
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
