(() => {
  const signature = document.querySelector('.colophon-signature');
  if (!signature) return;
  let taps = [];
  const reset = () => { taps = []; };
  document.addEventListener('click', event => {
    if (!signature.contains(event.target)) return reset();
    const now = performance.now();
    taps = taps.filter(time => now - time < 4000);
    taps.push(now);
    if (taps.length === 5) {
      reset();
      location.assign('quay-window.html');
    }
  });
  signature.addEventListener('keydown', event => {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
  });
  document.addEventListener('visibilitychange', reset);
  window.addEventListener('pageshow', reset);
})();
