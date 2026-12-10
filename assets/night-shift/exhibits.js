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


export function renderExhibits(host, exhibits, loadPicture, topics) {
  host.replaceChildren();
  if (!exhibits.length) return () => {};
  const gallery = element('div', 'ns-exhibit-gallery');
  const finder = element('div', 'ns-finder');
  const search = element('input', 'ns-search');
  search.type = 'search';
  search.placeholder = '搜索角色、图名或材质';
  search.setAttribute('aria-label', search.placeholder);
  const reset = button('清除筛选', 'ns-sheet-control');
  const searchRow = element('div', 'ns-search-row');
  searchRow.append(search, reset);
  const charGroup = element('div', 'ns-exhibit-filters');
  const topicGroup = element('div', 'ns-exhibit-filters');
  for (const [group,label] of [[charGroup,'按角色筛选'],[topicGroup,'按专题筛选']]) {
    group.setAttribute('role','group');
    group.setAttribute('aria-label',label);
  }
  finder.append(searchRow, charGroup, topicGroup);
  const summary = element('p','ns-results');
  summary.setAttribute('role','status');
  summary.tabIndex = -1;
  const grid = element('ul','ns-exhibit-grid');
  grid.setAttribute('aria-label','角色展品');
  const pager = element('nav','ns-pager');
  pager.setAttribute('aria-label','画册翻页');
  const before = button('上一页','ns-sheet-control');
  const after = button('下一页','ns-sheet-control');
  const pageNumber = element('span','ns-sheet-position');
  pager.append(before, pageNumber, after);
  const dialog = element('dialog','ns-exhibit-dialog');
  const bar = element('div','ns-sheet-bar');
  const heading = element('div','ns-sheet-heading');
  const byline = element('p','ns-sheet-byline');
  const title = element('h3','ns-sheet-title');
  const close = button('关闭','ns-sheet-control');
  close.autofocus = true;
  close.onclick = () => dialog.close();
  heading.append(byline,title);
  bar.append(heading,close);
  const body = element('div','ns-sheet-body');
  const figure = element('div','ns-sheet-figure');
  const viewport = element('div','ns-sheet-viewport');
  const tools = element('div','ns-sheet-tools');
  const prev = button('上一件','ns-sheet-control');
  const next = button('下一件','ns-sheet-control');
  const zoom = button('原尺寸','ns-sheet-control ns-sheet-zoom');
  const pos = element('span','ns-sheet-position');
  const save = button('保存此图','ns-sheet-control');
  tools.append(prev,pos,next,zoom,save);
  figure.append(viewport,tools);
  const notes = element('aside','ns-sheet-notes');
  body.append(figure,notes);
  dialog.append(bar,body);
  gallery.append(finder,summary,grid,pager,dialog);
  host.append(gallery);

  const size = 18;
  const byImage = new Map(exhibits.map(x => [x.image,x]));
  const chars = [...new Set(exhibits.map(x => x.character))];
  const keyword = s => s.normalize('NFKC').toLowerCase().trim();
  const haystacks = new Map(exhibits.map(x => [x,keyword([x.character,x.title,x.kind,...x.tags].join(' '))]));
  let character = '', topic = '', page = 0, visible = [], active = [], current = 0, trigger;
  let sheet, thumbs, observer, history = [];
  const chipSets = [];
  function makeChips(keys,group,first,choose) {
    const map = new Map();
    for (const k of ['',...keys]) {
      const b = button(k || first,'ns-filter');
      b.onclick = () => { choose(k); page = 0; draw(); };
      group.append(b); map.set(k,b);
    }
    chipSets.push(map);
  }
  makeChips(chars,charGroup,'全部角色',v => { character = v; });
  makeChips(topics,topicGroup,'全部专题',v => { topic = v; });

  async function paint(image,id,signal) {
    const blob = await loadPicture(id,signal);
    if (signal.aborted) return;
    const url = URL.createObjectURL(blob);
    signal.addEventListener('abort',() => URL.revokeObjectURL(url),{once:true});
    image.src = url;
    await image.decode();
  }
  function setZoom(on) {
    viewport.classList.toggle('is-zoomed',on);
    viewport.tabIndex = on ? 0 : -1;
    zoom.setAttribute('aria-pressed',String(on));
    zoom.textContent = on ? '适合窗口' : '原尺寸';
    viewport.scrollTo(0,0);
  }
  function show(index) {
    current = index;
    sheet?.abort();
    sheet = new AbortController();
    const signal = sheet.signal;
    const item = active[index];
    const refs = item.references || [];
    title.textContent = item.title;
    byline.textContent = [item.character,item.kind,item.width+' × '+item.height,...item.tags.filter(x=>x!==item.kind)].join(' · ');
    dialog.setAttribute('aria-label','查看'+item.character+'的'+item.title);
    prev.disabled = index === 0;
    next.disabled = index === active.length - 1;
    pos.textContent = (index + 1)+' / '+active.length;
    setZoom(false);
    const image = imageFor(item);
    const status = element('div','ns-img-status','正在打开大图…');
    status.setAttribute('role','status');
    viewport.replaceChildren(status);
    zoom.disabled = true;
    save.disabled = true;
    save.onclick = () => {
      if (signal.aborted || !image.src.startsWith('blob:')) return;
      const link=element('a');
      link.href=image.src;
      link.download=(item.character+' - '+item.title).replace(/[<>:"/\\|?*]/g,'_')+'.webp';
      dialog.append(link); link.click(); link.remove();
    };
    paint(image,item.image,signal).then(() => {
      if (!signal.aborted) { viewport.replaceChildren(image); zoom.disabled = false; save.disabled = false; }
    }).catch(() => {
      if (signal.aborted) return;
      status.textContent='大图暂时没有打开。';
      const retry = button('重新加载','ns-sheet-control');
      retry.onclick = () => show(current);
      status.append(retry);
    });
    notes.replaceChildren();
    const hasNotes = Boolean(item.prompt || refs.length || history.length);
    notes.hidden = !hasNotes;
    body.classList.toggle('has-prompt',hasNotes);
    if (history.length) {
      const back = button('← 返回刚才的图','ns-sheet-control');
      back.onclick = () => { const from = history.pop(); active = from.list; show(from.index); };
      notes.append(back);
    }
    let refGroup;
    if (refs.length) {
      const group = element('details','ns-refs');
      refGroup = group;
      group.open = refs.length <= 6;
      group.append(element('summary','ns-prompt-label','参考图与上级设定（'+refs.length+'）'));
      const list = element('ul','ns-ref-list');
      for (const ref of refs) {
        const li = element('li');
        li.append(element('strong','',ref.label+' · '+ref.title),element('span','',ref.role));
        if (byImage.has(ref.image) && ref.image !== item.image) {
          const go = button('查看参考图','ns-ref-link');
          go.setAttribute('aria-label','查看参考图：'+ref.title);
          go.onclick = () => { history.push({list:active,index:current}); active = [byImage.get(ref.image)]; show(0); close.focus(); };
          li.append(go);
        } else {
          li.append(element('small','ns-ref-state','文字说明'));
        }
        list.append(li);
      }
      group.append(list); notes.append(group);
    }
    if (item.prompt) {
      const toolbar = element('div','ns-prompt-toolbar');
      const label = element('h4','ns-prompt-label',item.promptKind || '出图提示词');
      const copy = button('复制','ns-sheet-control');
      copy.setAttribute('aria-label','复制提示词及参考说明');
      const status = element('span','ns-copy-status');
      status.setAttribute('role','status');
      const referenceText = refs.map(r => r.label+' · '+r.title+'\n'+r.role).join('\n\n');
      const baseText=[referenceText && '【参考与继承】\n'+referenceText,item.prompt].filter(Boolean).join('\n\n');
      copy.onclick = async () => { status.textContent = await copyPrompt(baseText,dialog) ? '已复制' : '请选中原文复制'; };
      toolbar.append(label,copy);
      notes.append(toolbar);
      const parents=new Map();
      for(const ref of refs) {
        const parent=byImage.get(ref.image);
        if (!parent?.prompt || parent.image===item.image) continue;
        if (!parents.has(parent)) parents.set(parent,[]);
        parents.get(parent).push(ref.label+' · '+ref.role);
      }
      if (parents.size) {
        const withSources=button('复制并附上级提示词','ns-sheet-control ns-copy-parents');
        withSources.onclick=async () => {
          const appendix=[...parents].map(([parent,uses]) => {
            const context=(parent.references || []).map(r => r.label+' · '+r.title+'\n'+r.role).join('\n');
            return ['【'+parent.character+' · '+parent.title+'】',...uses, context && '该上级稿的参考编号\n'+context, parent.prompt].filter(Boolean).join('\n\n');
          });
          const all=[baseText,'【附录 · 直接参考图的提示词】\n仅沿用当前图注明的部分。附录中各图使用各自的参考编号。',...appendix].join('\n\n');
          status.textContent=await copyPrompt(all,dialog) ? '已复制，附 '+parents.size+' 份上级提示词' : '请选中原文复制';
        };
        notes.append(withSources);
      }
      notes.append(status);
      if (refGroup) notes.append(refGroup);
      notes.append(element('pre','ns-prompt-text',item.prompt));
    }
    body.scrollTop = 0; notes.scrollTop = 0;
  }
  prev.onclick = () => { if (current) show(current-1); };
  next.onclick = () => { if (current+1<active.length) show(current+1); };
  zoom.onclick = () => setZoom(!viewport.classList.contains('is-zoomed'));
  dialog.addEventListener('click',event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) dialog.close();
  });
  dialog.addEventListener('close',() => {
    sheet?.abort(); viewport.replaceChildren(); history = [];
    if (trigger?.isConnected) trigger.focus({preventScroll:true});
  });
  function draw() {
    thumbs?.abort(); observer?.disconnect();
    thumbs = new AbortController();
    const signal = thumbs.signal;
    const terms = keyword(search.value).split(/\s+/).filter(Boolean);
    visible = exhibits.filter(item => (!character || item.character===character) && (!topic || item.tags.includes(topic)) && terms.every(t=>haystacks.get(item).includes(t)));
    for (const [i,k] of [character,topic].entries()) for (const [name,b] of chipSets[i]) b.setAttribute('aria-pressed',String(name===k));
    const pages = Math.ceil(visible.length/size);
    page = Math.max(0,Math.min(page,pages-1));
    before.disabled = page===0; after.disabled = page+1>=pages;
    pager.hidden = pages<=1;
    const start=page*size, end=Math.min(start+size,visible.length);
    summary.textContent = visible.length ? '共 '+visible.length+' 件 · 当前显示 '+(start+1)+'–'+end : '没有找到对应图件。可以换个词，或者清除筛选。';
    pageNumber.textContent='第 '+(page+1)+' / '+pages+' 页';
    const waiting=new WeakMap();
    const thumb = img => paint(img,waiting.get(img),signal).catch(() => { if (!signal.aborted) img.alt += '（预览暂不可用，可点开大图）'; });
    observer = window.IntersectionObserver ? new IntersectionObserver(entries => {
      if(signal.aborted) return;
      for (const entry of entries) if(entry.isIntersecting) { observer.unobserve(entry.target); thumb(entry.target); }
    },{rootMargin:'110px'}) : null;
    grid.replaceChildren(...visible.slice(start,end).map((item,i) => {
      const card=element('li','ns-exhibit-card');
      const open=button('','ns-exhibit-open');
      open.setAttribute('aria-haspopup','dialog');
      open.setAttribute('aria-label','查看'+item.character+'的'+item.title);
      const frame=element('span','ns-exhibit-frame');
      const img=imageFor(item);
      const expand=element('span','ns-exhibit-expand','⤢');
      expand.setAttribute('aria-hidden','true');
      frame.append(img,expand);
      const caption=element('span','ns-exhibit-caption');
      caption.append(element('span','ns-exhibit-byline',item.character+' · '+item.kind),element('strong','ns-exhibit-title',item.title));
      open.append(frame,caption);
      open.onclick=() => {trigger=open; active=visible; history=[]; show(start+i); dialog.showModal();};
      card.append(open); waiting.set(img,item.thumb);
      if(observer) observer.observe(img); else thumb(img);
      return card;
    }));
  }
  search.oninput = () => {page=0; draw();};
  reset.onclick = () => {character=''; topic=''; search.value=''; page=0; draw();};
  const turn = d => {page+=d; draw(); summary.focus({preventScroll:true}); summary.scrollIntoView({block:'start'});};
  before.onclick = () => turn(-1); after.onclick = () => turn(1);
  draw();
  return () => {observer?.disconnect(); thumbs?.abort(); sheet?.abort();};
}
