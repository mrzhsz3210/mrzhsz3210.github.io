// Keep the score page as an ordinary link if audio is unavailable.
(() => {
  const block = document.querySelector('.listen');
  const audio = block.querySelector('audio');
  const link = block.querySelector('.listen-key');
  if (!audio.canPlayType('audio/mpeg')) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = link.className;
  button.append(...[...link.childNodes].map(child => child.cloneNode(true)));
  link.replaceWith(button);

  const track = document.createElement('div');
  track.className = 'track';
  // RMS envelope of the 3:17 recording, sampled in 32 equal sections.
  const levels = [8,9,10,8,7,8,10,10,12,13,12,12,11,13,12,8,9,9,10,11,14,14,14,10,12,14,13,16,18,12,14,1];
  const bars = levels.map(l => {
    const bar = document.createElement('i');
    bar.style.setProperty('--peak', Math.max(3, (l - 5) * 2) + 'px');
    track.append(bar);
    return bar;
  });
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.setAttribute('aria-label', '《诸城之歌》播放位置');
  slider.min = 0;
  slider.max = 197;
  slider.value = 0;
  slider.step = 0.1;
  track.append(slider);
  const timer = document.createElement('span');
  timer.className = 'clock';
  timer.hidden = true;
  block.append(track, timer);
  function stamp(seconds) {
    return Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
  }
  function update() {
    const playing = !audio.paused && !audio.ended;
    if (audio.ended) {
      timer.hidden = true;
      block.classList.remove('started');
    }
    const action = playing ? '暂停' : '播放';
    block.classList.toggle('playing', playing);
    button.setAttribute('aria-label', action + '《诸城之歌》');
    button.title = button.getAttribute('aria-label');
    slider.max = Number.isFinite(audio.duration) ? audio.duration : 197;
    slider.value = audio.currentTime;
    timer.textContent = stamp(audio.currentTime) + ' / ' + stamp(+slider.max);
    slider.setAttribute('aria-valuetext', timer.textContent);
    bars.forEach((bar,i) => bar.classList.toggle('heard', i < slider.value / slider.max * bars.length));
  }
  function fail() {
    block.classList.remove('playing','started');
    link.textContent = '到作品页试听';
    link.title = '前往作品页试听《诸城之歌》';
    block.replaceChildren(link);
  }
  async function play() {
    block.classList.add('started');
    timer.hidden = false;
    try { await audio.play(); }
    catch (e) { if (e.name !== 'AbortError') fail(); }
  }
  button.addEventListener('click', () => audio.paused ? play() : audio.pause());
  slider.addEventListener('input', () => {
    audio.currentTime = +slider.value;
    block.classList.add('started');
    timer.hidden = false;
    update();
  });
  audio.addEventListener('error', fail);
  ['play','pause','timeupdate','loadedmetadata','ended'].forEach(type => audio.addEventListener(type, update));
  window.addEventListener('pagehide', () => audio.pause());
  update();
})();
