// Metric world. The rendered terrain and the flight controller share this exact grid.
const H=new Uint16Array(decode(heights).buffer),N=801,axis=Array.from({length:N},(_,i)=>{let a=(i-400)/400;return 830*a+3100*a**9});
function ground(x,z){
 function index(x){let a=0,b=800;while(b-a>1){let m=(a+b)>>1;if(x<axis[m])b=m;else a=m}return a+clamp((x-axis[a])/(axis[b]-axis[a]),0,.9999)}
 let a=index(x),b=index(z),i=floor(b)*N+floor(a),s=a%1,t=b%1;
 return mix(mix(H[i],H[i+1],s),mix(H[i+N],H[i+N+1],s),t)/40-64
}
function terrain(){
 let v=new Float32Array(N*N*12),indices=[];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  let k=j*N+i,l=k*12;
  v[l]=axis[i];v[l+1]=H[k]/40-64;v[l+2]=axis[j];
  let x=(H[k-1]-H[k+1])/((axis[i+1]-axis[i-1])*40)||0,z=(H[k-N]-H[k+N])/((axis[j+1]-axis[j-1])*40)||0;
  let d=1/sqrt(x*x+1+z*z);
  v[l+3]=x*d;v[l+4]=d;v[l+5]=z*d;
  v[l+6]=clamp(.94-((H[k-5]+H[k+5]+H[k-5*N]+H[k+5*N]-H[k]*4)||0)/3400,.37,1);
  if(i<800&&j<800&&max(H[k],H[k+1],H[k+N],H[k+N+1])>2400)indices.push(k,k+N,k+1,k+1,k+N,k+N+1);
 }
 upload(v,indices)
}
let V=[],I=[],obstacles=[];
function flush(move){if(I.length)upload(V,I,move);V=[];I=[]}
const black=[.025,.034,.044],coal=[.062,.075,.092],steel=[.161,.175,.183],paint=[.47,.482,.46],white=[.774,.762,.712],rust=[.57,.098,.027],brass=[.722,.295,.047],glass=[.04,.081,.104],ice=[.539,.745,.798],
 amber=[9.3,2.33,.32],red=[17,.268,.063],cyan=[1.42,7.4,11.1],neon=[6.7,9.,11.4],lamp=[3.81,2.341,.97];
const alt=(...args)=>args[floor(rand()*args.length)];
function face(a,b,c,d,col=steel,k=1,n=null,uv=null){
 let start=V.length/12; n=n||unit(cross(sub(b,a),sub(d,a)));
 let tx=k===5?len(sub(a,b))/1.53:1,ty=k===5?len(sub(a,d))/2.36:1;
 uv=uv||[[0,0],[tx,0],[tx,ty],[0,ty]];
 for(let j=0;j<4;j++){let p=[a,b,c,d][j];V.push(p[0],p[1],p[2],n[0],n[1],n[2],col[0],col[1],col[2],k,uv[j][0],uv[j][1])}
 I.push(start,start+1,start+2,start,start+2,start+3)
}
function hit(p,size,m=ID){let r=[0,1,2].map(j=>.5*(abs(m[0][j]*size[0])+abs(m[1][j]*size[1])+abs(m[2][j]*size[2])));obstacles.push([...sub(p,r),...add(p,r)])}
function box(p,size,col=steel,k=1,m=ID,solid=false){
 let a=mul(m[0],size[0]/2),b=mul(m[1],size[1]/2),c=mul(m[2],size[2]/2);
 let v=[sub(p,c),add(p,c)].flatMap(o=>[sub(o,b),add(o,b)].flatMap(q=>[sub(q,a),add(q,a)]));
 let f=(i,j,h,l,n)=>face(v[i],v[j],v[h],v[l],col,k,n);
 f(4,5,7,6,m[2]);f(1,0,2,3,mul(m[2],-1));f(5,1,3,7,m[0]);f(0,4,6,2,mul(m[0],-1));f(6,7,3,2,m[1]);f(0,1,5,4,mul(m[1],-1));
 if(solid)hit(p,size,m)
}
function block(x,y,z,w,h,d,c,k=1,m=ID){box([x,y,z],[w,h,d],c,k,m,true)}
function label(p,w,h,line,t=neon,m=ID){
 let x=mul(m[0],w*.5),y=mul(m[1],h*.5),q=(i,j)=>add(p,add(mul(x,i),mul(y,j)));
 let u=(line+.018)/8,v=(line+.982)/8;
 face(q(-1,1),q(1,1),q(1,-1),q(-1,-1),t,6,m[2],[[0,u],[1,u],[1,v],[0,v]])
}
function beam(a,b,w,col=steel,k=1,dep=w,solid=false){
 let n=unit(sub(b,a)),x=unit(cross(n,abs(n[2])>.96?X:Z));
 box(lerp(a,b,.5),[w,len(sub(b,a)),dep],col,k,[x,n,cross(x,n)],solid)
}
function cable(a,b,sag,r,col=black){
 let q=a;for(let j=1;j<=18;j++){let u=j/18,p=lerp(a,b,u);p[1]-=sag*u*(1-u)*4;beam(q,p,r,col);q=p}
}
function cyl(p,r,h,c=steel,k=1,m=ID,num=20,r1=r,cap=true){
 let prev,top,bot,axis=m[1],down=sub(p,mul(axis,h/2)),up=add(p,mul(axis,h/2));
 for(let i=0;i<=num;i++){
  let a=tau*i/num,n=add(mul(m[0],cos(a)),mul(m[2],sin(a))),l=add(down,mul(n,r)),b=add(up,mul(n,r1));
  if(i){
   face(bot,top,b,l,c,k,unit(add(add(n,prev),mul(axis,(r-r1)*2/h))));
   if(cap){face(up,b,top,up,c,k,axis);face(down,bot,l,down,c,k,mul(axis,-1))}
  }
  top=b;bot=l;prev=n
 }
}
function ring(p,r,t,dep,c=steel,k=1,m=ID,num=88,gap=0,start=0,span=tau){
 let step=span/num;
 for(let j=0;j<num;j++){
  let a=start+step*(j+.5),b=mm(m,rz(a));
  box(add(p,mul(b[0],r)),[t,(r+t*.46)*2*Math.tan(step*.5)*(1-gap),dep],c,k,b)
 }
}
function mast(x,y,z,h,r=.48){
 cyl([x,y+h*.48,z],r,h,coal,1,ID,8,r*.3);for(let i=0;i<4;i++)cyl([x,y+h*(.13+i*.19),z],r*(1.58-i*.21),.81,alt(rust,paint),1,ID,8);
 box([x,y+h,z],[.7,.64,.7],red,3)
}
function gate(){
 let p=[0,123,-350];
 for(let [r,w,d,c,k] of [[155,28,24,coal,1],[151,24,32,black,1],[139,8,25,steel,1],[134,.82,25.2,cyan,4],[170,4,10,steel,1],[174,1,5,black,1],[177,.62,3,steel,1],[130,1.9,13,black,1],[128,.65,6,neon,4]])ring(p,r,w,d,c,k,ID,144);
 for(let i=0;i<96;i++){
  const a=tau*(i+.5)/96,m=rz(a),B=(r,y,z,w,h,d,c,k=1)=>box(add(p,transform(m,[r,y,z])),[w,h,d],c,k,m);
  B(155,0,0,rand()*5+18,9.62,34+rand()*5,alt(steel,coal,black,coal));
  B(143,0,0,6.6,9.23,29.3,alt(paint,coal,steel));
  B(142,0,0,1.11,8.4,30.1,cyan,4);
  B(168,0,0,4,7.4,18,steel);
  if(i%4===1){B(170,0,0,22,2.8,24,black);B(180,0,0,4,1.9,18,rust);B(183,0,0,1.4,1,12,red,3)}
  if(i%12===0){
   B(148,0,0,52,12,38,coal);B(156,0,0,32,16,42,steel);B(149,0,0,24,10,46,black);B(147,0,0,18,1.4,46.5,amber,2);
   B(127,0,0,15,5,22,paint);B(119,0,0,1,4,19,cyan,4)
  }
  for(let j=0;j<11;j++){
   let y=(rand()-.5)*8,r=145+rand()*18;
   B(r,y,0,.8+rand()*3.4,.6+rand()*1.7,37+rand()*3,alt(coal,black,steel,steel,paint));
   if(j<3)B(r,y,0,.33,.37,40.1,alt(amber,neon,amber),2)
  }
 }
 for(let s of [-1,1]){
  let x=s*132,z=-350;
  block(x,15,z,53,33,70,coal);block(x,34,z,45,6,62,steel);
  for(let j=-2;j<=2;j++){
   block(x+j*10,15,z+35,7,37,7,alt(steel,coal));box([x+j*10,22,z+39],[.5,15,.35],amber,2)
  }
  for(let q of [-1,1])mast(x+19*s,37,z+26*q,27);
  for(let q=1;q<=5;q++){
   let a=s*(155+q*26),h=77-q*12;
   block(a,h*.5,-350,8,h,13,black);box([a,h+.4,-350],[8.2,.9,13.3],amber,2);
   cable([a,h,-350],[a-26*s,h+12,-350],9,.4)
  }
 }
 flush();
 for(let j=0;j<2;j++){
  let r=124-j*5;
  ring(p,r,1.28,5.4,steel,1,ID,144,.05);
  ring(p,r-.96,.36,4.3,cyan,4,ID,144,.065);
  for(let i=0;i<36;i++){
   let m=rz(tau*i/36);box(add(p,mul(m[0],r)),[5.31,i%3===0?9:2.3,8],coal,1,m);
   box(add(p,mul(m[0],r-1.87)),[.66,2.25,8.24],neon,4,m)
  }
  flush(t=>({offset:O,pivot:p,rot:rz(t*(j?-.054:.032))}))
 }
 // suspended, slowly revolving recorder
 for(let i=0;i<3;i++){
  let m=mm(ry(i*1.05),rx(.47));
  ring(p,11+i*1.18,.38,.49,steel,1,m,72,.06);
  ring(p,10.62+i*1.18,.076,.27,i%2?amber:cyan,4,m,72,.091);
  for(let j=0;j<48;j++){
   let n=mm(m,rz(j*tau/48));
   box(add(p,mul(n[0],11.1+i*1.18)),[j%4===0?1.14:.61,.1,.59],j%4===0?paint:coal,1,n);
   if(j%4===0)box(add(p,mul(n[0],11.8+i*1.18)),[.26,.12,.54],i%2?amber:cyan,2,n)
  }
  flush(t=>({pivot:p,offset:[0,sin(t)*1.7,0],rot:mm(ry(t*(i===0?.5:-.39)),rx(t*(.07+i*.2)))}))
 }
 for(let i=0;i<6;i++){
  let m=ry(pi*i/3);
  box(add(p,mul(m[0],3.1)),[1.4,13,3.25],coal,1,m);
  box(add(p,mul(m[0],3.9)),[.26,8,.33],cyan,4,m)
 }
 cyl(p,2.78,16.9,cyan,4);
 for(let s of [-1,1]){
  cyl(add(p,[0,8.17*s,0]),s>0?3.25:1.09,2.06,black,1,ID,24,s>0?1.09:3.25);
  for(let j=0;j<12;j++){
   let a=tau*j/12,m=ry(a);
   let B=(r,y,w,h,d,c,k=1)=>box(add(p,transform(m,[r,y*s,0])),[w,h,d],c,k,m);
   B(3.69,5.45,.81,2.17,1.23,steel);
   B(3.84,1.89,.39,2.93,1.52,black);
   B(3.8,3.7,.51,.164,1.7,brass);
   B(4.11,0,.42,.94,1.94,black);
   B(4.36,.33,.11,.16,1.9,amber,2);
   for(let q=0;q<4;q++)B(4.08,1.31+q*.37,.18,.091,1.28,(j+q)%4===0?lamp:steel,(j+q)%4===0?2:1);
   for(let q=0;q<6;q++)B(4.15,5+q*.235,.15,.077,.78,q===1?cyan:coal,q===1?4:1);
   beam(add(p,transform(m,[3.32,6.55*s,0])),add(p,transform(m,[1.18,9.97*s,0])),.54,steel);
   B(1.11,10,.24,2.68,.114,paint);
   B(.36,11,.08,3.78,.049,cyan,4);
  }
 }
 flush(t=>({offset:[0,sin(t)*1.7,0],pivot:p,rot:mm(ry(t*.26),rz(sin(t*.23)*.412))}))
}
function well(){
 let p=[0,12,55],m=rx(pi*.5);
 for(let [r,t,h,c,k] of [[55,19,19,black,1],[59,10,23,coal,1],[62,6,21,steel,1],[46,3,20,paint,1],[43,1,19,cyan,2],[40,2,16,steel,1],[37,1,14,cyan,4]])ring([0,h/2-2,55],r,t,h,c,k,m,96);
 for(let i=0;i<48;i++){
  let a=tau*i/48,n=ry(a),B=(x,y,z,w,h,d,c,k=1)=>box(add([0,0,55],transform(n,[x,y,z])),[w,h,d],c,k,n);
  B(54,20,0,13,3.5,6.4,alt(steel,steel,coal,paint));
  B(58,22,0,7,1.3,3,coal);B(47.4,20,0,.7,.65,5.35,cyan,2);
  B(65,9,0,3,16,4.1,steel);B(66.55,12,0,.54,8,.51,amber,2);
  for(let j=0;j<3;j++)B(50+rand()*12,22,rand()*4-2,1+rand()*2,rand()*3,.83,alt(black,steel));
  if(i%6===0){
   B(59,33,0,5,23,6.3,coal);B(56,34,0,1,18,.86,cyan,2);B(59,45,0,5.2,1,6.9,brass);
   let v=add([0,45,55],mul(n[0],59));mast(...v,9);
   hit(add([0,33,55],mul(n[0],59)),[5,24,6.3],n)
  }
 }
 for(let i=0;i<7;i++)ring([0,1+i*1.4,55],6+i*4,.46,1.1,cyan,4,m,54,.046);
 flush();
 ring(p,31,2.2,5,coal,1,m,80,.016);ring(p,29,.52,5.3,cyan,2,m,80,.052);
 for(let i=0;i<12;i++){
  let n=ry(i*tau/12);box(add(p,mul(n[0],31)),[5,8,2.8],steel,1,n)
 }
 flush(t=>({offset:O,pivot:p,rot:ry(-t*.26)}))
}
