# td/sim/ —— 塔防规则层
> L2 | 父级: ../CLAUDE.md

纯函数式游戏逻辑。整局 = 一个 `Sim` 对象；外界只能通过 sim.ts 的命令修改它。

## 成员清单
data.ts: 平衡表，TOWERS（4 塔 × 3 级）、ENEMIES（5 种蛮族）、SPELLS（援军/火雨）、START、模型倍数（塔/小人/士兵/弓手），调数值只改这里
codex.ts: 图鉴条目表 CODEX（5 敌人 + 弓箭手/士兵/民兵），文案在此，数值全部从 data.ts 派生
level.ts: 关卡数据，LEVEL_1 的 frame（一屏范围）、虫洞 portal（路起点东偏半格）、环虫洞的林子 forest()（向日葵螺旋，留出西侧路与东南正面）、道路折线（三道横腿）、6 个塔位（离路 ≥ 2.6 格）、10 波、地形与装饰布局
path.ts: 道路几何，Chaikin 平滑、累积弧长、pointAt/nearestOnPath/roadCells
state.ts: 状态与实体类型（Enemy/Soldier/Tower/Shot/SimEvent）、createSim、mulberry32 随机
combat.ts: 战斗规则，塔挑最远目标、弹道追踪/落点、士兵拦截、护甲/魔抗结算
sim.ts: 总调度，step 固定顺序推进；build/upgrade/sell/setRally/callWave/cast 命令；stars 结算
sim.test.ts: 回归网，路径几何、经济命令、空防必输、机器人布防必赢且约剩半血、图鉴覆盖全部角色

## 设计要点
- 敌人只存弧长 `dist` + 横向 `lane`，坐标永远由 `pointAt` 推导。
- 事件 `events` 是 sim → view/hud 的唯一通道，每帧由 main 清空。
- `dt` 由 main 切成 ≤ 1/30 的小步；加速 = 每帧多跑几步，规则不变。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
