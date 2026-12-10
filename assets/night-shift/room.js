import { renderExhibits } from './exhibits.js?v=2';
import { mountPassage } from './passage.js';

const byId = id => document.getElementById(id);
const dialog = byId('play-window');
const decoder = new TextDecoder();
let lockerKey;
let disposeGallery;
let gameRequest;
let unmount;
let gameButton;
const previews = [];

function bytesFromBase64(value) {
  return Uint8Array.from(atob(value), ch => ch.charCodeAt(0));
}

function preview(data) {
  const url = URL.createObjectURL(new Blob([bytesFromBase64(data)], {type:'image/webp'}));
  previews.push(url);
  return url;
}

async function decryptPacket(name, key, signal) {
  const url = new URL('./' + name + '.bin', import.meta.url);
  const response = await fetch(url, {signal});
  if (!response.ok) throw new Error('fetch');
  const packet = new Uint8Array(await response.arrayBuffer());
  const additionalData = new TextEncoder().encode('quay/v1/' + name);
  return crypto.subtle.decrypt({
    name:'AES-GCM', iv:packet.slice(0, 12), additionalData
  }, key, packet.slice(12));
}

async function readPacket(name, key, signal) {
  return decoder.decode(await decryptPacket(name, key, signal));
}

async function readShelf(key) {
  if (typeof DecompressionStream !== 'function') return JSON.parse(await readPacket('shelf-v2',key));
  const source = await decryptPacket('shelf-v2z',key);
  const stream = new Blob([source]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}

async function loadPicture(id, signal) {
  if (!/^[0-9a-f]{32}$/.test(id) || !lockerKey) throw new Error('invalid picture');
  const bytes = await decryptPacket('art/' + id, lockerKey, signal);
  return new Blob([bytes], {type:'image/webp'});
}

function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label) node.textContent = label;
  return node;
}

function closeStage() {
  gameRequest?.abort();
  gameRequest = null;
  unmount?.();
  unmount = null;
  byId('stage').replaceChildren();
  gameButton?.focus({preventScroll:true});
}

async function startGame(game, button) {
  gameButton = button;
  const request = new AbortController();
  gameRequest = request;
  byId('game-name').textContent = game.title;
  byId('load-message').textContent = '正在打开游戏…';
  dialog.showModal();
  byId('exit-game').focus();
  try {
    if (!['passage','house'].includes(game.packet)) throw new Error('unknown packet');
    let html = await readPacket(game.packet, lockerKey, request.signal);
    if (request.signal.aborted) return;
    if (game.edition) {
      if (!['original','clean'].includes(game.edition)) throw new Error('unknown edition');
      html = html.replace(/<head(?:\s[^>]*)?>/i, head =>
        head + '<script>window.WHITE_ELM_EDITION=' + JSON.stringify(game.edition) + ';<\/script>');
    }
    const frame = document.createElement('iframe');
    frame.title = game.title;
    frame.referrerPolicy = 'no-referrer';
    byId('stage').replaceChildren(frame);
    unmount = mountPassage(frame, html, {saveSlot:game.slot});
    byId('load-message').textContent = '';
  } catch (error) {
    if (!request.signal.aborted) byId('load-message').textContent = '游戏加载失败。请返回寄存处后重新试一次。';
  }
}

function gameCard(game, index, covers) {
  const card = element('article', index === 0 ? 'game featured' : 'game');
  const img = document.createElement('img');
  img.src = covers[game.cover];
  img.alt = game.coverAlt;
  const copy = element('div', 'game-copy');
  copy.append(element('small', '', game.kind), element('h3', '', game.title), element('p', '', game.description));
  const actions = element('div', 'game-actions');
  const button = element('button', 'game-action', game.action);
  button.type = 'button';
  button.addEventListener('click', () => startGame(game, button));
  actions.append(button);
  for (const link of game.links) {
    const a = element('a', '', link.title);
    a.href = link.href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    actions.append(a);
  }
  copy.append(actions);
  card.append(img, copy);
  return card;
}

async function unlock(value) {
  const status = byId('status');
  const submit = byId('pickup').querySelector('button');
  if (submit.disabled || lockerKey) return;
  if (!window.crypto?.subtle) {
    status.textContent = '请在 HTTPS 网页中用现代浏览器打开寄存处。';
    return;
  }
  const token = value.trim();
  if (!/^[A-Za-z0-9_-]{22}$/.test(token)) {
    status.textContent = '取件码应为凭条上的完整 22 位字符。';
    byId('code').focus();
    return;
  }
  submit.disabled = true;
  status.textContent = '正在核对凭条…';
  try {
    const raw = bytesFromBase64(token.replace(/-/g,'+').replace(/_/g,'/') + '==');
    const key = await crypto.subtle.importKey('raw', raw, {name:'AES-GCM'}, false, ['decrypt']);
    const manifest = await readShelf(key);
    const covers = manifest.covers.map(preview);
    const art = manifest.exhibits;
    const cards = manifest.games.map((game, index) => gameCard(game, index, covers));
    byId('games').replaceChildren(...cards);
    lockerKey = key;
    disposeGallery = renderExhibits(byId('exhibits'), art, loadPicture, manifest.topics);
    byId('pickup').reset();
    byId('gate').hidden = true;
    byId('lock').hidden = false;
    byId('collection').hidden = false;
    byId('byline').textContent = '今晚寄放着 ' + cards.length + ' 款游戏和 ' + art.length + ' 件角色底稿。';
    byId('play-heading').focus({preventScroll:true});
    status.textContent = '';
  } catch (error) {
    lockerKey = null;
    disposeGallery?.();
    previews.splice(0).forEach(url => URL.revokeObjectURL(url));
    status.textContent = error.name === 'OperationError' ? '这张凭条没有对上，请检查取件码。' : '未能打开寄存柜，请检查网络并再试一次。';
  } finally {
    submit.disabled = false;
  }
}

byId('pickup').addEventListener('submit', event => {
  event.preventDefault();
  unlock(byId('code').value);
});
function relock() {
  disposeGallery?.();
  lockerKey = null;
  closeStage();
  byId('collection').hidden = true;
  byId('games').replaceChildren();
  byId('exhibits').replaceChildren();
  previews.splice(0).forEach(url => URL.revokeObjectURL(url));
  history.replaceState(null, '', location.pathname + location.search);
  location.reload();
}
byId('lock').addEventListener('click', relock);
byId('exit-game').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', closeStage);
window.addEventListener('pageshow', event => {
  if (event.persisted && lockerKey) relock();
});
function takeTicket() {
  const ticket = new URLSearchParams(location.hash.slice(1)).get('ticket');
  if (ticket === null) return;
  history.replaceState(null, '', location.pathname + location.search);
  unlock(ticket);
}
window.addEventListener('hashchange', takeTicket);
takeTicket();
