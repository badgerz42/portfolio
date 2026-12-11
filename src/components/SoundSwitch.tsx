import { useEffect, useRef, useState } from 'react';

const key = 'vm-interface-sound';
const enabled = () => sessionStorage.getItem(key) === 'on';

// Short synthesized transients. No audio files or context until opted in.
function instrument() {
  const ctx = new AudioContext();
  const grain = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * 0.036),
    ctx.sampleRate,
  );
  const samples = grain.getChannelData(0);
  for (let i = 0; i < samples.length; i++)
    samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / samples.length, 3);
  let last = -1;
  function play(kind: string, pan = 0) {
    if (
      document.hidden ||
      Array.from(document.querySelectorAll('video,audio')).some(
        (el) =>
          el instanceof HTMLMediaElement &&
          !el.paused &&
          !el.muted &&
          el.volume,
      )
    )
      return;
    const now = ctx.currentTime;
    if (now - last < (kind === 'hover' ? 0.115 : 0.035)) return;
    last = now;
    window.dispatchEvent(new Event('vm-sound'));
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = pan * 0.46;
    stereo.connect(ctx.destination);
    function note(
      hz: number,
      end: number,
      vol: number,
      length: number,
      offset = 0,
    ) {
      const t = now + offset,
        osc = ctx.createOscillator(),
        env = ctx.createGain();
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(end, t + length);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(vol, t + 0.002);
      env.gain.exponentialRampToValueAtTime(0.00001, t + length);
      osc.connect(env).connect(stereo);
      osc.start(t);
      osc.stop(t + length);
    }
    const noise = ctx.createBufferSource(),
      bp = ctx.createBiquadFilter(),
      amp = ctx.createGain();
    noise.buffer = grain;
    bp.type = 'bandpass';
    bp.frequency.value = kind === 'hover' ? 4600 : 2600;
    amp.gain.value = kind === 'hover' ? 0.022 : 0.06;
    noise.connect(bp).connect(amp).connect(stereo);
    noise.start(now);
    switch (kind) {
      case 'hover':
        note(1568, 1175, 0.012, 0.026);
        break;
      case 'wake':
        note(392, 392, 0.063, 0.17);
        note(784, 784, 0.035, 0.18, 0.056);
        note(1175, 1175, 0.019, 0.19, 0.09);
        break;
      case 'debug':
        note(196, 98, 0.085, 0.14);
        note(1568, 784, 0.026, 0.057, 0.024);
        note(1175, 1175, 0.02, 0.08, 0.063);
        break;
      case 'frame':
        note(660 + pan * 144, 330, 0.036, 0.044);
        break;
      case 'rabbit':
        [784, 1175, 1568].forEach((hz, i) =>
          note(hz, hz * 0.99, 0.03, 0.106, i * 0.047),
        );
        break;
      default:
        note(420, 112, 0.065, 0.074);
        note(1175, 784, 0.018, 0.036);
    }
  }
  return { ctx, play };
}

export function SoundSwitch() {
  const [on, set] = useState(enabled);
  const synth = useRef<ReturnType<typeof instrument> | null>(null);
  function unlock() {
    const audio = (synth.current ??= instrument());
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    return audio;
  }
  function silence() {
    const audio = synth.current;
    synth.current = null;
    if (audio) void audio.ctx.close();
  }
  useEffect(() => {
    // Re-read the tab preference when returning via browser history.
    const restore = () => set(enabled());
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('pageshow', restore);
      silence();
    };
  }, []);
  useEffect(() => {
    if (!on) {
      silence();
      return;
    }
    const click = (e: MouseEvent) => {
      const target = (e.target as Element).closest('button,a,summary');
      if (!target || target.closest('.sound-switch')) return;
      const pan = e.detail ? (e.clientX / innerWidth) * 2 - 1 : 0;
      unlock().play(
        target.matches('.debug-switch,.point-toggle,.portrait button')
          ? 'debug'
          : target.closest('.shots,.stills,.stepper,.relay-grid')
            ? 'frame'
            : target.matches('.rabbit-tag')
              ? 'rabbit'
              : 'tap',
        pan,
      );
    };
    const hover = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || synth.current?.ctx.state !== 'running')
        return;
      const target = (e.target as Element).closest(
        '.work-tile,.shots button,.site-nav nav a,.site-nav__brand',
      );
      if (!target || target.contains(e.relatedTarget as Node | null)) return;
      synth.current.play(
        target.matches('.site-nav__brand') ? 'rabbit' : 'hover',
        (e.clientX / innerWidth) * 2 - 1,
      );
    };
    const keys = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target as Element).closest('input,textarea,select,[contenteditable]')
      )
        return;
      if (['d', 'b'].includes(e.key.toLowerCase()))
        unlock().play(e.key.toLowerCase() === 'd' ? 'debug' : 'rabbit');
    };
    document.addEventListener('click', click, true);
    document.addEventListener('pointerover', hover);
    window.addEventListener('keydown', keys);
    return () => {
      document.removeEventListener('click', click, true);
      document.removeEventListener('pointerover', hover);
      window.removeEventListener('keydown', keys);
    };
  }, [on]);
  if (!window.AudioContext) return null;
  return (
    <button
      type="button"
      className="sound-switch"
      aria-label="Interface sound"
      aria-pressed={on}
      title={on ? 'Mute interface sounds' : 'Enable interface sounds'}
      onClick={() => {
        if (!on) unlock().play('wake');
        else silence();
        sessionStorage.setItem(key, on ? 'off' : 'on');
        set(!on);
      }}
    >
      <svg
        aria-hidden="true"
        width="22"
        height="22"
        viewBox="0 0 22 22"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      >
        {[5, 12, 18, 9, 14, 5].map((h, i) => (
          <path
            key={i}
            d={`M${3.5 + i * 3} ${11 - h / 2}v${h}`}
            style={{ animationDelay: -i * 0.23 + 's' }}
          />
        ))}
        {!on && (
          <g>
            <path d="M2 20L20 2" stroke="#060807" strokeWidth="4" />
            <path d="M2 20L20 2" />
          </g>
        )}
      </svg>
    </button>
  );
}
