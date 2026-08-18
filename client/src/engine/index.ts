/**
 * 规则引擎统一出口。
 *
 * 引擎是纯 TypeScript 模块，不依赖 Vue/浏览器 DOM，可在 Node 环境做单元测试。
 * 本地运行版中，引擎运行在浏览器内，替代原本应位于后端的规则引擎（无后端架构）。
 */
export * from './rng';
export * from './dice';
export * from './character';
export * from './battle';
export * from './growth';
export * from './events';
