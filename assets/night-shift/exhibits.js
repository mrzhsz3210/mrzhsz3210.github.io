function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, className) {
  const node = element('button', className, label);
  node.type = 'button';
  return node;
}

function imageFor(exhibit) {
  const image = element('img', 'ns-exhibit-image');
  image.src = exhibit.image;
  image.alt = exhibit.character + '，' + exhibit.title;
  image.width = exhibit.width;
  image.height = exhibit.height;
  image.decoding = 'async';
  return image;
}

async function copyPrompt(text, dialog) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const previous = document.activeElement;
    const field = element('textarea', 'ns-copy-field');
    field.value = text;
    field.readOnly = true;
    dialog.append(field);
    field.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      field.remove();
      previous?.focus({ preventScroll: true });
    }
  }
}

export function renderExhibits(host, exhibits) {
  host.querySelector('dialog[open]')?.close();
  host.replaceChildren();
  if (!exhibits.length) return;

  const controls = element('div', 'ns-exhibit-filters');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', '按角色筛选');
  const grid = element('ul', 'ns-exhibit-grid');
  grid.setAttribute('aria-label', '角色展品');
  const gallery = element('div', 'ns-exhibit-gallery');
  gallery.append(controls, grid);
  host.append(gallery);

  const dialog = element('dialog', 'ns-exhibit-dialog');
  const bar = element('div', 'ns-sheet-bar');
  const heading = element('div', 'ns-sheet-heading');
  const byline = element('p', 'ns-sheet-byline');
  const title = element('h3', 'ns-sheet-title');
  heading.append(byline, title);
  const close = button('关闭', 'ns-sheet-control');
  close.autofocus = true;
  close.addEventListener('click', () => dialog.close());
  bar.append(heading, close);
  const body = element('div', 'ns-sheet-body');
  const figure = element('div', 'ns-sheet-figure');
  const viewport = element('div', 'ns-sheet-viewport');
  const tools = element('div', 'ns-sheet-tools');
  const prev = button('上一件', 'ns-sheet-control');
  const next = button('下一件', 'ns-sheet-control');
  const zoom = button('原尺寸', 'ns-sheet-control ns-sheet-zoom');
  const position = element('span', 'ns-sheet-position');
  tools.append(prev, position, next, zoom);
  figure.append(viewport, tools);
  const notes = element('div', 'ns-sheet-notes');
  body.append(figure, notes);
  dialog.append(bar, body);
  gallery.append(dialog);

  let visible = exhibits;
  let current = 0;
  let trigger;

  function setZoom(enabled) {
    viewport.classList.toggle('is-zoomed', enabled);
    viewport.tabIndex = enabled ? 0 : -1;
    zoom.setAttribute('aria-pressed', String(enabled));
    zoom.textContent = enabled ? '适合窗口' : '原尺寸';
    viewport.scrollTo(0, 0);
  }

  function show(index) {
    current = index;
    const item = visible[index];
    title.textContent = item.title;
    byline.textContent = item.character + ' · ' + item.kind;
    dialog.setAttribute('aria-label', '查看' + item.character + '的' + item.title);
    prev.disabled = index === 0;
    next.disabled = index === visible.length - 1;
    position.textContent = (index + 1) + ' / ' + visible.length;
    viewport.replaceChildren(imageFor(item));
    setZoom(false);
    notes.replaceChildren();
    notes.hidden = !item.prompt;
    body.classList.toggle('has-prompt', Boolean(item.prompt));
    if (item.prompt) {
      const toolbar = element('div', 'ns-prompt-toolbar');
      const label = element('h4', 'ns-prompt-label', item.promptKind || '出图提示词');
      const copy = button('复制', 'ns-sheet-control');
      copy.setAttribute('aria-label', '复制这件展品的提示词');
      const status = element('span', 'ns-copy-status');
      status.setAttribute('role', 'status');
      copy.addEventListener('click', async () => {
        status.textContent = (await copyPrompt(item.prompt, dialog)) ? '已复制' : '请选中原文复制';
      });
      toolbar.append(label, copy);
      const prompt = element('pre', 'ns-prompt-text', item.prompt);
      notes.append(toolbar, status, prompt);
    }
    body.scrollTop = 0;
    notes.scrollTop = 0;
  }

  prev.addEventListener('click', () => { if (current > 0) show(current - 1); });
  next.addEventListener('click', () => { if (current + 1 < visible.length) show(current + 1); });
  zoom.addEventListener('click', () => setZoom(!viewport.classList.contains('is-zoomed')));
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  });

  const filters = new Map();
  function select(character) {
    for (const [key, control] of filters) {
      control.setAttribute('aria-pressed', String(key === character));
    }
    visible = character === null ? exhibits : exhibits.filter(item => item.character === character);
    const cards = visible.map((item, index) => {
      const card = element('li', 'ns-exhibit-card');
      if (item.width > item.height) card.classList.add('is-wide');
      const open = button('', 'ns-exhibit-open');
      open.setAttribute('aria-label', '查看' + item.character + '的' + item.title);
      open.setAttribute('aria-haspopup', 'dialog');
      const frame = element('span', 'ns-exhibit-frame');
      const image = imageFor(item);
      image.loading = 'lazy';
      const expand = element('span', 'ns-exhibit-expand', '⤢');
      expand.setAttribute('aria-hidden', 'true');
      frame.append(image, expand);
      const caption = element('span', 'ns-exhibit-caption');
      caption.append(
        element('span', 'ns-exhibit-byline', item.character + ' · ' + item.kind),
        element('strong', 'ns-exhibit-title', item.title)
      );
      open.append(frame, caption);
      open.addEventListener('click', () => {
        trigger = open;
        show(index);
        dialog.showModal();
      });
      card.append(open);
      return card;
    });
    grid.replaceChildren(...cards);
  }

  for (const character of [null, ...new Set(exhibits.map(item => item.character))]) {
    const control = button(character ?? '全部', 'ns-filter');
    control.addEventListener('click', () => select(character));
    filters.set(character, control);
    controls.append(control);
  }
  select(null);
}
