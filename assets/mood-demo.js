const demo = document.querySelector('[data-mood-demo]');
const axes = ['joy', 'anger', 'sorrow', 'fear'];
const labels = { joy: '快乐', anger: '生气', sorrow: '难过', fear: '害怕', idle: '平静' };
const traits = ['neuroticism', 'extraversion', 'agreeableness'];
const defaults = { neuroticism: 2, extraversion: 2, agreeableness: 2 };
const inputs = Object.fromEntries(traits.map(trait => [trait, document.getElementById(trait)]));
const elapsedInput = document.getElementById('elapsed');
const events = [...demo.querySelectorAll('[data-event]')];
const chart = demo.querySelector('canvas');
const chartContext = chart.getContext('2d');
const chartTitle = document.querySelector('#chart-title strong');
const feedback = document.getElementById('demo-feedback');
const character = demo.querySelector('[data-mood-image]');
const poseLabel = demo.querySelector('[data-mood-pose]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const motionButton = demo.querySelector('[data-motion]');
let playMotion = false;
let selectedAxis = 'fear';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function computeMood(axis, elapsed, personality) {
  const n = personality.neuroticism - 3;
  const e = personality.extraversion - 3;
  const a = personality.agreeableness - 3;
  const baseline = axis === 'joy' ? clamp(4 + .5 * e - .25 * n, 1, 10) : 1;
  const halfLife = axis === 'joy' ? 8 : 6 * (1 + .25 * n);
  let amplitude = axis === 'joy' ? 1 + .15 * e : 1 + .15 * n;
  if (axis === 'anger') amplitude *= 1 - .1 * a;

  // Each preset represents one model proposal with a +3 increment.
  const start = axis === selectedAxis ? clamp(baseline + clamp(3 * amplitude, -3, 3), 1, 10) : baseline;
  const value = baseline + (start - baseline) * Math.pow(.5, elapsed / halfLife);
  return { value: Number(value.toFixed(2)), baseline, halfLife };
}

function dominantPose(moods) {
  const worst = ['anger', 'sorrow', 'fear'].reduce((top, axis) =>
    moods[axis].value > moods[top].value ? axis : top
  );
  const joy = moods.joy.value - moods.joy.baseline;
  if (joy >= 2 && joy >= moods[worst].value - 1) return 'joy';
  return moods[worst].value >= 4 ? worst : 'idle';
}

function plot(personality, elapsed) {
  if (!chartContext || chart.clientWidth === 0) return;
  const width = chart.clientWidth;
  const height = chart.clientHeight;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  chart.width = Math.round(width * ratio);
  chart.height = Math.round(height * ratio);
  const ctx = chartContext;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  const styles = getComputedStyle(demo);
  const wine = styles.getPropertyValue('--wine').trim();
  const quiet = styles.getPropertyValue('--quiet').trim();
  const line = styles.getPropertyValue('--line').trim();
  const x = hour => 28 + hour * (width - 53) / 24;
  const y = value => height - 24 - (value - 1) * (height - 39) / 9;
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const value of [1, 4, 7, 10]) {
    ctx.fillStyle = quiet;
    ctx.fillText(String(value), 21, y(value));
    ctx.strokeStyle = line;
    ctx.beginPath();
    ctx.moveTo(x(0), y(value));
    ctx.lineTo(x(24), y(value));
    ctx.stroke();
  }
  ctx.fillStyle = quiet;
  ctx.textAlign = 'center';
  for (const hour of [0, 6, 12, 18, 24]) ctx.fillText(`${hour}h`, x(hour), height - 10);

  function drawCurve(settings, color, dash) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (let hour = 0; hour <= 24; hour += .25) {
      const v = computeMood(selectedAxis, hour, settings).value;
      if (hour === 0) ctx.moveTo(x(hour), y(v));
      else ctx.lineTo(x(hour), y(v));
    }
    ctx.stroke();
  }

  drawCurve(defaults, quiet, [5, 4]);
  drawCurve(personality, wine, []);
  const position = computeMood(selectedAxis, elapsed, personality).value;
  ctx.beginPath();
  ctx.arc(x(elapsed), y(position), 4, 0, Math.PI * 2);
  ctx.fillStyle = wine;
  ctx.fill();
}

function render() {
  const personality = Object.fromEntries(traits.map(trait => [trait, Number(inputs[trait].value)]));
  const elapsed = Number(elapsedInput.value);
  const moods = Object.fromEntries(axes.map(axis => [axis, computeMood(axis, elapsed, personality)]));

  for (const trait of traits) {
    demo.querySelector(`output[for="${trait}"]`).value = `${personality[trait]} / 5`;
  }
  demo.querySelector('output[for="elapsed"]').value = `${elapsed} 小时`;
  for (const axis of axes) {
    demo.querySelector(`#score-${axis}`).value = moods[axis].value;
    demo.querySelector(`[data-score="${axis}"]`).value = moods[axis].value.toFixed(2);
  }

  for (const event of events) {
    event.setAttribute('aria-pressed', String(event.dataset.event === selectedAxis));
  }

  const pose = dominantPose(moods);
  const asset = `assets/pet/${pose}${playMotion ? '.webp' : '-still.webp'}`;
  if (character.getAttribute('src') !== asset) {
    character.onerror = () => {
      character.onerror = null;
      character.src = `assets/pet/${pose}-still.webp`;
    };
    character.src = asset;
  }
  poseLabel.textContent = `${labels[pose]}待机`;
  chartTitle.textContent = `${labels[selectedAxis]}随时间变化`;
  const current = moods[selectedAxis];
  const defaultMood = computeMood(selectedAxis, elapsed, defaults);
  feedback.textContent = `${elapsed} 小时后，${labels[selectedAxis]}为 ${current.value.toFixed(2)} / 10。相同事件下，默认性格为 ${defaultMood.value.toFixed(2)} / 10。`;
  plot(personality, elapsed);
}

for (const event of events) {
  event.addEventListener('click', () => {
    selectedAxis = event.dataset.event;
    elapsedInput.value = '0';
    render();
  });
}
for (const input of [...Object.values(inputs), elapsedInput]) {
  input.addEventListener('input', render);
}

motionButton.addEventListener('click', () => {
  playMotion = !playMotion;
  motionButton.textContent = playMotion ? '暂停动作' : '播放动作';
  render();
});
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    playMotion = false;
    motionButton.textContent = '播放动作';
    render();
  }
});
if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(render);
  observer.observe(chart);
} else {
  window.addEventListener('resize', render);
}
render();
