# 轻悦生活账 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 12 月 22 日交付可在 H5 和微信小程序演示的个人理财课程作品。

**Architecture:** client 与 server 分离，MySQL 负责一致性。资金写入走统一事务，统计与成长分析分开。

**Tech Stack:** Uni-app Vue 3 JavaScript、Pinia、Express、mysql2、Vitest、Supertest。

**Spec:** [需求](../../requirements/轻悦生活账-需求规格说明书.md) · [架构](../../architecture/系统设计.md) · [数据](../../architecture/数据库设计.md) · [接口](../../api/接口设计.md)

## Global Constraints

第三阶段先确定 UI 规范及原型，第四阶段才执行下列任务。按需求工程约束使用 MySQL 8.x 和参数化 SQL，组件化、JSDoc、双端验证。首日并行准备本人微信注册，核实 MySQL 服务及客户端、HBuilderX 和微信开发者工具。不得覆盖用户代码或连接真实业务库跑测试。

## Review Focus

① 转账重复与半提交（3）  
② 金额精度与并发修改（4）  
③ 跨月退款及并发超退（5）  
④ 多来源储蓄退回（6）  
⑤ 换号后缓存串用户（8）

## 执行节奏

12 月 19 日优先 1～4，20 日 5～8，21 日 9～10 与回归，22 日留给修复及答辩。时间为目标，缺口单列。每项涉及的 UI 按第三阶段规范实现，文件花括号表示逐一展开。测试脚本从 server 运行 Vitest，配置包含 client 测试和 Vue 插件。首项先装测试工具并建可加载的空入口。每个接口任务同步更新 server/src/app.js，各页面登记 client/pages.json。

### Task 1 · 双端骨架

**文件** client/{App.vue,main.js,pages.json,manifest.json,package.json} server/{package.json,src/app.js} database/schema.sql  
**契约** 环境配置 → createApp(config):Express

- [ ] 在 server/tests/t1.test.js 写失败用例，覆盖双端五入口构建与 GET /health 无数据库时返回 503。
- [ ] 在 server 执行 `npm test -- tests/t1.test.js`，确认因预期断言失败。
- [ ] 核对模板差异，初始化 Git、锁文件、ESLint、Prettier、Vitest、Supertest、Pinia 和 SCSS，按数据字典在空测试库建表，连接成功返回 200。记录实际工具与依赖版本，单测隔离生产库。
- [ ] 重跑同一命令并运行 `npm test`，要求全部通过。双端复核相关交互，记录未测项。
- [ ] 审查差异，按文件提交 `feat: 双端骨架`，排除密钥、上传文件和构建产物。

### Task 2 · 身份隔离

**文件** server/src/identity/session.js client/stores/session.js client/pages/auth/index.vue  
**契约** createApp(config) → authenticate(token):User

- [ ] 在 server/tests/t2.test.js 写失败用例，覆盖错误密码、退出后复用令牌、改密后旧会话均返回 401。
- [ ] 在 server 执行 `npm test -- tests/t2.test.js`，确认因预期断言失败。
- [ ] 实现注册登录、bcryptjs、JWT 会话、资料修改及退出，Zod 校验，日志脱敏。
- [ ] 重跑同一命令并运行 `npm test`，要求全部通过。双端复核相关交互，记录未测项。
- [ ] 审查差异，按文件提交 `feat: 身份隔离`，排除密钥、上传文件和构建产物。

### Task 3 · 资金内核

**文件** server/src/ledger/{post,accounts,categories}.js client/pages/me/index.vue  
**契约** authenticate(token) → post(userId,key,command):Result

- [ ] 在 server/tests/t3.test.js 写失败用例，覆盖① 同键转账重试仅扣一次，第二行失败全部回滚；跨用户账户返回 404。
- [ ] 在 server 执行 `npm test -- tests/t3.test.js`，确认因预期断言失败。
- [ ] 实现用户行锁、请求摘要、开户、默认账户、转账、恢复归档、分类隐藏与迁移、我的页面。
- [ ] 重跑同一命令并运行 `npm test`，要求全部通过。双端复核相关交互，记录未测项。
- [ ] 审查差异，按文件提交 `feat: 资金内核`，排除密钥、上传文件和构建产物。

### Task 4 · 记账与流水

**文件** server/src/ledger/bills.js client/pages/{home,record,detail}/index.vue client/domain/money.js  
**契约** post(userId,key,command) → saveBill(input):Bill

- [ ] 在 server/tests/t4.test.js 写失败用例，覆盖② 0.1+0.2 得 30 分，负余额须确认，改账户后旧余额恢复，旧版本拒绝。
- [ ] 在 server 执行 `npm test -- tests/t4.test.js`，确认因预期断言失败。
- [ ] 实现整数键盘、连续记账、默认日期账户、流水搜索分页、详情编辑、二次确认删除及金额隐藏。
- [ ] 重跑同一命令并运行 `npm test`，要求全部通过。双端复核相关交互，记录未测项。
- [ ] 审查差异，按文件提交 `feat: 记账与流水`，排除密钥、上传文件和构建产物。

### Task 5 · 退款与统计

**文件** server/src/{ledger/refunds,reports/summary}.js client/pages/{stats,calendar}/index.vue  
**契约** post(userId,key,command) → summary(userId,range):Summary

- [ ] 在 server/tests/t5.test.js 写失败用例，覆盖③ 11 月 500 元支出、12 月退 200 元，11 月净额 300，12 月收入零；并发超退失败。
- [ ] 在 server 执行 `npm test -- tests/t5.test.js`，确认因预期断言失败。
- [ ] 实现原单退款、版本冲突处理、日周月年汇总、跨年周、日历、分类排行、uCharts 三类图及空态。
- [ ] 重跑同一命令并运行 `npm test`，要求全部通过。双端复核相关交互，记录未测项。
- [ ] 审查差异，按文件提交 `feat: 退款与统计`，排除密钥、上传文件和构建产物。

### Task 6 · 预算与储蓄

**文件** server/src/ledger/{budgets,goals}.js client/pages/plan/index.vue  
**契约** summary(userId,range), post(userId,key,command) → progress(goalId):Goal

- [ ] 在 server/tests/t6.test.js 写失败用例，覆盖④ 甲乙存入 600 和 400 后关闭逐户退回，资产不变；预算 79%、80%、100%、101% 分级正确。
- [ ] 在 server 执行 `npm test -- tests/t6.test.js`，确认因预期断言失败。
- [ ] 实现复制预算、分类限额、剩余日均、目标创建存取关闭、余额不足拒绝及计划页。
- [ ] 重跑同一命令并运行 `npm test`，要求全部通过。双端复核相关交互，记录未测项。
- [ ] 审查差异，按文件提交 `feat: 预算与储蓄`，排除密钥、上传文件和构建产物。

### Task 7 · 反思与成长

**文件** server/src/{ledger/reflections,reports/history}.js client/domain/growth.js client/pages/report/index.vue  
**契约** summary(userId,range) → analyze(summary,history):Report

- [ ] 在 server/tests/t7.test.js 写失败用例，覆盖无数据不评分，缺预算重新归权，零基期不除零，连续 6/7/30 天徽章边界。
- [ ] 在 server 执行 `npm test -- tests/t7.test.js`，确认因预期断言失败。
- [ ] 实现补评、五维评分、月度对比、可核算建议和十项徽章，对每项阈值前后做参数化测试。
- [ ] 重跑同一命令并运行 `npm test`，要求全部通过。双端复核相关交互，记录未测项。
- [ ] 审查差异，按文件提交 `feat: 反思与成长`，排除密钥、上传文件和构建产物。

### Task 8 · 平台与隐私

**文件** client/platform/index.js client/stores/drafts.js server/src/media/files.js  
**契约** authenticate(token) → upload(file,purpose):MediaId

- [ ] 在 server/tests/t8.test.js 写失败用例，覆盖⑤ A 离线草稿及延迟响应不能出现在 B，非本人图片 404，伪造格式拒绝。
- [ ] 在 server 执行 `npm test -- tests/t8.test.js`，确认因预期断言失败。
- [ ] 接入六类平台能力、头像和凭证、缓存提示、手动重试、主题切换及统一加载错误反馈。
- [ ] 重跑同一命令并运行 `npm test`，要求全部通过。双端复核相关交互，记录未测项。
- [ ] 审查差异，按文件提交 `feat: 平台与隐私`，排除密钥、上传文件和构建产物。

### Task 9 · 微信绑定

**文件** server/src/identity/wechat.js client/pages/auth/index.vue  
**契约** authenticate(token) → exchange(code):Session|Ticket

- [ ] 在 server/tests/t9.test.js 写失败用例，覆盖票据重放、错密码绑定、重复绑定失败，缺配置仍可密码登录。
- [ ] 在 server 执行 `npm test -- tests/t9.test.js`，确认因预期断言失败。
- [ ] 接入微信交换与绑定，记录注册配置步骤，用真实 AppID 联调新建、绑定及双端复登。
- [ ] 重跑同一命令并运行 `npm test`，要求全部通过。双端复核相关交互，记录未测项。
- [ ] 审查差异，按文件提交 `feat: 微信绑定`，排除密钥、上传文件和构建产物。

### Task 10 · 演示与交付

**文件** database/seed.sql server/src/demo/reset.js README.md docs/testing/验收.md  
**契约** createApp(config) → resetDemo(userId):Count

- [ ] 在 server/tests/t10.test.js 写失败用例，覆盖普通账号重置返回 403，两次重置后笔数一致且普通用户数据不变。
- [ ] 在 server 执行 `npm test -- tests/t10.test.js`，确认因预期断言失败。
- [ ] 播种 4 个账户和 3～6 个月 200～500 笔数据，执行双端流程并逐项核对 D01～D17。
- [ ] 重跑同一命令并运行 `npm test`，要求全部通过。双端复核相关交互，记录未测项。
- [ ] 审查差异，按文件提交 `feat: 演示与交付`，排除密钥、上传文件和构建产物。

## 第五阶段发布门槛

- [ ] code-review 逐项核对鉴权、事务、资金恒等式、平台差异，新增回归用例复现并修复发现的问题。
- [ ] verification-before-completion 重新执行全量测试、双端构建和实机流程，记录命令、版本、日期、结果和截图。未实测部分不得标通过。
- [ ] 在 docs/delivery/ 汇总 D01～D11 对应路径及验证结果，依据真实截图制作 D12～D17 的 Word、双端截图、PPT、演讲稿、问答与代码讲解，按 README 从空库复演。
