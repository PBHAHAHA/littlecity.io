/**
 * [INPUT]: 无依赖，纯几何
 * [OUTPUT]: 对外提供 Path 类型、makePath（Chaikin 平滑 + 累积弧长）、pointAt、nearestOnPath、roadCells
 * [POS]: td/sim 的道路几何，被 level.ts 定义关卡、sim.ts 推进敌人、view/town.ts 铺路
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export type P2 = readonly [number, number];

/* ──────────────────────────────────────────────────────────────────────────
 *  Path: 平滑后的折线 + 每个顶点的累积长度
 *  敌人只存一个标量 dist，位置永远由 pointAt(dist) 算出 —— 单一真相源
 * ────────────────────────────────────────────────────────────────────────── */
export interface Path {
  readonly pts: readonly P2[];
  readonly acc: readonly number[];
  readonly length: number;
}

/** Chaikin 切角：每轮把每条边换成 1/4、3/4 两点，拐角变圆，端点保留 */
function chaikin(pts: readonly P2[], rounds: number): P2[] {
  let cur = pts.slice();
  for (let r = 0; r < rounds; r++) {
    const next: P2[] = [cur[0]!];
    for (let i = 0; i < cur.length - 1; i++) {
      const [ax, az] = cur[i]!, [bx, bz] = cur[i + 1]!;
      next.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    next.push(cur[cur.length - 1]!);
    cur = next;
  }
  return cur;
}

export function makePath(waypoints: readonly P2[], rounds = 3): Path {
  const pts = chaikin(waypoints, rounds);
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  return { pts, acc, length: acc[acc.length - 1]! };
}

/** 沿路 dist 处的点，lane 为横向偏移（右手为正），heading 为朝向（0 朝 +z） */
export function pointAt(p: Path, dist: number, lane = 0): { x: number; z: number; heading: number } {
  const d = Math.max(0, Math.min(p.length, dist));
  let lo = 0, hi = p.acc.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (p.acc[mid]! <= d) lo = mid;
    else hi = mid;
  }
  const [ax, az] = p.pts[lo]!, [bx, bz] = p.pts[hi]!;
  const seg = p.acc[hi]! - p.acc[lo]! || 1;
  const t = (d - p.acc[lo]!) / seg;
  const dx = (bx - ax) / seg, dz = (bz - az) / seg;
  return { x: ax + (bx - ax) * t - dz * lane, z: az + (bz - az) * t + dx * lane, heading: Math.atan2(dx, dz) };
}

/** 路上离 (x, z) 最近的点：返回弧长与距离 */
export function nearestOnPath(p: Path, x: number, z: number): { dist: number; gap: number } {
  let best = { dist: 0, gap: Infinity };
  for (let i = 0; i < p.pts.length - 1; i++) {
    const [ax, az] = p.pts[i]!, [bx, bz] = p.pts[i + 1]!;
    const vx = bx - ax, vz = bz - az, len2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / len2));
    const gap = Math.hypot(ax + vx * t - x, az + vz * t - z);
    if (gap < best.gap) best = { dist: p.acc[i]! + t * Math.sqrt(len2), gap };
  }
  return best;
}

/** 路面覆盖的网格列：格心离原始折线（未平滑）不超过 half 的格子 */
export function roadCells(waypoints: readonly P2[], half: number): [number, number][] {
  const out = new Map<number, [number, number]>();
  for (let i = 0; i < waypoints.length - 1; i++) {
    const [ax, az] = waypoints[i]!, [bx, bz] = waypoints[i + 1]!;
    for (let x = Math.floor(Math.min(ax, bx) - half); x <= Math.ceil(Math.max(ax, bx) + half); x++) {
      for (let z = Math.floor(Math.min(az, bz) - half); z <= Math.ceil(Math.max(az, bz) + half); z++) {
        const cx = x + 0.5, cz = z + 0.5;
        const vx = bx - ax, vz = bz - az, len2 = vx * vx + vz * vz || 1;
        const t = Math.max(0, Math.min(1, ((cx - ax) * vx + (cz - az) * vz) / len2));
        if (Math.max(Math.abs(ax + vx * t - cx), Math.abs(az + vz * t - cz)) < half) out.set(x + z * 64, [x, z]);
      }
    }
  }
  return [...out.values()];
}
