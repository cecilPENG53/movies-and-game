from build import project,src,build
from pathlib import Path
import json,zipfile
def stamp(s):
 v=int(round(s*1000))
 return f'00:{v//60000:02d}:{v//1000%60:02d},{v%1000:03d}'
def pack():
 subs=json.loads((src/'subs.json').read_text(encoding='utf8'))
 srt=project/'Echo-Tide.zh.srt'
 srt.write_text('\n\n'.join(f'{i+1}\n{stamp(a)} --> {stamp(b)}\n{txt}' for i,(a,b,txt) in enumerate(subs))+'\n',encoding='utf-8-sig')
 files=[build(),srt]
 readme=project/'README.md'
 if not readme.is_file() and project.name=='src-project':
  readme=project.parent/'README.md'
 files += [f for f in src.rglob('*') if f.is_file() and '__pycache__' not in f.parts]
 files += [project/'checks'/n for n in ('offline.json','verification.json','cover.jpg','flight.jpg','complete.jpg','board0.jpg','board1.jpg','board2.jpg','demo.jpg') if (project/'checks'/n).exists()]
 dest=project/'Echo-Tide-Project.zip'
 with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  if readme.is_file() and '回声海' in readme.read_text(encoding='utf-8-sig')[:100]:
   z.write(readme,arcname='Echo-Tide/README.md')
  for f in files:z.write(f,arcname='Echo-Tide/'+f.relative_to(project).as_posix())
 with zipfile.ZipFile(dest) as z:
  assert z.testzip() is None and z.read('Echo-Tide/Echo-Tide.html')==files[0].read_bytes()
  print(len(z.namelist()),'files,',dest.stat().st_size,'bytes')
if __name__=='__main__':pack()
