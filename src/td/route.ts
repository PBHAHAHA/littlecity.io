/**
 * [INPUT]: 依赖浏览器 location
 * [OUTPUT]: 对外提供 levelFromUrl() 读 ?level=N、toLevel(id) 进关、toMap() 回战役地图
 * [POS]: td 的"换页"唯一出口：地图 ↔ 关卡之间一律整页重载（引擎世界、虫洞、林子一次清干净，最稳）；main/game/map 共用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** URL 里的关卡号；没有或不是正整数则为 0（= 去地图） */
export function levelFromUrl(): number {
  const n = Number(new URLSearchParams(location.search).get('level'));
  return Number.isInteger(n) && n > 0 ? n : 0;
}

export const toLevel = (id: number): void => void (location.search = `?level=${id}`);
export const toMap = (): void => void (location.search = '');
