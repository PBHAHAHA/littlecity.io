/**
 * [INPUT]: 依赖浏览器 localStorage（不可用时静默退化为"只有第一关"）
 * [OUTPUT]: 对外提供 loadStars() 各关最高星数、saveStars(id, n) 只升不降、isOpen(stars, id) 是否解锁、topOpen(stars, count) 最远开到哪关、loadSeen()/saveSeen(n) 地图上已播过解锁动画的最远关
 * [POS]: td 的进度存档：每关一个星数，过了前一关（≥1 星）才开下一关；map 读它画战役地图并据 seen 决定放哪段解锁动画，game 在结算时写星数
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export type Stars = Readonly<Record<number, number>>;

const KEY = 'td-stars';

export function loadStars(): Stars {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Stars;
  } catch {
    return {};
  }
}

/** 只升不降：重玩一关拿到更少的星，不会抹掉旧成绩 */
export function saveStars(id: number, n: number): void {
  const now = loadStars();
  if ((now[id] ?? 0) >= n) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...now, [id]: n }));
  } catch {
    /* 隐私模式写不进去：这一局照常，只是不留档 */
  }
}

/** 第一关永远开着；其余要通过前一关 */
export const isOpen = (stars: Stars, id: number): boolean => id === 1 || (stars[id - 1] ?? 0) > 0;

/** 最远开到第几关（关卡总数为 count） */
export function topOpen(stars: Stars, count: number): number {
  let id = 1;
  while (id < count && isOpen(stars, id + 1)) id++;
  return id;
}

/* ──────────────────────────────────────────────────────────────────────────
 *  seen：地图上已经"庆祝"过的最远关。开得比 seen 远 = 刚解锁，地图回来时放动画，放完记下
 * ────────────────────────────────────────────────────────────────────────── */
const SEEN = 'td-seen';

export function loadSeen(): number {
  try {
    return Number(localStorage.getItem(SEEN)) || 1;
  } catch {
    return 1;
  }
}

export function saveSeen(n: number): void {
  try {
    localStorage.setItem(SEEN, String(n));
  } catch {
    /* 写不进去：下次地图再放一遍动画而已 */
  }
}
