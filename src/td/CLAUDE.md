# td/ —— 小城守卫战（Kingdom Rush 式塔防）
> L2 | 父级: /CLAUDE.md

建在 Little City 引擎之上的塔防玩法。城镇、地形、墨线着色、小人骨骼、烟团特效全部复用原作；本模块只加"游戏规则 + 角色调度 + 界面"。

## 数据流（单向）
```
sim/levels ──> view/town(planOf) ──> 引擎 resolve ──> TownView（静态城镇，一次性）
map/scene ──> view/town ──────────────> 同一个引擎（地图小岛）
玩家输入 ──> game ──> sim 命令 ──> Sim（唯一真相）
每帧: sim.step ──> view/draw.sync（实例对齐）──> view.render ──> overlay ──> hud
```
`sim/` 是纯逻辑，零 DOM、零 three，确定性随机，可单测可重放 —— 移植 Steam（Electron/Tauri）时原样搬走。

## 成员清单
main.ts: 路由，?level=N 进战局，否则落在战役地图；两者都动态载入，地图页不付引擎的代价
game.ts: 一局战斗，引擎启动、主循环、输入 → 命令、交互模式（选塔位/集结/技能）；回地图 = 整页重载
route.ts: 换页唯一出口，地图 ↔ 关卡一律整页重载，引擎世界干净清零
progress.ts: 进度存档，localStorage 记各关最高星数（只升不降）与地图已播过的解锁
map/: 战役地图，一座引擎画的小岛，落点旗子 + 解锁动画，见 map/CLAUDE.md
sim/: 纯规则层（数据表、关卡（levels/）、路径、状态、战斗、调度），见 sim/CLAUDE.md
view/: 引擎桥接层（场景生成、美术、小人、同步器、镜头、2D 叠加），见 view/CLAUDE.md
hud/: DOM 界面层（资源条、技能、径向菜单、卡片、样式），见 hud/CLAUDE.md

## 依赖规则
- 层级：td 位于 eslint LAYERS 最后一层（与 ui、app 同级），可引用任何模块。
- sim/ 只能引用 sim/ 内部；view/ 读 sim 不写 sim；hud/ 只读 sim，通过回调把意图交给 main。
- 入口：根目录 index.html（根路径 /），vite.config.ts 的 `game` input；原版城镇在 city.html。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
