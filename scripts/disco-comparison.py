"""Rebuild the homepage comparison with ffmpeg, Python 3 and the two local edits."""
import array,json,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=root/'public/assets/projects/rewind-fish'
out=root/'public/assets/generated/disco'
out.mkdir(exist_ok=True)
raw=src/'fish-man-unedited.mp4'
cut=src/'fish-man-disco-edit.mp4'
def run(*args):
 return subprocess.check_output(['ffmpeg','-loglevel','error','-y',*args])
run('-i',raw,'-i',cut,'-filter_complex','[0:v]scale=360:640[l];[1:v]scale=360:640[r];[l][r]hstack=inputs=2:shortest=1[v]','-map','[v]','-map','1:a','-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-g','24','-c:a','aac','-b:a','144k','-movflags','+faststart',out/'comparison.mp4')
run('-ss','10.25','-i',out/'comparison.mp4','-frames:v','1',out/'poster.webp')
samples=array.array('h',run('-i',cut,'-vn','-ac','1','-ar','8000','-f','s16le','-'))
bins=140
values=[sum(v*v for v in samples[i*len(samples)//bins:(i+1)*len(samples)//bins])**.5 for i in range(bins)]
(root/'src/data/disco-wave.json').write_text(json.dumps([round(100*v/max(values)) for v in values]))
