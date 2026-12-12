// Flight controller, environmental interactions and positional navigation
let flight=null,held=new Set(),stick=[0,0],drag=null,stickId=-1;
let releasedAt=-100,exploreClock=0;
let collected=0,finished=false,focus=-1,activeNode=-1,noticeTo=0,radarAt=-20,enterAt=0;
let soundCtx,master,drone,wind,airLP,engineVol,record,recordStop=0;
const finishedCount=()=>[0,1,2,3].filter(i=>collected>>i&1).length;
const known=i=>i===4?finished:!!(collected&(1<<i));
function audioOn(){
 if(!soundCtx){
  const AudioEngine=window.AudioContext||window.webkitAudioContext;
  if(!AudioEngine)return;
  const a=soundCtx=new AudioEngine();
  master=a.createGain();master.connect(a.destination);master.gain.value=0;
  let buf=a.createBuffer(1,a.sampleRate*5,a.sampleRate),arr=buf.getChannelData(0);
  for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1;
  wind=a.createBufferSource();wind.buffer=buf;wind.loop=true;
  airLP=a.createBiquadFilter();airLP.frequency.value=660;
  let vol=a.createGain();vol.gain.value=.135;
  wind.connect(airLP);airLP.connect(vol);vol.connect(master);wind.start();
  drone=a.createOscillator();engineVol=a.createGain();engineVol.gain.value=.033;
  drone.type='sine';drone.frequency.value=51;drone.connect(engineVol);engineVol.connect(master);drone.start();
  for(let freq of [73.42,110.09,146.64,220.3]){
   const os=a.createOscillator(),v=a.createGain();os.frequency.value=freq;v.gain.value=.015;
   os.connect(v);v.connect(master);os.start()
  }
 }
 soundCtx.resume().catch(()=>{});audioState()
}
function audioState(){
 if(master)master.gain.setTargetAtTime(mode==='game'&&!mute?.85:0,soundCtx.currentTime,.088);
 score.muted=mute;if(record)record.muted=mute
}
function chime(f=553,delay=0,len=1.4,volume=.07){
 if(!soundCtx)return;
 let a=soundCtx,s=a.currentTime+delay,o=a.createOscillator(),v=a.createGain();
 o.frequency.value=f;o.type='sine';o.connect(v);v.connect(master);
 v.gain.setValueAtTime(.001,s);v.gain.exponentialRampToValueAtTime(volume,s+.014);
 v.gain.exponentialRampToValueAtTime(.0001,s+len);o.start(s);o.stop(s+len+.01)
}
function playback(i){
 if(!record){record=new Audio();record.src=soundtrack;record.preload='auto';record.ontimeupdate=()=>{if(record.currentTime>=recordStop&&!record.paused)record.pause()}}
 let j=[4,5,7,12,16][i],s=subs[j];
 record.pause();record.currentTime=s[0];record.volume=.77;record.muted=mute;
 recordStop=s[1];record.play().catch(()=>{})
}
function silence(){if(record)record.pause()}
function toast(msg,duration=3.8){
 $('#reveal').textContent=msg;$('#reveal').style.opacity=1;noticeTo=performance.now()*.001+duration
}
function newFlight(m){
 const f=m.view.F;
 flight={p:[...m.view.p],yaw:atan2(f[0],-f[2]),pitch:Math.asin(clamp(f[1],-1,1)),roll:m.view.roll,
  fov:m.view.fov,v:[0,0,0],clock:m.t,ev:m.ev,light:m.light,power:m.power,first:true,source:m};
 enterAt=performance.now()/1000;noticeTo=0;radarAt=-20;activeNode=-1;drag=null;refreshMission()
}
function refreshMission(){
 const n=finishedCount();
 $('#count').innerHTML=[0,1,2,3].map(i=>'<i class="'+(known(i)?'filled':'')+'"></i>').join('')+'<span>录音　'+n+' / 4</span>';
 $('#task').textContent=finished?'警告已送达 · 自由飞行':n===4?'前往归航环中心，发出警告':'靠近信标，读取录音';
 $('#use').hidden=true
}
function nearest(pos){
 let list=[0,1,2,3].filter(i=>!known(i));if(!list.length)list=[4];
 return list.sort((a,b)=>len(sub(zones[a].p,pos))-len(sub(zones[b].p,pos)))[0]
}
function warp(i){
 let z=zones[i];if(!z)return;
 let pose={view:cam(z.entry,z.p,62),zone:i,t:flight?.clock||z.at,power:flight?.power||.12,light:0,ev:.9};
 newFlight(pose);focus=i;held.clear();silence();chime(293);chime(587,.12);
 toast('已抵达　'+z.name+'　/　'+z.en,1.8)
}
function ping(){
 if(mode!=='game')return;
 radarAt=performance.now()*.001;chime(622);chime(932,.17,2,.04);
 let i=nearest(flight.p);focus=i;
 toast(finished?'附近的信标均已读取':'目标　'+zones[i].name+'　·　'+Math.round(len(sub(zones[i].p,flight.p)))+' 米',2.4)
}
function useNode(){
 if(mode!=='game'||$('#modal').hidden===false)return;
 if(activeNode<0){ping();return}
 let i=activeNode,z=zones[i],had=known(i);
 if(i===4&&finishedCount()<4){toast('归航环尚未启动。还需找到 '+(4-finishedCount())+' 段录音。');return}
 if(i===4){if(!had)releasedAt=exploreClock;finished=true}else collected|=1<<i;
 if(!had){flight.light=.56;radarAt=performance.now()*.001;chime(329);chime(493,.16);chime(659,.31);if(i===4)chime(988,.52,4)}
 focus=finished?-1:nearest(flight.p);refreshMission();playback(i);
 toast((had?'重听　':i===4?'发送成功　':'已读取　')+z.desc,i===4?8:5)
}
const dishes=[[-335,38,22,46,.52,.57],[-463,-52,40,37,1.62,.82],[-402,139,12,32,.41,.83],[-265,-54,14,32,2.59,.9]].map(([x,z,y,r,yaw,a])=>({o:[x,y+r*1.47,z],r,b:mm(ry(yaw),rx(-a))}));
function blocked(x,y,z){
 let a=hypot(x,y-123),b=hypot(x,z-55);
 if(abs(z+350)<20.5&&a>116&&a<175)return true;
 if(a<5.1&&abs(z+350)<5.1)return true;
 if(b<67.51&&b>40.1&&y<22.7)return true;
 if(b<34.61&&b>28.1&&y<16.7&&y>7)return true;
 if(z>359&&z<504&&abs(x)>10.15&&abs(x)<14.7&&y>16&&y<35.2)return true;
 for(let ob of obstacles)if(x>ob[0]-.65&&x<ob[3]+.65&&z>ob[2]-.65&&z<ob[5]+.65&&y>ob[1]-.68&&y<ob[4]+.68)return true;
 for(let d of dishes){
  if(abs(x-d.o[0])>d.r*1.2)continue;
  let v=sub([x,y,z],d.o),u=dot(v,d.b[0]),w=dot(v,d.b[1]),h=dot(v,d.b[2]),r=hypot(u,w);
  if(r<d.r+.8&&abs(h-.35*r*r/d.r)<1.2)return true
 }
 return false
}
function move(p,dr){
 let n=max(1,Math.ceil(len(dr)/.58));
 for(let t=0;t<n;t++){
  for(let i of [1,0,2]){
   if(abs(dr[i])<1e-6)continue;
   let q=[...p];q[i]+=dr[i]/n;
   let floorY=max(1.66,ground(q[0],q[2])+2.14);
   if(i!==1&&floorY>p[1]+1.53)continue;
   q[1]=clamp(q[1],floorY,555);
   if(max(abs(q[0]),abs(q[2]))>970)continue;
   if(!blocked(...q)){p=q}
  }
 }
 return p
}
function look(dx,dy){
 if(!flight)return;flight.yaw+=dx;flight.pitch=clamp(flight.pitch-dy,-1.554,1.554)
}
function flyFrame(dt,now){
 let f=flight;
 if(f.first){f.first=false;drawPose(f.source);markers(f.source.view,now);return}
 const key=k=>Number(held.has(k));
 let horizontal=key('ArrowRight')-key('ArrowLeft'),vertical=key('ArrowDown')-key('ArrowUp');
 if(horizontal||vertical)look(horizontal*dt*1.55,vertical*dt*1.27);
 let right=[cos(f.yaw),0,sin(f.yaw)],front=[sin(f.yaw)*cos(f.pitch),sin(f.pitch),-cos(f.yaw)*cos(f.pitch)];
 let x=key('KeyD')-key('KeyA')+stick[0],y=key('KeyR')-key('KeyF'),z=key('KeyW')-key('KeyS')-stick[1];
 let v=add(add(mul(front,z),mul(right,x)),mul(Y,y));
 let boost=key('ShiftLeft')||key('ShiftRight'),slow=abs(f.p[0])<18&&f.p[2]>350&&f.p[1]<39;
 let speed=slow?(boost?38:15):boost?108:38;
 if(len(v)>1)v=unit(v);
 f.v=lerp(f.v,mul(v,speed),1-Math.exp(-dt*7.1));
 let k=1-Math.exp(-dt*3.9);
 f.roll=mix(f.roll,-.035*x,k);f.fov=mix(f.fov,61+min(7,len(f.v)*.077),k*.72);
 f.p=move(f.p,mul(f.v,dt));f.clock+=dt;f.ev=mix(f.ev,.93,k);
 exploreClock+=dt;
 let release=finished?exploreClock-releasedAt:-1;
 if(release>=12&&release-dt<12){chime(293);toast('信号已离开海域。你可以继续探索，或回到电影。',5)}
 f.light=mix(f.light,0,k);f.power=mix(f.power,finished?mix(.9,.10,ease(7,12,release)):.062+finishedCount()*.095,k*.42);
 let view=cam(f.p,add(f.p,front),f.fov,f.roll);
 let radius=(now-radarAt)*211;
 render(view,f.clock,f.power,f.light,f.ev,radius>1400?-1:radius,collected,release);
 markers(view,now);
 if(drone&&dt>0){
  let a=soundCtx.currentTime;drone.frequency.setTargetAtTime(44+len(f.v)*.44,a,.2);
  airLP.frequency.setTargetAtTime(476+len(f.v)*12,a,.24);engineVol.gain.setTargetAtTime(.029+len(f.v)*.00047,a,.21)
 }
 if(record&&!record.paused&&record.currentTime>=recordStop)silence()
}
const pins=zones.map((z,i)=>{
 let d=document.createElement('div');d.className='marker';d.innerHTML='<i></i><span>'+z.name+'<em></em></span>';
 $('#reticles').appendChild(d);return d
});
function markers(view,now){
 let p=view.p,f=flight,w=innerWidth,h=innerHeight;
 let best=focus>=0?focus:nearest(p),near=100000;
 activeNode=-1;
 zones.forEach((z,i)=>{
  let offset=sub(z.p,p),dist=len(offset);
  if(dist<z.r&&dist<near){near=dist;activeNode=i}
 });
 zones.forEach((z,i)=>{
  let el=pins[i],q=sub(z.p,p),d=len(q),forward=dot(view.F,q),horizon=Math.tan(view.fov*deg/2);
  let x=dot(view.R,q)*h*.5/horizon/max(.01,forward),y=-dot(view.U,q)*h*.5/horizon/max(.01,forward);
  let limit=max(abs(x)/(w*.5-67),abs(y)/(h*.5-102)),edge=limit>1||forward<.01;
  if(edge&&abs(x)+abs(y)<.1){x=1e4;limit=x/(w*.5-67)}
  el.hidden=(edge&&i!==best)||(i!==best&&now-radarAt>5.1&&i!==activeNode&&(known(i)||d>390))||d<4;
  if(el.hidden)return;
  el.className='marker'+(edge?' edge':'')+(i===best?' chosen':'')+(known(i)?' done':'');
  el.style.left=w*.5+x/max(1,limit)+'px';el.style.top=h*.5+y/max(1,limit)+'px';
  el.firstChild.style.transform='rotate('+(edge?atan2(y,x)+pi/4:pi/4)+'rad)';
  el.querySelector('em').textContent=(known(i)?'✓  ':'')+Math.round(d)+' m'
 });
 let use=$('#use');use.hidden=activeNode<0;
 if(activeNode>=0){
  let act=known(activeNode)?'重听录音':activeNode===4?(finishedCount()===4?'发送警告':'检查归航环'):'读取录音';
  use.lastElementChild.textContent=act+(activeNode===4&&!finished&&finishedCount()<4?'':'　·　'+zones[activeNode].name)
 }
 $('#tutorial').style.opacity=now-enterAt<8&&now>=noticeTo?1:0;
 if(now>=noticeTo)$('#reveal').style.opacity=0;
 $('#heading').textContent=String((Math.round(f.yaw/deg)%360+360)%360).padStart(3,'0')+'°';
 $('#speed').textContent='高度 '+Math.round(p[1])+' m　 /　速度 '+Math.round(len(f.v))+' m/s'
}
