"""Measure bass, mids and treble at 12 Hz from the two final mixes. Requires numpy and ffmpeg."""
import json, subprocess
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parents[1]
for name,source in [('disco','rewind-fish/rewind-final'),('f1r','f1r-live-video/f1r-live-final')]:
    raw=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(root/'public/assets/projects'/(source+'.mp4')),'-vn','-ac','1','-ar','24000','-f','f32le','-'])
    samples=np.frombuffer(raw,dtype='<f4')
    windows=np.pad(samples,(1000,2000))
    windows=np.lib.stride_tricks.sliding_window_view(windows,2000)[::2000]
    spectrum=np.abs(np.fft.rfft(windows*np.hanning(2000),axis=1))
    levels=[]
    for lo,hi in [(3,15),(15,170),(170,900)]:
        power=np.linalg.norm(spectrum[:,lo:hi],axis=1)
        levels.append(np.clip(np.round(100*(power/np.percentile(power,98))**.72),0,100).astype(int))
    (root/'public/assets/generated'/(name+'-bands.json')).write_text(json.dumps(np.stack(levels,axis=1).tolist(),separators=(',',':')))
