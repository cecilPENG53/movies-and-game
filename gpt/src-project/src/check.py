import sys,time,os
from build import project,build
from playwright.sync_api import sync_playwright
(project/'checks').mkdir(exist_ok=True)
def boot(p,gui=False):
 b=p.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--autoplay-policy=no-user-gesture-required'])
 page=b.new_page(viewport={'width':1440,'height':810})
 page.on('pageerror',lambda e:print('PAGE ERROR:',e,e.stack if hasattr(e,'stack') else '',flush=True))
 page.on('console',lambda m:print(m.type,m.text[:1000],flush=True))
 page.goto(build().as_uri()+('' if gui else '?capture=1'))
 if not gui:page.evaluate('async()=>{await startup();resize(1440,810)}')
 return b,page
def snap(page,name,expression):
 data=page.evaluate("async()=>{"+expression+";const e=G.getError(); if(e) console.log('error',e);return canvas.toDataURL('image/jpeg',.93)}")
 from base64 import b64decode
 (project/'checks'/(name+'.jpg')).write_bytes(b64decode(data.split(',')[1]))
if __name__=='__main__':
 with sync_playwright() as p:
  b,page=boot(p)
  now=time.time()
  for i,s in enumerate(sys.argv[1:] or ['[128,54,181],[0,115,-350],48','[0,23,433],[0,25,340],56','[-200,78,183],[-343,74,23],49','[135,56,158],[330,82,3],50','[0,115,163],[0,15,55],59','[41,67,-101],[0,123,-350],66']):
   snap(page,'test'+str(i),'render(cam('+s+'),12,.24)')
  print('time',time.time()-now)
  b.close()
