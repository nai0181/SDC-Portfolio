const $ = s => document.querySelector(s);

// ---- 01 Boss Utility AI Gallery ----
const frames = {
  range: [
    "Boss 测试房调试实机：广角镜头下 Boss 与玩家同时入镜，青色连线指向玩家，右上角显示追击评分 0.59。",
    "远距离时攻击不可达，Boss 选择追击，青线指向目标。"
  ],
  combat: [
    "Boss 测试房调试实机：Boss 冲撞预警，红框标出冲撞范围，右上角显示候选动作评分。",
    "调试面板显示候选动作评分；当前冲撞收益最高，红框展示冲撞范围。"
  ],
  hidden: [
    "Boss 测试房调试实机：隐藏调试面板，冲撞后 Boss 举斧准备下劈，地面保留圆形命中区域调试标记。",
    "关闭评分面板后，血条可见冲撞伤害；Boss 正准备下劈，地面圆圈标记落点判定范围。"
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
  $('.shot img').src = 'img/' + key + '.webp?v=78';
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

// ---- 03 Group Coordination (default: 同向冲锋) ----
const pack = $('#pack'), formation = $('#formation'), packExternal = $('#pack-external'), stepGroup = $('.tactics .steps');
const groupDemos = {
  rush: {
    src: 'media/rush-smooth.mp4?v=79',
    poster: 'media/rush-v7.webp?v=78',
    alt: '同向冲锋测试实录：六只近战怪同侧两排起跑，经两侧短路线分流并合围攻击',
    desc: 'rush-note',
    groupLabel: '跳转到冲锋阶段',
    steps: [
      [0, '0.0 s', '两排起跑', '六只近战怪同侧起跑，分别前往自己的攻击位。'],
      [1.13, '1.13 s', '前排到位', '前排先到位，后排从两侧分流，在转折处复核攻击位是否可达。'],
      [2.27, '2.27 s', '全员合围', '后排依次就位，六只怪完成合围并打出首次伤害。']
    ]
  },
  pack: {
    src: 'media/pack-smooth.mp4?v=79',
    poster: 'media/pack.webp?v=78',
    alt: '八只近战怪围攻，右侧外圈怪补位',
    desc: 'pack-note',
    groupLabel: '跳转到补位阶段',
    steps: [
      [0, '0.0 s', '初始围攻', '8 只近战怪从四周靠近，6 只进入内圈，2 只在外圈等待。'],
      [3.4, '3.4 s', '右侧空位', '脚本移除右侧内圈怪，金色圆圈标明空出的攻击位置。'],
      [3.6, '3.6 s', '外圈补位', '右侧外圈怪补进空位，左侧外圈怪继续等待。']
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
  pack.play().catch(() => {});
}

function playPack(n) {
  const demo = activeDemo;
  if (pendingPackSeek) { pack.removeEventListener('loadedmetadata', pendingPackSeek); pendingPackSeek = null; }
  if (pack.readyState < 1) {
    pack.preload = 'auto';
    pendingPackSeek = () => { pendingPackSeek = null; applyPackSeek(n, demo); };
    pack.addEventListener('loadedmetadata', pendingPackSeek, { once: true });
    if (pack.networkState !== pack.NETWORK_LOADING) pack.load();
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
  packExternal.hidden = !showVideo;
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
// One continuous reel. The first 136 frames are the Slam take; the
// remaining 150 frames are the Charge/Axe take. On-video labels match cuts.
const cut = 136 / 30;
const chapters = [
  [0, '裂地', '裂地前摇'],
  [2.4, '裂地', '裂隙命中', 30],
  [4.13, '裂地', '二次爆发', 50],
  [cut, '冲撞', '冲撞预警'],
  [cut+1.33, '冲撞', '撞击命中', 14],
  [cut+1.433333, '下劈', '下劈动作'],
  [cut+2.13, '下劈', '落点命中', 34],
  [cut+3.25, '挥斧', '挥斧前摇'],
  [cut+3.93, '挥斧', '斧刃命中', 54],
  [cut+4.133334, '下劈余效', '落点爆发', 34]
];
let half = false, pendingReelSeek = null, currentCue;
function applyReelPlay(time) {
  if (time !== undefined) reel.currentTime = time;
  reel.playbackRate = half ? 0.5 : 1;
  reel.play().catch(() => {});
}
function playAt(time) {
  if (pendingReelSeek) { reel.removeEventListener('loadedmetadata', pendingReelSeek); pendingReelSeek = null; }
  if (reel.readyState < 1) {
    reel.preload = 'auto';
    pendingReelSeek = () => { pendingReelSeek = null; applyReelPlay(time); };
    reel.addEventListener('loadedmetadata', pendingReelSeek, { once: true });
    if (reel.networkState !== reel.NETWORK_LOADING) reel.load();
    return;
  }
  applyReelPlay(time);
}
function highlightCue(time) {
  const i = chapters.findLastIndex(([t]) => t <= time + 0.008);
  const index = Math.max(0, i);
  // Show only recent logged damage; never infer a continuous health bar across takes.
  const hit = chapters.findLast(([t, , , damage]) => damage !== undefined && t <= time + 0.008);
  const damageLog = $('#damage-log');
  const activeHit = hit && time - hit[0] < 0.7 && !(hit[0] < cut && time >= cut);
  // Avoid mutating the DOM every animation frame, especially on mobile.
  const damageText = activeHit ? '日志扣血 −' + hit[3] : '';
  if (damageLog.textContent !== damageText) damageLog.textContent = damageText;
  if (damageLog.hidden !== !activeHit) damageLog.hidden = !activeHit;
  const cue = $('#cues').children[index];
  if (cue === currentCue) return;
  const skill = $('#current-skill');
  if (skill.textContent !== chapters[index][1]) skill.textContent = chapters[index][1];
  currentCue?.removeAttribute('aria-current');
  cue?.setAttribute('aria-current', 'true');
  currentCue = cue;
}
function makeCues() {
  const nodes = chapters.map(([t, skill, action, damage]) => {
    const btn = document.createElement('button');
    btn.className = 'cue';
    const label = document.createElement('span');
    label.textContent = t.toFixed(1) + 's';
    const value = document.createElement('b');
    value.textContent = damage === undefined ? '—' : damage ? '−' + damage : '0';
    btn.append(label, document.createTextNode(action), value);
    btn.setAttribute('aria-label', t.toFixed(2) + ' 秒，' + skill + '，' + action + (damage === undefined ? '' : '，扣血 ' + damage + ' 点'));
    btn.onclick = () => { keepInView(reel); playAt(t); };
    return btn;
  });
  $('#cues').replaceChildren(...nodes);
  highlightCue(0);
}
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
// ---- Shared safe-seek video helper (iOS Safari compatible) ----
function createStepVideo(video, cover, stepAttr, steps, noteEl, defaultNote) {
  let pendingSeek = null;
  let activeStep = -1;
  const buttons = [...document.querySelectorAll('[data-' + stepAttr + ']')];

  function setStep(n) {
    if (activeStep === n) return;
    activeStep = n;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
    if (noteEl && steps[n][1]) noteEl.textContent = steps[n][1];
  }

  function applyPlay(time) {
    if (time !== undefined) video.currentTime = time;
    video.play().catch(() => {});
  }

  function playAt(time) {
    if (pendingSeek) { video.removeEventListener('loadedmetadata', pendingSeek); pendingSeek = null; }
    if (video.readyState < 1) {
      video.preload = 'auto';
      pendingSeek = () => { pendingSeek = null; applyPlay(time); };
      video.addEventListener('loadedmetadata', pendingSeek, { once: true });
      if (video.networkState !== video.NETWORK_LOADING) video.load();
      return;
    }
    applyPlay(time);
  }

  buttons.forEach(b => b.onclick = () => {
    const idx = Number(b.dataset[stepAttr.replace(/-([a-z])/g, (_, c) => c.toUpperCase())]);
    setStep(idx);
    playAt(steps[idx][0]);
  });

  if (cover) {
    cover.hidden = false;
    cover.onclick = () => playAt(video.ended ? 0 : undefined);
    video.addEventListener('play', () => { cover.hidden = true; });
    video.addEventListener('ended', () => { cover.hidden = false; });
  }

  video.addEventListener('error', () => {
    if (cover) cover.hidden = true;
    if (noteEl) noteEl.textContent = '视频加载失败，可点右侧「单独打开」观看。';
  });

  followPlayback(video, time => {
    const idx = steps.findLastIndex(([t]) => time >= t - 0.05);
    setStep(Math.max(0, idx));
  });

  if (noteEl && defaultNote) noteEl.textContent = defaultNote;
  setStep(0);
  return { playAt };
}

const throneClip = $('#throne-clip');
const orbitClip = $('#orbit-clip');
const throneCtrl = throneClip ? createStepVideo(
  throneClip,
  $('#start-throne'),
  'throne-step',
  [
    [0, '0.0–2.9 s · 战斧扫掠命中玩家（−54），玩家近身反击命中 Boss（−23）'],
    [3.0, '3.0–11.9 s · 读招横移无伤闪避重击裂地与雷霆冲撞'],
    [12.0, '12.0–15.8 s · 裂坑叠加战斧 0.94 预警，贴脸近战普攻扫中（−34）']
  ],
  $('#throne-note'),
  '王座主殿手操实机 · 含 F8 面板与双方击中 · 点击播放'
) : null;

const orbitCtrl = orbitClip ? createStepVideo(
  orbitClip,
  $('#start-orbit'),
  'orbit-step',
  [
    [0, '采样不足 · 先按直线模型评估并追击'],
    [0.97, '识别绕圈趋势 · 重击裂地并产生双段伤害'],
    [5.27, '稳定绕圈 · 选择挥斧并实际命中'],
    [7.67, '战斧冷却 · 自主切换近战普攻']
  ],
  $('#orbit-note'),
  'Boss 测试房 · Utility AI 调试面板 · 8.5 s'
) : null;

const playThroneBtn = $('#play-throne');
if (playThroneBtn && throneCtrl) {
  playThroneBtn.onclick = () => {
    keepInView(throneClip);
    throneCtrl.playAt(0);
  };
}

// ---- Global single-video mutex ----
const allVideos = [throneClip, orbitClip, reel, pack].filter(Boolean);
allVideos.forEach(v => {
  v.addEventListener('play', () => {
    allVideos.forEach(other => { if (other !== v && !other.paused) other.pause(); });
  });
});

reel.addEventListener('play', () => { playCover.hidden = true; });
reel.addEventListener('ended', () => { playCover.hidden = false; });
reel.addEventListener('error', () => {
  playCover.hidden = true;
  $('#damage-log').hidden = true;
  $('#reel-note').textContent = '视频加载失败，可点「单独打开」或查看技能示意。';
});
playCover.hidden = false;
playCover.onclick = () => playAt(reel.ended ? 0 : undefined);
const playReelLink = $('#play-reel');
if (playReelLink) playReelLink.onclick = () => { setSpeed(false); playAt(0); };
$('#reel-restart').onclick = () => { setSpeed(false); playAt(0); };
document.querySelectorAll('[data-reel-time]').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();setSpeed(false);playAt(Number(link.dataset.reelTime));
    reel.scrollIntoView({block:'center',behavior:'smooth'});
  });
});
$('#axe-replay').onclick = e => {
  e.preventDefault();setSpeed(true);playAt(cut+3.25);
  reel.scrollIntoView({block:'center',behavior:'smooth'});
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

// Expand evidence when printing or saving a PDF; restore the reader's choices afterwards.
let printClosed = [];
addEventListener('beforeprint', () => {
  printClosed = [...document.querySelectorAll('details:not([open])')];
  printClosed.forEach(d => { d.open = true; });
});
addEventListener('afterprint', () => { printClosed.forEach(d => { d.open = false; }); printClosed = []; });
