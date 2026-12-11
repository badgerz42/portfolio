import { useEffect, useRef } from 'react';

// Both outlines share a 48-unit grid. Sample the ink, including the cutouts.
const mark =
  'M17.8 10.1 Q18.7 5.3 22 4.1 Q26 2.8 26.4 .3 Q27.9 6.1 24 5 Q20.5 4 18.7 10 L20 9.7 Q27.3 2.8 33.5 5 Q40 7.1 43 3.1 Q40.8 9.7 36.6 9.6 C32 9.5 34 3.4 23.2 9.2 Q33 8.6 39.4 15.8 Q45 14.5 46.3 19.5 L47.7 34 Q48 38 44 39 L38.7 20 C28.4 5 7 11 5.6 28.5 L9.5 45 Q3 46 2 41 L.5 32 Q.2 29 3 27 Q5 14 17.8 10.1Z M8.7 29.2 L21.5 30.1 L23 33.6 L9.6 35Z M24.2 29.5 L32.8 19.7 L36.3 24 L25 33Z M24.1 38.6 Q28 37.5 32.5 33.3 L34 41.3 L24.6 42Z ';
const rabbit =
  'M15 22L9 6L10 2L15 4L21 15L22 20H26L31 7L37 3L38 8L32 22L38 28V36L30 43H18L10 36V28Z M15 28L21 30V34H17Z M33 28L27 30V34H31Z M21 37H27L24 40Z';

function sample(shape: string) {
  const ctx = document.createElement('canvas').getContext('2d')!;
  const path = new Path2D(shape);
  const pts: number[][] = [];
  for (let y = 0.4; y < 48; y += 0.8)
    for (let x = 0.4; x < 48; x += 0.8)
      if (ctx.isPointInPath(path, x, y, 'evenodd')) pts.push([x, y]);
  return pts;
}

const vertex = `
attribute vec4 shapes;
attribute float seed;
uniform vec4 state;
uniform float scale, pulse;
varying vec3 tint;
void main(){
 float t=state.x, f=smoothstep(.15*seed,.82+.18*seed,state.y);
 float burst=4.*f*(1.-f);
 vec2 p=mix(shapes.xy,shapes.zw,f);
 float cup=step(15.,abs(p.x-24.))*step(16.,p.y)*(1.-f);
 p.x+=sign(p.x-24.)*cup*pulse*1.1;
 p.x+=step(p.y,8.)*sin(t*3.+p.x*.23)*.45;
 float z=sin(seed*87.+t*1.7);
 p+=vec2(state.z,state.w)*(z*.23+(p.y-24.)*.065);
 p+=vec2(cos(seed*39.+t)*9.,z*6.)*burst;
 p.x+=step(.93,sin(floor(p.y*.5)+t*3.))*z*.43;
 float ray=pow(max(0.,cos(p.x*.11+p.y*.06-t*1.8)),12.);
 tint=mix(vec3(.63,.98,.01),vec3(.94,1.,.79),ray*.84);
 if(seed>.83 && burst>.12) tint=vec3(.22,.91,1.);
 float face=step(8.,p.x)*step(p.x,36.5)*step(19.5,p.y);
 tint=mix(tint,vec3(.95,1.,.92),max(face,cup*pulse)*(1.-f));
 tint*=.94+.06*z;
 gl_Position=vec4((p/24.-1.)*vec2(1.,-1.),0.,1.);
 gl_PointSize=scale*(1.14+.09*z);
}`;

export function Signature() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      link = canvas.closest('a')!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
    if (!gl) return;
    const program = gl.createProgram()!;
    function attach(type: number, source: string) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      gl!.attachShader(program, shader);
      gl!.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, vertex);
    attach(
      gl.FRAGMENT_SHADER,
      'precision mediump float; varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}',
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }
    gl.useProgram(program);
    const a = sample(mark),
      b = sample(rabbit),
      n = Math.max(a.length, b.length);
    const data = new Float32Array(n * 5);
    for (let i = 0; i < n; i++)
      data.set(
        [
          ...a[Math.floor((i * a.length) / n)],
          ...b[Math.floor((i * b.length) / n)],
          (i * 0.618034) % 1,
        ],
        i * 5,
      );
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (const [name, size, offset] of [
      ['shapes', 4, 0],
      ['seed', 1, 16],
    ] as const) {
      const attr = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, size, gl.FLOAT, false, 20, offset);
    }
    const state = gl.getUniformLocation(program, 'state');
    gl.uniform1f(gl.getUniformLocation(program, 'scale'), canvas.width / 48);
    const pulse = gl.getUniformLocation(program, 'pulse');
    let beat = -1000;
    const kick = () => {
      beat = performance.now();
    };
    window.addEventListener('vm-sound', kick);
    let x = 0,
      y = 0,
      f = 0,
      last = -100,
      id = 0;
    const start = performance.now();
    function draw(now: number) {
      if (now - last >= 40 || motion.matches) {
        const t = (now - start) / 1000;
        const debug = document.documentElement.classList.contains("diagnostic");
        const show = (debug && t % 7 > 5.7) || link.matches(':hover,:focus-visible') || t % 26 > 24;
        f = motion.matches
          ? 0
          : Math.min(
              1,
              Math.max(
                0,
                f + ((show ? 1 : -1) * Math.min(60, now - last)) / 510,
              ),
            );
        last = now;
        gl!.clear(gl!.COLOR_BUFFER_BIT);
        gl!.uniform1f(
          pulse,
          motion.matches ? 0 : Math.exp(-Math.max(0, now - beat) / 115),
        );
        gl!.uniform4f(
          state,
          t,
          f,
          motion.matches ? 0 : x + (debug ? Math.sin(t*21)*.65 : 0),
          motion.matches ? 0 : y,
        );
        gl!.drawArrays(gl!.POINTS, 0, n);
      }
      if (!motion.matches) id = requestAnimationFrame(draw);
    }
    const move = (e: PointerEvent) => {
      x = (e.clientX / innerWidth) * 2 - 1;
      y = (e.clientY / innerHeight) * 2 - 1;
    };
    const restart = () => {
      cancelAnimationFrame(id);
      draw(performance.now());
    };
    const lost = () => {
      canvas.hidden = true;
      cancelAnimationFrame(id);
    };
    window.addEventListener('pointermove', move);
    motion.addEventListener('change', restart);
    canvas.addEventListener('webglcontextlost', lost);
    restart();
    canvas.hidden = false;
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('vm-sound', kick);
      window.removeEventListener('pointermove', move);
      motion.removeEventListener('change', restart);
      canvas.removeEventListener('webglcontextlost', lost);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);
  return (
    <div aria-hidden="true" className="vm-signature">
      <canvas hidden ref={ref} width="144" height="144" />
      <svg viewBox="0 0 48 48">
        <path d={mark} fill="currentColor" />
      </svg>
    </div>
  );
}
