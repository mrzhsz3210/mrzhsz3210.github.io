(() => {
  const fieldset = document.querySelector('#archive-search');
  const query = fieldset.elements.query;
  const realm = fieldset.elements.realm;
  const count = document.querySelector('#result-count');
  const catalogue = JSON.parse(document.querySelector('#archive-index').textContent);
  const entries = new Map(catalogue.map(record => [record.href, record]));
  const rows = Array.from(document.querySelectorAll('.catalogue-group li'));
  const groups = Array.from(document.querySelectorAll('.catalogue-group'));
  const normalize = text => text.normalize('NFKC').toLocaleLowerCase();

  function refresh() {
    const keywords = normalize(query.value.trim()).split(/\s+/u).filter(Boolean);
    let matches = 0;
    for (const row of rows) {
      const record = entries.get(row.dataset.href);
      const body = normalize(record.body);
      const searchable = normalize(record.title) + ' ' + body;
      row.hidden = (realm.value && realm.value !== record.realm)
        || keywords.some(keyword => !searchable.includes(keyword));
      const preview = row.querySelector('.search-preview');
      preview.hidden = true;
      preview.textContent = '';
      if (row.hidden) continue;
      matches++;
      const inBody = keywords.find(keyword => body.includes(keyword));
      if (!inBody) continue;
      const position = body.indexOf(inBody);
      const start = Math.max(0, position - 26);
      const end = Math.min(record.body.length, position + Math.min(inBody.length, 60) + 40);
      preview.textContent = (start ? '…' : '') + record.body.slice(start, end)
        + (end < record.body.length ? '…' : '');
      preview.hidden = false;
    }
    for (const group of groups) {
      group.hidden = !group.querySelector('li:not([hidden])');
    }
    count.textContent = matches ? '共 ' + matches + ' 篇' : '没有找到相关文章。请更换关键词或地区。';
  }

  fieldset.addEventListener('submit', event => { event.preventDefault(); refresh(); });
  fieldset.addEventListener('input', refresh);
  fieldset.addEventListener('change', refresh);
  fieldset.hidden = false;
  refresh();
})();
