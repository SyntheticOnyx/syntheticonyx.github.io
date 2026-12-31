/* The home page's sky: a space drawn only with lines (planets, rings, a galaxy, constellations, rocks),
   in the colour of the page. The other pages keep the plain starfield of site.ts. */
const TURN = Math.PI * 2;

type Point = [number, number, number];

const between = (a: number, b: number) => a + Math.random() * (b - a);
const circle = (radius: number, y: number, steps: number): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => [Math.cos((i / steps) * TURN) * radius, y, Math.sin((i / steps) * TURN) * radius]);

/* a hollow globe: parallels and meridians of a sphere of radius 1 */
function globe(parallels: number, meridians: number): Point[][] {
  const across = Array.from({ length: parallels }, (_, i) => {
    const a = ((i + 1) / (parallels + 1) - 0.5) * Math.PI;
    return circle(Math.cos(a), Math.sin(a), 44);
  });
  const down = Array.from({ length: meridians }, (_, i) => {
    const a = (i / meridians) * Math.PI;
    return Array.from({ length: 45 }, (_, k): Point => {
      const b = (k / 44) * TURN;
      return [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
    });
  });
  return [...across, ...down];
}

type Look = { tilt: number; roll: number; spin: number; lines: Point[][]; rings?: Point[][] };

/* where each world sits, as a share of the screen; size is a share of the screen's shorter side.
   depth: how much it gives way to scroll and mouse. The ones placed below 1 come into view further down.
   tall: another spot for upright screens, where the name takes the whole width */
const worlds: (Look & { x: number; y: number; size: number; depth: number; moon?: boolean; tall?: [number, number] })[] = [
  { x: 0.87, y: 0.25, tall: [0.87, 0.4], size: 0.105, depth: 0.35, tilt: 0.42, roll: -0.34, spin: 0.16, lines: globe(7, 8), rings: [1.45, 1.58, 1.66, 1.92, 2].map((r) => circle(r, 0, 90)) },
  { x: 0.02, y: 0.9, size: 0.34, depth: 0.2, tilt: 0.35, roll: 0.3, spin: 0.05, lines: globe(13, 14), moon: true },
  { x: 0.12, y: 0.22, tall: [0.1, 0.14], size: 0.04, depth: 0.55, tilt: 0.25, roll: 0.5, spin: 0.3, lines: globe(5, 6) },
  { x: 0.96, y: 1.2, size: 0.18, depth: 0.35, tilt: -0.3, roll: 0.2, spin: -0.09, lines: globe(9, 10) },
];
const moon: Look = { tilt: 0.3, roll: 0, spin: 0.4, lines: globe(3, 4) };
const moonPath = circle(1.4, 0, 120);

/* rocks: an icosahedron pushed out of shape */
const PHI = (1 + Math.sqrt(5)) / 2;
const corners: Point[] = [-1, 1].flatMap((a) =>
  [-PHI, PHI].flatMap((b): Point[] => [[0, a, b], [a, b, 0], [b, 0, a]]),
);
const edges = corners.flatMap((p, i) =>
  corners.flatMap((q, j) => (j > i && Math.abs(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - 2) < 0.01 ? [[i, j]] : [])),
);

export function startSpace(canvas: HTMLCanvasElement, still: boolean, accent: string, onFrame: (leanX: number, leanY: number) => void) {
  const ctx = canvas.getContext("2d")!;
  /* the canvas turns any CSS colour into #rrggbb; LINE draws the shapes, LIGHT their bright edges */
  ctx.fillStyle = accent;
  const rgb = [1, 3, 5].map((i) => parseInt(String(ctx.fillStyle).slice(i, i + 2), 16));
  const LINE = rgb.join(", ");
  const LIGHT = rgb.map((c, i) => Math.round(c + ([239, 236, 227][i] - c) * 0.55)).join(", ");
  const rocks = Array.from({ length: 7 }, (_, i) => ({
    x: i % 2 ? between(0.04, 0.24) : between(0.74, 0.96), y: Math.random(), size: between(6, 16), depth: between(0.6, 1), turn: between(0.15, 0.5),
    shape: corners.map((p): Point => {
      const k = between(0.7, 1.2) / Math.hypot(...p);
      return [p[0] * k, p[1] * k, p[2] * k];
    }),
  }));
  /* a spiral galaxy: two arms of dust */
  const dust = Array.from({ length: 260 }, (_, i) => {
    const t = Math.random();
    return { angle: (i % 2) * Math.PI + t * 4.2 + between(-0.35, 0.35) * (1.1 - t), far: 0.08 + t * 0.92, size: between(0.8, 2) };
  });
  const numbers = Array.from({ length: 7 }, (_, i) => ({ x: 0, y: 0, value: "", age: i / 7 }));
  const renumber = (n: (typeof numbers)[number]) => {
    n.x = Math.random() < 0.5 ? between(0.03, 0.22) : between(0.76, 0.94);
    n.y = between(0.1, 0.92);
    n.value = between(20, 190).toFixed(2);
  };
  numbers.forEach(renumber);

  let width = 0, height = 0, short = 0;
  let stars: { x: number; y: number; depth: number; phase: number }[] = [];
  let figures: [number, number][][] = [];
  const lean = { x: 0, y: 0 };
  let comet: { x: number; y: number; age: number } | null = null;
  let wait = 1800, before = 0, time = 0;

  const fit = () => {
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    /* phones change the height while scrolling: the stars are only dealt again when the width changes */
    const widened = innerWidth !== width;
    width = innerWidth;
    height = innerHeight;
    short = Math.min(width, height);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!widened) {
      if (still) paint(0);
      return;
    }
    stars = Array.from({ length: Math.min(320, Math.round((width * height) / 4200)) }, () => ({
      x: Math.random() * width, y: Math.random() * height, depth: Math.random(), phase: Math.random() * 7,
    }));
    /* constellations: a short wandering line between a handful of stars */
    const step = Math.max(0.55, short / 868);
    figures = [[0.2, 0.12], [0.68, 0.09], [0.07, 0.52], [0.9, 0.55], [0.55, 0.86]].map(([fx, fy]) => {
      let x = fx * width, y = fy * height, heading = between(0, TURN);
      return Array.from({ length: 5 }, (): [number, number] => {
        const here: [number, number] = [x, y];
        heading += between(-1.3, 1.3);
        const reach = between(34, 80) * step;
        x += Math.cos(heading) * reach;
        y += Math.sin(heading) * reach;
        return here;
      });
    });
    if (still) paint(0);
  };

  /* a hollow sphere at (px, py): the side facing us bright, the far side faint through it */
  function sphere(px: number, py: number, R: number, look: Look, reach: number) {
    const cosT = Math.cos(look.tilt), sinT = Math.sin(look.tilt), cosR = Math.cos(look.roll), sinR = Math.sin(look.roll);
    const trace = (points: Point[], angle: number, front: Path2D, back: Path2D) => {
      const cos = Math.cos(angle), sin = Math.sin(angle);
      let lastX = 0, lastY = 0, lastZ = 0;
      points.forEach(([x, y, z], i) => {
        const x1 = x * cos + z * sin, z1 = z * cos - x * sin;
        const y2 = y * cosT - z1 * sinT, z2 = y * sinT + z1 * cosT;
        const sx = px + (x1 * cosR - y2 * sinR) * R, sy = py - (x1 * sinR + y2 * cosR) * R;
        if (i) {
          const path = z2 + lastZ >= 0 ? front : back;
          path.moveTo(lastX, lastY);
          path.lineTo(sx, sy);
        }
        lastX = sx;
        lastY = sy;
        lastZ = z2;
      });
    };

    const shade = ctx.createRadialGradient(px - R * 0.35, py - R * 0.35, 0, px, py, R);
    shade.addColorStop(0, `rgba(${LINE}, ${0.13 * reach})`);
    shade.addColorStop(1, `rgba(${LINE}, ${0.025 * reach})`);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(px, py, R, 0, TURN);
    ctx.fill();

    const front = new Path2D(), back = new Path2D();
    /* the lines are drawn one after another as the world takes shape */
    for (const line of look.lines.slice(0, Math.ceil(look.lines.length * reach))) trace(line, time * look.spin, front, back);
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(${LINE}, .09)`;
    ctx.stroke(back);
    ctx.strokeStyle = `rgba(${LINE}, .36)`;
    ctx.stroke(front);

    for (const [line, alpha] of [[6, 0.1], [1.2, 0.6]]) {
      ctx.lineWidth = line;
      ctx.strokeStyle = `rgba(${LIGHT}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, R, -Math.PI / 2, -Math.PI / 2 + TURN * reach);
      ctx.stroke();
    }

    if (look.rings) {
      const near = new Path2D(), far = new Path2D();
      for (const ring of look.rings) trace(ring, 0, near, far);
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(${LIGHT}, ${0.16 * reach})`;
      ctx.stroke(far);
      ctx.strokeStyle = `rgba(${LIGHT}, ${0.6 * reach})`;
      ctx.stroke(near);
    }
  }

  function paint(now: number) {
    const dt = before ? Math.min(now - before, 100) : 0;
    before = now;
    time += dt / 1000;
    const reach = still ? 1 : Math.min(1, time / 2.2);
    /* everything gives way a little to the mouse and to scrolling, the nearer the more */
    const at = (x: number, y: number, depth: number): [number, number] =>
      [x * width + lean.x * depth * 60, y * height + lean.y * depth * 40 - scrollY * depth * 0.25];

    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";

    /* constellations, with a hollow dot on each star */
    const drift = { x: lean.x * 8, y: lean.y * 6 - scrollY * 0.02 };
    ctx.lineWidth = 1;
    for (const figure of figures) {
      ctx.strokeStyle = `rgba(${LINE}, ${0.2 * reach})`;
      ctx.beginPath();
      figure.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](x + drift.x, y + drift.y));
      ctx.stroke();
      ctx.strokeStyle = `rgba(${LIGHT}, ${0.65 * reach})`;
      for (const [x, y] of figure) {
        ctx.beginPath();
        ctx.arc(x + drift.x, y + drift.y, 2.6, 0, TURN);
        ctx.stroke();
      }
    }

    /* stars: pixels far away, crosses nearer, hollow diamonds closest */
    for (const s of stars) {
      const x = (((s.x + lean.x * s.depth * 22 + time * 2.4 * s.depth) % width) + width) % width;
      const y = (((s.y + lean.y * s.depth * 14 - scrollY * s.depth * 0.12) % height) + height) % height;
      const light = (0.25 + s.depth * 0.6) * (still ? 1 : 0.65 + 0.35 * Math.sin(time * (0.6 + s.depth * 2) + s.phase));
      ctx.fillStyle = ctx.strokeStyle = `rgba(${LIGHT}, ${light})`;
      if (s.depth > 0.95) {
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x + 3, y);
        ctx.lineTo(x, y + 6);
        ctx.lineTo(x - 3, y);
        ctx.closePath();
        ctx.stroke();
      } else if (s.depth > 0.85) {
        ctx.fillRect(x - 3, y, 7, 1);
        ctx.fillRect(x, y - 3, 1, 7);
      } else ctx.fillRect(x, y, 1 + s.depth, 1 + s.depth);
    }

    /* the galaxy */
    const [gx, gy] = at(0.8, 0.76, 0.25), G = short * 0.19;
    for (const d of dust) {
      const a = d.angle + time * 0.06;
      const x = Math.cos(a) * d.far * G, y = Math.sin(a) * d.far * G * 0.42;
      ctx.fillStyle = `rgba(${LINE}, ${(0.75 - d.far * 0.5) * reach})`;
      ctx.fillRect(gx + x * 0.92 + y * 0.39, gy + y * 0.92 - x * 0.39, d.size, d.size);
    }

    for (const world of worlds) {
      const [fx, fy] = width < height && world.tall ? world.tall : [world.x, world.y];
      const [px, py] = at(fx, fy, world.depth), R = world.size * short;
      if (py - R * 2 > height || py + R * 2 < 0) continue;
      sphere(px, py, R, world, reach);
      if (!world.moon) continue;
      /* its moon, and the path it follows */
      const cos = Math.cos(-0.42), sin = Math.sin(-0.42);
      const orbit = ([x, , z]: Point): [number, number] => [px + (x * cos - z * 0.34 * sin) * R, py + (x * sin + z * 0.34 * cos) * R];
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(${LINE}, ${0.24 * reach})`;
      ctx.setLineDash([3, 7]);
      ctx.beginPath();
      moonPath.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](...orbit(p)));
      ctx.stroke();
      ctx.setLineDash([]);
      const a = time * 0.14 - 1;
      const [mx, my] = orbit([Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4]);
      sphere(mx, my, R * 0.085, moon, reach);
    }

    /* tumbling rocks */
    ctx.lineWidth = 1;
    for (const rock of rocks) {
      const [px, py] = at(rock.x, rock.y, rock.depth * 0.5);
      const a = time * rock.turn, cos = Math.cos(a), sin = Math.sin(a);
      const flat = rock.shape.map(([x, y, z]) => {
        const x1 = x * cos + z * sin, z1 = z * cos - x * sin;
        return [px + x1 * rock.size, py + (y * cos - z1 * sin) * rock.size];
      });
      ctx.strokeStyle = `rgba(${LINE}, ${0.45 * reach})`;
      ctx.beginPath();
      for (const [i, j] of edges) {
        ctx.moveTo(flat[i][0], flat[i][1]);
        ctx.lineTo(flat[j][0], flat[j][1]);
      }
      ctx.stroke();
    }

    /* now and then a comet crosses */
    if (!still) {
      wait -= dt;
      if (!comet && wait <= 0) comet = { x: width * between(0.3, 1), y: height * between(0, 0.45), age: 0 };
      if (comet) {
        comet.age += dt / 1100;
        const x = comet.x - comet.age * 420, y = comet.y + comet.age * 200;
        const trail = ctx.createLinearGradient(x, y, x + 150, y - 71);
        trail.addColorStop(0, `rgba(${LIGHT}, ${Math.max(0, Math.sin(comet.age * Math.PI))})`);
        trail.addColorStop(1, `rgba(${LINE}, 0)`);
        ctx.strokeStyle = trail;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 150, y - 71);
        ctx.stroke();
        if (comet.age >= 1) {
          comet = null;
          wait = between(3000, 8000);
        }
      }
    }

    ctx.font = '13px "Cascadia Code", Consolas, monospace';
    for (const n of numbers) {
      if (!still) n.age += dt / 3200;
      if (n.age >= 1) {
        n.age = 0;
        renumber(n);
      }
      ctx.fillStyle = `rgba(${LIGHT}, ${Math.sin(n.age * Math.PI) * (width < 640 ? 0.3 : 0.55)})`;
      ctx.fillText(n.value, n.x * width, n.y * height);
    }
  }

  fit();
  addEventListener("resize", fit);
  if (still) return;
  addEventListener("pointermove", (e) => {
    lean.x = 0.5 - e.clientX / width;
    lean.y = 0.5 - e.clientY / height;
  });
  /* thirty frames a second are enough at rest; while scrolling, every frame, to keep pace with the page */
  let last = 0, scrolled = scrollY;
  const loop = (now: number) => {
    if (now - last >= 30 || scrollY !== scrolled) {
      last = now;
      scrolled = scrollY;
      paint(now);
    }
    onFrame(lean.x, lean.y);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
