import { useEffect, useRef, useState } from 'react';
import { assetPath } from '../utils/assetPath';

// Project an estimated relative depth map onto the matching 16:9 cover.
// Camera travel is deliberately limited: these are single-view samples.
const vertex = `#version 300 es
precision highp float;
uniform sampler2D rgb, depthMap;
uniform vec2 grid, turn, screen;
uniform float size;
out vec3 ink;
void main(){
 float id=float(gl_VertexID);
 vec2 uv=(vec2(mod(id,grid.x),floor(id/grid.x))+.5)/grid;
 float z=texture(depthMap,uv).r-.5;
 vec3 p=vec3((uv-.5)*vec2(1.77778,-1.),z*.68);
 float a=turn.x,b=turn.y;
 p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
 p.yz=mat2(cos(b),-sin(b),sin(b),cos(b))*p.yz;
 float aspect=screen.x/screen.y;
 float scale=min(1.,aspect/1.61);
 float perspective=1./(1.-p.z*.27);
 gl_Position=vec4(p.xy*vec2(1./aspect,1.)*scale*1.86*perspective,-p.z*.66,1.);
 gl_PointSize=size*perspective;
 ink=texture(rgb,uv).rgb*1.29+vec3(.025,.055,.05);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 ink;
out vec4 color;
void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;color=vec4(ink,1.);}
`;
export function PointStudy({ slug }: { slug: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [status, report] = useState('Sampling cover…');
  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) {
      report('WebGL 2 unavailable · showing cover');
      return;
    }
    let stopped = false,
      frame = 0,
      ready = false;
    const program = gl.createProgram()!;
    for (const [kind, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      report('Point view unavailable');
      gl.deleteProgram(program);
      return;
    }
    gl.useProgram(program);
    const loc = (name: string) => gl.getUniformLocation(program, name);
    const grid = loc('grid'),
      angle = loc('turn'),
      screen = loc('screen'),
      size = loc('size');
    const textures: WebGLTexture[] = [];
    let x = -0.23,
      y = 0.08,
      dx = 0,
      dy = 0,
      grab = false;
    const render = () => {
      frame = 0;
      if (stopped || !ready) return;
      const w = canvas.width,
        h = canvas.height;
      const cols = Math.floor(Math.min(w, h * 1.78, 1540) / 2.15),
        rows = Math.ceil(cols / 1.77778);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0.006, 0.013, 0.014, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.uniform2f(grid, cols, rows);
      gl.uniform2f(angle, x, y);
      gl.uniform2f(screen, w, h);
      gl.uniform1f(size, Math.max(1.65, (Math.min(w, h * 1.78) / cols) * 0.86));
      gl.drawArrays(gl.POINTS, 0, cols * rows);
      canvas.style.opacity = '1';
    };
    const draw = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    const resize = new ResizeObserver(() => {
      const d = Math.min(2, devicePixelRatio);
      canvas.width = Math.max(2, Math.round(canvas.clientWidth * d));
      canvas.height = Math.round(canvas.clientHeight * d);
      draw();
    });
    resize.observe(canvas);
    const urls = ['thumbs/' + slug + '-1280.webp', 'depth/' + slug + '.webp'];
    Promise.all(
      urls.map(async (path) => {
        const image = new Image();
        image.src = assetPath('assets/generated/' + path);
        await image.decode();
        return image;
      }),
    )
      .then((images) => {
        if (stopped) return;
        images.forEach((image, i) => {
          const tex = gl.createTexture()!;
          textures.push(tex);
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            image,
          );
          gl.uniform1i(loc(i ? 'depthMap' : 'rgb'), i);
        });
        ready = true;
        report('Estimated depth · drag to rotate');
        draw();
      })
      .catch(() => {
        if (!stopped) report('Point view unavailable');
      });
    const rotate = (a: number, b: number) => {
      x = Math.max(-0.95, Math.min(0.95, x + a));
      y = Math.max(-0.58, Math.min(0.58, y + b));
      draw();
    };
    canvas.onpointerdown = (e) => {
      grab = true;
      dx = e.clientX;
      dy = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onlostpointercapture = () => {
      grab = false;
    };
    canvas.onpointermove = (e) => {
      if (!grab) return;
      rotate(
        ((e.clientX - dx) * 2.3) / canvas.clientWidth,
        ((dy - e.clientY) * 1.6) / canvas.clientHeight,
      );
      dx = e.clientX;
      dy = e.clientY;
    };
    canvas.onkeydown = (e) => {
      if (!e.key.startsWith('Arrow')) return;
      e.preventDefault();
      rotate(
        e.key === 'ArrowRight' ? 0.09 : e.key === 'ArrowLeft' ? -0.09 : 0,
        e.key === 'ArrowUp' ? 0.09 : e.key === 'ArrowDown' ? -0.09 : 0,
      );
    };
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteProgram(program);
    };
  }, [slug]);
  return (
    <>
      <canvas
        className="point-study"
        ref={ref}
        tabIndex={0}
        aria-label="Rotate the depth study with arrow keys or drag"
      />
      <span className="point-hint">{status}</span>
    </>
  );
}
