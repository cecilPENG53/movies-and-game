const score=new Audio(),screenText=$('#cinema'),tc=screenText.getContext('2d'),memory=$('#memory'),modal=$('#modal');
let mode='loading',mute=false,cc=true,paused=false,wasPlaying=false,filmTime=0;
let lastPose=null,lastMovie=null,previous=0,showUntil=0,transitionAt=-10,returning=false,buffered=false;
let resFactor=1,slowFrames=0,autoClock=false,hiddenPause=false,homeAt=0,clipToken=0;
const captureMode=new URLSearchParams(location.search).has('capture');
function setMode(m){
 screenText.style.opacity=1;
 mode=m;document.body.dataset.mode=m;
 held.clear();stick=[0,0];drag=null;stickId=-1;
 $('#joy i').style.transform='';wake();audioState()
}
function icon(id,href){$(id+' use').setAttribute('href','#'+href)}
function timecode(sec){let v=clamp(floor(sec),0,120);return '0'+floor(v/60)+':'+String(v%60).padStart(2,'0')}
function fit(){
 const w=innerWidth,h=innerHeight,d=min(devicePixelRatio,Math.sqrt(2460000/(w*h)),2)*resFactor;
 resize(max(1,Math.round(w*d)),max(1,Math.round(h*d)));
 screenText.width=memory.width=Math.round(w*min(2,devicePixelRatio));screenText.height=memory.height=Math.round(h*min(2,devicePixelRatio))
}
function controls(){
 $('#seek').value=filmTime;$('#progress').style.width=filmTime/1.2+'%';
 $('#elapsed').textContent=timecode(filmTime);let cut=cutAt(filmTime);
 $('#shotName').textContent=zones[shots[cut][1]].name+'　/　'+String(cut+1).padStart(2,'0')+' · 27';
 icon('#toggle',paused?'iplay':'ipause')
}
function wake(){showUntil=performance.now()+3190;document.body.classList.remove('quiet')}
function stopScore(){clipToken++;score.pause();autoClock=false}
function playScore(){
 autoClock=false;let id=++clipToken;
 score.play().catch(e=>{if(id===clipToken&&mode==='play'&&!paused){console.warn(e.message);autoClock=true}})
}
function jump(t){
 filmTime=clamp(t,0,119.999);score.currentTime=filmTime;
 lastMovie=movie(filmTime);controls();wake()
}
function setPause(v){
 if(mode!=='play')return;
 paused=v;if(v)stopScore();else playScore();controls();wake()
}
function play(t=0){
 silence();setMode('play');paused=false;jump(t);playScore()
}
function mainMenu(){
 stopScore();silence();filmTime=0;lastMovie=null;transitionAt=-10;
 setMode('home');homeAt=performance.now()*.001;memory.style.opacity=0;tc.clearRect(0,0,screenText.width,screenText.height)
}
function takeover(from=null){
 buffered=false;
 if(!['home','play','finish'].includes(mode))return;
 let entering=mode==='play';
 let m=from||(entering?(lastMovie||movie(filmTime)):mode==='finish'?movie(117):lastPose||cover(0));
 if(entering){stopScore();filmTime=m.t;score.currentTime=filmTime}else filmTime=0;
 transitionAt=entering?performance.now()*.001:-10;returning=false;memory.style.opacity=0;
 setMode('game');focus=-1;newFlight(m);audioOn();chime(246,.01,.85,.046)
}
function resume(){
 if(mode!=='game')return;
 // Draw the exact current pose into a short optical dissolve. The film clock resumes at the saved cut.
 flyFrame(0,performance.now()/1000);
 let ctx=memory.getContext('2d');ctx.drawImage(canvas,0,0,memory.width,memory.height);
 memory.style.opacity='1';transitionAt=performance.now()*.001;returning=true;
 play(filmTime)
}
function toggleWorld(){if(mode==='game')resume();else takeover()}
function endFilm(){
 stopScore();filmTime=120;setMode('finish');tc.clearRect(0,0,screenText.width,screenText.height)
}
function choose(i){
 let m=mode;wasPlaying=false;closePanel();
 if(m==='play'){jump(zones[i].at+.14);setPause(false)}
 else{if(m!=='game')takeover();warp(i)}
}
function panel(map){
 if(!modal.hidden){closePanel();return}
 silence();wasPlaying=mode==='play'&&!paused;if(wasPlaying)setPause(true);wake();held.clear();stick=[0,0];drag=null;
 $('#sheetTitle').textContent=map?'场景导航':'操作说明';
 $('#manual').hidden=map;$('#locations').hidden=!map;
 if(map){
  let box=$('#locations');box.replaceChildren();
  zones.forEach((z,i)=>{
   let b=document.createElement('button');b.className='zone';
   let action=mode==='play'?timecode(z.at):mode==='game'?(known(i)?'已读取　':'')+Math.round(len(sub(flight.p,z.p)))+' m':'进入探索';
   b.innerHTML='<span class="zoneNum">0'+(i+1)+'</span><b>'+z.name+'</b><small>'+z.en+'</small><span class="spacer">'+action+'</span><svg><use href="#iarrow"/></svg>';
   b.onclick=()=>choose(i);box.append(b)
  });
  let msg=document.createElement('p');msg.textContent=mode==='play'?'选择场景跳转到对应镜头。按下空格即可从该镜头开始飞行。':'选择地点快速飞抵。也可以直接驾驶探测器，沿海面自由穿行。';box.append(msg);
 }
 modal.hidden=false;$('#dismiss').focus({preventScroll:true})
}
function closePanel(){
 modal.hidden=true;if(wasPlaying&&mode==='play')setPause(false);
 wasPlaying=false;wake();document.activeElement.blur()
}
function frame(ms){
 const now=ms*.001,elapsed=previous?now-previous:0,dt=min(.08,elapsed);previous=now;
 if(!document.hidden&&modal.hidden){
  if(mode==='home'||mode==='finish'){
   let m=cover(now-homeAt);
   if(innerWidth/innerHeight<1.18){
    let p=[-92,26,234];
    m.view=cam(p,[0,28,-350],min(89,48*innerHeight/innerWidth+7))
   }
   lastPose=m;drawPose(m)
  }else if(mode==='play'){
   if(!paused)filmTime=autoClock?filmTime+dt:score.currentTime;
   if(filmTime>=119.997||score.ended&&!paused){endFilm()}
   else{
    lastMovie=movie(filmTime);drawPose(lastMovie);
    let fade=returning?ease(0,.31,now-transitionAt):1;
    if(returning){memory.style.opacity=1-fade;if(fade===1)returning=false}
    filmText(tc,filmTime,screenText.width,screenText.height,cc,fade);
    if(paused||ms<=showUntil){controls()}else document.body.classList.add('quiet')
   }
  }else if(mode==='game'){
   flyFrame(dt,now);
   if(now-transitionAt<.42){
    let alpha=1-ease(.02,.34,now-transitionAt);
    screenText.style.opacity=alpha;
    filmText(tc,filmTime,screenText.width,screenText.height,cc,alpha)
   }else if(!buffered){tc.clearRect(0,0,screenText.width,screenText.height);buffered=true}
  }
  if(mode!=='game')buffered=false;
  if(elapsed>.04&&elapsed<.3)slowFrames++;else if(elapsed<.03)slowFrames=max(0,slowFrames-1);
  if(slowFrames>45&&resFactor>.56){resFactor*=.8;slowFrames=0;fit()}
 }
 requestAnimationFrame(frame)
}
function startEvents(){
 const on=(id,fn)=>{$(id).onclick=e=>{e.currentTarget.blur();fn()}};
 on('#play',()=>play());on('#restart',()=>play());on('#fly',()=>takeover());on('#endFly',()=>takeover());
 on('#home',mainMenu);on('#return',resume);on('#take',()=>takeover());on('#toggle',()=>setPause(!paused));
 on('#use',useNode);on('#ping',ping);
 on('#cc',()=>{cc=!cc;$('#cc').classList.toggle('off',!cc);$('#cc').setAttribute('aria-pressed',cc)});
 on('#sound',()=>{mute=!mute;audioState();icon('#sound',mute?'imute':'iaudio');$('#sound').title=mute?'开启声音':'关闭声音'});
 on('#full',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else document.documentElement.webkitRequestFullscreen()}catch(e){console.warn(e.message)}});
 on('#guide',()=>panel(false));on('#help',()=>panel(false));on('#dismiss',closePanel);
 modal.onclick=e=>{if(e.target===modal)closePanel()};
 for(let b of document.querySelectorAll('.chart'))b.onclick=()=>panel(true);
 let track=$('#seek');
 for(let shot of shots.slice(1)){
  let k=document.createElement('i');k.style.left=shot[0]/1.2+'%';$('#line').append(k)
 }
 track.oninput=()=>{jump(Number(track.value));if(!paused&&score.paused)playScore()};
 track.onpointermove=e=>{
  let rc=track.getBoundingClientRect(),t=clamp((e.clientX-rc.left)/rc.width)*120,tip=$('#tip');
  tip.textContent=timecode(t)+'　'+zones[shots[cutAt(t)][1]].name;tip.style.display='block';tip.style.left=clamp(t/1.2,9,91)+'%'
 };
 track.onpointerleave=()=>$('#tip').style.display='none';
 document.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||mode==='loading')return;
  let k=e.code;
  if(!modal.hidden){
   if(['Escape','KeyM','KeyH'].includes(k)){e.preventDefault();closePanel()}
   else if(k==='Space'){e.preventDefault();if(!e.repeat){closePanel();toggleWorld()}}
   else if(/^Digit[1-5]$/.test(k)&&!$('#locations').hidden)choose(+k.slice(-1)-1);
   return
  }
  if(k==='Space'){e.preventDefault();if(!e.repeat)toggleWorld();return}
  if(k==='KeyM'||k==='KeyH'){if(!e.repeat)panel(k==='KeyM');return}
  if(k==='Escape'){mainMenu();return}
  if(mode==='play'){
   wake();if(k.startsWith('Arrow'))e.preventDefault();
   if(k==='ArrowRight'||k==='ArrowLeft')jump(filmTime+(k==='ArrowLeft'?-5:5));
   if(!e.repeat&&k==='KeyP')setPause(!paused);
   if(!e.repeat&&k==='KeyC')$('#cc').click()
  }else if(mode==='game'){
   if(k.startsWith('Arrow'))e.preventDefault();
   held.add(k);if(e.repeat)return;
   if(/^Digit[1-5]$/.test(k))warp(+k.slice(-1)-1);
   if(k==='KeyQ')ping();if(k==='KeyE')useNode()
  }
 });
 document.addEventListener('keyup',e=>held.delete(e.code));
 window.addEventListener('blur',()=>{held.clear();stick=[0,0];drag=null});
 document.addEventListener('visibilitychange',()=>{
  previous=0;if(document.hidden){hiddenPause=mode==='play'&&!paused;if(hiddenPause)setPause(true);silence();if(master)master.gain.setTargetAtTime(0,soundCtx.currentTime,.1)}
  else{if(hiddenPause&&mode==='play'&&modal.hidden)setPause(false);hiddenPause=false;audioState()}
 });
 window.addEventListener('resize',fit);
 document.addEventListener('pointermove',()=>{if(mode==='play')wake()});
 canvas.onpointerdown=e=>{
  if(mode==='game'){drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)}
  else if(mode==='play'){if(e.pointerType==='touch'&&document.body.classList.contains('quiet'))wake();else setPause(!paused)}
 };
 canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id||mode!=='game')return;
  let factor=pi/max(420,min(innerWidth,innerHeight)*1.44);look((e.clientX-drag.x)*factor,(e.clientY-drag.y)*factor);drag.x=e.clientX;drag.y=e.clientY
 };
 canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=e=>{if(drag&&drag.id===e.pointerId)drag=null};
 let joy=$('#joy');
 joy.onpointerdown=e=>{stickId=e.pointerId;joy.setPointerCapture(e.pointerId);joy.onpointermove(e)};
 joy.onpointermove=e=>{
  if(e.pointerId!==stickId)return;
  let r=joy.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.35),y=(e.clientY-r.top-r.height/2)/(r.height*.35),d=max(1,hypot(x,y));
  stick=[x/d,y/d];joy.firstChild.style.transform='translate('+stick[0]*r.width*.35+'px,'+stick[1]*r.height*.35+'px)'
 };
 joy.onpointerup=joy.onlostpointercapture=joy.onpointercancel=()=>{stickId=-1;stick=[0,0];joy.firstChild.style.transform=''};
 for(let [el,key] of [['#rise','KeyR'],['#sink','KeyF']]){
  let b=$(el);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);held.add(key)};
  b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>held.delete(key)
 }
}
async function openWorld(){
 try{
  score.preload='auto';score.src=soundtrack;score.volume=.89;
  if(matchMedia('(pointer:coarse)').matches)$('#landing span').textContent='观影时轻触「进入探索」接管镜头';
  await startup();fit();startEvents();mainMenu();requestAnimationFrame(frame)
 }catch(e){$('#loadingText').textContent=e.message;console.error(e)}
}
if(!captureMode)openWorld();
