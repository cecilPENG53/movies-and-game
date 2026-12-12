const zones=[
 {name:'栖港',en:'HAVEN',p:[0,24,409],entry:[0,23,449],r:27,at:9,desc:'七号离港。母港记录里，没有这次出航。'},
 {name:'低语阵列',en:'ARRAY',p:[-307,99,81],entry:[-247,97,144],r:48,at:22,desc:'还原声纹。呼救的人，正驾驶着这艘探测器。'},
 {name:'沉城',en:'SUNKEN CITY',p:[321,62,16],entry:[281,71,13],r:45,at:52,desc:'校准时钟。信号早到了二十四小时。'},
 {name:'潮汐井',en:'TIDAL WELL',p:[0,31,55],entry:[0,88,103],r:45,at:32,desc:'解开最后一层噪声。有人在门后叫你的名字。'},
 {name:'归航环',en:'RETURN GATE',p:[0,123,-350],entry:[0,126,-208],r:65,at:84,desc:'你把警告发回了昨天。十二秒后，海面重归寂静。'}
];
// Cut, landmark, lens start / end, camera start / end, sightline start / end, bank and lateral arc.
const shots=[
 [0,4,52,49,[-119,4.2,166],[-98,15,112],[-87,101,-350],[-37,127,-350],-.01,.013,[0,-2,0]],
 [9,0,51,57,[1.8,18.6,488],[.23,23.1,393],[0,22,376],[0,26,316],.017,0,[-1,0,0]],
 [16,0,51,47,[0,26,378],[0,48,244],[0,31,291],[0,106,-314],.0,.023,[0,-5,0]],
 [22,1,43,36,[-164,58,148],[-231,92,180],[-339,77,42],[-340,95,34],-.013,-.038,[5,4,7]],
 [28.5,1,38,32,[-286,98,102],[-325,132,109],[-326,98,55],[-326,101,57],-.034,.067,[2,3,0]],
 [32,3,47,44,[44,163,112],[15,109,106],[0,9,55],[0,16,55],.16,-.088,[2,-3,0]],
 [38.5,4,39,36,[0,0,0],[0,0,0],O,O,0,0,O],
 [44,4,37,30,[60,136,-296],[33,128,-310],[0,121,-350],[0,123,-350],-.039,.01,[-2,1,4]],
 [48,4,56,53,[0,129,-146],[0,111,-73],[0,123,-350],[0,123,-350],0,0,O],
 [52,2,51,43,[86,163,211],[166,110,154],[330,93,3],[339,106,0],.035,-.055,[0,11,-4]],
 [58,2,53,62,[170,25,10],[306,55,10],[341,91,0],[354,94,-9],-.11,.06,[1,-9,0]],
 [64,3,45,39,[-89,49,115],[-63,78,9],[0,24,55],[0,25,55],.073,-.042,[-9,3,0]],
 [69,3,58,65,[0,130,57],[0,39,56],[0,0,53],[0,0,53],-.16,.41,[0,2,0]],
 [72,0,55,66,[0,22,485],[0,23,296],[0,22,392],[0,35,196],-.022,.034,[1.7,1,0]],
 [75.5,1,46,51,[-211,122,162],[-260,156,-33],[-330,83,40],[-356,91,11],.065,-.135,[12,0,-6]],
 [79,2,47,57,[310,245,108],[245,138,91],[365,132,-23],[325,83,-57],.12,-.13,[0,14,2]],
 [81.5,3,59,64,[35,24,135],[7,35,-59],[0,41,-95],[0,100,-350],.21,-.18,[-27,27,0]],
 [84,4,50,68,[-74,5,-44],[-21,45,-202],[-34,85,-350],[0,123,-350],-.1,.09,[3,-11,0]],
 [87,4,55,62,[89,91,-242],[73,163,-398],[132,144,-350],[115,187,-350],.17,-.26,[8,11,-5]],
 [89.5,1,43,51,[-354,124,138],[-219,128,141],[-340,96,27],[-306,79,48],-.117,.18,[1,8,2]],
 [91.5,4,66,53,[198,43,-227],[40,66,-255],[58,108,-350],[-13,145,-350],-.11,.17,O],
 [93,4,48,69,[0,49,-41],[0,123,-306],[0,121,-350],[0,123,-350],.118,0,[11,4,0]],
 [96.5,4,42,36,[25,128,-321],[-8,124,-317],[0,123,-350],[0,123,-350],-.022,.011,[0,1,3]],
 [100,0,36,34,[0,23,386],[0,21,407],[0,22,348],[0,20,331],0,0,O],
 [105,4,37,46,[-35,125,-241],[-4,123,-318],[0,123,-350],[0,123,-350],.023,0,O],
 [108.5,4,54,50,[21,91,237],[-9,78,187],[0,119,-350],[0,119,-350],0,0,O],
 [116,1,37,31,[-230,87,174],[-221,94,148],[-331,89,36],[-331,92,33],-.011,-.016,O]
];
function cutAt(t){return max(0,shots.findLastIndex(s=>s[0]<=t))}
function movie(t){
 let idx=cutAt(t),[start,zone,a,b,p,q,u,v,bank,end,arc]=shots[idx],duration=(shots[idx+1]?.[0]||120)-start;
 let f=clamp((t-start)/duration),g=mix(f,smooth(f),.21),l=sin(g*pi);
 let eye=add(lerp(p,q,g),mul(arc,l)),target=lerp(u,v,g);
 let roll=mix(bank,end,g),fov=mix(a,b,g);
 if(idx===6){
  let h=t*.084-.72;
  let vessel=[231*sin(h),101+sin(h*2)*32,237*cos(h)-4],m=ry(h-pi/2);
  eye=add(vessel,transform(m,[mix(27,12,g),9+l*7,42+g*13]));
  target=add(vessel,[0,2,0]);roll=-.048+.072*g
 }
 let shake=(.022+ease(69,95,t)*.076)*(1.-ease(95,96.7,t));
 eye=add(eye,mul([sin(t*3.4),sin(t*4.34),cos(t*4.23)],shake));
 let power=.029+.24*ease(28,45,t)+.18*ease(68,81,t)+.54*ease(82,96.3,t)-.84*ease(96.3,96.8,t)+.85*ease(105,108.5,t)-.77*ease(108.5,110,t);
 let light=0;
 for(let hit of [31.97,48,68.95,81.5,89.5,93,96.35,108.4])light+=.49*Math.exp(-abs(hit-t)*10);
 let ev=.86+.21*(zone===0)-.17*ease(67,96,t)+.16*ease(96.3,97,t);
 return {view:cam(eye,target,fov,roll),zone,power,light,ev,idx,t}
}
function cover(t){
 let p=[-121+sin(t*.091)*13,31+sin(t*.132)*5,201+cos(t*.091)*12];
 return {view:cam(p,[-218,109,-350],51.5),power:.122,light:0,ev:.86,t:t+11}
}
function drawPose(m,scan=-2){render(m.view,m.t,m.power,m.light,m.ev,scan)}
const overlay=document.createElement('canvas'),pen=overlay.getContext('2d');
function spaced(ctx,txt,x,y,size,gap,color,weight='400',font='"Microsoft YaHei",sans-serif'){
 ctx.font=weight+' '+size+'px '+font;ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';
 let widths=Array.from(txt,k=>ctx.measureText(k).width);
 x-=.5*(widths.reduce((a,b)=>a+b,0)+(txt.length-1)*gap);
 Array.from(txt).forEach((k,i)=>{ctx.fillText(k,x+widths[i]/2,y);x+=widths[i]+gap})
}
function filmText(ctx,t,w,h,cc=true,mask=1){
 ctx.clearRect(0,0,w,h);ctx.save();let scale=min(w/1920,h/900);
 ctx.fillStyle='#030507';let band=h*clamp((1-w/h/2.18)*.5,0,.095)*mask;
 ctx.fillRect(0,0,w,band);ctx.fillRect(0,h-band,w,band+1);
 if(t>=108.5&&t<116){
  let f=ease(108.5,109.8,t)*(1-ease(114.05,116,t));
  ctx.globalAlpha=.75*f;ctx.fillRect(0,0,w,h);ctx.globalAlpha=f;
  ctx.save();ctx.translate(w*.5,h*.49);ctx.scale(scale,scale);
  spaced(ctx,'回声海',0,-15,146,53+(t-109)*2,'#f6f8f7','300','"Microsoft YaHei Light","Microsoft YaHei",sans-serif');
  spaced(ctx,'ECHO TIDE',0,117,27,23,'#b2d5e1','500','Bahnschrift,Arial');
  ctx.restore();ctx.globalAlpha=1
 }
 if(cc){
  const sub=subs.find(s=>t>=s[0]&&t<s[1]);
  if(sub){
   ctx.globalAlpha=min(1,(t-sub[0])/.12,(sub[1]-t)/.18);
   ctx.shadowColor='#000';ctx.shadowBlur=10*scale;ctx.shadowOffsetY=1*scale;
   let size=max(16,33*scale);
   spaced(ctx,sub[2],w*.5,h-band-max(19,44*scale),size,size*.041,'#f9fafb','500')
  }
 }
 ctx.globalAlpha=max(1-ease(0,1.15,t),ease(118.5,120,t))*.97;
 if(ctx.globalAlpha>0){ctx.fillStyle='#020306';ctx.fillRect(0,0,w,h)}
 ctx.restore()
}
