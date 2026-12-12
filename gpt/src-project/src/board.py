from check import *
from base64 import b64decode
with sync_playwright() as p:
 b,page=boot(p)
 page.evaluate('resize(896,504)')
 print(page.evaluate('''()=>{
 let errs={};
 for(let j=0;j<2880;j++){
 let m=movie(j/24),p=m.view.p,[x,y,z]=p;
 let reason=ground(x,z)>y-1?'terrain': obstacles.some(o=>x>o[0]&&x<o[3]&&y>o[1]&&y<o[4]&&z>o[2]&&z<o[5])?'box':abs(z+350)<23&&Math.abs(Math.hypot(x,y-123)-148)<32?'ring':Math.hypot(x,z-55)<66&&Math.hypot(x,z-55)>39&&y<22?'well':null;
 if(reason&&!(m.idx in errs))errs[m.idx]=[j/24,reason,p];
 }
 return errs
 }'''))
 for sheet in range(3):
  data=page.evaluate('''start=>{
  let h=document.createElement('canvas');h.width=1560;h.height=3*293;
  let ctx=h.getContext('2d');
  let i=start;
  for(let j=0;j<9;j++,i++){
   let t=shots[i][0]+((shots[i+1]?.[0]||120)-shots[i][0])*.52;
   let m=movie(t);drawPose(m);
   let x=(j%3)*520,y=floor(j/3)*293;ctx.drawImage(canvas,x,y,520,293);
   overlay.width=896;overlay.height=504;filmText(pen,t,896,504);ctx.drawImage(overlay,x,y,520,293);
   ctx.fillStyle='white';ctx.font='16px Consolas';ctx.fillText(i+'   '+t.toFixed(1),x+12,y+21)
  }
  return h.toDataURL("image/jpeg",.94)
  }''',sheet*9)
  (project/'checks'/f'board{sheet}.jpg').write_bytes(b64decode(data.split(',')[1]))
 b.close()
