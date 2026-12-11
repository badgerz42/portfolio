"""Rebuild sparse 24fps reel tracks. pip install opencv-python-headless numpy"""
from pathlib import Path
import cv2 as cv,numpy as np,json
root=Path(__file__).resolve().parents[1]
v=cv.VideoCapture(str(root/'public/assets/generated/reel/reel-doodle-720.mp4'))
# Seeds on 480x270 image. Track landmarks outwards from a well-exposed frame.
shots=[
 (.99,1.75,2.38,'DISCO / BASS',[(235,118),(206,102),(267,102),(244,137),(219,173),(261,158)]),
 (3.85,4.75,6.27,'URSUS MARITIMUS',[(211,88),(192,95),(214,83),(239,72),(237,113)]),
 (6.88,7.42,8.48,'F1R / POINT CLOUD',[(231,143),(200,113),(263,120),(228,158),(254,168)]),
 (12.27,12.5,12.85,'IRIS',[(255,139),(187,135),(249,65),(322,139),(262,208)]),
 (15.16,15.46,15.83,'CG / LIGHTS',[(313,165),(294,159),(349,156),(336,191)]),
 (16.32,17.33,18.89,'TRAVELLER',[(179,157),(179,144),(159,172),(183,191),(158,188)]),
 (26.18,26.5,26.92,'NEOPOP',[(236,146),(205,121),(268,121),(237,169),(239,184)]),
 (29.16,29.42,29.77,'MIRROR BALL',[(231,150),(215,145),(244,138),(211,166)]),
 (33.4,34.33,35.28,'WALKMAN',[(327,154),(286,142),(345,127),(391,169),(321,203)]),
 (39.82,40.5,42.23,'F1R / VISUALIZER',[(236,94),(182,83),(293,91),(231,118),(232,159)])]
out=[]
for start,t,end,name,marks in shots:
 a,b,c=[round(f*24) for f in (start,t,end)]
 v.set(1,a)
 frames=[cv.cvtColor(cv.resize(v.read()[1],(960,540)),cv.COLOR_BGR2GRAY) for _ in range(c-a+1)]
 values={b:np.array(marks,np.float32)*2}
 for sign in (-1,1):
  for i in range(b+sign,a-1 if sign==-1 else c+1,sign):
   before,after=frames[i-sign-a],frames[i-a]
   pt=values[i-sign]
   q,st,_=cv.calcOpticalFlowPyrLK(before,after,pt,None,winSize=(35,35),maxLevel=2)
   back,_,_=cv.calcOpticalFlowPyrLK(after,before,q,None,winSize=(35,35),maxLevel=2)
   good=(np.linalg.norm(back-pt,axis=1)<4)&(np.linalg.norm(q-pt,axis=1)<54)&(st[:,0]>0)
   speed=np.median((q-pt)[good],axis=0) if good.any() else np.zeros(2)
   q[~good]=pt[~good]+speed
   values[i]=q
 seq=np.array([values[i] for i in range(a,c+1)])/2
 print(name,seq[[0,-1],0].round())
 out.append(dict(first=a,label=name,points=seq.round(1).astype(float).round(1).tolist()))
(root/'src/data/reel-tracks.json').write_text(json.dumps(out,separators=(',',':')))
