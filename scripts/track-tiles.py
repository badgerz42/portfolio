"""Generate optical-flow tracks for the featured work loops. Requires OpenCV and numpy."""
from pathlib import Path
import cv2 as cv, numpy as np, json
root=Path(__file__).resolve().parents[1]
# Landmarks in 192x108 preview space. Reseed at shot changes.
seeds={
'rewind-fish':[(0,55,64),(1.2,54,60),(2.55,42,76),(3.36,45,79)],
'biotechglitch-neopop':[(0,91,47),(.9,97,68),(1.8,94,63),(2.48,100,54),(3.5,102,57)],
'polar-bear-walk':[(0,84,29),(2.3,83,31)],
'dark-forest':[(0,78,67),(1.6,64,69),(2.45,62,69)],
'f1r-live-video':[(0,73,55),(1.45,90,52),(2.65,87,46),(3.45,81,48)],
'night-of-the-living-dead-ltx-contest':[(0,55,64),(1.75,92,55)],
'fugi-visualizer':[(0,78,33),(1.15,78,38),(2.34,93,47),(3.5,101,44)],
'cat-walkman':[(0,125,63)],
'daft-punk-cover-art':[(0,100,58)],
'trips':[(0,89,29),(.9,86,29),(2.48,91,41),(3.48,100,35)],
'tavi-medical-animation':[(0,89,52)]}
out={}
for slug,marks in seeds.items():
 v=cv.VideoCapture(str(root/'public/assets/generated/loops'/(slug+'.mp4')))
 fps=v.get(cv.CAP_PROP_FPS)
 seq=[];i=0
 while True:
  ok,img=v.read()
  if not ok:break
  i+=1
  if (i-1)/fps+1e-4<len(seq)/12:continue
  gray=cv.cvtColor(cv.resize(img,(384,216)),cv.COLOR_BGR2GRAY)
  if marks and len(seq)/12>=marks[0][0]:
   _,x,y=marks.pop(0)
   pt=np.array([[x*2,y*2]],np.float32)
  else:
   nxt,status,err=cv.calcOpticalFlowPyrLK(prev,gray,pt,None,winSize=(23,23),maxLevel=2)
   if status[0,0] and err[0,0]<32 and np.linalg.norm(nxt-pt)<32:pt=nxt
  seq.append(pt[0].round().astype(int).tolist());prev=gray
 v.release()
 out[slug]=seq
 print(slug,len(seq),seq[::12])
(root/'src/data/tile-tracks.json').write_text(json.dumps(out,separators=(',',':')))
