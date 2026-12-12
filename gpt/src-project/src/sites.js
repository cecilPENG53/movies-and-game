function dock(){
 // Through-hangar, an open launch deck, blast shields, servo arms and the service town
 block(0,8,388,58,16,246,black);block(0,16,393,48,.7,220,steel);
 block(0,37.5,432,38,5,144,coal);
 for(let s of [-1,1]){
  block(16*s,25,432,4,21,144,steel);
  block(12*s,34.8,432,6,2,144,black);
  for(let j=0;j<6;j++){
   let x=12.7-j*.71;
   cyl([x*s,33.25,432],.28,144,alt(black,steel,brass,coal),1,rx(pi/2),8);
   cyl([13.42*s,24+j*.72,432],.245,144,alt(black,black,rust,steel),1,rx(pi/2),8)
  }
  for(let j=0;j<15;j++){
   let z=360+j*10;
   box([s*13,25,z],[2.4,17,1.73],coal);
   box([s*11.7,24,z],[.26,10,1.3],paint);
   box([s*11.51,25,z],[.14,7,.26],amber,2);
   box([s*11.48,20,z],[.17,1.32,1.71],rust);
   beam([s*12,29,z],[s*7,34,z],1.4,steel,1,1.42);
   beam([s*11.41,28.87,z],[s*7.16,33.12,z],.23,neon,2,.31);
   beam([s*12,22,z],[s*8.6,16,z],1.1,steel,1,1.52);
   beam([s*11.23,21.68,z],[s*8.45,16.54,z],.15,amber,2,.35);
   box([s*5,34.48,z],[10,1.5,1.53],steel);
   box([s*4.91,33.68,z],[6,.13,.62],neon,2);
   box([s*6.62,33.55,z+4.7],[1,.24,8.14],black);
   box([s*6.62,33.34,z+4.7],[.19,.22,7],cyan,7);
   for(let j=0;j<6;j++){
    box([s*13,20+j*2.4,z+5],[1.23,2,8.2],alt(coal,steel,black));
    box([s*12.25,20+j*2.4,z+4],[.28,.16,3],j%2?steel:lamp,j%2?1:2)
   }
   for(let i=0;i<8;i++){
    box([s*11.37,19+i*.45,z],[.52,.18,1.73],coal);
    box([s*9.1,33.35,z+i*1.26],[3.3,.44,.18],steel);
    box([s*8.114,17.38,z+1.36+i*1.018],[.93,1.41,.83],alt(black,steel,coal));
   }
   for(let k=0;k<7;k++)box([s*(.45+.84*k),34.05,z+4.71],[.31,1.03,8.64],alt(coal,black,steel));
   box([s*9,17.55,z+5],[2.25,2.54,8],coal);
   box([s*7.8,18.52,z+5],[.13,.19,7.32],amber,7);
   if(j%3===1)label([s*11.27,25,z+5],7,1.6,0,lamp,ry(-s*pi/2))
  }
  for(let j=0;j<24;j++){
   let z=270+j*10;
   for(let q=0;q<5;q++){
    box([s*5.66,16.39,z+q*1.85-4],[.32,.032,.68],q%2?coal:brass,1,ry(s*.45));
    box([s*3,16.377,z+q*1.92-4],[5.86,.042,.048],black)
   }
   box([s*6,16.42,z],[.11,.047,9.76],paint);
   box([s*6.62,16.416,z],[.21,.054,7.93],brass);
   box([s*4.2,16.405,z],[.36,.06,2.2],white);
   box([s*8,16.5,z],[.32,.17,1.44],neon,7);
   if(z<360){
    box([s*27,9,z],[7,20,6],coal);
    box([s*30.7,11,z],[.25,2,4],lamp,2);
    box([s*12,18,z],[.58,3,.6],coal);box([s*12,19.68,z],[.41,.34,.41],amber,2);
    if(j%3===0)mast(s*19,16.5,z,8)
   }
  }
  for(let x of [2,5,9])box([s*x,35.1,436],[1.13,.67,148],black);
  for(let j=0;j<12;j++){
   let z=297+rand()*152,x=s*(26+rand()*49),h=16+rand()**2*91;
   tower(x,z,h,10+rand()*14,16+rand()*14,j,false)
  }
  for(let j=0;j<3;j++){
   let z=311+j*38,x=s*(32+j*4),h=57+rand()*26;
   block(x,h*.5,z,5,h,6,coal);block(x,h-7,z,7,7,9,rust);
   beam([x+s*17,h,z],[x-s*21,h,z],2.25,steel,1,3);
   beam([x,h+9,z],[x-s*20,h+1,z],.34,coal);beam([x,h+9,z],[x+s*15,h+1,z],.34,coal);
   mast(x,h,z,12);box([x-s*20,h,z],[.72,.68,3.5],red,3)
  }
 }
 for(let j=0;j<48;j++)box([0,16.4,268+j*5],[.28,.05,2.51],paint);
 label([0,37.5,359.84],24,3.4,0,[2.13,2.01,1.76],ry(pi));
 label([0,37.5,504.17],24,3.4,0,[2.13,2.01,1.76]);
 block(0,17,360,29,1,3,black);
 for(let i=0;i<2;i++){
  let x=29+i*14;
  cable([x,73,399],[x+10,61,289],16,.154)
 }
 flush()
}
function tower(x,z,h,w,d,j,special){
 let m=alt(steel,coal,coal,black),b=(a,y,q,u,v,l,c,k=1)=>box([x+a,y,z+q],[u,v,l],c,k);
 block(x,h/2-2,z,w,h+4,d,m);
 b(0,h*.088,0,w*1.26,h*.17,d*1.24,black);
 b(0,h*.962,0,w*1.09,h*.07,d*1.081,steel);
 for(let a of [-1,1]){
  b(0,h*.58,a*(d*.5+.04),w*.81,h*.67,.17,glass,5);
  b(a*(w*.5+.041),h*.57,0,.2,h*.71,d*.74,glass,5);
  for(let q of [-1,1]){
   b(a*w*.45,h*.52,q*d*.46,w*.14,h*.912,d*.16,m);
   b(a*w*.46,h*.834,q*d*.557,w*.036,h*.13,.35,j%3?amber:cyan,2);
  }
  b(a*w*.507,h*.72,0,w*.057,h*.48,d*.115,coal)
 }
 for(let l=0;l<4;l++){
  let y=h*(.23+l*.174);
  b(0,y,0,w*1.095,1.8,d*1.09,coal);
  if((l+j)%4===0)b(0,y-.61,0,w*1.106,.33,d*1.102,j%2?lamp:cyan,2)
 }
 let cap=rand()*.18*h,sv=alt(steel,coal,black);
 b(w*.16,h+cap*.09,-d*.1,w*.55,cap*.86,d*.54,sv);
 b(-w*.12,h+cap*.4,d*.1,w*.34,cap*.89,d*.53,sv);
 for(let s of [-1,1]){
  let a=(j%2?-.36:.36)*s;
  for(let i=0;i<5;i++){
   let height=h*(.51+.48*rand());
   b((a+i*.018)*w,height*.5,s*d*.539,.21,height,.58,alt(steel,black,coal,paint));
   b(w*.53*s,h*.57,d*(.23-i*.116),.37,h*.716,.25,alt(black,coal,steel));
   b(w*(.14-i*.133),h*.56,s*d*.519,.21,h*.72,.42,coal)
  }
  for(let k=0;k<26;k++){
   let y=h*(.17+rand()*.82);
   b(w*(rand()-.5)*.91,y,s*d*.537,w*(rand()*.188+.034),.5+rand()*3,.71+rand()*3,alt(steel,coal,black,coal));
   if(k<14)b(s*w*.56,y,(rand()-.5)*d,1.27,1+rand()*8,d*.089,alt(steel,black,coal))
  }
  for(let i=0;i<7;i++){
   let k=h*.16-i*1.26;
   b(s*w*.646,k,0,.21,.52,d*.88,i===0?lamp:black,i===0?2:1);
   b(0,k,s*d*.63,w*.83,.49,.24,coal)
  }
  if(h>71){
   let q=x+s*w*.546,v=z+d*.33,a=h*(.7+rand()*.5);
   cyl([q,a/2,v],w*.036,a,coal,1,ID,8);
   for(let i=0;i<9;i++)cyl([q,a*(i+1)/10,v],w*.05,.72,steel,1,ID,8);
   mast(q,a,v,8+rand()*15,.26)
  }
 }
 if(j%3===0||special)mast(x,h+cap*.65,z,w*.91,.49);
 for(let k=0;k<5;k++)b((rand()-.5)*w*.74,h,(rand()-.5)*d*.74,w*.22,h*rand()*.19+2,d*.24,alt(steel,coal));
 if(special){
  for(let c=0;c<4;c++)b(-w*.54,h*.45,d*(.21-c*.13),w*.08,h*.87,d*.09,alt(paint,coal,rust));
  b(0,h*.64,d*.61,w*1.15,h*.24,d*.34,rust);
  if(j===4)label([x,h*.667,z+d*.794],w*.94,w*.18,2,lamp);
  else for(let l=0;l<11;l++)b((l-5)*w*.087,h*.68,d*.789,.81,h*.096,.48,l===1?amber:coal,l===1?2:1);
  for(let l=0;l<14;l++)b(w*(.52-l*.08),h*.607,d*.794,.37,h*.118,.44,steel);
  for(let t of [-1,1]){
   b(t*w*.557,h*.65,d*.748,1.03,h*.224,2.6,coal);
   b(t*w*.548,h*.733,d*.784,.28,.81,1.14,red,3)
  }
  for(let k=0;k<7;k++)b(-w*.41+w*k*.135,h*.59,d*.785,w*.078,h*.064,.38,black)
 }
}
function city(){
 tower(362,-18,232,48,53,4,true);
 tower(303,-74,143,34,31,7,true);
 tower(432,77,164,43,42,5,true);
 for(let j=0;j<52;j++){
  let x=213+rand()*312,z=-189+rand()*338,h=19+rand()**2*127;
  if(hypot(x-328,z-10)<74||hypot(x-362,z+18)<51||abs(z-10)<26||abs(x-328)<25||hypot(x-432,z-77)<40)continue;
  tower(x,z,h,13+rand()*16,13+rand()*21,j,false)
 }
 for(let j=0;j<2;j++){
  let a=[362,92+j*22,-18],b=j?[432,114,77]:[303,92,-74];
  beam(a,b,12,coal,1,8,true);beam(add(a,[0,2.6,0]),add(b,[0,2.6,0]),12.4,amber,2,.69);
  for(let i=1;i<17;i++){
   let p=lerp(a,b,i/17);box(p,[11,11,2],steel,1,ry(.66))
  }
 }
 for(let j=0;j<14;j++){
  let x=410+j*13,z=-104-rand()*92,h=63+rand()*106;
  cyl([x,h*.47,z],5.6,h,coal,1,ID,12,2.7);
  for(let i=0;i<4;i++)cyl([x,h*(.64+i*.09),z],4,2.2,i%2?paint:rust,1,ID,12);
  cyl([x,h*.965,z],3.1,1.1,red,3,ID,12);
  hit([x,h*.5,z],[9,h,9])
 }
 for(let j=0;j<12;j++){
  let x=210+rand()*254,z=161+rand()*36;
  block(x,3,z,24,9,18,coal);box([x,7.6,z],[20,.26,15],steel)
 }
 flush()
}
function array(){
 for(let [x,z,y,r,yaw,a] of [[-335,38,22,46,.52,.57],[-463,-52,40,37,1.62,.82],[-402,139,12,32,.41,.83],[-265,-54,14,32,2.59,.9]]){
  let h=r*1.47,p=[x,y+h,z],m=mm(ry(yaw),rx(-a)),v=(x,y,z)=>add(p,transform(m,[x,y,z]));
  for(let j=0;j<25;j++){
   let a=tau*j/25,n=ry(a),q=add([x,y+5,z],mul(n[0],r*.47));
   box(q,[r*.067,14,r*.059],j%4===0?rust:steel,1,n);
   box(add(q,mul(n[0],r*.037)),[.24,4,.29],lamp,2,n)
  }
  cyl([x,y-4,z],r*.7,42,black,1,ID,20,r*.41);
  cyl([x,y+h*.36,z],r*.32,h*.78,steel,1,ID,16,r*.19);
  hit([x,y+h*.26,z],[r*.52,h,r*.52]);
  for(let j=0;j<5;j++)cyl([x,y+h*(.15+.1*j),z],r*(.47-j*.038),j?.91:2.8,j===2?amber:coal,j===2?2:1,ID,24);
  for(let s of [-1,1])beam([x+s*r*.36,y+h*.12,z],[x+s*r*.077,y+h*.92,z],r*.09,steel);
  const point=(t,f)=>v(cos(t)*r*f,sin(t)*r*f,r*f*f*.35);
  for(let i=0;i<48;i++){
   let a=tau*i/48,b=tau*(i+1)/48;
   for(let j=0;j<7;j++){
    let f=j/7+.004,g=(j+1)/7;
    let l=point(a,f),q=point(b-.0024,f),u=point(b-.0024,g),k=point(a,g);
    face(l,k,u,q,alt(paint,paint,paint,white,steel));
    beam(l,k,.26,black);beam(k,u,.22,coal);
    if(j===6)beam(k,u,.67,steel);
    if(j===6&&i%6===0)box(k,[.61,.63,.66],red,3)
   }
   if(i%2===0)beam(v(0,0,-5),point(a,.98),.71,steel);
   if(i%12===0)beam(point(a,.94),v(0,0,r*.83),.57,coal);
   if(i%6===0)beam(point(a,.77),v(0,0,r*.84),.157,coal);
  }
  cyl(v(0,0,r*.81),2.41,4,coal,1,mm(m,rx(pi/2)),12);
  cyl(v(0,0,r*.87),1.23,1.32,amber,2,mm(m,rx(pi/2)),12);
  for(let i=0;i<6;i++){
   let v=ry(i*1.047)[0],pos=[x+v[0]*r*.73,y+h*.17,z+v[2]*r*.73];
   box(pos,[11,7,9],coal);box(add(pos,[0,-14,0]),[8,25,6],steel);box(add(pos,[0,1,0]),[11.2,1.3,9.2],glass,5);mast(...pos,18+rand()*18)
  }
  if(x===-335)label([x,35,z+23],24,3.9,1,lamp)
 }
 for(let i=0;i<3;i++)cable([-335,55+i*2,38],[-402,43+i*2,139],23,.21);
 flush()
}
function ship(scale,fn){
 let b=(x,y,z,w,h,d,c,k=1,m=ID)=>box(mul([x,y,z],scale),mul([w,h,d],scale),c,k,m);
 function hull(x,y,z,w,h,l,t,c){
  let n=[[-.7,1],[.7,1],[1,.41],[1,-.56],[.62,-1],[-.62,-1],[-1,-.56],[-1,.41]];
  let a=n.map(([u,v])=>mul([x+w*u,y+h*v,z+l],scale)),q=n.map(([u,v])=>mul([x+w*u*t,y+h*v*t,z-l],scale));
  for(let i=0;i<8;i++){let j=(i+1)%8;face(a[i],a[j],q[j],q[i],c,1,unit([n[i][0]+n[j][0],n[i][1]+n[j][1],-(1-t)]));face(a[i],a[j],mul([x,y,z+l],scale),mul([x,y,z+l],scale),coal,1,Z);face(q[i],q[j],mul([x,y,z-l],scale),mul([x,y,z-l],scale),coal,1,mul(Z,-1))}
 }
 hull(0,0,0,3.8,2.7,8,.72,steel);hull(0,.11,-11,2.76,1.95,3,.37,paint);
 b(0,1.48,-10.13,4.52,.97,4,glass,5,rx(-.37));
 b(0,2.69,1,3.72,.56,8,coal);
 let hardware=(x,y,z,r,h,c,k=1,m=ID,n=12,r2=r)=>cyl(mul([x,y,z],scale),r*scale,h*scale,c,k,m,n,r2*scale);
 if(scale>1){
  label(mul([0,.32,8.16],scale),3.05,.61,0,[1,.88,.66]);
  for(let i=0;i<8;i++){
   b(0,-1.83+i*.139,8.08,2.33,.066,.169,steel);
   b(0,2.8,-4.8+i*.19,3.81,.13,.08,black)
  }
  for(let l=0;l<3;l++)hardware(0,3.12+l*.062,2,.82-l*.2,.11,alt(coal,steel,paint));
  hardware(0,3.373,2,.185,.148,red,3);
  for(let s of [-1,1]){
   b(s*3.54,.89,.47,1.04,2.24,10.31,steel,1,rz(s*.25));
   b(s*3.51,.62,-1,1.32,1.84,3.74,rust,1,rz(s*.25));
   b(s*1.52,2.69,2,.55,.41,11,steel);
   b(s*1.42,2.96,-.23,.51,.163,2.38,rust);
   b(s*2.7,3.4,5.58,.266,3.7,1.02,steel,1,rz(-s*.33));
   for(let y of [-1,1]){
    for(let i=0;i<4;i++)hardware(s*(.3+i*.21),y*2.2,8.06,.075,.21,alt(coal,paint,black),1,rx(pi/2),8);
    b(s*1.51,y*1.67,8.095,.14,1.83,.2,coal);
    b(s*2.41,y*2.36,8.101,.741,.149,.2,paint)
   }
   for(let i=0;i<17;i++){
    b(s*1.93,2.899,7.48-i*.711,.58,.096,.36,alt(coal,steel,black));
    b(s*8,2.42,7.85-i*.622,2.23,.056,.38,alt(coal,steel,black));
    b(s*2.82,i*.192-1.38,8.128,.32,.093,.27,steel)
   }
   for(let u=0;u<3;u++){
    hardware(s*(4.32+u*.539),1.09,2.58,.216,5.2,coal,1,rx(pi/2));
    hardware(s*(4.32+u*.539),1.09,5.26,.195,.24,brass,1,rx(pi/2));
    hardware(s*(7+u*.92),2.58,-.06,.071,7.36,steel,1,rx(pi/2),8)
   }
   for(let i=0;i<6;i++)b(s*4.93,.49,.74+i*.8,2.54,1.4,.13,steel);
   for(let j of [-1,1]){
    hardware(s*(8+j*1.16),1.96,1.85,.31,9.31,steel,1,rx(pi/2),10);
    hardware(s*(8+j*1.16),1.96,6.61,.38,.52,black,1,rx(pi/2),10);
    b(s*(8+j*1.73),.75,6.36,.31,2.61,.63,steel)
   }
   for(let j=0;j<4;j++){
    let x=s*(9.9+j*.68);
    b(x,.38,1.2+j*.44,1.3,.29,4.25-j*.61,j===3?rust:steel);
    b(x,.46,1.3+j*.44,.067,.38,4.36-j*.61,coal)
   }
   b(s*12.59,.43,2.69,.18,.21,.46,s>0?red:cyan,2);
   for(let j=0;j<9;j++){
    let z=3.81+j*.48;
    b(s*8,2.54,z,2.73,.146,.45,alt(steel,coal,steel));
    b(s*8,.12,8.12,.43+j*.14,.14,.34,black)
   }
   for(let j=0;j<4;j++)b(s*8,-.27-j*.18,8.14,3.21,.072,.23,steel);
   for(let i=-1;i<=1;i++){
    let x=s*8+i*.93;
    hardware(x,.68,9.13,.542,1.16,black,1,rx(pi/2),18,.45);
    for(let j=0;j<4;j++)hardware(x,.68,9.29+j*.175,.511-j*.031,.089,steel,1,rx(pi/2),20);
    hardware(x,.68,9.85,.351,.112,cyan,2,rx(pi/2),24);
    hardware(x,.68,9.922,.26,.174,neon,2,rx(pi/2),24,.14)
   }
  }
 }b(0,3.07,2,.35,.33,1,red,3);
 for(let s of [-1,1]){
  b(s*6,0,2,8,.92,6,coal,1,rz(s*.12));b(s*5,0,4,4,2,5,steel);
  hull(s*8,.64,2,1.82,1.87,6.19,.81,coal);
  b(s*8,2.4,1,2.91,.38,6,paint);b(s*8,2.59,3,3,.21,1,rust);
  b(s*8,.6,8.38,3.47,2.73,.51,black);b(s*8,.67,8.68,2.94,1.33,.32,black);
  for(let i=-1;i<=1;i++){
   let v=mul([s*8+i*.922,.68,8.91],scale);
   cyl(v,.522*scale,.82*scale,steel,1,rx(pi/2),14,.488*scale);
   cyl(add(v,[0,0,.44*scale]),.371*scale,.11*scale,cyan,2,rx(pi/2),14)
  }
  for(let j=0;j<10;j++){
   b(s*8,.2+j*.22,7.98,3.78,.115,.65,coal);
   b(s*9.78,.5,6.61-j*.68,.192,1.51,.34,steel);
   b(s*8,2.68,.11+j*.57,2.12,.177,.23,coal);
   b(s*2.3,1.53-j*.351,8.253,1.66,.12,.14,steel)
  }
  b(s*4.5,.51,5.93,2.41,.62,.47,brass);b(s*4.9,.74,6.03,.38,.09,.49,red,3);
  b(s*8,2.71,6.01,.57,.17,2.96,rust);
  b(s*10,.84,3,.48,.54,.48,s<0?red:cyan,2);
  b(s*3,2.68,5,.47,4.12,3.57,coal,1,rz(-s*.33));
  b(s*2.3,0,8,.59,3,.46,amber,2);
  for(let i=0;i<9;i++)b(s*3.54,-.35,6-i*1.31,.68,.88,.97,alt(black,coal,steel))
 }
 flush(t=>{let [x,y,z,yaw,roll]=fn(t);return {pivot:O,offset:[x,y,z],rot:mm(ry(yaw),rz(roll))}})
}
function complexes(){
 gate();well();dock();array();city();seaboard();
 ship(1.02,t=>{let a=t*.084-.72;return [231*sin(a),101+sin(a*2)*32,237*cos(a)-4,a-pi/2,.154*cos(a)]});
 for(let i=0;i<3;i++)ship(.39,t=>{let a=t*.125+i*.118;return [127*cos(a)+i*16,67+cos(a)*13+i*4,-214-102*sin(a),a,.24]});
 ship(.68,t=>[159+153*cos(t*.065),154+sin(t*.167)*22,327*sin(t*.065),pi-t*.065,-.092])
}
function seaboard(){
 // Ice floes split from the ice shelf. Keep the central shipping lane clear.
 for(let j=0;j<720;j++){
  let x=(rand()-.5)*1090,z=(rand()-.5)*1220,r=rand()**3*9+.45;
  if(ground(x,z)>-1||abs(x)<88||abs(x)<282&&rand()>.34||hypot(x-326,z-4)<133)continue;
  let edges=14+floor(rand()*6),top=[x,.08+r*.28,z],a,b,c,d;
  for(let i=0;i<=edges;i++){
   let ang=i*tau/edges,rf=r*(.81+.16*sin(i*2.91+x)+.12*cos(i*.74+z)),f=i===edges?a:[x+rf*cos(ang),-.64,z+rf*.78*sin(ang)];
   let u=i===edges?b:[x+rf*cos(ang)*.83,.065+rand()*rf*.19,z+rf*.68*sin(ang)];
   if(i===0){a=f;b=u}else{
    face(c,d,u,f,ice,9,unit([cos(ang-.18),.23,sin(ang-.18)]));
    let m=lerp(d,top,.4),n=lerp(u,top,.4);
    m[1]+=r*.07*sin(d[0]);n[1]+=r*.07*sin(u[0]);
    face(d,m,n,u,white,9,unit(cross(sub(m,d),sub(u,d))));
    face(m,top,n,m,white,9,unit(cross(sub(top,m),sub(n,m))))
   }
   c=f;d=u
  }
 }
 for(let s of [-1,1]){
  for(let j=0;j<9;j++){
   let x=s*85,z=246-59*j;
   cyl([x,1,z],1.62,2.33,coal,1,ID,12,1.24);
   cyl([x,2.91,z],.61,2.68,rust,1,ID,8,.37);cyl([x,4.26,z],.38,.43,amber,7,ID,8)
  }
  // Submerged power transfer line
  for(let j=0;j<6;j++){
   let x=s*(224+j*29),z=-268;
   block(x,8,z,6.42,17,7.1,black);
   box([x,16,z],[7.91,2.33,8.2],steel);
   box([x,17.45,z],[4,.23,5.4],amber,2);
   if(j===0)continue;
   for(let y of [8,13])beam([x,y,z],[x-29*s,y,z],1.61,steel);
   for(let i=0;i<9;i++)beam([x-s*3.22*i,i%2?8:13,z],[x-s*3.22*(i+1),i%2?13:8,z],.32,coal);
   cable([x,17.3,z],[x-29*s,17.3,z],3,.16)
  }
 }
 flush()
}
