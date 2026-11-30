/**
 * [INPUT]: 依赖 ./route 的 levelFromUrl，./map/map 的战役地图，./game 的一局游戏（动态载入），./hud/td.css 的全局皮肤
 * [OUTPUT]: 无导出；index.html（根路径）的入口脚本
 * [POS]: td 的路由：带 ?level=N 进那一关的战局，否则落在战役地图；引擎（three、资源）只在进关时才加载，地图页轻装上阵
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import './hud/td.css';
import { levelFromUrl } from './route';

if (levelFromUrl() > 0) void import('./game');
else void import('./map/map').then((m) => m.mountMap(document.body));
