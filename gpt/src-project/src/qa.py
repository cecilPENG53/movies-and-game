import json,sys
from check import *
def shot(w,name):
 w.screenshot(path=str(project/'checks'/(name+'.jpg')),type='jpeg',quality=93)
def look(w,x):print(w.evaluate(x),flush=True)
if __name__=='__main__':
 with sync_playwright() as p:
  b,w=boot(p,True)
  w.wait_for_function('mode==="home"',timeout=10000);w.wait_for_timeout(1200)
  shot(w,'cover')
  look(w,"[mode,canvas.width,canvas.height,score.duration,G.getError()]")
  look(w,"""()=>{
   let seq={};for(let j=0;j<2880;j++){
    let m=movie(j/24),p=m.view.p;if(blocked(...p)&&!(m.idx in seq))seq[m.idx]=[j/24,p]
   }
   return [seq,zones.map(z=>[z.name,blocked(...z.entry),blocked(...z.p),ground(z.entry[0],z.entry[2])])]
  }""")
  w.click('#play');w.wait_for_timeout(1220);shot(w,'play')
  look(w,"[mode,score.currentTime,filmTime,paused,cc,lastMovie.view.p]")
  w.keyboard.press('Space');w.wait_for_timeout(540);shot(w,'flight')
  look(w,"[mode,score.paused,filmTime,flight.p,flight.source.view.p,activeNode,G.getError()]")
  w.keyboard.down('w');w.wait_for_timeout(600);w.keyboard.up('w');w.keyboard.press('q');w.wait_for_timeout(310)
  look(w,"[flight.p,mode,flight.power,focus,activeNode]")
  w.keyboard.press('Space');w.wait_for_timeout(580);shot(w,'back')
  look(w,"[mode,score.currentTime,filmTime,score.paused]")
  w.keyboard.press('m');w.wait_for_timeout(320);shot(w,'map')
  w.locator('#locations .zone').nth(2).click();w.wait_for_timeout(380);look(w,"[mode,score.currentTime,filmTime,score.paused]")
  w.keyboard.press('Space')
  for i in range(5):
   w.keyboard.press(str(i+1));w.wait_for_timeout(250);w.keyboard.down('w');w.wait_for_function('activeNode==='+str(i),timeout=8000);w.wait_for_timeout(200);w.keyboard.up('w');w.wait_for_timeout(150)
   look(w,"[mode,flight.p,activeNode,focus]")
   w.keyboard.press('e');w.wait_for_timeout(300);shot(w,'node'+str(i+1));look(w,'[collected,finishedCount(),finished,record?.currentTime,record?.paused]')
  assert w.evaluate('finished && collected===15')
  w.wait_for_timeout(850);shot(w,'complete')
  w.keyboard.press('Space');w.wait_for_timeout(650)
  look(w,'[mode,score.paused,filmTime,finished,G.getError()]')
  w.keyboard.press('Escape');w.set_viewport_size({'width':390,'height':844});w.wait_for_timeout(1100);shot(w,'phone');b.close()
