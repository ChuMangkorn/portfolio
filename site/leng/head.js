// The dragon's head, crest, whiskers and tail: folded paper over a bamboo frame, lit from inside like the lantern it was.
// Everything is a list of flat facets in units of the neck: x forward, y up, z to the side. The other half is a mirror image.
const PAPER = [0.97, 0.99, 0.95], RED = [0.93, 0.075, 0.035], DARK = [0.02, 0.018, 0.018], GOLD = [1.0, 0.62, 0.16], WHITE = [1.25, 1.2, 1.05];
const P = {
  a1: [0, 1.0, 0], a2: [0, 0.62, 0.80], a3: [0, -0.40, 0.92], a4: [0, -1.0, 0], b1: [1.05, 1.36, 0], b2: [1.25, 1.10, 0.66], b3: [1.0, -0.05, 1.16], c1: [2.15, 0.80, 0], c2: [2.05, 0.62, 0.50], c3: [2.15, 0.02, 0.70],
  d1: [3.05, 1.02, 0], d2: [3.0, 0.80, 0.46], d3: [3.35, 0.10, 0.50], d4: [3.62, 0.42, 0], e1: [1.75, -0.30, 0.66], e2: [3.15, -0.16, 0.42], e3: [3.5, -0.02, 0], k0: [0.75, -0.72, 0.72],
};
const JAW = { j1: [0.75, -0.72, 0.72], j2: [2.05, -0.60, 0.50], j3: [2.95, -0.36, 0.24], j4: [3.12, -0.30, 0], k1: [0.55, -1.18, 0], k2: [1.95, -1.12, 0] };
const FACES = [
  ["a1 a2 b2 b1", PAPER], ["a2 a3 b3 b2", PAPER], ["b1 b2 c2 c1", PAPER], ["b2 b3 c3 c2", PAPER], ["c1 c2 d2 d1", PAPER], ["c2 c3 d3 d2", PAPER], ["d1 d2 d4", RED], ["d2 d3 d4", RED], ["b3 e1 c3", PAPER], ["c3 e1 e2 d3", RED], ["d3 e2 e3 d4", PAPER], ["a3 k0 b3", PAPER], ["b3 k0 e1", PAPER],
];
const JAW_FACES = [["j1 j2 k2 k1", PAPER], ["j2 j3 j4 k2", PAPER]];

export function dragonParts() {
  const out = [];
  let count = 0;
  const buffer = new Float32Array(9000 * 12);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const tri = (a, b, c, colour, edges = [1, 1, 1], lamp = 1) => {
    const n = cross(sub(b, a), sub(c, a)), l = Math.hypot(...n) || 1;
    // how far each corner is from the side across from it: the bamboo runs along the sides
    const far = [l / (Math.hypot(...sub(c, b)) || 1), l / (Math.hypot(...sub(c, a)) || 1), l / (Math.hypot(...sub(b, a)) || 1)];
    [a, b, c].forEach((p, i) => { buffer.set([...p, n[0] / l, n[1] / l, n[2] / l, ...colour.map((v) => v * lamp), ...[0, 1, 2].map((k) => (k === i ? far[k] : 0) + (edges[k] ? 0 : 999))], count * 12); count++; });
  };
  const face = (points, colour, lamp) => { if (points.length === 3) tri(...points, colour, [1, 1, 1], lamp); else { tri(points[0], points[1], points[2], colour, [1, 0, 1], lamp); tri(points[0], points[2], points[3], colour, [1, 1, 0], lamp); } };

  // rings: the body as the engine strung it, the head end last. T: seconds since it let go. grown: 0 a lantern, 1 a dragon.
  return (rings, R, T, grown) => {
    count = 0;
    if (grown <= 0.02) return { buffer, count };
    const n = rings.length - 1, neck = rings[n], r = R * neck.r * 1.06;
    const forward = neck.Y, up0 = [0, -1, 0.10], dot = up0[0] * forward[0] + up0[1] * forward[1] + up0[2] * forward[2];
    let up = sub(up0, forward.map((v) => v * dot));
    if (Math.hypot(...up) < 0.35) up = sub(up, neck.X.map((v) => v * 0.5)); // going straight up or down: keep a side to turn to
    const ul = Math.hypot(...up); up = up.map((v) => v / ul);
    const side = cross(forward, up), g = Math.min(1, grown);
    const nod = Math.sin(T * 2.6) * 0.10, cn = Math.cos(nod), sn = Math.sin(nod);
    const to = ([x, y, z]) => { const X = (x * cn - y * sn) * r * g, Y = (x * sn + y * cn) * r * (0.4 + 0.6 * g), Z = z * r; return [0, 1, 2].map((k) => neck.c[k] + forward[k] * X + up[k] * Y + side[k] * Z); };
    const open = 0.20 + 0.16 * Math.sin(T * 3.1), cj = Math.cos(open), sj = Math.sin(open);
    const jaw = ([x, y, z]) => { const a = x - 0.7, b = y + 0.62; return [0.7 + a * cj + b * sj, -0.62 - a * sj + b * cj, z]; };
    for (const half of [1, -1]) {
      const m = (p) => to([p[0], p[1], p[2] * half]);
      for (const [names, colour] of FACES) face(names.split(" ").map((k) => m(P[k])), colour, 1.05);
      for (const [names, colour] of JAW_FACES) face(names.split(" ").map((k) => m(jaw(JAW[k]))), colour, 0.9);
      face([P.k0, P.e1, P.e2, P.e3].map((p) => m([p[0], p[1] - 0.01, p[2]])), [0.55, 0.03, 0.02], 1); // the mouth
      face([JAW.j1, JAW.j2, JAW.j3, JAW.j4].map((p) => m(jaw([p[0], p[1] + 0.01, p[2]]))), [0.7, 0.05, 0.03], 1);
      for (const [x, s] of [[2.05, 0.20], [2.40, 0.16], [2.75, 0.18], [3.12, 0.30]]) { const y = -0.27 + (x - 1.75) * 0.10, z = 0.66 - (x - 1.75) * 0.17; tri(m([x - 0.10, y, z]), m([x + 0.10, y, z]), m([x + 0.02, y - s * 1.3, z * 0.96]), WHITE, [0, 0, 0]); }
      for (const [x, s] of [[2.3, 0.18], [2.75, 0.30]]) { const y = -0.52 + (x - 2.05) * 0.24, z = 0.44 - (x - 2.05) * 0.26; tri(m(jaw([x - 0.09, y, z])), m(jaw([x + 0.09, y, z])), m(jaw([x + 0.03, y + s, z])), WHITE, [0, 0, 0]); }
      // the eye: gold, with a black slit
      const eye = [[1.38, 0.62, 0.99], [1.72, 0.76, 0.84], [2.02, 0.52, 0.72], [1.66, 0.36, 0.93]]; face(eye.map(m), [1.5, 0.85, 0.12], 1.5);
      face([[1.66, 0.75, 0.905], [1.76, 0.75, 0.865], [1.76, 0.38, 0.93], [1.66, 0.38, 0.97]].map(m), DARK, 1);
      face([[1.12, 0.86, 0.98], [1.75, 1.22, 0.74], [2.12, 0.80, 0.68], [1.7, 0.84, 0.92]].map(m), RED, 1.0); // brow
      // horns sweep back
      let was = null;
      for (let i = 0; i <= 7; i++) { const t = i / 7, c = [0.75 - 2.9 * t, 1.18 + 1.5 * t - 0.5 * t * t + 0.35 * Math.sin(t * 6), 0.42 + 0.62 * t], w = 0.21 * (1 - t) + 0.012, now = [[0, w, 0], [0, -w * 0.5, w * 0.87], [0, -w * 0.5, -w * 0.87]].map((d) => [c[0] + d[0], c[1] + d[1], c[2] + d[2]]); if (was) for (let k = 0; k < 3; k++) face([was[k], was[(k + 1) % 3], now[(k + 1) % 3], now[k]].map(m), i % 2 ? GOLD : [0.95, 0.42, 0.10], 0.85); was = now; }
      // ear and mane, blown back
      face([[0.55, 0.62, 0.92], [-0.95, 1.02 + 0.1 * Math.sin(T * 5), 1.72], [0.1, 0.0, 1.05]].map(m), RED, 1);
      for (let i = 0; i < 6; i++) { const q = i / 5, y = 0.95 - 1.75 * q, z = 0.35 + 0.62 * Math.sin(q * 3.1), l = 1.7 + 0.5 * Math.sin(i * 2.4), f = Math.sin(T * 6 - i * 0.9) * 0.16; tri(m([0.28, y + 0.20, z]), m([0.28, y - 0.20, z]), m([-l, y * 1.35 + f + 0.25, z * 1.35 + 0.1]), i % 2 ? RED : [1.0, 0.24, 0.05], [1, 1, 0], 1.05); }
      for (let i = 0; i < 3; i++) { const x = 1.0 + i * 0.55; tri(m(jaw([x - 0.22, -1.08, 0.12])), m(jaw([x + 0.22, -1.08, 0.12])), m(jaw([x - 0.75, -1.85 - 0.22 * (2 - i) + 0.1 * Math.sin(T * 6 + i), 0.16])), RED, [1, 1, 0], 1); }
      // whiskers
      let last = null;
      for (let i = 0; i <= 22; i++) { const t = i / 22, l = 5.6 * t, wave = Math.sin(t * 7 - T * 5.5) * 0.62 * t; const c = [3.15 + 0.55 * Math.sin(t * 3.1) - l * t * 0.98, 0.12 + 0.75 * Math.sin(t * 2.2) + wave - 0.2 * t, 0.50 + 1.15 * t], w = 0.055 * (1 - t) + 0.012, now = [[c[0], c[1] + w, c[2]], [c[0], c[1] - w, c[2]]]; if (last) face([last[0], last[1], now[1], now[0]].map(m), [1.15, 0.30, 0.10], 1.1); last = now; }
    }
    // the crest: a red flame on every other rib, small at both ends
    for (let i = 3; i < n - 1; i += 2) {
      const a = rings[i], b = rings[i + 1], s = 1 - i / n;
      const out_ = (q) => { let u = sub(up0, q.Y.map((v) => v * (up0[0] * q.Y[0] + up0[1] * q.Y[1] + up0[2] * q.Y[2]))); const l = Math.hypot(...u); return l < 0.2 ? q.X.map((v) => -v) : u.map((v) => v / l); };
      const ua = out_(a), ub = out_(b), high = R * 0.23 * g * Math.min(1, s * 8 + 0.35) * (1 - 0.62 * s) * (1 + 0.16 * Math.sin(T * 7 - i * 0.7));
      const p0 = a.c.map((v, k) => v + ua[k] * R * a.r * 0.97), p1 = b.c.map((v, k) => v + ub[k] * R * b.r * 0.97), tip = a.c.map((v, k) => v + ua[k] * (R * a.r + high) - a.Y[k] * high * 0.75);
      tri(p0, p1, tip, i % 4 === 1 ? RED : [1.0, 0.30, 0.05], [1, 1, 0], 1.0);
    }
    // the tail: a tuft of flames
    const end = rings[0];
    for (let i = 0; i < 9; i++) { const q = (i / 8 - 0.5) * 2, w = R * 0.075, l = R * (0.95 - 0.42 * Math.abs(q)) * g, s = Math.sin(T * 6 + i) * 0.12; const c = end.c, d = end.Y, x = end.X, z = cross(d, x); const base = (k) => c.map((v, j) => v + x[j] * q * w * 1.1 + z[j] * k * w * 0.4 + d[j] * 4); tri(base(-1).map((v, j) => v + x[j] * w * 0.5), base(1).map((v, j) => v - x[j] * w * 0.5), c.map((v, j) => v - d[j] * l + x[j] * (q + s) * R * 0.52), i % 2 ? RED : [1.0, 0.32, 0.06], [1, 1, 0], 1.05); }
    return { buffer, count };
  };
}
