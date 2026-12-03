import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import AgentOrb from './AgentOrb.jsx';

const GRID_X = 225;
const GRID_Y = 150;
const STEP = 15;
const PULSE_DURATION = 1050;
const ANCHORS = [[-150, -60], [90, -90], [150, 45], [-90, 90]];
const columns = Array.from({ length: 31 }, (_, index) => index * STEP - GRID_X);
const rows = Array.from({ length: 21 }, (_, index) => index * STEP - GRID_Y);

function drawField(context, width, height, pointer, elapsed) {
  const scale = Math.min(width / 510, height / 340);
  const progress = elapsed / PULSE_DURATION;

  function project(x, y) {
    const radius = Math.hypot(x * .95, y);
    const well = 36 * Math.exp(-(radius * radius) / 7700);
    const distance = radius - progress * 260;
    const wave = progress < 1
      ? 25 * (1 - progress) * Math.exp(-(distance * distance) / 900) * Math.sin(distance / 12)
      : 0;
    const dx = x - pointer.x;
    const dy = y - pointer.y;
    const lift = 38 * pointer.strength * Math.exp(-(dx * dx + dy * dy) / 8800);
    return [x * .88 + y * .24, y * .8 + x * .13 + well + wave - lift];
  }

  context.clearRect(0, 0, width, height);
  context.save();
  context.translate(width / 2, height / 2 - 7);
  context.scale(scale, scale);

  const grid = rows.map(y => columns.map(x => project(x, y)));
  const trace = points => {
    const [first, ...rest] = points;
    context.moveTo(...first);
    for (const point of rest) context.lineTo(...point);
  };

  context.lineWidth = .75;
  context.strokeStyle = '#4e4457';
  context.beginPath();
  for (const row of grid) trace(row);
  columns.forEach((_, i) => trace(grid.map(row => row[i])));
  context.stroke();

  context.lineWidth = 1.15;
  context.strokeStyle = '#9576af';
  context.beginPath();
  for (const [x, y] of ANCHORS) {
    const path = [];
    for (let i = 0; i <= 20; i++) path.push(project(x * i / 20, y * i / 20));
    trace(path);
  }
  context.stroke();

  for (const [x, y] of [...ANCHORS, [0, 0]]) {
    const center = x === 0 && y === 0;
    const [px, py] = project(x, y);
    context.fillStyle = '#1b1620';
    context.strokeStyle = center ? '#cb9bf4' : '#9a8ba7';
    context.beginPath();
    context.arc(px, py, center ? 9 : 5, 0, 2 * Math.PI);
    context.fill();
    context.stroke();
    context.fillStyle = '#e2c5fc';
    context.beginPath();
    context.arc(px, py, center ? 3 : 1.65, 0, 2 * Math.PI);
    context.fill();
  }
  context.restore();
}

function useDisplacement(canvasRef, signal) {
  const emit = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    if (!context) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointer = { x: 0, y: 0, strength: 0 };
    const target = { ...pointer };
    let frame = 0;
    let width = 0;
    let height = 0;
    let pulseTime = -Infinity;
    let previousTime = 0;

    function render(time) {
      frame = 0;
      if (!width || !height) return;
      const delta = Math.min(32, time - (previousTime || time - 16));
      previousTime = time;
      const ease = 1 - Math.exp(-delta / 86);
      pointer.x += (target.x - pointer.x) * ease;
      pointer.y += (target.y - pointer.y) * ease;
      pointer.strength += (target.strength - pointer.strength) * ease;

      const elapsed = reducedMotion.matches ? Infinity : time - pulseTime;
      drawField(context, width, height, pointer, elapsed);

      const settling = Math.abs(pointer.strength - target.strength) > .006;
      const tracking = target.strength && Math.hypot(pointer.x - target.x, pointer.y - target.y) > .5;
      if (elapsed < PULSE_DURATION || settling || tracking) schedule();
      else previousTime = 0;
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(render);
    }

    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const resolution = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * resolution);
      canvas.height = Math.round(height * resolution);
      context.setTransform(resolution, 0, 0, resolution, 0, 0);
      schedule();
    }

    function move(event) {
      if (reducedMotion.matches || event.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(width / 510, height / 340);
      const x = (event.clientX - rect.left - width / 2) / scale;
      const y = (event.clientY - rect.top - height / 2 + 7) / scale;
      target.x = (x * .8 - y * .24) / .6728;
      target.y = (y * .88 - x * .13) / .6728;
      target.strength = 1;
      schedule();
    }

    function leave() {
      target.strength = 0;
      schedule();
    }

    function updateMotionPreference() {
      if (reducedMotion.matches) {
        pointer.strength = 0;
        target.strength = 0;
        pulseTime = -Infinity;
      }
      schedule();
    }

    function pulse() {
      if (reducedMotion.matches) return;
      pulseTime = performance.now();
      schedule();
    }

    emit.current = pulse;
    const size = new ResizeObserver(resize);
    size.observe(canvas);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('pointerdown', pulse);
    reducedMotion.addEventListener('change', updateMotionPreference);
    resize();

    return () => {
      size.disconnect();
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('pointerdown', pulse);
      reducedMotion.removeEventListener('change', updateMotionPreference);
      cancelAnimationFrame(frame);
      emit.current = null;
    };
  }, [canvasRef]);

  useEffect(() => {
    if (!signal) return;
    const timer = setTimeout(() => emit.current?.(), 150);
    return () => clearTimeout(timer);
  }, [signal]);
}

const AGENTS = [
  { name: 'Grid operator', color: '#6bd7ca' },
  { name: 'Hospital lead', color: '#edbf77' },
  { name: 'City coordinator', color: '#9c9af2' },
];
const EXAMPLE_EVENTS = [
  {
    label: 'Power outage',
    responses: ['Isolate the failed feeder.', 'Switch critical wards to backup.', 'Open a public assistance line.'],
  },
  {
    label: 'Heatwave warning',
    responses: ['Reserve capacity for peak demand.', 'Move vulnerable patients first.', 'Open cooling centers.'],
  },
  {
    label: 'Backup power restored',
    responses: ['Bring districts back in stages.', 'Check supplies before reopening.', 'Publish the recovery plan.'],
  },
];

function NetworkLinks({ vertical, selected }) {
  const light = useId();
  const nodes = [170, 500, 830];
  const incoming = nodes.map((x, index) => vertical
    ? `M${x} 90 C${x} 153 500 123 500 225`
    : `M280 ${65 + index * 100} C385 ${65 + index * 100} 364 165 490 165`);
  const outgoing = nodes.map((x, index) => vertical
    ? `M500 225 C500 317 ${x} 290 ${x} 361`
    : `M490 165 C625 165 595 ${65 + index * 100} 715 ${65 + index * 100}`);

  return (
    <svg className={vertical ? 'network-links network-links-vertical' : 'network-links network-links-wide'}
      viewBox={vertical ? '0 0 1000 450' : '0 0 1000 330'} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={light} x1="0" x2={vertical ? '0' : '1'} y1="0" y2={vertical ? '1' : '0'}>
          <stop offset="0" stopColor="#784c9f" />
          <stop offset=".52" stopColor="#cdb6e1" />
          <stop offset="1" stopColor="#8ea4e8" />
        </linearGradient>
      </defs>
      <g className="network-tracks">
        {incoming.concat(outgoing).map(path => <path key={path} d={path} vectorEffect="non-scaling-stroke" />)}
      </g>
      <g className="network-branches" stroke={`url(#${light})`}>
        {[incoming[selected], ...outgoing].map(path => <path key={path} d={path} vectorEffect="non-scaling-stroke" />)}
      </g>
      <g className="network-pulses">
        {[incoming[selected], ...outgoing].map((path, index) => (
          <path key={path} d={path} pathLength="100" vectorEffect="non-scaling-stroke" style={{ '--pulse-delay': `${index ? 280 + index * 85 : 0}ms` }} />
        ))}
      </g>
    </svg>
  );
}

export default function ScenarioMap({ signal, title = 'Example simulation' }) {
  const canvas = useRef(null);
  const heading = useId();
  const [selected, setSelected] = useState(0);
  const [pulse, setPulse] = useState(0);
  const motionKey = `${signal || ''}:${pulse}`;
  useDisplacement(canvas, motionKey);

  return (
    <section className="scenario-map" aria-labelledby={heading}>
      <header className="network-heading">
        <h2 id={heading}><Icon name="network" size={18} /> {title}</h2>
        <span>Try a world event</span>
      </header>
      <div className="network-stage">
        <canvas className="network-field-grid" ref={canvas} aria-hidden="true" />
        <NetworkLinks key={`wide-${motionKey}`} selected={selected} />
        <NetworkLinks key={`vertical-${motionKey}`} vertical selected={selected} />
        <div className="network-sources" role="group" aria-label="Example world events">
          {EXAMPLE_EVENTS.map((event, index) => (
            <button
              key={event.label}
              type="button"
              className="network-source"
              aria-pressed={selected === index}
              onClick={() => { setSelected(index); setPulse(value => value + 1); }}
            >
              <span className="network-port" aria-hidden="true" />
              {event.label}
            </button>
          ))}
        </div>
        <div className="network-core">
          <div className="network-core-rings"><AgentOrb index={2} color="#90e2d0" /></div>
          <p>City response</p>
        </div>
        <ul className="network-responses" aria-label="Example agent responses" aria-live="polite">
          {AGENTS.map((agent, index) => (
            <li className="network-response" key={agent.name} style={{ '--network-agent': agent.color }}>
              <span className="network-port" aria-hidden="true" />
              <div>
                <strong>{agent.name}</strong>
                <span>{EXAMPLE_EVENTS[selected].responses[index]}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
