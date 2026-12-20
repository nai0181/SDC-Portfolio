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
bind('shot', key=>{
  $('.shot').dataset.focus=key;
  $('.shot img').src='img/'+key+'.png';
  $('.shot img').alt=frames[key][0];
  $('#caption').textContent=frames[key][1];
});
const modal=$('dialog');
$('.shot').onclick=()=>{
  $('dialog img').src=$('.shot img').src;
  $('dialog img').alt=$('.shot img').alt;
  $('dialog p').textContent=$('#caption').textContent;
  modal.showModal();
  const pan=$('.pan');
  pan.scrollLeft=(pan.scrollWidth-pan.clientWidth)*0.68;
};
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
