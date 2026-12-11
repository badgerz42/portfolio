"""Run locally with opencv-python-headless, numpy, onnxruntime.
Pass path to https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model_quantized.onnx
"""
import sys,cv2 as cv,numpy as np,onnxruntime as rt
from pathlib import Path
src=Path(__file__).resolve().parents[1]/'public/assets/generated'
dst=src/'depth'
dst.mkdir(exist_ok=True)
o=rt.SessionOptions()
o.intra_op_num_threads=4
net=rt.InferenceSession(sys.argv[1],sess_options=o)
for f in (src/'thumbs').glob('*-640.webp'):
 im=cv.imread(str(f))
 x=cv.resize(im,(518,294))[:,:,::-1]/255.
 x=(x-[.485,.456,.406])/[.229,.224,.225]
 d=net.run(None,{net.get_inputs()[0].name:x.transpose(2,0,1)[None].astype('float32')})[0].squeeze()
 lo,hi=np.percentile(d,[1,99])
 z=np.clip((d-lo)/max(.0001,hi-lo),0,1)
 cv.imwrite(str(dst/(f.stem[:-4]+'.webp')),(z*255).astype('uint8'),[cv.IMWRITE_WEBP_QUALITY,90])
