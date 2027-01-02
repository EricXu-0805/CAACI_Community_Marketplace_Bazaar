# Illini Market (CAACI Community Marketplace & Bazaar)

> UIUC 校园二手交易 + 社区广场 · 中英双语 · 专为 Champaign-Urbana 华人学生社区设计

- **线上**: https://illinimarket.com
- **GitHub**: https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar
- **发布与审计入口**: [`docs/audit/README.md`](docs/audit/README.md)

## 产品定位

**闲鱼 + 小红书** 混合模式,聚焦 UIUC / CAACI 华协社区。线上已有 H5 版本。当前实现范围和未完成验收见[当前产品范围](docs/release/2026-09-17-current-scope.md)；精确部署与各平台回执由发布总控分别维护，历史审计不是实时状态。

| 模块 | 说明 |
|---|---|
| **二手交易** | 发布/浏览商品,分类 + 多维度筛选 + 搜索,收藏、出价(OBO)、聊天、举报、屏蔽 |
| **广场 (Plaza)** | 官方置顶 + 用户发帖(文字 + 最多 4 图) · 评论回复 · 点赞 · 分享 |
| **私信系统** | 一对一 text/emoji/sticker · 网页私有照片/视频 · 置顶/免打扰/archive · 回复引用 · 已读 · **结构化报价 + meetup** · 在线状态/正在输入；小程序私有媒体独立验收，公共聊天媒体保持关闭 |
| **成交与评分** | accepted offer + 卖家确认形成私有精确成交归属；只有真实双方可互评 |
| **通知中心** | 站内通知 + 原子 reminder · 可选即时 meetup/digest 邮件 · 退订 |
| **个人中心** | 公开短 UID · 资料编辑 · 浏览记录(商品+帖子) · Illini 认证徽章 · 屏蔽列表 |
| **换汇防诈骗** | 四处安全警告:首页/发布/详情/聊天,对标杀猪盘诈骗 |

## 技术栈

```
uni-app (Vue 3 Composition API) + Vite 6 + TypeScript
          │
          ├─ H5 (Vercel, 生产)
          └─ mp-weixin (预留,未上线)

Supabase
  ├─ Postgres (table ACL + RLS + column grants + trigger/RPC)
  ├─ Auth (PKCE flow · email/password · password reset)
  ├─ Storage (item-images/<uid>/... + managed banners)
  └─ Realtime (private exact-conversation channels + source-table RLS)

Vercel Edge API
  ├─ auth/admin/moderation/translation/share/geocode/provider bridges
  └─ protected cron (digest, retention, account deletion, banner GC)
```

## 目录结构

```
/
├── app/                        # uni-app 前端
│   ├── src/
│   │   ├── pages/              # pages.json 当前 28 个页面
│   │   ├── composables/        # 账号、商品、消息、通知、翻译等 33 个 composable
│   │   ├── components/         # UIcon/UButton/ChatThread/导航等公共组件
│   │   ├── utils/              # 工具函数 (friendlyErrorMessage, expandSearch, compressImage, quickTranslate)
│   │   ├── types/              # TypeScript 类型定义
│   │   ├── static/             # 静态资源 (SVG icons, manifest)
│   │   ├── App.vue
│   │   ├── main.ts
│   │   └── pages.json          # 路由 + TabBar
│   ├── vite.config.ts
│   └── package.json
├── supabase/
│   ├── migrations/             # 历史迁移 + 时间戳候选迁移
│   └── _ops/                   # 高风险迁移的 PRECHECK/VERIFY/REGRESSION
├── docs/
│   ├── PRD.md / ROADMAP.md / TRANSCRIPT.md   # 产品文档
│   └── audit/                  # 历史报告 + 2026-07 综合审计/复审
├── api/                        # 认证、翻译、审核、邮件、分享等 Vercel functions
├── vercel.json
└── README.md
```

## 数据库迁移清单

| # | 文件 | 内容 |
|---|---|---|
| 001 | `initial_schema.sql` | profiles / items / conversations / messages / favorites + RLS |
| 002 | `add_negotiable.sql` | items.negotiable (OBO) |
| 003 | `view_count_rpc_and_conv_update.sql` | `increment_view_count` RPC + `last_message_at` trigger |
| 004 | `security_hardening.sql` | reports / blocks 表 + 策略加固 |
| 005 | `notifications_and_price_drop.sql` | 通知表 + 降价自动触发器 |
| 006 | `sold_notification_trigger.sql` | 售出时通知买家 |
| 007 | `search_trigram_index.sql` | pg_trgm GIN 索引(模糊搜索) |
| 008 | `messages_delete_policy.sql` | 消息软删除策略 |
| 009 | `emergency_fixes.sql` | auth 修复 + profile backfill |
| 010 | `plaza_and_uid_and_chat_flags.sql` | 广场三表 + `profiles.uid` + 聊天 pin/mute + `currency_exchange` 分类 |
| 011 | `rls_hardening_and_perf_indexes.sql` | 7 张表 UPDATE WITH CHECK + Storage 路径 + 5 个关键索引 |
| 012 | `rate_limiting_and_dedupe.sql` | 5 张表 BEFORE INSERT 触发器(硬性限流 + 短窗口去重) |
| 013 | `security_patches.sql` | 审计补丁:notifications INSERT deny / conv flag 隔离 / 归一化去重 |
| 014–089 | `supabase/migrations/` | 图片尺寸、Plaza、审核、管理、offer/meetup、通知、微信等后续能力（历史上 014/015 各有重复版本，见审计） |
| 20260717–22… | `supabase/migrations/` + `_ops/` | 公共写入、双向屏蔽、证据/注销、停权/admin、成交评分、FK、Storage、private Realtime、邮件 attribution/claim、Data API 精确 ACL、管理员令牌生命周期、确定性分页、真实 FK 与 ACL 尾部等候选修复；微信密码凭据退役保留为未来重新开放微信身份前的独立兼容门 |
| 20260801–11… | `supabase/migrations/` + `_ops/` | 首版认证隐私 consent、指纹上限 LRU 修复，以及必须按顺序执行的写入暂停桥与有界 churn limiter |

仓库当前共有 204 个 migration SQL 文件：88 条三位数历史迁移、41 条 2026-07
审计候选、3 条后续 2026-07 production tail、6 条 2026-08 前向迁移、1 条 2026-10 客服回信账本候选、1 条 2026-11 社区标题/板块候选（已在 staging、生产应用）、1 条 2026-11 受限账号写入拦截候选（`20261114015420`，已在 staging、生产应用）、1 条 2026-11 社区订阅/收藏、最新回复排序、回复通知与治理动作候选（`20261120100354`，2026-11-26 已在 staging、生产应用）、1 条 2026-11 社区活动（四种来源、网友发起、活动列表、讨论帖与下架动作）候选（`20261120122054`，2026-11-26 已在 staging、生产应用）、1 条 2026-11 网友活动写入开关与文本规整候选（`20261122035253`，2026-11-26 已在 staging、生产应用）、1 条 2026-11 CAACI 活动同步候选（`20261123201501`，2026-11-26 已在 staging、生产应用）、1 条 2026-11 CAACI 缺席计数封顶候选（`20261125004742`，2026-11-26 已在 staging、生产应用）、1 条 2026-11 学校活动逐条刷新与详情核对时间候选（`20261127175345`，2026-12-12 已在 staging、生产应用）、1 条 2026-12 学校活动版主导入与手动刷新候选（`20261207155104`，2026-12-12 已在 staging、生产应用）、1 条 2026-12 网友活动不可见字符整类候选（`20261216021530`，2026-12-18 已在 staging、生产应用）、1 条 2026-12 话题、评论、商品不可见文本候选（`20261216144317`，2026-12-18 已在 staging、生产应用）、1 条 2026-12 删回复不再连带删其下回复候选（`20261222180810`，已在 staging、生产应用）、1 条 2026-12 没有已接受报价的商品标为已售（不指定买家）候选（`20261222182610`，已在 staging、生产应用）、1 条 2026-12 英文长关键词须在词首确认（日常英文句子不再被跨词拼接误拦）候选（`20261223014705`，已在 staging、生产应用）、1 条 2026-12 拉黑后卖家仍可删除商品、标为已售候选（`20261223014707`，已在 staging、生产应用）、1 条 2026-12 连发照片动态、搜索订阅按词匹配、报价重试、举报组理由、过时约见与落选买家提醒六处补漏候选（`20261223073549`，已在 staging、生产应用）、1 条 2026-12 动态正文的译文只由服务端写候选（`20261223172050`，已在 staging、生产应用）、1 条 2026-12 公共写入限额与审核规则候选（`20261223172052`，已在 staging、生产应用）、1 条 2026-12 邮件提醒开关候选（`20261224165903`，已在 staging、生产应用）、1 条 2026-12 搜索订阅把拼车的起点、终点也算进去、话题的英文译文放宽到 8,000 字候选（`20261229171725`，已在 staging、生产应用）、1 条 2026-12 十三个日常词与十二个多义词放行候选（`20261230202314`，已在 staging、生产应用）、1 条 2027-01 已售可在 48 小时内撤回、归档的会话可以取消归档候选（`20270101010000`，已在 staging、生产应用）、1 条 2027-01 作者编辑话题正文与板块候选（`20270101020000`，已在 staging、生产应用）、1 条 2027-01 日常说法放行与广告说法拦截候选（`20270101030000`，尚未应用），以及
41 条 2026-09 前向迁移（`20260916073035` 微信账号关联已有受控数据库应用与托管Auth验证，功能仍未启用，真实微信与旧身份退役保持独立门槛；商品搜索缓存、索引查询及审核文本转换已随审核过的 revision 3 包应用，不能重复运行旧缓存安装脚本；聊天状态/私有媒体、卖家检索、推荐偏好、持久英文及街道检查均有后续迁移。文件数不是任一环境的实际应用证明；其中 `20260914200143` 商品展示权限按语句检查；`20260912024614` 添加商品游标索引；`20260909201600` 商品发布编号重试权限已获批准并在两环境应用；`20260910211948` 修复同用户并发写入突破限额；其余包含 `20260901071645` 英文脏话词条、`20260903013000`
让有过会话的商品可以被卖家删除、`20260903023000` 停用 29 个日常买卖用词、
`20260903030000` 搜索匹配译文标题、`20260903060000` 放行联系方式并把小广告
识别改成四层、`20260903061500` 把误标成英文的中文条目改回 zh、
`20260903070000` 站内活动通知触发器、`20260903080037` 接受 2026-09-03 同意
版本、`20260903090000` 举报处理结果与申诉驳回的站内通知、`20260904060000`
小广告判定改成需要两个信号、`20260904090000` 给下架内容的图片开一个私有桶，以及
`20260905081748` 修复商品通知的屏蔽边界与收藏搜索并发限流、
`20260905184951` 对齐校园地点搜索、`20260905194646` 添加租房与拼车结构化信息及筛选、
`20260905212134` 添加分批商品通知、邮件轮转游标和下架图片持久重试任务、
`20260906091453` 减少新旧搜索的重复计算并限制单次搜索输入。
上述最后五条为 2026-09-06 当时的候选，测试环境验证与正式环境发布需分别记录）。
视频审核候选 `20260919064706` 默认关闭，需审核服务、隐私披露与真实微信验收后单独启用，见 [视频审核运行说明](docs/release/2026-09-19-video-moderation.md)。
后续索引搜索及合成容量证据见 [索引搜索说明](docs/release/2026-09-16-indexed-search-candidate.md)；持续负载和完整恢复仍按[运行与升级清单](docs/release/2026-09-16-operations-and-upgrades.md)分别验收。
有序发布与回滚的历史方案见 [发布准备](docs/audit/2026-09-06-launch-preparation.md)；新批次仍需核对实际对象与版本。
生产 ledger 的 34/38 → 37/38 和“38 条候选”是当时发布追踪的历史口径，
不是当前文件数或当前托管环境证明。前 4 条 2026-08 迁移分别为 08-01 consent、
08-08 fingerprint eviction、`20260811140018` quiescence bridge，以及在
排空证明后执行的 `20260811143207` final limiter。**这 4 条已于 2026-08-14
全部落到生产**：ledger 现为 112 行，DB239 两条分别记为 `20260813184835` /
`20260813185627`，`record_fingerprint` 函数体 md5 = `236e5532c22d63f9a0336e38fc381c82`，
`private.device_fingerprint_rate_limits` 已建（14 行，等于当时的指纹 profile 数），
临时闸门 `private.device_fingerprint_churn_cutover` 已随迁移 DROP，
指纹/profile 数据零漂移。第 5 条 `20260815185833_user_email_language.sql`
新建 `public.user_email_prefs` 与 `set_my_email_language(text)`，让退信提醒和
约见邮件能按收件人自己选的语言发送；它刻意不往 `public.profiles` 加列，
理由写在该迁移的头注释里（`get_my_profile()` 的复合别名被 Plaza ACL 契约按
33 列钉死）。第 6 条 `20260818162716_latin_contact_keywords_need_word_boundaries.sql`
把 `content_moderation_check` 里的 `wechat` / `vx` 两条拉丁关键词挪到保留空格的
副本上、按拉丁词边界匹配：在剥掉分隔符的副本上 `TV, Xbox` 会塌成 `tvxbox`（含
`vx`）、`we chat` 会塌成 `wechat`，触发器因此把卖游戏机和约时间的帖子当联系方式
拒掉。**尚未上生产**，需要 Eric 逐条批准执行。2026-09-03 起平台允许留联系方式
（手机号、微信、邮箱、QQ、Telegram、小红书），`content_moderation_check` 的
contact_info 分支由单独一条迁移删除；客户端镜像 `app/src/utils/contentSafety.ts`
与 `/api/translate` 的出站筛查同步移除，链接与屏蔽词两条规则保留。托管 Realtime canary 的
pg_cron 前置脚本已移出迁移历史，改放 `_ops/hosted_realtime_canary/`——它只在
获批的 staging 项目上执行，生产不装 pg_cron。
合并前生产 ledger 已逐条核对为 34/38；依次完成 145042、152000、161200 三条
生产 tail 后为 37/38；`20260718140000_retire_wechat_password_credentials.sql`
仍待匹配的 passwordless canary，但首版隐藏微信登录并保持 provider fail-closed，
因此该迁移只在未来重新开放微信身份前执行——它是后置兼容门，不是发布阻断项。

⚠️ **ledger 行数不等于已部署迁移数，两个方向都会骗人。** 经 Management API
`/database/query` 应用的迁移会执行但不写 ledger 行；而手工经 MCP 应用的迁移，
`version` 是应用时刻的时间戳、`name` 才是文件名（例如文件 `20260808040313_*`
在生产的 ledger version 是 `20260810184114`）。所以按版本号查存在性会全查不到，
按 `name` 查才准。判断某个对象是否真在生产，用 `scripts/schema-drift-probe.mjs`
或直接读 `pg_proc`/`pg_class`，不要读 ledger。不要在任何现有环境直接盲跑
`db push`。先读最新 [`docs/audit/`](docs/audit/) 报告，按 PRECHECK →
备份/staging → migration → VERIFY/REGRESSION/canary 的顺序执行。

## 本地开发

**前置**: Node `22.x` + npm `10.8.2`（见 `.nvmrc` / package engines），一个
可丢弃的开发 Supabase 项目。Node 20 已不在本仓库支持范围。

```bash
# 1. 装依赖
cd app
npm ci --legacy-peer-deps

# 2. 配环境
# 复制 app/.env.example 到 app/.env，填入:
#   VITE_SUPABASE_URL=https://<your-project>.supabase.co
#   VITE_SUPABASE_PUBLISHABLE_KEY=<sb_publishable-key>
# Legacy rolling fallback only: VITE_SUPABASE_ANON_KEY=<anon-jwt>
#   VITE_BASE_URL=https://your-local-or-staging-app.example
# 非 H5 构建必须显式提供合法 origin；不会静默回退到生产站点

# 3. 跑 migrations
# 新开发库可按仓库迁移建立；生产库必须先做 ledger/schema 对账
# 高风险迁移先运行 supabase/_ops/PRECHECK_*.sql，部署后运行 VERIFY_*.sql

# 4. 启动
npm run dev:h5          # H5 (http://localhost:5173) — Vite only, /api/* 会 404
npm run dev:vercel      # vercel dev (http://localhost:3000) — 同时跑 Vite + /api/* edge functions
npm run dev:mp-weixin   # 微信小程序 (需微信开发者工具)

# 5. 生产构建
npm run build:h5        # 产物在 app/dist/build/h5
npm run build:mp-weixin # 微信小程序产物在 app/dist/build/mp-weixin
npm run type-check      # 只做类型检查

# 6. 浏览器冒烟（本地门；CI 只在受管 secrets 可用时提供非阻断信号）
npm run smoke           # pages.json 28 页 × 亮/暗 + 语义/契约检查

# 7. 全量 deterministic boundary（在仓库根目录）
cd ..
node --test api/*.test.mjs scripts/*.test.mjs app/smoke/*.test.mjs
```

**`dev:vercel` 用途**: 当你需要本地调试 `/api/translate`、`/api/moderate`、`/api/admin` 等
serverless 函数时使用 (Vite 不会 serve `api/*` 文件)。首次使用前需 `vercel login` + 项目链接
(本仓库已 link，`.vercel/` 已存在)。`dev:h5` 适合纯前端开发；`dev:vercel` 适合需要打 API 的场景。

### 冒烟回归 `npm run smoke`

大改动前后跑一遍当回归门：路由清单会与 `pages.json` 对齐，加载全部页面（亮+暗，
WebKit/iOS Safari 引擎），并检查设置页语义、关键源码契约和意外 console/5xx。
CI 已有 smoke job，但当前仍不是 branch protection 的 required check。首次需安装对应浏览器引擎。

- 默认只跑**登出态全页巡检**(无凭据,安全)。
- 想验证**登录态页面与会话门禁**：只能使用无个人数据的专用合成账号，并显式设置
  `SMOKE_EMAIL=<邮箱> SMOKE_PASSWORD=<密码> SMOKE_ACCOUNT_IS_SYNTHETIC=true SMOKE_DATASET_IS_SYNTHETIC=true npm run smoke`。
  CI 中浏览器截图、trace、video 与 artifact 上传全部关闭；带数据的失败证据只在受控本机保存。
  ——凭据走环境变量,不入库；该自动 smoke 只读访问首页、广场、消息、个人、通知和发布页，
  **不会**真正发布商品/帖子或发送聊天消息。真实写路径需使用专用测试账号另行 E2E。
- config 会自动清理 `*_PROXY` 环境变量(本机 Clash 等代理会拦截 localhost 让就绪探针挂起;
  仅影响 Node 探针,浏览器仍直连)。
- 用例在 [app/smoke/](app/smoke/),配置 [app/playwright.config.ts](app/playwright.config.ts)。

## 部署

- **Git 自动部署关闭：`vercel.json` 的 `git.deploymentEnabled` 是 `false`，合并 `main` 不部署前端，**
  CI 也不应用 `supabase/migrations`（见 RUNBOOK「Schema-coupled release order」）；前端只随受监督的 H5 发布到达用户。
  每次验收必须独立核对 `/deployment-manifest.json` 的完整 commit 与当前候选，不得用
  “已合并 main”代替“生产已部署且健康”。仓库里若干
  较早的文档曾写“当前工作树仍是未部署的 release candidate / production NO-GO”，
  那是 2026-07-19 那一刻的快照，2026-08 合了二十来个 PR 之后已经不成立。
- 首版 H5 使用邮箱/密码 + Google，小程序使用邮箱/密码；微信快捷登录隐藏，
  兼容后端保留且 provider 默认由独立 server-only `WECHAT_LOGIN_ENABLED` 开关
  fail-closed；首版保持缺失/false，内容安全凭据不能隐式启用身份登录。
- **2026-08-14 实测已关闭的门**：Google/email provider 在跑（生产有 9 个 Google
  身份）、HIBP 已开、生产已有 2 个未撤销 owner token、DB239 两条迁移已上线。
  **仍未关闭的门**：`RESEND_WEBHOOK_SECRET` 和回调投递需在当次发布前重新核验；Sentry 的三条
  issue rule 在 2026-08-14 曾核实存在且触发，但当前启用状态与投递仍需当次复核；Hosted
  Realtime canary 的 target allowlist 仍是空的、真机验证与双账号写路径全链路
  未跑、生产内容仍是测试垃圾。
- ⚠️ **schema 与前端耦合的改动，合并前（并在带它的 H5 发布前）必须先把迁移应用到生产**，见 RUNBOOK「Schema-coupled release order」。
  2026-08-06 就栽在这里：#221 把 consent 常量升到 `2026-08-01`，配套迁移没跑，
  生产 `record_consent` 只认 `2026-07-18`，于是所有存量和新用户都被锁在
  reconsent 屏上、点同意必 400，直到手工补跑迁移才恢复。
- 历史 2026-07 的 38 条生产候选迁移存在 API/旧客户端/WeChat 凭据/Storage/Realtime/cron/admin token 的顺序依赖；按
  [RUNBOOK 的候选发布顺序](RUNBOOK.md#2026-07-candidate-release-sequence) 执行，不要把目录排序直接等同于生产发布方案。
- **H5**: 直接 `vercel --prod` (或 git push main 自动部署)。`vercel.json` 已配好 rewrites。
- **Supabase Auth Redirect URLs** 必须包含 **`www` 主机**——站点跑在 www，apex 是
  308 跳转，而应用发出的 `redirectTo` 取自 `window.location.origin`，永远是 www 形式。
  只配 apex 会让 Supabase 认为 redirect 不在白名单，整个丢弃并回退到 Site URL，
  登录后的返回路径（含 login-intent nonce）随之丢失。
  - Site URL: `https://www.illinimarket.com`
  - Redirect URLs: `https://www.illinimarket.com/**`（apex 那条保留，两个都留着）
  - 两项均已于 2026-08-14 在控制台改好；此前是 apex-only。

## 安全状态

- RLS、精确 Storage 路径、限流/去重、PKCE 和安全提示等基础已经存在；
- 2026-07 候选新增了跨账号、状态机、迁移和管理员边界回归；
- 历史发布证据为合并前生产数据库已有 34/38 候选迁移、三条 production tail 完成后为 37/38，仅微信凭据退役仍待；候选应用修复及回归脚本仍须以最终 canary 和稳定部署的真实证据为准；
- 当前发布边界和审计使用规则见 [审计索引](docs/audit/README.md)。

**排查入口**: 先读 `docs/audit/README.md` 和 `RUNBOOK.md`；`docs/SECURITY_SETUP.md`
只保留历史 activation 背景与当前安全警告，不能替代候选发布顺序。

## 贡献约定

- 分支:`feature/<topic>` / `fix/<topic>` / `chore/<topic>`
- 提交信息:开头用 `feat:` / `fix:` / `chore:` / `docs:` / `perf:` / `refactor:`
- 新功能带 i18n key 双语文案(`useI18n.ts`)
- DB 变更只新增唯一时间戳 migration，不改已上线历史文件；必须配套 PRECHECK/VERIFY/REGRESSION
- PR 前跑 `npm run type-check`

## Roadmap

当前 release gate 与后续方向详见:
- `docs/audit/README.md` — 审计归档摘要(原始体检报告见 git 历史)
- `docs/ROADMAP.md` — release candidate → staging → production beta 路线图

## License

应用源码为私有、All rights reserved。第三方依赖继续受各自许可证约束；
当前 exception inventory 与确定性许可证漂移门禁见
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) 和
[`docs/NPM_DEPENDENCY_TRIAGE.md`](docs/NPM_DEPENDENCY_TRIAGE.md)。
