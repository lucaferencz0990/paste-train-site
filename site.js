// The Paste Train website: finds out whether Paste Train is installed (so the page can show the
// real shortcut keys), checks the practice areas, and points the Pro buttons where they go.
// Paste Train only ever answers with its shortcut keys: nothing from your line is sent here.

(() => {
  const STORE_URL = 'https://chromewebstore.google.com/detail/paste-train/anookbphdmhahfledchaflpefjelaoaj'; // the Chrome Web Store listing
  const STORE_ID = 'anookbphdmhahfledchaflpefjelaoaj'; // its extension id, so visitors who already have it are recognized
  const PRO_ON_SALE = false; // turn on once the version with Pro (1.1.0) is on the Chrome Web Store
  const CHECKOUT = { // Polar checkout links (the same ones as in src/lib/pro-config.ts)
    yearly: 'https://buy.polar.sh/polar_cl_NjsUuFuatN3fj9lUXnZGp1oKJCX3gFhY42pRo4O4eU2',
    monthly: 'https://buy.polar.sh/polar_cl_QvA7JPRKqTcJyldTSq4WtUwiQGmx56McJZHuv0Dx1SL',
  };

  const body = document.body;
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];

  // ---------- Keys: the usual ones for this computer, until Paste Train tells us its own ----------

  const platform = (navigator.userAgentData?.platform || navigator.platform || '').toLowerCase();
  const isMac = platform.includes('mac');
  const isChromeOS = platform.includes('cros') || platform.includes('chrome os');
  const usualKeys = isMac
    ? { add: '⌃⇧C', paste: '⌃⇧V', nextField: '⌃⇧N', pasteAll: '⌃⇧A' }
    : isChromeOS
      ? { add: 'Alt+Shift+Q', paste: 'Alt+Shift+F', nextField: 'Alt+Shift+J', pasteAll: 'Alt+Shift+K' }
      : { add: 'Alt+Shift+Q', paste: 'Alt+Shift+V', nextField: 'Alt+Shift+F', pasteAll: 'Alt+Shift+L' };

  function showKeys(keys) {
    for (const [name, key] of Object.entries(keys)) {
      for (const element of all(`.key-${name}`)) element.textContent = key || 'not set';
    }
  }
  showKeys(usualKeys);
  for (const element of all('.native-copy')) element.textContent = isMac ? '⌘C' : 'Ctrl+C';
  for (const element of all('.native-paste')) element.textContent = isMac ? '⌘V' : 'Ctrl+V';

  // ---------- Is Paste Train installed? ----------
  // Paste Train opens this page with its id after the hash; the page remembers it for next time.

  const fromLink = new URLSearchParams(location.hash.slice(1)).get('ext');
  if (fromLink && /^[a-p]{32}$/.test(fromLink)) localStorage.setItem('pasteTrainExtension', fromLink);
  const candidates = [...new Set([fromLink, localStorage.getItem('pasteTrainExtension'), STORE_ID].filter(Boolean))];

  async function ask(extensionId, type) {
    if (!window.chrome?.runtime?.sendMessage) return null; // no extension can talk to this page
    try {
      const reply = await chrome.runtime.sendMessage(extensionId, { type });
      return reply?.ok ? reply : null;
    } catch {
      return null; // not installed (or turned off)
    }
  }

  let extensionId = null;
  (async () => {
    for (const id of candidates) {
      const reply = await ask(id, 'site/hello');
      if (!reply) continue;
      extensionId = id;
      showKeys(reply.shortcuts ?? {});
      break;
    }
    body.dataset.installed = extensionId ? 'yes' : 'no';
    pointProButtons();
  })();

  $('#customize-shortcuts')?.addEventListener('click', () => extensionId && ask(extensionId, 'site/open-shortcuts'));

  // ---------- Links that depend on what's set up ----------

  for (const link of all('.store-link')) if (STORE_URL) link.href = STORE_URL;

  function pointProButtons() {
    // The store's version can't start a trial until Pro is on sale; a copy that answers here can
    const trial = $('#pro-try');
    trial.hidden = !PRO_ON_SALE && !extensionId;
    $('#pro-soon').hidden = !trial.hidden;
    if (extensionId) trial.href = `trial.html#ext=${extensionId}&start=1`;
    else if (STORE_URL) trial.href = STORE_URL;
    const billing = $('input[name="billing"]:checked')?.value ?? 'yearly';
    const buy = $('#pro-buy');
    buy.hidden = !PRO_ON_SALE || !CHECKOUT[billing];
    if (CHECKOUT[billing]) buy.href = CHECKOUT[billing];
  }
  for (const option of all('input[name="billing"]')) option.addEventListener('change', pointProButtons);
  pointProButtons();

  // ---------- The practice areas ----------

  const valuesOf = (selector) => all(selector).map((input) => input.value.trim());
  const sameAs = (values, expected) => values.length === expected.length && values.every((value, i) => value === expected[i]);

  const formAnswer = ['Ada Lovelace', 'ada@example.com', 'London'];
  $('.practice-form').addEventListener('submit', (event) => event.preventDefault());
  $('.practice-form').addEventListener('input', () => {
    $('#form-done').hidden = !sameAs(valuesOf('.practice-form input'), formAnswer);
  });

  const tableAnswer = all('#source-table tbody td').map((cell) => cell.textContent.trim());
  $('#target-table').addEventListener('input', () => {
    $('#table-done').hidden = !sameAs(valuesOf('#target-table input'), tableAnswer);
  });

  // ---------- The tickets slide in once, when "How it works" comes into view ----------

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const line = $('.ticket-line');
    line.classList.add('waiting');
    new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      line.classList.remove('waiting');
      observer.disconnect();
    }, { rootMargin: '0px 0px -15% 0px' }).observe(line);
  }
})();
