'use strict';
const cleanDocument=document.documentElement.cloneNode(true);
const $ = id => document.getElementById(id);
const c = $('space').getContext('2d');
const read = key => {try{return localStorage.getItem('orbit.'+key)}catch{return null}};
function save(key,value){try{localStorage.setItem('orbit.'+key,value)}catch{}}
let best = Number(read('best'))||0, sound=false, audio;
$('best').textContent=best;
function tone(hz){
  if(!sound || !audio)return;
  const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
  osc.frequency.value=hz; osc.type='triangle';
  gain.gain.setValueAtTime(.12,t);gain.gain.exponentialRampToValueAtTime(.001,t+.19);
  osc.connect(gain).connect(audio.destination); osc.start();osc.stop(t+.2);
}
$('sound').onclick=()=>{
  if(!audio && window.AudioContext) audio=new AudioContext();
  audio?.resume(); sound=!sound;
  $('sound').textContent=sound?'소리 켜짐':'소리 꺼짐';
  $('sound').setAttribute('aria-pressed',sound);tone(640);
};
// 게임 상태와 기록. 보석을 놓치거나 폭탄에 닿으면 같은 하트에서 차감한다.
const lanes=[119,287], playerX=152, maxHealth=5;
const itemColors={normal:'#fff18a',double:'#65faff',bomb:'#ff829c'};
let state='ready', lane=0, y=119, elapsed=0, score=0, combo=0, caught=0;
let missedGems=0, bombHits=0, doubles=0, spawned=0;
let feedbackLane=0, feedbackColor='', feedback='', effectTime=0, clock=0;
let items=[], bag=[], particles=[];
function damage(){return missedGems+bombHits}
function move(n){
  lane=n;
  ['up','down'].forEach((id,i)=>{
    $(id).classList.toggle('on',i===n);$(id).setAttribute('aria-pressed',i===n);
  });
}
$('up').onclick=()=>move(0);$('down').onclick=()=>move(1);
function hud(){
  const lost=damage();
  $('score').textContent=score;
  $('count').textContent=caught;
  $('combo').textContent=combo;
  $('hearts').textContent='♥'.repeat(maxHealth-lost)+'♡'.repeat(lost);
  $('damageCount').textContent=lost+' / '+maxHealth;
  $('lifeBar').classList.toggle('danger',lost>=maxHealth-1);
  $('mission').textContent=lost===maxHealth-1?'마지막 하트! 폭탄을 조심하세요.':'보석을 모으고 폭탄을 피하세요!';
}
function overlay(title,detail){
  $('headline').textContent=title;$('summary').textContent=detail;$('cover').hidden=false;
}
// 시연에서 세 종류를 모두 볼 수 있도록 처음 세 아이템의 순서를 고정한다.
// 이후 다섯 개씩 섞되 묶음이 바뀔 때 폭탄이 연달아 등장하지 않게 한다.
function nextType(){
  if(spawned<3)return ['normal','double','bomb'][spawned];
  if(bag.length===0){
    bag=['normal','normal','normal','double','bomb'];
    for(let i=bag.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [bag[i],bag[j]]=[bag[j],bag[i]];
    }
    if(items[items.length-1].type==='bomb' && bag[0]==='bomb'){
      [bag[0],bag[1]]=[bag[1],bag[0]];
    }
  }
  return bag.shift();
}
function addItem(){
  const type=nextType(), n=items.length;
  // 목표 궤도는 정답을 뜻한다. 폭탄은 정답과 반대 궤도에 배치한다.
  let target=spawned<3?spawned%2:Math.floor(Math.random()*2);
  if(n>=2 && items[n-1].target===items[n-2].target)target=1-items[n-1].target;
  const gap=Math.max(1.1,2.25-(spawned-1)*.067);
  const time=n?items[n-1].time+gap:2.7;
  items.push({type,target,lane:type==='bomb'?1-target:target,time});
  spawned++;
}
function start(){
  elapsed=-3;
  score=combo=caught=missedGems=bombHits=doubles=spawned=effectTime=0;
  particles=[];items=[];bag=[];
  clearFlash();
  while(items.length<4)addItem();
  resume();
}
function resume(){
  state='playing';$('cover').hidden=true;$('play').textContent='일시정지 Ⅱ';
  hud();
  $('guide').textContent='보석을 놓치거나 폭탄에 닿으면 하트가 하나 줄어요.';
  if(elapsed<0)overlay(Math.ceil(-elapsed),'첫 보석은 위쪽 궤도에 있어요');
}
function pause(){
  if(state!=='playing')return;
  state='paused';overlay('일시정지','이어서 하려면 Space를 누르세요');$('play').textContent='계속하기 ▶';
}
function action(){if(state==='playing')pause();else if(state==='paused')resume();else start()}
$('play').onclick=action;
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
document.addEventListener('keydown',e=>{
  if($('settings').open||e.target.matches?.('input,textarea,select,summary,a,#modelButton')||e.altKey||e.metaKey||e.ctrlKey)return;
  if(!['Space','ArrowUp','ArrowDown'].includes(e.code))return;
  e.preventDefault();if(e.repeat)return;
  if(e.code==='Space')action();else move(e.code==='ArrowUp'?0:1);
});
function finish(){
  state='done';
  const record=score>best;
  if(record){best=score;save('best',best);$('best').textContent=best}
  overlay('게임 오버','보석 '+caught+'개 수집  ·  '+score+'점'+(record?'  ·  최고 기록!':''));
  $('mission').textContent='놓친 보석 '+missedGems+'개 · 폭탄 충돌 '+bombHits+'회';
  $('guide').textContent='2배 보석 '+doubles+'개 획득 · 다시 시작하면 하트 5개가 채워져요.';
  $('play').textContent='다시 하기 ↻';
}
function clearFlash(){
  $('score').classList.remove('boost');
  $('lifeBar').classList.remove('hit');
}
function burst(color,amount){
  for(let i=0;i<amount;i++){
    particles.push({angle:i*2.4,speed:40+Math.random()*110,life:.52,y:lanes[lane],color});
  }
}
// 한 아이템당 도착 순간에 한 번만 실행한다.
function resolveItem(item){
  const contact=lane===item.lane;
  const bomb=item.type==='bomb';
  feedbackLane=item.lane;effectTime=.68;
  if(bomb && !contact){
    feedback='SAFE';feedbackColor='#c6ff65';
    return; // 폭탄 회피는 점수, 하트, 콤보를 모두 유지한다.
  }
  if(bomb || !contact){
    if(bomb){bombHits++;burst(itemColors.bomb,32)}
    else missedGems++;
    combo=0;
    feedback=bomb?'HIT −1':'MISS −1';feedbackColor='#ffafc4';
    $('lifeBar').classList.add('hit');
    tone(bomb?92:150);
    return;
  }
  caught++;combo++;
  const double=item.type==='double';
  const base=100+Math.min(5,combo-1)*10;
  const points=double?base*2:base;
  if(double){doubles++;$('score').classList.add('boost')}
  score+=points;
  feedback='+'+points;feedbackColor=itemColors[item.type];
  tone(double?1230:490+Math.min(combo,12)*44);
  burst(feedbackColor,double?36:24);
}
function tick(dt){
  if(state==='paused')return;
  clock+=dt;y+=(lanes[lane]-y)*(1-Math.exp(-dt*19));if(effectTime>0){effectTime-=dt;if(effectTime<=0)clearFlash()}
  particles=particles.filter(p=>(p.life-=dt)>0);
  if(state!=='playing')return;
  elapsed+=dt;
  if(elapsed<0){overlay(Math.ceil(-elapsed),'첫 보석은 위쪽 궤도에 있어요');return}
  $('cover').hidden=true;
  if(elapsed<items[0].time)return;
  resolveItem(items.shift());
  hud();
  if(damage()>=maxHealth){finish();return}
  addItem();
}

// 배경은 한 번만 그려 두고, 매 프레임에는 움직이는 물체만 다시 그린다.
const bg=document.createElement('canvas');bg.width=840;bg.height=420;
const b=bg.getContext('2d');
function gradient(ctx,y,h,colors){
  const g=ctx.createLinearGradient(0,y,0,y+h);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
}
b.fillStyle=gradient(b,0,420,['#0e1237','#292359','#643983','#eb7693','#ffb576']);
b.fillRect(0,0,840,420);
let seed=85;
function random(){seed=seed*16807%2147483647;return seed/2147483647}
for(let i=0;i<250;i++){
  const x=random()*840,y0=random()*345,s=i%16===0?3:1.4;
  b.fillStyle=i%2?'#bbd5ff99':'#fff2d2bb';b.fillRect(x,y0,s,s);
  if(s===3){b.fillRect(x-3,y0+1,9,1);b.fillRect(x+1,y0-3,1,9)}
}
const haze=b.createRadialGradient(633,186,65,633,186,188);
haze.addColorStop(0,'#ffab8255');haze.addColorStop(1,'#ffac8600');
b.fillStyle=haze;b.fillRect(420,0,420,420);
b.save();b.translate(633,186);b.rotate(-.32);
function ring(width,color,start,end){
  b.beginPath();b.ellipse(0,0,192,34,0,start,end);b.strokeStyle=color;b.lineWidth=width;b.stroke();
}
ring(13,'#e2bfff87',Math.PI,Math.PI*2);
b.save();b.beginPath();b.arc(0,0,105,0,Math.PI*2);b.clip();
b.fillStyle=gradient(b,-105,210,['#ffdc9c','#ff9b96','#ce608d','#7e4287','#442b69']);b.fillRect(-106,-106,212,212);
for(let i=0;i<27;i++){
  const top=random()*210-105;
  b.fillStyle=i%2?'#fff8bd21':'#5d234b18';b.fillRect(-106,top,212,random()*8);
}
b.restore();ring(16,'#ffcaa692',0,Math.PI);ring(3,'#fff3d9ac',0,Math.PI);
b.restore();
for(let j=0;j<3;j++){
  b.fillStyle=['#693c77','#3f2b64','#191837'][j];
  for(let x=0;x<840;x+=4){
    const h=12+Math.round((2+Math.cos(x*.027+j*3)+Math.sin(x*.049+j)+random()*.28)*(23-7*j))*2;
    b.fillRect(x,420-h/2,4,h);
  }
}
for(const yy of lanes){
  b.fillStyle='#11112c75';b.fillRect(0,yy-43,840,86);
  b.strokeStyle='#ffffff6b';b.lineWidth=1.5;b.setLineDash([8,10]);
  b.beginPath();b.moveTo(0,yy);b.lineTo(840,yy);b.stroke();b.setLineDash([]);
}
const sprite=[
'      00000000    ',
'    00wwwwwwww0   ',
'   0wwwwwwwwwww0  ',
'   0wss0000000000 ',
'  0wws0ccbbbbbnn0 ',
'  0wws0cwwbbnbnn0 ',
'  0ssw0cbbnnnbnn0 ',
'   0ssw000000000  ',
' 0000sswwwwww00   ',
'0ccs0000000000 00 ',
'0bbs0wwwwccww00ww0',
'0bbs0wwssccwwwwss0',
'0nns0sswwwws00000 ',
' 00000sssss0      ',
' 0www00wwww0      ',
' 0sss000wwww0     ',
'  0000 0ssss0     ',
'        0000      '];
const ink={'0':'#0c102b',w:'#f1f5ff',s:'#9cadd7',c:'#74f9ff',b:'#258bcf',n:'#23204d'};
function astronaut(){
  c.save();c.translate(playerX-36,y-36+3*Math.sin(clock*4));
  for(let i=0;i<4;i++){
    c.fillStyle=['#52b8ff55','#60eaff88','#6cfeff','#ecffff'][i];
    const len=88-i*19+8*Math.cos(clock*21+i);
    c.fillRect(-len,39+i*2,len+4,17-i*4);
  }
  sprite.forEach((row,r)=>[...row].forEach((v,k)=>{
    if(ink[v]){c.fillStyle=ink[v];c.fillRect(k*4,r*4,4,4)}
  }));
  c.restore();
}
// 게임 화면과 범례에 같은 아이콘을 사용한다.
function polygon(ctx,points,fill){
  ctx.beginPath();ctx.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
}
function crystal(ctx,double){
  ctx.shadowColor=double?'#2cecff':'#ffbb19';ctx.shadowBlur=19;
  const w=double?31:22,h=double?34:28;
  polygon(ctx,[[0,-h],[w,0],[0,h],[-w,0]],double?'#deffff':'#fff8bb');
  ctx.shadowBlur=0;
  const v=[[0,4-h],[w-4,0],[0,h-4],[4-w,0]];
  const colors=double?['#8cffff','#00baff','#4070fd','#2ceaff']:['#fff584','#ffb619','#ff872c','#ffda37'];
  colors.forEach((col,i)=>polygon(ctx,[v[i],v[(i+1)%4],[0,0]],col));
  if(double){
    ctx.fillStyle='#0c2148';ctx.fillRect(-22,-13,44,26);
    ctx.fillStyle='#aaffff';ctx.font='900 23px Arial';ctx.textAlign='center';
    ctx.fillText('×2',0,8);
  }
  ctx.fillStyle='#fff';
  const x=double?-13:-9,y=double?-18:-11;
  ctx.fillRect(x-5,y-1,11,3);ctx.fillRect(x-1,y-5,3,11);
}
function bombIcon(ctx){
  ctx.shadowColor='#ff315b';ctx.shadowBlur=17;
  ctx.fillStyle='#fe506c';ctx.beginPath();ctx.arc(0,5,28,0,Math.PI*2);ctx.fill();
  ctx.shadowBlur=0;
  ctx.fillStyle='#20132e';ctx.beginPath();ctx.arc(0,5,24,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ff7589';ctx.fillRect(-9,-26,18,7);
  ctx.fillStyle='#171329';ctx.fillRect(-6,-25,12,5);
  ctx.fillStyle='#ffcd67';ctx.fillRect(-2,-33,5,8);ctx.fillRect(0,-34,14,4);
  polygon(ctx,[[15,-44],[18,-36],[26,-37],[21,-31],[25,-24],[16,-27],[10,-22],[11,-30],[6,-35],[13,-36]],'#ffcf54');
  ctx.fillStyle='#fff';ctx.fillRect(14,-35,5,6);
  ctx.fillStyle='#ff6b7b';ctx.fillRect(-4,-11,8,19);ctx.fillRect(-4,12,8,7);
  ctx.fillStyle='#9878aa';ctx.fillRect(-17,-7,5,5);ctx.fillRect(-20,-2,4,7);
}
function drawItem(ctx,type,x,y){
  ctx.save();ctx.translate(x,y);
  if(type==='bomb')bombIcon(ctx);
  else crystal(ctx,type==='double');
  ctx.restore();
}
for(const type of ['normal','double','bomb']){
  const icon=$(type+'Icon').getContext('2d');
  drawItem(icon,type,48,50);
}
function draw(){
  c.drawImage(bg,0,0);
  for(let i=0;i<24;i++){
    c.fillStyle='#e8f5ff66';c.fillRect(840-((clock*52+i*137)%860),i*53%410,2+i%7,2);
  }
  lanes.forEach((v,i)=>{
    c.fillStyle=i===lane?(i===0?'#64f4ff':'#ffadca'):'#b8acd9';
    c.font='bold 20px Arial';c.fillText(i===0?'▲':'▼',24,v+7);
  });
  if(state==='ready'){
    drawItem(c,'normal',340,119);drawItem(c,'double',522,287);drawItem(c,'bomb',735,119);
  }else for(const item of items){
    const x=playerX+(item.time-Math.max(0,elapsed))*265;
    if(x>880)break;
    drawItem(c,item.type,x,lanes[item.lane]+3*Math.sin(clock*5+x*.015));
  }
  astronaut();
  for(const p of particles){
    const radius=(.52-p.life)*p.speed+20;
    c.fillStyle=p.color;c.fillRect(playerX+Math.cos(p.angle)*radius,p.y+Math.sin(p.angle)*radius,5,5);
  }
  if(effectTime>0){
    c.save();c.fillStyle=feedbackColor;c.font='bold 27px Consolas, monospace';
    c.strokeStyle='#120e29';c.lineWidth=5;
    const yy=lanes[feedbackLane]-15-(.68-effectTime)*32;
    c.strokeText(feedback,197,yy);c.fillText(feedback,197,yy);c.restore();
  }
}
let last=performance.now();
function frame(now){
  const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;tick(dt);draw();requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// 다른 PC에서도 동일한 모델을 사용한다.
const video=document.createElement('video'), preview=$('cam').getContext('2d');
video.muted=true;video.playsInline=true;
let stream=null,model=null,session=0,previous='',streak=0;
// 학습 모델 주소와 클래스 배정은 파일 상단의 JSON에 보관한다.
// 저장할 때는 실행 중인 화면이나 카메라 데이터가 아닌 최초 문서에서 시작한다.
const originalModel=JSON.parse($('modelConfig').textContent);
let config={...originalModel};
const panel=$('settings');
const displayName=name=>({OPEN:'손바닥',FIST:'주먹',NONE:'손 없음'})[name.toUpperCase()]||name;
const pretty=name=>displayName(name)===name?name:name+' · '+displayName(name);
let draft=null, loading=null;
function validNames(arr){
  return Array.isArray(arr)&&arr.length>=2&&arr.every(n=>typeof n==='string'&&n.trim())&&new Set(arr).size===arr.length;
}
function baseUrl(value){
  const match=value.trim().match(/^https:\/\/teachablemachine\.withgoogle\.com\/models\/([a-zA-Z0-9_-]+)(?:\/(?:(?:model|metadata)\.json)?)?(?:[?#].*)?$/i);
  return match?'https://teachablemachine.withgoogle.com/models/'+match[1]+'/':'';
}
const icons=new Map(['OPEN','FIST'].map(key=>[key,document.querySelector('[data-sign="'+key+'"]').cloneNode(true)]));
function renderControls(){
  $('source').href=config.url;
  // 별도 클래스에는 방향 화살표를 사용한다.
  for(const [action,dir] of [['up','위'],['down','아래']]){
    const name=config[action],btn=$(action),label=displayName(name)+' · '+dir;
    const src=icons.get(name.toUpperCase());
    if(src)btn.querySelector('svg').replaceWith(src.cloneNode(true));
    btn.querySelector('svg').toggleAttribute('hidden',!src);
    btn.querySelector('span').textContent=label;
    btn.title=label;
  }
  $('how').textContent=pretty(config.up)+' → 위, '+pretty(config.down)+' → 아래';
  $('neutralHelp').textContent='선택하지 않은 동작이거나 인식이 불확실하면 현재 궤도를 유지해요.';
}
function message(text,err=false){
  $('editorNote').textContent=text;
  $('editorNote').classList.toggle('error',err);
}
function validate(){
  const up=$('upClass').value,down=$('downClass').value;
  const ready=draft && draft.url===baseUrl($('modelUrl').value) && !loading;
  $('upClass').disabled=$('downClass').disabled=$('swap').disabled=!ready;
  $('apply').disabled=$('download').disabled=!(ready&&up&&down&&up!==down);
  $('fetchLabels').disabled=!!loading;
  const hold=ready?draft.names.filter(n=>n!==up&&n!==down):[];
  $('stayText').textContent=ready?(hold.length?'위치 유지 · '+hold.map(pretty).join(', '):'두 동작만 사용해요. 손이 없는 상태도 학습하면 오인식을 줄일 수 있어요.'):'';
  if(loading)message('모델에서 클래스 목록을 읽는 중이에요…');
  else if(!ready)message('새 모델 주소를 넣고 불러오기를 누르세요.');
  else if(!up||!down)message('위와 아래에 사용할 동작을 각각 선택하세요.');
  else if(up===down)message('위와 아래에 서로 다른 동작을 선택하세요.',true);
  else message(displayName(up)+' → 위   /   '+displayName(down)+' → 아래');
}
function showChoices(cfg){
  draft=cfg;$('modelUrl').value=cfg.url;
  for(const key of ['up','down']){
    const sel=$(key+'Class');
    sel.replaceChildren(new Option('동작 선택',''));
    for(const name of cfg.names)sel.add(new Option(pretty(name),name));
    sel.value=cfg[key]||'';
  }
  validate();
}
function cancelRead(){
  if(loading)loading.abort();
  loading=null;
}
$('modelButton').onclick=()=>{
  pause();
  if(stream || $('connect').disabled)disconnect('모델 설정을 마친 뒤 카메라를 다시 켜세요.');
  showChoices(config);
  panel.showModal();
};
$('closePanel').onclick=()=>panel.close();
panel.addEventListener('close',cancelRead);
$('modelUrl').oninput=()=>{cancelRead();validate()};
$('upClass').onchange=$('downClass').onchange=validate;
$('swap').onclick=()=>{
  const a=$('upClass'),b=$('downClass');
  [a.value,b.value]=[b.value,a.value];validate();
};
$('resetModel').onclick=()=>{cancelRead();showChoices(originalModel);message('초기 모델을 선택했어요. 적용 버튼으로 확정하세요.')};
$('fetchLabels').onclick=async()=>{
  const url=baseUrl($('modelUrl').value);
  if(!url)return message('Teachable Machine의 이미지 모델 공유 주소를 확인하세요.',true);
  const req=loading=new AbortController();
  const timer=setTimeout(()=>req.abort(),15000);
  validate();
  try{
    const res=await fetch(url+'metadata.json',{signal:req.signal,cache:'no-store'});
    if(!res.ok)throw Error();
    const meta=await res.json();
    if(req!==loading)return;
    loading=null;
    if(!validNames(meta.labels)|| (meta.packageName && meta.packageName!=='@teachablemachine/image')){
      draft=null;validate();message('서로 다른 클래스가 2개 이상인 이미지 모델을 사용하세요.',true);return;
    }
    const names=meta.labels;
    const choose=(key,usual)=>url===config.url&&names.includes(config[key])?config[key]:names.find(n=>n.toUpperCase()===usual)||'';
    showChoices({url,names,up:choose('up','OPEN'),down:choose('down','FIST')});
  }catch(e){
    if(req!==loading)return;
    loading=null;validate();message('목록을 읽지 못했어요. 공유 주소와 인터넷 연결을 확인하세요.',true);
  }finally{clearTimeout(timer)}
};
function saveHtml(){
  const doc=cleanDocument.cloneNode(true);
  doc.querySelector('#modelConfig').textContent=JSON.stringify(config).replace(/</g,'\\u003c');
  const file=new Blob(['<!doctype html>\n',doc.outerHTML],{type:'text/html;charset=utf-8'});
  const href=URL.createObjectURL(file),a=document.createElement('a');
  a.download='index.html';a.href=href;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(href),60000);
}
function applyChanges(download){
  validate();
  if($('apply').disabled)return;
  const next={url:draft.url,names:[...draft.names],up:$('upClass').value,down:$('downClass').value};
  disconnect('설정을 적용했어요. 카메라를 켜서 확인하세요.');
  if(model){
    model.dispose?.();model=null;
  }
  config=next;
  renderControls();
  if(download)saveHtml();
  panel.close();
}
$('apply').onclick=()=>applyChanges(false);
$('download').onclick=()=>applyChanges(true);
renderControls();

function applyPrediction(results){
  const top=results.reduce((a,b)=>a.probability>b.probability?a:b);
  const name=top.className, candidate=top.probability>=.85?name:'';
  streak=candidate===previous?streak+1:1;previous=candidate;
  const stable=candidate && streak>=3;
  let action='위치 유지';
  if(stable && name===config.up){move(0);action='위'}
  if(stable && name===config.down){move(1);action='아래'}
  $('prediction').textContent=displayName(name)+' '+Math.round(top.probability*100)+'% · '+action;
}
function script(src){
  return new Promise((resolve,reject)=>{
    const el=document.createElement('script');el.src=src;el.onload=resolve;
    el.onerror=()=>reject(new Error('AI 라이브러리 로드 실패. 인터넷 연결을 확인하세요.'));
    document.head.appendChild(el);
  });
}
function disconnect(message){
  session++;
  if(stream)stream.getTracks().forEach(track=>track.stop());
  stream=null;video.srcObject=null;
  preview.clearRect(0,0,224,224);
  previous='';streak=0;
  $('cam').hidden=true;$('empty').hidden=false;
  $('status').textContent='연결 전';$('status').classList.remove('live');
  $('connect').textContent='카메라 켜기';$('connect').disabled=false;$('check').disabled=false;
  $('prediction').textContent='현재 입력 · 키보드 / 버튼';$('hint').textContent=message;
}
async function predict(id){
  if(id!==session || !stream)return;
  try{
    const w=video.videoWidth,h=video.videoHeight,s=Math.min(w,h);
    if(video.readyState>=2 && s && !document.hidden){
      // 웹캠 중앙을 정사각형으로 자르고 좌우로 반전한 미리보기와 동일한 영상을 사용한다.
      preview.setTransform(-1,0,0,1,224,0);
      preview.drawImage(video,(w-s)/2,(h-s)/2,s,s,0,0,224,224);
      const results=await model.predict($('cam'));
      if(id!==session)return;
      applyPrediction(results);
    }
    setTimeout(()=>predict(id),55);
  }catch{if(id===session){pause();disconnect('인식이 중단됐어요. 모델을 다시 연결하세요.')}}
}
$('connect').onclick=()=>connectAI(false);
$('check').onclick=()=>connectAI(true);
async function connectAI(checkOnly){
  if(stream){pause();disconnect('카메라가 꺼졌어요. 버튼과 방향키를 사용할 수 있어요.');return}
  const base=config.url;
  if(!checkOnly && !navigator.mediaDevices?.getUserMedia){$('hint').textContent='카메라를 쓰려면 Chrome에서 localhost 또는 HTTPS로 여세요.';return}
  pause();const id=++session;
  $('connect').disabled=true;$('check').disabled=true;$('status').textContent='연결 중';
  $('hint').textContent='모델을 불러오고 있어요…';
  let error='모델을 불러올 수 없어요. 공유 주소와 인터넷 연결을 확인하세요.';
  try{
    if(!window.tf)await script('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@1.7.4/dist/tf.min.js');
    if(!window.tmImage)await script('https://cdn.jsdelivr.net/npm/@teachablemachine/image@0.8.5/dist/teachablemachine-image.min.js');
    const trained=model || await tmImage.load(base+'model.json',base+'metadata.json');
    if(id!==session){if(trained!==model)trained.dispose?.();return}
    const classes=trained.getClassLabels?.() || (await (await fetch(base+'metadata.json')).json()).labels;
    if(id!==session)return;
    const names=classes;
    if(!validNames(names)||!names.includes(config.up)||!names.includes(config.down)){
      trained.dispose?.();model=null;disconnect('카메라 모델 설정에서 목록을 다시 불러와 위와 아래 동작을 정하세요.');return;
    }
    if(checkOnly){
      error='테스트 이미지 예측에 실패했어요. 브라우저를 새로고침해 주세요.';
      const sample=document.createElement('canvas');sample.width=sample.height=224;
      const result=await trained.predict(sample);
      if(id!==session)return;
      if(result.length!==names.length || !result.every(r=>Number.isFinite(r.probability) && names.includes(r.className)))throw new Error('invalid prediction');
      model=trained;
      $('status').textContent='모델 준비됨';$('status').classList.add('live');
      $('hint').textContent='모델 점검 통과 · '+names.join(' / ')+'. 카메라를 켜고 손동작을 확인하세요.';
      $('connect').disabled=false;$('check').disabled=false;return;
    }
    model=trained;
    $('hint').textContent='브라우저에서 카메라 사용을 허용하세요.';
    error='카메라 권한을 허용하고 다른 앱이 카메라를 사용 중인지 확인하세요.';
    const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
    if(id!==session){media.getTracks().forEach(t=>t.stop());return}
    stream=media;video.srcObject=stream;await video.play();
    if(id!==session)return;
    stream.getVideoTracks()[0].onended=()=>{if(id===session){pause();disconnect('카메라 연결이 끊겼어요. 다시 연결하세요.')}};
    $('cam').hidden=false;$('empty').hidden=true;
    $('connect').disabled=false;$('connect').textContent='카메라 끄기';
    $('status').textContent='AI 연결됨';$('status').classList.add('live');
    $('hint').textContent=$('how').textContent;
    predict(id);
  }catch(e){if(id===session)disconnect(e.message?.startsWith('AI 라이브러리')?e.message:error)}
};
window.addEventListener('pagehide',()=>disconnect('카메라를 다시 연결하세요.'));
