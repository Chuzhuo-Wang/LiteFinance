# 轻悦生活账 · LiteFinance

## 快速体验

在项目根目录用 PowerShell 运行以下命令。已安装依赖时可跳过 ci。根目录的旧 Vue 模板只作备份，请使用 client 工程。

```powershell
npm.cmd --prefix client ci
npm.cmd --prefix server ci
npm.cmd --prefix client run dev:h5
```

打开终端输出的本地地址。演示账本按当前日期生成 4 个月 220 笔账单，存储在本机。我的 → 重置演示数据。登录后独立记账，演示数据不会上传。

## MySQL 和 API

本地 MySQL 8，127.0.0.1:3306，账号 litefinance_user，数据库 litefinance 和 litefinance_test。首次运行配置脚本会隐藏密码输入，创建 server/.env 并检查两个库。Base64 只是为保留密码中的特殊字符，仍须将文件视为明文凭据。若已有文件，直接编辑，不会覆盖。若出现 PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED，向本机数据库管理员取得该实例的 public_key.pem，配置 DB_PUBLIC_KEY 为可信公钥路径。

```powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\server\configure.ps1
npm.cmd --prefix server start
```

启动服务创建 database/schema.sql 中的表，不覆盖现有数据。健康检查 http://127.0.0.1:3000/health 。开发服务器代理 /api，生产 H5 需自行配置反向代理。当前服务只监听本机。

## 微信与构建

```powershell
npm.cmd --prefix client run build:h5
npm.cmd --prefix client run build:mp
```

微信开发者工具导入 client/dist/build/mp-weixin，用本人的小程序 AppID。仅本机模拟器开发时使用本地接口。真实设备需可达的 HTTPS 服务和域名配置，修改 client/src/store.js 的非 H5 基址重新打包。服务端 server/.env 填写 WX_APP_ID 和 WX_APP_SECRET 后重启。微信首次登录需在两分钟内绑定或注册。禁止将密钥放到前端。

## 回归

```powershell
npm.cmd --prefix server test
$env:RUN_MYSQL='1'
npm.cmd --prefix server test
Remove-Item Env:RUN_MYSQL
```

默认跳过真实 MySQL 用例，显式开启后只对 litefinance_test 建表并写入随机测试用户。另见 [阶段记录](docs/testing/第四阶段.md) 和 [设计资料](docs/architecture/系统设计.md)。
## 第五阶段交付索引

- D01–D05 前端 client、后端 server、建表 database/schema.sql、演示数据 client/src/store.js 中的 sample、本运行指南。
- D06–D10 [需求](docs/requirements/轻悦生活账-需求规格说明书.md)、[架构](docs/architecture/系统设计.md)、[ER 图与数据库设计](docs/architecture/数据库设计.md)、[实际 API](docs/api/运行版接口.md)、[UI 规范](docs/design/界面规范.md)。
- D11 [验收报告](docs/testing/第五阶段验收.md)。
- D12–D17 [说明书、H5 与微信模拟器截图、答辩 PPT、演讲稿、问答和代码讲解](docs/delivery/)。

微信项目 AppID 已配置，微信开发者工具已验证五个页面。模拟器连接电脑上的服务，手机端需设置 $env:VITE_API_BASE 为部署的 HTTPS 地址（含 /api/v1）后重新构建。服务端微信密钥只在本机配置，不提交仓库。

## 微信联调补充验证

在根目录运行下列命令。第一条仅用于本机安全输入小程序密钥，保留原数据库配置。成功后重启当前 Node.js 后端进程使配置生效。第二条只检查配置是否存在与格式，不输出凭据。

```powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\server\configure-wechat.ps1
npm.cmd --prefix server run check:wechat
```

模拟器在「我的 → 登录 / 注册 → 微信登录」进入。首次授权后两分钟内登录已有账号或注册新账号完成绑定。退出后再次微信登录，对照 H5 上同账号的账单。手机调试时在 client/.env.local 设置 VITE_API_BASE=https://实际后端域名/api/v1（不带末尾斜杠），重新构建 mp-weixin；后端必须已通过 HTTPS 部署，微信平台配置对应域名。不要将 AppSecret 放进前端。

补充回归为 7 个测试文件、19 项通过，微信身份交换使用测试替身，绑定与跨端读取在 litefinance_test 上执行。模拟器已验证微信登录入口。真实微信身份交换与绑定已验证，用户确认一键登录及 H5 与微信模拟器账单同步成功。用户已确认安卓手机热点调试成功，正式 HTTPS 环境仍待验证。
