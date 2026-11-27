# Little City - 手绘城镇建造器 + 小城守卫战塔防
TypeScript 6 + three.js 0.187 + Vite 8 + Vitest 5 + ESLint 10（Node ≥ 22.12）

<directory>
src/ - 游戏源码，按层组织（core → style → world/terrain → resolve/rules → scenario → gen/parts → life/render → ui/app/td）
src/td/ - 小城守卫战：Kingdom Rush 式塔防，复用整个引擎 (3子目录: sim, view, hud)
scenarios/ - 用代码搭的城镇样例，测试与截图共用
gallery/ - 零件陈列页
tests/ - 端到端与跨模块测试
tools/ - 截图、跑分、SEO、音乐等 CLI
docs/ - 设计文档；docs/swarm/ART.md 是画风圣经，CONTRACTS.md 是冻结接口
public/ - 静态资源（音乐、图标、指南图）
</directory>

<config>
index.html - 根路径 / 的入口：小城守卫战（塔防，src/td）
city.html - 原作城镇建造器入口（/city.html）
vite.config.ts - 多页面构建：game（index.html）、city、gallery、move
eslint.config.js - 纯度禁令 + 分层导入规则（td 在最后一层）
vitest.config.ts - unit / e2e 两个项目
</config>

法则: 极简·稳定·导航·版本精确
