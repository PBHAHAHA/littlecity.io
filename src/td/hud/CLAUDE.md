# td/hud/ —— 界面层
> L2 | 父级: ../CLAUDE.md

DOM 界面，沿用 Little City 的纸卡片 + 墨线 + 歪圆角。只读 Sim，意图通过回调交给 main。

## 成员清单
hud.ts: 常驻界面，资源条、图鉴/速度/暂停/重开、技能冷却、右下角"开战"按钮（钉在屏幕角落，含提前开波奖励）、开场与结算卡片；最后挂载图鉴弹窗以盖住一切
codex.ts: 图鉴弹窗，上排头像页签（敌人/我方）+ 下方大头像、简介、属性；头像经 portrait 回调取得，开关经 toggle 回调交给 main 暂停/恢复（C 键与 Esc）
dom.ts: h(tag, cls, html) 建元素小工具，hud.ts 与 codex.ts 共用
menu.ts: 径向菜单，空塔位 → 四塔；已建塔 → 升级/集结/出售；悬停回报射程预览；内容不变不重绘
icons.ts: 手绘风内联 SVG 图标库；四塔与援军/火雨为描边+高光的细绘版（rod/spark/guy 小工具），其余为单线小图标
td.css: 全部样式，变量与原作 ui.css 同色

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
