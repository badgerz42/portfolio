// One shared GPU context. No frame processing while the original footage is unobstructed.
const vert = `#version 300 es
out vec2 uv;
void main(){
 vec2 a=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 uv=vec2(a.x,1.-a.y);
 gl_Position=vec4(2.*a-1.,0.,1.);
}`;
const frag = `#version 300 es
precision highp float;
uniform sampler2D image,atlas;
uniform vec2 res,crop,mouse;
uniform float glitch,letters,sortPower;
in vec2 uv;
out vec4 color;
float noise(float n){return fract(sin(n*43.64)*3412.234);}
float light(vec3 c){return dot(c,vec3(.29,.57,.14));}
vec3 src(vec2 p){return texture(image,(p-.5)*crop+.5).rgb;}
void main(){
 vec2 pix=uv*res;
 float n=noise(floor(pix.y/11.)+floor(glitch*9.));
 vec2 p=uv+vec2(glitch*step(.61,n)*(.5-n)*.115,0);
 vec3 c=src(p);
 if(glitch>0.){
 c.r=src(p+vec2(glitch*.012,0)).r;
 c.b=src(p-vec2(glitch*.01,0)).b;
 }
 float falloff=1.-smoothstep(.0,.24,length((uv-mouse)*res/res.y));
 if(sortPower*falloff>.01){
 // Sort short horizontal runs by luminance. Every pixel selects its actual rank.
 vec3 values[12];
 float pitch=2.+floor(noise(floor(pix.y/4.))*4.);
 float start=floor(pix.x/(12.*pitch))*12.*pitch;
 float offset=mod(pix.x,pitch);
 for(int i=0;i<12;i++){
 vec3 v=src(vec2((start+float(i)*pitch+offset)/res.x,p.y));
 for(int j=0;j<12;j++){
 if(j>=i)break;
 vec3 other=values[j];
 if(light(v)<light(other)){values[j]=v;v=other;}
 }
 values[i]=v;
 }
 c=mix(c,values[clamp(int((pix.x-start)/pitch),0,11)],sortPower*falloff);
 }
 if(letters>0.){
 vec2 cell=res.x<650.?vec2(5.,8.):vec2(7.,11.);
 vec2 id=floor(pix/cell);
 vec3 mean=src((id+.5)*cell/res);
 float l=clamp(pow(light(mean),.76),0.,.999);
 float glyph=floor(l*16.);
 float ink=texture(atlas,(vec2(glyph,0)+fract(pix/cell))/vec2(16.,1.)).r;
 vec3 tint=mix(vec3(.32,.68,.65),vec3(.69,1.,.04),smoothstep(.1,.55,l));
 tint=mix(tint,vec3(.94,1.,.86),smoothstep(.6,.9,l));
 vec3 text=vec3(.005,.019,.016)+mean*.11+ink*tint*(.48+l*.83);
 c=mix(c,text,smoothstep(.0,.21,letters*1.25-noise(id.y+id.x*.28)*.24));
 }
 color=vec4(c,1.);
}`;
function create() {
  const surface = document.createElement('canvas');
  const gl = surface.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
  });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const loc = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    res: loc('res'),
    crop: loc('crop'),
    mouse: loc('mouse'),
    glitch: loc('glitch'),
    letters: loc('letters'),
    sortPower: loc('sortPower'),
  };
  const glyphs = document.createElement('canvas');
  glyphs.width = 256;
  glyphs.height = 24;
  const ink = glyphs.getContext('2d')!;
  ink.fillStyle = 'white';
  ink.font = 'bold 22px monospace';
  ink.textAlign = 'center';
  Array.from(' .:;-+x=*!X8%#@█').forEach((ch, i) =>
    ink.fillText(ch, i * 16 + 8, 19),
  );
  for (const index of [1, 0]) {
    gl.activeTexture(gl.TEXTURE0 + index);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    if (index === 1)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        glyphs,
      );
  }
  gl.uniform1i(loc('atlas'), 1);
  return (
    ctx: CanvasRenderingContext2D,
    src: HTMLVideoElement | HTMLImageElement,
    glitch: number,
    letters: number,
    x: number,
    y: number,
    sort: number,
  ) => {
    const { width: w, height: h } = ctx.canvas;
    if (gl.isContextLost()) return false;
    if (surface.width !== w || surface.height !== h) {
      surface.width = w;
      surface.height = h;
      gl.viewport(0, 0, w, h);
    }
    const ratio =
      (src instanceof HTMLVideoElement
        ? src.videoWidth / src.videoHeight
        : src.naturalWidth / src.naturalHeight) /
      (w / h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.uniform2f(u.res, w, h);
    gl.uniform2f(u.crop, Math.min(1, 1 / ratio), Math.min(1, ratio));
    gl.uniform2f(u.mouse, x, y);
    gl.uniform1f(u.glitch, glitch);
    gl.uniform1f(u.letters, letters);
    gl.uniform1f(u.sortPower, sort);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.drawImage(surface, 0, 0);
    return true;
  };
}
let renderer: ReturnType<typeof create> | undefined;
export function signal(
  ctx: CanvasRenderingContext2D,
  src: HTMLVideoElement | HTMLImageElement,
  glitch = 0,
  letters = 0,
  x = -1,
  y = -1,
  sort = 0,
) {
  if (renderer === undefined) renderer = create();
  if (renderer?.(ctx, src, glitch, letters, x, y, sort)) return;
  const { width: w, height: h } = ctx.canvas;
  ctx.drawImage(src, 0, 0, w, h);
  if (letters > 0.25) {
    const temp = document.createElement('canvas');
    temp.width = Math.ceil(w / 8);
    temp.height = Math.ceil(h / 12);
    const mini = temp.getContext('2d')!;
    mini.drawImage(src, 0, 0, temp.width, temp.height);
    const pixels = mini.getImageData(0, 0, temp.width, temp.height).data;
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, w, h);
    ctx.font = '12px monospace';
    ctx.fillStyle = '#b9ff56';
    for (let i = 0; i < pixels.length; i += 4)
      ctx.fillText(
        ' .:-+x%@'[pixels[i + 1] >> 5],
        ((i / 4) % temp.width) * 8,
        12 + Math.floor(i / 4 / temp.width) * 12,
      );
  }
}
