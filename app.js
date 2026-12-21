const $ = s => document.querySelector(s);
const frames = {
  range: ["Boss 在远距离选择追击，青色连线指向玩家。","玩家仍在攻击范围外，四种攻击都无法起手，Boss 选择追击。"],
  combat: ["Boss 冲撞预警，屏幕右上角显示候选动作评分。","距玩家约 262 cm，冲撞 0.93 分，高于裂地 0.70 分和追击 0.49 分。红框显示冲撞范围。"],
  hidden: ["冲撞后 Boss 举起战斧，地面有圆形调试标记。","冲撞后玩家生命值从 140 降到 126。Boss 举斧准备下劈，地面保留命中区域调试标记。"]
};
function bind(attr, change){
  const buttons = [...document.querySelectorAll('[data-'+attr+']')];
  buttons.forEach(b=>b.onclick=()=>{
    buttons.forEach(other=>other.setAttribute('aria-pressed',String(other===b)));
    change(b.dataset[attr]);
  });
}
let selected='combat';
bind('shot', key=>{
  selected=key;
  $('.shot img').src='img/'+key+'.webp';
  $('.shot img').alt=frames[key][0];
  $('#caption').textContent=frames[key][1];
  $('#inspect').textContent=key==='hidden'?'放大血条':'放大评分';
});
const modal=$('dialog');
function showFrame(detail){
  const hp=selected==='hidden';
  const frame=$('.pan');
  const img=$('.pan img');
  const label=hp?'玩家血条':'决策评分';
  modal.classList.toggle('detail',detail);
  $('#shot-title').textContent=$('[data-shot="'+selected+'"]').textContent+' · '+(detail?label:'完整视口');
  $('#toggle-view').textContent=detail?'查看全图':$('#inspect').textContent;
  img.src=$('.shot img').src;
  img.alt=detail ? label+'局部放大' : $('.shot img').alt;
  // Read only the native viewport pixels. No new or reconstructed HUD labels.
  const [x,y,w,h]=detail?(hp?[7,7,255,86]:[845,31,239,166]):[0,0,1084,562];
  frame.style.aspectRatio=w+'/'+h;
  img.style.width=(1084/w*100)+'%';
  img.style.left=(-x/w*100)+'%';
  img.style.top=(-y/h*100)+'%';
  $('dialog p').textContent=$('#caption').textContent;
  if(!modal.open)modal.showModal();
}
$('.shot').onclick=$('#full').onclick=()=>showFrame(false);
$('#inspect').onclick=()=>showFrame(true);
$('#toggle-view').onclick=()=>showFrame(!modal.classList.contains('detail'));
$('.close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal)modal.close()};
bind('step', val=>{
  const n=Number(val);
  $('#state').textContent=['8 只近战怪，6 只占据内圈，2 只留在外圈。','右侧内圈怪被击败，留下一个空位。','外圈怪补进缺口，内圈恢复为 6 只，外圈剩 1 只。'][n];
  $('#victim').setAttribute('opacity',n===0?1:0);
  $('#arrived').setAttribute('opacity',n===2?1:0);
  ['#vacant','#route'].forEach(id=>$(id).setAttribute('opacity',n===1?1:0));
  $('#reserve').setAttribute('x',n===2?84:128);
  $('#reserve').setAttribute('y',n===2?0:-43);
  $('#reserve').setAttribute('color',n===2?'#f2bc76':'#a0adbb');
});
const links=[...document.querySelectorAll('nav a')];
function updateNav(){
  const current=links.filter(link=>$(link.hash).getBoundingClientRect().top<innerHeight*.36).pop();
  links.forEach(link=>link===current?link.setAttribute('aria-current','location'):link.removeAttribute('aria-current'));
}
addEventListener('scroll',updateNav,{passive:true});updateNav();

// These markers are local to each recording. Both start at the first retained frame.
const reel = $('#clip'), playCover = $('#start-clip'), speed = $('#speed');
const takes = {
  duel: {
    alt: '侧面实机，Boss 裂地、冲撞和下劈',
    marks: [[0,'裂地前摇'],[2.1,'裂隙扩散'],[4,'二次爆发'],[4.8,'冲撞接下劈']],
    note: $('#reel-note').textContent
  },
  cleave: {
    alt: '正面实机，冲撞停下后 Boss 跃起下劈，落点再次爆发',
    marks: [[0,'冲撞预警'],[0.8,'冲撞停止'],[1.4,'下劈命中'],[3.2,'落点爆发']],
    note:'看地面的红圈。冲撞停下后，玩家仍在下劈范围内。下劈和之后的地面爆发各造成 34 点伤害。'
  }
};
let take='duel', half=false;
function playAt(time){
  if(time!==undefined) reel.currentTime=time;
  reel.playbackRate=half?0.5:1;
  const attempt=reel.play();
  if(attempt) attempt.catch(err=>{
    if(err.name!=='AbortError') playCover.hidden=true;
  });
}
function highlightCue(){
  const active=takes[take].marks.filter(([t])=>t<=reel.currentTime+0.008).length-1;
  Array.from($('#cues').children).forEach((el,i)=>{
    if(i===active) el.setAttribute('aria-current','true');
    else el.removeAttribute('aria-current');
  });
}
function makeCues(){
  const nodes=takes[take].marks.map(([t,action])=>{
    const btn=document.createElement('button');
    btn.className='cue';
    const label=document.createElement('span');
    label.textContent='0'+t.toFixed(1)+'s';
    btn.append(label,document.createTextNode(action));
    btn.onclick=()=>playAt(t);
    return btn;
  });
  $('#cues').replaceChildren(...nodes);
  $('#reel-note').textContent=takes[take].note;
  highlightCue();
}
bind('clip',key=>{
  if(take!==key){
    take=key;
    reel.pause();
    $('.stage').classList.toggle('front',key==='cleave');
    reel.poster='media/'+key+'.webp';
    reel.src='media/'+key+'.mp4';
    reel.setAttribute('aria-label',takes[key].alt);
    $('#external').href=reel.src;
    makeCues();
  }
  playAt(0);
});
speed.onclick=()=>{
  half=!half;
  reel.defaultPlaybackRate=reel.playbackRate=half?0.5:1;
  speed.setAttribute('aria-pressed',String(half));
  speed.textContent=half?'恢复原速':'0.5× 慢放';
};
reel.addEventListener('timeupdate',highlightCue);
reel.addEventListener('seeked',highlightCue);
reel.addEventListener('play',()=>{playCover.hidden=true});
reel.addEventListener('ended',()=>{playCover.hidden=false});
reel.addEventListener('error',()=>{
  playCover.hidden=true;
  $('#reel-note').textContent='视频加载失败，可点「单独打开」或查看下方实机截图。';
});
playCover.hidden=false;
playCover.onclick=()=>playAt(0);
$('#play-reel').addEventListener('click',()=>{
  if(take==='duel') playAt(0);
  else $('[data-clip="duel"]').click();
});
makeCues();
