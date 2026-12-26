// The way the dragon takes: down out of the lantern it was, under the note, up and round the room, and out.
export function dragonPath(big, small, { width: w, height: h, scroll }) {
  const x = big.x, bottom = big.top + big.height, y = (k) => scroll + h * k;
  const nx = small.x, low = Math.max(small.top + small.height, y(0.5));
  const points = [
    [x, big.top - 700, 0], [x, big.top - 300, 0], [x, big.top, 0], [x, bottom, 0], [x + w * 0.02, bottom + h * 0.10, 40], [x + (nx - x) * 0.45, Math.min(low + h * 0.14, y(0.90)), 220],
    [nx, Math.min(low + h * 0.05, y(0.84)), 240], [Math.min(nx + w * 0.17, w * 0.97), y(0.52), -40], [nx + w * 0.02, y(0.17), -120], [w * 0.50, y(0.24), 60], [w * 0.24, y(0.50), 190], [w * 0.40, y(0.76), 120],
    [w * 0.68, y(0.58), 0], [w * 0.86, y(0.16), -100], [w * 1.12, y(-0.35), -200], [w * 1.4, y(-0.9), -300], [w * 1.7, y(-1.6), -300], [w * 2.2, y(-2.8), -300], [w * 2.9, y(-4.4), -300], [w * 3.7, y(-6.2), -300],
  ];
  const at = (i, t) => {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[Math.max(0, Math.min(points.length - 1, i + k))]);
    return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3));
  };
  const table = [{ d: 0, p: points[0] }];
  for (let i = 0; i < points.length - 1; i++) for (let k = 1; k <= 24; k++) { const p = at(i, k / 24), q = table.at(-1); table.push({ d: q.d + Math.hypot(p[0] - q.p[0], p[1] - q.p[1], p[2] - q.p[2]), p }); }
  const total = table.at(-1).d;
  const along = (d) => {
    d = Math.max(0, Math.min(total - 1, d));
    let a = 0, b = table.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; table[m].d <= d ? (a = m) : (b = m); }
    const k = (d - table[a].d) / (table[b].d - table[a].d || 1);
    return table[a].p.map((v, i) => v + (table[b].p[i] - v) * k);
  };
  const start = table.find((e) => e.p[1] >= bottom - 1 && Math.abs(e.p[0] - x) < 3).d; // the head begins where the lantern ends
  const speed = Math.max(520, w * 0.44);
  const headAt = (T) => start + speed * Math.max(0, T) ** 1.12;
  const path = (T, back) => {
    const p = along(headAt(T) - back), s = headAt(T) - back;
    return [p[0], p[1] + Math.sin(s * 0.012 - T * 2) * 14 * Math.min(1, Math.max(0, T)), p[2]];
  };
  // The note goes along: caught as the dragon passes under it, then hanging from its body.
  const under = table.slice(4 * 24, 7 * 24 + 1); // the first time it comes by, not a later loop
  const meet = under.reduce((best, e) => (e.d > start && Math.abs(e.p[0] - nx) + Math.abs(e.p[1] - low) < Math.abs(best.p[0] - nx) + Math.abs(best.p[1] - low) ? e : best)).d;
  const from = { x: small.x, top: small.top }, hang = big.R * 2.0;
  let T = 0;
  // true once the last of the dragon and the note are out of the window
  const gone = () => {
    const room = big.R * 1.3, out = ([px, py]) => px > innerWidth + room || py < scroll - room;
    return T > 2 && [0, 0.25, 0.5, 0.75, 1].every((k) => out(path(T - 0.35, big.R * 6.6 * k))) && (small.x - small.R > innerWidth || small.top + small.height * small.scale < scroll - 40);
  };
  const carry = (dt) => {
    T += dt;
    return move(dt), gone();
  };
  const move = (dt) => {
    const caught = headAt(T - 0.35) - hang - meet;
    if (caught < 0) return;
    const k = Math.min(1, caught / 420), e = k * k * (3 - 2 * k), p = path(T - 0.35, hang);
    const last = small.x;
    small.x = from.x + (p[0] - from.x) * e; small.top = from.top + (p[1] + 20 - from.top) * e;
    small.swingV += ((last - small.x) * 0.02 - 0) * Math.min(1, dt * 60) * 0.2; small.scale = 1 - 0.46 * e;
  };
  return { path, carry };
}
