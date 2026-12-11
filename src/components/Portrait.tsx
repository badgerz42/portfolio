import { useEffect, useRef, useState } from 'react';
import { assetPath } from '../utils/assetPath';
import './portrait.css';

const vert = `#version 300 es
precision highp float;
in vec2 pixel;
in vec4 sampleData;
uniform float clock;
uniform vec4 view;
uniform float size;
out vec3 ink;
float hash(float n){return fract(sin(n)*43758.5453);}
void main(){
 vec2 uv=(pixel+.5)/185.;
 vec2 p=vec2(uv.x-.5,.54-uv.y);
 float r=hash(float(gl_VertexID)+1.), k=hash(float(gl_VertexID)*.37);
 float z=(sampleData.a-.76)*.68;
 float intro=1.-smoothstep(.0,.65,view.z-.32*r);
 float turn=view.x*.32, tilt=view.y*.2;
 float X=p.x*cos(turn)+z*sin(turn);
 z=z*cos(turn)-p.x*sin(turn);
 float Y=p.y*cos(tilt)+z*sin(tilt);
 float scan=view.w;
 float line=abs(uv.y-(scan*1.14-.06));
 float sweep=1.-smoothstep(.0,.09,line);
 float row=hash(floor(pixel.y/4.)+floor(clock*2.)*17.);
 float stripe=hash(pixel.y+floor(clock*7.));
 float edge=smoothstep(.22,.47,length(p));
 float face=1.-smoothstep(.19,.35,length((uv-vec2(.46,.51))*vec2(1.2,1.)));
 vec2 q=vec2(X,Y)*(1.+z*.23);
 q+=vec2(r-.5,k-.5)*(intro*1.7+.003+face*.006+edge*edge*.065*step(.83,k));
 q.x+=(row-.5)*(intro*.7+.006+.052*step(.85,row)+sweep*.06);
 q.x+=(stripe-.5)*.007;
 q.y-=intro*.25;
 float l=smoothstep(.15,.83,sampleData.r);
 float holes=step(.06+face*.035,k);
 vec3 base=mix(vec3(.045,.085,.075),vec3(.69,.78,.74),l);
 base*=mix(.78,1.,stripe)*(1.-.09*face);
 base=mix(base,vec3(.63,1.,.04),step(.974,r)*(.17+.75*edge));
 base+=vec3(.36,.63,.03)*sweep;
 ink=base*(1.-smoothstep(.78,.99,uv.y))*holes;
 if(holes==0.) q.x=3.;
 gl_Position=vec4(q*1.9,-z,1.);
 gl_PointSize=max(1.,size*(1.01+.22*l+.16*r-.3*intro));
}`;
const frag = `#version 300 es
precision mediump float;
in vec3 ink;out vec4 color;
void main(){if(distance(gl_PointCoord,vec2(.5))>.56)discard;color=vec4(ink,1.);}`;

export function Portrait() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState('loading');
  const overlay = useRef<SVGSVGElement>(null);
  const replay = useRef(() => {});
  useEffect(() => {
    const canvas = ref.current!,
      box = canvas.parentElement!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const abort = new AbortController();
    let visible = false,
      started = false,
      frame = 0,
      cleanup = () => {},
      wake = () => {};
    async function mount() {
      const res = await fetch(assetPath('assets/generated/trace-vm.bin'), {
        signal: abort.signal,
      });
      if (!res.ok) throw Error('Missing points');
      const data = new Uint8Array(await res.arrayBuffer());
      if (abort.signal.aborted) return;
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: false });
      if (!gl) {
        const ctx = canvas.getContext('2d')!;
        canvas.width = canvas.height = 370;
        for (let i = 0; i < data.length; i += 6) {
          if (i % 5 < 2) continue;
          ctx.fillStyle = 'rgba(177,208,190,' + data[i + 2] / 370 + ')';
          ctx.fillRect(
            data[i] * 2 + Math.sin(i) * 10,
            data[i + 1] * 2 + Math.cos(i) * 8,
            2,
            2,
          );
        }
        setPhase('locked');
        return;
      }
      const program = gl.createProgram()!;
      for (const [type, src] of [
        [gl.VERTEX_SHADER, vert],
        [gl.FRAGMENT_SHADER, frag],
      ] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program) || 'shader');
      gl.useProgram(program);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [name, count, start] of [
        ['pixel', 2, 0],
        ['sampleData', 4, 2],
      ] as const) {
        const a = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(
          a,
          count,
          gl.UNSIGNED_BYTE,
          start !== 0,
          6,
          start,
        );
      }
      const clock = gl.getUniformLocation(program, 'clock');
      const view = gl.getUniformLocation(program, 'view'),
        size = gl.getUniformLocation(program, 'size');
      gl.enable(gl.DEPTH_TEST);
      let x = 0,
        y = 0,
        tx = 0,
        ty = 0,
        elapsed = 0,
        last = 0;
      const mask = overlay.current!.querySelector<SVGGElement>('.trace-mask')!;
      const beam = overlay.current!.querySelector<SVGGElement>('.trace-beam')!;
      const frameBox =
        overlay.current!.querySelector<SVGGElement>('.trace-box')!;
      const lead =
        overlay.current!.querySelector<SVGPathElement>('.trace-lead')!;
      let current = '';
      replay.current = () => {
        elapsed = 0;
        last = 0;
        wake();
      };
      function draw(now: number) {
        frame = 0;
        if (!visible) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const smooth = reduced.matches ? 1 : 1 - Math.exp(-dt * 9);
        x += (tx - x) * smooth;
        y += (ty - y) * smooth;
        elapsed = reduced.matches ? 3 : elapsed + dt;
        const t = Math.min(1, elapsed * 1.46);
        const m = Math.min(1, Math.max(0, (elapsed - 0.52) / 1.82));
        const phase = m === 1 ? 'locked' : m > 0.43 ? 'match' : 'scan';
        if (current !== phase) {
          setPhase(phase);
          current = phase;
        }
        const dx = x * 7,
          dy = -y * 4;
        mask.setAttribute('transform', 'translate(' + dx + ' ' + dy + ')');
        const zoom = 1 + Math.max(0, 1 - m * 2.35) * 0.48;
        frameBox.setAttribute(
          'transform',
          'translate(94 81) scale(' + zoom + ') translate(-94 -81)',
        );
        beam.setAttribute('transform', 'translate(0 ' + (m * 194 - 10) + ')');
        lead.setAttribute(
          'd',
          'M' + (117 + dx) + ' ' + (94 + dy) + ' L139 119 V141 H50',
        );
        gl!.uniform1f(clock, elapsed);
        gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
        gl!.uniform4f(view, x, y, t, m);
        gl!.drawArrays(gl!.POINTS, 0, data.length / 6);
        if (
          (!reduced.matches &&
            (elapsed < 2.4 ||
              (box.matches(':hover') &&
                matchMedia('(hover:hover)').matches))) ||
          Math.abs(tx - x) + Math.abs(ty - y) > 0.001
        )
          wake();
      }
      wake = () => {
        if (!frame && visible) frame = requestAnimationFrame(draw);
      };
      const resize = new ResizeObserver(() => {
        canvas.width = canvas.height = Math.round(
          canvas.clientWidth * Math.min(devicePixelRatio * 1.5, 2.5),
        );
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform1f(size, canvas.width / 196);
        wake();
      });
      resize.observe(canvas);
      const reset = () => {
        tx = ty = 0;
        wake();
      };
      box.addEventListener(
        'pointermove',
        (e) => {
          if (reduced.matches) return;
          const rect = canvas.getBoundingClientRect();
          tx = (2 * (e.clientX - rect.left)) / rect.width - 1;
          ty = 1 - (2 * (e.clientY - rect.top)) / rect.height;
          wake();
        },
        { signal: abort.signal },
      );
      box.addEventListener('pointerleave', reset, { signal: abort.signal });

      cleanup = () => {
        resize.disconnect();
        gl.deleteBuffer(buffer);

        gl.deleteProgram(program);
      };
      wake();
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.4;
        if (visible && !started) {
          started = true;
          mount().catch((e) => {
            if (!abort.signal.aborted) console.warn(e);
          });
        }
        if (visible) wake();
      },
      { threshold: [0, 0.4] },
    );
    observer.observe(box);
    return () => {
      abort.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      cleanup();
    };
  }, []);
  return (
    <div className="portrait">
      <button
        type="button"
        data-phase={phase}
        disabled={phase === 'loading'}
        aria-label="Replay identification scan of Vlad Maftei"
        onClick={() => replay.current()}
      >
        <canvas ref={ref} aria-hidden="true" />
        <svg
          ref={overlay}
          className="trace-ui"
          viewBox="0 0 185 185"
          aria-hidden="true"
        >
          <g className="trace-mask">
            <g
              className="trace-box"
              fill="none"
              stroke="currentColor"
              strokeWidth=".8"
            >
              <path d="M32 73V64H43 M136 64H147V73 M32 93V102H43 M147 93V102H136" />
              <path strokeWidth=".4" d="M28 83H36M143 83H151" />
            </g>
          </g>
          <g className="trace-beam" stroke="currentColor" strokeWidth=".55">
            <path d="M9 0H176" />
            <path d="M9 0H15M170 0H176" strokeWidth="1.2" />
          </g>
          <path
            className="trace-lead"
            stroke="currentColor"
            strokeWidth=".45"
            fill="none"
          />
        </svg>
        <span className="trace-id" aria-live="polite">
          {phase === 'locked' ? (
            <>
              <small>✓ Identified</small>
              <strong>Vlad Maftei</strong>
            </>
          ) : phase === 'match' ? (
            'Frame lock'
          ) : (
            'Tracing…'
          )}
        </span>
        <span className="portrait-data">VM_01 &nbsp; / &nbsp; 18,772 PTS</span>
        <span className="portrait-switch">↻ Rescan</span>
      </button>
    </div>
  );
}
