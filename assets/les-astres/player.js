(() => {
  const player = document.getElementById('integral');
  const message = document.getElementById('player-message');
  let pending = null;
  const buttons = [];

  function seek() {
    if (pending === null || player.readyState < 1) return;
    player.currentTime = pending;
    pending = null;
  }

  for (const point of document.querySelectorAll('[data-seconds]')) {
    const button = document.createElement('button');
    const time = Number(point.dataset.seconds);
    button.className = 'seek';
    button.type = 'button';
    button.textContent = point.textContent;
    button.setAttribute('aria-label', '从 ' + point.textContent + ' 播放《' + point.dataset.title + '》');
    button.addEventListener('click', () => {
      pending = time;
      seek();
      player.play().catch(() => {
        message.textContent = '请使用上方播放器或下方 MP3 链接试听。';
      });
    });
    point.replaceWith(button);
    buttons.push({button, time});
  }
  player.addEventListener('loadedmetadata', seek);
  player.addEventListener('timeupdate', () => {
    let current = buttons[0];
    for (const entry of buttons) if (player.currentTime >= entry.time) current = entry;
    for (const entry of buttons) {
      if (entry === current) entry.button.setAttribute('aria-current', 'true');
      else entry.button.removeAttribute('aria-current');
    }
  });
})();
