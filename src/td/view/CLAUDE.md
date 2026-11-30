# td/view/ —— 引擎桥接层
> L2 | 父级: ../CLAUDE.md

把 Sim 画进 Little City 的 TownView。所有网格都用 `MeshBuilder` 发顶点（颜色 + 图案 + 墨线组），描边、排线、纸纹、昼夜由原作着色器统一处理 —— 这是画风一致的根本保证（规范见 docs/swarm/ART.md）。

## 成员清单
town.ts: 场景生成，TownPlan（地形、路面格子、装饰）→ 引擎 World/Terrain；planOf(level) 把关卡的多路线合并成 TownPlan，战役地图直接构造 TownPlan；整张 48×48 皆为陆地，无海无台座边
trees.ts: 景物树，不走引擎方块，用同款 drawTree 网格按 DECOR_SCALE（2.0）放大后直接摆在地面；只读 plan.seed 与 plan.decor，关卡与地图通用
art.ts: 美术工厂，四种塔 × 三级、空塔位、集结旗、法师水晶、箭/法球/炮弹/流星
portal.ts: 出怪口虫洞，每条路线一个：石环 + 旋转紫色漩涡 + 焦土三个实例；立在路尽头、圆盘朝东（镜头一侧），敌人沿 -x 从它背后走出
body.ts: 角色渲染，Body 类（五段骨骼小人 + 外套 + 额外件 extra + 挂载件 attach + 手持物），raider/soldier/archer 工厂；弓箭手挂载件为弓(attach 到左臂 ARM_L)，额外件为箭袋/腰带/帽羽(挂躯干)
portrait.ts: 图鉴头像烘焙，临时放大主画布、把小人摆在地图内一块空草地、近平视 3/4 正面渲一帧后裁成 256px PNG，首次取用时烘全部并缓存
draw.ts: 同步器，每帧按 id 对齐塔、小人、弹道实例；事件 → 烟团/闪光特效；虫洞旋转；敌人出洞前 1.6 格从 0.55 倍长到 1（Body.grow）；小人"一拍两画"15fps
camera.ts: 固定镜头，fitPose（纯函数）+ frameCamera 把关卡 frame 矩形正好装进屏幕（可让出底部 bottom 像素给面板）；cornersOnGround 把屏幕四角投回地面，供测试校验"不露岛边"；不平移不缩放
camera.test.ts: 每关在 4:3 / 16:10 / 16:9 屏幕上，画面四角必须落在岛内（距岛边 ≥ 1 格）；新关 frame 过大或偏心会在这里亮红灯
overlay.ts: 2D 叠加层，血条、射程虚线圈、技能落点、飘字

## 关键约束
- spawnMesh 会上传几何：弹道走对象池，塔网格按 kind+level 缓存。
- 小人尺寸：敌人约 1.6–3.1 倍镇民，士兵约 1.7 倍；塔整体再乘 TOWER_SCALE（1.3）。
- 头像烘焙：引擎不画地图 0..48 之外的实例，摆位必须在图内；烘焙与还原同在一个 JS 任务里完成，玩家看不到画布被放大；小人正面是 +Z。
- 虫洞：圆盘立在 YZ 平面（Rz(-90°) 竖起水平造型），镜头在东南，敌人从圆盘背后走出被它遮住，出洞即"钻出来"；route().road 去掉起点两排路面，门口是焦土，不铺路不围树篱。
- 树：引擎默认 TREE.scale（1.3）再乘 DECOR_SCALE（2.0）；树不进 World，所以地块规则看不到它们；虫洞周围的林子由 levels/kit.ts 的 forest() 螺旋生成，同样走这里。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
