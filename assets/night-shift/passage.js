const maxProgressLength = 262144;
const mounted = new WeakMap();

function isProgress(value) {
  if (typeof value !== 'string' || value.length > maxProgressLength) return false;
  try {
    const state = JSON.parse(value);
    return state !== null && typeof state === 'object' && !Array.isArray(state);
  } catch {
    return false;
  }
}

// The embedded document has an opaque origin. Only its own save slot is bridged.
function storageAdapter(channel, origin, limit, stored, writable) {
  let current = stored;
  let slot = null;
  function bind(key) {
    if (typeof key !== 'string' || !/^[A-Za-z0-9._:-]{1,100}$/.test(key)) return false;
    if (slot === null) {
      slot = key;
      parent.postMessage({ channel, key, operation: 'open' }, origin);
    }
    return slot === key;
  }
  return Object.freeze({
    getItem(key) {
      return bind(key) ? current : null;
    },
    setItem(key, value) {
      if (!writable || !bind(key) || typeof value !== 'string' || value.length > limit) {
        throw new Error('Progress storage is unavailable.');
      }
      current = value;
      parent.postMessage({ channel, key, operation: 'set', value }, origin);
    },
    removeItem(key) {
      if (!bind(key)) return;
      current = null;
      parent.postMessage({ channel, key, operation: 'remove' }, origin);
    }
  });
}

function scriptLiteral(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

export function mountPassage(iframe, html, { saveSlot = 'main' } = {}) {
  if (!(iframe instanceof HTMLIFrameElement) || typeof html !== 'string') {
    throw new TypeError('Expected a frame and an HTML document.');
  }

  if (typeof saveSlot !== 'string' || !/^[a-z][a-z0-9-]{0,23}$/.test(saveSlot)) {
    throw new TypeError('Invalid progress slot.');
  }
  const progressSlot = 'night-room.passage.' + saveSlot + '.v1';
  if (!/<head(?:\s[^>]*)?>/i.test(html)) {
    throw new Error('Unsupported embedded document.');
  }

  mounted.get(iframe)?.();
  const channel = crypto.randomUUID();
  let storage = null;
  let initial = null;
  try {
    const value = localStorage.getItem(progressSlot);
    if (isProgress(value)) initial = value;
    storage = localStorage;
  } catch { /* An in-memory session can still run. */ }

  const parentOrigin = location.origin === 'null' ? '*' : location.origin;
  const args = [channel, parentOrigin, maxProgressLength, initial, !!storage].map(scriptLiteral).join(',');
  const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
  const prelude = '<meta http-equiv="Content-Security-Policy" content="' + policy + '">'
    + '<script>Object.defineProperty(window,"localStorage",{value:(' + storageAdapter.toString() + ')(' + args + ')});</script>';
  const embedded = html.replace(/<head(?:\s[^>]*)?>/i, head => head + prelude);

  let slot = null;
  function save(event) {
    if (!storage || event.origin !== 'null' || event.source !== iframe.contentWindow) return;
    const message = event.data;
    if (message?.channel !== channel || typeof message.key !== 'string' || !/^[A-Za-z0-9._:-]{1,100}$/.test(message.key)) return;
    if (message.operation === 'open' && slot === null) slot = message.key;
    if (message.key !== slot) return;
    try {
      if (message.operation === 'set' && isProgress(message.value)) storage.setItem(progressSlot, message.value);
      if (message.operation === 'remove') storage.removeItem(progressSlot);
    } catch { /* Browser storage may be full. */ }
  }
  function unmount() {
    if (mounted.get(iframe) !== unmount) return;
    mounted.delete(iframe);
    window.removeEventListener('message', save);
    iframe.removeAttribute('src');
    iframe.srcdoc = '';
  }

  mounted.set(iframe, unmount);
  iframe.setAttribute('sandbox', 'allow-scripts allow-downloads');
  iframe.referrerPolicy = 'no-referrer';
  iframe.allowFullscreen = true;
  window.addEventListener('message', save);
  iframe.srcdoc = embedded;
  return unmount;
}
