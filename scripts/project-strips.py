"""Generate seek thumbnails and time references from local project movies."""
from pathlib import Path
import cv2 as cv,numpy as np,json
root=Path(__file__).resolve().parents[1]
dst=root/'public/assets/generated/strips'
dst.mkdir(exist_ok=True)
data={}
for item in json.loads((root/'content/manual-projects.json').read_text()):
 for video in item.get('videos',[]):
  name=video['url']
  if not name.startswith('assets/'):continue
  cap=cv.VideoCapture(str(root/'public'/name))
  fps=cap.get(cv.CAP_PROP_FPS); n=int(cap.get(cv.CAP_PROP_FRAME_COUNT))
  seq=[]; strip=[]
  for i in range(12):
   best=-1
   for f in [int((i+a)*n/12) for a in (.25,.51,.76)]:
    cap.set(1,f);ok,im=cap.read()
    if not ok:continue
    h,w=im.shape[:2]; r=max(204/w,120/h)
    img=cv.resize(im,None,fx=r,fy=r,interpolation=cv.INTER_AREA)
    h,w=img.shape[:2]
    crop=img[max(0,round(h*.43)-60):max(0,round(h*.43)-60)+120,w//2-102:w//2+102]
    score=crop.std()+np.minimum(crop.mean(),65)*.4
    if score>best:best=score;thumb=crop;frame=f
   strip.append(thumb);seq.append(frame)
  file=Path(name).stem+'.webp'
  cv.imwrite(str(dst/file),np.hstack(strip),[cv.IMWRITE_WEBP_QUALITY,87])
  data[name]=dict(src='assets/generated/strips/'+file,frames=seq,width=int(cap.get(3)),height=int(cap.get(4)),fps=round(fps,4),total=n)
  cap.release()
(root/'src/data/filmstrips.json').write_text(json.dumps(data,indent=2))
