# coding: utf-8
import json,subprocess,pathlib,concurrent.futures,time
p=pathlib.Path('src/voices')
p.mkdir(exist_ok=True)
lines=[
(3.5,'地球失联以后，我们学会了听海。',0,-21,-11),
(11,'四十七年，只有潮声。',0,-24,-11),
(18,'直到昨晚，海底传来一段求救信号。',0,-17,-11),
(26,'我把它放慢了八倍。',0,-21,-11),
(32,'七号，收到请回答。',1,-13,-11),
(38.6,'那是我的声音。',0,-25,-12),
(44,'可它的发送时间……',0,-22,-11),
(48.1,'是明天。',0,-27,-10),
(55.4,'信号的源头，在那座沉入海里的城。',0,-14,-11),
(64,'正在恢复，最后一段录音。',2,-8,1),
(71.5,'如果你听到这里，说明我又失败了。',1,-13,-11),
(78.3,'无论听见谁的声音，',1,-17,-11),
(81.6,'都别开门。',1,-21,-11),
(97,'小满？',3,-22,-20),
(100,'饭要凉了，快回家。',3,-25,-19),
(105.1,'妈？',0,-30,-10),
(116.1,'七号，收到吗？',1,-17,-11)
]
def voice(tup):
 i,(t,x,kind,r,hz)=tup
 dst=p/f'{i:02}.mp3'
 v=['Xiaoxiao','Xiaoxiao','Yunxi','Xiaoyi'][kind]
 for retry in range(3):
  if dst.exists() and dst.stat().st_size>1000: return
  cmd=['python','-m','edge_tts','--voice','zh-CN-'+v+'Neural','--text',x,'--rate='+str(r)+'%','--pitch='+format(hz,'+d')+'Hz','--write-media',str(dst)]
  try:subprocess.run(cmd,timeout=40,check=True)
  except Exception as e:print(i,e);time.sleep(1)
if __name__=='__main__':
 with concurrent.futures.ThreadPoolExecutor(4) as pool:list(pool.map(voice,enumerate(lines)))
 for i,l in enumerate(lines):
  print(i,subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(p/f'{i:02}.mp3')],text=True).strip())
