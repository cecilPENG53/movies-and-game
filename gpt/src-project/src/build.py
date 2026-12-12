from pathlib import Path
from base64 import b64encode
import json,sys
src=Path(__file__).resolve().parent
project=src.parent
def read(n):
 f=src/n
 return f.read_text(encoding='utf-8-sig') if f.exists() else ''
def data(n):
 return b64encode((src/n).read_bytes()).decode('ascii')
def build(out=None):
 shaders={n:read(n+'.glsl') for n in ('common','sky','mesh','ocean','look')}
 maps=[data('materials/'+n+'_'+t+'_1k.jpg') for n in ['rock_face_04','metal_plate_02'] for t in ['diff','nor_gl','arm']]
 html=(src/'template.html').read_text(encoding='utf-8-sig')
 files=['engine.js','model.js','sites.js','film.js','game.js','app.js']
 js='\n'.join(read(s) for s in files)
 decl="const src="+json.dumps(shaders)+",materials="+json.dumps(maps)+",heights='"+data('terrain.bin')+"';\n"
 subs=read('subs.json') or '[]'
 decl+='const subs='+subs+';\n'
 if (src/'track.mp3').exists():decl+="const soundtrack='data:audio/mpeg;base64,"+data('track.mp3')+"';\n"
 else:decl+="const soundtrack='';\n"
 html=html.replace('/*STYLES*/',read('style.css'))+"\n<script>\n'use strict';\n"+decl+js+"\n</script></body></html>"
 dest=out or project/'Echo-Tide.html'
 # Reproduce the original Windows single-file release on every platform.
 dest.write_bytes(html.replace('\n','\r\n').encode('utf-8'))
 return dest
if __name__=='__main__':print(build().name)
