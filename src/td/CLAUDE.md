# td/ —— 小城守卫战（Kingdom Rush 式塔防）
> L2 | 父级: /CLAUDE.md

建在 Little City 引擎之上的塔防玩法。城镇、地形、墨线着色、小人骨骼、烟团特效全部复用原作；本模块只加"游戏规则 + 角色调度 + 界面"。

## 数据流（单向）
```
sim/level ──> view/town ──> 引擎 resolve ──> TownView（静态城镇，一次性）
玩家输入 ──> main ──> sim 命令 ──> Sim（唯一真相）
每帧: sim.step ──> view/draw.sync（实例对齐）──> view.render ──> overlay ──> hud
```
`sim/` 是纯逻辑，零 DOM、零 three，确定性随机，可单测可重放 —— 移植 Steam（Electron/Tauri）时原样搬走。

## 成员清单
main.ts: 总控，引擎启动、主循环、输入 → 命令、交互模式（选塔位/集结/技能）
sim/: 纯规则层（数据表、关卡、路径、状态、战斗、调度），见 sim/CLAUDE.md
view/: 引擎桥接层（场景生成、美术、小人、同步器、镜头、2D 叠加），见 view/CLAUDE.md
hud/: DOM 界面层（资源条、技能、径向菜单、卡片、样式），见 hud/CLAUDE.md

## 依赖规则
- 层级：td 位于 eslint LAYERS 最后一层（与 ui、app 同级），可引用任何模块。
- sim/ 只能引用 sim/ 内部；view/ 读 sim 不写 sim；hud/ 只读 sim，通过回调把意图交给 main。
- 入口：根目录 index.html（根路径 /），vite.config.ts 的 `game` input；原版城镇在 city.html。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
