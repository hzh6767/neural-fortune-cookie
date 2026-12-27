const fortunes = {
  curious: [
    "A suspiciously specific yes is approaching. Bring snacks.",
    "The answer is hiding behind a door labeled 'try the weird way'.",
    "Your next small experiment will accidentally become a personality trait.",
    "A stranger will compliment your taste in something niche. Believe them."
  ],
  sleepy: [
    "Your pillow has reviewed the plan and requests one more hour.",
    "The path forward is soft, quiet, and suspiciously close to a nap.",
    "A tiny task completed before noon will make you feel mysteriously powerful.",
    "Tomorrow is willing to negotiate. Today recommends water."
  ],
  brave: [
    "The bold move is smaller than you think. Start before your brain files a complaint.",
    "You will survive the awkward first draft and gain one shiny new skill.",
    "Someone is waiting for your honest answer. Make it kind and make it clear.",
    "The universe rewards a little audacity and an exit strategy."
  ],
  skeptical: [
    "Your doubt is useful, but it cannot drive the car forever.",
    "Run one tiny test. If it fails, you get data and an excellent story.",
    "The evidence points toward 'probably'. Please wear sensible shoes.",
    "You are right to ask for receipts. The receipt is a surprisingly fun afternoon."
  ]
};
const addOns = [
  " Keep the strangely lucky receipt.",
  " Make your move before the kettle clicks.",
  " The pigeons already know.",
  " Let the odd detail lead.",
  " Expect a 73% chance of snacks."
];
const MAX_HISTORY = 4;

function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
// Keep one full cycle fresh, even if the same mood is used repeatedly.
function nextBase(mood, history) {
  if (typeof mood !== 'string' || !Object.prototype.hasOwnProperty.call(fortunes, mood)) return null;
  const bank = fortunes[mood];
  const recent = new Set(history.map(item => item.base).filter(base => bank.includes(base)).slice(0, bank.length - 1));
  return pick(bank.filter(base => !recent.has(base)));
}

// The visible list holds just four items across all moods. Draw state only
// uses built-in phrases, so alternating moods cannot evict another deck.
function createDraw() {
  const recent = new Map();
  const endings = new Map();
  return function draw(mood) {
    const past = recent.get(mood) || [];
    const base = nextBase(mood, past);
    if (!base) return null;
    recent.set(mood, [{ base }, ...past].slice(0, fortunes[mood].length - 1));
    let remaining = endings.get(base);
    if (!remaining || !remaining.length) remaining = addOns.slice();
    const addOn = pick(remaining);
    endings.set(base, remaining.filter(value => value !== addOn));
    return { base, addOn };
  };
}

function formatFortune(name, base, addOn) { return `${name ? `${name}, ` : ''}${base}${addOn}`; }
function formatKicker(question) { return question ? `Regarding: “${question}”` : 'A general-purpose cosmic nudge'; }
function formatTime(date) { return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
function activeBarCount() { return 2 + Math.floor(Math.random() * 4); }
function addToHistory(items, entry) { return [entry, ...items].slice(0, MAX_HISTORY); }

if (typeof document !== 'undefined') {
  const form = document.querySelector('#fortune-form');
  const nameInput = document.querySelector('#name');
  const moodInput = document.querySelector('#mood');
  const questionInput = document.querySelector('#question');
  const text = document.querySelector('#fortune-text');
  const kicker = document.querySelector('#fortune-kicker');
  const tag = document.querySelector('#fortune-tag');
  const copyButton = document.querySelector('#copy-button');
  const history = document.querySelector('#history');
  const clearHistory = document.querySelector('#clear-history');
  const meterBars = [...document.querySelectorAll('.meter span')];
  const clearAll = document.querySelector('#clear-all');
  const initial = { text: text.textContent, kicker: kicker.textContent, tag: tag.textContent };
  let draw = createDraw();
  let currentFortune = '';
  let historyItems = [];
  let currentItem = null;
  let copyLabelTimer;
  let copyRequest = 0;

  function renderHistory() {
    history.replaceChildren();
    clearHistory.disabled = historyItems.length === 0;
    if (historyItems.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty-history';
      empty.textContent = 'Your future will appear here.';
      history.append(empty);
      return;
    }
    historyItems.forEach((item) => {
      const entry = document.createElement('li');
      const time = document.createElement('time');
      const fortune = document.createElement('button');
      fortune.type = 'button';
      fortune.className = 'recall';
      if (item === currentItem) fortune.setAttribute('aria-current', 'true');
      fortune.addEventListener('click', () => {
        displayFortune(item);
        for (const row of history.querySelectorAll('.recall')) row.removeAttribute('aria-current');
        fortune.setAttribute('aria-current', 'true');
        copyButton.focus();
      });
      const mood = document.createElement('span');
      time.dateTime = item.iso;
      time.textContent = item.time;
      fortune.textContent = item.fortune;
      mood.className = 'tag';
      mood.textContent = item.mood;
      entry.append(time, fortune, mood);
      history.append(entry);
    });
  }

  function selectFortune() {
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(text);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function setCopyLabel(label, delay) {
    clearTimeout(copyLabelTimer);
    copyButton.textContent = label;
    copyLabelTimer = setTimeout(() => { copyButton.textContent = 'Copy fortune'; }, delay);
  }

  function resetCopy() {
    copyRequest++;
    clearTimeout(copyLabelTimer);
    copyButton.textContent = 'Copy fortune';
    copyButton.disabled = !currentFortune;
  }

  function displayFortune(item) {
    currentItem = item;
    currentFortune = item.fortune;
    text.textContent = currentFortune;
    kicker.textContent = formatKicker(item.question);
    tag.textContent = `${item.mood} / CRACKED`;
    resetCopy();
    meterBars.forEach((bar, index) => bar.classList.toggle('active', index < item.bars));
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const mood = moodInput.value;
    const result = draw(mood);
    if (!result) return;
    const { base, addOn } = result;
    const now = new Date();
    const item = {
      time: formatTime(now),
      iso: now.toISOString(),
      mood: mood.toUpperCase(),
      question: questionInput.value.trim(),
      bars: activeBarCount(),
      base,
      fortune: formatFortune(nameInput.value.trim(), base, addOn)
    };
    displayFortune(item);
    historyItems = addToHistory(historyItems, item);
    renderHistory();
  });

  copyButton.addEventListener('click', async () => {
    if (!currentFortune) return;
    const request = ++copyRequest;
    clearTimeout(copyLabelTimer);
    copyButton.textContent = 'Copy fortune';
    try {
      await navigator.clipboard.writeText(currentFortune);
      if (request === copyRequest) setCopyLabel('Copied', 1400);
    } catch {
      if (request !== copyRequest) return;
      selectFortune();
      setCopyLabel('Press Ctrl/Cmd+C', 3000);
    }
  });

  function clearResults() {
    currentFortune = '';
    currentItem = null;
    historyItems = [];
    draw = createDraw();
    resetCopy();
    text.textContent = initial.text;
    kicker.textContent = initial.kicker;
    tag.textContent = initial.tag;
    meterBars.forEach(bar => bar.classList.remove('active'));
    renderHistory();
    nameInput.focus();
  }
  clearHistory.addEventListener('click', clearResults);
  clearAll.addEventListener('click', () => {
    form.reset();
    clearResults();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { fortunes, addOns, MAX_HISTORY, pick, nextBase, createDraw, formatFortune, formatKicker, formatTime, activeBarCount, addToHistory };
}
