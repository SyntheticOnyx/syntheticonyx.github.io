/* Skies of their own for project pages and their news, each one taken from what the project is.
   A project that is not listed here keeps the plain starfield of site.ts. */
const TURN = Math.PI * 2;
const between = (a: number, b: number) => a + Math.random() * (b - a);

/* a colour of the page: light = 0 is its accent, 1 is white with a warm cast */
type Tone = (alpha: number, light?: number) => string;
type Scene = (ctx: CanvasRenderingContext2D, tone: Tone) => {
  /* called when the width changes: places everything anew */
  deal(width: number, height: number): void;
  paint(dt: number, time: number, width: number, height: number): void;
};

/* Cindra, read as "cinder": embers that rise from a fire and cool into ash. A few bigger ones are friends
   around it: joined straight to each other, and now and then one speaks and the others hear it */
const embers: Scene = (ctx, tone) => {
  type Ember = { x: number; y: number; r: number; rise: number; sway: number; phase: number; top: number };
  type Friend = { x: number; y: number; phase: number };
  let flying: Ember[] = [], friends: Friend[] = [];
  let voice: { from: number; to: number; age: number } | null = null, wait = 1.2;
  /* one side each, so no thread crosses the writing in the middle */
  const threads = [[0, 1], [1, 2], [3, 4], [4, 5]];

  /* the soft light around an ember, drawn once and stamped many times */
  const halo = document.createElement("canvas");
  halo.width = halo.height = 64;
  const brush = halo.getContext("2d")!;
  const soft = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  soft.addColorStop(0, tone(0.55, 0.2));
  soft.addColorStop(1, tone(0));
  brush.fillStyle = soft;
  brush.fillRect(0, 0, 64, 64);

  const born = (width: number, height: number, y: number): Ember => ({
    x: Math.random() * width, y, r: between(0.9, 2.7), rise: between(14, 46), sway: between(5, 20), phase: between(0, TURN),
    top: height * between(-0.05, 0.75), // how high it gets before it is only ash
  });

  return {
    deal(width, height) {
      flying = Array.from({ length: Math.round(Math.max(36, Math.min(110, (width * height) / 11000))) }, () => {
        const e = born(width, height, 0);
        e.y = between(Math.max(0, e.top), height); // already on their way when the page opens
        return e;
      });
      friends = [[0.07, 0.3], [0.16, 0.55], [0.05, 0.78], [0.92, 0.24], [0.83, 0.5], [0.94, 0.72]].map(([x, y]) => ({ x, y, phase: between(0, TURN) }));
    },
    paint(dt, time, width, height) {
      const calm = width < height ? 0.55 : 1; // upright screens have the writing everywhere: quieter there

      /* the fire is below the screen; its light breathes */
      const breath = 0.085 + 0.022 * Math.sin(time * 1.7) + 0.012 * Math.sin(time * 5.3);
      const fire = ctx.createLinearGradient(0, height, 0, height * 0.62);
      fire.addColorStop(0, tone(breath));
      fire.addColorStop(1, tone(0));
      ctx.fillStyle = fire;
      ctx.fillRect(0, height * 0.62, width, height * 0.38);

      for (const e of flying) {
        e.y -= e.rise * dt;
        if (e.y < e.top || e.y < -12) Object.assign(e, born(width, height, height + between(0, 60)));
        /* 1 just out of the fire, 0 when it has burnt out */
        const heat = Math.max(0, Math.min(1, (e.y - e.top) / (height - e.top)));
        const x = e.x + Math.sin(time * 0.9 + e.phase) * e.sway;
        const flicker = 0.75 + 0.25 * Math.sin(time * 9 + e.phase * 3);
        const lit = calm * flicker * Math.min(1, heat * 2.2);
        if (e.r > 1.5 && lit > 0.05) {
          ctx.globalAlpha = lit * heat;
          ctx.drawImage(halo, x - e.r * 6, e.y - e.r * 6, e.r * 12, e.r * 12);
          ctx.globalAlpha = 1;
        }
        /* glowing while hot, grey ash at the end */
        ctx.fillStyle = heat > 0.22 ? tone(0.85 * lit, heat > 0.7 ? 0.45 : 0) : `rgba(150, 140, 136, ${calm * 0.3 * Math.min(1, heat * 8)})`;
        ctx.beginPath();
        ctx.arc(x, e.y, e.r * (0.6 + 0.4 * heat), 0, TURN);
        ctx.fill();
      }

      const at = friends.map((f): [number, number] => [f.x * width + Math.sin(time * 0.23 + f.phase) * 16, f.y * height + Math.cos(time * 0.31 + f.phase) * 12]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = tone(0.17 * calm);
      ctx.beginPath();
      for (const [a, b] of threads) {
        ctx.moveTo(...at[a]);
        ctx.lineTo(...at[b]);
      }
      ctx.stroke();

      if (!voice && (wait -= dt) <= 0) {
        const [a, b] = threads[Math.floor(Math.random() * threads.length)];
        voice = Math.random() < 0.5 ? { from: a, to: b, age: 0 } : { from: b, to: a, age: 0 };
      }
      at.forEach(([x, y], i) => {
        const talking = voice?.from === i && voice.age < 1;
        const hearing = voice?.to === i && voice.age >= 1;
        const glow = talking || hearing ? 1 : 0.6;
        ctx.globalAlpha = calm * glow;
        ctx.drawImage(halo, x - 20, y - 20, 40, 40);
        ctx.globalAlpha = 1;
        ctx.fillStyle = tone(calm * glow, 0.5);
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, TURN);
        ctx.fill();
      });
      if (!voice) return;
      voice.age += dt / 1.1;
      /* the rings of someone talking */
      const [x, y] = at[voice.from];
      for (let ring = 0; ring < 3; ring++) {
        const age = voice.age - ring * 0.22;
        if (age <= 0 || age >= 1) continue;
        ctx.strokeStyle = tone(0.5 * (1 - age) * calm, 0.2);
        ctx.beginPath();
        ctx.arc(x, y, 6 + age * 30, 0, TURN);
        ctx.stroke();
      }
      /* and what was said, going straight to the friend */
      if (voice.age < 1) {
        const [tx, ty] = at[voice.to];
        ctx.fillStyle = tone(0.9 * calm, 0.7);
        ctx.beginPath();
        ctx.arc(x + (tx - x) * voice.age, y + (ty - y) * voice.age, 2, 0, TURN);
        ctx.fill();
      } else if (voice.age > 1.7) {
        voice = null;
        wait = between(1, 2.6);
      }
    },
  };
};

/* the constellation of Perseus, on a square of side 1: its stars and the lines between them */
const PERSEUS = [[0.55, 0], [0.48, 0.16], [0.42, 0.34], [0.28, 0.46], [0.14, 0.66], [0.1, 0.84], [0.19, 0.98], [0.56, 0.45], [0.66, 0.53], [0.7, 0.68], [0.84, 0.72]];
const PERSEUS_LINES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [2, 7], [7, 8], [8, 9], [9, 10]];

/* Perseid: the August meteor shower, every trail leading away from Perseus, as in the real one.
   Some end in a small ripple, the click the app is for */
const meteors: Scene = (ctx, tone) => {
  type Meteor = { x: number; y: number; dx: number; dy: number; speed: number; length: number; life: number; age: number; big: boolean };
  let stars: { x: number; y: number; depth: number; phase: number }[] = [];
  let falling: Meteor[] = [], ripples: { x: number; y: number; age: number }[] = [];
  let wait = 0.5;

  return {
    deal(width, height) {
      stars = Array.from({ length: Math.round(Math.min(480, (width * height) / 2600)) }, () => ({
        x: Math.random() * width, y: Math.random() * height, depth: Math.random() ** 1.5, phase: between(0, TURN), // mostly faint, far ones
      }));
      falling = [];
    },
    paint(dt, time, width, height) {
      const calm = width < height ? 0.7 : 1;
      for (const s of stars) {
        const y = (((s.y - scrollY * s.depth * 0.1) % height) + height) % height;
        const light = (0.2 + s.depth * 0.6) * (0.7 + 0.3 * Math.sin(time * (0.5 + s.depth * 1.5) + s.phase));
        const r = 0.7 + s.depth * 1.2;
        ctx.fillStyle = tone(light, s.depth > 0.6 ? 0.9 : 0.6);
        ctx.fillRect(s.x, y, r, r);
        if (s.depth > 0.92) {
          /* the nearest few get a four-point glint */
          ctx.fillStyle = tone(light * 0.45, 0.6);
          ctx.fillRect(s.x - 4, y + r / 2 - 0.4, 8 + r, 0.8);
          ctx.fillRect(s.x + r / 2 - 0.4, y - 4, 0.8, 8 + r);
        }
      }

      const size = width < height ? 78 : Math.max(110, Math.min(width, height) * 0.24); // small on upright screens, clear of the name
      const left = width - size * 1.05, top = 96 - scrollY * 0.06;
      const points = PERSEUS.map(([x, y]): [number, number] => [left + x * size, top + y * size]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = tone(0.17 * calm, 0.2);
      ctx.beginPath();
      for (const [a, b] of PERSEUS_LINES) {
        ctx.moveTo(...points[a]);
        ctx.lineTo(...points[b]);
      }
      ctx.stroke();
      ctx.fillStyle = tone(0.65 * calm, 0.6);
      for (const [x, y] of points) {
        ctx.beginPath();
        ctx.arc(x, y, 1.7, 0, TURN);
        ctx.fill();
      }

      /* one at a time, more or less: a shower, not a storm */
      const [rx, ry] = points[0];
      if ((wait -= dt) <= 0) {
        wait = between(0.35, 1.15);
        const big = Math.random() < 0.09;
        const speed = between(330, 540) * Math.min(1, width / 900 + 0.35), life = between(0.8, 1.25);
        let x = 0, y = 0, dx = 0, dy = 0;
        /* look for a path that is on screen for most of its way */
        for (let tries = 0; tries < 12; tries++) {
          x = between(0, width);
          y = between(0, height * 0.85);
          const far = Math.hypot(x - rx, y - ry) || 1;
          dx = (x - rx) / far;
          dy = (y - ry) / far;
          const endX = x + dx * speed * life * 0.7, endY = y + dy * speed * life * 0.7;
          if (far > 90 && endX > 0 && endX < width && endY < height) break;
        }
        falling.push({ x, y, dx, dy, speed, length: between(90, 180) * (big ? 1.4 : 1), life, age: 0, big });
      }

      falling = falling.filter((m) => {
        m.age += dt;
        const t = m.age / m.life, gone = m.speed * m.age;
        const x = m.x + m.dx * gone, y = m.y + m.dy * gone;
        if (t >= 1) {
          if (m.big || Math.random() < 0.3) ripples.push({ x, y, age: 0 });
          return false;
        }
        const alpha = Math.sin(t * Math.PI) * (m.big ? 1 : 0.9) * calm;
        const long = m.length * Math.min(1, t * 3);
        const trail = ctx.createLinearGradient(x, y, x - m.dx * long, y - m.dy * long);
        trail.addColorStop(0, tone(alpha, 0.65));
        trail.addColorStop(0.3, tone(alpha * 0.55));
        trail.addColorStop(1, tone(0));
        ctx.strokeStyle = trail;
        ctx.lineWidth = m.big ? 2.6 : 1.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - m.dx * long, y - m.dy * long);
        ctx.stroke();
        ctx.fillStyle = tone(alpha, 0.85);
        ctx.beginPath();
        ctx.arc(x, y, m.big ? 2.2 : 1.2, 0, TURN);
        ctx.fill();
        return true;
      });

      ripples = ripples.filter((r) => {
        r.age += dt / 0.7;
        if (r.age >= 1) return false;
        ctx.lineWidth = 1;
        ctx.strokeStyle = tone(0.55 * (1 - r.age) * calm, 0.3);
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2 + r.age * 18, 0, TURN);
        ctx.stroke();
        return true;
      });
    },
  };
};

const skies: Record<string, Scene> = { cindra: embers, perseid: meteors };

/* draws the sky of a project on the page's canvas; false when it has none of its own */
export function startSky(canvas: HTMLCanvasElement, name: string, still: boolean, accent: string, onFrame: (leanX: number, leanY: number) => void) {
  if (!Object.hasOwn(skies, name)) return false;
  const ctx = canvas.getContext("2d")!;
  /* the canvas turns any CSS colour into #rrggbb */
  ctx.fillStyle = accent;
  const rgb = [1, 3, 5].map((i) => parseInt(String(ctx.fillStyle).slice(i, i + 2), 16));
  const tone: Tone = (alpha, light = 0) => `rgba(${rgb.map((c, i) => Math.round(c + ([255, 236, 224][i] - c) * light)).join(", ")}, ${alpha})`;
  const scene = skies[name](ctx, tone);

  let width = 0, height = 0, before = 0, time = 0;
  const lean = { x: 0, y: 0 };
  const paint = (now: number) => {
    const dt = before ? Math.min(now - before, 100) / 1000 : 0;
    before = now;
    time += dt;
    ctx.clearRect(0, 0, width, height);
    scene.paint(dt, time, width, height);
  };
  const fit = () => {
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    /* phones change the height while scrolling: things are only placed again when the width changes */
    const widened = innerWidth !== width;
    width = innerWidth;
    height = innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (widened) scene.deal(width, height);
    if (still) paint(0);
  };
  fit();
  addEventListener("resize", fit);
  if (still) return true;
  addEventListener("pointermove", (e) => {
    lean.x = 0.5 - e.clientX / width;
    lean.y = 0.5 - e.clientY / height;
  });
  const loop = (now: number) => {
    paint(now);
    onFrame(lean.x, lean.y);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return true;
}
