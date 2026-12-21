const $ = s => document.querySelector(s);

// ---- 01 Boss Utility AI Gallery ----
const frames = {
  range: [
    "Boss 测试房调试实机：广角镜头下 Boss 与玩家同时入镜，青色连线指向玩家，右上角显示追击评分 0.59。",
    "开启调试面板。距玩家约 1,190 cm，四种攻击超出射程，Boss 选择追击（0.59 分），青线指向玩家。"
  ],
  combat: [
    "Boss 测试房调试实机：Boss 冲撞预警，红框标出冲撞范围，右上角显示候选动作评分。",
    "开启调试面板。距玩家约 262 cm，冲撞 0.93 分，高于裂地 0.70 分与追击 0.49 分，红框为冲撞范围。"
  ],
  hidden: [
    "Boss 测试房调试实机：隐藏调试面板，冲撞后 Boss 举斧准备下劈，地面保留圆形命中区域调试标记。",
    "隐藏调试面板（F8）。冲撞后玩家生命值从 140 降到 126，Boss 举斧准备下劈（即将扣 34 点血），地面保留命中区域调试标记。"
  ]
};

function bind(attr, change) {
  const buttons = [...document.querySelectorAll('[data-' + attr + ']')];
  buttons.forEach(b => b.onclick = () => {
    buttons.forEach(other => other.setAttribute('aria-pressed', String(other === b)));
    change(b.dataset[attr]);
  });
}

let selected = 'combat';
bind('shot', key => {
  selected = key;
  $('.shot img').src = 'img/' + key + '.webp';
  $('.shot img').alt = frames[key][0];
  $('#caption').textContent = frames[key][1];
  $('#inspect').textContent = key === 'hidden' ? '放大血条' : '放大评分';
});

const modal = $('dialog');
function showFrame(detail) {
  const hp = selected === 'hidden';
  const frame = $('.pan');
  const img = $('.pan img');
  const label = hp ? '玩家血条' : '决策评分';
  modal.classList.toggle('detail', detail);
  $('#shot-title').textContent = $('[data-shot="' + selected + '"]').textContent + ' · ' + (detail ? label : '完整视口');
  $('#toggle-view').textContent = detail ? '查看全图' : $('#inspect').textContent;
  img.src = $('.shot img').src;
  img.alt = detail ? label + '局部放大' : $('.shot img').alt;
  // Read only the native viewport pixels (1498x788 cropped Boss room shots).
  const [x, y, w, h] = detail ? (hp ? [10, 12, 353, 120] : [1162, 40, 336, 242]) : [0, 0, 1498, 788];
  frame.style.aspectRatio = w + '/' + h;
  img.style.width = (1498 / w * 100) + '%';
  img.style.left = (-x / w * 100) + '%';
  img.style.top = (-y / h * 100) + '%';
  $('dialog p').textContent = $('#caption').textContent;
  if (!modal.open) modal.showModal();
}
$('.shot').onclick = $('#full').onclick = () => showFrame(false);
$('#inspect').onclick = () => showFrame(true);
$('#toggle-view').onclick = () => showFrame(!modal.classList.contains('detail'));
$('.close').onclick = () => modal.close();
modal.onclick = e => { if (e.target === modal) modal.close(); };

// ---- Shared playback sync ----
// Some hit events are only six frames apart. timeupdate alone can skip one.
function followPlayback(video, render) {
  let request;
  const update = () => render(video.currentTime);
  function tick() {
    update();
    if (!video.paused) request = requestAnimationFrame(tick);
  }
  video.addEventListener('play', () => {
    cancelAnimationFrame(request);
    tick();
  });
  video.addEventListener('pause', () => { cancelAnimationFrame(request); update(); });
  video.addEventListener('seeked', update);
}

function keepInView(element) {
  const bounds = element.getBoundingClientRect();
  const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  if (bounds.top < top - 1 || bounds.bottom > innerHeight)
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
}

// ---- 03 Group Coordination (default: 同向冲锋 · 独立测试版) ----
const pack = $('#pack'), formation = $('#formation'), packExternal = $('#pack-external'), stepGroup = $('.tactics .steps');
const groupDemos = {
  rush: {
    src: 'media/rush-v7.mp4?v=72',
    poster: 'media/rush-v7.webp?v=72',
    alt: '独立测试版同向冲锋实机：六只近战怪同侧两排起跑，经两侧短路线分流并合围攻击',
    desc: 'rush-note',
    groupLabel: '跳转到冲锋阶段',
    holdStep: -1,
    steps: [
      [0, '0.0 s', '两排起跑', '独立测试版中，6 只近战怪同侧分两排起跑，玩家站立不动，起点与机位与优化前一致。'],
      [1.13, '1.13 s', '前排到位', '第 34–40 帧（约 1.13–1.33 秒）前排 3 只进入攻击范围，后排改走两侧短路线，在转折处复判直达。'],
      [2.27, '2.27 s', '全员合围', '第 60 / 66 / 68 帧后排 3 只依次进入攻击范围（最晚 2.27 秒，优化前 3.80 秒），约 2.8 秒内 6 只均打出首次伤害并留有实扣血记录。']
    ]
  },
  pack: {
    src: 'media/pack.mp4',
    poster: 'media/pack.webp',
    alt: '八只近战怪围攻，右侧外圈怪补位',
    desc: 'pack-note',
    groupLabel: '跳转到补位阶段',
    holdStep: 1,
    steps: [
      [0, '0.0 s', '初始围攻', '8 只近战怪从四周靠近，6 只进入内圈，2 只在外圈等待。'],
      [3.4, '3.4 s', '右侧空位', '脚本移除右侧的一只内圈怪，留下一个空位。'],
      [3.6, '3.6 s', '外圈补位', '右侧外圈怪补入内圈，约 4.3 秒时进入攻击范围。左侧外圈怪继续等待。']
    ]
  }
};

let groupMode = 'rush', activeDemo = groupDemos.rush, step = -1, pendingPackSeek = null;

function syncStepButtons(demo) {
  stepGroup.setAttribute('aria-label', demo.groupLabel);
  document.querySelectorAll('[data-step]').forEach((b, i) => { b.textContent = demo.steps[i][2]; });
}

function showStep(n) {
  if (step === n) return;
  step = n;
  const [, timeLabel, , note] = activeDemo.steps[n];
  document.querySelectorAll('[data-step]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
  $('#pack-time').textContent = timeLabel;
  $('#state').textContent = note;
  if (activeDemo === groupDemos.pack) {
    $('#victim').setAttribute('opacity', n === 0 ? 1 : 0);
    $('#arrived').setAttribute('opacity', n === 2 ? 1 : 0);
    ['#vacant', '#route'].forEach(id => $(id).setAttribute('opacity', n === 1 ? 1 : 0));
    $('#reserve').setAttribute('x', n === 2 ? 84 : 128);
    $('#reserve').setAttribute('y', n === 2 ? 0 : -43);
    $('#reserve').setAttribute('color', n === 2 ? '#f2bc76' : '#a0adbb');
  }
}

function applyPackSeek(n, demo) {
  pack.currentTime = demo.steps[n][0];
  if (n === demo.holdStep) { pack.pause(); return; }
  pack.play().catch(() => {});
}

function playPack(n) {
  const demo = activeDemo;
  if (pendingPackSeek) { pack.removeEventListener('loadedmetadata', pendingPackSeek); pendingPackSeek = null; }
  if (pack.readyState < 1) {
    pack.preload = 'auto';
    pendingPackSeek = () => { pendingPackSeek = null; applyPackSeek(n, demo); };
    pack.addEventListener('loadedmetadata', pendingPackSeek, { once: true });
    pack.load();
    return;
  }
  applyPackSeek(n, demo);
}

bind('step', value => {
  showStep(Number(value));
  if (!pack.hidden) playPack(step);
  keepInView(pack.hidden ? formation : pack);
});

bind('mode', mode => {
  groupMode = mode;
  const demo = mode === 'rush' ? groupDemos.rush : groupDemos.pack;
  activeDemo = demo;
  syncStepButtons(demo);
  packExternal.href = demo.src;
  const showVideo = mode !== 'map';
  pack.hidden = !showVideo;
  formation.toggleAttribute('hidden', showVideo);
  step = -1;
  showStep(0);
  if (!showVideo) {
    if (pendingPackSeek) { pack.removeEventListener('loadedmetadata', pendingPackSeek); pendingPackSeek = null; }
    pack.pause();
    return;
  }
  if (pack.getAttribute('src') !== demo.src) {
    pack.pause();
    pack.poster = demo.poster;
    pack.src = demo.src;
    pack.setAttribute('aria-label', demo.alt);
  }
  pack.setAttribute('aria-describedby', demo.desc);
  playPack(0);
});

followPlayback(pack, time => {
  if (!pack.hidden) {
    const s = activeDemo.steps;
    showStep(time >= s[2][0] - 0.01 ? 2 : time >= s[1][0] - 0.01 ? 1 : 0);
  }
});

syncStepButtons(activeDemo);
showStep(0);

// ---- 02 Hit Detection Reel ----
const reel = $('#clip'), playCover = $('#start-clip'), speed = $('#speed');
const takes = {
  duel: {
    alt: '侧面实机，Boss 裂地、冲撞和下劈',
    marks: [[0, '裂地前摇'], [2.4, '裂隙命中', 30], [4.13, '二次爆发', 50], [4.73, '冲撞预警'], [6.07, '冲撞落空', 0], [6.73, '下劈命中', 34]],
    note: $('#reel-note').textContent
  },
  cleave: {
    alt: '近距离实机，Boss 冲撞命中，再下劈、挥斧，落点随后爆发',
    marks: [[0, '冲撞预警'], [1.33, '冲撞命中', 14], [2.13, '下劈命中', 34], [3.33, '挥斧前摇'], [3.93, '斧刃命中', 54], [4.13, '落点爆发', 34]],
    note: 'Boss 前进 190 cm 就撞到了玩家。最后两次扣血只隔约 0.2 秒，斧刃扫过扣 54 点，下劈留下的火坑爆发又扣 34 点。'
  }
};
let take = 'duel', half = false, pendingReelSeek = null;

function applyReelPlay(time) {
  if (time !== undefined) reel.currentTime = time;
  reel.playbackRate = half ? 0.5 : 1;
  const attempt = reel.play();
  if (attempt) attempt.catch(err => {
    if (err.name !== 'AbortError') playCover.hidden = true;
  });
}

function playAt(time) {
  if (pendingReelSeek) { reel.removeEventListener('loadedmetadata', pendingReelSeek); pendingReelSeek = null; }
  if (reel.readyState < 1) {
    reel.preload = 'auto';
    pendingReelSeek = () => { pendingReelSeek = null; applyReelPlay(time); };
    reel.addEventListener('loadedmetadata', pendingReelSeek, { once: true });
    reel.load();
    return;
  }
  applyReelPlay(time);
}

let currentCue;
function highlightCue(time) {
  const index = takes[take].marks.findLastIndex(([t]) => t <= time + 0.008);
  const cue = $('#cues').children[index];
  if (cue === currentCue) return;
  currentCue?.removeAttribute('aria-current');
  cue?.setAttribute('aria-current', 'true');
  currentCue = cue;
}

function makeCues() {
  const nodes = takes[take].marks.map(([t, action, damage]) => {
    const btn = document.createElement('button');
    btn.className = 'cue';
    const label = document.createElement('span');
    label.textContent = t.toFixed(2) + 's';
    const value = document.createElement('b');
    value.textContent = damage === undefined ? '—' : damage ? '−' + damage : '0';
    btn.append(label, document.createTextNode(action), value);
    btn.setAttribute('aria-label', t + ' 秒，' + action + (damage === undefined ? '' : '，扣血 ' + damage + ' 点'));
    btn.onclick = () => { keepInView(reel); playAt(t); };
    return btn;
  });
  $('#cues').replaceChildren(...nodes);
  $('#reel-note').textContent = takes[take].note;
  highlightCue(0);
}

function selectClip(key, time = 0) {
  if (take !== key) {
    take = key;
    reel.pause();
    document.querySelectorAll('[data-clip]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.clip === take)));
    reel.poster = 'media/' + key + '.webp';
    reel.src = 'media/' + key + '.mp4';
    reel.setAttribute('aria-label', takes[key].alt);
    $('#external').href = reel.src;
    makeCues();
  }
  playAt(time);
}

bind('clip', key => selectClip(key));

function syncSpeed() {
  half = reel.playbackRate === 0.5;
  speed.setAttribute('aria-pressed', String(half));
  speed.textContent = half ? '恢复原速' : '0.5× 慢放';
}

function setSpeed(slow) {
  reel.defaultPlaybackRate = reel.playbackRate = slow ? 0.5 : 1;
  syncSpeed();
}

speed.onclick = () => setSpeed(!half);
reel.addEventListener('ratechange', syncSpeed);
reel.addEventListener('play', () => pack.pause());
pack.addEventListener('play', () => reel.pause());
followPlayback(reel, highlightCue);
reel.addEventListener('play', () => { playCover.hidden = true; });
reel.addEventListener('ended', () => { playCover.hidden = false; });
reel.addEventListener('error', () => {
  playCover.hidden = true;
  $('#reel-note').textContent = '视频加载失败，可点「单独打开」或查看下方示意。';
});
playCover.hidden = false;
playCover.onclick = () => playAt(0);
$('#play-reel').onclick = () => { setSpeed(false); selectClip('duel'); };
$('#axe-replay').onclick = e => {
  e.preventDefault();
  setSpeed(true);
  selectClip('cleave', 3.33);
  reel.scrollIntoView({ block: 'center', behavior: 'smooth' });
};
makeCues();

// ---- Active Navigation Tracking ----
const links = [...document.querySelectorAll('header nav a')];
function updateNav() {
  const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const current = bottom
    ? links.at(-1)
    : links.filter(link => $(link.hash).getBoundingClientRect().top < innerHeight * 0.36).pop();
  links.forEach(link => link === current ? link.setAttribute('aria-current', 'location') : link.removeAttribute('aria-current'));
}
addEventListener('scroll', updateNav, { passive: true });
addEventListener('resize', updateNav);
updateNav();
