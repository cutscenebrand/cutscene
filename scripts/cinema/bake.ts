/**
 * Works out how light falls inside the Cutscene cinema (src/film/house.ts) and keeps it as pictures, so phones only have to look it up.
 * node scripts/cinema/bake.ts <out folder> [looks per point, 300]     writes <wide|tall>.gray (four pictures under each other) and <wide|tall>.bin (light on round things)
 */
import fs from "fs";
import os from "os";
import { Worker, isMainThread, parentPort, workerData } from "worker_threads";
import { ATLAS, BOUNCE, buildHouse, RANGE } from "../../src/film/house.ts";

interface Scene { tri: Float32Array; /** For each triangle: how much it throws back, the first of its three points' texture places. */ look: Float32Array; order: Uint32Array; nodes: Float32Array; lamps: number[][]; points: Float32Array; count: number; height: number; light: SharedArrayBuffer; solid: SharedArrayBuffer; looks: number }

/** Boxes in boxes around the triangles, so a line of sight only asks the ones near it. */
function tree(tri: Float32Array) {
  const n = tri.length / 9, order = Uint32Array.from({ length: n }, (_, i) => i), nodes: number[] = [], mid = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) mid[i * 3 + a] = (tri[i * 9 + a] + tri[i * 9 + 3 + a] + tri[i * 9 + 6 + a]) / 3;
  const build = (from: number, to: number): number => {
    const at = nodes.length / 8, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], ml = [1e9, 1e9, 1e9], mh = [-1e9, -1e9, -1e9]; nodes.push(0, 0, 0, 0, 0, 0, 0, 0);
    for (let i = from; i < to; i++) for (let a = 0; a < 3; a++) { const t = order[i]; for (let c = 0; c < 9; c += 3) { lo[a] = Math.min(lo[a], tri[t * 9 + c + a]); hi[a] = Math.max(hi[a], tri[t * 9 + c + a]); } ml[a] = Math.min(ml[a], mid[t * 3 + a]); mh[a] = Math.max(mh[a], mid[t * 3 + a]); }
    let left = from, right = -(to - from);
    if (to - from > 4) { const wide = mh.map((v, a) => v - ml[a]), axis = wide.indexOf(Math.max(...wide)), list = Array.from(order.subarray(from, to)).sort((a, b) => mid[a * 3 + axis] - mid[b * 3 + axis]); order.set(list, from); const half = (from + to) >> 1; left = build(from, half); right = build(half, to); }
    for (let a = 0; a < 3; a++) { nodes[at * 8 + a] = lo[a] - 1e-4; nodes[at * 8 + 3 + a] = hi[a] + 1e-4; } nodes[at * 8 + 6] = left; nodes[at * 8 + 7] = right; return at;
  };
  build(0, n); return { order, nodes: Float32Array.from(nodes) };
}

const stack = new Int32Array(128), hit = { t: 0, tri: -1, u: 0, v: 0 };
function cast({ tri, order, nodes }: Scene, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number, any: boolean) {
  hit.t = far; hit.tri = -1; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); let top = 0; stack[top++] = 0;
  while (top) {
    const b = stack[--top] * 8, x0 = (nodes[b] - ox) * ix, x1 = (nodes[b + 3] - ox) * ix, y0 = (nodes[b + 1] - oy) * iy, y1 = (nodes[b + 4] - oy) * iy, z0 = (nodes[b + 2] - oz) * iz, z1 = (nodes[b + 5] - oz) * iz;
    const near = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)), away = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)); if (away < 0 || near > away || near > hit.t) continue;
    const left = nodes[b + 6], right = nodes[b + 7]; if (right > 0) {
      // The nearer half first: what is behind the first hit need not be asked.
      const l = left * 8, r = right * 8, ahead = (nodes[l] + nodes[l + 3] - nodes[r] - nodes[r + 3]) * dx + (nodes[l + 1] + nodes[l + 4] - nodes[r + 1] - nodes[r + 4]) * dy + (nodes[l + 2] + nodes[l + 5] - nodes[r + 2] - nodes[r + 5]) * dz > 0;
      stack[top++] = ahead ? left : right; stack[top++] = ahead ? right : left; continue;
    }
    for (let i = left; i < left - right; i++) {
      const k = order[i] * 9, ax = tri[k], ay = tri[k + 1], az = tri[k + 2], ux = tri[k + 3] - ax, uy = tri[k + 4] - ay, uz = tri[k + 5] - az, vx = tri[k + 6] - ax, vy = tri[k + 7] - ay, vz = tri[k + 8] - az;
      const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-10) continue;
      const sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue;
      const t = (vx * qx + vy * qy + vz * qz) / det; if (t > 1e-4 && t < hit.t) { hit.t = t; hit.tri = order[i]; hit.u = u; hit.v = v; if (any) return true; }
    }
  }
  return hit.tri >= 0;
}


if (!isMainThread) {
  const s = workerData as Scene, light = new Float32Array(s.light), solid = new Float32Array(s.solid), w = ATLAS;
  const lamps = Float64Array.from(s.lamps.flatMap((l) => { const [ux, uy, uz, vx, vy, vz] = l.slice(5), n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], size = Math.hypot(...n); return [...l, ...n.map((c) => c / size), size]; }));
  parentPort!.on("message", ({ pass, from, to }: { pass: number; from: number; to: number }) => {
    const out = new Float32Array((to - from) * 4), got = [0, 0, 0, 0];
    for (let i = from; i < to; i++) {
      const p = i * 8, x = s.points[p], y = s.points[p + 1], z = s.points[p + 2], nx = s.points[p + 3], ny = s.points[p + 4], nz = s.points[p + 5], a = Math.random(), b = Math.random(); got.fill(0);
      if (!pass) for (let q = 0; q < lamps.length; q += 15) {
        const group = lamps[q], power = lamps[q + 1], ox = lamps[q + 2], oy = lamps[q + 3], oz = lamps[q + 4], ux = lamps[q + 5], uy = lamps[q + 6], uz = lamps[q + 7], vx = lamps[q + 8], vy = lamps[q + 9], vz = lamps[q + 10], lx = lamps[q + 11], ly = lamps[q + 12], lz = lamps[q + 13], size = lamps[q + 14], cx = ox + (ux + vx) / 2 - x, cy = oy + (uy + vy) / 2 - y, cz = oz + (uz + vz) / 2 - z, reach = Math.sqrt(ux * ux + uy * uy + uz * uz) + Math.sqrt(vx * vx + vy * vy + vz * vz);
        // Nothing to ask when the lamp is under this point's horizon, or shines the other way.
        if ((x - ox) * lx + (y - oy) * ly + (z - oz) * lz <= 0 || cx * nx + cy * ny + cz * nz + (Math.abs(ux * nx + uy * ny + uz * nz) + Math.abs(vx * nx + vy * ny + vz * nz)) / 2 <= 0) continue;
        const d0 = Math.sqrt(cx * cx + cy * cy + cz * cz), rough = (power * size) / (d0 * d0 + 0.01); if (rough < 0.0015 && d0 > reach) continue;
        const looks = Math.min(72, Math.max(8, Math.round(72 * Math.min(1, reach / Math.max(0.3, d0 - reach / 2 > 0 ? d0 - reach / 2 : 0.3))))); let sum = 0;
        for (let j = 0; j < looks; j++) { const f = (j * 0.7548776662 + a) % 1, g = (j * 0.5698402909 + b) % 1, qx = ox + ux * f + vx * g - x, qy = oy + uy * f + vy * g - y, qz = oz + uz * f + vz * g - z, dd = qx * qx + qy * qy + qz * qz, d = Math.sqrt(dd), dx = qx / d, dy = qy / d, dz = qz / d, here = dx * nx + dy * ny + dz * nz, there = -(dx * lx + dy * ly + dz * lz); if (here <= 0 || there <= 0) continue; if (!cast(s, x, y, z, dx, dy, dz, d - 0.004, true)) sum += (here * there) / Math.max(dd, 0.0025); }
        got[group] += (sum / looks) * size * power;
      } else {
        const tx = Math.abs(nx) > 0.7 ? 0 : 1, ty = tx ? 0 : 1, l0 = tx * nx + ty * ny; let ax = tx - nx * l0, ay = ty - ny * l0, az = -nz * l0; const l1 = Math.hypot(ax, ay, az); ax /= l1; ay /= l1; az /= l1; const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
        for (let j = 0; j < s.looks; j++) {
          const f = (j * 0.7548776662 + a) % 1, g = (j * 0.5698402909 + b) % 1, r = Math.sqrt(f), q = g * 6.283185, c = Math.cos(q) * r, e = Math.sin(q) * r, up = Math.sqrt(1 - f), dx = ax * c + bx * e + nx * up, dy = ay * c + by * e + ny * up, dz = az * c + bz * e + nz * up;
          if (!cast(s, x, y, z, dx, dy, dz, 80, false)) continue;
          // Three numbers a corner: across and down in the picture of light, or a place in the list of round things.
          const k = hit.tri * 8, back = s.look[k]; if (!back) continue; const u = hit.u, v = hit.v, m = 1 - u - v;
          if (s.look[k + 7]) { const X = Math.round(s.look[k + 1] * m + s.look[k + 3] * u + s.look[k + 5] * v), Y = Math.round(s.look[k + 2] * m + s.look[k + 4] * u + s.look[k + 6] * v), o = (Y * w + X) * 4; for (let c = 0; c < 4; c++) got[c] += light[o + c] * back; }
          else for (let c = 0; c < 4; c++) got[c] += (solid[s.look[k + 1] * 4 + c] * m + solid[s.look[k + 3] * 4 + c] * u + solid[s.look[k + 5] * 4 + c] * v) * back;
        }
        for (let c = 0; c < 4; c++) got[c] /= s.looks;
      }
      out.set(got, (i - from) * 4);
    }
    parentPort!.postMessage({ from, out }, [out.buffer]);
  });
} else {
  const [, , out, looks = "300", only] = process.argv;
  for (const name of only ? [only] : ["wide", "tall"]) {
    const start = Date.now(), house = buildHouse(name === "tall"), height = house.pack(), tri: number[] = [], look: number[] = [], points: number[] = [];
    const cross = (u: number[], v: number[]) => { const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); return n.map((c) => c / l); };
    for (const q of house.quads) {
      const at = (f: number, g: number) => q.o.map((c, i) => c + q.u[i] * f + q.v[i] * g), [x, y, w, h] = q.box, n = cross(q.u, q.v), back = BOUNCE[q.surface];
      for (const [a, b, c] of [[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 1], [0, 1]]]) { tri.push(...at(a[0], a[1]), ...at(b[0], b[1]), ...at(c[0], c[1])); look.push(back, ...[a, b, c].flatMap(([f, g]) => [x + f * (w - 1), y + g * (h - 1)]), 1); }
      // A point at the very edge would look out through the wall next to it.
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const f = Math.min(1 - 0.03 / q.w, Math.max(0.03 / q.w, i / (w - 1))), g = Math.min(1 - 0.03 / q.h, Math.max(0.03 / q.h, j / (h - 1))), p = at(q.w < 0.07 ? 0.5 : f, q.h < 0.07 ? 0.5 : g); points.push(...p.map((c, k) => c + n[k] * 0.006), ...n, (y + j) * ATLAS + x + i, 0); }
    }
    const flat = points.length / 8; let count = 0;
    for (const { surface, geometry } of house.solids) {
      const p = geometry.attributes.position, n = geometry.attributes.normal, index = geometry.index, total = index ? index.count : p.count, back = BOUNCE[surface];
      for (let i = 0; i < total; i += 3) { const ids = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k)); for (const id of ids) tri.push(p.getX(id), p.getY(id), p.getZ(id)); look.push(back, ...ids.flatMap((id) => [count + id, 0]), 0); }
      for (let i = 0; i < p.count; i++) { const nn = [n.getX(i), n.getY(i), n.getZ(i)]; points.push(p.getX(i) + nn[0] * 0.012, p.getY(i) + nn[1] * 0.012, p.getZ(i) + nn[2] * 0.012, ...nn, count + i, 1); }
      count += p.count;
    }
    for (const b of house.blocks) { const at = (f: number, g: number) => b.o.map((c, i) => c + b.u[i] * f + b.v[i] * g); tri.push(...at(0, 0), ...at(1, 0), ...at(1, 1), ...at(0, 0), ...at(1, 1), ...at(0, 1)); look.push(...Array(16).fill(0)); }
    const all = points.length / 8, scene: Scene = { tri: Float32Array.from(tri), look: Float32Array.from(look), ...tree(Float32Array.from(tri)), lamps: house.lamps.map((l) => [l.group, l.power, ...l.o, ...l.u, ...l.v]), points: Float32Array.from(points), count, height, looks: +looks, light: new SharedArrayBuffer(ATLAS * height * 16), solid: new SharedArrayBuffer(count * 16) };
    console.log(name, `${ATLAS}x${height}`, "flat points", flat, "round points", count, "triangles", tri.length / 9, "lamps", house.lamps.length);
    const crew = Array.from({ length: Math.max(1, (os.cpus().length - 2) / (only ? 2 : 1)) }, () => new Worker(new URL(import.meta.url), { workerData: scene, execArgv: process.execArgv })), light = new Float32Array(scene.light), solid = new Float32Array(scene.solid), direct = new Float32Array(all * 4), total = new Float32Array(all * 4);
    for (let pass = 0; pass < 4; pass++) {
      const now = new Float32Array(all * 4); let next = 0, open = 0;
      await new Promise<void>((done) => crew.forEach((w) => { const more = () => { if (next < all) { w.postMessage({ pass, from: next, to: (next = Math.min(all, next + 600)) }); open++; } else if (!open) done(); }; w.removeAllListeners("message"); w.on("message", (m: { from: number; out: Float32Array }) => { now.set(m.out, m.from * 4); open--; more(); }); more(); }));
      console.log(name, "pass", pass, ((Date.now() - start) / 1000).toFixed(0), "s"); if (!pass) direct.set(now); for (let i = 0; i < total.length; i++) total[i] = direct[i] + (pass ? now[i] : 0);
      for (let i = 0; i < all; i++) { const to = points[i * 8 + 7] ? solid : light, k = points[i * 8 + 6] * 4; for (let c = 0; c < 4; c++) to[k + c] = total[i * 4 + c]; }
    }
    crew.forEach((w) => w.terminate());
    // A light touch against grain, inside each piece only; then its edge is carried on into the gap around it.
    const byte = (v: number) => Math.round(255 * Math.sqrt(Math.min(1, v / RANGE))), gray = Buffer.alloc(ATLAS * height * 4);
    for (const { box: [x, y, w, h] } of house.quads) for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) { const a = Math.min(w - 1, Math.max(0, i)), b = Math.min(h - 1, Math.max(0, j)); for (let c = 0; c < 4; c++) { let sum = 0, k = 0; for (const [f, g, m] of [[0, 0, 4], [1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1]]) { const X = a + f, Y = b + g; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; sum += light[((y + Y) * ATLAS + x + X) * 4 + c] * m; k += m; } gray[(c * height + y + j) * ATLAS + x + i] = byte(sum / k); } }
    fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(`${out}/${name}.gray`, gray); fs.writeFileSync(`${out}/${name}.bin`, Buffer.from(Array.from(solid, byte)));
    console.log(name, "done in", ((Date.now() - start) / 1000).toFixed(0), "s");
  }
}
