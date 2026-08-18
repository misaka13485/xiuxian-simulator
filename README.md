# 修仙模拟器 · 跑团修仙器

一个基于 TRPG 跑团规则的修仙世界模拟器。玩家从一介凡人起步，创建道号与出身、掷骰定命、闯荡修仙界，历经修炼、突破、战斗与奇遇，直至飞升成仙。

当前为**纯前端本地运行版**：规则引擎与本地主持人（GM）全部在浏览器内运行，无需任何后端服务。

## 快速开始

```powershell
cd client
npm install
npm run dev
```

启动后终端会打印本地地址（默认 `http://localhost:5173/`），用浏览器打开即可游玩。

## 技术栈

- **Vue 3** + **TypeScript** + **Vite** + **Pinia**
- 规则引擎与 GM 层为纯 TypeScript 逻辑，无 DOM 依赖，可独立测试
- 响应式设计，适配桌面与移动端浏览器

## 项目结构

```
xiuxian-simulator/
└── client/
    ├── index.html              # 入口 HTML
    ├── vite.config.ts          # Vite 构建配置
    ├── tsconfig.json           # TypeScript 配置
    ├── vitest.config.ts        # 单元测试配置
    ├── package.json
    └── src/
        ├── main.ts             # 应用入口（挂载 App + Pinia）
        ├── App.vue             # 主界面（车卡界面 + 游戏主循环）
        ├── vite-env.d.ts       # Vite 客户端类型声明
        ├── engine/             # 纯规则引擎（无 DOM 依赖）
        │   ├── battle.ts       #   战斗系统
        │   ├── character.ts    #   角色创建（车卡）
        │   ├── dice.ts         #   D100 骰子系统
        │   ├── events.ts       #   随机事件
        │   ├── growth.ts       #   成长 / 突破
        │   ├── rng.ts          #   随机数
        │   └── index.ts        #   引擎出口
        ├── gm/                 # 主持人（GM）抽象层
        │   ├── localGM.ts      #   本地规则 GM（当前实现）
        │   └── types.ts        #   GMProvider 接口定义
        ├── shared/             # 共享类型与常量
        │   ├── types.ts        #   核心类型（角色 / 时间 / 战斗 / 存档）
        │   ├── constants.ts    #   境界 / 属性 / 灵根等常量表
        │   ├── saveSchema.ts   #   存档结构定义
        │   └── time.ts         #   游戏内时间
        ├── world/              # 世界观数据
        │   ├── origins.ts      #   出身模板
        │   ├── spiritRoots.ts  #   灵根体系
        │   ├── sects.ts        #   宗门
        │   ├── regions.ts      #   地域
        │   └── epicLocations.ts#   秘境 / 奇遇地点
        └── store/
            └── game.ts         # Pinia 游戏状态（连接引擎与 GM）
```

## 架构设计

采用三层架构，职责清晰、可独立测试：

1. **引擎层 `engine/`**：纯函数式规则逻辑（骰子、战斗、成长等），无任何 DOM / 框架依赖，可通过 `vitest` 直接单测。
2. **主持人层 `gm/`**：通过 `GMProvider` 接口抽象叙事决策。当前实现 `LocalGM`（本地规则 GM）；未来接入真实大模型时，只需新增一个 `GMProvider` 实现替换即可，无需改动上层。
3. **表现层 `store/` + `App.vue`**：Vue 3 + Pinia 管理游戏状态与 UI 交互，负责渲染叙事流、骰子卡片、选项与状态栏。

## 核心玩法

- **车卡**：创建道号，选择性别与出身，掷骰生成灵根与五维属性（根骨 / 悟性 / 神识 / 身法 / 气运）。
- **D100 骰子**：六级结果判定（大成功 / 成功 / 成功但有代价 / 失败但有转机 / 失败 / 大失败），2d6 伤害波动。
- **境界体系**：炼气 → 筑基 → 金丹 → 元婴 → 化神 → 炼虚 → 合体 → 大乘 → 渡劫 → 真仙（飞升）。
- **修炼突破**：闭关提升修为，修为满后冲击突破，成功则寿元大增，失败可能走火入魔、心魔反噬。
- **回合制战斗**：先攻判定、招式选择、境界压制、减伤与战败分级。
- **自由行动**：在选项之外，可在输入框直接输入任意行动，由 GM 判定结果。

## 可用脚本

在 `client/` 目录下：

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器（Vite，热更新） |
| `npm run build` | 生产构建，产物输出到 `client/dist/` |
| `npm run preview` | 本地预览生产构建产物 |
| `npm run test` | 运行单元测试（Vitest） |
| `npm run typecheck` | 类型检查（vue-tsc） |

## 数据来源

本项目规则依据「跑团修仙器」需求文档实现，相关文档位于同级的 `xiuxian-requirements` 目录：

- [跑团修仙器_需求文档_v2.2.md](../xiuxian-requirements/跑团修仙器_需求文档_v2.2.md)
- [跑团修仙器_基本规则设定_v1.3.md](../xiuxian-requirements/跑团修仙器_基本规则设定_v1.3.md)
- [跑团修仙器_数值设定_v1.2.md](../xiuxian-requirements/跑团修仙器_数值设定_v1.2.md)
- [跑团修仙器_技术架构_v1.2.md](../xiuxian-requirements/跑团修仙器_技术架构_v1.2.md)
- [跑团修仙器_世界观设定_v1.3.md](../xiuxian-requirements/跑团修仙器_世界观设定_v1.3.md)
- [跑团修仙器_前端设计说明_v1.0.md](../xiuxian-requirements/跑团修仙器_前端设计说明_v1.0.md)

## 许可证

MIT License
