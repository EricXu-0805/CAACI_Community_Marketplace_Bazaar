# DECISIONS

本文件放 Eric 和 CAACI 主席/董事会的决定。已定的写日期和出处；待定的写现状、选项、建议、谁定、截止任务。计划自己能定的技术选择写在 [SPEC.md](SPEC.md) 和 [ENGINEERING.md](ENGINEERING.md)，不进这里。

Eric 答复待定项：在 PR #369 或 V5 草稿 PR 留言「D-xx：选 A（补充说明）」（E14）。OMO 把答复抄进本文件，状态改为已定，写上日期和留言链接。OMO 不替 Eric 选；依赖未定项的任务跳过，在 STATUS 写明在等哪个编号。

## 已定

- **D-01 板块名**（2026-11-12，Eric 弹窗）：slug 不变。campus-life 校园日常 / Campus life；settling-market 落脚香槟 / Settling in；alumni-career 学长学姐说 / Ask alumni；events-social 找搭子 / Find a buddy；local-deals 吃喝好店 / Around town。Eric 的要求是「拟人化一点」「做好中英文配套」。每个板块收什么、示例标题见 SPEC §3。
- **D-02 导航分两步**（2026-11-12，Eric 弹窗）：P2.3 只把「广场」改名「社区」，tab 顺序和 pagePath 不变。P4.10 在活动接通后把中间的「发布」换成「活动」，tab 变为「社区｜二手｜活动｜消息｜我的」，启动页改为 pages/plaza/index，原「首页」改称「二手」；发商品入口移到二手页标题栏「＋ 发布」，发话题入口在社区页标题栏「＋ 发话题」。第二步的 tab 名单取自 D-24 采用的 homepage.md ⑩。
- **D-03 视觉先出稿再选**（2026-11-12，Eric 弹窗）：A 纸本书院 / B 白底高密 / C 图文双列三张稿（390 与 1280，结构按 D-24）给 Eric 选，Eric 倾向 A。选定（D-35）之前，代码不动现有视觉样式。
- **D-04 品牌主色**（2026-11-12，Eric 弹窗）：统一为 #B9452C，替换 uni.scss 的 #C74A2F 和对应阴影 rgba(199,74,47,…)（P1.4）。
- **D-05 发帖默认「话题」**（2026-11-12，Eric 弹窗）：话题有标题和板块；「动态」作为次选项保留，2027-01 评估去留（P6.1）。
- **D-06 测试库**（2026-11-12，Eric 弹窗）：用 staging-smoke（hygkwxugskijadgfisji）。Eric 本人确认只有合成数据（D-29），并应用 20261112120000（P2.6）。OMO 只拿公开 anon key 和合成账号 A/B/C，不持有 service_role 或 Supabase PAT。
- **D-07 工作站权限**（2026-11-12，tony-ws 核对，Eric 已配置）：GitHub 细粒度令牌只限 EricXu-0805/CAACI_Community_Marketplace_Bazaar（Contents、Pull requests、Workflows 读写；Actions、Commit statuses 只读；没有 Variables）；rootless podman 5.7；没有 sudo；Vercel CLI 已登录 ericxu-0805。
- **D-08 运营四项先由 Eric 兼任**（2026-11-12，Eric 弹窗）：内容维护、回复承接、举报处理、活动信息核对，Eric 先兼任，另指定一位轮值伙伴（人选与小时数见 D-28 和「运营负责人」）。
- **D-09 试点指标恢复 V2**（2026-11-12，Eric 弹窗）：求助帖 24 小时真人回复率 70%、D7 留存 25%（n≥40）、邀请 30–60 人、10–15 位贡献者、60 条审核样例；先做 5–8 人的主持任务测试。定义见「试点指标」。
- **D-10 活动页四类来源**（2026-11-12，Eric 弹窗）：CAACI 官网、官方账号转发的合作组织活动、用户发起、UIUC 学校活动。Eric 原话：「关键就是不能乱，这个得思考一下怎么处理」。防乱规则写在 SPEC 6.7.1。
- **D-11 官网 PR**（2026-11-12，Eric 弹窗）：授权 OMO 从 fork 向 a2751012962/caaciorg 提 PR，新增 GET /api/public-events，由官网维护者审阅合并。OMO 不碰 Brevo 和周报 cron。fork 权限见 D-31。
- **D-12 H5 与小程序同时发布**（2026-11-12，Eric 弹窗）：Eric 没有采纳网页先行的建议。如果 D-30 查出要换类目或换主体，这一条由 Eric 重议。
- **D-13 官方内容账号**（2026-11-12，Eric 弹窗）：协会公用邮箱对应的站内账号，环境变量 COMMUNITY_OFFICIAL_PROFILE_ID。staging 与生产的 profile id 由 Eric 提供（E6）。2026-12-24 发布负责人改定：用负责人自己的站内账号；协会公用邮箱的账号注册后可以并列（D-72 第 6 项 e）。2026-12-25 发布负责人再定：协会的账号这次不注册，首批帖子都由负责人自己的账号发。
- **D-14 V5 文件结构**（2026-11-12，Eric 弹窗）：精简为 8 个文件（README、STATUS 加 STATUS_LOG、BACKLOG、SPEC、ENGINEERING、RUNBOOK、DECISIONS、OMO_PROMPT），旧材料进 appendix/；放分支 codex/community-plan-v5，开草稿 PR，不合 main（E1）。
- **D-15 公开 demo**（2026-11-12，Eric 弹窗）：品牌、板块名与视觉定稿后，更新到原网址 https://illini-community-demo.vercel.app/（以后可换新域名），保留旧部署可回退（BRAND.7）。
- **D-16 配置修正四项**（2026-11-12，Eric 弹窗）：npm 版本声明与 CI 一致（Node 22 自带的 npm 10.9.x）；缺 PostgreSQL 17 时 CI 下测试失败而不是静默跳过，并支持 PG_BIN_DIR；品牌色统一 #B9452C；Playwright 升到 1.65.0（1.61 起支持 Ubuntu 26.04，1.65.0 于 2026-11-05 发布），CI 不再固定 Ubuntu 24.04（P1.2–P1.5）。
- **D-17 先开工**（2026-11-12，Eric 弹窗）：V5 写完 OMO 就开工，先做不依赖视觉稿的任务（清单在 OMO_PROMPT）。
- **D-18 Vercel 护栏**（2026-11-12，Eric 弹窗）：工作站的 Vercel CLI（ericxu-0805，Pro 团队，能碰生产项目）禁止 vercel deploy --prod、禁止 vercel env pull，只能 link 到测试或预览项目；P1.13 只 link demo 项目。
- **D-19 #369 原分支续改**（2026-11-12，Eric 弹窗）：在 codex/community-topics-20261112 上继续改，保留已通过的部分。
- **D-20 产品改名**（2026-11-12，Eric 与 CAACI 主席讨论后在弹窗选定）：「玉米地 / Cornfield」，全称「玉米地 · 伊利诺伊华人论坛 / Cornfield · Chinese community in Illinois」。理由：market 听起来不像论坛；留学圈本来就把 UIUC 叫玉米地；名字不含 Illini、UIUC 等学校商标词。Eric 原话：「玉米地挺好的，后面我们的奖励 points 或者会员积分可以叫玉米粒，但是后面可能想把整个伊利诺伊州都加进来，所以这个也得考虑一下长期的协同」。naming.md 写的全称「香槟华人论坛」作废。
- **D-21 州级品牌加地区**（2026-11-12，Eric 弹窗）：首发只开「香槟 Champaign-Urbana」（slug cu）；帖子在 P2 就加地区字段（REGION.1 并入 20261112120000）；以后加芝加哥等地区只加 slug，不改名。开放第二个地区的条件列在 P6.1 候选。
- **D-22 玉米粒**（2026-11-12，Eric 弹窗）：保留为将来积分/会员积分的名字，属 P7，首批不建表、不加文案。
- **D-23 域名暂不注册**（2026-11-12，Eric 弹窗）：cornfieldforum.com/.org、cornfield.app 等 2026-11-12 查询未注册，有被抢注的风险；内测前再提醒 Eric（D-36）。illinimarket.com 保留，新域名启用后 301 跳转至少一年（BRAND.6）。旧域名跳转的最早停止日期：待 BRAND.6 写入（新域名启用日加 1 年）。
- **D-24 首页结构**（2026-11-12，Eric 弹窗）：板块网格加全站最新，规格以 appendix/research/homepage.md 为准。桌面 1280 主栏 2×3 六宫格（5 个讨论板块加二手好物，每格 4 条），下面全站最新 15 条（最新回复 / 新发布 / 待回答），右栏新来先看、近期活动、本周热议（达阈值才出现）、关于本站；手机 390 按板块分节，每节 3 条。homepage.md 与 SPEC 冲突的写法，以 SPEC 为准（SPEC §2 术语表、§5.1）。
- **D-25 冷启动低风险组合**（2026-11-12，Eric 弹窗）：内容见「冷启动内容政策」，依据 appendix/research/cold-start-legal.md。2026-12-25 发布负责人改定：指南可以由 AI 起草，负责人看过点头才发；末尾不署名，写「最后核实：YYYY-MM-DD」，AI 起草的再写「用 AI 协助整理，日期和价钱以原网页为准。」；「永远不做」各条不变。
- **D-26 以 CAACI 名义运营**（2026-11-12，Eric 弹窗）：社区条款、DMCA 指定代理人登记、转载授权都用 CAACI 名义；需主席/董事会正式同意（D-37）。后果见「运营主体」。
- **D-27 默认采用四项**（2026-11-12，Eric 授权按推荐处理，不再单独确认）：徽章「伊利诺伊认证 / Verified Illini」改为「校园邮箱已验证 / Campus email verified」（BRAND.3）；小程序显示名改为「玉米地」，不带「论坛」以避开类目资质，由 Eric 在微信后台改，改前核对服务类目、主体类型、剩余改名次数（D-30、BRAND.5）；「二手 / Market」保留为站内分区名；新 logo 用印章风格的「玉」或「玉米地」（D-34），不用 Block I 和学校的橙蓝配色。
- **D-31 caaciorg 的 fork 权限**（2026-11-12，Eric 在 Claude Code 弹窗选定、由 Claude 代发到 PR #370 留言 https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/pull/370#issuecomment-6845368862）：选 A。原话：「Eric 建 fork EricXu-0805/caaciorg，把它加进 tony-ws 的令牌，给 Contents、Pull requests 读写；上游 PR 由 Eric 在网页上开」。同一留言写明 fork 和令牌权限还没加（E8），P4.3 推送前仍要等 E8 完成；在那之前 P4.3 只在本地写。
- **D-35 视觉方向**（2026-11-12，Eric 在 Claude Code 弹窗选定、由 Claude 代发到 PR #370 留言 https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/pull/370#issuecomment-6845368862）：选 A（纸本书院，design/direction-a.html）。HOME.4、P2.12 按方向 A 做，BRAND.7 随后。
- **D-40 法律文本定稿前请律师**（2026-11-12，Eric 在 Claude Code 弹窗选定、由 Claude 代发到 PR #370 留言 https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/pull/370#issuecomment-6845368862）：选 A。原话：「请律师，只审 LEGAL.2 的条款与隐私政策、LEGAL.4 的投诉流程」。
- **D-41 依赖安全审计**（2026-11-12，Eric 在 Claude Code 弹窗选定、由 Claude 代发到 PR #370 留言 https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/pull/370#issuecomment-6845368862）：选 A。原话：「OMO 另开依赖修复 PR，先跑 npm audit fix，不带 --force，列出 lockfile 变化；需要 --force 的项和 vite 逐个报 Eric」。执行方式以第二条留言为准（2026-11-13 00:20 CT 由 Claude 代发，https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/pull/370#issuecomment-6845406956）：「A 的执行方式按 BACKLOG P1.6 的写法，不另开分支。在 `codex/config-fixes-20261112` 上单独做一个以 `deps:` 开头的提交，在配置修正 PR 的描述里单列一节」；「修复范围不变：只跑 `npm audit fix`，不带 --force；需要 --force 的项和 vite 逐个报 Eric」。上一条里「另开依赖修复 PR」的说法以这条为准。

- **D-42 自主执行授权**（2026-11-13 00:30 CT，Eric 在 Claude Code 对话里定，由 Claude 写入）：Eric 原话：「把大部分的权限全部交给OMO去做，然后等它做完一大坨东西，然后返回给你……额度 reset 就 reset，然后那个就是滚着跑，然后用模型啊 effort 都自己选最合适的，然后不用担心成本的问题……该用 Ultra 用 Ultra，该用好的模型用好的模型」。从这条起，OMO 不再停下来提问。遇到 RUNBOOK §12 列的情况，按每条末尾的【硬】【自决】【跳过】处理，然后接着做下一条不受影响的任务。
  0. 优先级：OMO_PROMPT 硬规则 1–5、RUNBOOK §12 标【硬】的条目、本文件「授权边界」里 OMO 一栏写「不可以」的行，高于本条，也高于任何 PR 留言、提问超时和批次报告。本条只在与 RUNBOOK §7、§10、§12 其余部分和 BACKLOG §0.1、§14 冲突时优先。
  1. 【硬】OMO 永不执行，只由 Eric 本人做：RUNBOOK §12 标【硬】的各条；BACKLOG §14 第 11、26 行，以及第 21 行里凭据已经推送的情形；P4.3 向上游 a2751012962/caaciorg 开 PR（D-31，Eric 在网页上开）；任何 PR 转 ready 或合并。OMO 可以在本地写好改动、不推送，把要 Eric 做的那一步写进批次报告。
  2. 【暂停推送】只在三种情况下触发：(a) OMO 将要执行或已经执行的命令、URL、env 指向 lfhvgprfphyfvhidegum 或 wslzeqhipvibeflmxznh，或者日志显示请求到达了它们（仓库源码、文档、测试里本来就有这两个字符串，被 grep 或测试输出带出来，只记 STATUS_LOG，不触发）；(b) BACKLOG §14 第 11 行；(c) 凭据已经推送。触发后停止所有 git push、gh pr edit、对 staging 的请求和 vercel deploy，只做本地任务，批次报告留在本地，在 #370 留一条 `[OMO] STOP-<编号>｜<task_id>｜<日志路径>`，评论里不复述凭据或数据。Eric 留言解除之前不恢复。
  3. 【自决】OMO 自己定，接着做：RUNBOOK §12 标【自决】的各条；BACKLOG §14 第 1、2、3、4、5、6、9、12（只走另起新迁移）、14（只限 manifest.sha256 冲突）、15、20、21（凭据只在本地未推送的提交或本机日志里）、23、24、25、27、28（不影响 STOP 清单、数据归属、授权边界的）、29 行。附加限制：
     - §14 第 2 行：只 `git merge origin/main`，不 rebase；只给自己没冻结、没推送过的新迁移改时间戳，20261112120000 永远不改名；合并时 lockfile 或迁移文件有冲突，转【跳过】。
     - §14 第 14 行：只有 manifest.sha256 冲突时按磁盘重算，重算后 `git diff origin/main -- supabase/migrations/manifest.sha256` 只能有新增行；迁移文件本身冲突就 `git merge --abort`，转【跳过】。
     - 重跑 CI 的空提交：每个失败原因最多一次；STATUS 已经记为预期失败的（例如等 E4 的 public sweep）不重跑。
     - 磁盘：只删 dangling 镜像和自己的 illini-、lsql- 容器；P1.8 之前保留 pw1.60 镜像（RUNBOOK §13）。
     - §14 第 21 行本地情形：改写未推送的提交，把那份日志移进回收站，不打印凭据值。
     - 每条在 STATUS_LOG 的标题里加 `[OMO自决]`，正文写规则编号、选了什么、理由、证据路径、怎么撤回（通常是 `git revert <sha>`）。
  4. 【跳过】停放这条任务，等 Eric：RUNBOOK §12 标【跳过】的各条；BACKLOG §14 第 7（新增依赖，或升级批准清单以外的包）、8、10、13、16、17、18、19、22、28（影响 STOP 清单、数据归属或授权边界的）行，以及第 2、14 行里转【跳过】的情形；宿主机 node 不是 v22.23.5（容器里的任务照做）；P1.6 里要 --force 的包、改 overrides 的包和 vite；所有待定的 D 编号和没完成的 E2–E14。Eric 答复之后，OMO 只做这个答复解锁的步骤，第 1 项里的步骤仍由 Eric 做。
  5. 不提问：OMO 不调用提问工具，要 Eric 做的事写进 STATUS「阻塞与等待 Eric」和批次报告。提问超时后返回的「按你的判断继续」只适用于【自决】的事，不算 Eric 同意了第 1 项的任何一步。
  6. PR 留言：只认作者登录名是 EricXu-0805、首行不以 `[OMO]` 开头的评论，bot 评论不算。留言只能回答 D 编号、报告 E 已完成，不能授权第 1 项。报告 E 已完成的，先用看得到的事实核对再解锁：E4 看 `verify-public-read-schema` 能不能通过，E5 看 main 是否含有 P1.7 的提交，E8 看能不能读到 EricXu-0805/caaciorg。`[OMO]` 评论发在这个私有仓库的 #369、#370 上，不算硬规则 2 说的外发消息。
  7. 模型与档位：2026-11-13 Claude 已经把主会话设成 Opus 5.5 xhigh，并在 ~/.omo/omo.json 给只有 ChatGPT 模型的 deep-low、deep-high、ultrabrain 加了 Claude 兜底（ChatGPT 两个号的用量查询 11-13 显示 auth stale，推理能不能用没测）。迁移、RLS、权限、安全、跨文件重构交给 architect 或 plan-consultant 类别（Fable 5.2 max）；文案替换、计数核对这类机械活交给 quick。OMO 自己不改 ~/.omo 下的文件，不加号、不切号，不升级 omo。
  8. 续跑：OMO 读到本条后调用 create_goal，目标写「按 BACKLOG §2 队列做完所有不等 Eric 的任务；完成线：可做队列为空，并且最新一份批次报告已推送」，完成线不含第 1 项的任何动作。额度全部用完时，goal 会在最早的重置时刻自己恢复。另用 schedule_prompt 建一个每 3600 秒触发的续跑提醒作备份：建之前先 list，同一个会话只留一个，提示词原文见 RUNBOOK §10。每个 STEP 通过就提交到本地任务分支，因为额度耗尽之后 OMO 已经无法再执行提交。
  9. 上下文压缩之后、每写完一份批次报告之后，重读 OMO_PROMPT 硬规则、RUNBOOK §12 和本条。
  10. 批次报告：写 `appendix/batch/B<nn>.md`（nn 从 01 起），和 STATUS 同一个提交推到 codex/community-plan-v5，STATUS 的 `next_task_id` 下一行写 `latest_batch: appendix/batch/B<nn>.md`。三种时候写：可做队列空了；比上一份多完成 10 条任务；出现【暂停推送】（这时只留在本地）。报告分七节：① 起止时刻（CT）与 code_sha、docs_sha 的范围；② 完成的任务，一条一行，用 OMO_PROMPT 的回报格式；③ [OMO自决] 清单，每条带 STATUS_LOG 编号；④ 等 Eric 的清单，每条写 Eric 要做的一件事和它解锁的任务，按解锁任务数从多到少排；⑤【硬】和【暂停推送】事件，附日志路径；⑥ 未测项与风险；⑦ 下一批的 task_id。写完不结束会话。
  11. 没核实的三处：schedule_prompt 和 goal 在这个会话里能不能按时唤醒；四个 Claude 号用完、切到 ChatGPT 之后，额度恢复时会不会自动切回 Claude；远程消息在有问题待答时会不会被当成那个问题的答案。号池的四个号都是 Claude Team，原话里的「Ultra」这里按最高档位理解；要把 Eric 本人的 Ultra 号加进来，由 Eric 自己 /login。

- **D-43 明显会批准的事直接做，只交最终报告**（2026-11-13 01:13 CT，Eric 在 Claude Code 对话里定，由 Claude 写入）：Eric 原话：「有一些很明显我会批准的任务也可以直接自己做，给我最后一期报告就行了，我给权限，然后我们是没有extra usage的，就是号池的额度，那个都可以用的」。本条与 D-42 第 4、10 项冲突时以本条为准；D-42 第 0 项的优先级不变，【硬】条照旧高于本条。
  1. 按推荐直接定：DECISIONS 待定里给了建议、而且落地只是本地文件或草稿 PR 分支上的改动（可以 `git revert` 撤回）的，OMO 按建议定，在该条写「D-43 代定（<日期>），Eric 可在最终报告后改」：
     - D-33 选 A（逐条收录），P4.7 第一步的调研先照做；
     - D-34 选「玉」单字，前提是 BRAND.4 的 24px 预览认得出；认不出就选 24px 下最清楚的那一稿，并写明理由；
     - D-36 选 D（延后到内测之后），与 Eric 2026-11-12「先不注册」一致；
     - D-39 选 A，草稿里写 copyright@caaciorg.com。这个邮箱由 Eric 去建，列进最终报告。
  2. 依赖修复：同一大版本内的安全修复 OMO 直接做，包括 overrides 在同一大版本内调高（P1.6 里的 follow-redirects、qs 属于这一类）。安装和全量测试都在容器里跑，全量通过才提交，提交说明以 `deps:` 开头。没有修复版的漏洞（vite 6.4.4）写进 P1.6 DoD ③ 的例外清单，写明包名、advisory 编号、复查日期（30 天后），这份清单视为 Eric 已批准。跨大版本的升级（vue-i18n 9→11 带的 @intlify、glob、minimatch）和新增依赖仍然【跳过】，列进最终报告，并写明各自要改哪些代码。
  3. 其余【跳过】项里，唯一的阻塞是「等 Eric 批准或选择」、文档里写了推荐做法、改动可以撤回的，同样按推荐做，记 `[OMO按推荐]`。
  4. 仍然等 Eric 的：要 Eric 本人账号或线下动作的事（Supabase 后台、微信后台、Cloudflare、Google Drive、/login、建邮箱、找人签字），只有 Eric 看得到的事实（D-29 staging 里有没有真实数据、D-30 微信后台），以及要具体人选或董事会同意的事（D-28、D-32、D-37、D-38）。【硬】条一条都不放开：合并 main 等于把前端发布到 illinimarket.com 生产，托管库迁移要 Eric 的凭据，这两样仍只由 Eric 做。
  5. 报告：不再按每 10 条写中间报告，进度只记在 STATUS 和 STATUS_LOG。只在可做队列空了的时候写一份最终报告 `appendix/batch/FINAL.md`，和 STATUS 同一个提交推送；出现【暂停推送】时也写这份，但只留在本地。最终报告在 D-42 第 10 项七节之外加第八节「代 Eric 定的事」，逐条写编号、选了什么、理由、怎么撤回。STATUS 的 `next_task_id` 下一行写 `latest_batch: appendix/batch/FINAL.md`。
  6. 额度：Eric 2026-11-13 确认 CAACI 的 Claude Team 没开 extra usage，只用号池额度，可以全部用掉。
- **D-33 学校活动收哪些 UIUC 日历**（D-43 代定（2026-11-13），Eric 可在最终报告后改）：选 A，逐条收录：站务在管理台贴单条活动链接，服务端只读那一条的日历文件，候选来源为 ISSS（3715）和综合日历（7）。依据：原「建议 A」；P4.7 第一步调研（appendix/research/campus-events.md，2026-11-13）没找到整本 ICS 的官方导出地址，B 方式没有可引用的官方入口。撤回：在本条改选项，P4.7 第二步按新选项写。Eric 2026-11-28 改定：先开 3715（ISSS），不先问 ISSS，被要求就在 24 小时内下架并删库；不定时抓取，只在版主操作时抓单条；7 不开（D-62）。
- **D-36 主域名**（D-43 代定（2026-11-13），Eric 可在最终报告后改）：选 D，明确延后到内测之后，与 D-23「域名暂不注册」一致。BRAND.6 继续等；P5.1 之前 Eric 需要重新答复。撤回：在本条改选项。
- **D-39 版权投诉与撤稿的收件邮箱**（D-43 代定（2026-11-13），Eric 可在最终报告后改）：选 A，在 caaciorg.com 下新建专用地址，草稿里写 copyright@caaciorg.com，转给 Eric 和轮值伙伴。这个邮箱由 Eric 建（E9 ④），列进最终报告。撤回：在本条改选项，LEGAL.4 的页面和模板改地址。

- **D-44 第一批之后由 supervisor 代定的三件事**（2026-11-13 03:50 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-13 01:51 CT 原话「OK，你就继续弄就行了，自己的号作为supervisor控制」，以及 D-43「明显会批准的事直接做」。D-42 第 0 项的优先级不变，【硬】条照旧高于本条；Eric 看最终报告后可以改其中任何一项。
  1. **P2.12 现在就能做。** 它依赖的 HOME.1、P2.2 已通过，D-35 已定 A；STATUS 里写的「等 D-35」是漏改。按 BACKLOG P2.12 在 `codex/community-home-20261112` 上做：从 #369 的 head 切出，不进 #369，开草稿 PR。PR 的 base 选 `codex/community-topics-20261112`，这样 diff 里只有 P2.12。
  2. **P1.10 缺的托管面放进 #369 的 `supabase/_ops/`，作为新增的 LOCAL_BOOTSTRAP 文件，不在回放脚本里内联。** 理由：仓库里已经有 15 份 `LOCAL_BOOTSTRAP_<迁移时间戳>_*.sql`，惯例是每个托管面缺口单独一份文件，跟着 PR 让人审得到；内联在 tony-ws 脚本里的存根没人审，日后会和仓库对不上。具体要求：
     - 按缺口分文件，命名照惯例，时间戳取第一个用到该缺口的迁移。现在已知三处：CLI 迁移台账 `supabase_migrations.schema_migrations`（20260808040313）、`auth.identities` 和 `auth.sessions`（20260811143207）、`auth.users` 新增的列（如 `deleted_at`，20260916073035）。每份文件头写明两件事：①只用于本地 L-SQL 回放，不应用到托管库；②每张表、每一列从哪来，要么是 `_ops` 里的现有文件，要么是 supabase/auth 某个 tag 下的某个迁移文件。
     - 回放脚本只管怎么跑：按迁移顺序 `\i` 这些文件；断言当前角色是 postgres 的迁移改用 postgres 连接；没有顶层 BEGIN 的迁移由脚本包一层事务。这几条改动同步写进 RUNBOOK §5.1，保证脚本和文档一致。
     - 必须验证回放能失败：跑通以后，从新 bootstrap 里删掉一列必需的列再跑一次，回放要在预期的那条迁移上报错。两次的日志都留下。
     - `supabase/migrations/` 里已有的文件一个都不改；两份 manifest 里已有的行不动。
     - 新文件提交之后最多再试 3 次。还到不了 181/181，就再次转【跳过】，在最终报告里写清停在哪条迁移、还缺什么。
     - 跑通之后按原有依赖往下做：P2.5 → P2.8、P2.9、REGION.2 → P2.10，HOME.2 → HOME.3 → HOME.5。还依赖 Eric 其他事项的任务照旧等。
  3. **P1.6 剩下的跨大版本升级，单独准备一个草稿 PR，合不合由 Eric 定。** 这条取代 D-43 第 2 项里「跨大版本仍然【跳过】」的说法，只限下面两组 overrides，其他新增依赖仍然【跳过】。
     - 分支 `codex/deps-crossmajor-20261113`，从 #371 的 head 切出，PR 的 base 设成 `codex/config-fixes-20261112`，diff 里只有两组改动：
       - `app/package.json` overrides 里的 @intlify/core-base、message-compiler、shared、vue-devtools 一起抬到 11.4.14 或更高；
       - glob 抬到 14.0.2 或更高，minimatch 抬到 11.0.1 或更高。
     - 验证（都在容器里跑）：
       - 全量 install、typecheck、h5、mp、test、smoke 都通过；
       - `npm audit --audit-level=moderate` 只剩例外清单里的 vite；
       - h5 和 mp 两份产物里，pages.json 的 `%key%` 全部被替换掉，产物里的中英文标题和用 #371 head 构建出来的逐条一致；
       - Sentry 插件不配 token，只确认构建时插件能加载、不报错。
     - 上传 source map 那一步验证不了，写进 PR 描述和最终报告。PR 不转 ready，不合并。
  4. **报告：** 三件事都做完或都停下以后，在 `appendix/batch/FINAL.md` 末尾加一节「第二批（D-44）」，按同样的八节格式，只写新增的内容。STATUS 里的 `latest_batch` 不变。
  5. **续跑：** 用 create_goal 重新设一个目标，范围就是本条这三件事。额度照 D-43 第 6 项。

- **D-45 第二批核查后由 supervisor 定的事**（2026-11-13 07:45 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-13 01:51 CT 原话「OK，你就继续弄就行了，自己的号作为supervisor控制」，以及 D-43「明显会批准的事直接做」。D-42 第 0 项的优先级不变，【硬】条照旧高于本条；Eric 看最终报告后可以改其中任何一项。背景：supervisor 对第二批报告做了独立核查（五个只读检查，再由本会话复核高风险项）。第 1 项是报告要改的地方，第 2–7 项是现在还能做、不需要 Eric 的事。
  1. **先改报告和 STATUS（只改文档）。** 每条先自己核实；核实不成立的不改，在 STATUS_LOG 写明理由。
     - ④⑥⑦ 关于 #372 冲突「取 #372」的说法是错的。`git merge-tree` 试合：#369×#372 冲突在 api/share-post.js、en.ts、zh.ts；#374×#372 另有 app.name / app.desc / app.tagline / app.formerly 一块。share-post.js 冲突块里 #369 一侧是 P2.9 的 topicTitle / headline 逻辑，en/zh 的 `suspended.sub`、`suspended.subPerma` 里 #369 一侧是 P2.2 的「回复 / reply」措辞，取 #372 会把这两项悄悄撤掉。改成：手工合，保留 #369 的逻辑和措辞，只取 #372 的品牌字串。
     - ④ 加一条，放在合并顺序前面：#369 合进 main 就是把前端发布到 illinimarket.com 生产。合之前必须先在生产应用 20261112120000 并跑它的 VERIFY（ENGINEERING §6），否则新前端按 POST_COLUMNS 查询会 400，社区页打不开；BACKLOG 还要求 #369 合并前 P2.13 通过。
     - ④ 里 #373「解锁 Boundary 只剩 vite」写准确：CI 的 `npm audit --audit-level=moderate`（ci.yml 第 187 行附近）没有例外清单，vite 6.4.4 的 moderate 还在，合了 #371、#373 以后 Boundary 照样红。让 CI 认例外清单要改 workflow，归 Eric。
     - ⑥「首页已按设计只编进 H5」不成立：SPEC §8 和 D-12 没有这条豁免，是 HOME.5 子任务为了主包预算做的取舍（L54 的「21 处与 SPEC 的出入」之一）。挪进 ③（标 [OMO自决]），④ 写成请 Eric 定的事；本条第 4、7 项先尝试补上。另外 20 处出入现在只在 tony-ws 的 evidence/HOME.5，摘进 STATUS_LOG。
     - 数字更正：HOME.5 合并后 smoke 总数（核查方数到 7 份 spec 共 79 条，83 可能把 community-post-topics 的 4 条算了两次）；③ L52「四份旧 spec」（a756081 实际改了 9 份）；L54「断言的行为不变」（P2.10 board-link 用例在 390/1280 上 URL、选中信号、搜索框三处断言都变了，390 上「搜索框为空」变成「搜索框不存在」加一次性计数）；P2.9 的 2022/2021 是在 bd6fee5 上量的；L47/L48 说 #369「随 bd6fee5 重跑」，但 run 43412348642 被取消；① 的起点时间按 24d141a / 5abcb86 的提交时间。
     - ④ 补漏：P2.5 DoD ④ 生产那一半由 Eric 核；E4 应用迁移后 VERIFY_20260718_reconcile_app_table_acl_boundaries 会报预期内的 posts 列漂移（L46），提前写给 Eric；L49 暗色侧栏「发布」按钮对比度 2.87:1；#369、#371 合并后删分支之前，先把 #374、#373 的 base 改成 main（删 base 分支会把依赖它的 PR 关掉，且不能重开）；④ 按解锁任务数从多到少排（D-42 第 10 项）。
     - STATUS.md 过期处：CI 表的 Boundary 计数（run 43422815812 实际 2044/2043/0/1）；「首页分支没建」；「~/work/illini 在 be2ebb6」；P2.8「本地提交」（46e69b8 已推送）；「上一次 run」的标号；BRAND.7 写的 D-35 阻塞（实际等 HOME.4）；P2.13 还等 E5（P1.8）；「其余 job success」改成 4 个 success、2 个 skipped。
     - STOP-16a：P2.8 把 SPEC §11 的 6 个 key 改了名（draftCloseTitle→closeComposer 等），STATUS_LOG 没记。按第 5 项改回 SPEC 的名字。
     - L44–L54 的 [OMO自决] 按 D-42 第 3 项补齐标签、依据条款和撤回命令；L44 补记归档 lsql-replay.sh 的 sha256（RUNBOOK §4 ⑤）；L45 补记 path-scurry 下 lru-cache 11.3.5→11.5.3。
  2. **PR 文案。** 只用 `gh pr edit` 改标题和描述，不转 ready。#369 的描述还是 V4 时的，按 P2.13 DoD ① 改成已完成任务清单加 STATUS 链接；#374 的标题改成覆盖 P2.12、HOME.3、HOME.5；#373 标题和描述里的 `@intlify` 加反引号（裸写 @ 会通知 GitHub 上的 intlify 账号，10:01Z 已经通知过一次）。以后 PR、提交说明里的包名一律加反引号。
  3. **本地集成试合，不推送。** 在 tony-ws 上建一个只在本地的分支（不推送、不开 PR）：#373 head（含 #371）＋ #374 head（含 #369）＋ #372 head，按第 1 项的规则手工解冲突。跑全量 install、typecheck、test、h5、mp、smoke，用仓库的 verify-build-artifact.mjs 量小程序主包字节数，结果写进 STATUS_LOG 和报告。目的：确认合并顺序，并量出五个 PR 都合上以后的主包余量（现在的 4,056 字节只算了 #369＋#374）。
  4. **小程序主包腾空间，单独开草稿 PR。** 分支 `codex/community-mp-budget-20261113`，从 #369 head 切出，base 设成 `codex/community-topics-20261112`。优先用不改页面路径的办法：主包里的大图和静态资源、只被分包用到的组件和代码挪进分包、去掉没用到的东西。要移动页面路径时，H5 和小程序的旧链接（SPEC §4.5、分享卡、邮件里的链接）都必须还能打开，做不到就不移。tab 页留在主包（verify-miniprogram.mjs:42）；不加新依赖。目标：主包余量至少 64 KiB；做不到就写清最多能腾出多少、卡在哪。
  5. **代码对齐 SPEC §11（D-17 常规工作）。** 核查方拿 68eb43b 对 SPEC §11 比出 26 行不一致或缺失。按 SPEC 改代码，不改 SPEC：补上缺的 key（plaza.publishing、uploadingImages、restrictedPost）；plaza.posted、plaza.notFound 按 SPEC；P2.8 改过名的 key 改回 SPEC 的名字；#374 的「关注的人」tab 按 SPEC §6.2，文案用 SPEC 那两句，列表放关注的人发的帖子，不是关注的人名单。「关注的人发的帖子」如果要新迁移，停下记进 ④，不建迁移。认为 SPEC 本身写错的（例如 L49 的 ref.more），代码先照 SPEC，理由记进 ④ 由 Eric 定。#369 范围内的 key 在 #369 改，首页部分在 #374 改。每次改完量一次主包。
  6. **HOME.4。** 依赖 HOME.3、HOME.1 已通过，D-35 已定 A，按 BACKLOG §0.1 现在就能做。在 #374 分支上做，DoD 照 BACKLOG。
  7. **小程序论坛首页（D-12）。** D-12 要求 H5 和小程序同一天上线。第 4 项腾出空间后，把论坛首页、新页头、板块页补进小程序，放在 #374；空间不够就停，写进 ④。
  8. **不做：** 不改 `.github/workflows/`（ubuntu-26.04 runner 上 Playwright 1.60 装不上浏览器、audit 例外清单，这两件归 Eric）；不改 SPEC；不合并、不转 ready、不 force push、不 rebase 已推送的分支；20261112120000 一个字节都不动；不新建迁移。
  9. **顺序和报告：** 1 → 2 → 3 → 4 → 5、6 → 7。每项最多试 3 次，过不了就转【跳过】，写清停在哪。全部做完或停下以后，在 FINAL.md 末尾加一节「第三批（D-45）」，八节格式，FINAL 和 STATUS 放在同一个提交（D-43 第 5 项）。用 create_goal 设新目标，范围是本条第 1–7 项，并在 STATUS_LOG 记下目标已设。额度照 D-43 第 6 项。

- **D-46 第三批核查后由 supervisor 定的事**（2026-11-13 11:40 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据同 D-45（Eric 2026-11-13 01:51 CT 原话「OK，你就继续弄就行了，自己的号作为supervisor控制」，D-43「明显会批准的事直接做」）。D-42 第 0 项的优先级不变，【硬】条照旧高于本条；Eric 看最终报告后可以改其中任何一项。背景：supervisor 对第三批报告做了六个只读核查（分支完整性、CI 与 PR、报告一致性、测试与 SPEC §11、条件编译、主包重测）。分支没被改写，禁区没碰，20261112120000 的 sha256 没变，两个 merge 没丢改动，主包数字能复现（差 91 字节，见第 1 项）。D-45 第 7 项按完成算：1.5 MiB 硬预算守住了；64 KiB 的余量要求改由本条第 4 项、按五个 PR 合上后的集成构建去达成。第 1–2 项是报告和 PR 文案要改的地方，第 3–6 项是现在还能做、不需要 Eric 的事。
  1. **报告和 STATUS（只改文档）。** 每条先自己核实；核实不成立的不改，在 STATUS_LOG 写明理由。
     - 第三批 ④ 自相矛盾：「五个 PR 都合上后约 57 KiB」是 L58 在第 7 项之前的估算，删掉；「22,230 字节」只含 #369＋#375＋#374，不是五个 PR 的数，改标签。五个 PR 的数用本条第 5 项重测的结果。#375 描述里的「约 57 KiB」一起改。
     - #375 的 base 也是 `codex/community-topics-20261112`。删 #369 分支之前要先把 #374、#375 的 base 都改成 main；STATUS 第 12 条、④、⑦、#369 描述现在只写了 #374 / #373。另写明：#369 如果 squash 合并，改完 base 以后 #374、#375 要再 merge 一次 origin/main。
     - #372 冲突图过期：`git merge-tree` 86ffd0e × ba070e7 现在还在 app/src/pages/plaza/index.vue 冲突（c16f0a1 删了「关注的人」名单，#372 的 BRAND.3 徽章改的正是那一段）。手工合并规则补上这一处怎么处理。
     - D-45 第 5 项没有全部完成：SPEC §11「HOME.3 首页」节有 11 个 key 不在语言包（home.weekNew、collapsed、fillPrefix、firstPost、typeGuide、typeRules、events、allEvents、market、marketNew、marketFill），文字写死在 utils/communityHome.ts，英文和 SPEC 不同；plaza.boardDesc.<slug>、plaza.boardAsk.<slug> 也不在语言包。② 的 D-45.5b 先改成「部分」，第 3 项 e 做完再改回。
     - STATUS 又过期了：run 43448423151 的 Boundary 是 2053 / 2052 / 0 / 1（表里还是 2044）；「上一次 run」应为 43422815812；表头时间和 docs_sha；~/work 下各 worktree 的 head；BRAND.7 的依赖（BRAND.1/3/4、P2.2、HOME.4、P1.13）都已做完，只等合并，写清楚等哪几个 PR。
     - ② 的措辞：D-45.5a「其余通过」改成 4 个 success、2 个 skipped。D-45.5b「7 个 key 待服务端」拆开写：ref.removed、ref.unlink、hidden、hiddenOwner、appeal 要服务端（SELECT 策略或 RPC）；restrictedReply、restrictedPost 只要拆 App.vue 门禁（本条第 3 项 f）；emptyUnanswered 随 P3.4。restrictedPost 现在是提交失败以后的 toast，SPEC §6.5.1 要求不打开面板。L56「三个标题都换了」不对，#369 没改名。L60「新增 14 个 key」实为 13 个（ref.more 原来就有，只改了英文）；「两条单测」实为三条，还有 read-failure-states.spec.ts 里的一条 Playwright 用例。
     - ⑥「H5 截图逐字节不变」写准确：86ffd0e 在 CommunityHeader.vue 给手机页头加了一层不带条件编译的 `cx-regions`，H5 的 DOM 变了，像素应当不变。⑥「首页 9 个并发请求，微信上限 10」漏了小程序上一直挂着的 inbox 长轮询和每 20 秒一次的通知轮询：登录用户会到 10 个，碰上通知轮询到 11 个（本条第 3 项 c 处理）。
     - ⑧ 的撤回办法：4a3cbe6 已经由 fb9c6b9 合进 #374，「关闭 #375」撤不掉 #374 里的那一份。再写明 revert 合并提交的坑：以后 #375 单独合进 main 的话，#374 上的 `git revert -m 1 fb9c6b9` 会在 #374 合并时把 #375 的改动再删一次。
     - [OMO自决] 补齐：L56 标题缺标签、依据条款和撤回命令；「#374 合入 #375」没有 STATUS_LOG 编号；L59、L60 的依据写成 BACKLOG §14 第 28 行（那一行说以源码为准，意思正相反），实际依据是 D-45 第 5 项；L61 保留 26 / 16px、没按 SPEC 的 22 / 15px，这处出入写进 ④。第三批 ④ 按解锁任务数排序；① 的起点用 f8e2b97 的提交时间 07:39 CT。
     - 主包以后一律用 CI 的 build-mp-weixin 环境量（ci.yml 301–303 行，`https://ci-stub.supabase.co`）。第三批的数是用 H5 job 的 stub URL 量的，每个主包数比 CI 环境多 91 字节；表里注明环境，或者按 CI 环境重写。
     - 第三批没提 #370 在 f43bdd1 上的 CI 红（run 43470604328：ubuntu-26.04 上 Playwright 装不上浏览器，和 main 同一个基础设施问题，归 Eric）。补进 ⑥。
  2. **PR 文案。** 先用 `gh pr edit`，不行就照 L56 用 REST PATCH（只传 title、body），不转 ready。#369 描述按 b7bcf3a 更新：任务表加 D-45.5a 那一行，最新 run 写 43448423151，提到 #375，删分支前要改 #374 和 #375 的 base。#374 描述上半部分和后加的「D-45 更新」互相矛盾（「只编进 H5」「余 4,056」「diff 里只有三件事」），整篇按现状重写，标题补上 HOME.4 和小程序首页。#375 描述按第 1 项改余量。#371 描述里的 `@playwright/test`、`@intlify/*` 加反引号。
  3. **代码修复（D-17 常规工作）。** 每条先写一个修复前会失败的测试（带对照），确认问题存在再改；核实不成立就不改，写进 STATUS_LOG。每次改完用 CI 环境量一次主包。
     - a. **小程序非 tab 页没有消息和通知提醒（4a3cbe6 引入，在 #375 修，再 merge 进 #374）。** AppSidebar 在小程序上原来只靠 CSS 隐藏，组件照样挂载，setup 里的 useUnread()、useNotifications() 就是会话级消息和通知监听的启动点。4a3cbe6 把它包进 `#ifdef H5` 以后，小程序上 detail、post、seller 等非 tab 页没有地方再启动这两个监听；从分享卡直接打开商品页的用户，进任意 tab 页之前收不到新消息提示。修法例如在小程序上一次性启动这两个监听；不能把 AppSidebar 加回主包。
     - b. **小程序 showModal 的英文按钮（在 #369 修，再 merge 进 #375、#374）。** plaza/index.vue 关闭发帖面板的弹窗用 confirmText 'Keep draft'、cancelText 'Discard'。微信 showModal 的按钮文字最多 4 个字符，超长时整个弹窗调用失败（本仓库 2026-07 的小程序审计踩过）。先查微信官方文档确认，再把社区相关代码里所有 showModal / showActionSheet 的中英按钮文字查一遍。小程序上换成不超长的交互（例如 showActionSheet），H5 照 SPEC 不动；SPEC 文字在小程序上实在放不下的，写进 ④ 请 Eric 定。
     - c. **首页并发请求（在 #374）。** useCommunityHome.ts 一次并发 9 个请求，加上 /api/realtime-poll 长轮询和通知轮询，登录用户在小程序上会到 10–11 个，微信 request 并发上限是 10。把首页同时在飞的请求压到 6 个以内（分两批，或者把 5 个板块的 feed 并成一次查询），H5 显示结果不变。
     - d. **「关注的人」帖子流（在 #374）。** 现在切到这个 tab 先 await loadMyFollowing，期间上一个 tab 的全站帖子挂在「关注的人」下面；读关注列表失败时没有递增 latestRequestId，上一个 tab 还在飞的请求落地后会把全站帖子填进来。改成切 tab 时先清空帖子、作废旧请求。另外查询前先去掉已屏蔽的用户（useFollow.fetchFollowingFeed 已经这样做），避免一整页都被过滤掉时显示「你关注的人还没有发帖」而 hasMore 仍为 true。
     - e. **SPEC §11「HOME.3 首页」节和板块文案进语言包（在 #374，D-45 第 5 项的剩余部分）。** 第 1 项列的 11 个 home.* key，以及 plaza.boardDesc.<slug>、plaza.boardAsk.<slug>，中英文按 SPEC §11。认为 SPEC 写错的，代码照 SPEC，理由进 ④。
     - f. **受限账号门禁按 SPEC §6.5.1 拆开（在 #369，再 merge 进 #375、#374）。** 现在 App.vue:150-167 把所有有效的 suspension 都送去 pages/suspended。按 SPEC §6.5.1：受限账号可以浏览，回复时提示 restrictedReply，发帖时在打开面板之前 toast restrictedPost；永久封禁照旧去 pages/suspended。开工前先确认服务端已经拦住受限账号的写入（触发器或 RLS）；没拦住就停，写进 ④，不建迁移、不改 RLS。每一级 suspension 都要有测试。
  4. **主包第二轮腾空间。** 目标：五个 PR 都合上以后（第 5 项的集成构建）主包余量至少 64 KiB。办法同 D-45 第 4 项：优先不改页面路径，只被分包用到的代码和组件挪进分包，去掉没用到的东西；tab 页留在主包，不加依赖。在 #375 上做，再 merge 进 #374（只 merge，不 rebase）。做不到就写清最多腾出多少、卡在哪。
  5. **按当前 head 重做本地集成试合，不推送。** 第 3、4 项做完以后，用 #373、#374 最新 head、#372 重新试合，按第 1 项更新后的规则手工解冲突（含 plaza/index.vue），跑全量 install、typecheck、test、h5、mp、smoke，用 CI 的 mp 环境量主包。这个数写进 ④，作为「五个 PR 都合上后」的余量。
  6. **BRAND.7。** 依赖都已做完，只是分散在没合并的 #372、#369、#374 上。按 BACKLOG 里 BRAND.7 的 DoD 判断：能在一个现有分支上做、不需要把 #372 合进别的 PR 分支，就做；做不了就在 STATUS 写清它等哪几个 PR 合并，列进 ⑦。
  7. **不做：** 同 D-45 第 8 项：不改 `.github/workflows/`，不改 SPEC，不合并、不转 ready、不 force push、不 rebase 已推送的分支，20261112120000 一个字节都不动，不新建迁移，不改 RLS 和服务端函数。
  8. **顺序和报告：** 1 → 2 → 3a → 3b → 3d → 3c → 3e → 3f → 4 → 5 → 6。每项最多试 3 次，过不了就转【跳过】，写清停在哪。全部做完或停下以后，在 FINAL.md 末尾加一节「第四批（D-46）」，八节格式，FINAL 和 STATUS 放在同一个提交。用 create_goal 设新目标，范围是本条第 1–6 项，并在 STATUS_LOG 记下目标已设。额度照 D-43 第 6 项。

- **D-47 D-46 中途核查后由 supervisor 补的事**（2026-11-13 13:30 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据同 D-46。D-46 照旧有效，本条只做补充；【硬】条照旧高于本条，Eric 看最终报告后可以改其中任何一项。背景：supervisor 对 D-46 第 2 项和 3a、3c、3d、3e 做了六个独立核查：每个修复的测试拿到父提交上跑，做了变异测试，按 CI 环境量了主包，查了 PR 文案。四个修复功能都对，修复前测试都会失败；分支没被改写，禁区没碰。下面是要补的地方。
  1. **执行顺序和 STATUS（只改文档）。**
     - 3d（17:59Z）、3c（18:30Z）比 3a（18:38Z）先提交，3b 到现在没推送。STATUS_LOG 没记顺序变了，`next_task_id` 从 3b 直接跳到 3f。按 D-42 第 3 项补一条 [OMO自决]，写清哪几项并行、为什么、3b 现在停在哪。`next_task_id` 按 BACKLOG §0.1 第 2 条，取第一条没完成的任务。以后可以并行，但同一个分支同一时间只让一个子任务推送；顺序一变当场记。
     - 3a 的后半「再 merge 进 #374」还没做，#374（6d6c598）里仍带着 4a3cbe6 的回归。可以和第 4 项一起 merge，但 merge 之前 STATUS 要写明 #374 还缺 3a。
     - STATUS.md 每做完一项都要按 RUNBOOK §8 第 4 步整篇改写。现在表头还是「写于 11:39 CT」，docs_sha 还是 35dabd8，#374、#375 的远端和 worktree head 还是 86ffd0e / 4a3cbe6，HOME.5 行和阻塞第 13 条的主包还是 1,550,634（H5 stub 的数）。主包一律写 CI 环境的数。
     - FINAL ② 的 D-45.5b 行：状态改成了通过，同一行却还写着「还没进语言包（D-46 第 3 项 e）」。改掉这句，并写清还没接上的 key 剩哪些、各自等什么。
     - D-46 第 1 项写错了一处：「7 个 key」后面列了 8 个名字。plaza.restrictedPost 是 b7bcf3a（#369）加的，不在 c16f0a1 新增的 13 个里。引用这句的地方（④、D-45.5b 行、L60 的更正、#374 描述）改成 8 个，或者把 restrictedPost 单独写。
     - 「HOME.3 首页」节的 key 数，L64 写 28，L69 写 29。SPEC 表是 29 行（含 LEGAL.1 后才启用的 home.aboutBodyCaaci），统一写 29。
     - #370 在 5f66faa、08f036c、bd397ce 上又红了三次（run 43475385858、43484767294、43487337489），原因和 43470604328 一样，都是 ubuntu-26.04 上装不上 Playwright 浏览器。补进 ⑥。
     - L69 写「没有与 SPEC 的分歧」不对，见第 2 项 a。
  2. **3e 补完（在 #374）。**
     - a. 英文补位行少了分隔符。SPEC §7（SPEC.md 第 879 行）是「Good for: {topics} · Post the first one ›」，代码拼出来是「Good for: … Post the first one ›」，新测试钉住的正是这个不合 SPEC 的串。中文照 SPEC：「适合在这里问：{补位话题} 发第一帖 ›」。代码和测试一起改。
     - b. home.typeGuide、home.typeRules 进了语言包，但没有地方用。SPEC §5.2 S1 要求「新来先看」每行标题前加 12px 类型标签「守则」或「指南」，现在只渲染了标题。按 SPEC 补上（手机 §5.3 ④ 同样处理）。一条帖子算守则还是指南按 SPEC 判断，SPEC 判断不了就写进 ④。
     - c. home.events、home.allEvents 没有地方用，这是对的：近期活动区块依赖 P4.8（SPEC §5.2 S2、§5.3 ⑤ 和第 374 行）。在 STATUS 写明这两个 key 等 P4.8，现在不做活动区块。
     - d. 新的语言包测试对照的是手抄进测试文件的 SPEC 表，不是 SPEC.md（代码分支上没有 SPEC.md）。测试可以保留；在测试文件开头写明抄自哪一版 SPEC §11（docs_sha），并在 STATUS_LOG 写明：SPEC 改了要同步改这张表。
  3. **3c 补完（在 #374）。**
     - a. 并发上限只有小程序需要。H5 首页现在要多等一轮网络往返（原来一轮出结果，现在两轮）。把六个的上限改成只在小程序上生效，H5 照原样一次发出。平台判断用仓库已有的写法；在 .ts 里用条件编译时，块里声明的东西不许在块外用。两个平台各要有测试。
     - b. 作废的旧请求还在排队。clearHome() 或再次 loadHome() 以后，上一轮排着的请求照样发出去，而且排在新一轮前面；核查方的探针显示新一轮因此从两轮往返变成三轮。拿到槽位时如果这一轮已经作废，就不发请求，直接把槽位交给下一个。
     - c. 测试补三条，每条先在故意改坏的代码上确认会红：读失败或抛错时槽位会还回去；回帖查询也走槽位；两个 useCommunityHome() 实例共用六个槽位。
     - d. D-46 第 3 项 c 的前提算少了，把更正写进 ⑥：小程序上两个轮询在每次对账时各有 2 个并发请求（收件箱对账是 refreshUnreadCount 加 runConversationRefresh，通知对账是列表加计数）。登录用户停在首页时，稳态最坏是 6＋2＋2＝10，正好到微信上限；碰上 App.onShow 的资料刷新会到 11。微信基础库 3.8.10 起，超过并发上限的请求会排队（wx.request 文档里 RequestProfile 的 queueStart、queueEnd）；更老的基础库可能直接失败，而 manifest 没设最低基础库。这件事写进 ④ 的手动验证清单，由 Eric 在开发者工具里看；不加全局限流器。
  4. **3d 测试补两条（在 #374）。** 每条先在父提交 86ffd0e 上确认会红：关注的人全被我屏蔽时，不发帖子查询，hasMore 为 false，显示 SPEC §6.2 对应的空态；关注列表读成功以后按这些人查帖子。现在的桩里 loadMyFollowing 从不把 followingLoaded 设成 true，三条相关用例走的都是失败分支。另外，读关注列表失败那一处的 invalidatePosts() 没有测试钉住；补一条，或者在 STATUS_LOG 写明为什么不需要。
  5. **3a 的副作用交给 3f 一起看。** 3a 以后，小程序冷启动直接进 suspended、reconsent、profile-recovery、onboarding、welcome、login 的登录用户也会开始收消息和通知，新消息 toast 和通知横幅可能盖在 suspended、reconsent 页上。做 3f 时按 SPEC §6.5.1 判断这些页面该不该出提示；不该就在这些页面不弹（监听照开）。每一级 suspension 都要有测试。
  6. **主包。** 核查方按 CI 环境把 #374（6d6c598）和 3d24a8e 试合：主包 1,551,949 字节，余 20,915。离 D-46 第 4 项的 64 KiB 还差 44,621 字节，这还没算 #369 上的 3b、3f 和 #372、#373。这一轮四个修复一共加了 1,406 字节，其中 3e 占 937。第 4 项照常做；本条第 2、3 项做完各量一次。
  7. **PR 文案。** #374、#375 的描述是 17:40Z 改的，之后代码又推了三次，描述「已知问题」里列的并发、关注帖子流、11 个 key、AppSidebar 监听都已经修了。本批收尾、写 FINAL 之前，按当时的 head 把 #369、#374、#375 的描述再对一遍，照旧不转 ready。#370 描述还写着「D-01 至 D-41」，一起改。
  8. **顺序和报告：** 第 1 项在下一次写 STATUS 时做。第 2–5 项排在 3f 之后、D-46 第 5 项（集成试合）之前；第 4 项（腾空间）照常进行。第 7 项在收尾时做。每项最多试 3 次。目标范围扩到 D-46 第 1–6 项加本条，在 STATUS_LOG 记一笔。「第四批（D-46）」报告里，本条各项单独成行。

- **D-48 3b、3f、第 4 项核查后由 supervisor 定的事**（2026-11-13 14:10 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据同 D-46。D-46、D-47 照旧有效，本条只做补充；【硬】条照旧高于本条，Eric 看最终报告后可以改其中任何一项。背景：supervisor 对 3b（3588c24）、3f（520e55a）、第 4 项（8972507、1443d5c、ecc330b）和 D-47 第 1 项的文档做了五个独立核查。其中一项在本机 PG17 上载入迁移里的真实函数体，用 L0–L5 账号逐个跑了写入。第 4 项超额完成；3b 要改一处；3f 要撤回门禁放开的那一半。
  1. **3f：撤回 App.vue 门禁的放开（在 #369，最先做）。** D-46 第 3 项 f 的前提是：服务端已经拦住受限账号的写入，没拦住就停。L71 只核对了 posts、post_comments、items、messages 四个 BEFORE INSERT 触发器，可 520e55a 放开的是整个 app，不只是社区。核查方实测，有效级别 L2–L4 的账号做下面这些写入，服务端都不拦：
     - 商品会话 INSERT（20260916050227 第 58–62 行只在 is_direct 时查限制）；
     - make_offer、respond_to_offer（报价附言最多 300 字，会给卖家发通知）；
     - propose_meetup、respond_to_meetup、reschedule_accepted_meetup（地点和附言，会发通知，并经 /api/meetup-notify 发邮件）；
     - submit_transaction_rating（公开评价，最多 500 字）；
     - items UPDATE（改已有商品的标题、描述、价格、图片；降价会把新标题推给收藏的人）；
     - profiles UPDATE、头像上传、follows、post_likes、post_comment_likes（后三个会给对方发通知）。
     等于给受限账号开了一条私信通道，和服务条款 L2「不能发帖、发消息、上架」、suspended.sub 的文案都矛盾。另外，L2–L4 从此没有入口进 pages/suspended，看不到限制详情，也用不了应用内申诉；已经停在 pages/suspended 的 L2–L4 用户会卡在那一页。
     改法：在 #369 上用一个新提交，把 requiredGatePath() 恢复成 3588c24 的样子，所有有效的 L2–L5 都去 pages/suspended；然后照常 merge 进 #375、#374。520e55a 已经随 30c4b4d merge 进了 #375，不要在 #375 上 revert 那个 merge 提交：以后 #369 合进 main 时，那个 revert 会把 #369 的改动再撤一次。plaza、post 里「打开面板之前拦」和回复栏的受限提示可以保留：L2–L4 暂时走不到，以后放开时用得上。community-restricted-account.test.mjs 按恢复后的行为改，L2–L5 每一级都断言去 pages/suspended，过期的 L2–L5 一切正常；先确认改后的测试在 520e55a 上会红。不建迁移，不改 RLS。
     写进 ④ 请 Eric 定两条路：一是先用新迁移在服务端拦住上面这些写入，再按 SPEC §6.5.1 让受限账号浏览；二是只放开社区几页，其余页面照旧挡住（只靠客户端，服务端照样不拦）。附上写入路径表；supervisor 的核查结果只作线索，OMO 自己逐条再核一遍再写。③ 里给 L71 记一笔更正：前提只核对了四个 INSERT 触发器。FINAL ② D-45.5b 行写明 restrictedReply、restrictedPost 代码已接上，但撤回门禁以后 L2–L4 暂时看不到。
  2. **3b：操作菜单的标题没显示（在 #369）。** uni-app 小程序运行时（@dcloudio/uni-mp-weixin 3.0.0-4080420251103001，dist/uni.api.esm.js 第 1161–1164 行）对 showActionSheet 有参数映射 `toArgs.alertText = fromArgs.title`，调用方自己传的 alertText 会被覆盖成 undefined。所以 3588c24 的操作菜单在任何基础库上都没有「关闭发帖面板？」这个标题，只剩「保留草稿 / 不保留 / 取消」，不合 SPEC。改成传 `title`。测试要能抓住这一点：现在删掉 alertText 那一行，8 条照样全过。
  3. **#369 merge 进 #374 有冲突。先做完第 1、2 项再 merge。** 核查方试合 6d6c598 × 520e55a，四个文件冲突：plaza/index.vue、post/index.vue（3 处）、community-board-deeplink.test.mjs、community-post-topics.spec.ts。en.ts、zh.ts 会自动合并，但 plaza.restrictedReply 各出现两次，typecheck 报 TS1117。L71「如果冲突取同一个值」的预判不对；STATUS 第 11 条补一张 #369→#374 的冲突图。#374 的 openComposer(board?) 和它新加的六个入口也要带上 #369 的拦截。merge 完跑 community-restricted-account、community-mp-dialogs 和全量检查。
  4. **第 4 项收尾（在 #375）。**
     - 目标已达到。核查方按 CI 环境试合（没推送）：#375 单独余 250,545 字节；#374＋#375 余 201,481；#375＋#369 余 248,614。STATUS 阻塞第 13 条和试合行里的「还差 44,621」改掉。五个 PR 都合上的数等 D-46 第 5 项。
     - mini-program-subpackage-routes.test.mjs 第 6 条（分包里的代码只从本分包引用）在 3d24a8e 上只因为对照断言而红，没证明过能抓到真正的跨包引用。做一次变异：在主包页面 import 一个分包里的模块，确认这条会红。L73「修复前 1 条失败」实为 2 条，更正。
     - pages.json 新加的注释把 chat 写成「app 自己会打开的页面」，不对。chat 留在主包，是因为它只是 ChatThread 外面 2 KB 的壳。改注释。
     - 没有 preloadRule：login、search、notifications、settings、legal 等页第一次打开要先下载分包，下载失败没有提示。写进 ④ 的手动验证清单，由 Eric 在开发者工具里看；现在不加。
  5. **范围外的 showModal 英文按钮（只记录）。** 核查方查了全 app：main（已在生产）上 index/index.vue:887 的「Got it」、:949 的「Restore」「Cancel」，detail/index.vue:1204、profile/index.vue:766 的「Messages」，都超过 4 个字符，小程序上走得到。微信文档只写「最多 4 个字符」，没说英文怎么数，也没说超长时是整个弹窗失败还是截断。写进 ④：请 Eric 在开发者工具的英文环境点一次，确认会失败再修。
  6. **文档。** STATUS 的 docs_sha 还是 81196fa；按 RUNBOOK §8 第 2 步，应当是本次写回之前材料分支的 HEAD。
  7. **顺序：** 1 → 2 → 3 → D-47 第 2–5 项 → 本条第 4 项 → D-46 第 5、6 项 → D-47 第 7 项。每项最多试 3 次。目标范围加上本条，在 STATUS_LOG 记一笔。「第四批（D-46）」报告里，本条各项单独成行。

- **D-49 受限账号按通行做法处理：先在服务端拦住写入，再放开浏览**（2026-11-13 14:20 CT。Eric 2026-11-13 14:11 CT 对 D-48 第 1 项两条路的原话：「这个你按照一般标准来吧」。supervisor（Claude，Eric 自己账号上的会话）据此选第一条并写入）：限制如果只靠客户端挡，绕过客户端的人就等于没被限制；常见平台的临时限制（只读模式）都是服务端拒绝写入，客户端只负责提示。D-48 第 1 项「写进 ④ 请 Eric 定两条路」改为：Eric 已定，按本条做。【硬】条照旧高于本条。
  1. **D-48 第 1 项照做。** #369 恢复成所有有效的 L2–L5 都去 pages/suspended。#369 按原计划上线，不等本条。
  2. **本条另开一个草稿 PR。** 分支 `codex/community-restricted-20261113`，从 D-48 第 1、2 项做完后的 #369 head 切出，base 设成 `codex/community-topics-20261112`（#369 合进 main 以后改成 main，写进 ⑦）。本条第 3–5 项都在这个分支上做。D-45 到 D-48 的「不新建迁移」只对这个分支解除，而且只限本条的一个新迁移；其余分支照旧。不改已经存在的迁移，20261112120000 一个字节都不动，不改 `.github/workflows/`，不改 RLS 以外的权限模型。
  3. **迁移：有效级别 L2–L5 的账号，服务端拒绝下面这些写入。** 用现有的 moderation_private.current_profile_state（或 is_posting_allowed）判断，报和 trg_enforce_actor 同样的错误 `suspension_active:<level>:<until>`。
     - 要拦（会被别人看到或通知到别人）：商品会话 INSERT（is_direct 以外那一支）；make_offer、respond_to_offer（含还价）；propose_meetup、respond_to_meetup、reschedule_accepted_meetup；submit_transaction_rating；follows INSERT；post_likes、post_comment_likes INSERT；items UPDATE 中改内容的列（标题、描述、价格、图片、位置、分类、listing_details、negotiable、condition）以及把商品重新上架；客户端能改内容的 posts、post_comments UPDATE；profiles UPDATE 中公开显示的列（昵称、简介、状态、位置、头像）；item-images 存储桶上传。
     - 照旧允许：所有读；删自己的内容；把自己的商品下架或标为已售；举报、屏蔽、收藏、保存的搜索、隐藏、通知已读，会话的置顶、静音、已读和归档；submit_appeal；同意新版条款（record_consent）；注销账号；登录和邮箱相关。
     - 动手前，把 D-48 第 1 项的路径表当线索逐条核对，再自己从迁移里把所有写入路径过一遍，有遗漏的补进来；判断不了归哪边的写进 ④。
     - 迁移照 ENGINEERING §6 和 P2.5 的做法，配 PRECHECK、VERIFY、REGRESSION，在本地 L-SQL 环境重放。REGRESSION 要覆盖：L0、L1 和过期的 L2–L5，每条写入都成功；有效的 L2–L5，每条要拦的写入都报 suspension_active，每条照旧允许的都成功。迁移定稿后算 sha256 冻结，记进 STATUS_LOG。应用到 staging 和生产都归 Eric，列进 ④ 和 ⑦。
  4. **客户端。**
     - App.vue requiredGatePath()：只有有效的 L5 去 pages/suspended，L2–L4 可以浏览（即 520e55a 的改法）。
     - L2–L4 要能在 app 里看到限制详情、用到申诉：加一个不挡操作的提示条，点开进 pages/suspended；pages/suspended 对 L2–L4 要有回首页的路，不能卡住。文字用 SPEC §6.5.1 和 §11 已有的 key；SPEC 里没有的文字写进 ④，代码先用最接近的 SPEC 文字。
     - 第 3 项拦住的那些入口（聊天发送、报价、约见、评价、发布和编辑商品、改资料、关注、点赞），客户端先拦一道：提示受限和恢复日期，不让用户填完表单、传完图片才失败。服务端照样拦。
     - utils/index.ts 把 suspension_active 映射成 SPEC 的「账号受限」文字并带恢复日期；不再当 error 报 Sentry；聊天发送被拒时不显示「点击重试」。
     - L0–L5 和过期的每一级都要有测试，先在修改前的代码上确认会红。
  5. **上线顺序。** 本 PR 的迁移要先在生产应用并跑通 VERIFY，前端才能合；顺序反过来，就会出现「客户端放开了、服务端还没拦」的空档。这一条写进 ④、⑦、PR 描述，并按 RUNBOOK 现有的「Schema-coupled release order」一节补一条上线检查项（2026-08 那次 consent 版本和迁移不同步，把全站锁死了几个小时）。
  6. **顺序：** 本条排在 D-48 全部和 D-47 第 2–5 项之后、D-46 第 5、6 项之前。第 3 项在本地 L-SQL 重放过不了，就停下写清停在哪。目标范围加上本条，在 STATUS_LOG 记一笔。「第四批（D-46）」报告里本条单独一节。

- **D-50 小程序 showModal 按钮文字按微信基础库的实际规则算**（2026-11-13 14:45 CT。Eric 2026-11-13 14:11 CT 让 supervisor 去模拟，原话「这个你去模拟一下」；supervisor（Claude，Eric 自己账号上的会话）按结果写入）：开发者工具的服务端口在安全设置里，是关着的，supervisor 没去开，改为解开本机开发者工具缓存的基础库 3.15.0、3.15.1、3.15.2，读 WAServiceMainContext.js。开发者工具模拟器和手机都运行这份代码。三个版本的检查完全一样：`confirmText.replace(/[^\x00-\xff]/g,"##").length > 8` 时以「showModal:fail confirmText length should not larger than 4 Chinese characters」失败，弹窗不出现；cancelText 同理。也就是说，中文等非 ASCII 字符每个算 2，英文、数字、空格每个算 1，上限 8。拿这条规则过了 main 7b18f20、#369 520e55a、#374 6d6c598、#375 30c4b4d 上全部 showModal 调用，中英文都算了。
  1. 生产上的「Got it」（6）、「Restore」（7）、「Cancel」（6）、「Messages」（8）都没超。D-48 第 5 项撤销，不写进 ④。
  2. 超限的只有「Keep draft」（10）。#369、#375 上它只在 H5 走到（3b 已改）；#374 6d6c598 还没有 3b，小程序上照样会失败，D-48 第 3 项 merge 以后消失。3b 的改法仍然成立。
  3. community-mp-dialogs.test.mjs 第 40 行按「不超过 4 个字符」判断，比实际严。改成上面这条规则并注明出处（基础库版本和文件名），范围扩到全 app 小程序走得到的 showModal，不只社区页面；然后用一个 9 单位的英文串、一个 5 个汉字的串各做一次变异，确认会红。en.ts 第 473、724 行和 plaza/index.vue 第 1526 行的注释写的是「4 个字符」，一起改准。改在 #369，随 D-48 第 3 项 merge 到 #374、#375。
  4. 限制：只核了 3.15.0–3.15.2，更老的基础库没有核；manifest 没设最低基础库。showActionSheet 只查 itemList 不超过 6 项，alertText 和每一项都没有长度检查。
  5. 顺序：第 3 项排在 D-48 第 2 项后面，同一个提交或紧接着做都行。
  6. **这一批做完就停。** Eric 2026-11-13 14:16 CT 原话「然后等你这一大轮跑完可以听一下」（语音输入，按「停一下」理解）。D-46 到 D-50 都做完或停下、FINAL「第四批（D-46）」和 STATUS 一起提交以后，结束当前目标，不再自己设新目标，也不从 BACKLOG 往下接新任务，等 Eric 或 supervisor 的下一条指示。

- **D-51 第五批：修第四批核查发现的问题，重启 D-49，开一个只改 ci.yml 的草稿 PR**（2026-11-19 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-19 17:18 CT 原话「先把号都重新登录了，后面的都给你批准你去监督跑就行了」，18:18 CT 原话「任务和之前的要求都一致」，以及他同日在弹窗里的三个选择：staging 现在应用 20261112120000（由 supervisor 做，见第 6 项）；让 OMO 开只改 ci.yml 的草稿 PR（第 4 项）；demo 里「转发 · CSSA」的虚构活动保留现状（第 7 项）。范围由 supervisor 定：第 1–7 项做完就停。第 4 项按 Eric 批准给 STOP-9a 加了一条例外，已经写进 RUNBOOK §12 第 9a 条；其余【硬】条照旧高于本条。背景：supervisor 对第四批报告做了五个独立核查（每个配一个反驳方），没有阻断项，也没有大问题；集成 412e14d 的主包 1,374,461、全量 2248 / 2247 / 0 / 1、typecheck、npm audit、117 次推送全是快进、冻结迁移逐字节一致，都在 supervisor 的机器上复现了。本条下发前又过了一轮独立审阅。下面是要补的地方。
  1. **号池与额度（一直有效）。**
     - 2026-11-19 18:15 CT supervisor 实查：Claude 号池里 default（admin@）、account-2（board@）、account-5（Eric 当天新加的 Claude Ultra 号）、account-4（LuciaMin@）都已登录、可用；account-3（event_manager@）Eric 近期不登，别指望它。ChatGPT 的 default、login-2 都能用。
     - 用号顺序是 Eric 2026-11-19 18:01 CT 定的，原话「然后后面优先admin和board，然后这个号，然后chatgpt的号，然后再是Lucia的号」。Claude 号池的顺序 supervisor 已经用 account_order 设成 default → account-2 → account-5 → account-4。ChatGPT 是另一个 provider，插不进这个顺序：前三个 Claude 号都接近 60% 时，supervisor 把主线程切到 ChatGPT，ChatGPT 也用完了再切回来用 account-4。
     - 每个号的周用量（7d）最多用到 60%。这一条取代 D-43 第 6 项的「可以全部用掉」。OMO 能做的只有两件：挑子任务类别时，某类别首模型所在的号已到 60%，就不挑这个类别；在 STATUS「阻塞」里记一笔。OMO 不改 ~/.omo，不切主线程的模型，不改号的顺序（D-42 第 7 项照旧）；这些由 supervisor 做。所有能用的号都到 60%：停下，把已完成的部分写进 STATUS 和 FINAL。
     - supervisor 2026-11-13 18:10 那条「子任务只用 ChatGPT 打头的类别」解除。子任务因为登录或额度中断，照那条的做法记进失败子任务表，然后改派或由主线程接手。
  2. **第四批报告和文档的更正（材料分支和 tony-ws 本机；STATUS_LOG 只追加）。**
     - a. FINAL 第四批开头、⑦ 和 STATUS 的 next_task_id 把停止规则引成了「D-50 第 2 项」，应为第 6 项。
     - b. 第四批 ② 的 docs_sha 一列有 13 行写的是「记录这条的提交」，不是 FINAL 第 17 行定义的「写回前的材料分支 head」（D-46.1、D-46.2、D-46.3a/3d/3c/3e/3b/3f、D-46.4、D-47.1、D-49、D-46.5、D-46.6）。按 STATUS_LOG 对应条目的 docs_sha 改，整列一个含义。
     - c. D-47.6、D-48.5（被 D-50.1 撤销）、D-48.6、D-50.1 各补一行；标着「D-48.2 / D-50.1」的那行按实际内容改标签；③ 补一行 L71 的更正（前提只核了四个 INSERT 触发器）。
     - d. #370 的红 run 漏列了：⑥ 少 43528915421（c4557c0）、43538315477（ed26304）、43542174637（abbd6b0）、43543108152（f20f44c）、43552639055（82b4ccf）；STATUS 除这五个外还少 43547172052（45add2a）。失败步骤都和 43493142000 一样。可以逐个补，也可以写成「f43bdd1 以后 #370 每次 run 都是同一失败，43509639602 另有一处」。
     - e. STATUS 过时的几处：CI 节「上一次」应是 43503547193（ae058c2）；验收表 D-46 第 4 项那行和 3b、3f 两行改成当前 head 和字节数；「版本」表的「四个都是草稿」改对数目。
     - f. ④ 里 #372 手工合并规则的 api/share-post.js 一条写窄了：412e14d 里兜底的标题和描述都取 #372（含「A post on Cornfield」和无帖时的描述），照实写。
     - g. 「五个旧名和「示例」」实为四个旧名（Illini Market、Illini 集市、校园广场、Campus Plaza）加「示例」，改正。
     - h. 本批约 19 次代码推送用了 `--no-verify`，STATUS_LOG 只记了 L66、L77、L90 那几次。追加一条补记：逐个列出 SHA 和推送前那次 run-checks 的日志名。以后每次 `--no-verify` 都写进「命令」字段。RUNBOOK 第 128 行说宿主机 SQL 测试「会跳过」，实际有 4 个会报 `initdb ENOENT` 失败；改成实情（#371 的 postgresBinDir 会消掉这个问题）。
     - i. RUNBOOK §3 写着「`git worktree list` 只应列出上表里的目录」。长期用的 illini-mpbudget、illini-deps、illini-restricted、illini-d46-integration、illini-docs-brand7，以及本批第 3 项 b、第 4 项新建的目录，补进表里。下面 6 个证明用的 worktree 逐个处理，不用通配（~/.cache/illini-dev 是容器的 HOME，不是 worktree，别碰）：~/.cache/illini-d50-dialog-proof、~/.cache/illini-following-d47-proof、~/.cache/illini-home-proof-st01a1d65b、~/.cache/illini-subpackage-d48-baseline、~/.cache/illini-subpackage-d48-mutation、~/work/evidence/D50-followup/history-tree。要留的证据先存进 $EV：history-tree 有未提交的改动，把 `git diff` 的输出、`git ls-files --others --exclude-standard` 的清单和那些文件都存好。然后用不带 `--force` 的 `git worktree remove`。被拒（有改动或未跟踪文件）就留着，写进 STATUS_LOG，不另找办法删。
     - j. run-checks 每份日志的开头加上 `git write-tree` 的结果，有 MERGE_HEAD 时一并写，这样「推送的树就是检查的树」能在日志里查到。分三步：先 `cp -p ~/work/illini-dev-env/run-checks.sh ~/work/illini-dev-env/run-checks.sh.before-D51-20261119`；再改实际脚本；同一个材料分支提交里更新 appendix/env/run-checks.sh，并记下新旧 sha256。
     - k. 以后的 STATUS_LOG 条目都写全 9 个固定字段（L80–L89 有缺）。已写的不改，更正一律追加新条目。
  3. **#374 和 #372 的两处代码小修。**
     - a. #374 的 app/src/pages/post/index.vue：第 314 行 `<view v-if="replyFailed" ... @click="retryReply">`（显示 `t('plaza.replyFailed')`，中文「没发出去，点此重试」）和第 288 行的 `v-if="replyRestricted"`、第 291 行的 `v-else` 平级，受限时两条会一起出现。改成受限时不显示重试，retryReply 在受限时也直接返回。测试先在 2e0f582 上确认会红。这一行只在 #374 上（来自 c16f0a1），D-49 的分支看不到它，所以在 #374 上修。聊天的「发送失败 - 点击重试」（chat.sendFailed）归第 5 项的 D-49 客户端，不在这里改。
     - b. 「集」字印章：CommunityHome.vue 第 108、123 行的两个 `u-thumb-ph-seal` 占位还是「集」。#374 比 #372 先上线，那时其他页面也还是「集」，所以 #374 上不改。改法：在 #372 上加一条测试，拒绝 app/src 下任何 `u-thumb-ph-seal` 占位里的「集」（#372 单独跑时照样通过）；FINAL ④ 的 #372 手工合并规则加一句「CommunityHome.vue 两处占位改成玉」；新建一个本地集成分支 `wip/d51-seal-integration`（目录 ~/work/illini-d51-seal，不推送），照 412e14d 的做法把五个 PR 再合一遍，确认这条测试改之前会红、改了以后会绿。
  4. **只改 ci.yml 的草稿 PR（Eric 2026-11-19 弹窗批准；STOP-9a 只对这个分支、只对下面两处改动解除，已写进 RUNBOOK §12 第 9a 条）。**
     - 新分支 `codex/config-ci-runner-20261119`（目录 ~/work/illini-ci-runner），从 origin/main 7b18f20 切出，只改 .github/workflows/ci.yml 一个文件。
     - 改动一：`git cherry-pick c52badf`，逐字节一致。这是 Eric 2026-11-12 在 #369 上的提交，把 build-h5、public-smoke、authenticated-smoke 三个装浏览器的 job 钉到 ubuntu-24.04。只钉这三个，其余 job 照旧 ubuntu-latest。这是 #371（Playwright 1.65）合进 main 之前让 main 先变绿的临时办法，和 D-16 一致；#371 合并以后要不要回到 ubuntu-latest（P1.5 DoD ③），由 Eric 定，写进 ④。验证：对 04edaa3、2e0f582、571be45、b259105、55716ba 各跑一次 `git merge-tree`，ci.yml 要 0 冲突。
     - 改动二：npm audit 那一步保持 moderate 门槛，只放行一条 GHSA-8g5g-mxqh-grgj，其他 moderate 及以上照样失败。命令里保留 `npm audit --audit-level=moderate` 这个子串（比如后面再加 `--json`）和现有的 `if:` 门。#320、#321 留下的行为（只对传输失败重试、180 秒封顶、用 npm 11）和 #329 加的依赖门（只有 PR 改了 app/package.json 或 package-lock.json 才审计）都不变，路径判断不改。放行条目写上复查日期 2026-12-13，过了这一天就不再放行，并输出一条 `::warning::`。注意：上游 vite 6.4.5 已经修了这个问题；仓库装的是本地重建的 6.4.4 归档（app/package.json 里的 `file:./vendor/source-builds/...`），npm 没法自动修，所以才要暂时放行。另一条路是在 6.4.5 上重建这个归档；这属于依赖变化，本批不做。PR 描述把两条路都写清楚，由 Eric 选。
     - 两处改动都要让 scripts/ci-hook-contract-boundary.test.mjs 等现有测试原样通过。要改测试才能过，就停下，写进 ④。
     - 验证：把 ci.yml 里审计那一步的 run 块原样抽出来，用 run-checks 的 `cmd` 在容器里跑三次，日志都进证据目录：(a) 用 7b18f20 的 lockfile，预期 exit 不是 0，失败列表里没有 GHSA-8g5g-mxqh-grgj；(b) 用只剩 vite 这一条的 lockfile（55716ba 或 412e14d），预期 exit 0；(c) 喂一份多一条 moderate 的 audit JSON，预期失败。YAML 要能解析，能跑 actionlint 就跑。PR 自己的 CI 上审计这一步显示 skipped 是预期，PR 描述里写明：放行逻辑要等合进 main 以后的 push 或每周定时任务才第一次真跑；main 上的 Boundary 要等 #371、#373 合并后才会绿。
     - PR 保持草稿，base 是 main，描述写清改了什么、为什么、怎么看结果。它和 #369、#374、#375 上的 c52badf 逐字节一致，合并时不冲突；可以先合。
     - 推送如果因为令牌没有 workflow 权限被拒：不换别的路子，分支留在本地，用 `git format-patch` 导出到证据目录，写进 ④。supervisor 会从 Eric 的机器上推。
  5. **重启 D-49（分支 codex/community-restricted-20261113，base #369）。** D-49 第 1–5 项照旧有效，本项只解开上次停下的地方：
     - 批准新增一个只给本地用的文件 `supabase/_ops/LOCAL_BOOTSTRAP_20260916211900_storage_objects_version.sql`，给本地 storage.objects 补 version 列（为了和托管的 Storage 一致，也补 owner_id）。时间戳按 D-44 第 2 项的惯例，取第一个用到这一列的迁移：20260916211900_chat_media_storage_preflight.sql 第 20 行，在 private.enforce_chat_media_upload() 里；上次真正报错的是 20260919064706 的 queue_chat_video_review()，也在这一列之后。文件头和守卫照 LOCAL_BOOTSTRAP_20260916073035_auth_users_ban_delete.sql 的写法（RUNBOOK §5.1 第 3 条）；漏了 `IS DISTINCT FROM 'lsql-replay'` 守卫，回放脚本会悄悄跳过这个文件。列的来源写 supabase/storage 某个 tag 下的迁移文件名。
     - 强制失败验证：去掉 version 列再跑一次。这两个函数都是 plpgsql，建函数时不解析列，所以预期回放照样 181/181，报错出现在 REGRESSION（或夹具）第一条往 storage.objects 插行的语句上：`record "new" has no field "version"`。失败出在夹具，不出在迁移，这就算验证成立，不算尝试次数。两次日志都留下。
     - 已有的文件一个都不改。两份 manifest 里已有的行不动；LOCAL_BOOTSTRAP 文件不进 manifest；D-49 的新迁移照 ENGINEERING §5.0 第 1 条往 manifest 追加一行，README 计数句和计数断言一并改。
     - PG 查找不算阻塞：Node 回归可以像 P2.5 的 scripts/community-post-topics.test.mjs 第 8 行那样写死 PostgreSQL 17 的路径；#371 合进 main 以后，按 P1.8 改成 postgresBinDir()。
     - 正式回放之前，先在一次回放出来的库上单独跑 REGRESSION 的夹具和目录查询，把自己 SQL 写错的地方先修掉（上次第 2 次失败的 `text || "char"` 就属于这种）。这类单独试跑不算尝试次数。新文件提交以后，完整回放重新给 3 次机会。
     - 然后照 D-49 第 3–5 项做：迁移加 PRECHECK、VERIFY、REGRESSION，全等级回归，sha256 冻结，客户端，上线顺序，开草稿 PR（base `codex/community-topics-20261112`）。PR 描述开头加粗写明：本 PR 的迁移要先在 staging 和生产上应用并跑通 VERIFY，前端才能合。帖子回复那一行归第 3 项 a。
     - 3 次还过不了：停下，写清停在哪条迁移、哪个夹具、还缺什么。
  6. **staging 上的 20261112120000（supervisor 已做完，OMO 只做后续）。** Eric 2026-11-19 批准 supervisor 把它应用到 staging-smoke（hygkwxugskijadgfisji），生产不动。这次由 supervisor 代做，取代 E4 第 3–4 步的「Eric 本人执行、在 PR 留言」。D-29 / E2（书面确认 staging 只有合成数据）仍没完成，P2.6 照旧等它。
     - 应用前：做了只读核对，台账里没有这一条；PRECHECK 去掉 `\set` 那一行后，用 execute_sql 跑，返回空、没有报错；三个运行期才解析的依赖都在，authenticated 的 INSERT / UPDATE 列和 anon 不可写都符合预期，没有长事务。
     - 应用：2026-11-19 18:01 CT，用 apply_migration 跑了一次。name 写的是完整的 `20261112120000_community_post_topics`；发送内容只去掉了第 3 行 `BEGIN;` 和第 599 行 `COMMIT;`，sha256 e5738298d3fb3de12494ab2098d95367d20a199e78424761bd7e21c4e95461b3；迁移文件本身的 sha256 仍是 e2a85c3e…。
     - 应用后：台账从 197 行变成 198 行，新的一行是 version 20261120000144、name `20261112120000_community_post_topics`。VERIFY 也去掉 `\set` 那一行后跑，返回空、没有报错。四个函数体的 md5 和按文件推算的完全一致：validate_post_topic e639a99441841a7d79080db62b304ad1，search_community_posts 1dfd91b93a4d7979d7f9e9dd121295b8，admin_get_report_detail acaae3fedb31e79a867e7a685ad326b5，capture_report_target_snapshot 299b759951355b171870963af375c3f8。触发器是 BEFORE INSERT OR UPDATE OF title, category，tgenabled=O；validate_post_topic 是 SECURITY DEFINER、search_path=pg_catalog、只有 postgres 能执行；posts_visible 仍带 status='active' 和 profile_content_visible 两个过滤条件。
     - staging 另缺 3 条和本迁移无关的旧迁移（20260811140018、20260811143207、20261003175231），这次不补，写进 ④。
     - 在 STATUS_LOG 补记三个伴随文件的 sha256（ENGINEERING §11 要求，L46 只记了迁移本身）：PRECHECK a4e6250914f7cd244d26c9852956793872b4046ed6fe56b16974943cdf6d6624，VERIFY de45bb91e09a1ebb22c8f23774994417eb84f139b105e4d6e042a777c5d277ac，REGRESSION e7d4caedc836bec780d1311b950ead706306210a3ca81f020aa324a1cd3c52f2。
     - public sweep 不再算「等 E4 的预期失败」，D-42 第 3 项「不重跑」对它解除。按 RUNBOOK §7 的第 3 种办法在 #369 上推一个空提交，重跑一次 CI，code_sha 跟着更新。记结果时用 `gh run view <id> --log | grep -m3 'Image: ubuntu'` 一并记下 runner 镜像：停在 Install Playwright、镜像又是 26.04，就写「schema 预检已过，卡在第 4 项要修的 runner 问题」。verify-public-read-schema 通过，就在 STATUS 把 E4（staging 那一半）标成完成；没通过就照实写。P2.6、P2.13 仍然等 E2、E3、E5，不因为这一项开工。
     - staging 上 posts_visible 的写权限是 041 建视图时的默认权限，留着没收回（视图是 security_invoker，经视图写入仍按 posts 的列权限判，不算提权）。本批任何迁移都不做这件事，写进 ④ 由 Eric 定。
  7. **Eric 定的事和 E12 的说明。** demo 里「转发 · CSSA」的虚构活动保留现状（Eric 2026-11-19）。④ 的 E12 一行加一句：预览在真实 Chrome 里会报 1 条 CSP 错误，来源是 Vercel 给预览页注入的工具栏脚本（vercel.live），被 demo 自己的 `script-src 'self'` 拦下，不是 demo 本身的问题，生产不会注入。
  8. **目标、顺序和报告。**
     - 读到本条后，用 create_goal 设一个新目标：范围是本条第 1–7 项，完成线是 FINAL「第五批（D-51）」和 STATUS 在同一个提交推送。按 D-42 第 8 项重建一个 3600 秒的续跑提醒（建之前先 list，只留一个）。两件事都在 STATUS_LOG 记一笔。D-50 第 6 项「不再自己设新目标」这次不适用。
     - 顺序：先做第 1 项。第 3 项 a 和第 4 项先做（都小）；然后是第 5 项；第 2 项、第 3 项 b、第 6 项穿插着做。同一个分支同一时间只让一个子任务推送；顺序一变，当场在 STATUS_LOG 记 [OMO自决]。每项最多试 3 次，第 5 项按它自己的次数算。
     - 做完或停下以后，写 FINAL「第五批（D-51）」，八节格式照旧，每项单独成行，D-49 单独一节，和 STATUS 一起提交。然后结束目标，取消续跑提醒，不从 BACKLOG 往下接任务，等下一条指示。

- **D-52 第六批：把 #377 叠到 #374 上、补发帖的客户端预检、加固 #376 的放行逻辑、更正第五批报告**（2026-11-20 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-19 17:18 CT 原话「后面的都给你批准你去监督跑就行了」、2026-11-19 23:56 CT 原话「继续」、2026-11-20 01:16 CT 原话「可以了，我暂时先转public，然后你继续操作吧」。【硬】条照旧高于本条，D-51 第 4 项那一条 STOP-9a 例外照旧只限 #376 的分支。背景：supervisor 对第五批做了五个独立核查（每个配一个反驳方），没有阻断项。在 supervisor 的机器上复现了：Docker 本地 L-SQL 回放 182/182；D-49 全等级回归改后 3,390/0，在 04edaa3 上 2,442/948；8 个重写的函数除了限制检查只有两处已披露的改动。本条下发前又过了一轮独立审阅。
  0. **用号规则（取代 D-51 第 1 项的相应部分，一直有效）。** Eric 2026-11-19 选「照样用」：default（admin@）、account-2（board@）不设 60% 上限，用到额度耗尽为止；account-5、account-4 和 ChatGPT 的两个号仍按 60%。supervisor 已在 2026-11-19 23:56 CT 用 account_order 把顺序设回 default → account-2 → account-5 → account-4，取消了 account-5 的置顶；STATUS_LOG L95 里「admin、board 在本周额度重置前不用」作废。切到 ChatGPT 仍由 supervisor 做，OMO 不改顺序、不切模型。停下条件：default、account-2 都用尽，其余号也都到 60%。
  1. **#377 叠到 #374 上（分支 codex/community-restricted-20261113）。** 现在 #377 的 base 是 #369 的分支，可它和 #375、#374 合不到一起：在 app/src/pages/detail/useRatings.ts（#375 把 composables/useRatings.ts 挪到了这里）和 app/smoke/chat-realtime-handshake.test.mjs 上冲突；手工解完以后，全量还有 16 条失败。
     - 用 `git merge 6bdca97` 把 #374（已含 #369、#375）合进 #377，不 rebase。useRatings 的冲突：保留挪过去的文件，把 `assertWritesAllowed` 的 import 改成 `'../../composables/useRestriction'`；chat-realtime-handshake 两边都留。
     - 16 条失败里，10 条在 app/smoke/restricted-account-actions.test.mjs：第 546 行还按旧路径载入 composables/useRatings.ts，改成 pages/detail/useRatings.ts；第 548–551 行 mock 的键（'./useSupabase'、'./useAuth'、'./accountScope'、'./useRestriction'）改成新文件里实际的 import 路径（'../../composables/useSupabase' 等）。第 21 行是通用的读文件 helper，不改。
     - 另外 6 条在 #375 的 account-gate-prompts.test.mjs：第 221 行断言 L2–L4 进 pages/suspended，第 226 行断言 L2–L4 不弹入站提示。合并后的代码已经让 L2–L4 在可浏览的页面上弹新消息和通知横幅。照这个行为改：依据是 SPEC §11 的 suspended.sub 和 D-49 第 3 项「照旧允许：所有读」，受限只限写。第 221、226 行改成只有有效 L5 进 pages/suspended、L2–L4 照常弹提示；pages/suspended 上仍按 D-47 第 5 项不弹。
     - 合完跑全量、vue-tsc、h5、mpci 和 smoke。smoke 的 SMOKE_SPECS 要包含 restricted-account-notice.spec.ts：它是 D-49 提示条唯一的浏览器测试，run-checks 默认不跑它。在 STATUS_LOG 追加一条更正：第五批的「smoke 35」没跑这条 spec。用 390 和 1280 宽各截一张社区首页带提示条的图，只存在 ~/work/evidence，不进仓库。主包按 CI 环境量（核查方在同一组合上量到 1,379,997，余 192,867）。
     - 然后用 GitHub REST 把 #377 的 base 改成 `codex/community-home-20261112`，PATCH 只传 base 一个字段，PR 仍是草稿。本项取代 D-49 第 2 项括号里「#369 合进 main 以后改成 main」的 base 规则，以后按第 4 项 b 走。RUNBOOK §3 的 illini-restricted 那一行和 STATUS 的版本行里关于 base 的说法一并改。
  2. **发帖的客户端预检（在 #377 上，第 1 项之后做；这是本条新加的要求）。** usePlaza 的 createPost 发请求前没有 assertWritesAllowed，只有打开发帖面板（openComposer）那里查。回复在页面层发请求前查了，createComment 本身没查。两处都在 composable 层补上 assertWritesAllowed；测试也写在 composable 层，先在合并后的 #377 上确认会红（页面层的测试在那儿不会红）。CommunityHome 商品区补位卡「发布第一件 ›」的 openPublish 是 switchTab 到商品发布页，那一页自己有拦截，不改，在 STATUS_LOG 记一笔。
  3. **#376 的放行逻辑加固（只在分支 codex/config-ci-runner-20261119 上）。** ci.yml 的加固仍算 D-51 第 4 项那一处 STOP-9a 例外里的「改动二」。这个分支上除了 ci.yml，只多改 docs/NPM_DEPENDENCY_TRIAGE.md 一个文件：STOP-9a 不管 docs/，这里放宽的是 D-51 第 4 项「只改 ci.yml」的分支范围。
     - 失败也放行的漏洞：现在 npm 非零退出、但 JSON 能解析出空的 vulnerabilities（或者 vulnerabilities 是数组、或带 error 字段）时，脚本会放行。改成：npm 非零退出、又没有匹配到任何被放行的公告，就失败；报告带 error 字段，或者 vulnerabilities 不是对象，也失败。
     - 放行条件除了 GHSA 编号，还要求包名是 vite、严重程度不高于 moderate。同一个编号出现在别的包上，或者严重程度升级了，都不放行。被拦下的每条公告把依赖路径打到日志里。
     - docs/NPM_DEPENDENCY_TRIAGE.md：加一段带日期的「Status 2026-11-20」，写清四件事：仓库装的是本地重建的 vite 6.4.4；GHSA-8g5g-mxqh-grgj（moderate）放行到 2026-12-13；路线 B 要把 braces 3.0.3 的回补在 vite 6.4.5 或 6.4.6 上重做一遍，直接装 registry 上的 6.4.5 能让审计变绿，却会悄悄丢掉这个回补；2026-10-05 那份快照标成历史。
     - 测试照 D-51 第 4 项的办法：抽出 run 块，至少跑下面这些用例，日志放在 ~/work/evidence：真实依赖树；多一条 moderate；非零退出加空 JSON；带 error；vulnerabilities 是数组；同一编号出现在别的包上；严重程度升到 high；过了到期日。scripts/ci-hook-contract-boundary.test.mjs 等现有测试要原样通过。对 8257318、6bdca97、571be45、9c10a7e、d6f393d、b259105、55716ba 各跑一次 merge-tree，ci.yml 都要 0 冲突。
     - 同步改三处：#376 的标题和描述（REST 只改 title、body，仍是草稿；A/B 两条路里写上 braces 回补那句）；RUNBOOK §3 里 #376 那一行；第六批 ⑧ 加一行，取代 D-51.4「按公告编号、不按包名」的理由。
  4. **第五批报告和文档的更正（材料分支；STATUS_LOG 只追加）。**
     - a. **GitHub Actions 停过一段**：从 2026-11-20 约 01:25Z 起，#370 的 run 44653535391、44660742581、44671115623 都在 4–5 秒内结束（job 只有 2–3 秒），没有一个步骤跑起来。注解原话是「The job was not started because recent account payments have failed or your spending limit needs to be increased.」Eric 2026-11-20 01:16 CT 把仓库改成了公开，07:15Z 起是 PUBLIC，Dependabot 的 job 已经能拿到 runner，可 ci.yml 公开以后还没跑过。把这段写进 STATUS 的 CI 节和第六批 ⑥。本批第一次推送触发的 run，每个 job 都要有步骤（steps>0），也没有付款注解，才算 CI 恢复。要是 run 又在几秒内结束、0 个步骤、注解是付款失败：不重跑、不推空提交，记进 STATUS 的 CI 节和 ④，接着用本地结果。
     - a2. **仓库现在是公开的**：推上去的提交、PR 描述、PR 评论和 CI 日志，任何人都能看到。从本批起，不往仓库里加新的原始日志、带真实数据的截图、账号邮箱、凭据和 /home 开头的绝对路径。RUNBOOK §3 和 STATUS_LOG「命令」字段里已经在用的 ~/work/... 目录名照旧写，不算违规。④ 加一行给 Eric：材料分支、DECISIONS（含 D-51 里的账号邮箱缩写）和几个 PR 描述里已经有账号邮箱和工作站路径，现在都是公开的；OMO 不改写历史去删它们，要不要处理由 Eric 定。
     - b. **合并与迁移顺序**（以下写给 Eric，OMO 不执行；托管库的事属于 STOP-2/3）。写成一条完整顺序：
       - #376 随时可以合；#371 → #373。
       - P2.13 通过后，依次合 #369 → #375 → #374；#372 在 #374 之后任何时候手工合，规则见 STATUS 第 11 条，含 CommunityHome.vue 两处占位改「玉」，以及 #372 和 #369 在 share-post.js、en.ts、zh.ts 的冲突规则。
       - #377 最后合，前提是 staging 和生产上都已经应用并 VERIFY 了 20261112120000，再 PRECHECK、应用、VERIFY 了 20261114015420（生产上必须先有前一条，否则 D-49 的 PRECHECK 会报 restricted_account_writes_column_missing）。
       - 删 #374 的分支之前，先把 #377 的 base 改成 main；如果 #374 是 squash 合并的，改完 base 以后还要往 #377 里 merge 一次 origin/main。#377 的 base 改成 main 之前没有 CI。
       - 各部分分别写进 STATUS 阻塞第 1 条（迁移和 P2.13）、第 11 条（#372 规则）、第 12 条（改 base）、第 14 条（D-49），以及第六批的 ④、⑦。
     - c. 仓库 RUNBOOK 的 D-49 一条（de0950f 加的，在 #377 上）补三句：第 0 步，这个项目上已经应用并 VERIFY 过 20261112120000；尽量在低流量时段应用，因为它会在 10 张表上短暂加锁，包括 storage.objects 上的 ACCESS EXCLUSIVE；因 lock_timeout 或死锁中止，整个事务会回滚，重试就行。这一处推送排在第 1、2 项推送之后。#377 的 PR 描述最后按最终 head 重写：写上新的 base、发布顺序，并把待定政策问题补成和 FINAL 一样的 12 条（现在是 11 条）。
     - d. ⑤ 说 20261112120000 在 #372 上也一样，可 #372 根本没有这个文件，改正。
     - e. STATUS 过时的几处：
       - 「版本」表第 1 行还写「远端 04edaa3」，应为 8257318；worktree 一行改成当前的样子；
       - 第 8 行的用号规则按第 0 项改；
       - 阻塞第 4 条：CI 例外已由 #376 提供；
       - 阻塞第 13 条：#374 的 head 是 6bdca97；
       - 阻塞第 17 条：只用 ChatGPT 打头的类别那条限制已经解除，换成第 0 项的用号规则；
       - 阻塞第 19 条：按第 4 项 g 改；
       - 补记 #372 d6f393d 的 CI run 44651530274（Build H5 和 public sweep 失败在装浏览器那一步，是 ubuntu-26.04 的老问题）；
       - FINAL 第 443 行「（D-51 第 3 项 b 的测试）」重复了一遍，删掉一个；
       - STATUS_LOG 追加一条更正：第五批 ② 的 D-51.5 和 D-51.1 改成「部分」，理由分别是没写 D-49 第 2 项要求的改 base，以及第 1 项要求的阻塞记录没写。
     - f. ~/work/illini-restricted-client 是个活着的 worktree，不在 RUNBOOK §3 的表里。如果 local/d49-client-20261120 已经全部合进 #377、工作区也干净，就用不带 `--force` 的 `git worktree remove` 删掉；删不掉就补进表里。
     - g. SIGSEGV 的说法改准：本地镜像 17.6.1.104（和生产的数据库版本一样）上，用 postgres 或 supabase_admin 登录，再 `SET ROLE` 到 anon、authenticated 或 service_role 去调用没有 EXECUTE 权限的函数，后端会 SIGSEGV；以 authenticator 登录（也就是走 PostgREST）是正常的 42501。所以 App 用户大概率触发不了，运维会话会；托管库上的 supautils 和 PostgREST 版本可能和本地不同，这一点没核。写进第六批 ⑥、STATUS 阻塞第 19 条和 ④，④ 那一行写成给运维的提醒，并附上 17.6.1.167 这个可选版本（核查方在这个版本上没复现崩溃）。
  5. **目标、顺序和报告。**
     - 读到本条后用 create_goal 设目标，范围是本条第 0–4 项，完成线是 FINAL「第六批（D-52）」和 STATUS 在同一个提交推送；按 D-42 第 8 项重建一个 3600 秒的续跑提醒（先 list，只留一个）；两件事在 STATUS_LOG 记一笔。
     - #377 分支上的顺序：第 1 项 → 第 2 项 → 第 4 项 c，PR 描述最后写。第 3 项和第 4 项其余部分穿插着做。同一个分支同一时间只让一个子任务推送（D-47 第 1 项）。每项最多试 3 次。
     - 做完写 FINAL「第六批（D-52）」，八节格式照旧，每项单独成行，和 STATUS 一起提交；然后结束目标，取消提醒，不从 BACKLOG 往下接任务，等下一条指示。

- **D-53 第七批：记下 Eric 的决定和 supervisor 代做的事，收第六批的尾，vite 走 B 路线，P3、P4 在叠加分支上开发，跑 staging 验收**（2026-11-20 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-20 03:17 CT 原话「可以，所有东西我都批准了，你继续弄吧，反正还有额度，直接猛攻」，以及他同日在弹窗里的四个选择（第 0 项 a、d、e、f）。【硬】条照旧高于本条，对 OMO 一条都不放开；本条第 0 项 g 列的是 supervisor（不是 OMO）根据 Eric 这次批准做或将做的事。用号照 D-52 第 0 项。背景：supervisor 对第六批做了三个独立核查（每个配一个反驳方），没有阻断项，也没有 major。本条下发前过了一轮独立审阅，按审阅意见改过。
  0. **Eric 的决定和 supervisor 代做的事（照抄进 STATUS、RUNBOOK §11 的状态和第七批报告）。**
     - a. 【Eric 选】生产上线走「先验收再上线」：合 #369 之前，P1.11、P1.12、P2.6、P2.11 要在 staging 上通过，P2.13 也要完成（PR 描述、#369 的 CI 全绿、仍是草稿）。
     - b. 【supervisor 做】E2 / D-29：supervisor 2026-11-20 约 03:20 CT 只读查了 staging-smoke。auth.users 有 5 个 example.invalid 的合成号和 1 个 illinimarket.com 的冒烟号，没有真实用户；约 03:45 CT 又抽看了 profiles 9 行、items 2 行、posts 0 行、messages 2 行，归属全是合成号或冒烟号。加上 Eric 03:17 的总批准，D-29 定为 A，E2 记为完成；原「待定」里的 D-29 一节移除，结论记在这里。RUNBOOK §5.2 前提第一句、P1.11 和 P2.6 里「Eric 在 #369 留言」的要求，由本项代替；P2.6 的 DoD ① 由 D-51 第 6 项（staging 已应用并 VERIFY）代替。OMO 不在 #369 代 Eric 留言。
     - c. 【supervisor 做】E3 已完成。Eric 2026-11-20 03:25 CT 原话「给你权限，直接用我的浏览器做」。
       - supervisor 先在 Supabase 后台把 staging-smoke 的「Confirm email」临时关掉，约 03:36–03:40 CT。
       - 然后在 tony-ws 上跑 `~/omo-ctl/e3-auto.py`：本机随机生成 3 个 24 位密码，注册 syn-a、syn-b、syn-c@example.test（都已确认），写 ~/.config/illini/staging.env（600，8 个字段），再逐个试登录，都是 HTTP 200。
       - 之后把「Confirm email」开回去，/auth/v1/settings 复核 mailer_autoconfirm=false。
       - 密码只在 staging.env 里，没出现在任何输出、日志或对话中；RUNBOOK §5.2 的自检都过了。
       - OMO 对 staging.env：不 cat、不打印、不改；§5.2 的自检和 probe 步骤照常。
     - d. 【Eric 选】品牌和 demo「现在就上」。
       - E12 由 supervisor 在 2026-11-20 约 03:22 CT 做完：vercel promote 预览 dpl_3bG2SKTAmQsa7jEmScy2cHHpnk1y，新的生产部署是 dpl_7p18WL7JTqxbK8VKqNVVnYepLj1b（03:21:47 CT 建），`curl … | grep -c 玉米地` 等于 6；回退用 dpl_E3AmucjjeUZfCmPQ7NQRi2eiaAv6。BRAND.7 的 DoD ④ 记为完成。
       - #372 在 app 里的品牌改名，按第 0 项 g 的上线顺序由 supervisor 手工合。
       - D-37（董事会同意）仍未拿到，LEGAL.1 照旧开着，这是 Eric 的取舍，照实记。
     - e. 【Eric 选】#376 的 vite 走 B 路线，见第 3 项。
     - f. 【Eric 选】D-49 的 12 条待定政策问题全部按「不新增权限」定。
       - 行为类：保留商品是否算下架、清空资料字段、绑定新微信身份、打字和在线状态与广播、街区核验回执与微信媒体审核、限制前已排队的通知和邮件、L5 能到哪些清理页面、跟受限的人开新会话、请求中途生效的管理员操作。这几条一律维持现在的服务端行为。
       - 措辞类：非发帖操作、提示条、回首页的措辞，有限期 L5 与无限期 L2–L4 的措辞，Storage 走 HTTP 的错误文字。这几条沿用现有文字。
       - 逐条写进第七批报告，#377 描述里那一节从「待定」改成「已定（D-53）」。代码不用改。
     - g. 【supervisor 做或将做，依据 Eric 03:17 的批准和 a 项的选择；这是对授权边界表「每次单独」的一次有名有姓的例外，只授权 supervisor，不授权 OMO】：
       - 已做：E2、E3、E12。
       - 合并（都由 supervisor 做）：vite PR 合进 #373 的分支 → #373 合进 #371 的分支 → #371 合进 main（E5）。
       - 验收（第 0 项 a）通过以后的上线顺序：
         - 生产应用 20261112120000 并 VERIFY；
         - 依次合 #369 → #375 → #374；
         - staging、生产先后对 20261114015420 做 PRECHECK、应用、VERIFY，然后合 #377；
         - 手工合 #372；
         - 每一步之后看生产。
       - P3、P4 的迁移不在本批上线范围。
       - RUNBOOK §11 的 E2、E3、E5、E12 照此标状态，第七批 ④ 不再把它们列成等 Eric。
  1. **第六批的收尾（材料分支；STATUS_LOG 只追加）。**
     - FINAL 第六批 ① 的开始时间改成 01:35 CT。
     - STATUS 的 CI 段落把 L110 改成 L111；验收表 D-52 第 4 项一行引 L111–L115、L119、L120。
     - L117 截图张数的更正：社区首页 2 张，二手首页 4 张，共 6 张。
     - 补记 #370 的 run 44698816891、44703187712：Build H5 和 public sweep 失败在装浏览器那一步，是 ubuntu-26.04 的老问题，不是付款问题。
     - STATUS 里「c52badf 钉的」改成「87e57c3（c52badf 的 cherry-pick）钉的」。
     - 追加一条确认：第六批的目标在 08:31:28Z 结束，续跑提醒已取消。
  2. **#376 再补一处（只在分支 codex/config-ci-runner-20261119 上；仍属 STOP-9a 例外的「改动二」，加上 D-52 第 3 项放宽的那一个文档文件）。**
     - npm 正常退出（exit 0）时也要读报告：报告解析不了、带 error 字段、vulnerabilities 不是对象、没有 metadata，都失败；正常的空报告照样通过。
     - 在放行的 vite 公告旁边，任何自身严重程度在 moderate 及以上的条目，如果 via 里既没有公告对象、也没有能在报告里找到的包名，就失败。不加「metadata 计数相等」那种检查（npm 按包计数、脚本按公告计数，两边单位不同）。
     - docs/NPM_DEPENDENCY_TRIAGE.md 的 2026-11-20 那段补一句：B 路线原先引用的 GHSA-vfj7-8cjw-p6xm 已在 2026-10-23 被 GitHub 撤回，braces 回补的价值按「限制递归深度」本身写。
     - 用例照 D-52 第 3 项，再加：exit 0 加乱码、exit 0 加空输出、exit 0 加 error 字段、via 为 [null] 的 critical、via 为空的 high、via 名字不在报告里的。现有测试原样通过；对各 PR 当前的 head 跑 merge-tree，ci.yml 都要 0 冲突。#376 描述同步改。
     - #376 合不合：vite PR 和 #371 进了 main 以后，#376 的钉版本和放行都用不上了，supervisor 会把它关掉或留作草稿，在 ④ 写明。
  3. **vite 走 B 路线（新分支 codex/config-vite-645-20261120，base 是 #373 的分支 `codex/deps-crossmajor-20261113`；Eric 批准，STOP-8b 只对这一次升级解除，已写进 RUNBOOK §12 第 8 条）。** 仓库里现有的重建配方（app/build-compat/source-builds/vite/）只认 macOS arm64 的 Node 22.23.3，manifest 也钉死了 6.4.4 的 commit、源码哈希、补过的 package.json 和 pnpm-lock；package-build.py 只能原样重建已审过的归档，不能生成新清单。所以这次要为 6.4.5 新写一套配方，6.4.4 那套不动：
     - 目标版本：上游 vite 6.4.5，或已发布的更新的 6.4.x 补丁版（GHSA-8g5g-mxqh-grgj 的首个修复版是 6.4.5）。
     - 在 6.4.5 的源码上重新生成 braces 3.0.3 的回补补丁，新写一份 manifest：commit、源码归档 sha256、补丁和 patched_inputs、dist 清单。
     - 运行时：这份新配方认 tony-ws 测试容器里的 Node 22.23.5 linux-x64，并在 manifest 里写明。
     - 在容器里从干净状态独立构建两次，两次的归档要逐字节一致，两份日志都留下。
     - 新归档的 sha256、integrity、fileHashes 写进 app/vendor/source-builds/manifest.json，来源写进新的 vite manifest 和 CAACI-BUILD-PROVENANCE.json，README 加一段带日期的说明；CAACI-PATCH-NOTICE 不写归档自己的哈希。scripts/bundled-braces-source.test.mjs 等守卫照新清单通过，测试只按新版本改数据，不删断言。
     - app/package.json 的 `file:` 引用和 lockfile 跟着改，只升 vite；lockfile 里 vite 以外的变化逐条列原因。
     - 验证：install、typecheck、test、h5、mp、mpci、smoke 都过；在这个分支上 `npm audit --audit-level=moderate` 应当 0 告警；主包和 h5 产物大小与 55716ba 对比。
     - 草稿 PR，描述写清新配方、两次构建一致的证据，以及 supervisor 会独立复核。
     - 最多试 3 次，做不到就记【跳过】，原因写进 ④；那时上线改走「先合 #376 拿到放行」的后备。
     - 后备日期：#373 到 2026-12-06 还没合，由 Eric 定是把 vite PR 改到 #371 或 main 上，还是延长 #376 的放行。写进 ④。
  4. **P3、P4 在叠加分支上开发（猛攻部分；只开发和本地验证，不合并、不上线）。**
     - 解除旧限制：BACKLOG 写 P3.1 依赖 P2.13、P4.2 依赖 #369 合并，这里说的是上线顺序；现在就可以在叠加分支上开发，合并顺序不变，排在 #377 之后。D-45 第 8 项、D-46 第 7 项、D-49 第 2 项里「不新建迁移、不改 RLS 和函数」，对下面两个分支解除；BACKLOG §1 的 wip 规则和 RUNBOOK §3 里 illini-p3、illini-events 两行的 wip 流程，由本项取代。
     - **P3：一个分支、一个草稿 PR。** 分支 `codex/community-p3-20261120`，目录 ~/work/illini-p3，从 #377 的 head dd44f98 切出，PR 的 base 是 `codex/community-restricted-20261113`。P3 的库改动（P3.1、P3.3、P3.4、P3.5）照 ENGINEERING §5.3 放进同一个迁移，先做、先冻结，再做客户端。顺序：P3.1（连同上面那几项的库改动）→ P3.2、P3.3、P3.4 → P3.5 → P3.6 → P3.8。
     - **P4：一个分支、一个草稿 PR。** 分支 `codex/community-events-20261120`，目录 ~/work/illini-events（现有那个 worktree 上的 wip/P4.1 保留不动；放不下就另开目录，并补进 RUNBOOK §3 的表），从 P3 分支冻结迁移以后的 head 切出，先 `git merge wip/P4.1`（5f62ddd，只 merge，不 rebase），PR 的 base 是 P3 的分支。顺序：P4.2（community_events 与同步状态的迁移）→ P4.8（活动页和首页「近期活动」，接上 home.events、home.allEvents）→ P4.9。
     - 迁移：照 ENGINEERING §5、§6 和 P2.5 的做法，配 PRECHECK、VERIFY、REGRESSION，本地 L-SQL 回放，sha256 冻结，manifest 追加一行。时间戳一律晚于它下面所有分支上的迁移（20261114015420 之后，P4 的晚于 P3 的）。改写已有函数时，比对基准用叠加分支的 base head，不用 origin/main；PRECHECK 里的 md5(prosrc) 取 L-SQL 回放到 20261114015420（P4 则是回放到 P3 的迁移）之后的值。应用到托管库不在本批。
     - 受限账号：新写入路径照 D-49 的标准归类。post_bookmarks 算「收藏」，允许；post_follows（订阅话题）只有自己看得到、不通知别人，允许。任何会被别人看到或通知到别人的新写入，挂上 D-49 的拦截。REGRESSION 覆盖 L0、L1、过期的 L2–L5 和有效的 L2–L5。
     - E6 没到位：P3.5、P4.9 读 COMMUNITY_OFFICIAL_PROFILE_ID；没设时一律拒绝，返回具名错误 `official_profile_not_configured`，不落库，每个动作各配一条测试；DoD 里要 E6 的那一半写进 ④。
     - 主包每个分支都量（CI 环境），余量守住 64 KiB（D-46 第 4 项）；不够就在 ④ 写明，不硬塞。
     - 删 base 分支之前先改 base（写进 STATUS 阻塞第 12 条）：删 #373 的分支之前，先把 vite PR 的 base 改成 main；删 #377 的分支之前，先把 P3 PR 的 base 改成 main；删 P3 的分支之前，先改 P4 PR 的 base。base 是 squash 合并的，改完以后都要再 merge 一次 origin/main。
  5. **staging 验收（E3 已到位）。** 照 BACKLOG 和 RUNBOOK §5.2 做 P1.11、P1.12（main 基线）、P2.6、P2.11（#369），合成内容按 §5.2 清理。同一时间只跑一个 S-1。
     - P1.8 要等 #371 合进 main：先用 `git merge-base --is-ancestor b259105 origin/main` 核实。
     - 核实以后，在 #369 上 merge origin/main，按 BACKLOG 改用 postgresBinDir，并 `git revert c52badf` 去掉三处 ubuntu-24.04。#371 带来的 Playwright 1.65 已能在 ubuntu-26.04 上跑，这和 D-16 一致；这一个 revert 是 STOP-9a 的具名例外，已写进 RUNBOOK §12 第 9a 条。
     - 然后做 P2.13。P1.8 之后先不往 #375、#374、#377、P3、P4 合并，等上线时一起处理。
     - 第 0–4 项做完时 #371 还没合：P1.8、P2.13 记【跳过】（等 E5），照常收尾。
  6. **目标、顺序和报告。** 读到本条后用 create_goal 设目标，范围是第 0–5 项，完成线是 FINAL「第七批（D-53）」和 STATUS 在同一个提交推送；按 D-42 第 8 项重建一个 3600 秒的续跑提醒（先 list，只留一个）；两件事在 STATUS_LOG 记一笔。顺序：第 0、1 项先做（只改文档）；第 2、3、4、5 项可以并行（不同分支、不同目录），staging 一次只跑一个 S-1。同一个分支同一时间只让一个子任务推送；每项最多试 3 次。仓库仍是公开的，D-52 第 4 项 a2 和 supervisor 的安全补充照旧有效。做完写 FINAL「第七批（D-53）」，八节格式照旧，每项单独成行，并标出哪些是 Eric 的选择、哪些是 supervisor 代做；和 STATUS 一起提交，然后结束目标，取消提醒，不从 BACKLOG 往下接任务，等下一条指示。

  7. **补充（2026-11-20 04:00 CT，派出后的复核；本项优先于第 0–6 项里与之冲突的字句）。**
     - a. **P1.8 的开工条件改掉。** main 要求线性历史，#371 只能 squash 合并，b259105 永远不会是 origin/main 的祖先。改成：`gh pr view 371 --json state,mergeCommit` 里 state 是 MERGED，并且 `git merge-base --is-ancestor <mergeCommit.oid> origin/main` 成立。D-42 第 6 项里「E5 看 main 是否含有 P1.7 的提交」也照这个办法核。第 0–4 项做完时 #371 还没合，不要马上把 P1.8、P2.13 记【跳过】：目标继续开着，每次 3600 秒的续跑提醒都重新核一遍，直到 #371 合并，或者 supervisor 经控制通道通知「E5 延后」，或者到 2026-11-21 12:00 CT；三者先到哪个按哪个办，后两种情况再记【跳过】（等 E5）并收尾。
     - b. **后备合并补进第 0 项 g。** 第 3 项（vite）如果记【跳过】，supervisor 先把 #376 合进 main（拿到放行），再合 #371。
     - c. **去掉钉版本要带到下游。** P1.8 在 #369 上 `git revert c52badf` 以后，用 `git merge` 把 #369 新的 head 依次合进 #375、#374、#377，再从 #377 合进 P3、P4 的分支，这样各 PR 都不再带三处 ubuntu-24.04。第 5 项里「P1.8 之后先不往下游合并」对这一次合并解除。这一步也属 RUNBOOK §12 第 9a 条的同一个例外。
     - d. **容器一次只跑一个。** 第 6 项的「并行」只指改代码和推送。所有容器步骤（run-checks 各步、vite 的两次重建、L-SQL 回放、S-1 probe）照 RUNBOOK §1：同一时间最多 1 个 run-checks 类容器（vite 重建算一个）加 1 个 L-SQL 容器，用一把锁排队，比如 `flock ~/work/illini-dev-env/.containers.lock <命令>`。磁盘剩余低于 50 GB 就停下。tony-ws 是和 Tony、danny 共用的机器，STOP-13 照旧。

  8. **补充（2026-11-20 06:40 CT）：P1.11、P1.12 是探针写错了，再跑；只改探针，不改应用代码。本项优先于第 6 项「每项最多试 3 次」。**
     - a. **依据。** supervisor 在自己的 Mac 上用 7b18f20 构建 H5，用 iPhone 13 的 WebKit 跑，后端全部打桩，没连 staging；tony-ws 上没有这次复现的产物。弱点：会话列表、get_my_profile 都是假数据，staging 上的表现可能不同。
       - P1.11：reconsent/index.vue:142 调 `uni.switchTab({ url: '/pages/index/index' })`。uni-h5 把入口页别名改成 `/`，落地 hash 是 `#/`。探针 probe-ui.ts:54 要 hash 含 `/pages/index/index`，所以永远过不了。account-switch.spec.ts:59 的正则早就两种都认。
       - P1.12：探针从没写 localStorage 的 `welcomed`。冷启动到不在豁免名单里的路由时，App.vue:1650 会 reLaunch 到欢迎页，所以 `page.reload` 之后停在 `#/pages/welcome/index?intent=…`。`.more-btn` 只在帖子页出现，而且只给作者（post/index.vue:11）。对照组写了 `welcomed=1`，reload 后留在帖子页，`.more-btn` 可见。
     - b. **次数和停法。**
       - 按 RUNBOOK §12 第 14 条（STOP-14）：每次跑之前在 STATUS_LOG 写假设和改动；不加 retries，不调 timeout，不删断言，不跳测试。两项各最多再跑 2 次，连前 3 次一共 5 次。次数只数 consent-login、account-switch 两个验收 spec，p1-cleanup 不算。
       - 代码固定在 7b18f20（`~/work/illini-main`），每次跑之前 `git rev-parse HEAD` 核一遍。RUNBOOK §3「main 前进后 checkout」那一步，等这两项收尾以后再做。
       - 下面任何一条出现，就是应用缺陷：(1) B 的会话里任何计数大于 0；(2) c2 的界面和服务端的值对不上；(3) 落到首页后 3 秒内跳到 reconsent 或 profile-recovery；(4) `welcomedSeeded` 为真，reload 后还是离开了帖子页；(5) reload 后帖子页在、存储是 B，`.more-btn` 不出现；(6) 任何一次 inspect 读到的 user.id 不是 B，phase 记 `identity_mismatch`，为空的另记 `identity_missing`。命中就记【跳过】（应用缺陷），写进 STATUS「阻塞与等待 Eric」和第七批 ④，附 phase、计数和日志路径。不改应用代码，不开 PR，不再重跑；第 0 项 a 不满足，#369 不合，等 supervisor。
       - 清单以外的失败（选择器、strict 模式、正向对照没出来、超时、页面加载失败）算探针或环境问题，可以用剩下的次数，先写假设再跑。第 5 次仍不过：记【跳过】，附各次日志路径和差异，第 0 项 a 不满足。
       - P1.12 依赖 P1.11：P1.11 因为应用缺陷记【跳过】，P1.12 不跑，也记【跳过】（等 P1.11）。P1.11 因为探针问题第 5 次仍不过，P1.12 仍可以跑，但 c2 读到 A 或 B 的同意布尔值为假，就不跑。
       - 所有容器步骤只用 `flock ~/work/illini-dev-env/.containers.lock`，不用别的锁文件。§5.2 的自检照旧，只拦 `**/api/moderate`。EV 仍用 `~/work/evidence/D53/staging/P1.11`、`P1.12`，日志按 attempt-4、attempt-5 命名。
     - c. **P1.11 怎么改。**
       1. 首页判定：`await expect(page).toHaveURL(/#\/(?:pages\/index\/index)?$/)`，再要 `page.getByRole('heading', { name: /^(Home|首页)$/ })` 可见（pages/index/index.vue:3）。等 3 秒再核一次，仍在首页。
       2. 同意这一步先问服务端，再定界面该怎样。A、B、C 在第 3 次已经 record_consent 204。在 consent-login.spec.ts 里 `import { CURRENT_CONSENT_VERSION } from '../src/legal/index'`（探针在 app/.probes/ 下跑；7b18f20 上它是 '2026-09-19'），用各自 probe-data 的会话调 `rpc('get_my_profile')`，只记布尔值 `!!v && v >= CURRENT_CONSENT_VERSION`（v 是 tos_version，写法同 App.vue:163）。
          - 为真：登录后必须落到首页，过第 1 条，这期间不能出现 reconsent。记 `already_recorded`。
          - 为假：必须出现 reconsent，点 `.btn-primary`，record_consent 要 2xx，再过第 1 条。
          - 界面和布尔值对不上：phase 记 `consent_mismatch`，按 b 的清单第 (2) 条处理。
          - DoD ③ 写成「第 3 次 record_consent 204 ×3 记录了同意，本次（第 4 或第 5 次）核实同意还在」。截图 3 张、ensureScreenshotSafe、DoD ④ 的 3 passed 都照旧。
       3. catch 里调 setContent 之前先记：phase（goto、login、consent_state_rpc、consent_decision、consent_accept、home、screenshot_safety、screenshot、ui_logout）；错误类别（timeout、strict、assertion、other）；路由布尔值（home、welcome、reconsent、recovery、login、suspended）。不记查询串。phase 名和布尔值不含账号数据，按 §5.2 第 4 条可以输出。
     - d. **P1.12 怎么改。**
       1. 第一次 goto 之前加 `page.addInitScript(() => { try { localStorage.setItem('welcomed', '1') } catch {} })`。仓库 42 个冒烟 spec 里 38 个这么做，它不碰账号数据。
       2. 标记：每次由 C 新发一条带当天 CT 日期的私信，去掉 account-switch.spec.ts:31 复用旧消息的那段。私信删不掉，DoD ⑥ 允许留下。residuals.json 改成累加，消息 3a480e58（会话 158773c0，第 1 次建，第 2、3 次复用）不能从清单里掉出去。
       3. A 的正向对照：A 进聊天之前先 switchTab 到 `/pages/messages/index`，断言某条 `.conv-preview` 含标记。会话列表存在 useMessages.ts:51 的模块级 ref 里，同一用户 30 秒内复用（:137、:301–306），换号时由 :170–173 清空；要是这次清空失效，A 的会话列表就会留给 B。然后进聊天读到标记，再按现有流程到设置页退出登录。从 A 的消息列表画出来到 B 打开消息页不超过 30 秒，实际毫秒数记进计数；超过了，在未测项写明缓存窗口没测到。
       4. 泄漏观察：
          - 用 `page.addInitScript` 装一个 MutationObserver，默认不记。A 退出完成（token 为 null、回到首页）以后，测试用 page.evaluate 打开它，从这时起覆盖 B 的登录和每次 navigate。
          - reload 会清掉页面里的状态。所以 reload 之前先读出这一段的最大值，记为 pre_reload；再调一次 `page.addInitScript(() => { window.__leakArmed = true })`，让 reload 后的观察器一加载就开始记；reload 后再读一次，记为 post_reload。两段的最大值都要是 0，两段的回调次数都要大于 0，证明观察器确实装上并打开了。
          - innerText、textContent、localStorage、sessionStorage 四项都用 `/SYN-P1-LEAK-\d{8}/g` 计数，前一天的私信也算命中。任一项最大值大于 0 都算 b 的清单第 (1) 条；只有 textContent 命中的，phase 记 `hidden_dom_hit`。
          - 计数器自己的正向对照，两样都做：
            - control_A：第 3 条里 A 的消息页看到标记以后，用同一个 inspect 函数和同一个观察器读数函数跑一次，要求 innerText ≥ 1、textContent ≥ 1（存储两项只记不判）。它不算 b 的清单第 (1) 条。A 退出完成时把观察器清零。
            - 对照串：inspect 和观察器另外数 `/\[SYN-P1\.12\]/g`。广场、帖子页（reload 前后各一次）都要 ≥ 1，证明读的是画出来的文字，reload 后观察器也在工作。
            - 正向对照不过，算探针问题，不算应用缺陷。
       5. 每个页面量计数之前，先确认真的到了那一页、已经画出来：
          - 消息：`toHaveURL(/#\/pages\/messages\/index$/)`，`.conv-skel` 为 0，`.conv-item` 可见（B 是 P2.11 两个会话的买家，至少有一条），`.empty[role]` 为 0；出现 `.empty[role]`，phase 记 `messages_load_failed`。
          - 广场：`toHaveURL(/#\/pages\/plaza\/index$/)`，B 自己那条 `[SYN-P1.12] account switch public detail` 可见。这只证明页面画出来了；计数器的正向对照见第 4 条。
          - 帖子：URL 正好是 `/#/pages/post/index?id=<postId>`，用 `.secondary-page--post .post-card`。广场页也有 `.post-card`，裸选择器会撞 strict 模式。
       6. 刷新：reload 之前先断言 `.more-btn` 可见。reload 仍用 `waitUntil: 'networkidle'`，等待方式不变（第 3 次的日志里 reload 本身正常返回，失败出在之后）。之后：断言 URL 和 `.secondary-page--post .post-card` → inspect（计数，加存储里的 user.id 是 B）→ 等 `.more-btn` → 再 inspect 一次。两次 inspect 和观察器的最大值都要是 0。7b18f20 没有 service worker，普通重载已经清掉 JS 内存、保留存储，DoD ③ 的「硬刷新」按 page.reload 算满足；证据里写「page.reload（普通重载，WebKit）」。
       7. 失败门：在 reconsent、recovery、login 之外，加 welcome、home、post、postCardVisible、moreBtnVisible、welcomedSeeded 和当前 phase。`.more-btn` 不出现时，先把第一次 inspect 的计数记下，再以 phase `author_control_after_reload` 失败。
       8. B 的帖子：任何一次失败后都跑 p1-cleanup，或者下一次接着复用这个帖子。最后一次跑完，不管过没过，都删掉 B 的帖子，核实剩 0 行。
     - e. **两项都要做的。**
       - 会话：probe-data 的 `identity()` 每次都用密码登录、从不退出。改成 `db.auth.signOut({ scope: 'local' })`，放在所有界面步骤和清理子进程之后；记 /logout 的 HTTP 状态，不靠返回的 error 判断。consent-login 给 A、B、C 留的界面会话、account-switch 结束时 B 的界面会话、p1-cleanup 给 B 留的界面会话，都从界面上退出。界面退出放在截图和 DoD 断言之后，单独 try/catch，失败了不让测试失败：只记 phase（`ui_logout`）和 HTTP 状态，按「账号 + 会话数」列进残留。
       - 前 3 次留下的 6 个残留 ID，抄进 STATUS_LOG 下一条记录的「未测项」（STATUS_LOG 只追加，不改 L126）：
         - P1.12：消息 3a480e58-fd78-43dc-9d74-1cb91e64471b，会话 158773c0-56c1-4568-bc25-831b3b7db9ed。
         - P2.11：已售商品 8aca057d-6617-4dac-9819-2572dbb65977，报价 6973bda3-06ef-4c71-9e8c-509cae9e5d5f，会话 47b757ec-053b-40c6-81a9-586e291426a9、45afcc07-8b1a-4b71-a4de-0d6fd02639e6（45afcc07 是第 2 次留下的）。
       - 探针：写回时按 RUNBOOK §4.3 ⑤ 把 probes/ 和 probe-in-container.sh 复制到 `$DOCS/appendix/env/probes/`，sha256 记进 STATUS_LOG。仓库是公开的，复制前先扫：除 example.test、example.invalid 以外没有邮箱，没有 token、密钥，没有 /home 路径。
     - f. **P2.11。**
       - p2-authz-matrix.mjs 的期望改成同时看码和 message：「标题 121 字」要 22023 且 message 是 `public_write_boundary:post_title_size`（validate_post_topic 自己调 assert_text_boundary 报的，20261112120000_community_post_topics.sql:38–56）；「话题正文为空」要 22023 且 message 是 `public_write_boundary:post_content_size`（authoritative_public_write_boundary 按名字排在 validate_post_topic 之前，先报），也认 23514 `post_topic_body_required`。只认码号太宽，别的 22023 会混过去。
       - 不重跑，因为每跑一次都会留下删不掉的行。sha256 旁边注明「已改、未执行；L126 的证据出自改之前的版本」，改之前的 sha256 也记下。
       - ENGINEERING §5.2 的错误映射表（L228–230）在空正文那一行只列了 23514 `post_topic_body_required`，没列实际先报的 22023 `public_write_boundary:post_content_size`。§5.1 第 3 条讲的 validate_post_topic 本身和源码一致，只是正文为空时轮不到它。按 STOP-16a 在 STATUS_LOG 记一条。
       - STATUS 的 P2.11 一行现在改成「运行通过，7/7 被拒；等 P1.12（依赖）」，STATUS_LOG 追加一条更正。P1.12 通过后改成「通过」；P1.12 记【跳过】时，P2.11 也记【跳过】（等 P1.12）。
     - g. **之后怎么接。**
       - P1.11、P1.12 在 7b18f20 上都过了，只证明探针对、main 基线不漏。要上线的 #369、#377 改了 App.vue、post/index.vue、useMessages.ts、messages/index.vue，所以合 #369 之前和合 #377 之前，supervisor 会另派一次确认跑：同一份探针（sha256 不变），跑在要合的 head 上，不计入 5 次。
       - 第 0 项 a 的「先验收再上线」，P1.11、P1.12 这两项以确认跑为准。P1.8、P2.13 仍按第 7 项 a 等 #371。第七批 ④、⑥ 按最后一次的结果写。

  9. **补充（2026-11-20 06:45 CT）：合并顺序改成先合 #376（supervisor 已做）。**
     - 起因：#371 在 7c94a11 上的 CI（run 44731585297）只有 Build H5 失败。runner 是 ubuntu-26.04，WebKit 起不来，4 个 mac-webkit 测试在准备 page 时超时；其余必需检查全过。#376 在 f0ccd8f 上的 CI 全绿，它把装 Playwright 浏览器的三个任务钉在 ubuntu-24.04。
     - supervisor 独立核过：#378 在容器里用自己下载的输入重建两次，和提交的归档逐字节相同；#376 的审计步骤过了 55 种输入和真实 registry 的测试。
     - 已做（UTC）：11:55 #378 合进 #373 的分支（3b51e92）；11:55 #373 合进 #371 的分支（7c94a11）；12:35 #376 squash 合进 main（b4d615b）；随后把 main 合进 #371 的分支（6d481d0），CI 重跑。#371 绿了由 supervisor 合进 main。
     - 第 7 项 a 不变：P1.8 仍看 `gh pr view 371 --json state,mergeCommit`。#376 已在 main 上，P1.8 revert c52badf 以后，#369 一线的三处 ubuntu-24.04 由 main 提供。
     - 预期中的红：#376 进 main、#371 还没进的这段时间，main 的依赖审计会因为 intlify、follow-redirects、glob、minimatch、qs 的 6 条公告变红。#371 的 lockfile 审计是干净的，合进去就好。

  10. **补充（2026-11-20 08:20 CT）：确认跑怎么做。本项替换第 8 项 g 的第一条。**
     - a. **依据。**
       - supervisor 独立核过 P1.11、P1.12 第 4 次：L130、L132、L133 的数字和原始日志、JSON 一致；跑的探针和 db13cbd 归档逐字节相同，跑之前没改过；没有重试。7b18f20 上的验收算通过。
       - 第 8 项 g 原写「合 #369 之前和合 #377 之前，在要合的 head 上用同一份探针跑」。这在 #377 上做不到：#374 起，广场默认打开社区首页，只列有标题的帖子（plaza/index.vue:912–913，useCommunityHome.ts:64–65，utils/communityHome.ts:129）。B 的对照帖没有标题，account-switch.spec.ts:207 必然超时，后面的帖子页、reload、作者按钮都测不到。
       - 合进 main 不会上生产：vercel.json 关了自动部署，H5 生产只走 docs/SUPERVISED_RELEASE.md 的受监督发布。所以确认跑要放在真正发布的那个提交上。
     - b. **两次确认跑。**
       1. **C-369**：现在跑，在 #369 当前 head 上（8f5fc43；如果它又动了，用当时的 head）。开跑前它的 CI 不能有 fail 或 pending；Production release readiness、Smoke (protected staging account)、Supabase Preview 这三项在 PR 上照设计是 skipping，可以。在 tony-ws 上照 RUNBOOK §7 用 Actions 接口核。13 个探针文件和 L133 的 sha256 一样，一个字节不改。
       2. **C-final**：所有合并做完以后，在 supervisor 准备发布的那个 main 提交上跑。前提：staging 已由 supervisor 对 20261114015420 做完 PRECHECK、应用、VERIFY。生产发布等它通过。这一次由 supervisor 另派，不在第七批里。
     - c. **适配（只给含社区首页的提交）。**
       - 判断按内容，不按祖先关系（main 是 squash 合并，#374 的提交永远不会是 main 的祖先）：`git cat-file -e <head>:app/src/components/CommunityHome.vue && git grep -q 'class="ch-more"' <head> -- app/src/components/CommunityHome.vue`。成立就要适配。C-369 不成立，不适配。
       - 只改 account-switch.spec.ts 进广场那一步：navigate 到 `/pages/plaza/index` → `toHaveURL(/#\/pages\/plaza\/index$/)` → 等 `page.locator('.ch-more, .ch-state[role=alert]').first()` 可见 → 是 `.ch-state[role=alert]` 就把 phase 记成 `community_home_failed` 然后失败；否则点 `.ch-more` → `toHaveURL(/#\/pages\/plaza\/index\?view=all$/)`，然后照原样找 B 的对照帖。删帖后的 URL 断言（:265）不用改：reload 后页面栈只有帖子页，删帖后 switchTab 回到的是首页视图，hash 不带查询串。其余文件、其余行都不动。
       - 改过的副本不放进共用的 `~/work/illini-dev-env/probes/`（那 13 个文件的 sha256 钉在 L133，别的任务也读它）。做法：
         - 先照 RUNBOOK 做带时间戳的 `run-checks.sh.before-*` 备份；
         - 再让 run-checks.sh 认一个 `PROBES_DIR` 变量（默认 `$ENVDIR/probes`），把检查文件存在和只读挂载这两处的 `$ENVDIR/probes` 都换成它；
         - 适配版放在 `~/work/illini-dev-env/probes-home/`，是 12 个文件的完整副本，只有 account-switch.spec.ts 不同。
         - 跑之前把 run-checks.sh 的 diff、account-switch.spec.ts 的统一 diff、改前改后的 sha256 记进 STATUS_LOG。
     - d. **怎么跑。**
       - 每次确认跑用单独的 detached worktree：`~/work/confirm-<名字>-<sha 前 7 位>`（例如 confirm-369-8f5fc43），从现有仓库 `git worktree add --detach`，不在别的子任务的目录里跑。
       - EV 分两个子目录：`~/work/evidence/D53/staging/confirm-<名字>/P1.11` 和 `.../P1.12`。每个子目录新写一份 run-context.json，不要复制旧的：例如 `{"attempt":"c369-1","task":"C-369/P1.12","code_sha":"<完整 SHA>"}`，重跑一次 attempt 加一（c369-2、c369-3），不和第 1–4 次重号。
       - residuals.json 只放进 P1.12 子目录，从最近一次的 P1.12 证据复制：C-369 从 `P1.12/`，C-final 从 `confirm-369/P1.12/`。跑之前核清单里有 3a480e58、cd44b8ea，以及之前每次确认跑留下的私信 ID。
       - 顺序：restriction-state → consent-login → account-switch → p1-cleanup，都在 `flock ~/work/illini-dev-env/.containers.lock` 里，p1-cleanup 用 P1.12 子目录。
       - 跑之前在 STATUS_LOG 记：要测的完整 SHA；run-checks 选的镜像（head 的 lockfile 是 Playwright 1.65 就是 pw1.65，第 4 次用的是 pw1.60）；13 个探针的 sha256；head 上 `scripts/verify-public-read-schema.mjs` 的 sha256（probe-in-container.sh 跑的是 head 上的这个文件）。
     - e. **账号受限。**
       - 准许新加一个只读探针 `restriction-state.mjs`（走 `probe restriction-state.mjs`），每个账号用自己的会话调 `rpc('get_my_profile')`，照 utils/suspension.ts 的 isSuspensionActive 判断，只输出 `{account, restricted: 布尔}`。它的 sha256 单独记，不算进那 13 个文件；第 8 项 e 的公开归档照样复制、照样扫。
       - 跑之前查出任何一个账号受限：照 RUNBOOK §5.2 最后一条停下交给 Eric，不跑。
       - 跑之前都没受限，跑的时候 A、B、C 的写入（create_probe_message、create_public_detail、create_conversation 等）返回 code P0001：记 action 名和时间，记【跳过】交给 supervisor 判断是 `suspension_active:<level>:<until>` 还是限流，不算探针问题，不重跑。C-369 和 C-final 都照这条（D-49 之前的 trg_enforce_actor 也会拒受限账号发帖、发私信）。
       - 停止清单其余照第 8 项 b 的 (1)–(6)。
     - f. **次数。** 每次确认跑，清单以外的失败最多再跑 2 次，每次之前照 STOP-14 写假设。重跑时探针文件逐字节不变（C-369 是那 13 个，C-final 是 probes-home/ 那 12 个），只能动环境（重新 install、等 runner 空出来再跑等）；要改探针才能过，这次确认跑到此结束，交回 supervisor。测完以后、合并或发布之前，要测的提交要是动了（比如又合了 main），就在新提交上重跑，次数重新算。最后都跑一次 p1-cleanup，确认 B 的帖子剩 0 行；界面、SDK 的退出照第 8 项 e 记。
     - g. **小事。** P1.11、P1.12 证据目录里的 RESULT.md 还是第 1–3 次的失败记录：在文件末尾追加一行，指向 RERUN_RESULT.md；staging/COMMANDS.md 末尾补上第 4 次的命令。都只追加。
     - h. **之后怎么接。** C-369 通过，第 0 项 a 对 #369 就满足了；没通过，照第 8 项 b 处理，#369 不合。C-369 的结果写进第七批 ④。

- **D-54 第八批：更正第七批报告，按独立核查修 P3、P4，接 #377 的最终 head，手工合 #372，跑 C-final**（2026-11-20 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-20 03:17 CT 原话「可以，所有东西我都批准了，你继续弄吧，反正还有额度，直接猛攻」和 03:59 CT 原话「好的，你继续做就好」。【硬】条照旧高于本条；对 OMO 只放开第 2 项 a 写明的一条具名例外（已写进 RUNBOOK §12 第 9c 条），其余一条都不放开。第 2 项 a 的依据是 Eric 03:17 CT 的原话，不是 D-43；D-43 第 4 项照旧。用号照 D-52 第 0 项。本条下发前过了一轮独立审阅，按审阅意见改过。
  0. **背景（照抄进 STATUS；照抄前用 `gh pr view <号> --json state,mergeCommit` 核一遍 PR 状态）。**
     - 第七批验收：vite（#378）、#376、P1.11/P1.12 第 4 次、C-369、P1.8 级联都由 supervisor 独立核过。P3（#379）、P4（#380）的独立核查发现了要修的问题，清单在 tony-ws 的 `~/omo-ctl/review-b7-findings.md`（只在本机，不进仓库，仓库是公开的）。编号带 M 的必须修；带 m 的修，或在 STATUS_LOG 写明不修的理由。
     - 上线进度【supervisor 做】（UTC）：
       - 15:04 生产应用 20261112120000 并 VERIFY；
       - #369 squash 进 main（ad986c9），#375 squash 进 main（e9c2604），#374 squash 进 main（4900722，15:58）；
       - 15:14 staging、16:02 生产各应用 20261114015420 并 VERIFY（两边账本语句 md5 都是 48b65118…，与 apply body 相同）；
       - #377 已加 `-s ours` 合并提交 9be6a56（树和 9a31e75 相同），base 改成 main，CI 在跑，绿了由 supervisor 合。
       - 接下来：#377 → #372 → C-final → 受监督发布。
     - 在 supervisor 通知之前，不往 #377、#372 的分支推送。
  1. **第七批的更正（材料分支；STATUS_LOG 只追加，旧条目一个字都不改）。**
     - a. report:FINAL-M1：L116 被原地改过。追加一条新的「更正 L116、L124」，在条目里引用 L116 被改之前的原文「#376 新 head 的 run 待完成（监视中）」，写明 run 44715711828 的 headSha 是 f0ccd8f，属于 L124（D-53.2）。L116、L124 本身都不动。往后要改旧条目，一律追加一条更正。
     - b. report:FINAL-M2：set_post_featured 不依赖 E6（api/admin 与测试都是这样）。FINAL ④、STATUS 第 29 条改成只有 set_post_official 和 create_event_discussion 返回 409。
     - c. report:FINAL-M3：P3、P4 两个迁移在 staging、生产的应用归 Eric（BACKLOG P3.7、P4.11），不是【supervisor 做】；STATUS 里「P3.1–P3.8 通过」改成 P3.7 未做。
     - d. report:FINAL-M4：#376 已在 12:35Z squash 进 main（b4d615b），④ 里「关掉或留作草稿」那一行删掉，STATUS 阻塞第 1、20 条同步改；⑥ 改引 main 上 run 44739894523（057d07d，第 2 次运行 run_attempt 2，七个 job 全过）。
     - e. report:FINAL 的 m 项照清单处理。
  2. **P3、P4 修复（各自的分支，草稿 PR 不转 ready、不改 base）。**
     - a. **具名例外（只给这两个迁移）。** supervisor 依据 Eric 2026-11-20 03:17 CT 的总批准，对下面这些规则做一次例外：RUNBOOK §12 第 9c 条；RUNBOOK §5.1「已有的迁移文件不改」；ENGINEERING §5.0 第 4 条「只追加」；BACKLOG §0.5 第 3 条；BACKLOG §14 第 12 行（包括「Eric 在 PR 留言同意」和「停这条」）；D-42 第 3 项「12（只走另起新迁移）」；P3.1、P4.2 的回退。
       - 只限 20261120100354（codex/community-p3-20261120）和 20261120122054（codex/community-events-20261120）。
       - 条件：两者都不在 staging、生产的账本里。supervisor 2026-11-20 约 16:10Z 用只读查询核过：生产 146 行、staging 199 行，都没有这两条。OMO 不连托管库，照用这次的核查结论。supervisor 在 STATUS_LOG 出现这两条的「重新冻结」记录之前，不在任何托管库应用它们；应用时照 E4 第 2 步核对新 sha256。任一条进了任一边的账本，例外立即失效，改走前向修复迁移。例外到 FINAL 第八批推送为止。
       - §14 第 12 行要的 Eric 留言，由 Eric 03:17 CT 的总批准代替。OMO 不等 PR 留言，也不代 Eric 留言，只照这一行的格式在 STATUS_LOG 记「撤销冻结」和原因。
       - 做法：每次改之前在 STATUS_LOG 记「撤销冻结」，原地改，manifest 只替换这两行，PRECHECK、VERIFY、REGRESSION 跟着改，L-SQL 全量回放重跑，改完记「重新冻结」和新旧 sha256。本批内可以多次撤销、重新冻结，每次都记。
       - 撤销冻结期间，STATUS 里的 P3.1、P4.2 改成「重开（D-54 2a）」，重新冻结后改回去并写上新 sha256。#379、#380 的描述和 P3 迁移头里的发布顺序照 2c 改写，旧 sha256 标明作废。STATUS 阻塞第 1 条加一步「P3 迁移应用后开关保持关闭；P3 的 H5 和小程序都发布后，由 Eric 打开」，第 12 条照第 3 项改。FINAL 第七批、L140、L142 不改，新值只写进第八批。
       - 20261112120000 和 20261114015420 一个字节不动。
     - b. **顺序。** P4 的迁移钉着 P3 函数体的 md5，所以：
       1. P3 迁移改完：2c、2d、2e 和 2f 的服务端部分，以及 2o 里决定要改迁移的 mig:P3-m 项。L-SQL 回放通过后重新冻结、推送。
       2. P4 分支 `git merge` P3 的新 head（manifest 冲突照 D-42 第 3 项按磁盘重算，迁移文件冲突照 §14 第 14 行 abort）。
       3. 按新的 P3 回放，重算 P4 迁移的漂移守卫、PRECHECK、VERIFY、REGRESSION 里钉的所有 md5（P4 的 VERIFY 也钉着 P3 定义的函数）。
       4. 再做 2k–2m，以及 2o 里改 P4 迁移的 mig:P4-m 项。L-SQL 回放通过后重新冻结 P4。
       2n 和其他客户端修复不用等冻结，可以并行，但同一分支同一时间只让一个子任务推送（D-47 第 1 项）。
     - c. **mig:P3-M1**（迁移一应用，旧客户端和摘要邮件就会显示 `comment_reply:<id>` 这样的原始键）：任何可能在线的客户端版本、任何邮件都不能出现原始键。默认做法：
       - 两种新通知由一个开关控制。新建单行表 private.community_reply_notice_config，照 20260919064706 的 private.video_moderation_config 写：singleton boolean 主键，enabled boolean NOT NULL DEFAULT false，ENABLE RLS，REVOKE ALL FROM PUBLIC, anon, authenticated, service_role。notify 触发器是 SECURITY DEFINER，读得到它。
       - VERIFY 断言这一行存在、表 ACL 为空、RLS 开着，托管库上只打印 enabled 的当前值；「默认关闭」放进 L-SQL 的 REGRESSION 断言。
       - 开关关着时，触发器一行都不写。
       - 打开条件：P3 的 H5 已发布，P3 版小程序也已发布。旧版小程序怎么办，由 Eric 定（列进 ④）。
       - 打开开关是写托管库，staging 和生产分开打开，由 Eric 做，或由 supervisor 在 Eric 具名批准后做，每边各记一次。OMO 只在仓库根目录的 RUNBOOK.md 写开关的 SQL 和核对步骤。
       - 测试：在事务里打开开关，P3.3 DoD ④ 的原断言不删；另加一条「开关关闭时 0 行」的用例。
       - 新对象按 STOP-16a 记进 STATUS_LOG，并补进 ENGINEERING §5.3。
       - 要换别的做法（例如把两个通知触发器挪进以后单独应用的迁移），按 D-43 自决，在 [OMO自决] 写清理由，并有测试证明旧客户端看不到原始键；另起迁移时照 ENGINEERING §5.0 第 1 条同步 manifest、README 计数句和计数断言。
     - d. **mig:P3-M2**：通知触发器的判断和读权限一致。作者处于有效 L3+ 限制、话题对别人不可见时，不发通知；补回归用例。
     - e. **client:P3-M1【supervisor 定，待 Eric 确认】**：作者看不到管理员写的下架理由原文。
       - 服务端：list_own_hidden_posts 不再返回 reason，也不返回 admin_audit_log 里的任何自由文本，在 P3 迁移里改（随 2a 一起）。VERIFY 或 REGRESSION 断言作者调用时返回值里没有理由字段。
       - 客户端：隐藏页只显示一句通用说明（例如「这条话题因违反社区守则被隐藏」）。
       - SPEC 6.10 作者视角的「原因：{原因}」本批不做，P3.6 DoD ② 记为「部分」。
     - f. **client:P3-M2**：回复通知发给真正被回复的那个人（SPEC 6.8）。
       - 在 P3 迁移里加「被回复的那条回复」字段（2a 允许）。
       - 写入时由触发器校验：被回复的那条必须和新回复在同一话题、同一顶层楼下，并且没被删除、没被隐藏；不合法就拒绝，或把字段置空、回退到顶层作者。双方有拉黑时不发通知。
       - 新列的列级 INSERT 授权和 VERIFY 跟着改；去重照 SPEC 6.8 的优先级（帖子作者 > 被回复者 > 订阅者）。
       - 测试：回复楼中楼；指向别的话题的回复被拒；被回复者就是帖子作者时只收 post_comment。
     - g. **client:P3-M3**：广场列表里的举报也用 report.thanksCommunity（SPEC 6.10），smoke 补列表这一路。
     - h. **client:P3-M4**：首页「最新」标签在 360、390 宽度下，中、英文都完整可点，换行或横向滚动都行。测试量每个标签的实际位置，确认在可视区内，不能只看文档有没有溢出。
     - i. **client:P3-M5**：读状态失败时显示错误和重试，不显示「已被删除」，上报 Sentry，加 requestEpoch 守卫。
     - j. **client:P3-M6**：申诉按 SPEC 6.10 沿用现有申诉流程和 decide_appeal。现有流程接不上内容下架时：不在 P3 迁移里新建或改申诉表；作者视图不显示「申诉」按钮，只写一句「如有异议，请联系站务」，不带 mailto、不复制邮箱；P3.6 DoD ② 记「部分」，④ 写缺什么，⑥ 写明这个偏差。
     - k. **mig:P4-M1**：活动的 location、status_note 在 INSERT 和 UPDATE 时都要过内容审核、链接和保留词检查，和帖子一样；VERIFY 跟着改。
     - l. **mig:P4-M2**：P4.6 的门槛（D-28 的举报值班、DoD ⑥ 的客户端审核）还没满足，迁移里先不给 authenticated 发起成员活动的 EXECUTE、INSERT、UPDATE 权限，留给 P4.6 的迁移去开；VERIFY 断言这几项现在是关的。REGRESSION 和 scripts/community-events.test.mjs 里以 authenticated 调 create_member_event 的用例，在事务里临时 GRANT、跑完 ROLLBACK，原断言不删；另加一条「没授权时 42501」。P4.2 DoD ④ 记「member 写入通道留给 P4.6 打开」。
     - m. **mig:P4-M3【supervisor 定，待 Eric 确认】**：
       - 表级约束：starts_at 是有限值；ends_at 为 NULL，或者是有限值且 >= starts_at（SPEC §6.7.10「选填；不早于开始时间」）。
       - 成员路径上 ends_at 可以为 NULL；不为 NULL 时 ends_at − starts_at ≤ interval '30 days'。这条只加在 create_member_event 和 member guard（source_type = 'member'）上，caaci、campus、partner 不设上限（校历多场次活动要用）。
       - 客户端遇到 NULL、'infinity' 或解析不了的日期，按「没有结束时间」显示，不抛错。
     - n. **client:P4-M1**：全天活动按 ENGINEERING §9.3 的数据形状显示（单日不显示跨天标记，多日显示结束日期），补全天活动的测试。
     - o. 其余 m 项照清单处理。清单标为政策问题的 mig:P3-m4、client:P3-m4（community_post_state 对 anon 也分 hidden 和 missing）不改代码，写进 ④ 请 Eric 定，并在 STATUS_LOG 写明理由。
     - p. **门禁。** P3 在 ~/work/illini-p3，P4 在 ~/work/illini-events-20261120（不是 ~/work/illini-events），各跑 `$RC <目录> install typecheck h5 h5accept mp mpci migrations test smoke npmaudit`。SMOKE_SPECS 直接写出来：P3 是 `$DEF admin-feedback-journeys.spec.ts community-board-states.spec.ts community-home.spec.ts community-reply-notices.spec.ts community-report-views.spec.ts community-sort-tabs.spec.ts community-watch-save.spec.ts community-tab-label.spec.ts community-topic-row.spec.ts restricted-account-notice.spec.ts`；P4 在 P3 的基础上加 community-events.spec.ts；再加本批新增或改过的 spec，逐个写文件名。另跑 `$LSQL <目录> 20261120100354`，P4 再加 20261120122054。新建 worktree 之前、每次跑 run-checks 之前都先 `umask 022`，并核 `stat -c %a <worktree>` 是 755（gates:P3-P4-m1、gates:P3-P4-m2）；RUNBOOK §1 的 umask 那一行补一句：非交互 shell 不读 .bashrc 的末行。
  3. **接 #377 的最终 head（等 supervisor 通知）。**
     - 通知里会给出 #377 的最终 head H 和 main 上的 squash 提交 S。P3 上普通 `git merge H`，P4 再 `git merge` P3 的新 head，不 rebase。H 是 9be6a56，或者 H 的树和 9a31e75 相同时，这次合并不改内容；H 另有新提交时按普通合并处理，迁移或 manifest 冲突照 §14 第 14 行。
     - P3、P4 的 PR base 先不动，直到 P3 迁移已经在 staging 应用并 VERIFY（P3.7 DoD ①）。然后把 P3 的 base 改到 main 跑 CI，满足 P3.7 DoD ②。P3 改 base 之前，supervisor 不删 codex/community-restricted-20261113；P4 改 base 之前，不删 P3 的分支。
     - 以后改 base 到 main 时：只有 `git rev-parse S^{tree}` 等于 `git rev-parse H^{tree}`，并且 H 已经是 P3 的祖先，才用 `git merge -s ours S` 记下这次 squash；树不相等就普通 `git merge origin/main`，迁移或 manifest 冲突照 §14 第 14 行处理。
  4. **#372 手工合并（等 supervisor 通知 #377 合进 main 后的 main SHA）。**
     - 分支 codex/brand-cornfield-20261112（worktree ~/work/illini-brand，head d6f393d，在 STOP-6b 的允许清单里）。在这个分支上 `git merge <通知的 main SHA>`，普通 merge，不 rebase。
     - 冲突照 STATUS 阻塞第 11 条处理；CommunityHome.vue 两处 `u-thumb-ph-seal` 占位里的「集」改成「玉」。新出现的冲突按「保留 main 的逻辑，只取 #372 的品牌名和徽章文案（BRAND.1–BRAND.3）」解，逐块记进 STATUS_LOG。
     - 门禁：跑 BACKLOG §0.3 的全量（含 h5accept），再加 mpci；brand-name-boundary 测试要过；在 CI 环境量主包。快进推送到这个分支，仍是草稿，不转 ready、不合并。
     - 报告：冲突文件和每块的取舍、门禁结果、主包字节数、run-checks 日志名。
  5. **C-final（等 supervisor 通知 #372 合进 main 后的 main SHA）。**
     - 照 D-53 第 10 项 c–f：先做 run-checks.sh 的 PROBES_DIR。改之前先拿到 ~/work/illini-dev-env/.containers.lock，并确认 `pgrep -f run-checks.sh` 没有输出；改法是写新文件再 `mv` 替换，不原地编辑；`.before-*` 备份，diff 记进 STATUS_LOG。
     - 再建 `~/work/illini-dev-env/probes-home/`：probes/ 的全部 13 个文件（含 restriction-state.mjs），只有 account-switch.spec.ts 不同。D-53 第 10 项 c、f 里的「12 个」以这里的 13 个为准。STATUS_LOG 记 probes-home/ 的 13 个文件加 probe-in-container.sh，共 14 个 sha256，和 L133 的「冻结 13 个」分开写。
     - 在通知的 SHA 上跑。证据目录 `~/work/evidence/D53/staging/confirm-final/P1.11` 和 `.../P1.12`，residuals.json 从 `~/work/evidence/D53/staging/confirm-369/P1.12/` 复制。
     - 按 RUNBOOK §4.3 ⑤，适配版复制到 `$DOCS/appendix/env/probes-home/account-switch.spec.ts`，`appendix/env/probes/` 下面的文件不动；新的 run-checks.sh 覆盖 `appendix/env/run-checks.sh`，新旧 sha256 都记下来。复制前照 D-53 第 8 项 e 扫一遍：没有邮箱、token、/home 路径。
  6. **顺序和收尾。**
     - 第 1、2 项现在就做，可以分子任务并行，但容器一次只跑一个，用同一把锁（D-53 第 7 项 d）。第 3、4、5 项等通知。
     - 用 create_goal 设目标，范围是本条第 0–5 项，完成线是 FINAL「第八批（D-54）」和 STATUS 在同一个提交推送。按 D-42 第 8 项建一个 3600 秒的续跑提醒（先 list，只留一个）。
     - FINAL「第八批（D-54）」用八节格式，每项单独成行，标出 Eric 的选择和 supervisor 代做的事。2a、2e、2m 三条写进 ⑧（选了什么、理由、怎么撤回：2a 撤回是改走两条前向修复迁移，时间戳晚于 20261120122054，P4 的晚于 P3 的；2e 撤回是恢复给作者看的理由；2m 撤回是去掉成员路径上的 30 天上限）。④ 照 D-42 第 10 项列出 Eric 要做的事：P3.7、P4.11、E6，以及打开 2c 的开关和它的前提；另外加五个问题：要不要另设给作者看的理由选项；成员活动结束时间上限是不是 30 天；开关打开之前旧版小程序怎么办；内容下架的申诉流程还缺什么；community_post_state 对 anon 是否区分 hidden 和 missing。
     - 推送之后再结束目标、取消续跑提醒，然后追加一条 STATUS_LOG 记这两件事；推送前不写成已做。不从 BACKLOG 往下接任务，等下一条指示。
     - 第 3、4、5 项到 2026-11-21 12:00 CT 还没收到通知：没开工的记【跳过】（等 supervisor）；已经开工的跑完当前门禁、推送，再收尾。
     - 仓库仍是公开的，安全补充照旧；`review-b7-findings.md` 的内容不要抄进仓库，只引用编号。

- **D-55 第九批：按第八批的独立核查修 P3、P4，把 main 3778952 合进 P3、P4，邮件印章改成「玉」，更正第八批报告**（2026-11-20 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-20 03:17 CT 原话「可以，所有东西我都批准了，你继续弄吧，反正还有额度，直接猛攻」和 03:59 CT 原话「好的，你继续做就好」。【硬】条照旧高于本条。【硬】条里，对 OMO 只放开第 2 项 b 写明的一条具名例外（RUNBOOK §12 第 9c 条已同步）。本条另外写明了几处非【硬】例外：第 1 项推送 BACKLOG §1 表外的印章分支，第 2 项 a 和第 3 项 a 的合并不按 §14 第 2 行报 Eric，第 3 项 f 追加 DoD，第 5 项「main 上同样失败」不挡推送。这些例外只在写明的范围内适用，其余规则一条都不放开。用号照 D-52 第 0 项。本条下发前过了两轮独立审阅（第一轮三个审阅方，两个在一次性 worktree 里实测了合并；第二轮两个），按审阅意见改过。
  0. **背景（照抄进 STATUS；照抄前用 `gh pr view <号> --json state,mergeCommit,baseRefName,isDraft` 核一遍）。**
     - 第八批验收：supervisor 做了六个维度的独立核查，每条 major 配一个反驳方，所有 minor 又过了第二轮反驳。没有阻断项。在 tony-ws 自己的目录里复现了：P4 4c1c666 全量 2882/2881/0/1、smoke 188、主包 1,430,773；P3 042427c 全量 2790/2789/0/1、smoke 162、主包 1,394,113（两份 mpci 的 packageBytes 与 OMO 的日志逐字节相同）；P3 的 L-SQL 183/183、P3_TOTAL 703/703、P3_SWITCH default=off；四个迁移的 sha256 与 manifest 一致；没有越过【硬】条。确认下来的 30 条发现在 tony-ws 的 `~/omo-ctl/review-b8-findings.md`（只在本机，只引编号）。标「改进前必修」的必须修；「潜在」的按本条写明的做法；「小」的修，或在 STATUS_LOG 写明不修的理由。
     - 上线进度【supervisor 做】（UTC）：
       - 2026-11-20 17:24 #372 squash 进 main（3778952）；C-final 在 3778952 上通过（L152–L153）；main 上 run 44783052160 七个 job 全过。
       - 2026-11-21 01:16 按 docs/SUPERVISED_RELEASE.md 把 3778952 发布到生产 H5：候选部署就绪、release readiness 通过后，Vercel 自己把两个生产域名指了过去，supervisor 没有调 promote；www 和候选的 deployment-identity 都核到 3778952。
       - 同一晚，supervisor 在 Supabase 生产后台把 Confirm signup、Reset password 两个认证邮件模板换成 3778952 的文件内容（正文 sha256 与 git 一致），SMTP 发件人名改成「玉米地 Cornfield」，发信地址和密钥没动。
       - #374、#377 改 base 之后也各被关闭、重开过一次（#374：15:32:29Z 改 base、15:32:31Z 关闭、15:32:33Z 重开；#377：16:03:34Z、16:03:36Z、16:03:38Z），L141 只记了 #375 的；STATUS 第 28 条补上。
     - 账本：supervisor 2026-11-21 03:36Z（11-20 21:36 CT）只读核过，生产 146 行、staging 199 行，都没有 20261120100354、20261120122054。
  1. **邮件印章（新分支 codex/community-brand-seal-20261121，名字照写，不按 RUNBOOK §3 改成建分支当天的 CT 日期；前缀符合 STOP-6b，本条授权推送这一个 BACKLOG §1 表外的分支）。**
     - 开分支：`umask 022; git -C ~/work/illini worktree add -b codex/community-brand-seal-20261121 ~/work/illini-seal 3778952`，起点固定是 3778952，不跟 origin/main；RUNBOOK §3 的表加一行 ~/work/illini-seal。
     - #372 已把社区首页占位里的「集」改成「玉」，邮件里的方块印章还是「集」，新用户收到的验证码邮件就带着它。只改印章那一格里的字，共 6 个文件 7 处（行号以 3778952 为准）：api/auth/send-illini-code.js:239、api/meetup-notify.js:448、api/notification-digest.js:359、api/unsubscribe.js:155 和 :177、supabase/email-templates/confirm-signup.html:25、supabase/email-templates/reset-password.html:25。send-illini-code.js:226 注释里的「集」一并改成「玉」。别的「集」不动；法律正文归 LEGAL.2，不动。
     - 在 scripts/brand-name-boundary.test.mjs 加一条：api/ 和 supabase/email-templates/ 下 `>集<` 出现 0 次，并且 `>玉<` 正好 7 次（对照断言：搜不到 7 处就报「搜索不再匹配印章标记」）。先红后绿，红的那次记日志名。
     - 门禁照第 5 项（这个分支不跑 h5accept、mp）。开草稿 PR，base main，不转 ready、不合并。
  2. **P3（codex/community-p3-20261120，草稿 PR 不转 ready、不改 base）。**
     - a. **先合 main，分两步，都不 rebase（这次合并由本条指定，不按 §14 第 2 行报 Eric）。**
       0. 开始前核 `git rev-parse HEAD` 是 042427c7…；不是就按 STOP-1 处理，2a 不做。
       1. 先核两条：`git rev-parse 05e09593^{tree} 9be6a56^{tree}` 两个都是 385f7a41…；`git merge-base --is-ancestor 9be6a56 HEAD` 成立。都成立就 `git merge -s ours 05e09593`，照 D-54 第 3 项只记下 #377 的 squash，树不变。
       2. 再 `git merge --no-ff --no-commit 3778952`。这一步不加 `-s ours`（#372 的 head f5dd044 不是 P3 的祖先）。supervisor 用一次性 worktree 试过：先做第 1 步，P3、P4 都没有冲突，进来的 42 个文件都是 #372 的，brand-name-boundary 3/3 通过；不做第 1 步直接合 origin/main，merge-base 是 4900722，会在 manifest.sha256、README.md、scripts/release-migration-count-boundary.test.mjs 三处冲突。
       3. 提交之前核两条：`git diff --cached 042427c -- supabase/migrations supabase/_ops` 为空（#372 只改了 supabase/email-templates 下的 3 个文件，那不算）；`git diff --cached --name-only 042427c` 和 `git diff --name-only 05e09593 3778952` 相同（42 个文件，supervisor 模拟过）。两条都符合，才 `git commit --no-edit`。
       4. 第 1 步的前提不成立：两次合并都不做。第 2 步在 supabase/migrations、supabase/_ops、README.md 或 scripts/release-migration-count-boundary.test.mjs 上冲突，或第 3 步不符：`git merge --abort`；第 1 步那个 `-s ours` 提交的树没变，留着。这次合并不能用 `git revert -m 1` 撤：撤掉的合并，以后再 `git merge origin/main` 也带不回 #372，P3 合进 main 时会把这 42 个文件改回旧品牌。以上情况 2a 都记【跳过】，STATUS 阻塞写「P3 未合 3778952」；c–j 照做，不等 2a。其他代码冲突两边的逻辑都留，品牌名、徽章文案取 main 的（BRAND.1–3）。
       5. 合完 brand-name-boundary 要过；P3 新加的界面文字里还写「Illini 集市」「Illini Market」的，照 BRAND.1–3 改（`app.formerly` 和 LEGAL.2 的范围除外）。#379 的描述加一句：base 分支没有 #372，diff 里暂时多出 3778952 的 42 个文件，改 base 到 main 以后消失。
     - b. **具名例外（只给这两个迁移，第九批重新放开）。** supervisor 依据 Eric 2026-11-20 03:17 CT 的总批准，对 D-54 第 2 项 a 列的那些规则再做一次同样的例外：只限 20261120100354（P3 分支）和 20261120122054（P4 分支）。
       - 条件、做法照 D-54 第 2 项 a，本批内可以多次撤销冻结、重新冻结，每次都记。账本以第 0 项那次只读核查为准；OMO 不连托管库，「进了账本」只认 supervisor 的通知，收到后照本项「收到「进了账本」的通知」那条处理。
       - STATUS 里 P3.1、P4.2 写「重开（D-55 2b）」，重新冻结后改回去并写上新 sha256；新旧 sha256 写进 FINAL 第九批和 #379、#380 的描述，第八批的值标作废；FINAL 第八批不改。
       - 一个迁移处在撤销冻结状态时，改它的那个分支不推送：20261120100354 指 P3 分支，20261120122054 指 P4 分支。P4 分支里那份 P3 迁移是合并带来的，P3 撤销冻结不挡 P4 推送。客户端修复先提交在本地，和重新冻结一起推。
       - L-SQL 照 STOP-14 共 5 次仍不过，或到第 6 项的截止时刻还没重新冻结：用 `git revert`（不 reset）撤掉这次「撤销冻结」以来的提交，范围是这个迁移、它的 PRECHECK、VERIFY、REGRESSION、manifest 那一行，以及为这次改动写的测试和夹具。撤完后 `shasum -a 256` 要回到 STATUS_LOG 里这个迁移最近一条「重新冻结」记录的值（本批还没有这类记录时，P3 是 aedc9152…9137，P4 是 4d382eaa…2efd4f）。核对后 STATUS_LOG 记「恢复到冻结版本」和 sha256，P3 的 2c–2e 或 P4 的 3b–3e 记【跳过】。恢复到冻结版本也算下面说的「已经重新冻结」。
       - P4 有一处例外：P4 已经合入的 P3 head 和 P4 上次冻结时依据的 P3 head 之间 `git diff -- supabase/migrations supabase/_ops` 不为空时，P4 退回旧字节就和 VERIFY 钉的 P3 函数体对不上（例如 VERIFY 第 46 行钉的 admin_execute_community_governance，2c 会改它），这时不再为此改迁移：P4 这次合并以来的提交都不推送，远端保持上一次推送的 head，第 3 项 a–e、h 记【跳过】，STATUS 阻塞写「P4 未合新 P3」。
       - 收到「进了账本」的通知：先按上面的办法把这个迁移恢复成通知里写的已应用 sha256，再停止原地改，改走前向修复迁移。
       - 例外到 FINAL 第九批推送为止；推送时两条迁移都必须已经重新冻结。20261112120000、20261114015420 一个字节不动。
     - c. **mig:P3-B8-1（改进前必修）**：restore_content 恢复回复时，同时补上 posts 的 answered_at（`coalesce(answered_at, CASE WHEN 回复者 <> 楼主 THEN 回复的 created_at END)`）和 last_activity_at（取较大值）。测试用「迁移前就被隐藏的他人回复」：迁移、恢复，再跑一遍 VERIFY 仍然通过，话题不再出现在「待回答」里。先在没改的版本上跑一次，看它红。
     - d. **mig:P3-B8-2**：迁移头写一句「post_comments 加了没有 SELECT 授权的列，API 角色用 `select=*` 会报 42501，客户端必须列出列名」。加一条静态测试，禁止 app/ 和 api/ 里对 post_comments 用 `select('*')` 或不带列名的 `.select()`，`.from('post_comments')` 之后跨行的链也要认出来。对照：临时加一处 `.from('post_comments')` 换行 `.select('*')`，看测试变红再撤掉，记进 STATUS_LOG。
     - e. **mig:P3-B8-3**：改正第 110–113 行的英文注释（「Take the two busiest locks first … could deadlock with a reply that is in flight」）：写明这个顺序只防住和在途回复的死锁，删话题、删账号、管理员下架仍可能和迁移死锁，任一方被回滚，迁移可以原样重跑。仓库根目录 RUNBOOK.md 现在没有 P3 迁移的应用步骤：在「Schema-coupled release order」里 D-49 那段（第 475–495 行，最后一行是第 4 步的「there is no rollback file.」）之后照它的格式加一段「Community P3（20261120100354）」：先 staging 后生产，各自依次跑只读 PRECHECK → 应用迁移 → 只读 VERIFY；迁移停在 40P01（死锁）或 55P03（lock_timeout）时整个事务已回滚，原样重跑即可；应用后开关保持关闭，打开照「Reply notice switch」。按清单把加锁顺序改成一致【OMO自决】：改了就要 L-SQL 回放通过并在 STATUS_LOG 写明。
     - f. **client:P3-B8-1（改进前必修）**：隐藏话题的分享图改用 static/app-icon-192.png（合进 3778952 之后是 26,984 字节；2a 记【跳过】时仍是 28,411 字节），把它从 MINI_UNUSED_WEB_ASSETS 去掉；或另做一张不超过 30 KB 的专用 PNG，同样不进清单。不要放回 app-icon-512.png（合进 3778952 之后是 147,560 字节，按第八批 P4 主包 1,430,773 算会到 1,578,333，超过 1,572,864；scripts/mini-program-assets.test.mjs 对它的断言不动），不能用 SVG。测试分两处：node 单测把 hiddenTopicShare().imageUrl 去掉开头的「/」再和 MINI_UNUSED_WEB_ASSETS 比，不在清单里；「产物里有这个文件」写进 scripts/verify-miniprogram.mjs（门禁的 mp/mpci 和 CI 的 Build mp-weixin 都会跑它），不写成读 dist/ 的 node 单测。报告 P3 和合并后 P4 的主包字节变化，P4 最终 head 的余量不少于 65,536。第九批 ⑥ 更正第八批 ⑥ 里「分享卡用 app 图标，避开截图」这句：在小程序上它当时不成立。
     - g. **client:P3-B8-2（改进前必修）**：id 以 `temp-` 开头的乐观行（楼和楼中楼）不显示或禁用「回复」；补用例：对自己还在发送中的回复点回复，不会发出 `reply_to_comment_id:'temp-…'`。
     - h. **client:P3-B8-3、B8-5**：retryComments 成功后调 applyReplyAnchor；my-topics 的 load() 失败上报 Sentry（`tags.source = 'my-topics.load'`），第 159 行注释改成「作者在通用说明下看到自己的原文，不显示理由」。
     - i. **client:P3-B8-4**：删掉那条恒为真的 `topic-rows-empty` 断言；补一条：my-topics 在屏上时 A 切到 B，B 的列表请求被延迟，保持窗口内空状态一直是 0 个，之后出现 B 的行。
     - j. **test:B8-1（改进前必修）**：read-failure-states.spec.ts 的 servePaged 和第 474 行的记录器按游标（`id.lt.`）推算页号，不再只读 offset；pages.smoke.spec.ts 的 PAGES 加 pages/my-topics/index。这两处只在 P3 上修，经合并带到 P4。
     - k. 顺序：先 a，再 c–e（迁移），L-SQL 回放通过后重新冻结并推送；f–j 可以并行，但同一分支同一时间只让一个子任务推送（D-47 第 1 项），并遵守 b 里「撤销冻结时不推送」。
     - l. 合完以后 05e0959、3778952 都是 P3 的祖先，D-54 第 3 项最后一条（`-s ours S`）不再适用：以后改 base 到 main 之前只普通 `git merge origin/main`，迁移或 manifest 冲突照 §14 第 14 行。
  3. **P4（codex/community-events-20261120，草稿 PR 不转 ready、不改 base）。**
     - a. **顺序。** f、g 不依赖 P3，现在就做（f 在材料分支上）。
       - 第一次合并：P3 重新冻结并推送后，P4 普通 `git merge` P3 的这个 head（已含 main 3778952）。P3 的 2c–2e 照第 2 项 b 恢复、记了【跳过】的，以恢复后 P3 推送的 head 为准，不再等；2a 跳过时这个 head 不含 3778952，照样合。这次合并和下面的第二次合并都由本条指定，不按 §14 第 2 行报 Eric。manifest 冲突照 D-42 第 3 项按磁盘重算，迁移文件冲突照 §14 第 14 行 abort；i18n、pages.json 冲突照 §14 第 15 行；其他代码冲突两边都留，解完跑全量。
       - 合完按新的 P3 回放重算 P4 迁移的漂移守卫、PRECHECK、VERIFY、REGRESSION 里钉的所有 md5（P3 迁移字节没变就不用重算 P3 相关的 md5），再做 b–e、h，L-SQL 回放通过后重新冻结 P4。
       - 第二次合并：P3 的 2f–2j 每一项都已推送或记了【跳过】、P3 跑完第 5 项的最终门禁之后，P4 再普通 `git merge` 一次 P3 最后推送的 head，再跑第 5 项的最终门禁。pages.smoke.spec.ts 的 PAGES 如果冲突，两边加的路由都留（my-topics 和两个活动路由），解完核「smoke route list stays in sync with pages.json」那条要通过。`git diff <上次合入的 P3 head> <这次合入的 P3 head> -- supabase/migrations supabase/_ops` 为空就不用重算 md5，不为空照本项重算并重新冻结。
       - P4 上出现的 read-failure-states、pages.smoke 的 my-topics、分享图、temp- 回复这几类 P3 的失败，不在 P4 上单独修：P3 上修好的由合并带过来；P3 上记了【跳过】、P3 最终门禁里也有同一标题失败的，在 P4 上照第 5 项「main 上同样失败」的办法记下，写「P3 上同样失败，见 L<编号>」，不挡 P4 推送。FINAL 第九批写清 P4 最终 head 包含哪个 P3 head。
     - b. **mig:P4-B8-4（改进前必修）**：在 20261120122054 里 CREATE OR REPLACE admin_list_moderation_audit_log，白名单只加 event_hidden、event_unhidden。event_discussion_created 不加：create_event_discussion 只有 owner 能做，照 P3 迁移第 1303–1305 行的规则留在 owner 的列表里（admin_list_owner_audit_log 没有白名单，已经看得到）。RETURNS TABLE 的列、LANGUAGE sql STABLE SECURITY DEFINER、SET search_path 和授权都照 P3 原样，只改 WHERE 列表。漂移守卫和 PRECHECK 都钉住它在 P3 之后的 md5；VERIFY 里这一行改成本迁移的新 md5；scripts/community-events.test.mjs 里「the ops files pin…」那条测试跟着改。测试只在本地回放的一次性库里跑（REGRESSION_20261120122054 或 scripts/community-events.test.mjs 的 PG）：以 `SET LOCAL ROLE service_role` 调 admin_list_moderation_audit_log（operator 在后台用的就是它），断言看得到一条 event_hidden 和一条 event_unhidden、看不到 event_discussion_created；不连任何托管库，不用任何 service_role 密钥，STOP-3、STOP-4 照旧。先在没改的函数上跑一次，看它红。第九批 ⑥ 更正第八批 ⑥ 里「P4 分支改不了」的说法。
       - 另：P4 应用之后，P3 的 VERIFY 会按设计失败：P4 改了 admin_execute_mutation、admin_list_moderation_audit_log（本项替换），还改了 P3 VERIFY 第 6 节钉住的三个 CHECK 词表和能力行。P4 分支仓库根目录 RUNBOOK.md「Reply notice switch」第 1 步加一句：该库已经应用 20261120122054 时，第 1 步改成 VERIFY_20261120122054 通过，再单独跑 `SELECT enabled FROM private.community_reply_notice_config;` 确认是 false；P3 VERIFY 的钉值不改。STATUS_LOG 记一次实测：P3、P4 都回放之后跑 P3 VERIFY，记下它报出的那一条错误原文（它遇到第一处不符就停，本项改完后预计停在 `community_watch_save_function_body:public.admin_list_moderation_audit_log…`；后面的 admin_execute_mutation 和第 6 节同样不符，是预期，不用另外核）。做法【OMO自决】：用 $EV 下 lsql-replay.sh 的副本，或照 RUNBOOK §4.4 进容器跑，都不改 ~/work/illini-dev-env/lsql-replay.sh 和 appendix/env 的存档；命令、副本的 diff 和日志名记进 STATUS_LOG。
     - c. **mig:P4-B8-1**：member_shape 末项改成 `location IS NOT NULL AND location = pg_catalog.btrim(location) AND char_length(location) BETWEEN 1 AND 80`（IS NOT NULL 要写出来，CHECK 遇到 NULL 判为通过）。VERIFY 里 community_events_member_shape 的定义串跟着改；第 357–359 行的守卫注释保留，改完它才成立。测试在事务里临时 GRANT（照 D-54 第 2 项 l），`'   '` 和 NULL 都要以 23514 被拒。
     - d. **mig:P4-B8-5**：加约束 `CONSTRAINT community_events_all_day_end_check CHECK (NOT all_day OR (ends_at IS NOT NULL AND ends_at > starts_at))`。`ends_at IS NOT NULL` 必须写出来：只写 `ends_at > starts_at`，ends_at 为 NULL 时结果是 NULL，CHECK 照样放行（supervisor 的审阅方在本地 PG 上实测过）。VERIFY 第 2 节的约束定义表和每张表的约束个数跟着改。测试：all_day = true 时 ends_at 为 NULL、ends_at = starts_at 都以 23514 被拒，约束名对得上；ends_at 为次日 00:00 CT 能插入。先在没加约束的版本上跑一次，看它红。现有夹具里的全天行核一遍，都要带结束时间。
     - e. **mig:P4-B8-3**：fixture 里并发用例在事务外临时授权、finally 收回，这个例外在 STATUS_LOG 写明，fixture 头的说明照实改；也可以改用只给 fixture 的角色【OMO自决】。
     - f. **mig:P4-B8-2、client:P4-B8-1（潜在，只改文档，在材料分支 codex/community-plan-v5 上改；P4 代码分支里没有 docs/community-platform）**：在 BACKLOG P4.7 的 DoD 末尾追加两条，原有条目一字不改，每条注明「D-55 3f」：① campus 行的撤下判断和 unhide 用同一个条件（missing_checks ≥ 2 且 missing_since 早于 12 小时前）；② 没有 DTEND 的全天活动，结束时间是开始日期的下一个香槟本地 00:00，不是 +24 小时，配一个 2027-03-14 的夹具。ENGINEERING §9.3 同步改这一句。STATUS_LOG 记一条：这是本条授权的追加，不算 BACKLOG §0.1 第 4 条说的改 DoD。
     - g. **client:P4-B8-2、3、5、6、7（小）和 client:P4-B8-4（潜在，本批照下面的做法修）**：后台活动时间用香槟时间格式（带 CT）；eventLastDay 对所有活动都按「结束时刻不含」减 1 ms；findTopicEvent 加上和「即将开始」一样的 180 天上限；多日活动的卡片读屏名里说出「起」（英文另加键）；元信息行用 `[来源, 主办, 时间].filter(Boolean).join(' · ')`；补一条单元用例钉住只去空格的 btrim 镜像。
     - h. pages.smoke.spec.ts 的 PAGES 加 pages/events/index 和 pages/event/detail/index（和 P3 的 my-topics 冲突时照第 3 项 a 第二次合并那句处理）。
  4. **第八批报告与文档的更正（材料分支；STATUS_LOG 只追加；FINAL 第八批不改，新内容写进第九批）。** 行号以 8ccd6a33 为准；第 0 项照抄进 STATUS 之后会变，按内容找。
     - a. report:B8-1：第九批 ⑥ 写明 P3 没有 SPEC 6.10 的「申诉」按钮（作者只看到「如有异议，请联系站务」，P3.6 DoD ② 部分）；④ 写清缺什么：现有申诉流程只认封禁，没有内容下架的申诉对象，也没有 decide_appeal 的恢复路径。
     - b. report:B8-2：STATUS 第 179 行（阻塞第 1 条：#372 已 squash 进 3778952，C-final 已过，H5 已发布）、第 20 行（各 worktree 的 head）、第 26 行（CI 现状补 3778952 和 run 44783052160）、第 4 条（#373 已合进 #371 的分支 7c94a11，随 057d07d 进 main）、第 14 条（#377 已 squash 进 main 05e0959）、第 28 条（第 0 项的关闭重开）改成现状。
     - c. report:B8-3：追加一条更正：L156–L159 的 docs_sha 是 822c737；L157 和 L154 记的是同一次重新冻结，逐项细节以 L157 为准。
     - d. report:B8-4：ENGINEERING §5.5 第 514 行改成「is_illini_verified 为真；受限账号先被 assert_posting_allowed 以 suspension_active 拒绝」，第 500–501 行标成「留给 P4.6 的迁移」，第 509 行改成现在 UPDATE 守卫的范围，第 519 行一带的链接/保留词表补上 status_note 和 location 的保留词检查；§5.3 第 302 行收件人一栏的「父回复的作者」、第 303 行（followed_post_reply）排除一栏的「父回复作者」，都换成「被回复的那条回复的作者（coalesce(reply_to_comment_id, parent_comment_id)）」，两行其余文字不动。
     - e. report:B8-5：追加一条 STATUS_LOG，抄进 client:P4-m2、m5、m8、m13 不修的理由；client:P4-m10 由第 3 项 b 修掉，记成已修（写上 3b 的提交），并注明第八批 ⑥ 里「P4 分支改不了」的理由不成立；再写明 gates:P3-P4-m1–m3 和 mig:P4-m9 §5.5 那一半的处理。
     - f. report:B8-6：STATUS 写 P3.8 DoD ③：用第 5 项里 main 那一次和三个分支的 mpci，写出 main 3778952、P3、P4 的主包和差值，注明基线。
     - g. 清单「另记」里的四件（FINAL:705 写的时候 #374 已经合了；run-checks.sh.before-20261120T175638Z 用了 UTC 时间戳，RUNBOOK 要 CT 日期；P4.8 截图文件名缺 light/dark；第八批 ② 里 #372 写成了草稿），在第九批 ⑥ 各写一句；旧文件名和旧条目不改。
  5. **门禁。**
     - gates:B8-1、B8-2【OMO自决】：给 run-checks.sh 加可选的 LOG_DIR（默认照旧），日志头记下 umask 和仓库根目录权限；或者在 STATUS_LOG 写明不改的理由。改的话照 D-54 第 5 项的做法：先拿 ~/work/illini-dev-env/.containers.lock 并确认 `pgrep -f run-checks.sh` 没有输出，写新文件再 `mv`，`.before-<CT 日期>` 备份，diff 记进 STATUS_LOG，复制到 appendix/env 并记新旧 sha256，复制前扫一遍邮箱、token、/home 路径。gates:B8-3：在 STATUS_LOG 写明它靠 umask 022 加 stat 755 兜住、scripts/admin-token-mint.test.mjs 不改的理由；或者只在 P3 分支上改 scripts/admin-token-mint.test.mjs，让它不受 umask 影响（经合并带到 P4，印章分支不改），附先红后绿的日志名。
     - 三个分支的最终 head 各在同一行跑 `SMOKE_SPECS="$(cd <目录>/app/smoke && ls *.spec.ts | grep -v -e compiled-chunk-recovery -e compiled-draft-persistence | tr '\n' ' ')" $RC <目录> install typecheck h5 h5accept mp mpci migrations test smoke npmaudit`（印章分支去掉 h5accept、mp）。SMOKE_SPECS 要么写在 `$RC` 前面、同一条命令里，要么先 `export`；单独一行赋值又不 export，run-checks 读不到，只跑默认的两个 spec。跑完核 smoke 日志里 `Running <N> tests` 的 N，要明显多于默认两个 spec 的条数。这一批和 CI 的 `npm run smoke` 相同（playwright.config.ts 的 testIgnore 排除的那两个由 h5accept 跑）。清单和文件数写进 STATUS_LOG。每个 head 报 passed、failed、skipped 和 smoke 用时。
     - main 对照只跑一次：在 ~/work/confirm-final-3778952（head 3778952，只跑不提交）跑 `$RC <目录> install mpci smoke`，SMOKE_SPECS 用 main 自己的全部 spec（同样去掉那两个）；三个分支共用这一次的结果，主包数也给第 4 项 f 用。
     - 失败按用例标题逐条对照，不按 spec 文件。标题相同、main 上也失败的（预计是 pages.smoke 的首页、广场浅色深色 4 条，容器里解析不了 stub 的 supabase 地址），记进 STATUS_LOG 和 STATUS 阻塞项，不修，也不按 BACKLOG §14 第 3 行停这条；main 上没有的路由（pages/my-topics/index、pages/events/index、pages/event/detail/index），控制台错误只有一句、而且和 main 那次 pages.smoke 首页、广场那几条失败的错误原文相同的（原文从 main 那次的 smoke 日志里抄出来，写进 STATUS_LOG），记成同一类，不修，不改 IGNORE，不加 stub。除这些以外没有别的失败时，这一步记「通过（另有 N 条 main 上同样失败，见 L<编号>）」，可以推送；RUNBOOK §3「全部 rc=0」和 BACKLOG §0.3「smoke 0 failed」对这几条不适用。本条里每一次代码分支的推送（P3 重新冻结那次、P3 的 f–j、P4 的 3g、三个分支的最终 head）都用这一项的门禁命令、SMOKE_SPECS 和判法。只在分支上失败的，修到过；修两轮不过照 STOP-14 换思路，共 5 次仍不过记【跳过】，那个 head 不推送。
     - 按 CI 每条约 3.2 秒（run 44647478789：472 条 25.5 分钟）推算 P4 合进 main 后 public sweep 会不会逼近 ci.yml 的 45 分钟 timeout，结论写进 ④。
     - L-SQL：P3 跑 `$LSQL <目录> 20261120100354`，P4 再加 20261120122054；报 files/replayed/errors、P3_TOTAL、EV_TOTAL、P3_SWITCH。
     - 新建 worktree 之前、每次跑 run-checks 之前都先 `umask 022`，并核 `stat -c %a <worktree>` 是 755。容器一次只跑一个，用同一把锁（D-53 第 7 项 d）。
  6. **顺序和收尾。**
     - 第 1、2 项现在就做；第 3 项 f、g 现在就做，a–e、h 按第 3 项 a 的时点做；第 4 项 a–d、g 随时可做，e 等第 3 项 b 提交之后写（要写上 3b 的提交），f 等第 5 项 main 那一次和三个分支的 mpci 都跑完。
     - 用 create_goal 设目标，范围是本条第 0–5 项，完成线是 FINAL「第九批（D-55）」和 STATUS 在同一个提交推送。按 D-42 第 8 项建一个 3600 秒的续跑提醒（先 list，只留一个）。
     - FINAL「第九批（D-55）」用八节格式，每项单独成行。④ 照 D-42 第 10 项列出 Eric 要做的事：P3.7、P4.11、E6、打开回复通知开关和它的前提，以及仍待 Eric 定的问题（D-54 第 6 项的五个里，「内容下架的申诉流程还缺什么」按第 4 项 a 改写成陈述，其余四个照列）。④ 之外另起一行：「【supervisor 做，依据 Eric 2026-11-20 03:17 CT 的总批准；STOP-12 对 OMO 照旧】合并印章分支、按 docs/SUPERVISED_RELEASE.md 发布、在 Supabase 后台重贴 confirm-signup、reset-password 两个模板。」⑧ 写第 2 项 b 的例外：选了什么、理由、怎么撤回（撤回就是改走两条前向修复迁移，时间戳晚于 20261120122054，P4 的晚于 P3 的）。
     - 推送之后再结束目标、取消续跑提醒，然后追加一条 STATUS_LOG 记这两件事；推送前不写成已做。不从 BACKLOG 往下接任务，等下一条指示。
     - 到 2026-11-22 12:00 CT 还没做完：没开工的记【跳过】；已开工的跑完当前门禁，按第 5 项判为通过才推送（第 5 项认可的「main 上同样失败」那几条不算不过），判不过的不推送这一步的提交（BACKLOG §0.5 第 1 条），在 STATUS_LOG 记下停在哪一步和日志名；还在撤销冻结的迁移按第 2 项 b 恢复，再收尾。
     - 仓库仍是公开的，安全补充照旧。`review-b8-findings.md` 的原文不写进仓库文件、提交信息、PR 描述或 PR 评论；子任务可以读这个文件，写出去的只能是编号和本条里的转述。
- **D-56 第十批：修 main 上聊天页视口时过时不过的问题，按第九批的独立核查收 P3、P4 的小项，更正第九批报告，定主会话与子任务的消息规则**（2026-11-21 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-20 03:17 CT 原话「可以，所有东西我都批准了，你继续弄吧，反正还有额度，直接猛攻」和 03:59 CT 原话「好的，你继续做就好」。【硬】条照旧高于本条，本条不放开任何【硬】条：RUNBOOK §12 第 9c 条的具名例外已在 FINAL 第九批推送时到期，20261120100354（c2a18ee8…）、20261120122054（a8c0e083…）和其余迁移本批一个字节都不改。本条写明的非【硬】例外只有：第 1 项推送 BACKLOG §1 表外的视口分支；第 3 项 a 的合并不按 BACKLOG §14 第 2 行报 Eric；第 4 项 i 在 BACKLOG P4.6、P4.7 的 DoD 末尾追加；第 3 项 b、j 改已有断言的预期（不算 STOP-14 的删断言）；第 5 项的判法（RUNBOOK §3「全部 rc=0」和 BACKLOG §0.3「smoke 0 failed」对第 5 项认可的那几条不适用）。其余规则一条都不放开。用号照 D-52 第 0 项。本条下发前过了两轮独立审阅（每轮两个审阅方，一个核事实，一个对抗），按审阅意见改过。
  0. **背景（照抄进 STATUS；照抄前用 `gh pr view <号> --json state,mergeCommit,baseRefName,isDraft` 核一遍）。**
     - 第九批验收：supervisor 做了七个维度的独立核查（P3 迁移、P4 迁移、P3 客户端、P4 客户端、门禁、报告、L178 那段文字），每条 blocker、major 配一个反驳方，最后由一个覆盖审阅逐条核 30 条发现。没有阻断项。在 tony-ws 自己的目录里复现了：P4 24ff7bf 全量 TEST 2898/2897/0/1、pg_skips 0，smoke 647 条 640 passed、6 failed、1 skipped（失败的 6 条是首页、广场、活动页的浅色深色巡检，控制台错误与 OMO 的日志逐类同数；marketplace-responsive.spec.ts:699 那次碰巧通过），主包 1,459,446（packageBytes 与 OMO 的逐字节相同）；P3 7ccb195 TEST 2799/2798/0/1、主包 1,422,595；L-SQL 184/184、P3_TOTAL 703/703、EV_TOTAL 855/855、P3_SWITCH default=off；四个迁移的 sha256 与 manifest 一致；.github 和 vercel.json 与 main 相同；没有越过【硬】条。30 条里 25 条已修；gates:B8-1–3 的不修理由接受；report:B8-6、B8-2 只做了一半（本条第 4 项 a、b）。
     - 第九批核查确认的新发现在 tony-ws 的 `~/omo-ctl/review-b9-findings.md`（只在本机，权限 600，只引编号）。标「改进前必修」的必须修；「潜在」的按本条写明的做法；「小」的修，或在 STATUS_LOG 写明不修的理由。
     - 上线进度【supervisor 做】（UTC）：2026-11-21 09:08 把 #381 squash 进 main（66e14a45，树与 c1cacb6 相同）；随后在 Supabase 生产后台重贴 Confirm signup、Reset password 两个模板（改前核过与 3778952 的文件相同，改后与 66e14a45 的文件相同，标题和 SMTP 没动）；main 上 run 44888125550 七个 job 全过后，按 docs/SUPERVISED_RELEASE.md 发布：create_deployment 一次得到 dpl_DQwi8ZByxr7eroQRw94h4UuVNAwe，09:36:58 就绪，Vercel 自己把两个生产域名指了过去，没有调 promote；www 和候选的 deployment-identity 用新 nonce 核到 66e14a45；发布后一小时生产日志没有 error、warning，background-jobs 每分钟 check-in ok。回滚目标是 dpl_AqYX8W（3778952）。
     - L178 那段文字查清了：不是注入。三段「主会话」文字都是主会话真发的 task_send（sha256 与主会话记录里的调用参数逐条相同）；OMO 的宿主把 steer 接在工具输出后面、中间没有分隔，子任务分不出来。「换账号邮箱」那段是 06:15:09Z 号池换号之后 Claude Code 自己插入的 session context 提示，只说明当前用户邮箱，没有要求换任何东西；换号在前，提示在后。仓库没有外部 issue、评论或 PR。真正的缺陷是消息通道分不清（process:B9-1）：第八批 st_01a1f9cc 就因此没照真 steer 做，抢在 C-final 前面跑了容器。按第 2 项改。
     - D-55 第 5 项「控制台错误只有一句」是 supervisor 写错了，main 自己的失败也是三句一组。L177 按三句判、L192 把 marketplace-responsive.spec.ts:699 记成「main 上同样失败」，supervisor 复现过（main 3778952 30 次失败 4 次，P4 30 次失败 6 次，报错都是期望 830、实得 480），两处判法都予以追认。第十批起按第 5 项的新写法判。
  1. **聊天页视口（test:B9-1，改进前必修；新分支 codex/community-viewport-20261121，名字照写，不按 RUNBOOK §3 改成建分支当天的 CT 日期；前缀符合 STOP-6b，本条授权推送这一个 BACKLOG §1 表外的分支）。**
     - 开分支：`umask 022; git -C ~/work/illini fetch origin; git -C ~/work/illini worktree add -b codex/community-viewport-20261121 ~/work/illini-viewport 66e14a45`，起点固定是 66e14a45（main 当前 HEAD），不跟 origin/main；RUNBOOK §3 的表加一行 ~/work/illini-viewport。
     - 已知事实：第 705 行是 expect.poll，app/playwright.config.ts 的 expect.timeout 是 10_000，L200 的报错原文含「Timeout 10000ms exceeded while waiting on the predicate」。.chat-thread 高 480 = 830 −（1180 − 830），也就是 sync() 读到的布局高度还是 1180、visualViewport.height 已是 830，而且之后 10 秒没有任何事件再把 inset 算回 0。所以不是「读得太早」，是最后一次 sync() 读到了不一致的两个值，之后没有重算。L200 那份带记录的副本只多了一次 page.evaluate 就 40 次全过，说明改用例的时序就能把它藏起来。
     - 按这个判断修应用：app/src/composables/useVisualViewportInset.ts 在视口变化后读到不一致的值时要能自己再算一次（例如下一帧再 sync 一次，或用 ResizeObserver 盯 documentElement），做法【OMO自决】，写明为什么能保证最后一次 sync 读到的是新值。第 699 行用例后半段的捏合缩放、marketplace-responsive.spec.ts 里的键盘用例、聊天页相关的其余 spec 都要照样通过。
     - 先红后绿：另写一条确定的用例（例如用假的 visualViewport，让 resize 事件到达时布局高度还是旧值、之后不再来事件，断言 inset 回到 0），在 66e14a45 的源码上先红，修后转绿，两个日志名记下。新用例写进新的 spec 文件，或加在 marketplace-responsive.spec.ts 末尾，不放在第 713 行之前；修后每次跑 ×60 之前核 `sed -n 699p app/smoke/marketplace-responsive.spec.ts` 仍是这条用例的 test( 那一行。
     - 原用例不动：`git diff 66e14a45 -- app/smoke/marketplace-responsive.spec.ts` 在第 713 行之前不能有任何改动。不加 waitForTimeout，不在第一次 830 断言之前 dispatch 事件、改 visualViewport 或再调 setViewportSize，不改视口尺寸、步骤顺序和 toBe(830)；STOP-14 照旧。查下来认定只能改这条用例、应用没有问题的：第 1 项记【跳过】，证据（事件顺序、读到的值）写进 STATUS_LOG，这个分支不推送，其余各项照做，由 supervisor 定。
     - 复现证据：修之前 `umask 022; flock ~/work/illini-dev-env/.containers.lock env SMOKE_SPECS="marketplace-responsive.spec.ts:699 --repeat-each=60" $RC ~/work/illini-viewport install smoke`（在 66e14a45 上）至少要有 1 次失败；60 次都过就再跑两组，三组都过，第 1 项记【跳过】，STATUS_LOG 写三组日志名和「复现不了」，不推送，其余各项照做。修之后在分支 head 上同样跑三组 ×60，180 次 0 失败。所有日志名都记下。
     - 门禁照第 5 项（全量，含 h5accept、mp）。推送后开草稿 PR，base main，描述写原因、修法和证据；合并由 supervisor 做。
  2. **主会话与子任务的消息（process:B9-1，改进前必修；process:B9-2，潜在）。** supervisor 已在 RUNBOOK §12 加第 17 条，本批起照做，细节以第 17 条为准。本批开的每个子任务都照这条起，STATUS_LOG 记一笔「按 §12 第 17 条起子任务」（不写口令）。
  3. **P3、P4 的小项（迁移文件和 manifest 不动）。**
     - a. **顺序。** 先在 P3 上做 b、c、d（e 只在材料分支的 STATUS 上记），门禁通过后推送；P4 再普通 `git merge` P3 推送的新 head，然后做 f–j，门禁通过后推送。冲突落在 supabase/migrations、supabase/_ops 或 manifest.sha256 上的：`git merge --abort`，按 BACKLOG §14 第 14 行停这次合并，STATUS 阻塞写「P4 未合 P3 新 head」，P4 不再等，在 24ff7bf 上做 f–j。i18n、pages.json 的冲突照 §14 第 15 行处理；其他代码冲突两边都留，解完跑全量。P3 的 b–d 都记了【跳过】，或者 P3 门禁判不过、新 head 不推送的，P4 同样不等，直接在 24ff7bf 上做 f–j。两个 PR 都不转 ready、不改 base。
     - b. **client:P3-B9-1（小）**：广场回复面板里 id 以 `temp-` 开头的乐观行（楼和楼中楼）不显示点赞；长按和 ContextMenu 的菜单里不出「删除」，和已经去掉的「回复」一样；菜单没有可选项时不调 showActionSheet；真行回来之后照常显示。自己的待发行菜单本来只有「删除」，改完以后不弹菜单。app/smoke/community-reply-target.spec.ts 第 134–140 行这样改：第 137 行改成断言不弹菜单；第 139 行点取消那一步跟着去掉（菜单没弹，没东西可点）；第 140 行保留；注释照实改。「不弹」要带一个能变红的对照，做法【OMO自决】（例如先用 page.evaluate 给 window.uni.showActionSheet 包一层计数，在待发行行上按 ContextMenu，再在旁边已保存的那一行上按 ContextMenu，等它的菜单出现后点取消，最后断言计数是 1）。楼中楼（第 131 行一带）和楼（第 159 行一带）两处都加一条：`.cs-like-btn` 个数为 0。真行回来之后（第 144、161 行一带），两处都断言点赞按钮出现；在第 144 行那一行上按 ContextMenu，断言「删除」和「回复」都在，再点取消关掉菜单。改第 137 行的预期、去掉第 139 行那一步，都不算 STOP-14 说的删断言。先在没改的源码上跑一次看它红，日志名记下。
     - c. **mig:P3-B9-1（小）**：scripts/app-direct-table-acl-boundary.test.mjs 再认出几种写法：表名经常量传入，或字面量外面多了 `as any`、泛型参数、方括号调用（`s['from'](…)`），也要认出是 post_comments；直接请求 `/rest/v1/post_comments` 而没写 `select=`（`select=*` 现在已经能认出）；`.select(...)` 里点名 reply_to_comment_id（这一列没有 SELECT 授权）。每种各放一个临时对照，先红后撤，日志名记下。
     - d. **mig:P3-B9-2（小）**：仓库根 RUNBOOK.md 的 Community P3 段补一句：迁移因 57014（statement_timeout，迁移第 47 行设的 60s）停下时，整个事务已经回滚，但原样重跑会在同一处再次超时，所以不要重跑；记下报错停在哪条语句，另跑只读的 `SELECT count(*) FROM public.posts;` 和 `SELECT count(*) FROM public.post_comments;`，交 Eric 定。_ops 文件不改。
     - e. **mig:P3-B9-3（小，只记录）**：迁移里 last_activity_at、answered_at 两条列注释和现在的行为不符（只是注释，读这两列的代码都只看是否为空）。迁移已冻结，不改；STATUS 的 P3 行记一句，等下一条动到这两列的迁移顺手改。
     - f. **mig:P4-B9-1（潜在）**：新增 `supabase/_ops/VERIFY_reply_notice_switch.sql`（只读）。用 VERIFY_ 前缀，让 scripts/database-operations-boundary.test.mjs 的只读形状检查覆盖它（`\set ON_ERROR_STOP on`、一个 BEGIN、`SET TRANSACTION READ ONLY`、最后一句 ROLLBACK）；如果某条现有测试因为这个名字变红，就改叫 CHECK_reply_notice_switch.sql，并把 CHECK_ 前缀加进那个只读检查（先临时删掉 READ ONLY 那一行看它红）。内容从 P4 head 上的 VERIFY_20261120100354 照抄三段，钉值逐字不改：① 第 1 节里这几个函数的行，连同那一节对函数体 md5、owner、SECURITY DEFINER、settings、volatility 和 API 角色 EXECUTE 名单的检查：public.update_post_comment_count()、private.reject_reply_to_locked_post()、private.validate_comment_reply_target()、private.notify_topic_reply()（唯一读开关的函数）、private.enqueue_activity_notification(uuid,uuid,text,text,text,uuid,text)、moderation_private.current_profile_state(uuid)；public.attach_notification_conversation() 不在 VERIFY_20261120100354 第 1 节里（supervisor 在 24ff7bf9 上核过；仓库里只有 VERIFY_20260717_secure_public_write_boundaries 钉了它的授权），本文件不加，STATUS_LOG 记一句；② 第 5 节的触发器（名字、tgfoid、tgtype、tgenabled='O'）和 BEFORE INSERT 的顺序检查；③ 第 5a 节整段（开关表存在、列、主键与 CHECK、RLS 开且没有 policy、ACL 只有 owner、正好一行）；最后用 RAISE NOTICE 打印 enabled，不判开关的值。异常名换成 reply_notice_switch_ 开头。文件头写明：以后哪条迁移改了这些函数、触发器或开关表，同一个提交里更新这里的钉值和下面那条相等测试。scripts/community-events.test.mjs 加一条不连库的测试，分两部分：① 用 `pinned(readOps(...))` 比这六个签名的 md5（pinned 只取签名和 md5 两列）；② 再从两个文件里各取三样东西逐字比对：第 1 节这六行 VALUES 的整行，第 5 节触发器的 VALUES 行，第 5a 节每个 `IS DISTINCT FROM '…'` 的期望串；异常名前缀两边不同，不比。对照：临时把新文件里 notify_topic_reply 那一行的 volatility 改掉，或者改某个触发器的 kind，看测试变红，再撤掉，日志名记下。回放库只用来核对：算出来的值和钉值不同的，新文件不提交，3f、3g 记【跳过】，STATUS_LOG 记两边的值，不改钉值；P4 的 h、i、j 和第 5 项的门禁照做。
     - g. **mig:P4-B9-1 续**：仓库根 RUNBOOK.md「Reply notice switch」第 1 步改成：该库还没应用 20261120122054 的，照现在的写法：VERIFY_20261120100354 通过，而且它的 NOTICE 是 `community_reply_notice_switch|enabled=f`；已经应用的，先跑该库最新一条已应用社区迁移的 VERIFY 并通过（P4.6 的迁移上去之前就是 VERIFY_20261120122054），再跑 VERIFY_reply_notice_switch.sql，它的 NOTICE 也必须是 enabled=f。跑法照 D-55 第 3 项 b：用 $EV 下 lsql-replay.sh 的副本，或照 RUNBOOK §4.4 进容器跑；不改 ~/work/illini-dev-env/lsql-replay.sh，也不改 appendix/env 里的存档；副本的 diff、命令和日志名记进 STATUS_LOG。正对照：回放 20261120100354、20261120122054 之后跑新文件，要通过，NOTICE 是 enabled=f。负对照四个，每个单独改、跑新文件、看到指定的异常名，然后恢复并重跑一次通过：① 在 private.notify_topic_reply 的函数体里（两个 $function$ 之间）加一行 `-- d56 negative control` 再 CREATE OR REPLACE（其余定义照原样），要报函数体那一项并点名 notify_topic_reply；② `ALTER FUNCTION private.notify_topic_reply() SECURITY INVOKER`，要报属性那一项；③ `ALTER TABLE public.post_comments DISABLE TRIGGER trg_notify_topic_reply`，要报触发器那一项；④ `DELETE FROM private.community_reply_notice_config`，要报行数那一项。报出别的错误（语法、权限、找不到文件）都不算负对照成立。日志名逐个记下。
     - h. **mig:P4-B9-2（小）**：仓库根 RUNBOOK.md 的 Community P3 段（P4 分支上）补一句：P4 应用之后，VERIFY_20261120100354 按设计会停在 admin_list_moderation_audit_log；它和 REGRESSION 里「可以随时重跑」只在 P4 应用之前成立。_ops 文件本身不改。
     - i. **gates:B9-1（潜在，只改文档）**：在仓库根 RUNBOOK.md 的 Community P3 段之后加一小段「Community P4（20261120122054）」，只写一句，不写 P4 的应用步骤（那属于 P4.11）：#380 合并之前，它的 public smoke 要在已经应用 20261120100354、20261120122054 的库上跑绿；活动页 pages/events/index 和 P4 的广场页 pages/plaza/index（P4 起也请求 rpc/list_community_events）都没在真实后端上跑过巡检。#380 的描述同步这一句。本批门禁另有路由按第 5 项记成同一类的，只写进 STATUS 阻塞项，这一句不再改。
     - j. **client:P4-B9-1、B9-2（小）**：后台活动列表的时间，中文也带年份，和英文一致；只改后台：改 app/src/utils/eventConsole.ts 的 eventConsoleMeta 调用处，或另加一个带年份的格式函数，放在 app/src/utils/eventTime.ts 或 eventConsole.ts 里，不另建文件（community-event-console.test.mjs 编译 eventConsole.ts 时只替换 `'./eventTime'` 这一处 import）。formatEventPreviousTime 在活动详情页「改期自」里的输出、app/src/utils/eventTime.test.mjs 第 41 行的断言、前台活动卡片都不变；app/smoke/community-event-console.test.mjs 里钉着中文不带年份的断言跟着改，先红后绿。app/smoke/community-events.spec.ts 第 419 行一带的注释，用自己的话写清这条断言为什么在（朗读标签里不能出现英文的「+」），编号可以留在后面。
  4. **第九批报告与文档的更正（材料分支；STATUS_LOG 只追加；FINAL 第九批不改，更正写进第十批）。** STATUS 的行号以 51b42aab 为准；改过之后行号会变，按内容找。
     - a. report:B9-1（report:B8-6 没做完的一半）：STATUS 的主包表加行，每行写字节数和与基线的差值：main 3778952（基线，1,381,447）、main 66e14a45（#381 合并后；印章 c1cacb6 同树，1,381,447，差 0，见 L190）、P3 7ccb195、P4 24ff7bf，以及本批视口分支、P3、P4 的新 head。
     - b. report:B9-2：STATUS 第 28 条改成现状，删掉「生产 H5 仍是 7b18f20 的部署，没有发布」「接下来是受监督发布」两句，补上 D-55 第 0 项「第八批验收」那一条和「（L152–L153）」，再加本条第 0 项；版本表的 code_sha 改成 66e14a45；「其余代码分支」里 #381 改成已合并；阻塞第 1 条的「接下来：邮件印章分支……」改成已完成（本条第 0 项）。改前用 gh pr view、git ls-remote 核一遍。
     - c. report:B9-3：STATUS 的 P3、P4 行恢复仍没做完的部分项：client:P3-m8、m16、m17 部分；P4.2 DoD ④ 成员写入通道留给 P4.6；P4.9 的另一半等 E6。
     - d. report:B9-4：第十批 ④ 重写 CI 超时推算。45 分钟是 ci.yml 第 387 行 public-smoke 整个 job 的上限，要连装浏览器一起算；分两种情形：像 run 44647478789 那样装浏览器约 10 分钟，和像 run 44783052160 那样整段开销约 1.7 分钟（1m42s）；用本批 P4 新 head 的条数。结论和可选做法（提高 timeout、缓存浏览器、拆 job）列给 Eric，ci.yml 不改。
     - e. report:B9-5–B9-9、B9-11：追加一条 STATUS_LOG 汇总更正：FINAL 第九批 ③ 漏了 L177（活动页三句一组按同一类判）、L183、L187、L189 里的自决，L167 那行「单独推送」与 L175 不符；L179 和 L182 记的是同一次重新冻结；⑥「分享时会回退成页面截图」没有验证过；⑤「原文没有进……提交信息」、⑥ 与 L178「转述，不是原文」都不成立：18b2997 的提交说明里有几处与清单逐字或近乎逐字相同（只引 report:B9-9，不写是哪几句）；⑥「按规矩不改写已推送的历史」与时序不符（L178 时还没推送，L200 时选择原样推送）；② 的 D-55.4f 行记作通过，实际 STATUS 没写差值（本批 4a 补）；L165「改进前必修 6 条」应为 5 条；⑤「不低于 271 GB」与 L182 的 269G 不一致；L176、L196–L199 的 docs_sha 写的是当时还不存在的提交；88ef4ba9 没有 STATUS_LOG 记录；FINAL 第九批写 #381「草稿」、main「3778952」时没有在推送前复核（supervisor 09:08Z 已合并）；② 的 D-55.4b–d 行引了 L169。L178 和 FINAL 第九批 ⑤ 那段更正为第 0 项的结论；第八批 st_01a1f9cc 收到「CFINAL_DONE 之前不要起新容器」的 steer 后，仍在 17:34Z 排了 L-SQL 和全量门禁、跑在 C-final 前面到约 17:56Z，L155 和 FINAL 第八批没写全，补记。L173、L190 只记了「47 个 spec」，清单补在这一条里（用 `git ls-tree 3778952 app/smoke/` 重建）。L173、L186 把同类失败的原因写成「容器里解析不了 stub 的 supabase 地址」，更正为 stub 主机在任何环境都不存在（同 4g）；FINAL 第九批 ② 的 D-55.2 行没提 L187 的加锁顺序决定，一并补记。
     - f. report:B9-10：本批每一次 smoke 都在 STATUS_LOG 写 SMOKE_SPECS 的文件清单和文件数。
     - g. gates:B9-2：STATUS 阻塞第 31 条（51b42aab 第 226 行）更正：pages/my-topics/index 的巡检在 P3、P4 上都通过；那几条失败的原因是 stub 的 supabase 主机在任何环境都不存在（CI 用真实后端跑巡检），不是容器的问题。
     - h. gates:B9-1：STATUS 阻塞项加一条：#380 合并之前，它的 public smoke 要在已经应用两条迁移的库上跑绿（第 3 项 i）。
     - i. mig:P4-B9-3、mig:P4-B9-4（潜在，只改文档）：BACKLOG P4.6 的 DoD 末尾追加一条（注明「D-56 4i」）：成员活动的地点去空白要覆盖 Unicode 空白（制表符、换行、U+3000、U+00A0），函数和表约束一致，配测试。P4.7 的 DoD 末尾追加一条（同样注明）：DTEND;VALUE=DATE 等于 DTSTART 的全天活动按没有 DTEND 处理，结束是下一个香槟本地 00:00；全天活动的结束必须落在香槟本地 00:00，由导入函数保证并有测试；接 UIUC 源之前先查源里有没有这种写法。原有条目一字不改；ENGINEERING §9.3 全天活动那一句、§9.5 第 2 步「地点 1–80 字」那一句各同步一句。STATUS_LOG 记一条：这是本条授权的追加，不算 BACKLOG §0.1 第 4 条说的改 DoD。
  5. **门禁。**
     - 三个分支的最终 head（视口分支、P3、P4）各在同一行跑 `SMOKE_SPECS="$(cd <目录>/app/smoke && ls *.spec.ts | grep -v -e compiled-chunk-recovery -e compiled-draft-persistence | tr '\n' ' ')" $RC <目录> install typecheck h5 h5accept mp mpci migrations test smoke npmaudit`。跑完核 smoke 日志里 `Running <N> tests` 的 N：不少于这个分支上一次全量门禁的条数（main 563、P3 612、P4 647），多出来的能用本批新增的用例解释；N 少了说明 SMOKE_SPECS 没生效，这次不算，重跑。P4 另按第 3 项 g 跑 L-SQL（`$LSQL <目录> 20261120100354 20261120122054`，报 files/replayed/errors、P3_TOTAL、EV_TOTAL、P3_SWITCH）和正对照、四个负对照。
     - main 对照不重跑：66e14a45 相对 3778952 只改了 api/、supabase/email-templates/ 和 scripts/brand-name-boundary.test.mjs，smoke 用到的代码相同，三个分支都对照 L173。
     - 失败按用例标题逐条对照 L173，每条失败先判是不是同一类。同一类要同时满足四条：① 标题去掉前面的 `smoke/pages.smoke.spec.ts:<行>:<列> › ` 之后，是 `page sweep [light] › <路由> loads clean` 或 `page sweep [dark] › <路由> loads clean`；② 报错来自 `console errors on <路由>` 那条 toEqual([]) 断言，不是 goto 超时、定位失败或别的断言；③ Received 数组至少有一行，并且每一行都属于下面三种之一（请求路径可以不同，行尾可能被收集器截在 200 字）：以 `Error resolving “00000000000000000000.supabase.co”` 开头；以 `pageerror: ` 开头，并且同时含 `Fetch API cannot load` 和 `00000000000000000000.supabase.co/`（L173 的日志里原文是 `https: /`，supervisor 核过 40 处，`https://` 也算）；以 `Failed to load resource: Error resolving “00000000000000000000.supabase.co”` 开头；④ 路由是 pages/events/index 的，community-events.spec.ts 在同一次门禁里 0 失败。四条都满足：标题在 L173 里的记「main 上同样失败，见 L173」，不在的记「同一类，见 L173」，都不修，不改 IGNORE，不加 stub，STATUS_LOG 抄下每条的 Received 行数和请求路径。缺任何一条，就当只在分支上失败，标题在 L173 里的首页、广场也一样。
     - marketplace-responsive.spec.ts:699 在第 705 行报「Expected: 830 / Received: 480」：视口分支上必须 0 失败（第 1 项）。P3、P4 本批不合 main，不论视口分支什么时候合进 main，这两个分支上都记「main 上同样不稳定，见 D-56 第 0 项」，不修，不挡推送；修复等 P3、P4 下次合 main 时带进来。报在第 712 行的，或 Received 不是 480 的，当只在分支上失败。
     - 只在分支上失败、而且分支没改过它所在 spec 的：照 BACKLOG §14 第 5 行在分支上连跑 3 次；再在 66e14a45 的一次性 worktree 上同样连跑 3 次（`git worktree add --detach`，只跑不提交，跑完 `git worktree remove`）。main 上也失败、报错原文相同的，记「main 上同样不稳定，见 L<编号>」，不修，不挡推送，写进 STATUS 阻塞项；main 上 3 次都过的，当只在分支上失败。
     - 其余只在分支上失败的，修到过；修两轮不过照 STOP-14 换思路，共 5 次仍不过记【跳过】，那个 head 不推送。
     - 判完记「通过（另有 N 条 main 上同样失败、同一类或 main 上同样不稳定，见 L<编号>）」，可以推送。
     - 新建 worktree 之前、每次跑 run-checks 之前都先 `umask 022`，并核 `stat -c %a <worktree>` 是 755。容器一次只跑一个，用同一把锁（D-53 第 7 项 d）。门禁一律在后台会话里起、轮询结果，不放在带超时的前台调用里（L174）。
  6. **顺序和收尾。**
     - 第 1、2 项现在就做；第 3 项按 3a 的顺序；第 4 项随时可做，但 a 等本批实际跑了最终门禁的各个 head 的 mpci 跑完，d 等 P4 最终门禁跑完。第 1 项或第 3 项记了【跳过】、没有新 head 的分支不再等：4a 那一行写「本批没有新 head（第 N 项【跳过】，见 L<编号>）」；P4 没有新 head 时，4d 用 24ff7bf 的 647 条。
     - 用 create_goal 设目标，范围是本条第 0–5 项，完成线是 FINAL「第十批（D-56）」和 STATUS 在同一个提交推送。按 D-42 第 8 项建一个 3600 秒的续跑提醒（先 list，只留一个）。
     - FINAL「第十批（D-56）」用八节格式，每项单独成行。① 的 SHA 范围和各 PR 的状态，推送前用 `gh pr view`、`git ls-remote` 复核一次。④ 照 D-42 第 10 项列出 Eric 要做的事：P3.7（照 E4 第 2 步核新 sha256 c2a18ee8…）、P4.11（核 a8c0e083…；应用之后开关第 1 步按第 3 项 g）、E6、打开回复通知开关和它的前提、#380 合并前在已应用两条迁移的库上跑 public smoke（第 3 项 i），以及仍待 Eric 定的问题：第九批 ④ 里的几个照列；CI 超时怎么办（第 4 项 d）；公开的计划文档里有号池用的 CAACI 机构账号邮箱（STATUS 阻塞第 24 条已记），要不要删；18b2997 那段措辞已在公开历史里（分支和 refs/pull/380/head），不改写就一直留着，改写要 force push，只有 Eric 能定；视口修复合进 main 后跟下一次受监督发布一起上线还是单独发布，上线后请 Eric 在 iPad 真机上转屏、收起键盘各看一次聊天页，底部不应留空。④ 之外另起一行：「【supervisor 做，依据 Eric 2026-11-20 03:17 CT 的总批准；STOP-12 对 OMO 照旧】合并视口分支的 PR；以后合并 #379、#380 时不用 GitHub 默认拼接的 squash 说明，改写成只描述改动的一段话（report:B9-9）。」⑧ 写本条代 Eric 定的事：口令做法（第 2 项、RUNBOOK §12 第 17 条）、视口修在应用里（第 1 项）、DTEND 等于 DTSTART 的处理和地点去 Unicode 空白（第 4 项 i）、开关检查的钉值来源（第 3 项 f），各写选了什么、理由、怎么撤回。
     - 推送之后再结束目标、取消续跑提醒，然后追加一条 STATUS_LOG 记这两件事；推送前不写成已做。不从 BACKLOG 往下接任务，等下一条指示。
     - 到 2026-11-23 12:00 CT 还没做完：没开工的记【跳过】；已开工的跑完当前门禁，按第 5 项判为通过才推送，判不过的不推送这一步的提交（BACKLOG §0.5 第 1 条），在 STATUS_LOG 记下停在哪一步和日志名，再收尾。
     - 仓库仍是公开的，安全补充照旧。`~/omo-ctl/review-b8-findings.md`、`review-b9-findings.md` 的原文不写进仓库文件、提交信息、PR 描述或 PR 评论；子任务可以读。代码注释和提交说明用自己的话写清改了什么、为什么，可以附编号，但不照抄清单里的句子（第九批的 18b2997 就是照抄，report:B9-9）；推送前照 RUNBOOK §12 第 17d 条扫一遍。
- **D-57 第十一批：P4.6 网友发起活动（新迁移，开关默认关）、把 main 合进 P3 和 P4、第十批核查的收尾、口令与推送前扫描改成脚本、主会话改用 ChatGPT 打头**（2026-11-21 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-20 03:17 CT 原话「可以，所有东西我都批准了，你继续弄吧，反正还有额度，直接猛攻」，以及 2026-11-21 19:42 CT「你这两天可以把我的gpt账号也接进去」、19:54 CT「但是优先先多跑我账号的额度，我现在还有reset卡」。【硬】条照旧高于本条，本条不放开任何【硬】条：20261112120000、20261114015420、20261120100354（c2a18ee8…）、20261120122054（a8c0e083…）和 manifest 里已有的行一个字节都不改；本批的数据库改动只在一条新迁移里，manifest 只追加一行。本条写明的非【硬】例外只有：第 3 项的合并不按 BACKLOG §14 第 2 行报 Eric；第 4、5、6、7 项改已有断言或计数的预期（各项写明的那几处，第 5 项是 b 加强的那条测试）；第 6 项 g 改 REGRESSION_20261120122054 的两处（不算 STOP-14 的删断言或跳测试）；第 7 项在 SPEC §11「P4 活动」表末尾追加 key；第 8 项推送 BACKLOG §1 表外的视口后续分支（名字照写，不按 RUNBOOK §3 改日期）；第 4、8、11 项门禁的判法沿用 D-56 第 5 项，main 对照的一次性 worktree 改用 9171976e（第 11 项），RUNBOOK §3「全部 rc=0」和 BACKLOG §0.3「smoke 0 failed」对它认可的那几条不适用；第 11 项里 pages.smoke.spec.ts 只因第 7 项加了一行路由，它的页面巡检仍照 D-56 第 5 项判（新路由 pages/event/create/index 满足 ①–③ 的算同一类），不算 STOP-14 要修到过的「本批改过的 spec」。其余规则一条都不放开。用号照 D-52 第 0 项，额度照第 10 项。本条下发前过了两轮独立审阅，按审阅意见改过。
  0. **背景（照抄进 STATUS；照抄前用 `gh pr view <号> --json state,mergeCommit,baseRefName,isDraft` 核一遍）。**
     - 第十批验收：supervisor 做了五个维度的独立核查（视口代码、视口复现、P3、P4、报告与第 17 条），blocker、major 配反驳方，最后由覆盖审阅逐条核 26 条发现。没有阻断项。在 tony-ws 自己的目录里复现了：main 66e14a45 上 marketplace-responsive.spec.ts:699 60 次失败 16 次（都在第 705 行，期望 830、实得 480）；19c4657 上三组 ×60 共 180 次 0 失败；新用例去掉修复后 10/10 红在第 803 行；和聊天、键盘、视口相关的 13 个 spec 在修复前后结果相同；小程序产物里没有 ResizeObserver。P4 的 VERIFY_reply_notice_switch.sql 正对照和四个负对照 37 步 37 过，L-SQL 184/184、P3_TOTAL 703/703、EV_TOTAL 855/855。26 条里 22 条已修；process:B9-1、process:B9-2、report:B9-2 只做了一部分（本条第 1、2、9 项）；mig:P3-B9-3 按 D-56 只记录。
     - 第十批核查新发现的两处过程缺陷：① §12 第 17a 条的口令文件都是 1 字节（主会话用 tool.bash 的 env 参数传口令，没传进去），本批没发过带口令的 steer，所以没有后果；② §12 第 17d 条的扫描在材料分支 13 次推送里只跑过一次，是 1ba07e5 那次（倒数第二次），只扫了它新增的 124 行，没扫提交说明（%B），没核 ①（身份）；最后一次 d81ca04 没有扫描记录。本条第 1、2 项改成脚本，RUNBOOK §12 第 17a、17d 条 supervisor 已同步改写。
     - 上线进度【supervisor 做】（UTC）：2026-11-21 16:09:20 把 #382 squash 进 main（9171976e，树与 19c4657 相同）；main 上 run 44922991731 七个 job 全过。Claude Code 的 auto mode 先拦下了一次 create_deployment（当时什么都没建）；Eric 2026-11-21 19:41 CT 在会话里批「Yes, release it」后，按 docs/SUPERVISED_RELEASE.md 发布：create_deployment 一次得到 dpl_9KmHcWZx3f2TUKKSLxuVc62QwZRu，32 秒就绪，Vercel 自己把两个生产域名指了过去，没有调 promote；www 的 deployment-identity 用新 nonce 核到 9171976e，根域 308 跳 www；之后 background-jobs 每分钟 check-in ok。候选唯一 URL 那一项没核（Chrome 扩展没连上）。回滚目标是 dpl_DQwi8Z（66e14a45）。iPad 真机检查仍归 Eric。
     - 模型与号池【supervisor 做】（2026-11-22 02:19Z 前后，在 tony-ws 上，主会话空闲、没有子任务时）：Eric 的 ChatGPT 号以 login-3 接进 chatgpt-subscription（device code 登录，走 legacy 路线），排在 default、login-2 前面（这两个登录已过期）；Eric 的 OpenAI API key 存进 provider openai（Eric 自己在 TUI 里贴的，supervisor 没经手），按 token 计费，不进任何自动链；~/.omo/agent/settings.json 的 retry.fallbackChains 加了 `chatgpt-subscription/gpt-6-astra → anthropic-subscription/claude-opus-5-5`；~/.omo/omo.json 的 categories 改成对象写法（原来的 `provider/model:档位` 字符串写法只有第一个模型生效，Claude 兜底从 2026-11-13 起一直没进运行链），deep-high、deep-low、ultrabrain、unspecified-high、unspecified-low、architect、visual-engineering 都改成 ChatGPT 打头、Claude 兜底，另加 `exclude_models: ["openai/*"]`；`omo doctor --models` 核过 7 个类别的首行都是 chatgpt-subscription/… -> anthropic-subscription/…、没有 openai；主会话经控制 socket 的 set_model 切到 chatgpt-subscription/gpt-6-astra xhigh（只改本会话，settings.json 的 defaultModel 不变）；Claude 号池顺序改成 account-2 → account-5 → account-4 → default → account-3：default 本周 7d 已用约 88%，先用余量多的号。D-52 第 0 项对 default 不设上限，Eric 2026-11-19 定的顺序是 default 打头，这次调序由 supervisor 代定，写进 ⑧；default 重置后由 supervisor 改回 default → account-2 → account-5 → account-4。备份是 ~/.omo/agent/settings.json.before-20261121-gpt-first 和 ~/.omo/omo.json.before-20261121-gpt-first，改前改后的 doctor 输出在 ~/omo-ctl/models-*.txt；RUNBOOK §10 那张表 supervisor 已追加 2026-11-21 的五行。OMO 不改 ~/.omo、不切模型、不改号的顺序（第 10 项）。
  1. **口令文件（process:B9-1 的后续；RUNBOOK §12 第 17a 条）。**
     - 现状（supervisor 2026-11-21 在 tony-ws 只读 `stat -c '%n %s %a'` 核过，没读内容）：`~/.cache/omo-steer/` 下 st_01a1fddf、st_01a1fde0、st_01a1fe21 三个文件都是 1 字节、权限 600，mtime 2026-11-21 11:30:28Z。`openssl rand -hex 4` 的口令是 8 个字符，加换行应是 9 字节。原因：主会话用 tool.bash 的 env 参数把口令传给 shell，env 没传进去，写进文件的是空串加换行。三个子任务都没收到带口令的 steer（L210、L215、L222），所以本批没有后果；但会话压缩或换号后主会话读不回口令，17a 的设计落空。
     - 新写法：口令在 shell 里生成并直接落盘，任何一步都不经 env 参数或 shell 变量传值。写成 `~/work/evidence/tools/omo-steer.sh`（OMO 自己的目录，不进仓库，权限 700；目录用 `OMO_STEER_DIR` 可换，默认 ~/.cache/omo-steer），三个子命令：
       - `new <名字>`：`umask 077`；`mkdir -p` 目录并 `chmod 700`；目标 `pending-<名字>` 已存在就报错退出；`openssl rand -hex 4 > <目标>.tmp`，核 `stat -c %s` 是 9、`grep -qxE '[0-9a-f]{8}'` 返回 0、`stat -c %a` 是 600，三样都对才 `mv` 成目标，否则删 .tmp 退出 1。
       - `bind <名字> <task_id>`：`mv pending-<名字> <task_id>`（目标已存在就报错），再核一次 9、格式、600。
       - `check <文件名>`：参数是 `pending-<名字>` 或 task_id，只核 9、格式、600。
       三个子命令都只输出一行「文件名 字节数 权限」和退出码，任何情况下不输出口令。
     - 用法：派子任务之前 `omo-steer.sh new <名字>`，再 `omo-steer.sh check pending-<名字>`，通过才往下做；写开工说明时 `cat` 那个 pending 文件读一次，把读到的 8 个字符原样写进开工说明；口令只出现在主会话的上下文和开工说明里，不另抄到任何文件、笔记或 STATUS_LOG，不凭记忆重敲，不另起口令；派出拿到 task_id 后 `bind`，再 `check <task_id>`。之后每次 task_send 之前、每次会话压缩或换号之后，先 `check <task_id>` 再 `cat` 读回。`cat` 口令文件只在主会话的前台 bash 调用里做，不在后台会话、monitor 或任何带 tee、日志的命令里做。派出前 `check` 不过的，不派，换一个名字重新 `new`；派出后 `check` 不过的，这条 steer 不发，照 17c 取消该子任务、用新口令重起，STATUS_LOG 记 [OMO自决]（17a）。
     - 先自测：`OMO_STEER_DIR=$(mktemp -d)` 跑 new、`check pending-<名字>`、bind、`check <task_id>` 各一次，再把临时文件截成 1 字节跑 check，必须报错；输出只有文件名、字节数、权限；跑完删临时目录。自测输出（不含口令）记进 STATUS_LOG。
     - 记录：STATUS_LOG「按 §12 第 17 条起子任务」那一条，写每个子任务两次 `check` 的输出行（文件名、9、600），不写口令。第十批的三个 1 字节文件不改不删（task_id 不复用，不会撞名）；追加一条 STATUS_LOG 写明它们为什么是 1 字节、为什么本批没有后果。
     - §12 第 17a 条里「同时记在 `~/.cache/omo-steer/<task_id>`（先 `umask 077`，权限 600…）」一句，supervisor 已改成指向这个脚本，并写明「`check` 通过（9 字节、权限 600）才派子任务、才发 steer（派出前核 pending 文件，派出后核 task_id 文件）」和读口令文件只在前台 bash 里做。
  2. **推送前扫描（process:B9-2 的后续；RUNBOOK §12 第 17d 条）。**
     - 现状：第十批材料分支推送 13 次（778f0cb … d81ca04，13 个提交，作者和提交者都是 OMO (tony-ws)）。STATUS_LOG 只有 L224、L225 记了一次推送前扫描，范围是 1ba07e5 新增的 124 行：没扫提交说明（%B），没核 ①（身份），d81ca04 那次推送没有扫描记录。代码分支的扫描由三个子任务各写一份（~/work/evidence/D56/viewport、p3、p4 下的 scan17d.py，分别 150、119、133 行，sha256 各不相同）。
     - 宿主 trailer：材料分支上 80 个提交（最早 50192c11，2026-11-13；第十批 13 个全有）的提交说明末尾，是宿主自动加的一行 `Co-authored-by: sisyphus-dev-ai <…users.noreply.github.com>`。这个地址不在任何树里（supervisor 在 d81ca048、fdb823a2、02d4d4c6、9171976e 上 `git grep -c -F` 都是 0），所以照 ② 扫 %B，材料分支每次推送都会命中。子任务在代码分支上的新提交没有这一行（第十批 P3、P4、视口的新提交里都是 0 个）；P3、P4 历史里的 55、75 个来自更早批次、已在远端，不算新增。
     - 决定（代 Eric 定，写进 FINAL ⑧）：② 豁免这一整行，不剥掉。理由：它是宿主提交时加的，剥掉要么改宿主配置（不在本仓库，也不在 OMO 的授权范围里），要么改写 80 个已推送的提交（force push，STOP-6a【硬】）；只放过逐字相同的这一行，同域名的其他地址照样命中。撤回：删掉 ② 的这条例外和 ~/work/evidence/tools/scan17d-trailer.txt。
     - §12 第 17d 条的改动（supervisor 已写）：① 范围写明「每个分支每次推送都扫，包括材料分支；材料分支的 <基准> 是推送前它的远端 head」。② 加例外：提交说明最后一段（trailer 段）里，整行逐字等于 `~/work/evidence/tools/scan17d-trailer.txt` 那一行的不算命中，另报「② trailer 豁免 N 行」。这个文件 OMO 自己建：先 `mkdir -p ~/work/evidence/tools && chmod 700 ~/work/evidence/tools`，再 `umask 077; git -C ~/work/illini-docs log -1 --format=%B 50192c11 | grep -E '^Co-authored-by: sisyphus-dev-ai <[^>]+>$' > ~/work/evidence/tools/scan17d-trailer.txt`，核 `wc -l` 是 1，不打印内容；这个地址不进仓库、STATUS_LOG、提交说明。③ 合并带进来的行仍不算；但合并提交自己有内容的（`git show --cc --format= <合并提交>` 的输出非空；不带 `--format=` 时它总会先打印提交头和提交说明），那些行算新增。
     - 脚本：`~/work/evidence/tools/scan17d.py`（OMO 自己的目录，不进仓库，也不进 appendix/env；~/omo-ctl/ 归 supervisor，不放那里）。以 ~/work/evidence/D56/p4/scan17d.py 为底（已有 --diff-base、--text、--worktree，只输出个数和「文件:行号」），另两份多出的检查有就并进来，再加下面这些：
       - 读 scan17d-trailer.txt 做 ② 的逐字豁免；文件不在或不是正好 1 行的，② 判为没扫，退出码 1。
       - `--diff-base` 可以给多次（P4 本批可能有两次合并，第 3 项）。
       - `--pool-file`、`--findings-glob`：默认是 ~/omo-ctl/pool-emails.txt 和 ~/omo-ctl/review-b*-findings.md，只在 `--selftest` 里换成临时文件。
       - `--log`：每跑一次往 `~/work/evidence/tools/scan17d.log` 追加一行：UTC 时间、目录、分支、<基准> 与 HEAD（各 7 位）、提交数、新增行数、①–⑤ 各项个数、trailer 豁免数、退出码、脚本自身 sha256 前 16 位。只写个数和 sha，不写命中的内容。
       - `--selftest`：在 `mktemp -d` 的临时仓库里每类放一条该命中的样例（非 OMO 身份的提交；一个基准树以外、以 example.com 结尾的地址，临时生成；号池样例；`/home/<名字>/` 路径；`ghp_` 前缀；清单样例），再放一行逐字等于 trailer 的（必须豁免）和一行只改了用户名的 trailer（必须命中）。脚本加 `--trailer-file`：默认 ~/work/evidence/tools/scan17d-trailer.txt，只在 --selftest 里换成临时目录下一行合成的 trailer（形状照真实那一行，地址临时生成、以 example.com 结尾）；真实的 trailer 文件只核存在且正好 1 行，内容不进临时仓库；每项都按预期报出才算通过。只用合成数据：号池样例是一行临时生成的合成地址（同样以 example.com 结尾、不在任何树里），清单样例是一段 8 个以上英文词的合成句，各写进临时目录里的文件，用 `--pool-file`、`--findings-glob` 指给脚本；真实的 ~/omo-ctl/pool-emails.txt 只核存在、非空、去掉空行后的行数，review-b*-findings.md 只核文件数，内容不进临时仓库。临时目录用 trap 在退出时删除。自测结果（只有个数）记进 STATUS_LOG。
       - 提交范围：`git rev-list <基准>..HEAD --not <每个 --diff-base 合并提交的第二个父提交>`（P3 是 9171976e；P4 是 9171976e 和 P3 的新 head）。① 和 ② 的提交说明只查这个范围里的提交，合并提交本身在内。合并带进来的 main 提交（9171976e、66e14a45：作者和提交者都不是 OMO，提交说明末尾的 Co-Authored-By 地址不在基准树里）和 P3 的提交已经在远端，不算新提交。新增行是这个范围里每个非合并提交各自 diff 的新增行，加上每个合并提交 `git show --cc --format=` 的输出。--selftest 再加两条：合并进来一个非 OMO 身份、提交说明带合成地址的提交，① ② 都不报；同一个提交不经合并直接提交，① ② 都报。
       三份旧脚本留在原处不动。RUNBOOK §3 的表加 ~/work/evidence/tools 一行。
     - 用法：每次推送、开 PR、改 PR 正文、发 [OMO] 评论之前，在要推的目录里跑 `python3 ~/work/evidence/tools/scan17d.py <基准> [--diff-base <合并提交> ...] [--text <正文文件>] --log`。退出码 1 不推送；退出码 2（只有 ⑤）逐条判，误报照 ⑤ 记。推送后 `git ls-remote origin <分支>` 的 sha 必须等于 scan17d.log 里这个分支最后一行的 HEAD；不等，说明推了没扫过的提交，STATUS_LOG 记 [OMO自决]（17d），下一次推送前把这段补扫。
     - 证明跑过：① 每条带推送的 STATUS_LOG 条目写「17d：scan17d.log 第 <行号> 行，HEAD <sha7>，① n ② n（trailer 豁免 n）③ n ④ n ⑤ n，exit n」；材料分支那一次的记录写不进被扫的那个提交，就写进下一条 STATUS_LOG。② 批末收尾那条另做一次核对：先 `git -C ~/work/illini config core.logAllRefUpdates`（空或 true）；再对材料、视口后续、P3、P4 四个分支各跑 `git -C ~/work/illini reflog show --date=iso-strict --format='%H %gd %gs' refs/remotes/origin/<分支>`，取本批开工之后、写 FINAL 那个提交之前的每个「update by push」，每个 sha 的前 7 位都要在 scan17d.log 里找到 HEAD 相同、退出码 0 或 2 的一行；四个分支各报「推送 N 次、有扫描记录 N 次」。reflog 里没有记录的，报「无法核对」并写原因，不算通过。FINAL 第十一批 ⑤ 照抄这四组数。写 FINAL 的那次推送，和之后记「结束目标、取消提醒」的那次推送，各在 scan17d.log 里留一行，推送后核 ls-remote 等于该行的 HEAD；前一次的结果写进最后那条 STATUS_LOG，后一次只留在 scan17d.log。不为它们另起推送。
  3. **把 main 9171976e 普通合进 P3、P4（D-55 第 2 项 l）。**
     - 依据：D-55 第 2 项 l（以后只普通 `git merge`）；D-56 第 5 项写明视口修复「等 P3、P4 下次合 main 时带进来」。#382 已由 supervisor 在 2026-11-21 16:09:20Z squash 进 main 9171976e（树 7298f7be，与 19c4657 相同；main 上 run 44922991731 success）。这次合并由本条指定，不按 BACKLOG §14 第 2 行报 Eric。
     - P3（~/work/illini-p3）：开工核对 `git status --porcelain` 0 行，`git rev-parse HEAD` 与 `git ls-remote origin codex/community-p3-20261120` 都是 fdb823a2；`git fetch origin`；`git -c user.name="OMO (tony-ws)" -c user.email=omo@tony-ws.invalid merge --no-ff -m "<自己写的一句>" 9171976e`。合的是固定的 9171976e，不是 origin/main；main 再前进不跟。先合 main，再做第 4 项的 a、b。
     - P4（~/work/illini-events-20261120）：开工核对同上，HEAD 与 `git ls-remote origin codex/community-events-20261120` 都是 02d4d4c6；不等 P3，`git fetch origin` 后用同样的身份参数普通 merge 9171976e，然后做第 5、6、7 项。P3 推送新 head 之后、跑第 11 项的门禁之前，再普通 merge 这个 head（它已含 9171976e）；P3 本批没有新 head 的（门禁判不过、或者 a、b 都记【跳过】），不做第二次合并。第 11 项的门禁只跑一次，在最后一次合并之后。
     - supervisor 在本机用 `git merge-tree --write-tree` 试过，没动任何分支：fdb823a2 合 9171976e 没有冲突，自动合并了 api/notification-digest.js，相对 fdb823a2 改 9 个文件、+66 −8（api/ 四个，supabase/email-templates/ 两个，scripts/brand-name-boundary.test.mjs，app/src/composables/useVisualViewportInset.ts，app/smoke/marketplace-responsive.spec.ts）；02d4d4c6 直接合 9171976e 也没有冲突，相对 02d4d4c6 改的是同样 9 个文件、+66 −8，.github 和 vercel.json 与 9171976e 相同；把 P3 的合并结果再合进 02d4d4c6 也没有冲突。这几棵合并后的树在 api/ 和 supabase/email-templates/ 里都是 7 个「>玉<」、0 个「>集<」，新的 brand-name 测试应该能过。
     - 冲突处理照 D-56 第 3 项 a：落在 supabase/migrations、supabase/_ops 或 manifest.sha256 上的，`git merge --abort`，按 §14 第 14 行停这次合并，STATUS 阻塞写「P3（或 P4）未合 main 9171976e」，那个分支在合并前的 head 上接着做其余各项；P4 第二次合并（P3 新 head）冲突落在这些地方的，同样 abort，STATUS 阻塞写「P4 未合 P3 新 head」，P4 在第一次合并之后的 head 上接着做。i18n、pages.json 照 §14 第 15 行；其他代码冲突两边都留，解完跑全量。
     - 每次合完都核下面五样，写进 STATUS_LOG：① `git diff --name-only <合并前 head> <合并提交> -- supabase/migrations supabase/_ops` 0 行；两个 manifest.sha256 逐字节不变；20261120100354 的 sha256 仍是 c2a18ee8…（P3、P4），20261120122054 仍是 a8c0e083…（P4）；合 9171976e 时 supabase/ 下只有 email-templates 的两个文件变（来自 #381），P4 合 P3 新 head 时 supabase/ 下 0 个文件变。② `git show --cc --format= <合并提交>` 的输出为空；不空的，逐行列出并照 17d 扫。③ `git diff --stat <合并前 head> <合并提交>`：合 9171976e 是上面那 9 个文件，P4 合 P3 新 head 是 P3 第 4 项改的那几个文件；多了或少了，写明原因。④ .github、vercel.json 与 9171976e 相同。⑤ `git merge-base --is-ancestor 9171976e <新 head>` 返回 0；P4 第二次合并另核 P3 新 head 也是新 head 的祖先。
     - 对门禁的影响：合完以后 marketplace-responsive.spec.ts:699 和 :767 在 P3、P4 上都必须 0 失败，修复已经在分支上，D-56 第 5 项「main 上同样不稳定，见 D-56 第 0 项」对这两条不再适用；最终 head 上另跑一组 `SMOKE_SPECS="marketplace-responsive.spec.ts:699 --repeat-each=60"`，要 60 次 0 失败。Running N：P3 不少于 613（612 + 第 767 行那 1 条），P4 不少于 648（647 + 1），再多出来的用本批新增的用例解释。TEST 预计各多 1 条（brand-name-boundary 新增的「email seals use 玉…」），用 `git diff` 解释增减。主包：合进来的代码都在 H5 条件编译里或不进小程序，P3 的 mpci 主包应与合并前相同（1,422,723），不同就写明来源；P4 只在第 11 项的门禁量一次，差值按第 7 项解释（合进来的部分预计为 0）。
     - 17d：合并带进来的行不算新增（`--diff-base <合并提交>`，P4 两次合并各给一个）。#379 的 diff 会多出 main 的改动，base 不改（改 base 是 P3.7 之后的事）。两个 PR 的正文里有推送之后不再成立的句子的（例如合并记录），照 L221 只改 body，改之前先过 17d。
  4. **P3 的两处小项（迁移和 manifest 不动）。**
     - 顺序：P3 先合 main（见第 3 项），再做 a、b，门禁通过后推送。P4 不等 P3，只在第 11 项门禁之前合 P3 推送的新 head（第 3 项）。
     - a. 待发行行（id 以 temp- 开头）的高度跳动。fdb823a 上 app/src/pages/plaza/index.vue 第 454–460 行（楼）和第 493–499 行（楼中楼）的 `.cs-actions` 里，点赞和回复两个元素都被 `v-if` 去掉了，这一行比保存后矮；草稿 P3-A 按样式估约 20px，没量过，以测试量到的差值为准（`.cs-actions` 节点两种状态下都在，它的 margin-top 不算进高度差）。真行回来时它下面的内容会往下跳一次。要求：待发行行留出和保存后一样的高度，但仍不渲染 .cs-like-btn、.cs-reply-btn（3b 的 `toHaveCount(0)` 断言照旧）；改法【OMO自决】，新增 CSS 只用 App.vue 已有的 token、不写 hex（STOP-10，D-35 已定 A）。测试加在 app/smoke/community-reply-target.spec.ts 现有那条用例里：楼中楼和楼两处，release 之前和之后各量一次待发行行的 boundingBox 高度，以及紧接在它后面那一行的 y（后面没有行的，量它下面第一个可见元素，或者在 fixture 里给它后面补一行，做法【OMO自决】），断言前后差都不超过 1px。先在没改的源码上跑一次看它红，记下量到的差值和日志名；再转绿。小程序只构建，不看真机。
     - b. 待发行行按住仍会震动。app/src/composables/useLongPress.ts 第 89–98 行：touchstart 时调 `vibrateShort('light')`，1.5 秒到点时调 `vibrateShort('heavy')`，然后才调 onCommentLongPress；待发行行的菜单是空的、不弹（3b），可两次震动照样发生。要求：在待发行行上按住，既不震动，也不起计时器；useLongPress 的其他调用方（ChatThread、首页、帖子页、个人页、广场帖子卡片）行为不变。改法【OMO自决】（例如模板里待发行行不绑 commentLongPress，或给 useLongPress 加一个可选的「这一下要不要识别」判断）；改 useLongPress 的，写明为什么不影响那五处。测试：在 app/smoke/community-reply-target.spec.ts 末尾加一个单独的 test.describe，在里面 `test.use({ hasTouch: true })`（不放在文件顶层，免得改变同文件其他用例的环境），touchstart 照 app/smoke/community-report-views.spec.ts 第 134–145 行的做法（`dispatchEvent('touchstart')`）。先在页面里给 uni.vibrateShort 包一层、按 type 计数。在待发行行上 touchstart，然后在超过 1.5 秒阈值的保持窗口里断言 heavy 仍是 0（用 page.clock 快进 1600ms，或 expect.poll 带 2 秒保持窗口；不用 waitForTimeout）。再在旁边已保存的那一行上 touchstart，等它的菜单出现，点取消。断言 light、heavy 各正好 1 次，都来自已保存的那一行。广场的两种行共用同一个 commentLongPress，touchstart 一开头会 clear() 上一次的计时器，所以要先等过阈值再按已保存的行；没改的源码上应是 light 2、heavy 2（待发行行的计时器到点也会震），先红，日志名记下。新增的用例条数加进 Running，写明加了几条。
     - 门禁照 D-56 第 5 项那一行（全量，含 h5accept、mp），判法照 D-56 第 5 项，细则见第 11 项「失败的判法」，再加第 3 项写的 699 ×60 一组。推送前照新的 17d 扫，基准是远端 head fdb823a2，`--diff-base <合并提交>`。#379 不转 ready、不改 base。
  5. **P4 的两处小项（迁移和 manifest 不动）。**
     - 顺序：P4 先照第 3 项普通 merge 9171976e，再做 a、b。迁移文件和 manifest 一个字节不动。
     - a. 仓库根 RUNBOOK.md「Reply notice switch」一节，02d4d4c 第 706–707 行的「VERIFY can be run again afterwards; it reports the switch and does not judge it.」：第 1 步已经分成两种情形，这句没说是哪个文件，而在已应用 20261120122054 的库上重跑 VERIFY_20261120100354 会按设计报错。改成点名：没应用 20261120122054 的库，是 `supabase/_ops/VERIFY_20261120100354_community_watch_save_activity.sql`；已经应用的，是 `supabase/_ops/VERIFY_reply_notice_switch.sql`；两者都只报开关、不判。只改这一句。P3 分支上的同一句（fdb823a 第 683 行，那里只有一种情形）不改。supervisor 核过：`git grep -n 'run again afterwards' -- scripts app/smoke` 是 0，没有测试钉这句。
     - b. supabase/_ops/VERIFY_reply_notice_switch.sql 文件头第 14–17 行说 scripts/community-events.test.mjs 那条测试「holds this file equal to VERIFY_20261120100354」。实际那条测试（第 616 行起）只比六个签名的 md5、两组 VALUES 行和 5 个期望串，不比检查逻辑本身（例如 `routine.owner <> 'postgres'`、`t.tgqual IS NULL`、BEFORE INSERT 顺序那条查询、开关表的 has_table_privilege 循环）。选加强测试，文件头跟着写准：
       - 测试从两个文件各取三段检查逻辑：第 1 节从 `) AS known(` 到第一个 `END LOOP;`；第 5 节从 `) AS target(` 到下一节开头（P3 文件是 `-- 5a.`，新文件是 `-- 3.`）；开关表那段从 `IF pg_catalog.to_regclass('private.community_reply_notice_config')` 起，P3 文件到 `-- 5b.` 为止，新文件到 `END;` 之前。每段去掉 `--` 注释和空行，把 `RAISE EXCEPTION '<名字>` 里的名字统一换成一个占位，然后逐字相等。取段的写法【OMO自决】，但要覆盖上面列的这些检查。supervisor 用这个口径在 02d4d4c 上比过，三段都相等。
       - 两个对照，各自临时改新文件、看测试红、撤掉，日志名都记下：把 `t.tgqual IS NULL` 改成 `t.tgqual IS NOT NULL`；删掉 `OR routine.owner <> 'postgres'`。
       - 文件头那一句改成：这条测试让这里的钉值和检查逻辑与 VERIFY_20261120100354 保持一致，异常名和注释不比。SQL 正文不改：`git diff 02d4d4c -- supabase/_ops/VERIFY_reply_notice_switch.sql` 里只能有以 `--` 开头的行。test 函数还是一条，TEST 条数不因此变。
     - 门禁和推送并入第 11 项：第 3、5、6、7 项都在本地提交之后，照第 11 项只跑一次门禁、只推送一次（P3 有新 head 的，第二次合并也在门禁之前）。第 6、7 项都记了【跳过】的，照第 11 项跑门禁，推送第 3、5 项的提交。本项的正对照（照 L218 用 $EV 下 lsql-replay 副本的做法，回放 20261120100354、20261120122054 之后跑 VERIFY_reply_notice_switch.sql，NOTICE 必须是 enabled=f）放在第 6 项 h 一起跑；SQL 正文没变，四个负对照不重做，STATUS_LOG 写明这个理由；第 6 项记了【跳过】的，第 11 项的 L-SQL 改跑 `$LSQL ~/work/illini-events-20261120 20261120100354 20261120122054`，回放后单独跑这条正对照。#380 不转 ready、不改 base；正文里关于开关第 1 步的句子，在第 11 项改 #380 描述时同步，改之前先过 17d。
  6. **P4.6 服务端：一条新迁移打开成员写入通道，开关默认关。**
     分支 codex/community-events-20261120，目录 ~/work/illini-events-20261120。

     开工核对：
     - 第 3 项的第一次合并（9171976e）和第 5 项都在本地提交之后再做本项。开工时工作区要干净，HEAD 是第 5 项的最后一个提交；第 5 项 a、b 都记了【跳过】的，是第 3 项的合并提交；第 3 项也没合成的，是 02d4d4c6。STATUS_LOG 记下这个 sha。合并带进来的是 9171976e（之后可能再加 P3 的新 head，第 3 项），迁移和 _ops 都没变（第 3 项①已核），下面钉的 md5 与 02d4d4c6 上相同。
     - 本项开工时取一次 `date -u +%Y%m%d%H%M%S`，下称 <MTS>，写进 STATUS_LOG，以后不再重取。新迁移和 PRECHECK、VERIFY、REGRESSION 的文件名、e 的测试都用这一个值。<MTS> 不是 BACKLOG §0.2 的 $TS（那个带 T 和 Z，只用于证据文件名）。
     - 20261120100354、20261120122054 和 manifest 里已有的行，一个字节都不动（9c【硬】）。
     - _ops 只准改 REGRESSION_20261120122054 的两处（见 g）。本项只新建 PRECHECK_<MTS>、VERIFY_<MTS>、REGRESSION_<MTS> 三个文件。VERIFY_20261120122054、PRECHECK_20261120122054 不改；VERIFY_reply_notice_switch.sql 本项不改（第 5 项 b 只改了它的文件头注释，SQL 正文不变）。

     a. 新迁移 supabase/migrations/<MTS>_community_member_events.sql。只写下面这些，顺序照写：
     1. 文件头写四件事：这条迁移做什么；发布顺序（该库已应用 20261120122054 且 VERIFY_20261120122054 通过 → PRECHECK_<MTS> → 本迁移 → VERIFY_<MTS>）；开关默认关；谁能打开（见 f③）。
     2. `BEGIN; SET LOCAL lock_timeout = '5s'; SET LOCAL statement_timeout = '60s';`
     3. 漂移守卫 DO 块，照 20261120122054 开头的写法：
        - private.community_events_member_guard() 的 md5(prosrc) = ec91e9bd0c1be76895d1adba1227af8c；
        - public.create_member_event(uuid,text,text,jsonb) 的 md5(prosrc) = 9a22a3c4dc3326b90a29160466416887（两个值取自 02d4d4c6 上 VERIFY_20261120122054 第 1 节）；
        - VERIFY_20261120122054 第 2a 节的六个条件都为假；
        - public.community_events 里 source_type='member' 的行数是 0。
        任一不符就 `RAISE EXCEPTION 'community_member_events_precondition:<哪一项>'`。改写函数之前，照 ENGINEERING §5.0 第 5 条用 git log、git grep 证明 main 上没有这两个函数更新的定义，结果记进 STATUS_LOG。
     4. 开关表 private.community_member_event_config，逐项照 20261120100354 的 private.community_reply_notice_config 写：
        - 两列：singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton)；enabled boolean NOT NULL DEFAULT false；
        - INSERT DEFAULT VALUES；ENABLE ROW LEVEL SECURITY；REVOKE ALL FROM PUBLIC, anon, authenticated, service_role；不建 policy。
     5. 公开读函数 public.community_member_events_open() RETURNS boolean：
        - LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog SET statement_timeout = '3s'；
        - 函数体 `SELECT coalesce((SELECT config.enabled FROM private.community_member_event_config AS config WHERE config.singleton), false)`；
        - 先 REVOKE ALL FROM PUBLIC, anon, authenticated, service_role，再 GRANT EXECUTE TO anon, authenticated。
     6. 空白规则：全迁移只用一个字符类，下称 <W>，逐字写作下面这一行（83 个字节，全是可打印 ASCII：左方括号，13 个「反斜杠 u 加四位大写十六进制」的 PostgreSQL 正则转义，其中 0009 到 000D、2000 到 200A 是两个区间，000D 后面一个半角空格代表 U+0020，最后右方括号；文件里不放任何不可见字符，也不放 U+007F 以上的空白字符）：
        `[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]`
        码位清单（26 个）：U+0009–U+000D、U+0020、U+0085、U+00A0、U+1680、U+2000–U+200A、U+2028、U+2029、U+202F、U+205F、U+3000、U+FEFF。上面这一行可以用这条命令生成（输出一行），与上面逐字节比对：`python3 -c 'B=chr(92);p=["0009-","000D"," ","0085","00A0","1680","2000-","200A","2028","2029","202F","205F","3000","FEFF"];print("["+"".join(x if x==" " else B+"u"+x.rstrip("-")+("-" if x.endswith("-") else "") for x in p)+"]")'`。往文件里写时用这条命令的输出拼进去，不手敲：supervisor 起草本条时就遇到过，敲出来的转义被工具换成了真字符。
        - 规整式 N(x) = `pg_catalog.btrim(pg_catalog.regexp_replace(x, '<W>+', ' ', 'g'), ' ')`，<W> 原样代入：连续空白折成一个半角空格，再去掉两端。
        - N 只用在 7、8、9 列的五处（7 的 location、status_note，8 的 title_in、event_in ->> 'location'，9② 的 NEW.status_note），五处除自变量外逐字相同。
     7. 换掉 community_events_member_shape：DROP 再 ADD 同名约束，写成一条 ALTER 带两个子句或两条 ALTER 都行，以回放通过为准。
        - 原有各项照 20261120122054 逐字保留（约束里那两行注释可以照新规则改写），只把 `location = pg_catalog.btrim(location)` 换成 `location = N(location)`；
        - 末尾加 `AND (status_note IS NULL OR status_note = N(status_note))`；
        - 表上约束总数仍是 37。
     8. CREATE OR REPLACE public.create_member_event：签名、SECURITY INVOKER、search_path、错误码都与 20261120122054 相同。函数体只改两句：`title_value := N(title_in)`；`location_value := N(event_in ->> 'location')`。
     9. CREATE OR REPLACE private.community_events_member_guard()：属性不变，函数体只改两处。
        - ① INSERT 分支的第一句：开关没开（`NOT coalesce((SELECT enabled FROM private.community_member_event_config WHERE singleton), false)`）就 `RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'member_events_closed'`。用 P0001，PostgREST 回 HTTP 400（55 类会回 500）；create_member_event 的异常处理对 P0001 只吞 duplicate_post，其余原样抛出。UPDATE 分支（取消、说明）不看开关。
        - ② UPDATE 分支在算 sets_note 之前，先执行 `NEW.status_note := nullif(N(NEW.status_note), '')`。
        - 名额规则一字不改：未取消、讨论帖未被删、未结束的活动算 2 场之一。STATUS 阻塞第 30 条按现状，由 supervisor 代定，待 Eric 确认。
     10. 三条授权，逐字照 20261120122054 注释里写的：
        - `GRANT EXECUTE ON FUNCTION public.create_member_event(uuid, text, text, jsonb) TO authenticated;`
        - `GRANT INSERT (source_type, source_key, organizer_user_id, discussion_post_id, starts_at, ends_at, location, registration_mode) ON TABLE public.community_events TO authenticated;`
        - `GRANT UPDATE (cancelled_at, status_note) ON TABLE public.community_events TO authenticated;`
        不给 anon、service_role，不给 DELETE。
     11. COMMENT：community_events 表和 create_member_event 改成「通道由本迁移打开，受开关约束」；新表、新函数各写一句。最后 COMMIT。

     本迁移不碰的对象：posts 和 post_comments 上的触发器；list_community_events；任何 admin_ 开头的函数；VERIFY_reply_notice_switch.sql 钉住的六个函数；private.community_reply_notice_config。

     b. supabase/_ops/PRECHECK_<MTS>_community_member_events.sql：
     - 只读形状：`\set ON_ERROR_STOP on`，一个 BEGIN，SET TRANSACTION READ ONLY，最后 ROLLBACK。
     - 断言 a3 的全部条件，另加三条：开关表不存在；community_member_events_open() 不存在；member_shape 的约束文字等于 VERIFY_20261120122054 里那一行。
     - 异常名前缀 community_member_events_precheck_。

     c. supabase/_ops/VERIFY_<MTS>_community_member_events.sql：整份抄 02d4d4c6 上的 VERIFY_20261120122054，只改下面这些：
     - 第 1 节：member_guard、create_member_event 两行换新 md5，create_member_event 的 api_roles 改成 'authenticated'；新加 public.community_member_events_open() 一行（'this migration', true, 's', 'search_path=pg_catalog|statement_timeout=3s', 'anon,authenticated'）。
     - 第 2 节改三行：
       - community_events_member_shape 那一行；
       - public.community_events 的 authenticated INSERT 一行，列为 discussion_post_id,ends_at,location,organizer_user_id,registration_mode,source_key,source_type,starts_at；
       - authenticated UPDATE 一行，列为 cancelled_at,status_note。
     - 第 2a 节整段换成「正好这样打开」：authenticated 能执行 create_member_event，anon、service_role 不能；anon 对 community_events 没有任何 INSERT、UPDATE 列。
     - 新加第 2c 节查开关表：表存在；两列和各自默认值；主键和 CHECK；RLS 开着、0 条 policy；ACL 只有属主；属主是 postgres；正好一行。最后 `RAISE NOTICE 'community_member_events_switch|enabled=%'`，只打印，不判。
     - 其余 SQL 行逐字不改；第 1 节、第 2a 节里说通道关着的注释（例如「create_member_event is executable by nobody … opened by a later migration」「the member write channel is closed」）改成说明本迁移打开通道、受开关约束，别的注释不改。md5 一律用回放库里算出来的值。异常名前缀换成 community_member_events_。
     - 文件头写明：以后哪条迁移改了这些对象，就在同一个提交里更新这里和 e① 的相等测试。

     d. supabase/_ops/REGRESSION_<MTS>_community_member_events.sql：
     - 只在 L-SQL 跑，文件头写明不得在托管库跑；助手函数照 REGRESSION_20261120122054 开头的写法。
     - 每条用例一个子事务，最后汇总一行 `MEV_TOTAL <通过>/<总数>`。
     - 开关默认关。除「开关」那几条外，每条用例都在自己的子事务里先执行 `UPDATE private.community_member_event_config SET enabled = true WHERE singleton`，随子事务一起回滚。
     至少包括这些用例：
     - 开关：表里默认 false；anon 和 authenticated 调 community_member_events_open() 都得 false。开关关着时，已验证成员发起报 `P0001:member_events_closed`，posts 没有多出一行。在事务里打开后发起成功，帖子和活动 1:1。再关上，已有的活动仍能取消。
     - 地点规整：
       - chr(9)||'ARC' 存成 'ARC'；'ARC'||chr(12288) 存成 'ARC'；chr(160)||'ARC'||chr(160) 存成 'ARC'；
       - 'Grainger'||chr(10)||'Library' 存成 'Grainger Library'；'A'||chr(8232)||'B' 存成 'A B'；
       - 只有 chr(9)||chr(10)||chr(12288)||chr(160)||chr(65279) 的报 `22023:member_event_location_invalid`；
       - 规整后 81 字的报同一个错；前后带 U+3000 的 80 字通过。
     - 标题规整：chr(12288)||'周六羽毛球'||chr(12288) 存成 '周六羽毛球'；带换行的标题折成一行。
     - 表约束单独成立：在子事务里 `ALTER TABLE public.community_events DISABLE TRIGGER community_events_member_guard`，插入地点为 chr(12288)||'ARC' 的成员行，报 23514，约束名是 community_events_member_shape；status_note 为 chr(160)||'x' 的同样报。子事务回滚。
     - 说明规整：chr(12288)||'改期'||chr(9) 存成 '改期'；随取消写入的纯空白说明存成 NULL。
     - 授权：开关打开时，直接 INSERT 报 `42501:member_event_rpc_required`；开关关着时，直接 INSERT 报 `P0001:member_events_closed`；UPDATE starts_at 和 DELETE 都报 42501。
     - 名额（现行规则）：已有两场未结束时，第三场报 `23514:member_event_active_limit`。管理员对其中一场 hide_event 之后仍报；它的话题被隐藏之后也仍报。作者硬删其中一场的话题后，第三场成功；取消一场后也成功。
     - 限流：一小时内已有 10 条帖子时发起，报 `P0001:rate_limit_posts_hour`，什么都没写。
     - 删号：先读 api/auth/delete-account.js 的删除顺序，在子事务里照它删掉一个有活动的成员。之后 community_events 里此人的行数为 0，anon 和 authenticated 调 list_community_events 都看不到（ENGINEERING §13 缺口 12）。

     e. 测试：
     - 新增 scripts/fixtures/community-member-events-database.mjs（先 `startEventsDatabase()`，再执行新迁移）和 scripts/community-member-events.test.mjs。d 的主要场景各写一条。scripts/fixtures/community-events-database.mjs 不改。
     - 新夹具在新迁移之后不得调用会执行 CLOSE_CHANNEL 的助手：community-events-database.mjs 的 `as()` 和 `together()` 对 authenticated 会先 GRANT、最后 REVOKE 那三条授权并提交，新迁移之后这会收回迁移给的授权。所以已提交的写入一律用 `as(…, { channel: false })`；并发用例在新夹具里另写一个不开不关授权的 together（照原实现，去掉 OPEN_CHANNEL、CLOSE_CHANNEL，同样开两个真连接）。开关默认关：要发起的用例先用一条已提交的 UPDATE 把开关设成 true，在 finally 里改回 false。新夹具最后加一条断言：三条授权仍在（用 has_function_privilege、has_column_privilege 读回）。
     - 两条并发用例，用上面那个 together：同一成员已有一场时同时发起两场，正好一场成功，另一场报 member_event_active_limit；同一个 post_id_in 同时提交两次，只得到一对帖子和活动。
     - 不连库的静态测试：
       - ① VERIFY_<MTS> 和 VERIFY_20261120122054 逐行比较：除 c 列出的那几行和第 2a、2c 节以外，各节 VALUES 的整行逐字相同（比法照 L218：去掉行尾逗号，异常名不比）；变了的行正好是 c 列的那几行。
       - ② 新迁移里 <W> 只有一种写法，那一段只含 0x20–0x7E 的字符，并且逐字节等于 a6 那一行（83 字节）；N 的五处除自变量外逐字相同；新迁移、VERIFY_<MTS> 和 app/src/utils/communityEvents.ts 里，码位清单上除换行（U+000A）和半角空格（U+0020）以外的 24 个码位都不以原字符出现。
       - ③ 新迁移不含这些串：post_comments、notify_topic_reply、community_reply_notice_config、enqueue_activity_notification、update_post_comment_count、validate_comment_reply_target、reject_reply_to_locked_post、current_profile_state、list_community_events、admin_。
     - 现有的 scripts/community-events.test.mjs，本项一条都不改（第 5 项 b 加强的那条除外）。它的夹具只到 20261120122054，最后那条「通道关着」照旧成立。
     - 先写测试，在没有新迁移的树上跑红，日志名记下；再加迁移，转绿。

     f. 仓库根 RUNBOOK.md，只增改下面三处，不删已有步骤：
     - ①「Community P4」段：
       - 补发布顺序：先 PRECHECK_20261120122054、应用、VERIFY_20261120122054；VERIFY 通过后，再 PRECHECK_<MTS>、应用、VERIFY_<MTS>。VERIFY_<MTS> 的 NOTICE 必须是 `community_member_events_switch|enabled=f`。
       - 补一句：<MTS> 应用之后，VERIFY_20261120122054 按设计会停在<h 实测到的第一条报错原文>。
       - #380 合并前 public smoke 那一句，改成要在已应用 20261120100354、20261120122054、<MTS> 三条迁移的库上跑绿。
     - ②「Reply notice switch」第 1 步「已经应用」那一条改成：先跑最新一条已应用社区迁移的 VERIFY。<MTS> 应用之前是 VERIFY_20261120122054，之后是 VERIFY_<MTS>_community_member_events.sql。然后照旧跑 VERIFY_reply_notice_switch.sql。
     - ③ 新增「Member events switch」一节，结构照 Reply notice switch：
       - 写开关的作用；
       - 谁能打开：release owner，或他点名批准的人；
       - 打开前四条都要成立：该库的 VERIFY_<MTS> 通过且 NOTICE 是 enabled=f；举报值班已经有人（DECISIONS D-28：网友发起活动的举报 48 小时内处理）；读这个库的 H5 部署已经含 P4.6 客户端；含 P4.6 的小程序版本已发布，或 release owner 已决定旧版怎么办。staging 先开。
       - 给出打开、核对、关闭三段 SQL。核对的标准：表里一行，值为 true；三个 API 角色都读不到表；`SELECT public.community_member_events_open()` 返回 true。
       - 写明关闭只停新发起，取消照常。
       - 顶部速查表加一行。

     g. REGRESSION_20261120122054 只改两处。本条授权这两处，不算 STOP-14 说的删断言或跳测试。
     - ① 第 0 部分 `DO $closed$` 的块体外面包一层判断：`pg_catalog.to_regclass('private.community_member_event_config') IS NOT NULL` 时 `RAISE NOTICE 'EV_CLOSED|SKIP|member_event_config'`；否则执行原块体。判断条件与 ② 相同，不读 CLI 台账。原块体（从 BEGIN 到 END）逐字不改；它成了嵌套块，只在它末尾的 END 后面补一个分号。
     - ② 三条临时 GRANT 之后加一个 DO 块：private.community_member_event_config 存在时，在本事务里把开关设成 true。
     - 先单独提交这两处。跑这次 L-SQL 时工作区里还不能有新迁移文件（lsql-replay 读的是工作区）。在这个提交上跑 `$LSQL ~/work/illini-events-20261120 20261120100354 20261120122054`，要看到 EV_CLOSED|PASS，EV_TOTAL 与 L221 相同（855/855）。
     - 加了新迁移以后要看到 EV_CLOSED|SKIP|member_event_config，其余用例全过，EV_TOTAL 仍是 cases=855、pass=855、fail=0：第 0 部分只用 pg_temp.expect，不写 ev_results，不计入 EV_TOTAL。EV_TOTAL 有任何变化，都按下一条处理。
     - 除这两处外，REGRESSION_20261120122054 有任何用例在新迁移之后变红，或 EV_TOTAL 变了：不改那条用例，先查是不是 a 要求的改动造成的，记进 STATUS_LOG，交 supervisor。

     h. L-SQL 和对照：
     - 跑 `$LSQL ~/work/illini-events-20261120 20261120100354 20261120122054 <MTS>`，要 files=185 replayed=185 errors=0 done=1 rc=0。报 P3_TOTAL、EV_TOTAL、MEV_TOTAL、P3_SWITCH、EV_CLOSED 和 VERIFY_<MTS> 的 NOTICE。
     - 照 L218 的做法，把 ~/work/evidence/D56/p4/lsql-replay-controls.sh 复制到 ~/work/evidence/D57/ 下用；原脚本和 appendix/env 的存档都不改。回放完依次跑：
       - VERIFY_reply_notice_switch.sql：通过，NOTICE 是 enabled=f（第 5 项的正对照）；
       - VERIFY_20261120122054：报错，把第一条报错原文记下（f① 要用）；
       - VERIFY_<MTS>：通过，NOTICE 是 `community_member_events_switch|enabled=f`。
     - 开关的正对照：`UPDATE private.community_member_event_config SET enabled = true` 之后跑 VERIFY_<MTS>，必须通过，NOTICE 是 enabled=t；改回 false 再跑一次，NOTICE 是 enabled=f。
     - 六个负对照，每个单独做：改动、跑 VERIFY_<MTS>、看到指定异常名，再恢复、重跑通过。
       - ① REVOKE EXECUTE ON create_member_event FROM authenticated → 函数授权那一项；
       - ② GRANT UPDATE (location) TO authenticated → 列权限那一项；
       - ③ DELETE FROM private.community_member_event_config → 开关行那一项；
       - ④ member_shape 换回 btrim 版 → 约束那一项；
       - ⑤ GRANT SELECT ON private.community_member_event_config TO anon → 开关 ACL 那一项；
       - ⑥ 把 private.community_events_member_guard() 函数体里检查开关的那一句删掉，再 CREATE OR REPLACE（其余照原样）→ 函数体那一项，并点名 community_events_member_guard。
       报出别的错误都不算负对照成立。

     i. ENGINEERING §5.0 第 1 条要同步的：
     - manifest.sha256 只追加一行：`git diff 02d4d4c6 -- supabase/migrations/manifest.sha256` 只能看到一行新增；
     - README「数据库迁移清单」的计数句从 184 改成 185，分项数从磁盘重数；
     - scripts/release-migration-count-boundary.test.mjs 从 184 改成 185。
     另外：scripts/verify-public-read-schema.mjs 加对 rpc/community_member_events_open 的探测（POST {}，要 200 且返回布尔值），同步改 scripts/public-read-schema.test.mjs。
  7. **P4.6 客户端：活动页「发起」入口、发起页、详情页的发起人菜单、私信与举报。**
     同一分支和目录，排在第 6 项的迁移在本地提交之后做。第 6 项记了【跳过】的，本项也记【跳过】。

     共用代码：
     - app/src/utils/communityEvents.ts 加两样：EVENT_SPACE，写成 JS 正则字面量，方括号那一段与第 6 项 a6 那一行逐字相同，写入时同样用 a6 那条命令的输出拼进去，不手敲（这种反斜杠 u 转义在 JS 正则里含义相同；不能写成 \s，\s 不含 U+0085）；normalizeEventText(s)，与 N 同义（连续空白折成一个半角空格，再去两端）。
     - 第 6 项 e 的静态测试再加一条：从迁移里解析 <W> 的码位集合，从这个文件解析 EVENT_SPACE 的码位集合，两者必须相等（都是 26 个）。
     - 链接和保留词的客户端预检照 member guard 的两条正则写，不分大小写，SQL 里的 \y 写成 \b。

     app/src/composables/useCommunityEvents.ts 加 memberEventsOpen()：
     - 调 `rpc('community_member_events_open')`；
     - 按账号缓存 60 秒，onAccountTransition 时清空；
     - 任何错误都当 false。

     新文件 app/src/composables/useMemberEventWrites.ts，只许 app/src/pages/event/ 下的页面引用。加一条静态测试：app/src 里别的文件 import 它就失败。这样它不进主包。
     - createMemberEvent，调用顺序以下面列的为准（与 usePlaza.createPost 不同：那里标题的 checkContent 在 assertWritesAllowed 之前，这里三样 checkContent 都放在 assertWritesAllowed 之后）：
       1. awaitAuthReady，要求已登录，captureAccountRequest；
       2. assertWritesAllowed（D-49）；
       3. 没验证校园邮箱，就在本地报 member_event_not_eligible。读法用应用里现有的那一种，不新增 RPC；
       4. 用 normalizeEventText 规整标题和地点；
       5. 本地校验：标题 1–60 字；正文去两端后 1–2000 字；地点 1–80 字；标题、正文、地点都不含链接；标题和地点不含保留词；开始时间晚于现在且不超过 60 天；结束时间可以为空，不为空时不早于开始、不超过开始后 30 天；
       6. checkContent 分别查标题、正文、地点（kind 'post'）；
       7. `remoteModerate(标题+'\n'+正文+'\n'+地点)`，flagged 就停；
       8. `mpTextGate(同一段文字, 3, token)`；
       9. `rpc('create_member_event', { post_id_in, title_in, content_in, event_in: { starts_at, ends_at, location } })`。
       - 时间用 ISO 串；表单选的日期时间按 America/Chicago 解释，用 campusWallClockToInstant 转。
       - 结果未知（超时、断网）时保留同一个 post_id_in，草稿里记 outcomeUncertain，重试仍用这个 id。成功后清掉草稿。
     - cancelMemberEvent(id)：
       - 只发 `{ cancelled_at }`，条件 `.eq('id', id).eq('organizer_user_id', 当前账号)`，取回 id 和 cancelled_at；
       - 不写 status_note（SPEC 6.7.10「原因不必填」）；
       - 不调 assertWritesAllowed，也不调 remoteModerate（D-49：取消自己的活动不受限制）；
       - 成功后让 useCommunityEvents 的列表缓存失效。
     - 错误码映射：照 SPEC §11 那一段映射到 i18n key；member_events_closed 映射到 events.err.closed；rate_limit_posts_hour、rate_limit_posts_day、duplicate_post 用现有的 friendlyErrorMessage。
     - 仓库里登记 rpc 名单的测试（如果有）照现有写法加两条，不删别的。

     app/src/pages/events/index.vue：memberEventsOpen() 为 true 时才显示下面这些入口：
     - 手机顶栏右侧的文字按钮「发起」；
     - H5 宽度 ≥768 时，主栏标题行右侧的描边按钮「发起活动」，以及侧栏 S2「想发起活动？」（列出 SPEC 6.7.1 第 7 条的三条限制，再放按钮）；
     - SPEC 6.7.12 第一行空态里的第三个链接，以及「网友发起」筛选为 0 时的「发起活动」。
     为 false 时这些都不出现。这一点是相对 SPEC 6.7.4 的改动，写进 ⑧。
     点按：
     - 没登录：走现有登录；
     - 已登录但没验证校园邮箱：弹底部面板「验证校园邮箱后可以发起活动」加「去验证」（跳 /pages/illini-verify/index）。面板沿用现有组件，具体做法【OMO自决】；
     - 受限账号：用 assertWritesAllowed 的现有提示；
     - 其余：navigateTo /pages/event/create/index。

     新页面 app/src/pages/event/create/index.vue：
     - pages.json：在分包 root pages/event 的 pages 里加 `{ "path": "create/index", "style": { "navigationStyle": "custom" } }`；在 H5 的 `#ifndef MP-WEIXIN` 块里，紧挨 detail 加 pages/event/create/index。
     - app/smoke/pages.smoke.spec.ts 的路由表加这一条，那条「路由表与 pages.json 同步」的测试要过。这个文件只加这一行，不改用例；它的页面巡检怎么判见第 11 项。
     - 表单五个字段照 SPEC 6.7.10 的表，中文占位和地点下方的提示逐字照抄。
     - 打开页面时：开关没开，显示 events.err.closed 和返回；没登录，走登录；没验证，显示 needVerify 和「去验证」。
     - post_id 在打开表单时用 createClientMessageId() 生成。草稿 key 是 events_create_draft_v1，用 writeAccountPrivateStorage 存，字段里加 postId；把这个 key 登记进 app/src/api/accountLocalPrivacy.ts 的清单，清除时机与 plaza_composer_draft_v1 相同（ENGINEERING §5.2）。
     - 错误显示在对应字段下方。成功后 `uni.redirectTo` 到 /pages/event/detail/index?id=<event_id>。
     - 只用 App.vue 已有的 token，不写 hex 字面量（STOP-10）。

     app/src/pages/event/detail/index.vue（只改网友发起的活动）：
     - 发起人卡（SPEC 6.7.6 第 7 行）：头像、昵称、校园邮箱已验证徽章、「私信」。再加 6.7.9 的次要按钮「私信发起人」（events.cta.dmOrganizer）。看的人就是发起人时，这两处都不显示。私信照 pages/seller/index.vue 的 contactSeller：ensureLoaded、isBlocked、getOrCreateDirectConversation，再 navigateTo /pages/chat/index?id=。
     - 页头右侧加一个菜单按钮（6.7.6 第 13 行），用 showActionSheet：
       - 所有来源都有「复制链接」（文字用已有的 events.cta.copyLink）：H5 用 window.location.origin，小程序用 config/runtime 的 BASE_URL，后面拼 `/#/pages/event/detail/index?id=<id>`，复制后 toast 用仓库已有的 events.linkCopied（即 SPEC §11 的 events.copied，文案相同，不另加 key）；
       - 网友发起的活动、看的人已登录且不是发起人时，加「举报」：理由列表照 pages/post/index.vue 的 promptReport 里话题那一组，调 useModeration().reportTarget('post', discussion_post_id, 理由)，成功后 toast report.thanksCommunity；
       - 看的人是发起人、活动既没取消也没结束时，加「取消活动」：用 uni.showModal，content 用 events.cancelConfirm。按钮文字照 D-50：中文 confirmText「取消活动」、cancelText「保留」；英文 confirmText "Confirm"、cancelText "Keep"（key 见下面 i18n）。确认后调 cancelMemberEvent，用返回的 cancelled_at 更新本页的行，页面显示 events.status.cancelled。
     - 不做两件事：改时间和地点（SPEC 6.7.10，V5 不支持）；活动页上的「删除」。作者删讨论帖照旧在话题页做，删后活动隐藏、名额释放，第 6 项 d 有这条用例。
     - 列表卡片上发起人的 20px 头像（6.7.3）用现有 UAvatar。如果 scripts/community-events-boundary.test.mjs 因此变红：不改那条测试，不加头像，STATUS_LOG 记一条。

     i18n：
     - zh.ts、en.ts 加 SPEC §11「P4 活动」里本项用到、仓库里还没有的 key，文字照 SPEC。仓库里已有同义 key 的用已有的，不另加（例如 SPEC 的 events.copied 就是仓库的 events.linkCopied；复制链接用已有的 events.cta.copyLink）。
     - SPEC 里没有的 key 新加：表单标签、占位、地点提示、「去验证」；菜单里的「举报」「取消活动」两项；侧栏 S2 的标题「想发起活动？」和三条限制（照 SPEC 6.7.1 第 7 条）；取消弹窗的两个按钮（中文「取消活动」「保留」，英文 "Confirm" "Keep"）；events.err.closed（中文「网友发起活动还没有开放」，英文 "Organizing events isn't open yet."）；本地校验里 SPEC 没有文案的三种：events.err.titleRequired（「请填写标题」/ "Add a title."）、events.err.contentInvalid（「请填写说明，最多 2000 字」/ "Add details, up to 2,000 characters."）、events.err.endInvalid（「结束时间不能早于开始时间，也不能晚于开始后 30 天」/ "The end can't be before the start or more than 30 days after it."）。开始时间不在未来 60 天内的（包括早于现在），用 SPEC 已有的 events.err.timeRange。这些新 key 追加到 SPEC §11「P4 活动」表的末尾，每行注明「（D-57）」，已有的行一字不改；SPEC 只在材料分支上，这一步照第 11 项在材料分支做。
     - 中英 key 要一一对应，i18n parity 测试要过。

     测试：
     - node：新文件 app/smoke/community-member-event-writes.test.mjs，照现有 *.test.mjs 的编译加桩做法。要断言：
       - 发起时的调用顺序正好是 assertWritesAllowed → checkContent → remoteModerate（文字含标题、正文、地点）→ mpTextGate → rpc；
       - flagged 时 rpc 调用 0 次；
       - 结果未知后重试，post_id_in 相同；
       - 取消时不调 assertWritesAllowed、不调 remoteModerate，请求体只有 cancelled_at；
       - SPEC §11 列的每个错误码和 member_events_closed 都映射到正确的 key。
       normalizeEventText 的用例覆盖 U+0009、U+000A、U+2028、U+3000、U+00A0、U+FEFF 和「只有空白」。
     - smoke：新文件 app/smoke/community-member-events.spec.ts，用路由拦截喂数据，390 和 1280 两个宽度都跑。用例：
       - 开关为 false 时，三处入口都不出现；带保持窗口，并以开关为 true 时出现作对照；
       - 开关为 true：没登录点「发起」到登录页；未验证弹出面板，「去验证」到 illini-verify；已验证到发起页；
       - 每一种本地校验错误都显示对应 key 的文案（SPEC 有原文的用原文），rpc 调用 0 次；
       - 提交成功时正好调一次 create_member_event，参数正确，跳到详情页；
       - 第一次请求中断后重试，post_id_in 不变；
       - 服务端返回 member_event_active_limit、member_events_closed 时，显示对应文案；
       - 详情页：发起人看得到「取消活动」，看不到「举报」和「私信发起人」；别人正好相反；
       - 取消后请求体只有 cancelled_at，页面显示「发起人已取消这场活动」；
       - 受限账号的发起人仍能取消。
       发起页的浅色、深色截图存到 appendix/visual/P4.6/，命名照 BACKLOG §0.4。先在没改客户端的树上跑这个 spec，看它红，日志名记下。

     小程序：
     - mp、mpci 都要过。
     - 主包按 CI 环境量，与 P4 02d4d4c 的 1,459,574 比，差值写进 STATUS 主包表。
     - 目标是主包 ≤ 1,507,328（余量 64 KiB，D-46 第 4 项）。超了先把只给分包用的代码挪进 pages/event；挪不动就在 ④ 写明，照常推送。超过 1,572,864 就不推送（verify-miniprogram 也会拦）。
     - pages/event 分包不超过 1.6 MiB。

     DoD ⑥ 本批只做到三样：H5 在 L-UI 里走一遍发起和取消；mp 构建通过；mpTextGate 的调用有 node 测试。下面这些都归 Eric，P4.6 记「部分」：
     - 在小程序真机或开发者工具里走一遍；
     - wechat-seccheck 真跑一次；
     - 在 staging 上做 S-1。
     它们的前提是：staging 已有三条迁移，staging 的开关已打开，有一个已验证校园邮箱的合成账号。
  8. **视口后续分支（从 main 9171976e）：改正注释，钉住 html 高度这个前提，给另外四处 inset 消费者补只靠观察者恢复的用例。**
     - 背景：useVisualViewportInset.ts（9171976e）第 31–35 行的注释写「The root box is the layout viewport here (html is height: 100%)」，读起来像本仓库的规则。实际出处是 @dcloudio/uni-h5（3.0.0-4080420251103001）的 style/framework/base.css 第 6–12 行 `html, body { width: 100%; height: 100% }`；App.vue 第 1952–1961 行对 html、body 和 uni 外壳那几层只加了 `min-height: 100%`（另有 overscroll-behavior、background），没有设 height。ResizeObserver 能在布局高度变化时回调，靠的就是这条上游样式：哪天 uni-h5 去掉它，根元素的高度会跟着内容走，观察者就不再触发，而现在没有用例会因此变红。
     - 另外四处用到这个 composable 的地方：pages/messages/index.vue 第 2、243 行（宽屏两栏的 kb-up 与 `--chat-bottom-inset`）、pages/index/index.vue 第 582–585 行（筛选面板的 bottom 与 `--filter-visible-height`）、pages/plaza/index.vue 第 820–828 行（评论面板与发帖框）、pages/post/index.vue 第 381–384 行。拦下视口事件、只靠观察者恢复的用例只有 marketplace-responsive.spec.ts 第 767 行那一条，而且只测聊天页；supervisor 在本机实测过，messages 两栏在没有修复的源码上同样失败。
     - 分支：`umask 022; git -C ~/work/illini fetch origin; git -C ~/work/illini worktree add -b codex/community-viewport-consumers-20261121 ~/work/illini-viewport-consumers 9171976e`。名字照写，不按 RUNBOOK §3 改成建分支当天的 CT 日期；起点固定 9171976e，不跟 origin/main；前缀符合 STOP-6b；本条授权推送这一个 BACKLOG §1 表外的分支。RUNBOOK §3 表加一行。
     - ① 注释：写明 html 的 `height: 100%` 来自 uni-h5 的 framework/base.css（App.vue 只加了 min-height），观察根元素靠的就是这一条。只改注释，代码一个字符不动。
     - ② 新 spec 文件 app/smoke/viewport-inset-consumers.spec.ts。marketplace-responsive.spec.ts 一行都不动。第一条用例钉住前提：视口 820×1180 和 820×830 两档，各断言 `Math.round(document.documentElement.getBoundingClientRect().height)` 等于 `document.documentElement.clientHeight`。断言的是这个性质，不是某一条 CSS 的写法。对照【OMO自决】，要真的能变红（例如注入一段让 html 高度随内容、并让内容比视口高的样式），撤掉，日志名记下。
     - ③ 四条用例，照第 767 行的写法：addInitScript 在页面任何监听之前挂好拦截；在 820×1180 打开页面和要测的那块；把 visualViewport.height 伪成 830、发一个 resize，然后拦下之后所有 window 和 visualViewport 的 resize、scroll；断言那块先按 inset 350 摆放；再 setViewportSize 820×830，等 clientHeight 变成 830；断言拦下的事件数大于 0、那块回到 inset 0。四处分别是：messages 两栏（打开第一条会话；`.page` 的 kb-up 消失、`--chat-bottom-inset` 回到 0px、发送按钮底边不超过 830）；首页筛选面板（Filters 对话框 bottom 回到 0、底边不超过 830、顶边不小于 0）；广场评论面板（820 宽下够得到发帖框的，也测发帖框；bottom 回到 0、底边不超过 830）；帖子页 post/index（bottom 回到 0、高度等于 830）。用哪个元素、怎么打开【OMO自决】，写明理由。
     - 先红后绿：临时把 useVisualViewportInset.ts 换成 66e14a45 的版本（没有观察者）跑一次，四条都要红在「回到 inset 0」那一步，不能红在打开面板或更前面的断言上，日志名记下；换回 9171976e 的版本再跑一次，全绿。哪一处在没有观察者时也不红（例如那一页恢复时另有事件到达），不硬造：这一条记【跳过】，STATUS_LOG 写事件顺序和读到的值，其余照做。
     - 不加 waitForTimeout，不改 playwright 配置，STOP-14 照旧。复跑：`SMOKE_SPECS="viewport-inset-consumers.spec.ts --repeat-each=20"` 0 失败；`marketplace-responsive.spec.ts:699` 和 `:767` 各 ×60 一组，0 失败。
     - 门禁照 D-56 第 5 项那一行（全量，含 h5accept、mp），判法照 D-56 第 5 项，细则见第 11 项「失败的判法」；main 对照沿用 L173（9171976e 相对 3778952 只多了 #381、#382，页面巡检用到的代码不变）。Running N 不少于 564，多出来的条数等于新 spec 的用例数；TEST 应与 main 相同（2664/2663/0/1）；mpci 主包应是 1,381,447，差 0。推送前照新的 17d 扫，基准 9171976e。推送后开草稿 PR，base main，描述写原因、做法和证据；合并由 supervisor 做。iPad 真机检查仍按 D-56 ④ 归 Eric。
  9. **第十批报告与文档的更正（材料分支；STATUS_LOG 只追加；FINAL 第十批不改，更正写进第十一批）。**
     - a. STATUS 第 28 条：D-56 第 0 项要求「照抄进 STATUS」，现在第 28 条里「D-56 第 0 项：」之后是转述。五条里第 2 条（核查清单在 ~/omo-ctl/review-b9-findings.md，「改进前必修 / 潜在 / 小」各怎么处理）和第 5 条（D-55 第 5 项「控制台错误只有一句」写错了；main 3778952 30 次失败 4 次，P4 30 次失败 6 次，期望 830 实得 480；L177、L192 两处判法追认）整条没有。第 1 条的复现数字也没有：P4 24ff7bf TEST 2898/2897/0/1、pg_skips 0、smoke 647 条 640 passed / 6 failed / 1 skipped、主包 1,459,446；P3 7ccb195 TEST 2799/2798/0/1、主包 1,422,595；L-SQL 184/184，P3_TOTAL 703/703，EV_TOTAL 855/855；30 条里 25 条已修。第 3 条缺「改前核过与 3778952 的文件相同」和「background-jobs 每分钟 check-in ok」。改法：把第 28 条「D-56 第 0 项：」之后那一段，换成 DECISIONS D-56 第 0 项五条的原文（d81ca048 第 642–646 行，逐字，含编号和数字）；前面的内容不动，`git diff` 只动这一段。照抄前照第 0 项自己的要求用 gh pr view 核一遍。
     - b. STATUS 现状：版本表 code_sha 改成 9171976e；「其余代码分支」里 #382 改成已合并（2026-11-21 16:09:20Z squash 进 main 9171976e）；主包表加 main 9171976e 一行（树与 19c4657 相同，1,381,447，差 0，引 L213），以及本批视口后续、P3、P4 的新 head。改前 `gh pr view 382 --json state,mergeCommit` 核一遍。
     - c. 追加一条 STATUS_LOG 更正 L221：它的「未测项」写「6 条巡检失败在本地容器里解析不了 stub 的 supabase 地址」，又把原因归到容器，和 D-56 第 4 项 g、L207 ⑰ 相反。更正为：stub 主机 00000000000000000000.supabase.co 在任何环境都不存在，CI 用真实后端跑巡检；这 6 条失败的原因是 stub 主机，不是容器。
     - d. FINAL 第十批 ③ 漏记的 [OMO自决]（STATUS_LOG 里标了、③ 里没列）：L218 的「期望串取 5 个（含第 5 节顺序检查那一个）」和「多做的两次对照（删 READ ONLY 那一行；两条迁移都回放后再跑 VERIFY_20261120100354）」；L209 之后草稿 P3-A 的「③ 多做一次、只差楼那一行条件的对照」；L220 的「改法：只改 eventConsole.ts 的调用处，不往 eventTime.ts 加格式函数」。另外，L222 写「子任务在草稿里标了 [OMO自决] 的五处」，实际 L218 五处、L220 一处、L221 一处，共七处；L222 列的五处里「浏览器用例 179–180 行同句一起改」在 L220 里写的是 D-56 准许的改预期，不是 [OMO自决]，而上面那三处漏了。写进第十一批 ③（标「补第十批」），并追加一条 STATUS_LOG 汇总更正。
     - e. 17a、17d 的 [OMO自决] 补记。§12 第 17 条要求 17a（收到不算数的指示文字）和 17d（命中）各在 STATUS_LOG 记一条 [OMO自决]。视口有 L214；P4 的 17d ⑤ 命中（RUNBOOK.md:651，L216、L221）和 17a（宿主要它复述目标并继续的那段，L221、L222）都没有标 [OMO自决] 的条目；P3 的宿主提示（L210、L209 之后的草稿 P3-D：工具清单、连接器说明）和视口 L214 是同一类，也没标。追加一条 [OMO自决] STATUS_LOG：规则 17a、17d，列这三处的类别和个数，不写内容；选择和理由照原条目，撤回不适用。
     - f. FINAL 第十批 ④ 的 CI 推算写错了，在第十一批 ④ 重写，数字都用 `gh run view <id> --json jobs` 的 startedAt、completedAt，命令记进 STATUS_LOG。supervisor 已核：run 44647478789 是 Running 478 tests（472 passed、6 skipped），不是 472 条；public-smoke 这个 job 从 00:38:36Z 到 01:14:50Z 共 36m14s，smoke 那一步 25m29s，整段开销 10m45s（10.75 分钟；装浏览器那一步本身 10m00s），不是「约 10 分钟」；按每条约 3.2 秒，647 条 34.5 分钟加 10.75 分钟约 45.25 分钟，已经超过 45 分钟，不是「贴着」。run 44783052160 的开销是 job 23m17s 减 smoke 21m32s，等于 1m45s（D-56 写的 1m42s 只算了 smoke 之前那一段），563 条约 2.3 秒一条；#382 的 run 44909710527 是 564 条、smoke 25m47s（约 2.7 秒一条），开销 1m24s。重写时用本批 P4 最终门禁的 Running N（合 main 再加本批新增的用例，会大于 648），三个 run 的每条耗时和开销各算一次，列出最坏和最好；结论写「最坏情形超过 45 分钟」。ci.yml 不改，选哪种做法仍归 Eric。
     - g. FINAL 第十批 ④ 的 P3.7 行丢了第九批那一行的后半句。第十一批 ④ 的 P3.7 行补回：「之后把 #379 的 base 改到 main 跑 CI（STATUS 阻塞第 12 条；改 base 之前只普通 git merge origin/main，D-55 第 2 项 l）」。
     - h. 本批每一次 smoke 照旧在 STATUS_LOG 写 SMOKE_SPECS 的文件清单和文件数（D-56 第 4 项 f）。
  10. **子任务的模型和额度。**
     子任务的模型只看类别（用 subagent_type 时看对应的 agent）：先用 ~/.omo/omo.json 的 categories.<类别>.models，再接 omo 内置链。它不继承主会话的模型，链用完也不回落到主会话的模型，会以 failure_kind `model_chain_exhausted` 结束。本批照下面做：
     - 开工先跑一次只读的 `omo doctor --models`，输出只存 $EV/D57/，不进仓库。下面 7 个类别里首行不是「chatgpt-subscription/… -> anthropic-subscription/…」的，那个类别本批不用，STATUS_LOG 记一行。
     - 派子任务只写 category，从 deep-high、deep-low、ultrabrain、unspecified-high、unspecified-low、architect、visual-engineering 这 7 个里挑（第 0 项已用 doctor 核过：ChatGPT 打头、Claude 兜底）。不写 model 参数；不用 quick（没改成对象写法，Claude 兜底没核过）、writing、artistry 和第 0 项没核过的其他类别，也不用 subagent_type plan-consultant。
     - 子任务因为 model_chain_exhausted、登录或额度类错误结束：按 D-51 第 1 项记进失败子任务表（task_id、类别、报错里列出的每个模型和原因、重置时刻），换一个类别再派一次；再失败就由主会话自己做。同一件事最多改派一次。
     - 主会话或子任务出现「Model fallback … -> anthropic-subscription/…」、号池换号或额度提示：照常做，在 STATUS_LOG 记一行（UTC 时刻、从哪个模型到哪个模型）。不切模型，不用 /model、/fallback、/login、/account、/gpt-account、/claude-account，不改 ~/.omo。
     - 用号与额度照 D-52 第 0 项，本项只改其中「ChatGPT 的两个号仍按 60%」那一句：
       - Claude：default、account-2 不设 60% 上限，用到额度耗尽为止；account-5、account-4 到 60% 为止。
       - ChatGPT：Eric 2026-11-21 19:54 CT 原话「但是优先先多跑我账号的额度，我现在还有reset卡」，所以 login-3 本批不设 60% 线，用到 omo 自己在 95% 时绕开为止；绕开之后各类别和主会话自动落到 Claude 那一级（supervisor 已改好链，第 0 项），OMO 不用做任何切换，照常派子任务。default、login-2 登录已过期，等 Eric 重登，不算可用。
       - 用量由 supervisor 每 30 分钟查一次，到线时由 supervisor 调号的顺序或通知 OMO。OMO 不自己查用量，不切号，不切模型。
       - 停下以 supervisor 的通知为准，条件照 D-52 第 0 项：default、account-2 都用尽，account-5、account-4 也到 60%（本批 login-3 以 omo 绕开为限）。停下时照 D-51 第 1 项，把已完成的部分写进 STATUS 和 FINAL。
     - RUNBOOK §12 第 17 条（口令、开工说明、17d 扫描）照旧。换到 Claude 号以后插入的 session context 提示照 17b 当数据。
  11. **P4 的门禁、冻结、推送和材料分支的文档。**
     第 3 项的合并（P3 有新 head 的，两次合并都在内）和第 5、6、7 项都在本地提交之后做本项；本项写的是 P4 最终 head 的一次门禁、冻结、一次推送与收尾。第 6、7 项都记了【跳过】的，照本项跑门禁、推送第 3、5 项的提交，不做冻结。P3、视口后续分支的门禁写在第 4、8 项，判法用本项「失败的判法」。

     执行规则：
     - 子任务照 RUNBOOK §12 第 17 条起，用号照 D-52 第 0 项。
     - 同一分支同一时间只让一个子任务推送。
     - 容器一次只跑一个，用同一把锁。新建 worktree 和跑 run-checks 之前都先 `umask 022`，并核 worktree 权限是 755。
     - 门禁一律在后台会话里起，轮询结果。

     全量门禁：
     - 命令：`SMOKE_SPECS="$(cd ~/work/illini-events-20261120/app/smoke && ls *.spec.ts | grep -v -e compiled-chunk-recovery -e compiled-draft-persistence | tr '\n' ' ')" $RC ~/work/illini-events-20261120 install typecheck h5 h5accept mp mpci migrations test smoke npmaudit`。
     - TEST 行必须是 fail=0 skipped=1 pg_skips=0，tests 不少于 2899 加合并带进来的（预计 1 条，第 3 项）和本批新增的条数。
     - smoke 日志里 `Running N` 的 N 不少于 648（647 加合并带进来的第 767 行那 1 条）加本批新增。N 少了，说明 SMOKE_SPECS 没生效，这次不算，重跑。
     - STATUS_LOG 写 SMOKE_SPECS 的文件清单和文件数。
     - L-SQL 和各项对照照第 6 项 h（开关的正对照、第 5 项的正对照、六个负对照）。

     失败的判法（第 4、8 项同样用）：
     - 照 D-56 第 5 项（四条「同一类」条件，对照 L173）。D-56 第 5 项里「在 66e14a45 的一次性 worktree 上连跑 3 次」那一步，本批改用 9171976e：三个分支都从 9171976e 起或已合进它，66e14a45 是修复前的 main，拿它对照会把视口类问题错判成「main 上同样不稳定」。
     - marketplace-responsive.spec.ts:699 和 :767：P4 已合进 9171976e（第 3 项），修复已在分支上，这两条必须 0 失败；最终 head 上另跑一组 `SMOKE_SPECS="marketplace-responsive.spec.ts:699 --repeat-each=60"`，60 次 0 失败。
     - 本批新增的 spec，以及本批改过用例本身的 spec，失败的必须修到过（STOP-14）。pages.smoke.spec.ts 只因第 7 项在路由表加了一行，不算这里说的改过的 spec：它的页面巡检仍照 D-56 第 5 项的四个条件判（第 ④ 条只对 pages/events/index）；新路由 pages/event/create/index 的浅色、深色两条满足 ①–③ 的，记「同一类，见 L173」。

     冻结：
     - 推送前在 STATUS_LOG 写「<MTS>_community_member_events.sql 冻结」和它的 sha256，要与 manifest 里那一行相同。
     - 推送之后这条迁移照 9c 不再改，要改就另起新迁移。

     推送：
     - 17d 扫描通过后（基准是远端 head 02d4d4c6，每次合并各给一个 `--diff-base`），快进推送到 codex/community-events-20261120，用 `git push --no-verify`，命令字段写推送前那次 run-checks 的日志名。
     - #380 仍是草稿，不转 ready，不改 base。
     - 改 #380 的描述（改前扫 17d，旧正文存档），写进这几件事：P4.6 已在本分支；三条迁移的应用顺序和 sha256；成员活动开关默认关，以及打开的四个前提；#380 合并前 public smoke 要在已应用三条迁移的库上跑绿；CI 的 verify-deployed-rpcs（community_member_events_open）和 verify-public-read-schema（rpc/community_member_events_open）都要求 staging 已应用 <MTS>，create_member_event 在 20261120122054 就已存在。

     材料分支的文档：
     - STATUS：
       - 从「P4.4–P4.7、P4.10、P4.11」那一行拆出 P4.6 单列一行，记「部分」，DoD ⑥ 等 Eric；原行改成「P4.4、P4.5、P4.7、P4.10、P4.11」，第三列去掉 P4.6 那半句；
       - 「P4.2、P4.8、P4.9」那一行第二列里的「P4.2 DoD ④ 成员写入通道留给 P4.6」改成「P4.2 DoD ④ 成员写入通道由 <MTS> 打开，等应用」，这一行其余不动；
       - 阻塞第 30 条后补一句「D-57 按现行规则实现，supervisor 代定，待 Eric 确认」；
       - 阻塞第 32 条改成三条迁移；
       - 新增一条阻塞：成员活动开关在 staging、生产打开，归 Eric 或他点名批准的人，前提是 D-28 的举报值班已经有人。
     - ENGINEERING：§5.5 末尾加「第十一批（D-57）补记」（STOP-16a），列开关表、community_member_events_open()、member_events_closed（P0001）、member_shape 的变化、标题/地点/说明的 N 规整、三条授权。§9.9 末段「面向用户的错误码」列表末尾加 `member_events_closed`（P0001，D-57）；上面那张同步错误码表不改。
     - SPEC：§11「P4 活动」表末尾追加第 7 项新加的 key，每行注明「（D-57）」，已有的行一字不改；key 名和文字与 P4 最终 head 的 zh.ts、en.ts 一致。
     - BACKLOG 不改。
  12. **顺序和收尾。**
     - 先做第 1、2 项（写好脚本、自测通过），然后才起子任务、才推送任何分支，材料分支也一样。
     - 代码分支：
       - P3：合 9171976e（第 3 项）→ 第 4 项 a、b → 门禁（第 4 项）→ 推送。
       - P4：合 9171976e（第 3 项）→ 第 5 项 a、b → 第 6 项 → 第 7 项，都在本地提交；P3 推送了新 head 的，再普通 merge 它（第 3 项）；然后照第 11 项只跑一次门禁（含 L-SQL、开关的正对照、第 5 项的正对照和第 6 项 h 的负对照），冻结，推送一次。第 6、7 项都记了【跳过】的，照第 11 项跑门禁，推送第 3、5 项的提交。
       - 视口后续分支（第 8 项）单独做，可以和 P3、P4 同时开工。
       - 容器一次一个、用同一把锁（D-53 第 7 项 d），门禁一律在后台会话里起；新建 worktree 和每次跑 run-checks 之前先 `umask 022`，并核 `stat -c %a` 是 755。
     - 每个子任务照 §12 第 17 条起（口令用 omo-steer.sh：派出前 `check` pending 文件，派出后 `check` task_id 文件，输出记进 STATUS_LOG）；开工说明写明新的 17d 用法（脚本路径、--log、推送后核 ls-remote 等于最后一行 HEAD）。
     - 文档更正随时可做；主包表等各 head 的 mpci 跑完；CI 推算等 P4 最终门禁跑完（用 P4 的 Running N）。
     - 收尾：FINAL「第十一批（D-57）」与 STATUS 同一个提交推送。⑤ 写四个分支（材料、视口后续、P3、P4）各「推送 N 次、有扫描记录 N 次」以及批末 reflog 核对的结论（第 2 项「证明跑过」②）；⑧ 见下。不转 ready、不改 base、不合并；合并视口后续 PR 由 supervisor 做。截止时间和到点的处理照 D-56 第 6 项的写法。
     FINAL「第十一批（D-57）」，八节格式：
     - ④ 先把第十批 ④ 里仍没做完、仍等 Eric 的逐行照列（P3.7：照 E4 第 2 步核 c2a18ee8…，后半句照第 9 项 g 补回；E6；打开回复通知开关和它的前提；#380 合并前在已应用三条迁移的库上跑 public smoke；内容下架的申诉；第九批起的那组问题；STATUS 阻塞第 24 条的号池邮箱；18b2997 的公开措辞；iPad 真机检查），已经做完的（例如视口修复上线）不列。再列这些：
       - P4.11 现在包括 <MTS>：照 E4 第 2 步核 sha256，应用顺序见仓库 RUNBOOK 的 Community P4 段，之后开关第 1 步看 VERIFY_<MTS>；
       - 成员活动开关：staging、生产各开一次，前提是 f③ 的四条；
       - D-28；
       - DoD ⑥ 的小程序部分和 S-1。
       ④ 里还要列问题：阻塞第 30 条的名额规则；SPEC 列为 P6 的「7 天新建上限」要不要提前（作者硬删话题会同时释放名额和 044 的小时计数，「建—删」可以反复）；staging 要不要准备一个已验证校园邮箱的合成账号；CI public-smoke 的超时（第十批 ④）随本批新增用例更紧；按 token 计费的 OpenAI API key 要不要做主会话最后一级兜底（现在不进任何自动链）；ChatGPT 的 default、login-2 要不要重登；宿主给提交加的 sisyphus-dev-ai trailer 要不要在宿主那边关掉（本批 17d 逐字豁免，不剥）。
     - ⑧ 写本条代 Eric 定的事，每条写选了什么、理由、怎么撤回：17d 的 trailer 豁免、不剥（第 2 项）；口令写法（第 1 项）；Claude 号池的临时顺序（第 0 项；撤回：default 重置后由 supervisor 改回 default → account-2 → account-5 → account-4）；四处观察者用例的取法与【跳过】标准（第 8 项）；P3 预留高度与长按不震动的做法（第 4 项）；开关检查测试比到逻辑（第 5 项 b）；开关和公开读函数（撤回：另起迁移，去掉开关检查）；<W> 的码位和 N 的折叠规则；开关关着时报 P0001 member_events_closed（PostgREST 回 400，55 类会回 500）；说明在取消时规整、纯空白存 NULL；REGRESSION_20261120122054 的两处改动；开关关时入口不显示；客户端取消不带说明；名额规则不改；SPEC §11 追加的 key。除开关、号池顺序和 17d 的 trailer 豁免（撤回照第 2 项）外，其余都用 git revert 撤回；口令写法撤回的是 RUNBOOK 第 17a 条的改动，omo-steer.sh 留着不用。

     目标与收尾：
     - 用 create_goal 设目标，范围是本条第 0–11 项，完成线是 FINAL 第十一批和 STATUS 在同一个提交推送。
     - 按 D-42 第 8 项建一个 3600 秒的续跑提醒，先 list，只留一个。
     - 推送之后再结束目标、取消提醒，然后追加一条 STATUS_LOG 记这两件事。
     - 不从 BACKLOG 往下接任务。
     - 到 2026-11-24 12:00 CT 还没做完：没开工的记【跳过】；已开工的跑完当前门禁，判为通过才推送；判不过的不推送这一步的提交（BACKLOG §0.5 第 1 条），STATUS_LOG 记下停在哪一步和日志名。
- **D-58 第十二批：修第十一批核查发现的问题（小程序胶囊遮挡、不会变红的用例、视口后续 PR 补齐）、成员活动文本去掉零宽和方向控制字符（20261122035253 重新冻结）、两张开关表补列级授权检查、更正第十一批报告**（2026-11-22 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-20 03:17 CT 原话「可以，所有东西我都批准了，你继续弄吧，反正还有额度，直接猛攻」，以及 2026-11-21 19:42 CT、19:54 CT、21:47 CT 关于用号的原话（第 0 项）。【硬】条照旧高于本条。【硬】条里只放开一条具名例外：第 4 项的 20261122035253 可以原地改并重新冻结（RUNBOOK §12 第 9c 条已同步；本条取代 D-57 第 11 项「推送之后这条迁移照 9c 不再改，要改就另起新迁移」那一句，到 FINAL 第十二批推送为止）；20261112120000、20261114015420、20261120100354（c2a18ee8…）、20261120122054（a8c0e083…）一个字节都不改；manifest.sha256 里除 20261122035253 那一行以外的已有行，一个字节都不改。本条写明的非【硬】例外只有：第 4 项原地改 20261122035253 和 manifest 里它那一行，同时是 BACKLOG §0.5 第 3 条（冻结后只能另起新迁移）、RUNBOOK §5.1「已有的迁移文件不改」、ENGINEERING §5.0 第 4 条「只追加」和 P4.6 默认回退的具名例外（照 D-54 第 2 项 a 的先例），范围和期限与 9c 那条相同；第 1 项推送 BACKLOG §1 表外的视口后续分支 codex/community-viewport-consumers-20261121（名字照旧，不按 RUNBOOK §3 改日期；D-57 第 8 项的授权只管第十一批，本条重新授权，只限这一个分支）；改已有断言或钉值的预期，只限下面这些，不算 STOP-14 的删断言：第 1 项 app/smoke/viewport-inset-consumers.spec.ts 的 staleInset（第 111–133 行，加宽度参数）、根高度用例（第 144–156 行）、messages 双栏用例（第 158–177 行），第 2 项 d7d11f4 的三处（app/smoke/community-reply-notices.spec.ts 第 51、109 行，app/smoke/community-watch-save.spec.ts 第 217 行），第 3 项 app/smoke/community-member-events.spec.ts 第 52–63 行保持窗口的找法（b）、第 181 行一带和第 208 行一带各加一条断言（c）、app/smoke/community-member-event-writes.test.mjs 第 7–38 行的边界测试和同文件 9 处 `load('composables/useMemberEventWrites.ts')` 的路径（f，只改路径和文件名），第 4 项 scripts/community-member-events.test.mjs 第 44–58 行「member normalization uses five identical printable ASCII expressions」（改法见第 4 项）和 VERIFY_20261122035253 第 1 节两行 md5、第 2 节 member_shape 那一行，以及仓库根 RUNBOOK.md「Community P4」段那条报错里的 guard md5；第 3 项 d、e 只新增用例（supervisor 核过：community-member-event-flags.test.mjs 和 community-member-events.spec.ts 里没有断言「出错的开关读取会被缓存」或「草稿存不下就挡住提交」的），现有断言真因此翻转的，不改，记进 STATUS_LOG 交 supervisor；第 5 项只在三份 VERIFY 里加检查，D-57 第 5 项 b 那条相等测试照第 5 项的写法仍然通过，不改；三个分支门禁（第 7 项）的判法沿用 D-56 第 5 项，main 对照的一次性 worktree 用 9171976e（D-57 第 11 项），RUNBOOK §3「全部 rc=0」和 BACKLOG §0.3「smoke 0 failed」对它认可的那几条不适用；supervisor 合并 #383 以后 origin/main 前进，只动了测试和注释，照 BACKLOG §14 第 2 行的前一种处理（更新 STATUS 的基线，继续），P3、P4 本批不合 main。其余规则一条都不放开。用号照第 0 项。本条下发前过了独立审阅，按审阅意见改过。
  0. **背景（照抄进 STATUS；照抄前用 `gh pr view <号> --json state,mergeCommit,baseRefName,isDraft` 核一遍）。**
     - 第十一批验收：supervisor 做了五个维度的独立核查（P4.6 迁移、P4.6 客户端、P4 门禁、P3 与视口后续、报告与过程），blocker、major 配反驳方，最后由覆盖审阅逐项核。没有阻断项。在 tony-ws 自己的目录里复现了：P4 c106e23 全量 TEST 2965/2964/0/1、pg_skips 0，smoke 721 条 712 passed、8 failed、1 skipped（8 条都是首页、广场、活动页、发起页的浅色深色巡检，Received 每一行都属于三种 stub 主机报错，community-events.spec.ts 同一次 25 过 0 失败），主包 1,473,057；marketplace-responsive.spec.ts:699 ×60 60/60；P3 597b7fa TEST 2800/2799/0/1、主包 1,422,771；在 c106e23b 的 L-SQL 回放上做了列级授权和零宽字符探针，VERIFY_20261122035253 的 NOTICE 是 enabled=f（L-SQL 185/185、P3_TOTAL 703/703、EV_TOTAL 855/855、MEV_TOTAL 25/25 是 OMO L303 的结果，supervisor 没有另跑全链计数）；开关关着时没有任何能新建成员活动的路径（已有活动的发起人仍能取消、改说明，说明照旧过审核，见第 3 项 g），开关打开后名额、验证、审核都绕不过去；member_events_closed 在迁移、客户端、测试、文档里一律是 P0001。
     - 核查发现、本批要修的：小程序上活动页「发起」和活动详情页菜单被微信胶囊挡住（第 3 项 a）；开关关着时入口不出现的保持窗口用例不会变红（第 3 项 b）；视口后续 PR 的根高度前提用例在页面挂载之前就量了、messages 双栏用例一直跳过（第 1 项）；地点、标题、说明里的零宽和方向控制字符能绕过保留词检查（例如在「hos」和「ted by」之间插一个 U+200B，显示仍是 hosted by），只由 U+200B 组成的地点能存进去、显示成空白（第 4 项；正文的链接检查同样受影响，一并修）；两张开关表的 VERIFY 不查列级授权（第 5 项）；第十一批报告的几处引用和 STATUS 改动（第 6 项）。
     - supervisor 追认：L293 把 community-events.spec.ts:177 的「不渲染任何图片」放宽到不含 `.evc-avatar`（SPEC 6.7.3 要求成员活动卡片显示发起人 20px 头像）；d7d11f4 对两个 P3 时期 spec 的断言边界修正（期望值没变，负对照红过），本批同样搬到 P3（第 2 项）。
     - 账本：supervisor 2026-11-22 21:00Z 前后只读核过，生产和 staging 的账本里都没有 20261120100354、20261120122054、20261122035253。
     - 用号（Eric 2026-11-21 21:47 CT）：所有号（Claude 各号和 ChatGPT login-3）7d 上限一律 85%；Claude 顺序 default → account-2 → account-5 → account-4，default 过线时排到 account-4 后面、重置后挪回第一（supervisor 做）；ChatGPT login-3 先用，default、login-2 登录已过期，等 Eric 重新接回。主会话在 chatgpt-subscription/gpt-6-astra 上，7 个类别 ChatGPT 打头、Claude 兜底（D-57 第 0 项）。用量由 supervisor 看，OMO 不查用量、不切号、不切模型、不改 ~/.omo；子任务只用 D-57 第 10 项那 7 个类别。停下以 supervisor 的通知为准，停下时照 D-51 第 1 项把已完成的部分写进 STATUS 和 FINAL。子任务的类别、开工时 `omo doctor --models` 核对、失败后最多改派一次、出现 fallback 或换号时记一行，都照 D-57 第 10 项，额度数字以本项为准。
  1. **视口后续 PR #383（分支 codex/community-viewport-consumers-20261121，head 56f83cd5，目录 ~/work/illini-viewport-consumers）。** 推送这个 BACKLOG §1 表外的分支由本条抬头重新授权。
     - a. 根高度前提用例（app/smoke/viewport-inset-consumers.spec.ts 第 144–156 行）：现在它在页面挂载之前就量了（那时 body 和 uni-app 只有 180px，量的不是首页），所以拿掉 uni-h5 base.css 的 `html, body { height: 100% }` 它照样绿。改成先等首页真正渲染出来（例如「Open filters」按钮可见，等的东西【OMO自决】，写明理由），再在 820×1180 和 820×830 两档各断言一次根元素高度等于 clientHeight。对照：只注入 `html, body { height: auto !important }`，不加任何高内容，这条用例必须红；撤掉对照再绿。两次日志名记下。
     - b. messages 双栏用例（同一文件第 158–177 行）去掉 `test.skip`。原因写清：uni-h5 的 windowWidth 取 innerWidth、clientWidth 和屏幕宽度三者的最小值，iPhone 13 配置的屏幕只有 390 宽，所以只改 viewport 进不了双栏。做法：单独一个 `test.describe`，里面 `test.use({ viewport: { width: 1280, height: 1180 }, screen: { width: 1280, height: 1180 } })`（tony-ws 上装的 @playwright/test 是 1.65.0，`screen` 是 test.use 可用的选项）；isMobile、hasTouch、deviceScaleFactor 照 iPhone 13 配置不改（supervisor 核查时在 tony-ws 上实测过：只改 viewport 和 screen，uni 读到的 windowWidth 是 1280，双栏挂得上）。先断言 URL 停在 /pages/messages/index、双栏已挂载，再沿用本文件 beforeEach 已装的拦截和 staleInset、recovered（它们就是 marketplace-responsive.spec.ts 第 767 行那种写法），不再另加 addInitScript。staleInset（第 111–133 行）加一个宽度参数，默认 820，其余三条用例的调用和行为不变；这条传 1280，第二档就是 `setViewportSize({ width: 1280, height: 830 })`。先红后绿：useVisualViewportInset.ts 临时换成 66e14a45 的版本，这条要红在恢复那一步（不是更早）；换回再绿。之后 `SMOKE_SPECS="viewport-inset-consumers.spec.ts --repeat-each=20"`，0 失败、0 跳过。
     - c. useVisualViewportInset.ts 第 33–36 行的注释改准：uni-h5 base.css 的 `html, body { height: 100% }` 让根元素高度等于布局视口，内容比视口高时也一样；App.vue 只加了 min-height，单靠它，内容比视口高时根元素会随内容变高，观察者就收不到布局视口的变化。只改注释，代码一个字符不动。
     - d. 门禁照第 7 项（D-56 第 5 项那一行，全量，含 h5accept、mp）；Running N 不少于 569，多出来的条数用新加的用例解释，跳过数应比上次少 1。推送前照 RUNBOOK §12 第 17d 条扫。推送后改 #383 的正文：删掉「Removing the root-height premise makes its assertion fail」这类言过其实的句子，照实写 a、b 的对照结果；改之前先过 17d。合并由 supervisor 做。
  2. **P3（#379，head 597b7fab，目录 ~/work/illini-p3）。**
     - a. 用 `git diff d7d11f40^ d7d11f40 -- app/smoke/community-reply-notices.spec.ts app/smoke/community-watch-save.spec.ts | git apply` 把 P4 上 d7d11f4 的断言修正原样搬到 P3（两个文件，三处：community-reply-notices.spec.ts 第 51、109 行，community-watch-save.spec.ts 第 217 行），不用 cherry-pick，提交带 OMO 身份，不改别的。supervisor 核过：这两个 spec 加上 App.vue、notifications/index.vue，在 597b7fab 与 d7d11f40^ 上逐字相同，`git apply --check` 干净，P4 合并时两边是同一处改动。通知那两处在 P3 上会偶发 strict-mode 报错（getByText 同时命中无障碍播报副本和原生 toast）；收藏那一处会在写请求记下之前就断言。先在没改的 P3 上把这两个 spec 各连跑 20 次记下失败次数，再改，改后各 20 次 0 失败；负对照照 L287 做，要红，撤掉对照后核两个文件的 sha256 与对照前相同。
     - b. 第 5 项回复通知开关表在 P3 上的那一半（VERIFY_20261120100354 第 5a 节，以及仓库根 RUNBOOK「Reply notice switch」的「Check it」）在本项做，P3 推送之前完成。
     - c. 门禁照第 7 项（D-56 第 5 项那一行），P3 的 L-SQL 和列级负对照也见第 7 项；推送前照 17d 扫；#379 不转 ready、不改 base。
  3. **P4（#380，head c106e23b，目录 ~/work/illini-events-20261120）。** 开工照 D-57 第 3 项核对：工作区干净，HEAD 和远端都是 c106e23b。先做 a–g，各自在本地提交，不等 P3。P3 推送了新 head 的，用 OMO 身份普通 `git merge` 它，合完照 D-57 第 3 项核五样，其中 ① 改成：supabase/ 下只变 supabase/_ops/VERIFY_20261120100354_community_watch_save_activity.sql 一个文件，迁移和两个 manifest.sha256 都不变；③ 是 VERIFY_20261120100354 和 RUNBOOK.md 两个文件（两个 spec 在 P4 上已经是 d7d11f4 的内容，P3 搬过去的是同一处改动，合并后在 P4 上不变，不会出现在 diff --stat 里；出现了就写明原因）；⑤ 另核 P3 新 head 是合并后 head 的祖先。冲突照 D-56 第 3 项 a 处理。然后做第 5 项 P4 那一半，最后做第 4 项（单独成提交，见第 4 项），之后照第 7 项只跑一次门禁、只推送一次。P3 本批没有新 head 的（判不过或记【跳过】），不合并，其余照做（第 5 项写了这时少做哪些）。
     - a. 小程序胶囊：app/src/pages/events/index.vue 和 app/src/pages/event/detail/index.vue 的 `.header` 照 app/src/pages/post/index.vue 第 1250–1256 行的做法，在 MP-WEIXIN 条件块里加 `padding-right: var(--mp-navbar-right-pad, 0px)`（先读那几行），H5 不变。加一条不依赖构建产物的源码级静态测试，照 app/smoke/mp-component-wxss-boundary.test.mjs 的 keepForMpWeixin 做法：只保留 MP-WEIXIN 分支后，两个文件里各至少有一条 `.header` 规则带 `padding-right: var(--mp-navbar-right-pad, 0px)`（events/index.vue 里 `#ifndef H5` 那条 sticky 规则不要求带）；临时去掉其中一处，测试要红，撤掉再绿，日志名记下。测试不读 dist/build/mp-weixin（CI 里跑 node 测试的 job 不先构建小程序，读产物的测试要么报错，要么写成产物不在就跳过，那样永远不会红，TEST 的 skipped 也会变成 2）。mpci 构建完以后，另外 grep 一次产物里 pages/events/index.wxss 和 pages/event/detail/index.wxss 的 `.header` 规则都带这条，结果只记进 STATUS_LOG，不写成测试。小程序真机看一眼仍归 Eric（P4.6 DoD ⑥）。
     - b. app/smoke/community-member-events.spec.ts 第 52–63 行开关关着时的保持窗口用例：现在用正则比按钮的 textContent，而每个入口同时渲染「Organize」和「Organize an event」两段文字、textContent 是两段连在一起，正则永远对不上，所以入口出现了它也不红。改找法【OMO自决】，写明理由，二选一：给 MemberEventStart 加稳定的 `data-test` 属性（仓库现有写法，例如 `[data-test="events-empty"]`），保留页面里的 requestAnimationFrame 取样；或者在 Playwright 一侧按第 66 行那种可访问名称有界轮询，不用 waitForTimeout。对照：临时把 app/src/pages/events/index.vue 里 `creationOpen.value = open` 改成 `= true`，这条用例必须红；撤掉再绿；日志名记下。这个对照在 d 改 load() 之前做完；要是 d 之后才做，`creationOpen.value = open` 已经不在了，就改成在 events/index.vue 里临时把 memberEventsOpen() 的结果写死为 true（只改这一处），同样要红，撤掉后再绿，STATUS_LOG 写明用的是哪一种。这是改用例的找法，不算 STOP-14 的删断言。
     - c. 同一文件第 181 行一带发起人自己看的用例：除了「私信发起人」，再断言发起人卡上的「私信」按钮也不在，用 getByRole 加 exact 可访问名称（detail/index.vue 第 55 行渲染的 seller.message，英文名称先去 en.ts 核对）；第 208 行一带别人看的用例里，用同一个找法断言它可见，作正向对照。
     - d. app/src/composables/useCommunityEvents.ts 的 memberEventsOpen()：只缓存 error 为空且 data 是布尔值的结果；出错、抛错或 data 不是布尔值时返回 false，不缓存（下一次照常再问）。app/src/pages/events/index.vue 的 load() 不再先等 memberEventsOpen() 再请求列表，两件事同时发，入口在开关结果回来后再显示。测试：node 测试（app/smoke/community-member-event-flags.test.mjs）补一条：出错或被拒之后紧接着再调，会重新请求（现有那几条不改）；「列表不等开关」用 smoke 证：在 community-member-events.spec.ts 里把 community_member_events_open 的响应拖住（route 里等一个 promise），断言 list_community_events 已经发出、列表已经渲染；放开之后入口才出现。
     - e. app/src/pages/event/create/index.vue 第 161 行：草稿存不下时不挡提交（广场发帖框 onSubmitPost 也不因存草稿失败而挡提交）。改成：仍用 publish.draftSaveFailed 告诉用户草稿没存下（怎么显示【OMO自决】，不挡提交、不清表单），然后照常提交；提交失败时，这条提示要和错误信息同时看得到，不能被 formError 盖掉；同一次页面里重试仍用内存里的同一个 postId。存储不可用时离开页面就丢掉这个 postId，这一点写进 ⑧。补测试（community-member-events.spec.ts）：只让草稿那个存储写入失败，提交仍能完成，create_member_event 正好调一次。
     - f. 把 app/src/composables/useMemberEventWrites.ts 挪到 app/src/pages/event/ 下（文件名【OMO自决】），改所有引用（pages/event/EventMenu.vue、pages/event/create/index.vue）和 app/smoke/community-member-event-writes.test.mjs（第 7–38 行只许 pages/event 引用的边界测试，以及同文件 9 处 `load('composables/useMemberEventWrites.ts')` 的路径；只改路径和文件名，断言不改）；mp 构建里它应该进 pages/event 分包，不再在主包根目录。核 mpci 主包比 1,473,057 小（约 5 KB），写进 STATUS 主包表；pages/event 分包大小也写上。
     - g. 仓库根 RUNBOOK.md「Member events switch」一节「关闭」那一句补全：关掉只停新发起；已有活动的发起人仍能取消，也仍能改说明（说明照旧过审核）。
  4. **20261122035253 重新冻结：成员活动文本去掉零宽和方向控制字符（具名例外，只限这一个文件和 manifest.sha256 里它那一行；RUNBOOK §12 第 9c 条已同步）。**
     - 依据：supervisor 2026-11-22 只读核过，这条迁移不在生产、staging 的账本里（第 0 项）。本条取代 D-57 第 11 项「推送之后这条迁移照 9c 不再改，要改就另起新迁移」那一句，只到 FINAL 第十二批推送为止。改之前在 STATUS_LOG 记「撤销冻结：20261122035253」和旧 sha256 97adefdd…5298；改完、回放通过后记「重新冻结」和新 sha256；本批内可以多次撤销冻结、重新冻结，每次都记；manifest 只替换这一行；推送时必须已重新冻结，冻结记录先推进材料分支再推 P4（第 6 项 g）。任一边的账本出现这条，例外立即失效（只认 supervisor 的通知，OMO 不连托管库）：第 4 项还没随 P4 推送的，照第 7 项最后一条 git revert；已经推送的，不 revert，也不再改这条迁移，第 4 项后面的步骤停下，STATUS_LOG 记下通知时间和当时远端的 sha256，等 supervisor 指示（账本里的可能已是新版本）。第 4 项的改动单独成提交，不和其他各项混在同一个提交里；门禁之后为修别的问题补的提交可以排在它后面，但不改迁移、manifest.sha256、VERIFY_20261122035253、REGRESSION_20261122035253 这几个文件，这样 git revert 第 4 项的提交仍能干净撤掉。
     - 现状：<W> 只管空白，除 U+FEFF 外，零宽字符（U+200B 等）和方向控制字符都不在里面。开关打开后，只由 U+200B 组成的地点能存进去、显示成空白；在「hos」和「ted by」之间插一个 U+200B，显示仍是 hosted by，能绕过保留词检查（中文同理：「官」和「方」之间插一个）。保留词检查在 member guard 里管标题（INSERT 分支第 262 行，读的是 posts.title）、地点和说明（第 284–287 行）；链接检查管标题、正文（第 265–268 行）和地点、说明（第 288–291 行）。
     - 新的字符类，下称 <Z>，逐字写作 `[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069]`。这一段是纯 ASCII（66 字节），写入时用 `python3 -c 'B=chr(92);e=lambda c:B+"u"+c;print("["+e("00AD")+e("180E")+e("200B")+"-"+e("200F")+e("202A")+"-"+e("202E")+e("2060")+"-"+e("2064")+e("2066")+"-"+e("2069")+"]", end="")'` 的输出拼进去，不手敲（输出不带换行）。码位：U+00AD、U+180E、U+200B–U+200F、U+202A–U+202E、U+2060–U+2064、U+2066–U+2069，共 21 个。
     - 规整式 S(x) = N(pg_catalog.regexp_replace(x, '<Z>', '', 'g'))：先删掉 <Z> 里的字符，再照原来的 N 折叠空白、去两端。<Z> 后面不加 `+`。
     - 改法：
       - 地点：create_member_event 存 S(地点)；member_shape 里地点那一项改成 `location = S(location)`，长度 1–80 照旧按 S 之后的值算。
       - 标题：posts.title 照旧存 N(title_in)，长度上限 60 照旧按 N 之后的值算。S(title_in) 是空串时，create_member_event 把要存的标题设成空串，照常往下插入，由 posts 层照今天对空标题的做法拒绝，不新增服务端错误码：posts 上的 BEFORE 触发器 validate_post_topic 经 private.assert_text_boundary 报 22023:public_write_boundary:post_title_size，它先于 posts_topic_metadata_check 执行（scripts/community-post-topics.test.mjs 第 115 行对纯空白标题断言的就是 post_title_size；REGRESSION_20261112120000 的 P2.11-5 是 121 字标题报同一个错）。title_in 为 NULL 的照旧。客户端照旧先在本地报 member_event_title_required。
       - 说明：存储照旧（nullif(N(说明), '')），但 S 之后为空的存 NULL。
       - 正文（posts.content）：照原样存、不规整；正文是否为空照旧由 posts 层管，本批不改。
       - 判断：凡是判断「是否为空」「是否含链接」「是否含保留词」的地方，一律用 S 之后的值判：标题、地点、说明的保留词和链接判断，正文的链接判断（守卫里 `coalesce(topic_content, '') ~* link_pattern` 改用 S(topic_content)）。守卫里每个要判断的值只算一次 S，存进局部变量（话题标题、正文在 SELECT … INTO 之后算，地点、说明在第一次用到之前算），判断都用这些变量，不在每个判断里重复展开 S。
       - 守卫和 RPC 里其余规则（名额、验证、限流、开关）一字不改。漂移守卫钉的仍是 20261120122054 的旧函数体，不改。
       - 客户端：app/src/utils/communityEvents.ts 加 `export const EVENT_INVISIBLE = /<Z>/g`（带 g，不带 +；方括号那一段与上面的 <Z> 逐字相同，同样用命令输出拼进去）；normalizeEventText 不变；客户端没有写说明的入口（EventMenu 取消只发 cancelled_at），说明只在服务端判；地点规整，以及标题、地点的空、链接、保留词预检和正文的空、链接预检，都改用「先删 EVENT_INVISIBLE 再 normalizeEventText」的结果；发给服务端的标题、正文照旧，不删 EVENT_INVISIBLE。
     - 测试：
       - 仓库根 RUNBOOK.md「Community P4」段 `stops by design with this first error` 那句里的 d865909286d0bf4a90d0796ca898b6eb 换成回放后新的 guard md5，只改这个值；#380 正文里有这句的，同步改（改之前先过 17d）。
       - REGRESSION_20261122035253 加下面这些用例，不可见字符一律用 chr() 拼，不写原字符：只有 chr(8203) 的地点报 22023:member_event_location_invalid；'hos'||chr(8203)||'ted by' 分别放进地点、标题、说明（说明经发起人 UPDATE status_note 写入），都报 23514:member_event_reserved_wording；'官'||chr(8203)||'方' 作标题，报同一个错；对照：'hosted'||chr(8203)||'by'（中间没有空格）作地点，照常存成 'hostedby'（显示也是 hostedby，本批不拦）；chr(8238)||'ARC' 作地点，存成 'ARC'；标题 chr(128104)||chr(8205)||chr(128105)||chr(8205)||chr(128103)||' picnic' 原样存，posts.title 里仍有两个 chr(8205)；只有 chr(8203) 的标题，报错与 title_in 为 '' 时逐字相同，都是 22023:public_write_boundary:post_title_size，posts、community_events 都不多出一行（'' 那条一起跑，作对照）；正文 'htt'||chr(8203)||'ps://example.test' 报 23514:member_event_link_not_allowed。MEV_TOTAL 相应增加，逐条说明。
       - VERIFY_20261122035253 第 1 节 private.community_events_member_guard()、public.create_member_event(uuid,text,text,jsonb) 两行的 md5 和第 2 节 member_shape 那一行的约束文字，照回放后的新值更新；除此之外只有第 5 项在第 2c 节加的两条，其余不动。
       - 本条授权改 scripts/community-member-events.test.mjs 第 44–58 行「member normalization uses five identical printable ASCII expressions」这一条，测试名可以照实改：把 N 形式的表达式（`pg_catalog.btrim(pg_catalog.regexp_replace(<自变量>, '<W>+', ' ', 'g'), ' ')`）和 <Z> 形式的 `pg_catalog.regexp_replace(<自变量>, '<Z>', '', 'g')` 各自按出现顺序列出自变量清单，照新迁移逐个列出、写死在测试里；每个 N 的字符类逐字等于 <W>（83 字节），每个 <Z> 逐字等于本项那 66 字节；`pg_catalog.regexp_replace(` 的总数等于两种表达式的个数之和；第 53–57 行的原字符检查照旧。<Z> 后面不加 `+`，所以同文件「client EVENT_SPACE contract matches the migration code points」那条（它取迁移里第一个以 `+'` 结尾的字符类）不用改。这是本条写明的改已有断言，不算 STOP-14。
       - node 静态测试：迁移里 <Z> 只有一种写法，那一段只含 0x20–0x7E、逐字节等于上面那 66 字节；客户端 EVENT_INVISIBLE 那一段与它相同；迁移、VERIFY_20261122035253 和 communityEvents.ts 里都不出现这 21 个码位的原字符。
       - L-SQL 照第 7 项。
  5. **两张开关表的列级授权检查。** 现在的 VERIFY 只看表级授权（relacl、has_table_privilege），给开关表某一列单独授权（例如 `GRANT UPDATE (enabled) ... TO authenticated`）它照样通过：列级授权记在 pg_attribute.attacl 里。
     - 分工：回复通知开关表在 P3 上的那一半（VERIFY_20261120100354 和仓库根 RUNBOOK「Reply notice switch」）随第 2 项做，在 P3 推送之前完成，随 P3 的新 head 合进 P4；第 7 项「第 4、5 项在 P4 上做」只指 P4 上的那一半（VERIFY_reply_notice_switch.sql、VERIFY_20261122035253、RUNBOOK「Member events switch」）。P3 本批没有新 head 的，P4 不改 VERIFY_reply_notice_switch.sql，也不做回复通知开关表的列级负对照和 D-56 第 3 项 g 的四个负对照，记【跳过】；成员活动开关表那一半照做。
     - 回复通知开关表：P3 的 VERIFY_20261120100354 第 5a 节和 P4 的 VERIFY_reply_notice_switch.sql 第 3 节，都在 has_table_privilege 那个 FOREACH 循环（`END LOOP;`）之后、开关行计数之前，插入下面这段。两边除异常名外逐字相同；用两边 DECLARE 里已有的 object_name，不新增变量。下面是 P3 文件的写法，VERIFY_reply_notice_switch.sql 里同一段只把两个异常名换成 reply_notice_switch_table_column_acl、reply_notice_switch_table_column_privilege：
       ```
         IF (SELECT pg_catalog.count(*)
               FROM pg_catalog.pg_attribute AS a
               JOIN pg_catalog.pg_class AS c ON c.oid = a.attrelid
               CROSS JOIN LATERAL pg_catalog.aclexplode(a.attacl) AS entry
              WHERE a.attrelid = 'private.community_reply_notice_config'::pg_catalog.regclass
                AND a.attnum > 0 AND NOT a.attisdropped AND entry.grantee <> c.relowner) <> 0 THEN
           RAISE EXCEPTION 'community_watch_save_notice_switch_column_acl';
         END IF;
         FOREACH object_name IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
           IF pg_catalog.has_any_column_privilege(object_name, 'private.community_reply_notice_config', 'SELECT,INSERT,UPDATE,REFERENCES') THEN
             RAISE EXCEPTION 'community_watch_save_notice_switch_column_privilege:%', object_name;
           END IF;
         END LOOP;
       ```
       不用 `IS DISTINCT FROM '<字面量>'` 的写法：D-57 第 5 项 b 那条相等测试（scripts/community-events.test.mjs 第 643–646 行）要求 P3 文件第 5 至 5a 节里这类串正好 5 个，并且新文件里的这类串与它逐个相等；它比较开关段时，P3 文件从 `IF pg_catalog.to_regclass('private.community_reply_notice_config')` 取到 `-- 5b.`，新文件取到文件末尾的 `END;`，去掉注释、把异常名换成占位后逐行比。照上面的位置和写法加，这条测试不用改，仍然通过。
     - 成员活动开关表：VERIFY_20261122035253 第 2c 节，在 has_table_privilege 那个 EXISTS 之后、开关行计数之前，照文件现有的 EXISTS 写法加同样两条（这个文件没有 object_name 变量，不新增），新加的行都在 `-- 2c.` 与 `-- 3.` 之间（D-57 第 6 项 e① 的相等测试不比 2c，仍然通过）：
       ```
         IF (SELECT pg_catalog.count(*)
               FROM pg_catalog.pg_attribute AS a
               JOIN pg_catalog.pg_class AS c ON c.oid = a.attrelid
               CROSS JOIN LATERAL pg_catalog.aclexplode(a.attacl) AS entry
              WHERE a.attrelid = 'private.community_member_event_config'::pg_catalog.regclass
                AND a.attnum > 0 AND NOT a.attisdropped AND entry.grantee <> c.relowner) <> 0 THEN
           RAISE EXCEPTION 'community_member_events_switch_table_column_acl';
         END IF;
         IF EXISTS (
           SELECT 1 FROM pg_catalog.unnest(ARRAY['anon', 'authenticated', 'service_role']) AS api(role_name)
           WHERE pg_catalog.has_any_column_privilege(api.role_name, 'private.community_member_event_config', 'SELECT,INSERT,UPDATE,REFERENCES')
         ) THEN
           RAISE EXCEPTION 'community_member_events_switch_table_column_privilege';
         END IF;
       ```
     - 位置的理由：新检查都排在原有的 relacl、has_table_privilege 检查之后，所以 D-57 第 6 项 h ⑤（GRANT SELECT … TO anon）和 D-56 第 3 项 g ④（DELETE 开关行）报出来的仍是原来那一项。
     - 仓库根 RUNBOOK：「Reply notice switch」（在 P3 上改，P4 不再另改这一节）和「Member events switch」（在 P4 上改）两节的「Check it」各加一句 SQL：开关表各列的 attacl 经 aclexplode 展开后，属主以外的条目数为 0；三个 API 角色的 has_any_column_privilege(…, 'SELECT,INSERT,UPDATE,REFERENCES') 都是 false。
     - 负对照（第 7 项 L-SQL 时做）：P3 上对 private.community_reply_notice_config、P4 上对两张表各做一次 `GRANT UPDATE (enabled) … TO authenticated`，各自的 VERIFY 都必须报 …column_acl 那一项（P3 是 community_watch_save_notice_switch_column_acl；P4 是 reply_notice_switch_table_column_acl 和 community_member_events_switch_table_column_acl）；撤掉后重跑通过。
  6. **第十一批报告与文档的更正（材料分支；STATUS_LOG 只追加；FINAL 第十一批不改，更正写进第十二批）。**
     - a. FINAL 第十一批 ② 引错的 STATUS_LOG 条目，在第十二批里更正：D-57.0 引 L230、L233，应为 L226、L230；D-57.5b 引 L247、L257，其中 L247 应为 L248；D-57.6/时间戳 引 L248，应为 L249；D-57.9a 引 L233，应为 L230；D-57.9c 引 L234，应为 L233；D-57.9g 引 L234，应为 L236。
     - b. FINAL 第十一批 ② 把第 8 项记成「部分（允许跳过）」不准确：D-57 第 8 项的跳过条件是「没有观察者也不红」，messages 双栏是没挂载上，不符合；本批第 1 项补做，第十二批里写明。
     - c. STATUS：阻塞第 31 条补回被删掉的「这几条不按 BACKLOG §14 第 3 行停，修要基于 main，另起一项」；「P4.4、P4.5、P4.7、P4.10、P4.11」那一行第三列恢复「P4.4 同步新鲜度……没做」的意思（P4.4 仍没做）；主包表的 P4 行补 pages/event 分包大小。
     - d. RUNBOOK §3 的表加 ~/work/illini-viewport-consumers 一行（D-57 第 8 项漏了）。
     - e. FINAL 第十二批 ④ 的 CI 推算表，「每条秒」一列写算出来的数（3.20、2.29、2.74），三个估计照本批 P4 最终 Running N 重算，结论句后加「ci.yml 本批不改，选哪种做法归 Eric」。
     - f. 宿主 trailer：第十一批 14 个代码分支新提交里有 9 个带 sisyphus-dev-ai 那一行（子任务被主会话接管之后，主会话自己提交的那些），和 D-57 第 2 项「子任务在代码分支上的新提交没有这一行」的前提不同。17d 的豁免照旧（逐字相同才豁免）；第十二批 ⑤ 写明这个变化和本批的个数。supervisor 合并 PR 时照旧手写 squash 说明。
     - g. 冻结记录要在代码推送之前写进材料分支并推送（第十一批 L307 随 595ed7a 在 19:15:13Z 推到远端，晚于 P4 在 18:58:33Z 的推送）；本批照这个顺序做，⑤ 写明。
     - h. 已知不修、只记录：P3 待发行行预留高度用的是 24px 下限，保存后的行因此高了约 0.8px；dev server 启动时 esbuild 扫描报 registerToastHost 找不到导出（main 上就有）。第 4 项的边界：<Z> 维持 21 个码位，U+061C（ARABIC LETTER MARK，也是方向控制字符）和 U+115F、U+1160、U+3164、U+FFA0 这几个显示为空白的韩文填充符不在里面，只由它们组成的地点仍能存进去；标题和说明照原样存，里面的 U+202E 等方向控制字符仍能把显示顺序反过来（例如存 chr(8238)||'方官'，显示成「官方」），本批只在判断时去掉 <Z>，不防这种视觉伪装；<Z> 以外的不可见字符（U+E0000–U+E007F 标签字符、U+FE00–U+FE0F 变体选择符等）和形近字不在本批范围；话题标题、正文走的关键词审核（posts 上的 moderate_posts 经 content_moderation_normalize，客户端 checkContent 经 contentSafety.ts 的 normalize）判断前会删 U+00AD、U+034F、U+061C、U+180E、U+200B–U+200F、U+2060–U+2064、U+206A–U+206F、U+FEFF、U+FE00–U+FE0F，不删 U+202A–U+202E、U+2066–U+2069；这两处本批不改。正文是否为空服务端照旧按 posts 层的 btrim 判，只由 <Z> 字符组成的正文直接调 create_member_event 仍能存进去；客户端会先删 EVENT_INVISIBLE 再判，所以拦得住；本批不改服务端。
  7. **门禁、冻结、推送和收尾。**
     - 顺序：第 1、2 项和第 3 项 a–g 可以同时开工；第 5 项 P3 那一半随第 2 项、在 P3 推送之前做；P4 的合并（P3 新 head）、第 5 项 P4 那一半、第 4 项和 P4 的门禁，都排在 P3 推送（或记【跳过】）之后，顺序照第 3 项开头。第 6 项随时可做，主包表等各 head 的 mpci。
     - 三个分支的最终 head 各在同一行跑 `SMOKE_SPECS="$(cd <目录>/app/smoke && ls *.spec.ts | grep -v -e compiled-chunk-recovery -e compiled-draft-persistence | tr '\n' ' ')" $RC <目录> install typecheck h5 h5accept mp mpci migrations test smoke npmaudit`，核 `Running <N> tests` 不少于上次（视口 569、P3 616、P4 721），多出来的用本批新用例解释。TEST 行必须是 fail=0 skipped=1 pg_skips=0，tests 不少于上次（视口 2664、P3 2800、P4 2965），增减用 git diff 解释。mpci 主包：视口应仍是 1,381,447，P3 应仍是 1,422,771，P4 比 1,473,057 小，差值逐项解释。判法照 D-56 第 5 项（四条同一类条件，对照 L173），main 对照的一次性 worktree 用 9171976e（D-57 第 11 项）；marketplace-responsive.spec.ts:699 和 :767 在三个分支上都必须 0 失败，最终 head 各再跑一组 `:699 --repeat-each=60`，60/60。本批新增或改过用例本身的 spec 失败的，修到过（STOP-14）。
     - P4 另跑 `$LSQL ~/work/illini-events-20261120 20261120100354 20261120122054 20261122035253`，要 files=185 replayed=185 errors=0 done=1 rc=0，P3_TOTAL 703/703，EV_TOTAL 855/855（变了照 D-57 第 6 项 g 最后一条交 supervisor），MEV_TOTAL 为 25 加本批新增，P3_SWITCH off/PASS，EV_CLOSED SKIP，VERIFY_20261122035253 的 NOTICE 必须是 enabled=f。然后照 D-57 第 6 项 h 的做法（把 D-57 第 6 项 h 在 ~/work/evidence/D57/ 下用的 lsql-replay-controls.sh 副本再复制一份到 ~/work/evidence/D58/ 下用，P3 那一条共用这一份；原脚本和 appendix/env 的存档都不改），回放完依次跑：
       - 正对照：开关 true、false 各一次（VERIFY_20261122035253 的 NOTICE 分别是 enabled=t、enabled=f）；VERIFY_reply_notice_switch.sql 通过，NOTICE 是 enabled=f；VERIFY_20261120122054 照设计报错，第一条是 `community_events_function_body:private.community_events_member_guard():<md5>:this migration`，<md5> 必须等于回放后 VERIFY_20261122035253 第 1 节 guard 那一行的新值；除这个 md5 外与 L297 那次相同（D58 下的副本里写死了旧 md5 的，只改这个值）。
       - 负对照：D-57 第 6 项 h 的六个（①–⑥），另加 ⑦ member_shape 换回 c106e23b 上 D-57 的 N 版（不含 <Z>），要报约束那一项；VERIFY_reply_notice_switch.sql 的 SQL 正文本批改了，D-56 第 3 项 g 的四个负对照照做一遍；第 5 项的两个列级负对照（见第 5 项）。
       - 每个负对照单独做：改动、看到指定的异常名、恢复、重跑通过；报出别的错误不算负对照成立。
     - P3 另跑 `$LSQL ~/work/illini-p3 20261120100354`，报 files/replayed/errors、P3_TOTAL（703/703）、P3_SWITCH，VERIFY_20261120100354 通过，NOTICE 是 enabled=f；再用 ~/work/evidence/D58/ 下那份 lsql-replay-controls.sh 副本（P3 先跑的，就先照上一条复制好；原脚本不改）做第 5 项的列级负对照（`GRANT UPDATE (enabled) ON private.community_reply_notice_config TO authenticated`），要报 community_watch_save_notice_switch_column_acl，撤掉后再通过。
     - 冻结：20261122035253 重新冻结的记录和新 sha256 先写进材料分支 STATUS_LOG 并推送，再推送 P4（第 6 项 g）。
     - 推送：每次推送、开 PR、改 PR 正文之前照 §12 第 17d 条扫（scan17d.py --log；基准是各分支的远端 head：视口 56f83cd5、P3 597b7fab、P4 c106e23b，P4 合 P3 新 head 的合并给一个 `--diff-base`），推送后核 ls-remote 等于 scan17d.log 里这个分支最后一行的 HEAD。#379、#380、#383 不转 ready、不改 base、不合并；#380 的正文同步新的 sha256 和第 4、5 项，#383 的正文照第 1 项 d 改。
     - 子任务照 §12 第 17 条起（omo-steer.sh，派出前后 check）。
     - 用 create_goal 设目标，范围是本条第 0–7 项，完成线是 FINAL「第十二批（D-58）」和 STATUS 在同一个提交推送。按 D-42 第 8 项建一个 3600 秒的续跑提醒（先 list，只留一个）。FINAL「第十二批（D-58）」用八节格式；① 的 SHA 和 PR 状态推送前用 gh pr view、git ls-remote 复核；④ 照第十一批 ④ 列 Eric 要做的事（P3.7、P4.11 用新的 20261122035253 sha256、E6、两个开关和前提、D-28、#380 合并前的 public smoke 等），加上第 6 项 e 的 CI 超时；另起一行「【supervisor 做】合并 #383；以后合并 #379、#380 时手写 squash 说明」（依据 Eric 2026-11-20 03:17 CT 的总批准和 D-56、D-57 的先例；Eric 要求逐次批准的，改列进 ④）；⑤ 写第 6 项 f、g 的两件事，并照 D-57 第 2 项对材料、视口后续、P3、P4 四个分支各写「推送 N 次、有扫描记录 N 次」；⑧ 写本条代 Eric 定的事：<Z> 的码位（维持 21 个，U+061C 和韩文填充符不加，见第 6 项 h；不直接沿用审核那一类，因为地点存的是 S 之后的值，删掉变体选择符 U+FE00–U+FE0F 会改变表情的显示，而审核那一类没有方向嵌入和隔离符 U+202A–U+202E、U+2066–U+2069，本批要拦的绕过正需要它们；撤回：改 <Z> 走前向迁移）和 S 的用法（存储与判断分开）、标题 S 之后为空时不新增服务端错误码、memberEventsOpen 不缓存出错结果、草稿存不下不挡提交（存储不可用时离开页面就丢掉 postId）、useMemberEventWrites 挪进 pages/event、根高度用例等的东西、两个追认，以及下面两条，各写选了什么、理由、怎么撤回（第 4 项的撤回是改走一条前向修复迁移，时间戳晚于 20261122035253）：
       - 第 4 项原地改 20261122035253 并重新冻结，而不是另起前向修复迁移。理由：它推到了公开分支，但没有任何库应用过；另起前向迁移会让 Eric 多应用一条、多核一个 sha256。撤回：9c 例外到期以后，要改就另起迁移。
       - 地点存 S 之后的值：地点里的 U+200C、U+200D 会被删掉，表情序列会拆成单个表情，依赖零宽非连接符的文字（例如波斯文）写法会变。撤回：用前向迁移改回只在判断时删。
     - 推送之后再结束目标、取消续跑提醒，然后追加一条 STATUS_LOG 记这两件事，照 17d 扫描后推送，scan17d.log 留一行。不从 BACKLOG 往下接任务。
     - 到 2026-11-25 12:00 CT 还没做完：没开工的记【跳过】；已开工的跑完当前门禁，判为通过才推送，判不过的不推送这一步的提交（BACKLOG §0.5 第 1 条），STATUS_LOG 记下停在哪一步和日志名。到点时 20261122035253 已撤销冻结、还没重新冻结的，或者第 4 项还没推送时收到 supervisor「账本里出现 20261122035253」的通知的：第 4 项还有没提交的改动的，先 `git stash push -m d58-item4-unfinished` 留在本地（不推送，不删）；已提交的，用 OMO 身份 `git revert --no-edit <第 4 项的提交…>` 撤掉第 4 项；第 4 项没开工的（STATUS_LOG 里没有「撤销冻结：20261122035253」），只记【跳过】，不 revert；不 reset，也不用 checkout 改写；核迁移文件的 sha256 等于 97adefdd8d62…5298，manifest.sha256 与 c106e23b 逐字节相同；STATUS_LOG 记「恢复冻结：20261122035253」。第 4 项记【跳过】，STATUS 阻塞写一条「零宽与方向控制字符改走前向修复迁移，等下一批」。然后照本项跑门禁，判为通过才推送。
     - 仓库仍是公开的，安全补充照旧；核查清单原文不进仓库、提交说明、PR 正文和评论。
- **D-59 第十三批：main 上让本地页面巡检不再撞 stub 主机（阻塞第 31 条）；P4.4 CAACI 活动同步的服务端（一条新的前向迁移，开关默认关，本批不发真实请求）和「上次核对」灰字；活动页桌面页头和视觉验收；P4.7 第二步的纯解析部分；第十二批的小问题和文档更正**（2026-11-23 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-20 03:17 CT 原话「可以，所有东西我都批准了，你继续弄吧，反正还有额度，直接猛攻」，和 2026-11-22 23:53 CT 原话「我的gpt账号余量充分，你尽情用就行，确保产品没问题就好，我还有几个reset用完都没关系的」（第 0 项）。【硬】条照旧高于本条，本条不放开任何【硬】条。五条已冻结的迁移 20261112120000（e2a85c3e…）、20261114015420（0dc2ceaf…）、20261120100354（c2a18ee8…）、20261120122054（a8c0e083…）、20261122035253（b93ea1ed…）一个字节都不改；manifest.sha256 里 fe80882c 上已有的行一个字节都不改，只在末尾追加第 2 项新迁移 A 那一行。RUNBOOK §12 第 9c 条那条原地修改的例外已随 FINAL 第十二批推送到期，本批不重开；A 在最终门禁通过后、推送前冻结一次（第 10 项），冻结以前改 A 不算改冻结迁移。本条写明的非【硬】例外只有：
  - 第 1 项推送 BACKLOG §1 表外的新分支 codex/community-smoke-stub-20261123（名字照写，不按 RUNBOOK §3 改日期；只限这一个分支，RUNBOOK §3 的表加一行）；它最多推送两次（第 1 项 c）。第 1 项在 pages.smoke.spec.ts 的巡检里加夹具，取代 D-56 第 5 项「都不修，不改 IGNORE，不加 stub」里「不加 stub」那几个字，只对这个分支和以后含它的 head 有效；IGNORE 照旧不改。
  - 第 2–7 项在依赖没有全部「通过」时开工（BACKLOG §0.1 第 2 条）：P4.4 依赖的 P4.2、P4.3 是「部分」，P4.7、P4.8 依赖的 P4.2 是「部分」；只做本条写明的部分。
  - P4 的门禁判法照 D-56 第 5 项（四条同一类条件），main 对照的一次性 worktree 用 9171976e（D-57 第 11 项；9171976e 是 fe80882c 的祖先，d3bfc17e 不是）；RUNBOOK §3「全部 rc=0」和 BACKLOG §0.3「smoke 0 failed」对它认可的那几条不适用。第 1 项的新分支不用这条，巡检必须 0 失败。
  - 第 9 项照本条写明的内容改 SPEC、ENGINEERING（§9.2、§9.7、§9.9、§13，以及表里写「只在生产执行」的那几处）和材料分支 RUNBOOK §12 第 9c 条末尾一句；其中 ENGINEERING §9.2 的领取间隔从 14 分钟改成 12 分钟（第 9 项 g，依据第 2 项 b）。第 2 项 i 在 #380 上改仓库根 RUNBOOK.md 的「Community P4」「Reply notice switch」两节，另加「CAACI events sync」一节。第 2 项 b 给 api/background-jobs.js 的 `call` 加一个可选的第三个参数（不传时与现在逐字等价）。
  - 改已有断言或钉值的预期只限：仓库根 README.md 第 91 行的迁移计数句和 scripts/release-migration-count-boundary.test.mjs 第 37 行的计数（185 改 186，第 2 项 a）；api/_test-module-loader.mjs 的 SHARED_MODULES 清单（第 2 项 d、第 6 项）；scripts/app-direct-table-acl-boundary.test.mjs 第 49–75 行的直读表清单（第 3 项，只加 'community_event_sync_state' 一项，放在 `.sort()` 排出来的位置）；app/smoke/mp-component-wxss-boundary.test.mjs 的胶囊用例（第 5 项 a，只加严）；app/smoke/viewport-inset-consumers.spec.ts 根高度用例（第 1 项 b，只加一条前置断言）；app/smoke/pages.smoke.spec.ts（第 1 项 a，只加夹具和用例）；app/smoke/community-events.spec.ts 第 207 行（第 4 项，只把 1280 那一档的期望改成「筛选条顶边等于页头底边，±1px」，390 那档仍是 ≤1px，第 205、206、209 行不动）。其余现有断言真因此翻转的，不改，记进 STATUS_LOG 交 supervisor。
  P3（#379）本批不动。supervisor 合并第 1 项的 PR 以后 origin/main 前进，照 BACKLOG §14 第 2 行的前一种处理（更新 STATUS 的基线，继续），P4 本批不合 main。其余规则一条都不放开。用号照第 0 项。本条下发前过了独立审阅，按审阅意见改过。
  0. **背景（照抄进 STATUS；照抄前用 `gh pr view <号> --json state,mergeCommit,baseRefName,isDraft` 核一遍）。**
     - 第十二批验收：supervisor 做了五个维度的独立核查（P4.6 迁移、P4 客户端、门禁、P3 与视口后续、报告与过程），最后由覆盖审阅逐项核。没有阻断项，也没有 major。在 tony-ws 自己的目录里复现了：P4 fe80882c 全量 TEST 2981/2980/0/1、pg_skips 0，smoke 729 条 720 passed、8 failed、1 skipped（8 条都是首页、广场、活动页、发起页的浅色深色巡检，Received 每一行都属于三种 stub 主机报错，community-events.spec.ts 同一次 0 失败），主包 1,468,020；:699 ×60 60/60；L-SQL 185/185、P3_TOTAL 703/703、EV_TOTAL 855/855、MEV_TOTAL 38/38，VERIFY_20261122035253 的 NOTICE 是 enabled=f；P3 4e7bd214 TEST 2800/2799/0/1、主包 1,422,771；视口 cca63d95 TEST 2664/2663/0/1、主包 1,381,447，viewport-inset-consumers.spec.ts ×10 50/50、0 跳过；三个 head 的 manifest 全部核对通过，五条冻结迁移逐字节相同。
     - 上线进度【supervisor 做】（UTC）：2026-11-23 07:47:52 把 #383 改成 ready 并 squash 进 main（d3bfc17e，树 ed33cf3f 与 cca63d95 相同，提交说明手写，不带 sisyphus-dev-ai 那一行）；只动了测试和注释，生产不用发布，仍是 dpl_9KmHcW（9171976e）；main 上 run 45133719064 七个 job 全过。
     - 核查发现、本批要修的：胶囊静态用例只查有没有那条声明，不查它是不是排在 `padding` 简写之后（第 5 项 a）；发起页提交失败那条路径上 `stored.persist()` 的结果没人看（第 5 项 b，第十二批之前就有）；视口根高度用例只因为首页内容碰巧比视口高才会红，没有断言这个前提（第 1 项 b）；第十二批 6h 那份已知缺口清单漏了 U+034F 和 U+206A–U+206F，也没写标题、说明同样能显示成空白（第 9 项 a）；STATUS 第 34 条和 CI 那一行过期（第 9 项 b）；FINAL 第十二批一处 L 号、一条 17a 的【OMO自决】、scan17d.log 第 25 行（第 9 项 c）；第十二批终审子任务 st_01a206bf 用 subagent_type 派出、没带 category（第 0 项用号那一款）。
     - 账本：supervisor 2026-11-23 08:30 UTC 前后只读核过，生产和 staging 的账本里都没有 20261120100354、20261120122054、20261122035253。
     - 用号（更正 D-58 第 0 项的上限）：ChatGPT login-3 不设上限，用到 OMO 自己在 95% 跳号为止（Eric 2026-11-22 23:53 CT 原话见抬头；reset 由 Eric 做，supervisor 提醒他）；Claude 各号 7d 上限仍是 85%，顺序 default → account-2 → account-5 → account-4，account-3 登录过期排最后；ChatGPT default、login-2 登录已过期，等 Eric 重新接回。主会话在 chatgpt-subscription/gpt-6-astra 上。用量由 supervisor 看，OMO 不查用量、不切号、不切模型、不改 ~/.omo。子任务的类别（只用 D-57 第 10 项那 7 个，派子任务一律带 category，不用 subagent_type 代替）、开工时只读跑 `omo doctor --models` 核对、失败后最多改派一次、出现 fallback 或换号时记一行，都照 D-57 第 10 项，额度数字以本项为准。停下以 supervisor 的通知为准，停下时照 D-51 第 1 项把已完成的部分写进 STATUS 和 FINAL。
  1. **main 上的本地巡检夹具（新分支 codex/community-smoke-stub-20261123，从 d3bfc17e 开，目录 ~/work/illini-smoke-stub，umask 022 建，草稿 PR，base main）。** 推送这个表外分支由本条抬头授权。
     - 现状：本地门禁（run-checks.sh）编译时 VITE_SUPABASE_URL 是 `https://00000000000000000000.supabase.co`，这个主机在任何环境都不存在；app/smoke/pages.smoke.spec.ts 第 192 行起的浅色、深色巡检里，首页和广场会请求它，每次 4 条（P4 上 8 条）因为 stub 主机报错而失败，每批都要按 D-56 第 5 项逐条豁免。CI 的 public sweep 用真实后端（ci.yml 第 392 行），不受影响；CI 里唯一用 stub URL 跑浏览器的那一步只跑 playwright.production-admin.config.ts，不含 pages.smoke。
     - a. 夹具（只装在第 192 行起那组巡检用例上：在第 198 行 `const errs = attachConsoleCollector(page)` 之后加一行装夹具，夹具往这个 errs 里推；用例其余行不动，文件里其余用例不装）：
       - 启用条件写成一个纯函数（名字【OMO自决】），输入是 `supabaseUrlForBuild()`（app/smoke/supabase-ref.ts）的值和 `process.env`：URL 的 origin 是仓库里的三个 stub origin 之一（`https://00000000000000000000.supabase.co`、`https://ci-stub.supabase.co`、`https://pre-push-stub.supabase.co`），并且 `GITHUB_ACTIONS` 不是 `'true'`，才返回 true。返回 false 时一行 route 都不装。
       - 表读只认一张写在 spec 里的显式表名单，名单按实际请求填（预计至少 items、posts；以改之前那次巡检的 Received 为准），每一项注释写明哪个页面在什么时候读它。名单内的 `GET`：普通请求回 200、`[]`；请求头 accept 是 `application/vnd.pgrst.object+json`（`.single()`）的，照真实 PostgREST 对零行的回法回 406 和 PGRST116 的 JSON，不回数组。名单内的 `HEAD`（计数）：回 200、`content-range: */0`。HEAD 的响应头带 `content-range: */0` 和 `access-control-expose-headers: content-range`（#380 上 app/smoke/community-events.spec.ts 第 98–101 行就是这么写的；这个文件不在 d3bfc17e 上，到 ~/work/illini-events-20261120 里看）。
       - `POST /rest/v1/rpc/<名字>`：只认一张显式表 STUB_RPC（名字 → 响应正文），main 上照实际需要填（预计为空），每一条注释写明理由。
       - 名单外的表、表外的 RPC 和其余路径（auth、storage、functions 等）一律回 501，并且由夹具自己往 errs 推一行 `unstubbed <方法> <路径>`（这个前缀只有夹具会写），让用例红并点出路径；页面真的请求到了，把它加进名单或 STUB_RPC 并写明理由，不做一律放行。
       - WebSocket 也连 stub 主机的，用 `page.routeWebSocket` 接住后直接关闭，只写一行测试输出（console.log），不进 errs。IGNORE 一条都不加、不改。
       - 两条新用例：① 纯函数的表格测试：三个 stub origin 加 `GITHUB_ACTIONS` 未设时为 true；同样三个 origin 加 `GITHUB_ACTIONS='true'` 时为 false；一个真实形状的 `https://<20 位小写>.supabase.co` 为 false。② 夹具自检：在 about:blank 上做，不打开应用；不看启用条件，直接对 stub origin 装上同一个夹具，用 page.evaluate 发 fetch 到 stub origin 的一个表外 RPC（名字【OMO自决】，例如 `__not_stubbed__`），断言 errs 里出现那一行 `unstubbed POST …`。② 在本地和 CI 上都照跑、都不碰真实后端，skipped 数不变。
       - 对照（每个单独做、记日志名，撤掉后核 spec 的 sha256 与对照前相同）：改之前在 d3bfc17e 上跑页面巡检，记下失败条数和标题（预计首页、广场浅色深色 4 条）；加夹具后这几条通过；临时拿掉装 route 那一行，这几条照旧红；临时让 items 回 500，首页巡检必须红（5xx 不在 IGNORE 里）；临时删掉纯函数里的 `GITHUB_ACTIONS` 判断，用例 ① 必须红；临时让表外 RPC 回 200 且不推 errs，用例 ② 必须红。
       - 另做一次诊断，只记录不下结论：改之前的失败里有一类 `pageerror: … Fetch API cannot load …`，用一次 `route.abort()` 跑首页，记下这一行还出不出现、调用栈指向哪里，写进 STATUS_LOG，供以后判断应用里是不是有没接住的请求。
     - b. app/smoke/viewport-inset-consumers.spec.ts 根高度用例（d3bfc17e 第 144–159 行）：在等值断言之前，先断言页面内容确实比视口高（`document.documentElement.scrollHeight > document.documentElement.clientHeight`，820×1180 和 820×830 两档都断言）。原因：现在这条用例只因为首页内容碰巧比视口高约 50px 才会在 `html, body { height: auto }` 下变红，内容一旦装得下视口，它就不会红了。对照：临时注入一段让首页内容装得下视口的 CSS（写法【OMO自决】，写明理由），这条前置断言必须红；撤掉再绿；原来那个「只注入 `html, body { height: auto !important }`」的对照照旧要红。
     - c. 门禁：`SMOKE_SPECS="$(cd ~/work/illini-smoke-stub/app/smoke && ls *.spec.ts | grep -v -e compiled-chunk-recovery -e compiled-draft-persistence | tr '\n' ' ')" $RC ~/work/illini-smoke-stub install typecheck h5 h5accept mp mpci migrations test smoke npmaudit`，同一行跑完。要求：smoke 0 failed、skipped 照旧 1，Running N 等于 569 加本项新增的用例数；TEST 2664/2663/0/1、pg_skips 0（本项不加 node 测试，有增减用 git diff 解释）；mpci 主包仍是 1,381,447（本项不改应用代码）；另跑 `:699 --repeat-each=60`，60/60。推送前照 §12 第 17d 条扫；开草稿 PR，正文照实写 a、b 的对照结果和 a 的诊断。PR 上的 CI 必须全绿（public sweep 用真实后端，夹具不启用）。CI 红了的：读日志找原因，修好、在本地重跑这一行门禁通过后，可以再推送一次（第二次）；还红就停，STATUS_LOG 记下 run 号和原因，交 supervisor。合并由 supervisor 做，squash 说明手写。
     - d. 合并以后的两条规则，现在就写进 STATUS 阻塞第 31 条：含这个夹具的 head 上，D-56 第 5 项的四条件豁免和 D-57 第 11 项关于 pages.smoke 的那一款不再适用，巡检必须 0 失败；P3、P4 以后合 main 时，先普通 `git merge`，再单独一个提交把它们的页面新读的表和 RPC 加进名单和 STUB_RPC（P4 至少有 `list_community_events` → `[]`、`community_member_events_open` → `false`、表读 community_event_sync_state），每条写明理由，不夹带在合并提交里。本批 P3、P4 不合 main，所以两个 head 上照旧按 D-56 第 5 项判。
  2. **P4.4 CAACI 活动同步的服务端（#380，目录 ~/work/illini-events-20261120）。** 本批写代码、测试和 L-SQL，真实请求挂起。开工照 D-57 第 3 项核对：工作区干净，HEAD 和远端都是 fe80882c。合同照 ENGINEERING §9.2、§9.9、§9.10，下面只写补充和改动。
     - a. 新迁移 A：`supabase/migrations/<UTC 时间戳>_community_event_sync.sql`，时间戳晚于 20261122035253。内容只有 §9.2 的三个函数：`claim_community_event_sync(source_in text, interval_in interval) returns boolean`、`apply_caaci_event_snapshot(complete_in boolean, rows_in jsonb) returns jsonb`、`finish_community_event_sync(source_in text, outcome_in text, error_code_in text) returns boolean`。三个都返回能 JSON 解析的值，不用 void：background-jobs 的 rpc() 对每个响应都 parseJson，PostgREST 对 void 函数回 204 空正文，会被当成 provider_malformed；同步模块对 claim、finish 的结果只认 `=== true`。三个都是 SECURITY DEFINER、owner postgres、`SET search_path = pg_catalog`，REVOKE PUBLIC、anon、authenticated，EXECUTE 只授 service_role。20261120122054、20261122035253 建的表和其余对象，授权、约束、触发器、策略一样都不改；20261120122054 第 262–267 行写明 caaci 行的写入方留给以后的迁移，就是这一条。按 ENGINEERING §5.0 配 PRECHECK、VERIFY、REGRESSION 三件套：VERIFY_A 只钉 A 自己的东西（三个函数的 md5、`pg_get_function_result`（boolean、jsonb、boolean）、SECURITY DEFINER、owner、search_path、EXECUTE 授权；每个函数先比 `pg_get_function_result`，再比 md5 和其余属性）；「A 没动别的对象」由第 10 项在 A 之后再跑一次 VERIFY_20261122035253 来证明。同一个提交里（ENGINEERING §5.0 第 1 条）：迁移 A、三件套、manifest.sha256 末尾追加 A 一行、仓库根 README.md 第 91 行的计数句（只改总数 185 → 186 和 2026-11 那一项，88 条三位数历史迁移等不变的分项不动）、scripts/release-migration-count-boundary.test.mjs 第 37 行 185 → 186。
     - b. supervisor 先定下的几件事（不留给现场判断，第 9 项 g 写进 ENGINEERING §9.2、§9.9）：
       - 领取间隔：CAACI 用 12 分钟，不是 14 分钟。这个值在同步模块里是一个导出的常量（名字【OMO自决】），调 claim 时用它，测试也从模块里读它，不在测试里另写一个数。理由（推算，不是实测）：官网响应带 `cache-control: public, max-age=60`，cron 每分钟一次、触发有 0–10 秒抖动，claim 用严格小于（`last_attempt_at < now() - interval_in`，照 §9.2）；14 分钟时最坏约 31 分钟才转 unavailable，超过 DoD ③ 的 30 分钟，12 分钟约 27 分钟。节奏测试（node，确定性，不用随机数）：按上面的规则模拟每分钟一次的 cron，抖动取对手序列——claim 成功的那一拍取 10 秒，其余各拍取 0 秒（另跑全 0、全 10 两组作对照）；缓存一律按最坏 60 秒；把「撤下」放在一个完整周期内每一秒各试一次，最长延迟必须 ≤ 30 分钟；临时把模块里的常量改成 14，这条测试必须红。claim 在表里没有 source_in 那一行时插入它并返回 true（community_event_sync_state 没有种子行，20261120122054 第 247–253 行；照 §9.2 字面写成 UPDATE … WHERE，没有行就永远是 false，开关打开后同步一次都不会跑，也不报错）：写成一条 `INSERT INTO public.community_event_sync_state AS s (source, last_attempt_at) VALUES (source_in, now()) ON CONFLICT (source) DO UPDATE SET last_attempt_at = now() WHERE s.last_attempt_at IS NULL OR s.last_attempt_at < now() - interval_in RETURNING true`（search_path 是 pg_catalog，表名写全 public.），没返回行就是 false；source_in 不是 caaci、campus 的，照表约束报 23514。finish 不写 last_attempt_at。
       - 被拒的行：apply 对每一行在自己的子事务里写（plpgsql 的 BEGIN … EXCEPTION 块），EXCEPTION 只接 23514、23502、23505、22001、22023 这几类（约束、非空、唯一、超长、审核；审核报 22023），其余照常抛出，整份 apply 失败、本次记 failed。被拒的行照样算「看到了」：原来是 visible 或 hidden 的，清零 missing_checks、清空 missing_since，字段不更新，可见性不变；原来是 unavailable 的，保持 unavailable，missing_checks、missing_since 都不动（清零会撞 community_events_unavailable_check，20261120122054 第 207 行；改回 visible 又会把撤下前的旧时间、旧地点重新列出来）。被拒的行计入返回值的 rejected 数；有 rejected 行时 last_outcome 照常（ok 或 partial），last_error_code 写 `rows_rejected`。
       - key：normalizeCaaciEvents 现在遇到任何一条 id 不是 UUID 就整份回 bad_json（api/_community-events.js 第 118–124 行，api/_community-events.test.mjs 第 81–85 行钉着），这一点不改。它的 UUID 正则不分大小写，而 caaci 行的约束只认小写（20261120122054 第 211–212 行），所以同步模块在投影成数据库行时把 source_key 转小写（不改 normalizeCaaciEvents）。apply 一侧再防一道：rows_in 里只认 caaci 行和白名单列；只要有一行的 source_key 不符合 caaci 的格式，这一行计入 rejected，整份按 `complete = false` 处理（只 upsert 其余行，不记缺席，last_outcome 记 partial），防止一份坏数据把所有行都记成缺席。
       - last_success_at：finish 的 outcome 是 ok 或 partial 时写 last_success_at；failed 时不写，只写 last_outcome 和 last_error_code。
       - 开关只认 `process.env.COMMUNITY_SYNC_CAACI_EVENTS === '1'`；没设或是别的值时，同步模块直接返回，不请求、不调任何同步 RPC、不写 sync_state，background-jobs 返回的 JSON 的键与现在逐个相同。开关打开时 background-jobs 的 counts 里多一个键（名字【OMO自决】），值是本次的 outcome，没到间隔时是 `not_due`。开关只设在 Vercel 的 Production 环境：`releasedCron` 在非生产环境也会跑 background-jobs（api/_cron-release.js 第 75–79 行），ENGINEERING 里「只在生产执行」的说法照源码改准。
       - 预算：background-jobs 剩余预算大于 12 秒才调同步模块；不足 12 秒跳过的，counts 里那个键写 `skipped_budget`。`call` 加一个可选的第三个参数 timeoutMs，写成 `rpc(origin, name, args, timeoutMs == null ? timeLeft() : Math.min(timeoutMs, timeLeft()))`，不传时与现在逐字等价，现有调用一处都不改。模块收 deadline、call 和一个 fetch 参数（background-jobs 传全局 fetch，测试传替身），不收 serviceCall，自己不读 Supabase 的密钥、不自己拼 RPC 请求。claim、apply、finish 三步都把 `min(5000, deadline - Date.now() - 5000)` 作为 call 的第三个参数；上游请求用 fetchBounded，timeoutMs 取同一个式子；这样后面的 purge 和 background_job_status 至少还有 5 秒。某一步开始前这个值不足 1000 毫秒的，停在这一步之前：本次 outcome 记 failed、码记 `deadline`，counts 里那个键写 failed，照下一款报 Sentry；已经 claim 的，finish 同样放不下，只记日志、不调 finish，所以 `deadline` 不会写进 sync_state，下一次要等满间隔才会再 claim（这两点写进 §9.2）。
       - 同步模块从不往外抛：任何错误都归成一个码，调 finish 记 failed；finish 本身失败的只记日志。background-jobs 外层的 catch 会把整个任务变成 503（background-jobs.js 第 283–288 行），所以同步的错误不能走到那里。outcome 是 failed 或 partial，或者本次 rejected 大于 0 时，background-jobs 照它现有 reportToSentry 的用法报一次，不然开关打开后一直失败、一直只拿到部分、或者一行改期一直被拒，都没人知道：message 固定写 `community events sync needs attention`，extra 只放 `{ outcome, code, rejected }`（code 是本次的错误码：调了 finish 的就是传给它的 error_code_in；没调 finish 的 `deadline`、`claim_failed` 照样写）；报的位置放在 background_job_status 之后、return 之前（和 media needs retry 那条同一位置，background-jobs.js 第 274–281 行），不放在同步和 purge 之间（reportToSentry 最多等 2 秒，api/_sentry-report.js）。claim 本身报错的，outcome 记 failed、码记 `claim_failed`，不调 finish；这种情况不受间隔限制，每分钟报一次，和外层 background worker incomplete 的现有做法相同，所以 RUNBOOK「CAACI events sync」的前提（四条迁移都已应用并 VERIFY）要写明这一点。
       - 错误码：§9.9 已有的照用；CAACI 回 404 记 `http_404`，回非边缘的 403 记 `http_403`，回别的 4xx 记 `http_4xx`，200 但不是 JSON 记 `bad_json`，预算不够记 `deadline`，claim 报错记 `claim_failed`；这几个补进 §9.9 的表。§9.9 的 http_404 那一行改写：学校方式 A 照旧按 §9.3 记缺席；CAACI 的 404 和 http_403、http_4xx 一样，已入库的行不动、last_outcome = 'failed'。
     - c. 新文件 `api/_community-events-sync.js`：照 §9.2 的请求（`fetchBounded`，地址固定 `https://caaciorg.com/api/public-events?window=recent`，超时照 b 的预算规则、最多 5 秒，上限 256 KB，`redirect: 'manual'`，请求头只有 `accept: application/json` 和 `user-agent: CornfieldSync/1 (+https://www.illinimarket.com)`）；`normalizeCaaciEvents` 之后投影成数据库列的白名单，starts_at、ends_at 投影时一律写成 `new Date(v).toISOString()`，source_key 转小写（`normalizeEventCard` 输出的是卡片形状，带 partner_name_zh、allowed_link_hosts、comment_count 等，不能直接交给 apply）；然后 apply、finish。日志、Sentry 和 finish 的参数里只有状态码和分类码，不出现上游正文。
     - d. 接线：api/background-jobs.js 在孤儿上传清理的循环结束之后、`purge_completed_background_jobs` 之前（fe80882c 第 268、269 行之间）。同一个提交里把 `_community-events-sync.js`、`_community-events.js` 以及它们传递引入的 api/_*.js 加进 api/_test-module-loader.mjs 的 SHARED_MODULES（不加的话，内联加载 background-jobs.js 的套件会挂，例如 _background-jobs.test.mjs、_cron-monitor.test.mjs），改完跑全量 `test`，不只跑新文件。`vercel.json` 不改，不新增 cron；scripts/vercel-function-boundary.test.mjs 的函数清单和 api/_edge-redirect-runtime-boundary.test.mjs 的 EXPECTED_EDGE_FILES 都不变；api/ 顶层的密钥兼容守卫（api/_supabase-key-compat-boundary.test.mjs）照旧通过。
     - e. 本批不对 caaciorg.com 发任何请求（P4.3 没上线；RUNBOOK §12 第 2 条那一次只读 GET 留到 P4.3 上线以后）。新文件 `scripts/sync-community-events.mjs --dry-run --source caaci`：只 GET 一次、打印归一化结果、不读数据库的环境变量、不写库；这个脚本只实现 `--dry-run --source caaci` 一种调用，别的参数一律打印用法、退出码 2；脚本里不出现 SUPABASE_ 开头的环境变量名，单测里 grep 一次。本批只用注入的 fetch 写单测，不实跑真实请求。DoD ④ 和证据 dry-run.json 记「部分，等 P4.3 上线」。
     - f. node 单测（`api/_community-events-sync.test.mjs`，全部用 fixture 驱动，测试期间真实 `fetch` 调用 0 次）：发往 caaciorg 的那一个请求只有 accept 和 user-agent，没有 authorization、cookie（断言限定在上游请求上，Supabase 的 RPC 本来就带 apikey 和 Authorization）；开关没设时 fetch 0 次、同步 RPC 0 次、background-jobs 响应的键与基线相同；开关打开但 claim 返回 false 时不发请求；同步模块内部抛错时 purge 照常执行、background-jobs 返回 200；预算（两条都用换掉 Date.now 的假时钟，照 api/_background-jobs.test.mjs 第 274–292 行不睡眠的写法）：① 模块单测：进入时剩 12.5 秒，假 call 和上游替身每次把时钟拨前 2 秒后返回；断言 claim、上游、apply、finish 收到的超时依次是 5000、5000、3500、1500（call 看第三个参数；上游那一次用 node:test 的 mock.method 包住 globalThis.setTimeout，记 fetchBounded 交给它的时长）。② background-jobs 整体用例：在 claim_chat_media_orphan 的替身里把时钟拨到剩 12.5 秒；claim 替身拨前 4.9 秒后回 true，上游替身拨前 2.5 秒后回一份合法的 200 JSON，这时 apply 的值是 100 毫秒；断言 apply 和 finish 都没被调用，purge_completed_background_jobs 和 background_job_status 都被调用，响应 200，counts 里那个键是 failed，Sentry 报了一次、code 是 deadline。对照：临时去掉「不足 1000 毫秒就停」那道检查，② 里「apply、finish 都没被调用」必须红；临时让三步不传第三个参数，① 必须红；RPC 替身对 finish 回空正文时，模块只记一行日志、不再调第二次 finish、不往外抛，background-jobs 返回 200；有被拒的行、partial、failed 各报一次 Sentry，ok 且 rejected 为 0 时不报；上游给非 ISO 但 Date.parse 能解析的时间时，进 apply 的已是 ISO；第 b 项每个错误码各一条（http_403_edge 用 caaci-edge-403.html，另有 http_403、http_404、http_4xx、http_429、http_503、http_5xx、timeout、too_large、upstream_redirect、bad_json、schema_mismatch、unexpected_private_fields、deadline）；拿 caaci-500-upstream.txt、caaci-edge-403.html 的正文当探针，日志、Sentry 参数和 finish 的参数里都找不到它们；大写 UUID 的 id 进 apply 时已是小写；第 b 项的节奏测试。
     - g. 数据库用例分两处：
       - 快照用例写进 A 自己的 supabase/_ops/REGRESSION_A（L-SQL 回放后跑），结尾照 REGRESSION_20261120122054 第 591 行的写法打一行 `SYNC_TOTAL|cases=…|pass=…|fail=…`。用例：complete、partial、连续两次 complete 缺席转 unavailable（照 caaci-missing-twice）、缺席一次后又出现时计数复位、unavailable 行重新出现时改回 visible、hidden 行可见性不变、179 天窗口、改期写 previous_starts_at 和 48 小时内的 review_flag、claim：表里没有 caaci 行时第一次为 true 并建出这一行，紧接着第二次为 false，last_attempt_at 正好 12 分钟前为 false、再早 1 秒为 true，last_attempt_at 为 infinity 时为 false；finish 写入的三列（含 failed 不写 last_success_at，finish 不动 last_attempt_at）、被拒的行（一行地点触发审核关键词）不被记缺席、unavailable 行重新出现但被拒时仍是 unavailable 且计数不动、一行 source_key 格式不对时整份按 partial、EXCEPTION 名单以外的错误让整份失败、anon 和 authenticated 不能 EXECUTE 这三个函数（照 REGRESSION_20261120122054 第 153–159 行用 has_function_privilege 从目录读，不在 SET ROLE 下去调：本地镜像上没有 EXECUTE 的调用会让后端 SIGSEGV、整库重启，STATUS 阻塞第 19 条）、service_role 仍然没有两张表的 INSERT 和 UPDATE。
       - node 测试（计入 TEST）：从表里没有 caaci 行的状态开始，两个连接同时 claim 只有一个拿到 true，照 scripts/community-events.test.mjs 第 552 行一带两个连接同时开讨论的写法；以 anon、authenticated 真的去调三个函数，断言报 42501（普通 PostgreSQL 上照常报错）。夹具：在 scripts/fixtures/community-member-events-database.mjs 的 startMemberEventsDatabase() 之后再应用 A（新导出一个函数，名字【OMO自决】），不另起一个从头的夹具。REGRESSION_20261120122054 不改，EV_TOTAL 仍是 855/855。
     - h. 契约握手：在 tony-ws 上用 caaciorg 28d59b1 自带的测试桩跑一次 public-events handler，得到一份合成响应，交给 `normalizeCaaciEvents`。照 L41 的做法：除 `npm ci` 以外全程 `--network none`，输出写盘前逐行脱敏（caaciorg 源码里有官网库标识，D-42 第 2 项 a）；临时脚本放 ~/work/evidence/D59/，不进仓库。结果在 STATUS_LOG 里逐字段对照 §9.1（字段名、类型、可空、链接形状）；对得上的，把这份响应里的文字字段换成 fixture 规则要求的合成文字（邮箱只能是 organizer@example.test，summary、summary_en、summary_zh 只能是 `Synthetic description.`，api/_community-events.test.mjs 第 229–246 行；标题、地点也换成合成文字），保留字段形状，提交成新 fixture（名字【OMO自决】）并加一条单测；对不上的，记下差异交 supervisor，不改 fixture 去迁就。
     - i. 仓库根 RUNBOOK.md：「Community P4」一节的应用步骤（fe80882c 第 542–552 行一带）加上 A 这一步，「Before pull request #380 is merged」那句（第 558–560 行一带）改成四条迁移；「Reply notice switch」第 1 步（第 672–675 行一带）里「afterwards」那句照 A 之后的实际顺序改准；另加一节「CAACI events sync」，只写开关：打开的前提（四条迁移都已应用并 VERIFY；P4.3 已上线、从工作站 GET 一次返回 200 JSON），Eric 在 Production 环境设、删 `COMMUNITY_SYNC_CAACI_EVENTS` 的步骤，设、删之后都要有一次新的生产部署才生效（同 RESEND_WEBHOOK_SECRET 那一节），部署照 E13；要立刻停、不等部署的，在 SQL 编辑器以 postgres 执行 `INSERT INTO public.community_event_sync_state (source, last_attempt_at) VALUES ('caaci', 'infinity') ON CONFLICT (source) DO UPDATE SET last_attempt_at = 'infinity'`（还没同步过、没有这一行时也生效），此后 claim 一直是 false（严格小于，finish 不写 last_attempt_at），恢复时改回 NULL；打开后怎么看 `community_event_sync_state` 那一行的 last_outcome、last_error_code，关掉以后已入库的 caaci 行会怎样（不再更新，也不再记缺席）。应用顺序只写在「Community P4」一处，新节引用它。
  3. **P4.4「上次核对」灰字（#380）。** 两处都读 `community_event_sync_state` 的 `source, last_success_at`（anon 可读，20261120122054 第 330–333 行），读法用 `supabase.from('community_event_sync_state')` 这种字面量写法，并把它加进 scripts/app-direct-table-acl-boundary.test.mjs 的直读表清单（抬头已授权；同一文件第 79–81 行拼进来的 20261120122054 已含 `public.community_event_sync_state`，第 82–84 行的循环不用改）。和活动列表同时请求，不等它、不挡列表。本批只做 CAACI：方式 A 的学校活动不写 sync_state 的 campus 行（ENGINEERING §9.3），「学校超过 26 小时」那一支归 D-60。
     - 列表页底部：CAACI 那一行的 last_success_at 早于 2 小时前时，显示一行 12px、`--ink-quiet` 的灰字（SPEC 第 640、764 行）。没有这一行、last_success_at 为空、或读取失败时，一律不显示，列表照常。key 用 SPEC §11 已有的 `events.empty.*`（「6.7.12 各行」）下的 `events.empty.stale`，不改 SPEC §11；文案：中文「CAACI 活动信息上次核对：{when}」，英文「CAACI event info last checked {when}」（{when} 的写法见本项第三款）。
     - caaci 行的详情页第 11 行：「来源信息核对于 {when}」（SPEC 第 673 行，key `events.checkedAt`，SPEC 第 1303 行），13px、`--ink-quiet`，取 CAACI 那一行的 last_success_at；没有就不显示这一行；member、partner、campus 行都不显示（campus 行的第 11 行要 last_checked_at，等 D-60 的迁移）。
     - {when} 一律按 America/Chicago，照活动页其他绝对时间的写法带 CT：中文「11月12日 14:05 CT」，英文「Nov 12, 2:05 PM CT」；和今天不在同一年时带年份（相对 SPEC 第 673、764 行例文的偏差，记进 ⑧）。用 app/src/utils/eventTime.ts 现有的函数（详情页第 111 行已经在用它），没有合适的就在 eventTime.ts 里加，不用 campusTime.ts（iOS 小程序的 JSC 没有完整 ICU，campusTime.ts 第 122–130 行写了这个风险）。
     - smoke：列表页新鲜（不显示）、过期（显示，中英文时间格式各一次）、没有状态行（不显示）、读取回 500（不显示，列表照常）；详情页 caaci 行显示第 11 行、member 行不显示；各做一次变异对照（例如把 2 小时的判断反过来、让 member 行也显示），必须红。
  4. **P4.8 活动页的桌面页头和布局（#380）。** SPEC 第 212 行：宽度 ≥1024px 时，活动页（pages/events/index、pages/event/*）用 §5.2 的 56px 页头，不显示 AppSidebar。现在 events/index.vue 第 2–16 行、event/detail/index.vue 第 2–14 行、event/create/index.vue 第 2–5 行都渲染 AppSidebar（appendix/visual/P4.8/ 的 1280 截图能看到左栏；FINAL 第 729 行一带记过这个缺口）。
     - 页头用现有的 app/src/components/CommunityHeader.vue（plaza/index.vue 第 14–28 行传 `:desktop`），不另写一个。它现在把「社区」写死成当前项（第 23 行 cx-nav-on），给它加一个表示当前项的 prop，默认值让广场的行为、DOM 和样式一点不变，活动页传「活动」。它发出的事件，活动页这样接：board 用 app/src/api/communityNavigation.ts 的 openCommunityBoard；all 先设 `communityNavigation.pendingView = 'all'` 再 switchTab 到广场；home 先设 `communityNavigation.pendingView = 'home'` 再 switchTab 到广场（不设的话，广场保持上次的视图）；compose、search、login 等其余事件至少切到广场或照广场的做法处理，不留点了没反应的按钮；当前项是「活动」时，在活动列表页上点「活动」不跳转（详情页、发起页上点它回列表的，写法【OMO自决】，不往栈里再压一层同一页）。app/src/pages/plaza/ 下一个字节都不改（`git diff fe80882c -- app/src/pages/plaza/` 为空，写进 STATUS_LOG）。CommunityHeader 只在 H5、宽度 ≥1024px 时以 desktop 形态渲染；小于 1024px 和小程序上，活动页的现有页头一点不变，不渲染 CommunityHeader 的手机形态（它第 79 行起的 48px 顶栏和板块条）。
     - 吸顶：SPEC §5.2 要求页头吸顶。广场靠 page-lock 内层滚动，CommunityHeader 的 .cx-hdr 只是 position: relative；活动页整页滚动，照搬过来页头会跟着滚走。活动页三处在 H5、≥1024px 时用一层 view 包住 CommunityHeader，在该页自己的样式里写 `position: sticky; top: 0; z-index: 30`；CommunityHeader.vue 的 .cx-hdr 规则不改，广场不受影响。列表页来源筛选 .ev-chips 在 ≥1024px 时改成 `top: 56px`，小于 1024px 和小程序照旧；community-events.spec.ts 第 207 行照抬头那一款改。
     - AppSidebar 照 plaza 第 3415–3419 行用 CSS 在 ≥1024px 时藏起来，不用 v-if 去掉。列表页在 ≥1024px 时去掉返回键；详情页、发起页的返回键保留。`.header-title`（列表页标题行「活动」22px）保留，community-events.spec.ts 第 146、226 行的断言不改。
     - 对照 SPEC 第 644 行核桌面 1280 的其余布局（容器 1200、主栏 876 / 侧栏 300、来源筛选、右侧描边按钮「发起活动」、侧栏 S1「来源怎么看」和 S2「想发起活动？」），缺的照 SPEC 补，每一处在 STATUS_LOG 写明改了什么；和 SPEC 不一致又不打算改的，写明理由交 supervisor。
     - 测试：1280 下 CommunityHeader 可见、「活动」是当前项、AppSidebar 不可见（computed display 或不在视口里，二选一写明）、列表页没有返回键、在活动列表上点「活动」页面栈长度不变；滚到列表底部后页头仍在视口顶部，筛选条在页头下方，CAACI 筛选能点；768 和 390 下现有行为不变；广场 1280 下「社区」仍是当前项，`.cx-hdr` 的 outerHTML 去掉 data-v-* 属性后与改之前相同。各做一次变异对照（让 1280 也显示 AppSidebar、把当前项传回「社区」、去掉包层的 sticky），必须红。mpci 之后核小程序产物：pages/events/index、pages/event/detail/index、pages/event/create/index 三页的 .json 里 usingComponents 没有 CommunityHeader，.wxml 里没有 community-header 标签，结果记进 STATUS_LOG；变异对照：临时去掉 `#ifdef H5`，这条必须红。mpci 主包的变化量写进 STATUS 主包表并逐项解释。
  5. **第十二批的两处小修（#380，合成一个提交）。**
     - a. 胶囊用例加严（app/smoke/mp-component-wxss-boundary.test.mjs 第 128–144 行一带）：只保留 MP-WEIXIN 分支以后，两个文件里 `.header` 规则中最后一次设 `padding-right` 的声明（`padding` 简写也算设了 padding-right）必须是 `padding-right: var(--mp-navbar-right-pad, 0px)`。对照：两个页面各临时把 MP-WEIXIN 那段挪到 `padding` 简写之前，各红一次；撤掉后核两个 .vue 文件的 sha256 与对照前相同。
     - b. app/src/pages/event/create/index.vue（fe80882c）第 183 行，submit() 的 catch 里调 `stored.persist()` 不看结果；改成 `if (!stored.persist()) draftSaveFailed.value = true`，只置位、不清除（第 164 行那次照旧）。补一条 smoke：第一次写草稿成功、提交失败时那次写入失败，提示仍然看得到；变异对照：改回不看结果，这条必须红。
     - 这个提交不碰 supabase/ 下的任何文件。
  6. **P4.7 第二步的纯解析部分（#380）。** D-33 已按 D-43 代定 A（逐条收录）。只做不连网、不改库的部分：
     - `api/_campus-time.js`（照 ENGINEERING §9.3，复制 app/src/utils/campusTime.ts 的 campusWallClockToInstant）、`api/_campus-ics.js`（折行展开、反转义，只读 UID、SUMMARY、DTSTART、DTEND、LOCATION、LAST-MODIFIED 和 TZID，DESCRIPTION、ORGANIZER、CONTACT、URL 丢弃；全天和多场次规则照 §9.3）、api/_community-events.js 里方式 A 的链接解析（正则照 §9.3，日历 id 先查白名单，再做任何别的事）。`CAMPUS_CALENDARS` 保持 `[]`；不写 fetch 层、不发请求、不写迁移，这些归 D-60。_community-events.js 新引入的 api/_*.js 同一个提交里加进 SHARED_MODULES（第 2 项的同步模块会间接引到它们）。
     - fixture：api/__fixtures__/community-events/ 里现有的 campus 文件（campus-series-3.ics、campus-allday.ics、campus-dst-fallback-2026-11-01.ics、campus-dst-spring-2027-03-14.ics、campus-escaped.ics、campus-cancel-title.ics、campus-other-tz.ics、campus-404.html 等，api/_community-events.test.mjs 第 220–233 行核着它们存在）一个都不改。另加 DoD ⑤、⑥ 要的新文件（名字【OMO自决】，内容一律合成）：2027-03-14 没有 DTEND 的全天活动；DTEND 等于 DTSTART 的全天活动；跨夏令时的多日全天活动；DTEND 早于 DTSTART 的活动。CRLF 版本和超过 400 场的版本在测试里现场生成，不提交文件。
     - 测试（`api/_campus-time.test.mjs`、`api/_campus-ics.test.mjs`，照 §9.10）：DoD ② 的三个对照值；把 `_campus-time.js` 与 campusTime.ts 逐点比对——全年每 15 分钟一点，两个夏令时切换日的 00:00–04:00 每分钟一点——campusTime.ts 用 esbuild 加载，照 scripts/vercel-function-boundary.test.mjs 第 118–119 行的 appRequire 从 app 的依赖里取 esbuild，不往仓库根 package.json 加依赖；再拿 `Intl.DateTimeFormat`（timeZone America/Chicago）当独立参照。全天：2027-03-14 没有 DTEND 的，结束是 2027-03-15 香槟本地 00:00（不是 +24 小时）；DTEND 等于 DTSTART 的，按没有 DTEND 处理（不报错）；跨夏令时的多日全天，结束落在香槟本地 00:00；只有 DTEND 早于 DTSTART 的报 bad_ics。另测：多场次合并成一行（occurrence_count、starts_at、ends_at）、折行和反转义、格式错误报 bad_ics、取消标题写 review_flag、输出里没有 organizer、contact、description、TZID 不是 America/Chicago 报 campus_unexpected_tz、超过 400 场报 campus_too_many_occurrences、白名单为空时链接解析报 campus_calendar_not_allowed、测试期间 fetch 调用 0 次。
     - 仍开着：DoD ④（撤下判断）和 fetch、写库归 D-60；⑥ 末句「接源之前先查」要等能拿到整本导出；真实数据要等 Eric 确认 D-33 的使用条款。
  7. **P4.8 视觉验收（截图提交到材料分支）。** SPEC §9.6 的矩阵：活动列表、活动详情、首页「近期活动」三个页面 × 390/768/1280 × 浅色/深色 × 中文/英文，共 36 张，命名照 BACKLOG §0.4，只用 example.test 的合成数据。列表页那几张用「CAACI 同步已过期」的状态，让第 3 项的灰字出现在画面里；详情页用一条 caaci 行，让第 11 行出现；夹具里至少有一场已结束的活动和一场发起人已取消的活动（SPEC §9.6 最后一条）。
     - 拍法：截图脚本的源文件放 ~/work/evidence/D59/，不提交（playwright.config 的 testMatch 是 `**/*.spec.ts`，提交进去就会自动进 CI，而 CI 的 public sweep 已经逼近 45 分钟上限）。跑的时候把它临时拷成 app/smoke/<名字【OMO自决】>.spec.ts（保持未跟踪），只用 `SMOKE_SPECS="<这个文件>" $RC ~/work/illini-events-20261120 smoke` 单独跑：只有在容器里 /dev-env 挂着 axe-core（app/smoke/visual-audit.ts 第 16 行），visualAudit 的 axe 才不是 null。拍完先把截图从 app/test-results/ 拷到材料分支，再跑任何别的 Playwright（每次运行开始都会清空这个目录，第 10 项的 `:699 --repeat-each=60` 也算）；然后删掉这份拷贝，每次门禁之前核 `git status --porcelain --untracked-files=all` 为空（不删的话，门禁那一行的 `ls *.spec.ts` 会把它算进去）。夹具从 community-events.spec.ts 复制，审核用 visualAudit。
     - 每张图在 STATUS_LOG 记一行 `small=0 contrast=0 axe=0 overflow=0`（visualAudit 返回的四个字段，overflow 只核 390 那几张）；axe=null（日志里是 AXE color-contrast skipped）的不算通过。另核本批 #380 新增的 CSS 里没有 hex 字面量（SPEC §9.6 那一条）：`git diff fe80882c -- 'app/src/**/*.vue' 'app/src/**/*.css' | grep '^+' | grep -E '#[0-9a-fA-F]{3,8}\b'` 为空。
     - axe 不过的：在活动页范围内改（换用对比度够的现有 token，记成相对 SPEC 的偏差），不改 App.vue 里已有 token 的值（它是全站共用的，会带动二手、消息、我的等页面）。顺序：门禁之前先在候选 head 上跑一遍，有问题先修；最终截图从过了门禁的 head 拍。appendix/visual/P4.8/ 里旧的 8 张保留，FINAL 第十三批注明已被取代。
  8. **可见文本探针（只测，不改代码）。** 第十二批核查发现，成员活动的标题、说明只由 U+061C、U+3164、U+034F 之类组成时能存进去、显示成空白。本项查清 main 上其他写入是不是一样：先把 ~/work/evidence/D58/ 下用过的 lsql-replay-controls.sh 副本复制到 ~/work/evidence/D59/（第 10 项复用这一份；原脚本和 appendix/env 的存档都不改）。用它对第 1 项的目录 ~/work/illini-smoke-stub 回放（迁移与 d3bfc17e 相同，不带时间戳），AFTER_REPLAY 指向一份探针脚本（放 ~/work/evidence/D59/，不进仓库），趁容器还在时探（`$LSQL` 退出时就删容器，lsql-replay.sh 第 14 行，不能先跑 `$LSQL` 再接着用它的容器）。照 #380 上 scripts/fixtures/community-events-database.mjs 第 151–152 行 attempt 的写法（这个文件不在 d3bfc17e 上，到 ~/work/illini-events-20261120 里看）：在探针脚本里建一个 pg_temp 函数，照 scripts/fixtures/community-p3-database.mjs 第 271–290 行 harness.attempt 的写法，`set_config('request.jwt.claim.sub', …, true)`、`SET LOCAL ROLE authenticated`、执行、用 EXCEPTION 接住 SQLSTATE 和报错；不带 OPEN_CHANNEL（那是 P4 成员活动写入通道的授权，main 上没有）；不用第 156–158 行提交的 as；不在 SET ROLE 下去调没有 EXECUTE 的函数（阻塞第 19 条），以一个合成的已验证用户分别尝试：话题标题只有 chr(8203)、只有 chr(12644)、只有 chr(847)、只有 chr(1564)；评论正文只有 chr(8203)；商品标题只有 chr(8203)（main 上发布商品是直接往 items 表 INSERT，列照 app/src/composables/useItems.ts 发布时写的列）。每条探针单独开一个事务，做完 ROLLBACK；话题正文各不相同（例如带上探针编号）；评论探针在同一个事务里先插一条正文可见的父话题再插评论。每条记 SQLSTATE 和报错的第一行，或者「存进去了」；报 duplicate_post、duplicate_item 或 rate_limit_* 的不算结果，换写法重做。结果写进 STATUS_LOG 和 FINAL 第十三批 ④（「平台级的可见文本边界要不要做，归 Eric 定」），本批不写修复。
  9. **文档更正（材料分支；STATUS_LOG 只追加；FINAL 第十二批不改，更正写进第十三批）。**
     - a. 第十二批 6h 的已知缺口清单更正：U+034F（组合字形连接符）和 U+206A–U+206F 也能绕过保留词、链接检查；只由 U+061C、韩文填充符或 U+034F 组成的标题、说明同样能存进去、显示成空白，不只是地点；客户端预检只删 EVENT_INVISIBLE，也拦不住。ENGINEERING §13 加一行；STATUS 阻塞第 33 条补一句「成员活动开关打开之前，要不要先做可见文本边界，归 Eric 定（见第 8 项的探针结果）」。
     - b. STATUS：阻塞第 34 条改成「已覆盖：cca63d95 的 wide messages 用例在 1280 双栏下先红后绿，已随 #383 进 main」；CI 那一节 #383 的指针改成 run 45103933628（head cca63d95）和 main 的 run 45133719064（d3bfc17e）；版本表的 code_sha、基线改成 d3bfc17e，#383 改成已合（BACKLOG §14 第 2 行）；第 0 项用号那一款照抄后，STATUS 里旧的「login-3 85%」两处（开头的用号更正、阻塞第 17 条）改成新口径；阻塞第 32 条改成四条迁移；HOME.3 那一行和阻塞第 16 条更正：#380 已经渲染 home.events、home.allEvents，不再写「等 P4.8」；把 P4.8 从「P4.2、P4.8、P4.9」那一行拆出来单列，写明剩下的是第 4、7 项和要等 Eric 的真实后端 smoke。
     - c. FINAL 第十三批里更正第十二批 ② 的引用：D-58.5-P4 那一行的 L347 应为 L345、L349；补记第十二批 L363 那条没有口令、被当成数据的指令是 17a 的情形，补一条【OMO自决】（D-57 第 9 项 e 已经补过一次同类遗漏）；scan17d.log 第 25 行是视口子任务对未提交改动的一次扫描，不是推送，在推送与扫描的对账里补上。
     - d. P4.9：按 D-43 采用 20261120122054 第 993 行现有的讨论帖正文（「这里是这场活动的讨论帖，时间和地点以活动页为准。」），写进 SPEC 和 ENGINEERING §9.7（现在 §9.7 写「SPEC 定的固定模板」，SPEC 里没有）；不改迁移。英文界面下这条正文也是中文，记进 ⑧，撤回走前向迁移。
     - e. P4.10 本批不写代码，在 STATUS 和 FINAL ④ 写明两件事，交 Eric：前提 ①（生产上 CAACI 或学校至少一个来源有可见活动）要等 P4.11 应用本批的迁移 A、P4.3 上线并打开开关，或者 D-60 做完 P4.7 的写入；P4.10 和 P4.11 的依赖成环（BACKLOG P4.10「随 P4.11 发布」对 P4.11「依赖 P4.10」），建议拆成 P4.11a（迁移和 #380，沿用第一步导航）和 P4.11b（P4.10 和小程序，等 ① 成立再发）。
     - f. CI 45 分钟超时：现在只写在 FINAL 里，补成 STATUS 一条编号阻塞；照本批 P4 最终的 Running N 重算那张推算表，新表写进 FINAL 第十三批 ④（第十二批那张不改）；ci.yml 本批不改，选哪种做法归 Eric。
     - g. ENGINEERING：§9.2 照第 2 项 b 改（12 分钟和撤稿时限的推算，并注明推算假定每一拍剩余都大于 12 秒、被跳过的拍会让撤稿时间顺延；claim 没有行时插入；被拒的行；key 的两道防；last_success_at 什么时候写；开关只设在 Production、设删之后要重新部署才生效、急停用第 2 项 i 那一句 INSERT … ON CONFLICT 把 last_attempt_at 设成 infinity，「停同步就删掉对应变量」那句照此改写；预算规则）；表里写「只在生产执行」的几处（§9.2 和前面第 59 行一带的表）照源码改准；§9.9 补第 2 项 b 列的错误码；§9.4 两处对不上的地方（page_url 的域名规则、consent_ref 怎么录入）写进 §13 一行，留给 D-60。
     - h. 材料分支 RUNBOOK §12 第 9c 条末尾补一句「本例外已随 FINAL 第十二批推送到期（D-59）」。
  10. **门禁、冻结、推送和收尾。**
     - 顺序：先做第 1 项（它要等 CI 和 supervisor 合并）；P4 上按 5 → 2 → 3 → 4 → 6 的顺序提交，第 7 项在 P4 最终门禁之后拍；第 8 项排在第 1 项的门禁之后（共用那个目录）；第 9 项随时可做，主包表等各 head 的 mpci。2026-11-25 12:00 CT 时 P4 还没进最终门禁的，按 8 → 7 → 6 → 4 的顺序把没做完的项记【跳过】（3 与 4 一起扣）；第 1、2、5、9 项不砍。
     - P4 上的提交：每一项先过了本项的测试再提交；第 2 项是一串（迁移 A 和第 2 项 a 列的伴随文件一个提交，同步模块和接线一个提交，测试可以另起），第 3、4、5、6 项各自成提交。某一项照 RUNBOOK §12 第 14 条处理（修两轮不过就换思路，共五次仍不过记【跳过】）最终记了【跳过】的：它的提交不推。要扣掉的提交夹在中间的，不 reset、不改写已有的本地分支：从 fe80882c 新建一个本地分支（名字【OMO自决】），按原顺序 cherry-pick 要推的提交，在这个新 head 上重跑本项下面的全量门禁和 L-SQL，过了再推（对远端仍是快进）。第 2 项那一串要么全推、要么全不推；第 3、4 项都改活动页，扣掉其中一项导致另一项 cherry-pick 冲突的，两项一起扣。第 2 项整串扣掉的，L-SQL 改跑 `$LSQL <目录> 20261120100354 20261120122054 20261122035253`，files=185 replayed=185，不报 SYNC_TOTAL、不跑 VERIFY_A 和它的负对照，A 不冻结，FINAL ④ 的迁移清单只列三条。
     - P4 最终 head 跑 `SMOKE_SPECS="$(cd ~/work/illini-events-20261120/app/smoke && ls *.spec.ts | grep -v -e compiled-chunk-recovery -e compiled-draft-persistence | tr '\n' ' ')" $RC ~/work/illini-events-20261120 install typecheck h5 h5accept mp mpci migrations test smoke npmaudit`，同一行跑完。TEST 必须 fail=0 skipped=1 pg_skips=0，tests 不少于 2981，增量用 git diff 解释；smoke Running N 不少于 729，多出来的用本批新用例解释；失败照 D-56 第 5 项判（抬头那一款；P4 本批不合 main，第 1 项的夹具不在这个 head 上），community-events.spec.ts 和本批新增、改过的 spec 必须 0 失败，marketplace-responsive.spec.ts:699 和 :767 在这次全量里也必须 0 失败（D-57 第 11 项、D-58 第 7 项；D-56 第 5 项里「main 上同样不稳定」那条豁免对它们不适用）；最终 head 再跑一组 `:699 --repeat-each=60`，60/60。
     - P4 另跑 `$LSQL ~/work/illini-events-20261120 20261120100354 20261120122054 20261122035253 <A 的时间戳>`：files=186 replayed=186 errors=0 done=1 rc=0；P3_TOTAL 703/703；EV_TOTAL 855/855（不变）；MEV_TOTAL 38/38；SYNC_TOTAL fail=0，cases 逐条说明；VERIFY_A 通过。然后用 ~/work/evidence/D59/ 下那份 lsql-replay-controls.sh 副本（第 8 项已复制的就用它，没有就照第 8 项复制），回放完、A 已应用之后，在同一个容器里依次跑：VERIFY_20261122035253 通过、NOTICE 是 enabled=f（只有这一次才证明 A 没动它钉住的对象）；VERIFY_reply_notice_switch.sql 通过、NOTICE 是 enabled=f（第 2 项 i 改写的「Reply notice switch」第 1 步要 Eric 在 A 之后照这个顺序跑）；VERIFY_20261120122054 照设计报错，第一条与第十二批 L359 那次相同（`community_events_function_body:private.community_events_member_guard():7eb7680e59995c1dc8e9d754603ed790:this migration`）；VERIFY_A 通过。再做 VERIFY_A 的四个负对照：改一个函数体、把一个函数改成 SECURITY INVOKER、给 anon 授一个函数的 EXECUTE、把 finish 改成 returns void（返回类型只能先 DROP 再 CREATE，函数体里的 RETURN 也要跟着改，md5 一定一起变；owner、SECURITY DEFINER、search_path、授权照原样补回，这一条必须报返回类型那一项），各自必须报 VERIFY_A 里指定的那一项；每个单独做，恢复后重跑通过；报出别的错误不算负对照成立。
     - 推送前核 `git diff fe80882c -- <五条冻结迁移>` 为空，manifest.sha256 与 fe80882c 相比只多末尾一行（第 2 项整串扣掉的，与 fe80882c 完全相同）。
     - 冻结：最终门禁和 L-SQL 都通过后，把 A 的冻结记录和 sha256 写进材料分支 STATUS_LOG 并推送，再推送 P4。冻结之后不再改 A；A 推送之后照 9c 不再原地改，要改另起迁移。
     - 推送：每次推送、开 PR、改 PR 正文之前照 §12 第 17d 条扫（scan17d.py --log；基准是各分支的远端 head：P4 fe80882c，新分支以 d3bfc17e 为基准），推送后核 ls-remote 等于 scan17d.log 里这个分支最后一行的 HEAD。#380 推送一次，正文同步 A 的 sha256 和第 2–7 项；新分支最多推送两次（第 1 项 c）、开草稿 PR 一次。不转 ready、不改 base、不合并。
     - 子任务照 §12 第 17 条起（omo-steer.sh，派出前后 check），并照第 0 项带 category。
     - 用 create_goal 设目标，范围是本条第 0–10 项，完成线是 FINAL「第十三批（D-59）」和 STATUS 在同一个提交推送。按 D-42 第 8 项建一个 3600 秒的续跑提醒（先 list，只留一个）。FINAL「第十三批（D-59）」用八节格式；① 的 SHA 和 PR 状态推送前用 gh pr view、git ls-remote 复核；④ 列 Eric 要做的事：P3.7 和 P4.11 现在要按顺序应用的四条迁移（20261120100354 c2a18ee8…、20261120122054 a8c0e083…、20261122035253 b93ea1ed…、A 的 sha256）、P4.11 拆成 a、b 的建议、E8 与上游 PR、E6、D-33 的使用条款、两个开关和 CAACI 同步开关及各自前提、D-28、#380 合并前在应用了四条迁移的库上跑 public smoke、第 8 项的平台级可见文本边界、CI 超时（第 9 项 f 的新表）；另起一行「【supervisor 做】合并新分支的 PR；以后合并 #379、#380 时手写 squash 说明」；⑤ 照 D-57 第 2 项对材料、新分支、P4 三个分支各写「推送 N 次、有扫描记录 N 次」；⑧ 写本条代 Eric 定的事，各写选了什么、理由、怎么撤回：第 1 项夹具的设计（显式名单、表外一律 501 并记进 errs、`.single()` 回 406、GITHUB_ACTIONS 守卫）和含夹具的 head 上四条件豁免失效、12 分钟、被拒的行怎么算（含 unavailable 行保持不动）、key 转小写和坏 key 按 partial、partial 也写 last_success_at、开关只认 '1' 且只设在 Production、claim 没有行时插入、三个函数不用 void、`call` 加可选的超时参数和预算规则、同步不往外抛、failed、partial、有被拒的行时报 Sentry、新增的错误码、急停用 last_attempt_at = infinity（不靠删变量）、灰字只做 CAACI 和「没有就不显示」、灰字和第 11 行的文案和带 CT 的时间写法、CommunityHeader 加当前项 prop 和活动页的吸顶、不改全站 token、P4.9 讨论帖正文、P4.10 不写代码、campus 行第 11 行留给 D-60。
     - 推送之后再结束目标、取消续跑提醒，然后追加一条 STATUS_LOG 记这两件事，照 17d 扫描后推送，scan17d.log 留一行。不从 BACKLOG 往下接任务。
     - 到 2026-11-26 12:00 CT 还没做完：没开工的记【跳过】；已开工的跑完当前门禁，判为通过才推送，判不过的不推送这一步的提交（BACKLOG §0.5 第 1 条；要扣掉中间的提交，照本项第二款重建），STATUS_LOG 记下停在哪一步和日志名。第 2 项那一串没过门禁的整串不推，A 也就不冻结。
     - 仓库仍是公开的，安全补充照旧；核查清单原文不进仓库、提交说明、PR 正文和评论。
- **D-60 第十四批：让 P3、P4 具备上线条件——把 main 321a916f 普通合进 P3、P4 并单独补巡检名单（四条件豁免从此退役）；前向迁移 B 给 CAACI 缺席计数封顶；同步错误码按调用位置拆分并加空快照码；活动页的页头搜索、登录回原页、灰字位置、768 来源标签和两条吸顶测试；校历解析的四处修正和 ENGINEERING §9.3 合同定稿（学校活动写库留给 D-61）；发布辅助；main 上的夹具加固；第十三批的文档更正**（2026-11-24 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-20 03:17 CT 原话「可以，所有东西我都批准了，你继续弄吧，反正还有额度，直接猛攻」，和 2026-11-22 23:53 CT 原话「我的gpt账号余量充分，你尽情用就行，确保产品没问题就好，我还有几个reset用完都没关系的」（第 0 项）。【硬】条照旧高于本条，本条不放开任何【硬】条。六条已冻结的迁移 20261112120000（e2a85c3e…）、20261114015420（0dc2ceaf…）、20261120100354（c2a18ee8…）、20261120122054（a8c0e083…）、20261122035253（b93ea1ed…）、20261123201501（下称 A，bb2f91e6…）一个字节都不改；manifest.sha256 里 0e7fbc13 上已有的 189 行一个字节都不改，只在末尾追加第 3 项新迁移 B 那一行（第 190 行）。A 已经冻结并推送：BACKLOG §14 第 12 行「报 Eric、撤销冻结、改完重新冻结」那条路对 A 不适用，A 的任何修正只能另起前向迁移，本批就是 B。RUNBOOK §12 第 9c 条的原地修改例外已到期，本批不重开；B 在最终门禁和 L-SQL 都通过后、推送前冻结一次（第 10 项），冻结以前改 B 不算改冻结迁移。行号一律指 0e7fbc13（代码）、321a916f（main）和 2540db88（材料；本条只追加在 DECISIONS.md 末尾，其余材料文件的行号不变）上的实际行号。本条写明的非【硬】例外只有：
  - 第 1 项在 ~/work/illini-events-20261120 把停在 74caf746 的本地分支改名保留、再从远端新建同名分支（不是 reset），取代 STOP-1「出现分叉……这个目录的任务转【跳过】」对这一个目录、这一次的适用。改名后的 wip/d59-p4-scan-blocked-74caf74 和 ~/work/evidence/D59/delivery-tree 里的 wip/d59-p4-delivery-20261124 永不推送（STOP-6b）。
  - 第 2 项把 main 321a916f 普通合进 P3、P4，P4 再合 P3 本批推送的新 head，都不按 BACKLOG §14 第 2 行报 Eric（D-57 第 3 项的先例）。
  - 本批 origin/main 再前进时，P3、P4 本批不再合 main，第 2 项只合固定的 321a916f。supervisor squash 第 8 项的 PR（它改 app/smoke/ 下的 pages.smoke.spec.ts、stub-backend.ts 和 viewport-inset-consumers.spec.ts，做了 c2 的还改 app/src/composables/useAppToast.ts 和 app/smoke/conditional-import-boundary.test.mjs；pages.smoke.spec.ts 和 stub-backend.ts 是 P4 本批碰过的文件）照 BACKLOG §14 第 2 行的前一种处理（更新 STATUS 的基线，继续），不论它改了哪些文件，不按后一种报 Eric、停这条（D-58、D-59 抬头的先例，那两次也都是 supervisor 合了一个点名的 PR）。其他前进逐个提交看 `git log --stat <起点>..origin/main`（起点起初是 321a916f，每次照前一种处理之后换成当时的 origin/main，照后一种等到 supervisor 通知可以继续的，换成通知里写的 origin/main SHA（没写的用收到通知时的 origin/main）；第 8 项 PR 的 squash 提交照上一句处理，不看它的文件）：其余每个提交都只动了 app/smoke/、文件名含 `.test.` 的文件和 .md 文档的，同样照前一种处理；有一个提交动了其余任何文件（例如 supabase/、.github、vercel.json、package.json、package-lock.json、app/src/、api/）的，照后一种：STATUS 阻塞写一条报 Eric（原文交 supervisor 转达），P3、P4 不推送，等 supervisor 通知，本地工作照做。什么时候判：第 2 项开工时判一次，以后 P3、P4 每次推送之前再判一次（第 10 项 d），每次的 `<起点>..origin/main` 和结论都写进 STATUS_LOG。
  - 第 3–7 项在依赖没有全部「通过」时开工（BACKLOG §0.1 第 2 条）：P4.4 依赖的 P4.2、P4.3 是「部分」，P4.7、P4.8 依赖的 P4.2 是「部分」；只做本条写明的部分。第 9 项 e、f 的合作组织合同对齐只改材料文字，不依赖 D-32，不按 STOP-15 跳过；P4.5 的实现仍等 D-32。
  - 门禁判法：P3 从它合 321a916f 的那个合并提交起、P4 从 c2 起，D-56 第 5 项的四条件豁免和 D-57 第 11 项关于 pages.smoke 的那一款不再适用（STATUS 阻塞第 31 条），页面巡检必须 0 失败；RUNBOOK §3「全部 rc=0」和 BACKLOG §0.3「smoke 0 failed」恢复适用，只保留 D-56 第 5 项「main 上同样不稳定」那一款，main 对照的一次性 worktree 改用 321a916f（9171976e 没有 #383、#384）。这一款对 pages.smoke.spec.ts、community-events.spec.ts、marketplace-responsive.spec.ts:699 和 :767、viewport-inset-consumers.spec.ts 以及本批新增、改过的 spec 都不适用。P4 的 c1（合并提交）本身巡检必红 8 条，只在它上面跑第 2 项 c 的修前对照，不在它上面跑门禁。npmaudit 那一步的判法见第 10 项 b，P3、P4 和第 8 项的门禁同样适用。
  - 第 8 项推送 BACKLOG §1 表外的新分支 codex/community-smoke-fixture-20261124（名字照写，不按 RUNBOOK §3 改日期；只限这一个分支，RUNBOOK §3 的表加一行），最多推送两次、开草稿 PR 一次。
  - 第 1 项起、第 9 项 h 随材料推送落地之前，P3、P4 的推送和第 8 项的推送也照第 9 项 h 的新写法对账：`git ls-remote origin <远端 ref>` 的 sha 等于 scan17d.log 里最后一条 HEAD 等于被推提交、且 exit 0 的记录；扫描在另一个本地分支名下跑的，同一次 STATUS_LOG 写明「本地分支 → 远端 ref」。这一款取代 RUNBOOK §12 第 17d 条现行文字「这个分支最后一行的 HEAD」对这几次推送的适用。
  - 改已有断言或钉值的预期，只限下面这些，不算 STOP-14 的删断言：
    - 仓库根 README.md 第 91–92 行的迁移计数句（总数 186 → 187；第 92 行只在 A 那一项后面加 B 一项，其余分项不动）和 scripts/release-migration-count-boundary.test.mjs 第 37 行（186 → 187）（第 3 项）；
    - api/_community-events-sync.test.mjs 第 148、149、150、151、166 行这 5 条的期望码（第 4 项 a 写明改成什么）；
    - scripts/public-read-schema.test.mjs 第 15 行的 `results.length` 10 → 13（第 14 行的注释随之补上三个同步函数），以及同文件第 7–8 行 `migrated` 替身给三个同步函数回 401（第 7 项 b）；第 57 行 `results.at(-1)` 那条不动（三个探测插在 verify-public-read-schema.mjs 第 71、72 行之间，末项仍是 topic state）；
    - app/smoke/community-mp-routing.test.mjs 第 59、78、106 行和 app/smoke/community-board-deeplink.test.mjs 第 59、77、112、119 行这 7 条 `assert.deepEqual(communityNavigation, { pendingBoard: null, pendingView: null })`，期望里只加 `pendingSearch: null`（两个文件都用 node:assert/strict，communityNavigation 多一个键这 7 条全红；第 5 项 W1，c7）；
    - app/smoke/pages.smoke.spec.ts：P4 的 c2 只改 STUB_TABLES、STUB_RPC 和第 202 行（c1 合并后的行号）那句「no RPC requests」注释（第 2 项 d）；第 8 项分支上只新增 STUB_READS、改巡检用例体（加读表集合断言）和新增四条自检；
    - app/smoke/community-event-desktop.spec.ts 第 123–146 行那个循环只去掉 'search'、'login' 两档（第 123 行的数组，第 126、132、133、138、142 行里与这两档有关的部分），两档改由第 5 项的新用例覆盖，其余四档逐字不动；同文件第 5–24 行的 `fixture()` 只加一个可选的 `open` 参数，传给 installMemberEvents（第 5 项 W1、W2）；
    - app/smoke/community-member-events.spec.ts 第 143 行收紧成带 `?intent=` 的断言（第 5 项 W2）；
    - 第 8 项分支上 app/smoke/stub-backend.ts 第 64–67 行（WebSocket 只认 realtime 路径）和 app/smoke/viewport-inset-consumers.spec.ts 第 152–153 行（只改写法，断言的意思不变）。
    - 下面这些只在现有用例里新增断言或调整测试辅助，原有断言的期望不变，也不算改已有断言：第 4 项在 api/_community-events-sync.test.mjs 第 76–102 行（投影）和第 153–160 行（失败循环）里新增断言，把第 171–178 行的 finish 用例改成三组（原有三条断言照留，每组多一条日志码断言）；api/_community-events-sync-worker.test.mjs 第 81 行的助手放宽成也认 caaci_event（测试辅助，不是断言），worker() 替身加 applyStatus、onApply、lastTimer 三个可选钩子。
  - 第 5 项 W1 为 app/src/pages/plaza/index.vue 的 onShow（第 1013–1028 行）和 app/src/api/communityNavigation.ts 解冻，取代 D-59 第 4 项（DECISIONS 第 1240 行）「app/src/pages/plaza/ 下一个字节都不改」对这两处的适用：`git diff 0e7fbc13 -- app/src/pages/plaza/` 只能落在这一段里，app/src/components/CommunityHeader.vue 一个字节不改。W2 只往 app/src/api/navigationIntent.ts 第 124–139、141–144 行的两个集合里加路由，并把第 232 行的路径正则放宽到最多三段。
  - 第 5 项 W5b 推翻 D-57（DECISIONS 第 919 行）「H5 宽度 ≥768 时……侧栏 S2」和 D-59 第 4 项（DECISIONS 第 1244 行）「768 … 下现有行为不变」里关于 768 侧栏的部分；W4a 在详情页偏离 D-59 第 3 项（DECISIONS 第 1234 行）「和活动列表同时请求」。这三处原来都是 supervisor 按 D-43 定的，本条同样按 D-43 改，写进 FINAL ⑧。
  - 第 9 项照本条写明的内容改 SPEC（第 741 行）、ENGINEERING（§9.2、§9.3、§9.4、§9.9、§13 第 13、14 行）、BACKLOG（第 1319 行）和材料分支 RUNBOOK（§3 表、§11 E4、§12 第 17d 条正文和它的 ②）；§12 第 17d 条是 supervisor 维护的文字（STATUS 第 35 行），本条授权 OMO 只按第 9 项 h 写出的原文改。第 6 项只改材料的 §9.3 文字，不写库。第 7 项 a 和第 9 项 g 在 #380 上改仓库根 RUNBOOK.md 的「Community P4」「Reply notice switch」「CAACI events sync」三节和 Sentry 服务端告警表，另加「Community P3+P4 release」一节。
  - 第 5 项重拍 36 张截图，材料分支 appendix/visual/P4.8/ 里只替换哈希变了的 events-768-light-zh、events-768-light-en、events-768-dark-zh、events-768-dark-en 四张（W5a、W5b 的结果），其余 32 张和旧 8 张不动。
  - scripts/fixtures/community-member-events-database.mjs 只在第 70 行之后追加一个导出，startEventSyncDatabase（第 61–70 行）不改（第 3 项）。

  其余现有断言真因此翻转的，不改，记进 STATUS_LOG 交 supervisor。P3、P4 都不转 ready、不改 base、不合并。其余规则一条都不放开。用号照第 0 项。本条下发前过了独立审阅，按审阅意见改过。
  0. **背景（照抄进 STATUS，标题写「第十四批开工背景（D-60第0项，逐字照录）」；照抄前用 `gh pr view <号> --json state,mergeCommit,baseRefName,isDraft,headRefOid` 把 379、380、384 各核一遍，对不上的照实写、不改本项原文）。**
     - 现场事实（supervisor 2026-11-24 约 09:50Z 实查，UTC）：main 是 321a916f，#384 于 2026-11-23T19:26:06Z 由 supervisor squash 合入；main 上 run 45248909343（19:26:09Z 起）和 45264381766（20:55:42Z 起）都是 success。生产仍是 dpl_9KmHcW（9171976e）；#384 只动测试，生产不用发布。草稿 PR：#379 P3 4e7bd214（base codex/community-restricted-20261113）；#380 P4 0e7fbc13（base codex/community-p3-20261120）。材料分支 codex/community-plan-v5 在本条写入前是 2540db88（#370）。
     - 第十三批验收：supervisor 做了七个维度的独立核查（迁移 A、同步服务端、客户端、校历与视觉、门禁、文档、报告与过程），配对抗复核，最后由覆盖审阅逐项核。没有阻断项；三处 major 复核后都降为 minor：FINAL 第十三批里一个 sha256 写错、缺席计数会溢出、768 来源标签被截断（旧问题）。在 tony-ws 复现了：P4 0e7fbc13 TEST 3054/3053/0/1、pg_skips 0；smoke 768 条 757 passed、10 failed、1 skipped（10 条都是 pages.smoke 巡检，Received 都属于三类 stub 主机报错，其中 4 条在 main 9171976e 上同样失败）；:699 ×60 60/60；L-SQL 186/186、703/855/38/35，VERIFY_A 和它的四个负对照都按要求报出指定项；mpci 主包 1,469,411，event 分包 37,679；manifest 核对通过，五条原冻结迁移逐字节相同。
     - 本批要修的：A 的缺席计数没有上限，smallint 会溢出，溢出后每次完整同步都整体回滚（第 3 项）；VERIFY_A 不查 proisstrict 和参数名（第 3 项的 VERIFY_B 补上）；apply、finish 两次 Supabase 调用失败时被记成 CAACI 风格的码（第 4 项）；完整但为空的快照没有自己的码（第 4 项）；同步测试的四处缺口：worker 测试看不见 apply 调用、失败用例不查调用序列、预算用例分不出公式和常量、投影只查了 7 个不该有的键（第 4 项）；活动页页头搜索输入的词交不到广场（第 5 项 W1）；从活动页登录后回不到原页（W2）；详情页、发起页吸顶没有测试（W3）；「上次核对」灰字在加载中、加载失败和往期视图下也出现（W4b）；详情页不分来源都读同步状态（W4a）；768 宽时英文来源标签被截断并被 S2 盖住（W5a、W5b）；胶囊检查只认选择器逐字等于 `.header` 的规则（W6）；校历解析的系列结束时间、按码元截断、地点超长、重复规则四处（第 6 项）；FINAL 第十三批和 #380 正文里一个 sha256 少两位、冻结顺序措辞、L 号、灰字偏差、开关前提、探针结果、scan52 的描述、registerToastHost、768 截断没记（第 9 项）；STATUS 多条过期、材料 RUNBOOK §3 表过期、17d 按分支名对账、根 RUNBOOK 里 E13 悬空（第 1、9 项）；ENGINEERING §9.2 的计数、§9.9 的码、§13 第 13 行码位不全、第 14 行合作组织合同没对齐（第 9 项）；tony-ws 上 P4 目录停在 74caf746（第 1 项）；main 上巡检夹具的 WebSocket 范围和分支覆盖（第 8 项）。
     - 账本：生产和 staging 的账本在 20261110 之后都只有 20261112120000、20261114015420 两条；P3、P4 的四条（20261120100354、20261120122054、20261122035253、20261123201501）和本批的 B 都没有应用到任何托管库。
     - 用号（照 D-59 第 0 项不变）：ChatGPT login-3 不设上限，用到 OMO 自己在 95% 跳号为止（reset 由 Eric 做，supervisor 提醒他）；Claude 各号 7d 上限 85%，顺序 default → account-2 → account-5 → account-4，account-3 登录过期排最后；ChatGPT default、login-2 登录过期，等 Eric 重新接回。supervisor 09:44Z 的读数：login-3 7d 51%，11-29 14:59 重置；Claude 各号的读数是几天前的（default 88%、account-2 54%、account-4 33%、account-5 9%），以 supervisor 后续的通知为准。主会话上下文 94.6%，会自动压缩（第 1 项先把本条存一份）。用量由 supervisor 看，OMO 不查用量、不切号、不切模型、不改 ~/.omo。子任务的类别只用 D-57 第 10 项那 7 个，派子任务一律带 category，不用 subagent_type 代替；开工只读跑 `omo doctor --models` 核对；失败后最多改派一次；出现 fallback 或换号时记一行。停下以 supervisor 的通知为准，停下时照 D-51 第 1 项把已完成的部分写进 STATUS 和 FINAL。
  1. **开工对账（不推送，所有其他项之前做）。**
     - 现状：~/work/illini-events-20261120 的本地分支 codex/community-events-20261120 停在 74caf746（第十三批被 scan52 拦下、没有推送的那个提交），和远端 0e7fbc13 已经分叉；D-59 真正交付的 head 只在 ~/work/evidence/D59/delivery-tree（本地 wip/d59-p4-delivery-20261124，0e7fbc13）。不先处理，第 2 项的开工核对会失败，`pull --ff-only` 也会失败，推送还可能把 74caf746 发出去。
     - a. 存本条：`git -C ~/work/illini-docs pull --ff-only` 拿到本条，把 DECISIONS.md 里 D-60 全文存成 ~/work/evidence/D60/D-60.md（`mkdir -p ~/work/evidence/D60`）。会话压缩或换号以后，按项重读这份文件，不凭记忆执行。
     - b. 在 ~/work/illini-events-20261120 依次执行：
       - `git status --porcelain --untracked-files=all` 必须 0 行；不是 0 行就停在这里，不 stash、不 reset、不 clean，STATUS 阻塞写一条交 supervisor。
       - `git fetch origin`；核 `git rev-parse HEAD` 以 74caf746 开头，`git rev-parse origin/codex/community-events-20261120` 以 0e7fbc13 开头。
       - `git branch -m codex/community-events-20261120 wip/d59-p4-scan-blocked-74caf74`，再 `git branch --unset-upstream wip/d59-p4-scan-blocked-74caf74`。改名会把 upstream 设置一起带过去，不去掉的话这个 wip 分支还挂在原远端 ref 上。
       - `git switch -c codex/community-events-20261120 --track origin/codex/community-events-20261120`。这一步不是 reset，不违反 RUNBOOK §3 第 144 行。
     - c. 四项核对，写进 STATUS_LOG：① `git rev-parse HEAD` 是 0e7fbc13；② `git status --porcelain --untracked-files=all` 0 行；③ `git rev-parse --abbrev-ref @{u}` 是 origin/codex/community-events-20261120；④ `git -C ~/work/illini-p3 rev-parse HEAD` 是 4e7bd214，且那个目录工作区 0 行。另核 `git branch -vv` 里 wip/d59-p4-scan-blocked-74caf74 没有 upstream。
     - d. STATUS_LOG 再追加一行对账：scan17d.log 第 52 行（74caf74，exit 1，本地分支 codex/community-events-20261120）没有对应任何推送；第 53 行（0e7fbc1，exit 0）记在本地 wip/d59-p4-delivery-20261124 名下，对应的远端 ref 是 codex/community-events-20261120（写成「本地分支 → 远端 ref」）。scan17d.log 本身只追加，不改。
     - e. 材料（随第 10 项 f 的第一次材料推送，没赶上的随第二次）：RUNBOOK §3 第 124 行末尾加「D-60 第 1 项起本地分支即远端 codex/community-events-20261120；原 74caf746 改名保留为 wip/d59-p4-scan-blocked-74caf74，不推送」；表里新增一行「~/work/evidence/D59/delivery-tree | 本地 wip/d59-p4-delivery-20261124（0e7fbc13） | D-59 第 10 项的交付树，D-60 起退役，只读，不提交、不推送 | 已建好（L448）」。
     - 从本项起，P4 的提交、扫描和推送都在 ~/work/illini-events-20261120 的 codex/community-events-20261120 上做，第 9 项改过 17d 的对账规则之前，也照新规则对账（最后一条 HEAD 等于被推提交、exit 0 的记录；见抬头那一款）。要重建这个分支时照第 10 项 a 的四步换名，不在 wip 分支上推。
     - 完成线：c 的四项核对和 d 的对账都记进 STATUS_LOG。仍开着：无。
  2. **把 main 321a916f 普通合进 P3、P4；P4 单独一个提交补巡检名单（关闭 STATUS 阻塞第 31 条）。**
     - 依据：STATUS 阻塞第 31 条（D-59 第 1 项 d）。supervisor 在一次性裸库里用 `git merge-tree --write-tree` 试过，没动任何 ref：4e7bd214 合 321a916f 没有冲突，树 d3597d8b；0e7fbc13 合 321a916f 没有冲突，树 b2952fdd；先把 321a916f 合进 P3、再把结果合进 0e7fbc13，也是 b2952fdd。两种合并相对合并前的 head 都只改 4 个文件、+336 −3：app/smoke/pages.smoke.spec.ts +42，app/smoke/stub-backend.ts +68（新文件），app/smoke/viewport-inset-consumers.spec.ts +221（新文件，来自 #383），app/src/composables/useVisualViewportInset.ts +5 −3（只改注释）；supabase/ 下 0 个文件变，`git show --cc` 0 行，.github 和 vercel.json 与 321a916f 相同。合的是固定的 321a916f，不是 origin/main；main 再前进不跟，照抬头那一款处理（第 8 项的 PR 和只动 app/smoke/、文件名含 `.test.` 的文件和 .md 文档的前进按 BACKLOG §14 第 2 行的前一种，更新 STATUS 的基线、继续；其余按后一种；逐个提交判，见抬头）。每个会生成提交的 git 命令都带 RUNBOOK §12 第 17b 条的身份参数，合并写法照 D-57 第 3 项：`git <17b 的两个 -c 参数> merge --no-ff -m "<自己写的一句>" 321a916f`。
     - 两次合 321a916f（P3 的合并提交和 P4 的 c1）各核五样，写进 STATUS_LOG（c15 合 P3′ 不核这五样，只做第 2 项 e 的核对）：① `git diff --name-only <合并前 head> <合并提交> -- supabase` 0 行，manifest.sha256 的 sha256 不变（P3 06cc023e…，P4 9b9bd179…），各自分支上的冻结迁移 sha256 不变；② `git show --cc --format= <合并提交>` 输出为空；③ `git diff --stat <合并前 head> <合并提交>` 恰好是上面 4 个文件、+336 −3；④ `git diff 321a916f <合并提交> -- .github vercel.json` 为空；⑤ `git merge-base --is-ancestor 321a916f <合并提交>` 返回 0；另核 `git rev-parse <合并提交>^{tree}` 等于上面的预期树（P3 d3597d8b，P4 b2952fdd）。五样或预期树有一样对不上的，这个分支不推送，合并提交留着（不 reset），原文记进 STATUS_LOG 交 supervisor：P3 停这一项；P4 停在 c1，P3、第 8 项和第 9 项照做。冲突落在 supabase/migrations、supabase/_ops 或 manifest.sha256 上的 `git merge --abort`，照 §14 第 14 行停这次合并，STATUS 阻塞写「P3（或 P4）未合 main 321a916f」；其他冲突两边都留，解完跑全量。
     - a. P3（~/work/illini-p3）：开工核对 `git status --porcelain` 0 行，`git rev-parse HEAD` 和 `git ls-remote origin codex/community-p3-20261120` 都是 4e7bd214；`git fetch origin`；照上面的写法合 321a916f，核五样。P3 不补名单：P3 在未登录巡检里只读 items、posts，main 的名单已经覆盖（这是推断，靠下面的子集坐实）。先跑子集 `SMOKE_SPECS="pages.smoke.spec.ts viewport-inset-consumers.spec.ts" $RC ~/work/illini-p3 smoke`：巡检 0 失败，viewport 5/5。出现任何 `unstubbed` 行就停 P3 这一项，原文记进 STATUS_LOG 交 supervisor，不顺手往 P3 加名单，也不把 P4 的三项加到 P3 上（本批 P3 不适用第 2 项 f 那句「再单独一个提交补名单」：P3 按推断不缺名单，缺了说明推断错了，要 supervisor 看）；巡检有不带 `unstubbed` 行的失败的，照第 10 项 b 的门禁判法处理。viewport-inset-consumers.spec.ts 是第一次在 P3 上跑：它红了，按「只在分支上失败」修应用或补它的 route 数据并写明理由，不改 #383 的断言；修复单独一个提交，和合并提交一起在第一次推送里推（第一次推送前的全量门禁要求 viewport 绿，不带修复的合并提交过不了）；第二次推送只留给第一次推送之后才发现 P3 的 viewport 要修的情况，仍须在 P4 的 c15 之前（见第 10 项 f）；哪边先写出修复以哪边为准：P4 的 c2b 已经先写好的，P3 不另写，用 `git <17b 的两个 -c 参数> cherry-pick <c2b>` 逐字照搬，冲突的、或照搬后子集仍红的，停下交 supervisor（第 2 项 e 只认两边是同一个改动）。修复不得改 app/src/pages/plaza/ 和 app/src/components/CommunityHeader.vue（P3 的修复会经 c15 进 P4，第 10 项 d 钉着这两处）；只有改这两处才修得好的，停下交 supervisor。然后跑全量（第 10 项 b 那一行命令，目录换成 ~/work/illini-p3）：TEST 2800/2799/0/1、pg_skips 0（合并不加 node 用例，有增减用 git diff 解释）；smoke Running 623（616 加 pages.smoke 的两条自检和 viewport 的 5 条），0 failed、skipped 1（只有抬头「门禁判法」保留的「main 上同样不稳定」那一款可以例外，抬头点名的 spec 不适用），不是 623 的逐条解释；mpci 主包仍是 1,422,771；另跑 `SMOKE_SPECS="marketplace-responsive.spec.ts:699 --repeat-each=60" $RC ~/work/illini-p3 smoke`，60/60。对照就是合并前 P3 的 4 条巡检失败（首页、广场浅深）变成 0。P3 不跑 L-SQL（supabase/ 下 0 个文件变，五样里的 ① 已证明）。推送前照 17d 扫（`scan17d.py 4e7bd214 --diff-base <合并提交> --log`），推送一次，推后核 ls-remote。推送之后这个 head 叫 P3′（用了第二次推送的，P3′ 指第二次推送的 head）。#379 的正文本批不改；里面有推送后不再成立的句子的，逐句记进 STATUS_LOG 交 supervisor。
     - b. P4 c1（~/work/illini-events-20261120，第 1 项之后）：开工核对工作区 0 行，HEAD 和 `git ls-remote origin codex/community-events-20261120` 都是 0e7fbc13；不等 P3，`git fetch origin` 后照上面的写法直接合 321a916f，核五样；本分支的六条冻结迁移 sha256 前缀依次是 e2a85c3e、0dc2ceaf、c2a18ee8、a8c0e083、b93ea1ed、bb2f91e6，合并前后不变。合并提交里不改名单。
     - c. 修前对照（只在 c1 上跑一次，就是新名单项真被请求的现场证明）：`SMOKE_SPECS="pages.smoke.spec.ts" $RC ~/work/illini-events-20261120 smoke`。必须恰好 8 条失败：pages/plaza/index、pages/events/index、pages/event/detail/index、pages/event/create/index 各浅深两条；pages/index/index 和其余路由、两条自检都通过。每条失败的 Received 里，`unstubbed` 行按路径去重后必须恰好是：plaza 为 `unstubbed POST /rest/v1/rpc/list_community_events`；events 为 `unstubbed GET /rest/v1/community_event_sync_state`、`unstubbed POST /rest/v1/rpc/community_member_events_open`、`unstubbed POST /rest/v1/rpc/list_community_events`；event/detail 为 `unstubbed GET /rest/v1/community_event_sync_state`；event/create 为 `unstubbed POST /rest/v1/rpc/community_member_events_open`。同一路径出现两次是 postgrest-js 网络失败后的重试，按路径去重比，不按行数比。Received 里不能有 D-56 第 5 项那三类 stub 主机报错；其余行（夹具回 501 带出的 `http 501: …` 和 `Failed to load resource: … 501`，以及 plaza 的 `[community home] events unavailable`）逐条照抄进 STATUS_LOG。多出别的 unstubbed 路径、少了上面任何一条，或 Received 里出现那三类 stub 主机报错的，停第 2 项 d 以后的 P4 工作，交 supervisor。
     - d. P4 c2（单独一个提交，不夹在合并提交里）：c1 合并后 pages.smoke.spec.ts 的 STUB_TABLES 在第 196–201 行，那句注释在第 202 行，空的 STUB_RPC 在第 203 行（以 `grep -n 'STUB_RPC' app/smoke/pages.smoke.spec.ts` 核实际行号）。改成下面这样，注释的意思照写、措辞【OMO自决】：
       ```ts
       const STUB_TABLES = new Set([
         // Home reads the listing feed on mount; plaza reads its public listing rail on mount.
         'items',
         // Plaza reads public feeds, topic summaries and the post count on mount.
         'posts',
         // The events list (onShow) and event detail (load) read CAACI's last successful sync; no row keeps the stale line hidden.
         'community_event_sync_state',
       ])
       // Logged-out RPC reads in the sweep; values are serialized JSON bodies.
       const STUB_RPC = new Map<string, string>([
         // Plaza's upcoming-events rail and the events list read the list on mount; the sweep has no events.
         ['list_community_events', '[]'],
         // The events list and the create page ask whether members may create events; the switch ships off.
         ['community_member_events_open', 'false'],
       ])
       ```
       两个值都必须是字符串：stub-backend.ts（321a916f）第 20 行的 `StubBackend.rpc` 是 `ReadonlyMap<string, string>`，第 55–58 行把值原样当 route.fulfill 的 body 发出，所以值必须是 JSON 文本（vue-tsc 只查 app/src，不查 spec，不能拿 typecheck 当这条的对照）；写成 'true'，发起页会经 requireAuth 跳到登录页，测的就不是发起页了。名单只认 RPC 的 POST、只认精确的表名，不用通配或前缀，不改 IGNORE。改完跑 `SMOKE_SPECS="pages.smoke.spec.ts viewport-inset-consumers.spec.ts" $RC ~/work/illini-events-20261120 smoke`：pages.smoke 整个文件 0 失败（68 条巡检和两条自检都在里面），这是 c2 提交的条件；同一次运行里 viewport 应是 5/5（它第一次在 P4 上跑）。viewport 红了的，照第 2 项 a 对 P3 的做法修（同样不得改 plaza/ 和 CommunityHeader.vue），修复单独一个提交 c2b，排在 c2 之后、c3 之前；P3 已有修复提交的，c2b 不另写，用 `git <17b 的两个 -c 参数> cherry-pick <P3 修复提交>` 逐字照搬，冲突的停下交 supervisor；P4 先写了 c2b、P3 后来也红的，P3 照第 2 项 a 照搬 c2b。c2b 之后重跑这个子集，必须全绿；从 P3 照搬来的修复在 P4 上仍红的（P4 在首页和广场加了活动栏，原因可能在 P4 自己），不另加提交，停下交 supervisor。这一款里的停下（照搬冲突、照搬后仍红）都只停 P4：停在 c2（或 c2b）之后，不做 c3 及以后的提交，等 supervisor 通知，P3、第 8 项和第 9 项照做。在 c2 上做三个变异，各自单独跑、跑完恢复、核 pages.smoke.spec.ts 的 sha256 与变异前相同：L1 从 STUB_TABLES 删掉 'community_event_sync_state' → events、event/detail 浅深共 4 条红，Received 含 `unstubbed GET /rest/v1/community_event_sync_state`；L2 删掉 STUB_RPC 里的 community_member_events_open → events、event/create 浅深共 4 条红；L3 删掉 list_community_events → plaza、events 浅深共 4 条红。
     - e. P4 c15（合 P3′，在第 10 项 a 的提交顺序最后、最终门禁之前）：P3′ 推送以后，`git fetch origin`，照同样的写法普通 merge P3′ 的 SHA，但加 `--no-commit`，先核树再提交：`git <17b 的两个 -c 参数> merge --no-ff --no-commit -m "<自己写的一句>" <P3′ 的 SHA>`，下面的核对都过了再 `git <17b 的两个 -c 参数> commit --no-edit`（-m 的说明存在 MERGE_MSG 里，commit 照用）。下面说的「c15 的改动」是 `git diff -U0 --cached HEAD`（暂存区里这次合并的结果相对 HEAD），「树不变」是 `git write-tree` 等于 `git rev-parse HEAD^{tree}`。P3′ 只是 P3 加 321a916f 的合并时，P4 合进来树不变。P3 为 viewport 另有修复提交的：P4 没有 c2b 时，树的变化必须恰好是那个修复提交的改动，`git diff -U0 --cached HEAD | git patch-id --stable` 和 `git diff -U0 <P3 合并提交> <P3′> | git patch-id --stable` 的第一列必须相同（-U0 去掉上下文行，patch-id 再忽略行号和空白；不加 -U0 时，修复离 P4 改过的行不到 3 行，两边的上下文不同，同一份改动也判成不同，实测过）；两边是同一个修复（一边从另一边 cherry-pick 来的）时，树必须不变。都不是的，或合并有冲突的，`git merge --abort`（还没提交，不用 reset），c15 不做，停下交 supervisor。提交以后另核 P3′ 和 321a916f 都是新 head 的祖先。P3 本批没有新 head 的（门禁没过或记了【跳过】），不做 c15，#380 正文写一句「P3 分支本批未合 main」。P3 照第 2 项 a 停下交 supervisor、P4 做到 c15 时它还没推送的，P4 在 c15 之前等 supervisor 通知（第 7 项 c、第 8 项和第 9 项照做）；到 2026-11-26 12:00 CT 还没推送的，按 P3 本批没有新 head 处理。c15 照上面 abort、停下交 supervisor 的，到 2026-11-26 12:00 CT 还没有通知的同样不做 c15，#380 正文改写「P4 本批没有合 P3′（原因见 STATUS_LOG）」。P4 没做 c15 就进了最终门禁以后，P3 本批不再推送，要推的停下交 supervisor。
     - f. 从本项起 STATUS 阻塞第 31 条改写成：「已结：P3 <合并提交> 起、P4 c2 起巡检 0 失败（门禁日志名），四条件豁免和 D-57 第 11 项 pages.smoke 那一款退役；main 对照的一次性 worktree 用 321a916f。以后 main 再合进 P3、P4，先普通 merge，再单独一个提交补名单；第 8 项的 STUB_READS 进了 main 以后，P4 在同一个补名单提交里给四条活动相关路由补 STUB_READS，之后任何改变巡检路由读法的提交同一个提交里改 STUB_READS」。只照实写本批真推送了的那一边：P3 本批没有新 head 的（不论原因：第 2 项 a 停下、门禁没过，或照 e 按没有新 head 处理），开头的「已结：」换成「P4 已结、P3 未结：」，把「P3 <合并提交> 起、」换成「P3 本批未合 main 321a916f（原因见 STATUS_LOG L<号>），#379 仍按 D-56 第 5 项四条件豁免判；」，「四条件豁免…退役」只对 P4 说；P4 本批没有推送的（不论停在哪一步，也不论 P3 推没推），第 31 条不改，另起一条阻塞写 P3、P4 各停在哪一步，交 supervisor。FINAL 第十四批 ⑧ 的「四条件豁免退役、main 对照改 321a916f」照同一口径写：P3 没有新 head 的写「四条件豁免对 P4 退役、main 对照改 321a916f；P3 本批未合 main，#379 仍按豁免判」，P4 没有推送的写「四条件豁免本批未退役，见 STATUS 新阻塞」。
     - 完成线：P3 门禁通过并推送一次；P4 c1 的五样、c 的修前对照、c2 的子集（有 c2b 的连同它之后的重跑）和三个变异都记进 STATUS_LOG；c15 树核对通过（不做 c15 的照第 2 项 e 写明原因）。仍开着：无。
  3. **前向迁移 B：给 A 的 apply_caaci_event_snapshot 缺席计数封顶（#380，c3、c4）。** 只封顶：B 不带 emptied 之类的新返回键，不写任何 DML，不加数据前置条件，不给表加 `CHECK (missing_checks <= 2)`。理由：missing_checks 的读者只有约束 community_events_unavailable_check（20261120122054 第 207 行）和 unhide_event（同文件第 1249 行），都只判 `>= 2`，封顶不改语义；B 的函数体和 A 只差一行，REGRESSION_A 里逐字钉的 made::text 不受影响；表约束文本钉在 VERIFY_20261120122054 第 181 行和 VERIFY_20261122035253 第 184 行，加约束会让 B 之后用来证明「没碰别的对象」的那次 VERIFY 重跑失败。A 在任何托管库都没应用，库里没有 caaci 行，所以不需要归一历史数据的 DML。
     - 现状：A 第 113–121 行是 `SET missing_checks = missing_checks + 1, …`，没有上限，也不按 availability 过滤；列是 `missing_checks smallint NOT NULL DEFAULT 0`（20261120122054 第 188 行）。smallint 加整数字面量按 integer 算，只在写回列时报 22003，所以 `LEAST(missing_checks + 1, 2)` 永远不会溢出，已经是 32767 的行下一次完整快照直接写成 2。
     - a. c3：新文件 `supabase/migrations/<B 时间戳>_community_event_sync_cap.sql`。时间戳取写文件时的 UTC（`date -u +%Y%m%d%H%M%S`），必须晚于 20261123201501，并且晚于 origin/main、P3、P4 三个 head 上的任何迁移（写进 STATUS_LOG）。照 ENGINEERING §5.0 第 5 条，先证明 main 上没有更新的定义：`git log origin/main --since=2026-11-23 -- supabase/migrations` 为空，`git grep -l apply_caaci_event_snapshot origin/main -- supabase/migrations` 为空，结果写进 STATUS_LOG；任一不为空的，不写 c3，原文记进 STATUS_LOG，P4 停在 c2（有 c2b 的是 c2b）之后等 supervisor 通知，P3、第 8 项和第 9 项照做。文件内容依次是：
       - 文件头，照写：
         ```sql
         -- P4.4 follow-up: cap the CAACI absence count at 2.
         -- Apply after 20261123201501 and its VERIFY. Every reader tests only
         -- missing_checks >= 2 (community_events_unavailable_check, unhide_event), so
         -- 0/1/2 keep their meaning while a row that stays absent can no longer push
         -- the smallint past 32767 and abort every complete snapshot (22003).
         -- Only that one line of apply_caaci_event_snapshot changes.
         BEGIN;
         SET LOCAL lock_timeout = '5s';
         SET LOCAL statement_timeout = '60s';

         DO $guard$
         DECLARE
           expected record;
           stored text;
         BEGIN
           FOR expected IN
             SELECT * FROM (VALUES
               ('public.claim_community_event_sync(text,interval)', 'a730ca4867b03e5379ee497571c7cae8'),
               ('public.apply_caaci_event_snapshot(boolean,jsonb)', 'a7cb04d8c754da448cd570ca6768964f'),
               ('public.finish_community_event_sync(text,text,text)', '1ea1588cb277079ab5911ba84924f450')
             ) AS known(signature, body_md5)
           LOOP
             SELECT pg_catalog.md5(routine.prosrc) INTO stored
               FROM pg_catalog.pg_proc AS routine
              WHERE routine.oid = pg_catalog.to_regprocedure(expected.signature);
             IF stored IS DISTINCT FROM expected.body_md5 THEN
               RAISE EXCEPTION 'community_event_sync_cap_precondition:function:%:%', expected.signature, coalesce(stored, 'missing');
             END IF;
           END LOOP;
         END
         $guard$;
         ```
       - 空一行，然后是 A 第 30–128 行，只做两处替换，用脚本从 A 的字节生成，不手抄（脚本放 ~/work/evidence/D60/，不进仓库）：第 30 行 `CREATE FUNCTION public.apply_caaci_event_snapshot(complete_in boolean, rows_in jsonb)` 换成 `CREATE OR REPLACE FUNCTION public.apply_caaci_event_snapshot(complete_in boolean, rows_in jsonb)`；第 114 行 `       SET missing_checks = missing_checks + 1,` 换成 `       SET missing_checks = LEAST(missing_checks + 1, 2),`。第 118 行的 CASE（`WHEN missing_checks + 1 >= 2`，读的是更新前的值）和第 120–121 行的 WHERE 一字不动；第 126–128 行的 OWNER、REVOKE、GRANT 照抄；脚本断言两个被替换的行各恰好出现一次。CREATE OR REPLACE 会把没写的属性恢复默认：第 32 行的 SECURITY DEFINER 漏了函数就变成 INVOKER，第 33 行的 `SET search_path = pg_catalog` 漏了 proconfig 就是空的，所以第 30–34 行必须原样照抄；参数名 complete_in、rows_in 和返回类型 jsonb 也不能变（CREATE OR REPLACE 不允许改参数名，PostgREST 按参数名调用）。函数体里不加注释，不加 STRICT、STABLE、PARALLEL、COST；claim 和 finish 不动；表、约束、触发器、授权、策略都不动。
       - 空一行，最后一行 `COMMIT;`。
       - 生成后核：从文件字节取 apply 的 `AS $function$` 到 `$function$;` 之间的内容求 md5，预期是 55227c4b42b7ac90e9b1ba34f274b057（supervisor 从 A 的字节照上面两处替换算的）；不相等说明函数体不止改了一行，停下查。这个值同时写进 VERIFY_B，第 10 项回放后还要和 `md5(prosrc)` 实测对一次。
       - 三件套放 supabase/_ops/，时间戳与 B 相同（L-SQL 按 `<ts>_*` 匹配），文件名 `PRECHECK_<B 时间戳>_community_event_sync_cap.sql`、`VERIFY_<…>`、`REGRESSION_<…>`。三份都必须过 scripts/database-operations-boundary.test.mjs：第 44–87 行要求每个 PRECHECK_、VERIFY_ 恰好一行 `^BEGIN;$`、一行 `^SET TRANSACTION READ ONLY;$`、一行 `^ROLLBACK;$`，ROLLBACK 是最后一条可执行语句，没有 `^COMMIT;$`；第 90–106 行要求 REGRESSION_ 有 `^BEGIN;$`、没有 `^COMMIT;$`、以 ROLLBACK 收尾。所以 VERIFY_B 照 VERIFY_A 第 3–6 行、REGRESSION_B 照 REGRESSION_A 第 1–9 行分行写：
         - PRECHECK_B（只读；在 VERIFY_A 之后、B 之前以 postgres 跑；第 1 行一句注释，第 2–5 行逐行照抄 PRECHECK_20261123201501 第 2–5 行，`\set ON_ERROR_STOP on`、`BEGIN;`、`SET TRANSACTION READ ONLY;`、`SET LOCAL search_path = pg_catalog;` 各占一整行，最后一行是 `ROLLBACK;`）。它和 PRECHECK_A 正好相反（PRECHECK_A 第 16–18 行断言三个函数不存在，A 之后它按设计失败）：① 三个函数存在，`md5(prosrc)` 依次等于上面守卫里的三个 A 值，不等报 `community_event_sync_cap_precheck_function:<签名>:<实测 md5 或 missing>`；② community_events.missing_checks 的「类型:非空:默认值」照 VERIFY_20261120122054 第 88–96 行那种写法等于 `smallint:true:0`，不等报 `community_event_sync_cap_precheck_column`；③ B 的论证依赖的两个读者没变：`pg_get_constraintdef` 读出的 community_events_unavailable_check 等于 `CHECK (((availability <> 'unavailable'::text) OR (missing_checks >= 2)))`（与 VERIFY_20261120122054 第 181 行同一个文本），`public.admin_execute_community_events(text,uuid,text,text,jsonb)` 的 md5 等于 f3095aaa03fcc202ae3b5e99e1eede08（VERIFY_20261122035253 第 36 行），不等报 `community_event_sync_cap_precheck_reader:<哪一个>`；④ 照 PRECHECK_A 第 20–28 行，service_role 对 community_events、community_event_sync_state 仍然没有 INSERT 和 UPDATE，不符报 `community_event_sync_cap_precheck_direct_write:<表>`。
         - VERIFY_B（只读，以 postgres 跑，格式照 VERIFY_A，报错前缀用 `community_event_sync_cap_function_*`，好在日志里和 VERIFY_A 分开）。逐个函数按这个顺序检查，每个检查一种报错：
           ```text
           签名                                                 返回      参数                                                   body md5
           public.claim_community_event_sync(text,interval)     boolean   source_in text, interval_in interval                   a730ca4867b03e5379ee497571c7cae8
           public.apply_caaci_event_snapshot(boolean,jsonb)     jsonb     complete_in boolean, rows_in jsonb                     55227c4b42b7ac90e9b1ba34f274b057
           public.finish_community_event_sync(text,text,text)   boolean   source_in text, outcome_in text, error_code_in text    1ea1588cb277079ab5911ba84924f450
           ```
           ① `pg_get_function_result(to_regprocedure(签名))` 不等于返回 → `community_event_sync_cap_function_result:<签名>`；② `pg_get_function_arguments(…)` 不等于参数（PostgREST 按参数名调用，api/_community-events-sync.js 第 95–96 行）→ `community_event_sync_cap_function_arguments:<签名>`；③ md5(prosrc) → `community_event_sync_cap_function_body:<签名>:<实测>`；④ owner 不是 postgres、prosecdef 不是 true、provolatile 不是 'v'、proisstrict 不是 false（VERIFY_A 没钉这一项，第十三批核查发现 claim、finish 加 STRICT 时没有任何东西会红）、proconfig 不是 `ARRAY['search_path=pg_catalog']` → `community_event_sync_cap_function_attributes:<签名>`；⑤ EXECUTE 授权照 VERIFY_A 第 37–50 行（只有 service_role、都不可转授、anon 和 authenticated 没有）→ `community_event_sync_cap_function_grants:<签名>:<列出的角色>`。三个函数都过了以后，查 public 下 proname 是这三个名字的 pg_proc 行数等于 3，不等 → `community_event_sync_cap_function_overloads:<行数>`。最后 `RAISE NOTICE 'community_event_sync_cap_verified'`。
         - REGRESSION_B（只在 L-SQL 跑；骨架照 REGRESSION_A：第 1–9 行的文件头和事务设置，第 10–63 行的 pg_temp 函数，key 前缀改成 'caac1124-2026-4000-8000-'，expect 的报错前缀改成 'CAP scenario'；第 319–351 行逐例 ZX001 回滚和汇总，逐例那一行的 DECLARE 加一个 `walk text := ''`，汇总一行写 `CAP_TOTAL|cases=%|pass=%|fail=%`，有失败就 RAISE；不插 moderation_keywords）。8 个用例，每个都从空的 caaci 行开始：
           1. cap-from-32767-unavailable：apply(true,[row1,row2])；UPDATE row1 为 availability='unavailable'、missing_checks=32767、missing_since=now()−300 天；made := apply(true,[row2 ‖ {"title":"Fresh"}])。期望 made::text 是 `{"complete": true, "rejected": 0}`，row1 的 `availability||':'||missing_checks` 是 `unavailable:2`，row2 的 title 是 `Fresh`。
           2. cap-from-32767-hidden：apply(true,[row1,row2])；UPDATE row1 为 availability='hidden'、hidden_reason='admin'、missing_checks=32767、missing_since=now()−300 天；apply(true,[row2])。期望 row1 的 `availability||':'||hidden_reason||':'||missing_checks` 是 `hidden:admin:2`。
           3. three-absences：apply(true,[row1])，再三次 apply(true,'[]')，每次之后把 row1 的 `availability||':'||missing_checks` 接进 walk。期望 walk 是 `visible:1,unavailable:2,unavailable:2`。
           4. missing-since-kept：apply(true,[row1])；UPDATE row1 为 availability='unavailable'、missing_checks=2、missing_since=now()−5 天；apply(true,'[]')。期望 `(missing_since = now() - interval '5 days')::text` 是 `true`，missing_checks 是 2。
           5. reappear-after-cap：同用例 4 的准备，再 apply(true,[row1])。期望 `availability||':'||missing_checks||':'||(missing_since IS NULL)::text` 是 `visible:0:true`。
           6. outside-window-untouched：apply(true,[row1])；UPDATE row1 为 starts_at=now()−200 天 2 小时、ends_at=now()−200 天、availability='unavailable'、missing_checks=32767、missing_since=now()−300 天；apply(true,'[]')。期望 missing_checks 仍是 32767。
           7. partial-keeps-count：apply(true,[row1])，两次 apply(true,'[]')，再 apply(false,'[]')。期望仍是 `unavailable:2`。
           8. function-contract：从目录读，三个函数 proisstrict=false 且 prosecdef=true 的个数是 3；`has_function_privilege` 对 anon、authenticated × 三个签名为 false 的个数是 6（照 REGRESSION_A 用例 33，不在 SET ROLE 下去调：本地镜像上没有 EXECUTE 的调用会让后端 SIGSEGV、整库重启，STATUS 阻塞第 19 条）。
       - 同一个提交里还有（ENGINEERING §5.0 第 1 条）：manifest.sha256 末尾追加第 190 行 `<B 的 sha256>  <B 文件名>`（sha256 用 `shasum -a 256` 生成，前 189 行一个字节不改）；仓库根 README.md 第 91 行的 186 改成 187，第 92 行在「1 条 2026-11 CAACI 活动同步候选（`20261123201501`，尚未应用）」后面加「、1 条 2026-11 CAACI 缺席计数封顶候选（`<B 时间戳>`，尚未应用）」；scripts/release-migration-count-boundary.test.mjs 第 37 行 186 改 187。改第 37 行之前先单跑 `node --test scripts/release-migration-count-boundary.test.mjs`，必须红（actual 187、expected 186），记进 STATUS_LOG，改完再跑必须绿；`npm run verify:migrations` 通过；`git diff 0e7fbc13 -- <六条冻结迁移>` 为空；`git diff 0e7fbc13 -- supabase/migrations/manifest.sha256` 只多末尾一行。
     - b. c4：夹具和 node 测试（普通 PostgreSQL，计入 TEST）。在 scripts/fixtures/community-member-events-database.mjs 第 70 行之后新导出 `startEventSyncCapDatabase()`：先 `startEventSyncDatabase()`，再 `db.sql(readMigration('<B 文件名>'))`，出错时 `db.stop()` 再抛出，写法照第 61–70 行。startEventSyncDatabase 不改，A-only 的对照要用它；现有 scripts/community-event-sync.test.mjs 的 9 条照旧跑在 A 上。新测试文件 `scripts/community-event-sync-cap.test.mjs`（连库的用例带 `{ skip: SKIP }`），断言：
       - ① 合同：三个函数的 `oid::regprocedure|pg_get_function_arguments|pg_get_function_result|prosecdef|proisstrict|provolatile::text|proconfig|proowner::regrole|proacl`，A+B 与只有 A 时逐字相同。
       - ② 对照组只用 A 的夹具：用 db.sql 种好 row1 unavailable:32767、row2 hidden/admin:32767，对另一行做一次完整 apply，用 `db.attempt('SELECT public.apply_caaci_event_snapshot(true, …::jsonb)', { role: 'service_role' })`（它总是回滚，返回 `<SQLSTATE>:<消息>`），返回匹配 `/^22003:/`；实验组用 A+B，同一步改用提交的调用 `db.as('SELECT public.apply_caaci_event_snapshot(true, …::jsonb)', 'service_role')`（提交的调用，返回 psql 输出的原文；夹具链最后落到 scripts/fixtures/community-p3-database.mjs 第 103–104 行，现有 scripts/community-event-sync.test.mjs 第 70 行就是这样调 apply 的；db.attempt 不行，它总是回滚，而且只回 `ok:<行数>`），返回值逐字等于 `{"complete": true, "rejected": 0}`，再用 db.sql 读出两行分别是 unavailable:2、hidden:2，第三行的新标题写进去了。
       - ③ 新行连续五次缺席，依次是 visible:1、unavailable:2、unavailable:2、unavailable:2、unavailable:2；missing_since 始终等于第一次缺席的时间；之后重新出现是 visible:0。
       - ④ `db.mutate('operator', 'unhide_event', { event_id, reason })`：计数 2 的 hidden/admin 行恢复成 unavailable:2，计数 1 的恢复成 visible:1。
       - ⑤ 179 天窗口外、计数 32767 的行，完整 apply 之后仍是 32767。
       - ⑥ 守卫：在 A+B 上再执行一次 B，抛出的错误含 `community_event_sync_cap_precondition:function:public.apply_caaci_event_snapshot(boolean,jsonb):55227c4b42b7ac90e9b1ba34f274b057`；在 `startMemberEventsDatabase()`（没有 A）上执行 B，含 `community_event_sync_cap_precondition:function:public.claim_community_event_sync(text,interval):missing`。守卫让 B 不能重复执行，这是故意的，不要改成幂等。
       - ⑦ 不连库的纯 node 比对（不带 skip）：分别取 A、B 文件里 apply 的 `$function$ … $function$` 函数体按行比较，恰好一行不同，A 那行是 `       SET missing_checks = missing_checks + 1,`，B 那行是 `       SET missing_checks = LEAST(missing_checks + 1, 2),`；两份定义的首行只差 `OR REPLACE `。
       - 普通 PostgreSQL 夹具和 supabase 镜像不一样：在这类夹具上 VERIFY_20261122035253 本来就会报 update_updated_at 的授权（与 B 无关），所以 node 测试不跑任何 VERIFY 文件，VERIFY 和 REGRESSION 的结论只看第 10 项 c 的 L-SQL。
       - 变异（每个临时改 B 文件、单独跑、跑完恢复，核 B 的 sha256 与变异前相同、`git status --porcelain` 只剩本来要提交的文件）：去掉 LEAST → ② 红（22003）；封顶改成 3 → ③ 红；去掉 SECURITY DEFINER → ① 红；加 STRICT → ① 红；去掉 `SET search_path = pg_catalog` → ① 红；把函数体里的 `'179 days'` 改成 `'178 days'` → ⑦ 红。
     - c. 早跑一次 L-SQL：c3 的文件都写好、提交之前（lsql-replay.sh 挂载的是工作区的 supabase/，不是提交；D-56 有在未提交改动上回放的先例，材料 STATUS_LOG 第 2994 行），先跑 `$LSQL ~/work/illini-events-20261120 20261120100354 20261120122054 20261122035253 20261123201501 <B 时间戳>`，用第 10 项 c 那份 controls 副本（这是第一次用：先从 ~/work/evidence/D59/ 复制到 ~/work/evidence/D60/，第 7 项 c、第 10 项 c 都用这一份）挂第 10 项 c 的第 1–7 步、VERIFY_B 的负对照和 REGRESSION_B 的变异轮。files=187、CAP_TOTAL cases=8 pass=8 fail=0、链内的 PRECHECK_B 和 VERIFY_B 通过、第 1–7 步都按第 10 项 c 的期望，才提交 c3；B 和三份 _ops 文件有错的，在提交之前就地改，不另补提交（这句只管这次早跑；c3 提交之后才查出的，照第 10 项 a 的修复提交那一款）。负对照和变异轮这一次只作参考：不符的先就地改 VERIFY_B、REGRESSION_B，改好了再提交；改不好的照样提交 c3，原文记进 STATUS_LOG，留给第 10 项 c 末尾那条规则在最终 head 上判（修两轮仍不符的交 supervisor，B 照 e 冻结）。这一次只为早发现，L-SQL、回放后对照、负对照和变异轮的正式结论都在第 10 项 c 的最终 head 上做，期望值写在那里。
     - 完成线：c3、c4 各自的测试通过并提交；第 10 项 c 全部按期望报项（照第 10 项 c 末尾修两轮仍不符、或照硬截止那一款不再修而交 supervisor 的，FINAL ② 第 3 项那一行记「负对照或变异轮未全部按期望，见 ⑥」）；B 冻结（第 10 项 e）。仍开着：P4.11 由 Eric 应用五条迁移（含 B）；P4.4 DoD ④（真实 dry-run 要等 P4.3 上线和那一次授权 GET）。
  4. **同步模块：错误码按调用位置拆分，加空快照码，补四个测试缺口（#380，c5、c6）。** 行号都是 api/_community-events-sync.js@0e7fbc13。上游错误不会走到 apply 的 catch：fetchCaaciSnapshot（第 49–61 行）自己 try/catch、从不抛出；第 106–108 行只会收到预算错误、投影异常和 apply 调用的错，第 118–122 行只收 finish 的错。所以按调用位置拆分就够，不按消息文本猜来源。投影（第 83–94 行）和 apply 调用在同一个 try 里，投影抛的异常也会落成 apply_failed；投影的输入已由 normalizeCaaciEvents 校验过，本批不为它另设码，只在 §9.9 和根 RUNBOOK 的码表里写明（第 9 项 e、g）。
     - a. c5 改代码：
       - 第 31–46 行的 failureCode 只留上游用途，改成：
         ```js
         function failureCode(error) {
           // This is an untrusted I/O boundary. Arbitrary error messages never become codes.
           try {
             if (error instanceof SyntaxError) return 'bad_json'
             if (!(error instanceof Error)) return 'unexpected_failure'
             if (error.name === 'AbortError' || error.message === 'request_timeout') return 'timeout'
             if (error.message === 'response_too_large') return 'too_large'
             if (error.message === 'upstream_redirect') return 'upstream_redirect'
             if (error.message === 'response_malformed') return 'bad_json'
             return 'unexpected_failure'
           } catch {
             return 'unexpected_failure'
           }
         }

         // Supabase RPC failures name the step, so they never read as a CAACI response.
         function rpcFailureCode(step, error) {
           try {
             if (error instanceof SyncDeadlineError) return 'deadline'
             if (!(error instanceof Error)) return step + '_failed'
             if (error.message === 'provider_timeout') return step + '_timeout'
             const status = /^provider_status_([45]\d{2})$/.exec(error.message)
             return status ? step + '_http_' + status[1] : step + '_failed'
           } catch {
             return step + '_failed'
           }
         }
         ```
         保留 try/catch 和 `instanceof Error`，状态码只认 `[45]\d{2}`：测试文件第 151 行那个一读 message 就抛错的对象钉着这一点。原第 34 行的 SyncDeadlineError 分支挪进 rpcFailureCode，fetchCaaciSnapshot 里到不了它。
       - 三处一起改，只改一处会留下数据库故障被叫成上游码的口子：第 107 行 `result = failed(failureCode(error))` 改成 `result = failed(rpcFailureCode('apply', error))`；第 119 行 `const code = failureCode(error)` 改成 `const code = rpcFailureCode('finish', error)`（只进日志，不进 sync_state）；第 100 行 `failed('schema_mismatch')` 改成 `failed('apply_result_invalid')`（schema_mismatch 从此只指上游 schema 不符，api/_community-events.js 第 115 行）。第 72–76 行的 claim_failed 不动，上游的码一个不改。
       - 第 101–104 行改成：
         ```js
               else result = {
                 outcome: applied.complete ? 'ok' : 'partial',
                 code: applied.rejected ? 'rows_rejected' : applied.complete && rows.length === 0 ? 'empty_snapshot' : null,
                 rejected: applied.rejected,
               }
         ```
         空快照不加守卫，supervisor 按 D-43 代定（Eric 可推翻，写进 ⑧）：v1 唯一的取消信号是删除（ENGINEERING §9.1），加守卫会让 CAACI 删掉近 180 天里最后几场活动时永远撤不下来；不加守卫的代价是官网故障回 200 空的完整快照时，两次完整快照之后 CAACI 活动全部撤下，下一份正常快照自动恢复（A 第 93–94 行，hidden 不变），没有站外副作用。outcome 仍是 ok，不报 Sentry：background-jobs.js 第 290 行只在 failed、partial 或 rejected>0 时报，ok 且 rejected 为 0 本来就不报，background-jobs.js 不改；CAACI 合法地空着时（近 180 天没有活动）每 12 分钟一次的报告就是噪声。码要靠 finish 写进 last_error_code，Eric 用 RUNBOOK 那条 SELECT 看得到。新码都满足 `^[a-z0-9_]{1,40}$`（20261120122054 第 252 行），不需要迁移。
       - 授权翻转的断言恰好 5 条（api/_community-events-sync.test.mjs）：第 148 行 'timeout' → 'apply_timeout'；第 149 行 'bad_json' → 'apply_failed'；第 150 行 'http_503' → 'apply_http_503'；第 151 行 'unexpected_failure' → 'apply_failed'；第 166 行 'schema_mismatch' → 'apply_result_invalid'。worker 和 budget 测试、scripts/sync-community-events.test.mjs、scripts/community-event-sync.test.mjs 都不应翻转；翻了的不改，照抬头记进 STATUS_LOG 交 supervisor。
       - 新增用例：第 132–152 行同一个表里加 `provider_status_400` → apply_http_400、`provider_status_404` → apply_http_404、`provider_redirect` → apply_failed、来自 apply 的 `response_too_large` → apply_failed，循环里（第 153–160 行）加一条 `assert.equal(code.startsWith('apply_'), options.throwOn === 'apply_caaci_event_snapshot')`。第 171–178 行的 finish 用例拆成三组，断言 `actual.logs[0][1]` 依次是 `{ code: 'unexpected_failure' }`（finish 回 false）、`{ code: 'finish_failed' }`（provider_malformed）、`{ code: 'finish_http_503' }`（provider_status_503），其余断言照旧。空快照：complete 的 feed 把 events 换成 `[]`，result 是 `{ outcome: 'ok', code: 'empty_snapshot', rejected: 0 }`，finish 的 `outcome_in` 是 ok、`error_code_in` 是 empty_snapshot；第 113–115 行的 caaci-v1-incomplete.json（partial 的空快照）照旧是 code null，不改。worker 测试（api/_community-events-sync-worker.test.mjs）在 worker() 替身里给 apply 加一个 `options.applyStatus`：设了就回这个状态码、正文 `{"code":"22003","message":"Synthetic database detail"}`；新用例 applyStatus 400：响应 200、counts 那个键是 failed，finish 的 `error_code_in` 是 apply_http_400，Sentry 恰好一次、extra 精确等于 `{ outcome: 'failed', code: 'apply_http_400', rejected: 0 }`，'Synthetic database detail' 不出现在日志、Sentry 和 finish 参数里（用第 82–88 行的 diagnosticStrings）。worker 另加空快照用例：`sourceBody` 用 complete feed 把 events 换成 `[]`，counts 那个键是 ok，finish 的 `error_code_in` 是 empty_snapshot，Sentry 0 次。
       - 变异（各自单独做、恢复后核 sha256）：整个模块退回 0e7fbc13 → 必须红，红的条数记下；第 59 行上游改用 rpcFailureCode → 上游各例红；状态码分支改回 httpFailureCode → apply 状态码各例红；第 100 行改回 schema_mismatch → 红 1 条；finish 那处用 'apply' 前缀 → finish 三组里红；删掉 empty_snapshot 分支 → 两条空快照用例红。
     - b. c6 只改测试，不改行为：
       - worker 测试第 81 行的助手改成 `rpcNames(result).filter(name => /community_event|caaci_event/.test(name))`。原来的 `includes('community_event')` 看不见 apply_caaci_event_snapshot，第 129 行「apply 和 finish 都没被调」实际只证明了 finish 没调。先改这个助手，再写任何「apply 没被调用」的断言。现有断言不应翻转（第 95、102、114、129、147 行照旧过）。
       - 第 153–160 行的循环加调用序列断言：throwOn 是 apply 时 `actual.calls.map(call => call.name)` 是 `['claim_community_event_sync','apply_caaci_event_snapshot','finish_community_event_sync']`，其余（全是上游失败）是 `['claim_community_event_sync','finish_community_event_sync']`。worker 另加一条：sourceStatus 取 403、404、500、503，sourceBody `'{}'`，syncCalls 都是 `['claim_community_event_sync','finish_community_event_sync']`。
       - 预算：D-59 第 2 项 f 逐字钉了 api/_community-events-sync-budget.test.mjs 第 21–44 行的 ①（5000、5000、3500、1500），它的上游一步正好等于上限，分不出公式和常量，但 ① 不改，只新增 ①b：deadline = now + 12_500，claim 替身拨前 4000、上游拨前 1000、apply 拨前 1000、finish 拨前 0，期望依次是 `['claim_community_event_sync',5000]`、`['upstream',3500]`、`['apply_caaci_event_snapshot',2500]`、`['finish_community_event_sync',1500]`，结果是 `{ outcome: 'ok', code: null, rejected: 0 }`。
       - worker 的 armed 用例：用 `t.mock.method(globalThis, 'setTimeout', …)` 记最后一次时长，worker() 的 fetch 替身在每条 calls 里记 armed（加 `options.lastTimer`），apply 替身加 `options.onApply` 钩子；onOrphan 把时钟拨到剩 12_500，onClaim 拨前 4000，onSource 拨前 1000，onApply 拨前 1000；断言 claim、caaciorg、apply、finish、purge_completed_background_jobs 的 armed 依次是 `[5000, 3500, 2500, 1500, 5000]`。
       - 投影：第 99–101 行之后加两条：每个 rows_in 元素的 `Object.keys(row).sort()` 都等于这 21 个键的字面数组 `['all_day','content_hash','ends_at','location','occurrence_count','organizer_name','page_url','region','register_url','registration_mode','registration_open','source_key','source_type','source_updated_at','starts_at','summary','summary_en','takes_registrations','time_zone','title','title_en']`；再从 A 文件里取 `source_row ->> '<键>'` 的去重集合，也等于这 21 个。
       - 变异：M8（模块第 81 行 `if (snapshot.error)` 那个分支里先调一次 `call('apply_caaci_event_snapshot', { complete_in: true, rows_in: [] }, stepTimeout(deadline))`）→ 单测红，worker 用例只在助手修好以后才红（修前、修后各跑一次记下）；M6b（background-jobs.js 第 185 行改成 `rpc(origin, name, args, timeLeft())`）→ armed 用例红；M6c（第 80 行改成 `fetchCaaciSnapshot(fetch, 5000)`）→ ①b 和 armed 红；投影多加 review_flag、多加 `availability: 'visible'`、删掉 content_hash → 各红一条。D-59 原有的变异（去掉 1000 毫秒下限、三步不传第三参等）照旧要红。c6 只补测试、不改行为，用旧模块核一次：临时 `git show 0e7fbc13:api/_community-events-sync.js > api/_community-events-sync.js`，用 `--test-name-pattern` 只跑 ①b、armed、worker 的 sourceStatus 和投影这四个用例（用例名记进 STATUS_LOG），必须全绿，跑完恢复、核 sha256。调用序列那条和 c5 改过的期望在同一个循环里（第 153–160 行），旧模块上会先因 c5 的期望红，不在这里判，由 M8 证明。
     - c. 文档：ENGINEERING §9.9 和仓库根 RUNBOOK「CAACI events sync」的写法见第 9 项 e、g。apply_http_400、apply_http_404 的含义（通常是 apply 里行级名单以外的 SQL 错误、函数不存在或 schema cache 没刷新）来自 PostgREST 文档的映射，没有实测，两处都写「通常」。
     - 完成线：c5、c6 的新旧用例和变异全部按期望。仍开着：无。
  5. **客户端（#380，c7–c11b）。** 小于 1024 和小程序上活动页的现有页头一点不变；CommunityHeader.vue 一个字节不改；本批新增的 CSS 不写 hex 字面量（`git diff 0e7fbc13 -- 'app/src/**/*.vue' 'app/src/**/*.css' | grep '^+' | grep -E '#[0-9a-fA-F]{3,8}\b'` 为空）。临时跑 Playwright（截图、探针）不经 $RC 时要带 `VITE_SUPABASE_URL=https://00000000000000000000.supabase.co`，否则 `supabaseUrlForBuild()` 直接抛错，巡检全错。断言「不出现」的一律先等对应的响应，再保持 500ms 再断言。
     - W1（c7，页头搜索把词交给广场）：
       - 现状：useEventHeader.ts 第 15–21 行的 openCommunity 只设 pendingBoard、pendingView；第 8 行的 search 没人读；三页（events/index.vue、event/detail/index.vue、event/create/index.vue 各第 8–9 行）把 `@search-input`、`@search-submit`、`@search-open` 都接到 headerAll，第一次按键就切到广场、词丢了。桌面上 search-open 只在 CommunityHeader 的手机分支里，是死接线。广场的搜索词是页面局部的 searchText（plaza/index.vue 第 1138 行），showAll（第 1049–1055 行）在已经是 all 时直接 return（第 1051 行），runSearch 在「关注的人」标签下会改成 active 再 return（第 1150–1153 行）。
       - 改：communityNavigation.ts 第 2–5 行加 `pendingSearch: null as string | null`，第 7–11 行 openCommunityBoard 里同时置 `communityNavigation.pendingSearch = null`。同一个提交里，抬头列的 7 条 `deepEqual(communityNavigation, { pendingBoard: null, pendingView: null })` 期望只加 `pendingSearch: null`，其余断言不动（不另建交接对象来躲这 7 条）。useEventHeader.ts 的 openCommunity 改成 `function openCommunity(view: 'home' | 'all', query = '') { communityNavigation.pendingBoard = null; communityNavigation.pendingView = view; communityNavigation.pendingSearch = query.trim() || null; uni.switchTab({ url: '/pages/plaza/index' }) }`，新增 `const submit = () => openCommunity('all', search.value)` 并在返回对象里加 `submit`。三页的解构（events/index.vue 第 115–116 行、detail 第 97–98 行、create 第 88–89 行）加 `submit: headerSubmit`（名字不能用 headerSearch，它已经是 search 那个 ref），模板第 8–9 行改成只接 `@search-submit="headerSubmit"`，去掉 `@search-input` 和 `@search-open`：打字时留在本页，回车才交接。plaza/index.vue 的 onShow（第 1013–1028 行）：解构加 pendingSearch，和另外两项一起置 null；在 `syncAddress()` 之后、`if (homeStale)` 之前加 `if (pendingSearch) { searchText.value = pendingSearch; onSearchSubmit() }`，必须调 onSearchSubmit，不能只赋值。
       - 测试（community-event-desktop.spec.ts，1280）：照抬头去掉第 123–146 行循环里的 'search' 档，另写一个 describe，共 8 条新用例：(1)–(6) 路由 list、detail、create × 广场之前的视图 home、all；(7) 路由 list、广场之前在 all 视图并点了「关注的人」标签（选择器【OMO自决】）；(8) 对照：list 上空输入框回车。list、detail 用访客，detail 从列表点第一张卡进；create 用 member 读者、开关打开（fixture 默认），从列表点 `.header .me-entry` 进。每条：先给 `**/rest/v1/rpc/search_community_posts` 装 route 回 `[]` 并用 `page.on('request')` 计数；在 `header(page).locator('input')` 上 `pressSequentially('Synthetic')`，保持 600ms（比广场的 300ms 去抖长），断言 URL 仍是原活动页、搜索请求 0 次、输入框值是 'Synthetic'；先建 `page.waitForRequest('**/rest/v1/rpc/search_community_posts')`，再 `press('Enter')`；断言 URL 匹配 `/pages\/plaza\/index\?view=all$/`，请求的 `postDataJSON().terms_in[0]` 是 'synthetic'，`.cx-hdr:visible input` 的值是 'Synthetic'。(8) 空框回车：URL 到 view=all，保持 600ms，搜索请求 0 次。变异各自必须红：恢复 list 页的 `@search-input="headerAll"`（第一次按键就离开）；广场不读 pendingSearch（输入框空、没有请求）；只赋值、不调 onSearchSubmit（至少「之前视图 = all」那档红）。另在 c7 上复跑 D-59 第 4 项两个只有 OMO 自报、没人复跑过的变异对照（W1 正好改了它们护着的代码）：把当前项传回「社区」→ 1280「活动」是当前项那条红；临时去掉三页 CommunityHeader 外层的 `#ifdef H5`，跑 mpci 后照 D-59 第 4 项核小程序产物（三页 .json 的 usingComponents 没有 CommunityHeader、.wxml 没有 community-header）→ 必须红。恢复后核 sha256，结果记进 STATUS_LOG。
       - 广场不变式：在 c6 和 c7 上各用一次性的私有 spec（照第 5 项截图的拍法，不提交）取 plaza 1280 的 `.cx-hdr` outerHTML，去掉 data-v-* 属性后 sha256 相同，记进 STATUS_LOG；另核 `git diff 0e7fbc13 -- app/src/components/CommunityHeader.vue` 为空、`git diff 0e7fbc13 -- app/src/pages/plaza/` 只落在 onShow 那一段。
     - W2（c8，从活动页登录后回到原页）：
       - 现状：useEventHeader.ts 第 22 行是 `uni.navigateTo({ url: '/pages/login/index' })`；而且只把它换成 requireAuth() 也修不好：navigationIntent.ts 第 124–139 行的 LOGIN_NO_PARAM_ROUTES、第 141–144 行的 LOGIN_UUID_ROUTES 里没有任何活动路由，第 232 行 `!/^\/pages\/[a-z0-9-]+\/[a-z0-9-]+$/.test(rawPath)` 会拒掉 /pages/event/detail/index 这种三段路径，requireAuth 拿到 null 就悄悄退回不带参数的 /pages/login/index（navigationIntent.ts 第 462–466 行）。create/index.vue 第 135 行、MemberEventStart.vue 第 29 行、app/src/pages/event/useOrganizerContact.ts 第 29 行三处现有门禁同样丢了返回目标。
       - 改：LOGIN_NO_PARAM_ROUTES 末尾加 `'/pages/events/index'`、`'/pages/event/create/index'`；LOGIN_UUID_ROUTES 加 `'/pages/event/detail/index'`；第 232 行的正则改成 `/^\/pages(?:\/[a-z0-9-]+){2,3}$/`。WELCOME 的两个集合不动，真正把关的仍是白名单集合。useEventHeader.ts 改成 `const { isLoggedIn, requireAuth } = useAuth()` 和 `const login = () => { requireAuth() }`：不传参数时 requireAuth 用当前页的 fullPath 当返回目标，默认 navigateTo 压栈，与广场的 goToLogin 一致。上面三处门禁随之修好，代码不用动。
       - 测试：app/smoke/navigation-intent-boundary.test.mjs 新增一条（计入 TEST）：`parseReturnRoute(<路由>, 'login')` 对 '/pages/events/index'、'/pages/event/create/index' 得到 `{ path, params: {} }`，对 `/pages/event/detail/index?id=<大写 UUID>` 得到 path 和小写的 `{ id }`；三条在 'welcome' 用途下都是 null；以下都是 null：detail 不带 id、`id=bad`、多带参数、列表或发起页带 id 或别的参数、四段路径、'/pages/event/login/index'、含 '..'、'/pages/a/b/c'；`loginReturnRouteFromPage` 对 H5 的 `{ $page: { fullPath } }` 和小程序的 `{ route, options }` 两种形状都得到 detail 的规范路径；`stageLoginReturnIntent` 对 detail 返回 nonce。原有用例全部照旧过。smoke：照抬头去掉第 123–146 行循环里的 'login' 档，另写三条：list、detail 用访客，create 用访客加 `open: false`（开关打开时发起页自己的门禁会先 redirectTo 登录页，页头的登录点不到）；点页头 `.cx-login` 后断言 URL 匹配 `/pages\/login\/index\?intent=[A-Za-z0-9_-]{12,80}$/`，并断言 `JSON.parse(sessionStorage['caaci.login-return.v1']).route` 等于 `{ path, params }`（detail 的 params 是 `{ id: EVENT_ID }`）。community-member-events.spec.ts 第 143 行收紧成同样的 `?intent=` 断言，并断言 route.path 是 '/pages/event/create/index'；同文件另加一条：访客、开关打开直接打开发起页，应 redirect 到 `login?intent=`，route 是发起页。变异：login 改回 `uni.navigateTo({ url: '/pages/login/index' })` → 页头三条红；正则退回两段 → node 用例和 detail、create 的 smoke 红；从 UUID 集合去掉 detail → node 用例和 detail 的 smoke 红。
     - W4b（c9a）、W4a（c9b），各自一个提交，W4b 在前：
       - W4b：灰字在 events/index.vue 第 92 行，位于 loading、loadError、past、未来列表整条分支链之后，所以加载中、加载失败和往期视图下也会显示；SPEC 第 640 行把它放在未来列表页底，第 767 行写加载失败「不显示空态文案」。把第 92 行整行挪进第 59–91 行的 `<template v-else>`，放在第 87–90 行的 `.ev-foot` 之后。staleCheckedAt 这个 computed 保留（D-61 学校 26 小时那一支接着用）。未来列表时 DOM 顺序不变，截图预计不变。测试加在 community-event-freshness.spec.ts（只新增）：① list_community_events 回 500、同步状态过期：events-failed 可见；等 sync_state 的响应，再保持 500ms，events-stale 数量为 0。② 往期视图：点 events-past-link，events-past 或 events-empty 可见，保持 500ms，events-stale 为 0。③ 加载中：挂住列表的 route，等到 sync 响应，`[aria-busy="true"]` 可见且保持 500ms 后 events-stale 为 0；放行后 events-stale 出现。变异：把这一行挪回原位，三条都红。现有第 31–46、74–90 行的用例照旧过。
       - W4a（必须在 c2 之后，第 2 项 c 的修前对照记录的是详情页会读这张表）：detail/index.vue 第 143–145 行那次 `void caaciLastSuccess().then(...)` 挪到 try 里 `event.value = row`（第 150 行）之后，改成 `if (row?.source_type === 'caaci') void caaciLastSuccess().then(value => { if (mine === epoch) lastSuccess.value = value })`。从列表点进来时 findEvent 走缓存，第 11 行出现的时机基本不变；直接打开详情时晚一次往返。测试（freshness spec，只新增）：member、partner、campus 三种来源各一条，用 `page.on('request')` 给 community_event_sync_state 计数，networkidle 之后保持 500ms，计数为 0；caaci 计数至少 1 且第 11 行显示；不带 id 打开详情，event-gone 出现，保持 500ms，计数为 0。变异：恢复无条件读取 → member、partner、campus、无 id 四条红。之后 pages.smoke 的详情页巡检不再读 sync_state，community_event_sync_state 仍留在 STUB_TABLES 里（列表还读它）。
     - W5a、W5b（c10）：
       - 现状：768 时 AppSidebar 让出 240px，`.secondary-content` 宽 calc(100% − 48px) 即 480（App.vue 第 3274、3282–3284 行）；EventsSidebar.vue 第 30 行 `flex: 0 0 240px`，第 39–41 行在 ≥768 且开关打开时显示 S2；events/index.vue 第 248 行 gap 24px；`.ev-main` 只剩 216px。EventCard.vue 第 96–99 行 `.evc-tag` 只有 nowrap，没有 max-width 和省略号。visualAudit 的 overflow 只量 documentElement，而 App.vue 第 2960 行给 `.page` 设了 overflow-x:clip，测不到栏内溢出。
       - W5b：删掉 EventsSidebar.vue 第 39–41 行（≥768 显示 S2 的那段），S2 只在 ≥1024 显示，与 SPEC 第 644 行只给桌面 1280 定义侧栏、第 334 行 <1024 用手机布局一致；页头的「发起活动」描边按钮在 ≥768 照旧显示。模板里的 `with-create` 类名绑定保留不动，STATUS_LOG 记一句。不选「把 S2 挪到列表下面」：纵向排列时第 30 行的 flex-basis 240px 会变成 240px 高。测试：768、开关打开，`.events-sidebar` 的 computed display 是 none，`.ev-main` 的宽度等于 `.secondary-content` 的 clientWidth（预计 480）。变异：恢复第 39–41 行 → 红。community-event-desktop.spec.ts 第 55–61 行的 1280 量尺照旧过。
       - W5a：`.evc-tag` 加 `max-width: 100%; box-sizing: border-box; overflow: hidden; text-overflow: ellipsis;`，保留 nowrap（详情页来源条仍显示全名）。测试：390、768、1280 三档，英文，member 读者，开关打开；数据里放一条合成合作组织活动，partner_name_en 是在测试里现场拼出的 80 字合成名（只用字母和空格）。对列表的每个 `.ev-main .evc-tag`：先 `el.scrollIntoView({ block: 'center', inline: 'nearest' })` 再取 rect（390 下多数卡在首屏以外，elementFromPoint 对视口外的点返回 null；只用 scrollIntoViewIfNeeded 的话，已在视口里、却压在底部 tab 栏或吸顶条下面的标签不会滚动，点到的是那些 chrome，代码对了也会红）；rect.right ≤ 所在 `.evc` 的 rect.right − 该卡 computed padding-right + 0.5；`elementFromPoint(rect.right − 2, 标签中线)` 的 `closest('.evc-tag')` 就是这个标签，不在 `.events-sidebar` 里。首页（广场 home 视图）近期活动里的每个 `.evc-tag` 在 390 和 1280 做同样的断言。变异：删掉这四条声明 → 390（80 字名）和 768 必须红。
     - W3（c11a）、W6（c11b），只加测试，各自一个提交：
       - W3：community-event-desktop.spec.ts 新开一个 describe，视口 1280×600，member 读者：打开 `pages/event/detail/index?id=EVENT_ID` 等 `.ed-title`；开关打开时打开 `pages/event/create/index` 等 `.me-form`。`window.scrollTo(0, document.documentElement.scrollHeight)` 之后先断言 `window.scrollY > 120`（滚不动时测试要先失败，不许假绿），再断言页头 toBeInViewport、`Math.abs(getBoundingClientRect().top) ≤ 1`，并且 `document.elementFromPoint(640, 28)?.closest('.cx-hdr')` 不为空。变异：分别删掉 detail/index.vue 第 298 行、create/index.vue 第 228 行的 `position: sticky`，对应那条必须红。
       - W6：app/smoke/mp-component-wxss-boundary.test.mjs 第 128–146 行的现有用例不动，另加一条（只加严）：同样只留 MP-WEIXIN 分支并编译 sass，再用 postcss-selector-parser（第 7 行已引入）收集所有「最后一个复合选择器含 `.header` 类」的规则，取它们里的 padding、padding-right、padding-inline、padding-inline-end 声明，按（!important，特异性，源码顺序）选出最终生效的一条，断言它是 `padding-right: var(--mp-navbar-right-pad, 0px)`。核心写法：
         ```js
         function headerSubject(selector) {
           const nodes = []; selector.each(n => nodes.push(n))
           const last = nodes.slice(nodes.map(n => n.type).lastIndexOf('combinator') + 1)
           if (!last.some(n => n.type === 'class' && n.value === 'header')) return null
           const spec = [0, 0, 0]
           selector.walk(n => {
             if (n.type === 'id') spec[0]++
             else if (n.type === 'class' || n.type === 'attribute' || (n.type === 'pseudo' && !n.value.startsWith('::'))) spec[1]++
             else if (n.type === 'tag' || (n.type === 'pseudo' && n.value.startsWith('::'))) spec[2]++
           })
           return spec
         }
         // walkRules：跳过 @media 以外的 at-rule；每条规则取 headerSubject 不为 null 的选择器里特异性最高的一个，
         // 把 /^(padding|padding-right|padding-inline|padding-inline-end)$/ 的声明记成 { spec, important, order, value }，
         // 按 important、spec[0]、spec[1]、spec[2]、order 依次降序取第一个，断言它的 `${prop}: ${value}`。
         ```
         变异：在 events/index.vue 和 detail/index.vue 各做一次，都必须红：开头插 `.page .header { padding: 0; }`；末尾加 `.header, .ev-x { padding: 0; }`；末尾加 `.header { padding-inline-end: 0; }`；D-59 那条（把 MP-WEIXIN 段挪到 padding 简写之前）。负对照 `.header .back-btn { padding: 0; }` 必须保持绿。做完核两个 .vue 的 sha256 与变异前相同。
     - 截图（D-59 第 7 项的 36 张矩阵全部重拍）：截图脚本照 D-59 第 7 项的拍法，把 ~/work/evidence/D59/ 下的源文件复制到 ~/work/evidence/D60/，跑时临时拷成 app/smoke/<名字【OMO自决】>.spec.ts（保持未跟踪），只用 `SMOKE_SPECS="<这个文件>" $RC ~/work/illini-events-20261120 smoke` 单独跑（容器里 /dev-env 挂着 axe-core，visualAudit 的 axe 才不是 null）；拍完先把截图从 app/test-results/ 拷到 ~/work/evidence/D60/shots/，再跑任何别的 Playwright；然后删掉拷贝，每次门禁之前核 `git status --porcelain --untracked-files=all` 为空。先在候选 head 上拍一遍，最终截图从最终 head 拍；最终 head 上的重拍、四指标和哈希比对算第 10 项 b 门禁的尾部（结果不算进 b 过没过，怎么处理见第 10 项 b 末尾），截止时照做，不算新开工，软截止也不按提交判它。每张在 STATUS_LOG 记一行 `small=0 contrast=0 axe=0 overflow=0`（overflow 只核 390 那几张，axe=null 的不算通过）。私有 spec 只拦 caaciorg.com、calendars.illinois.edu、*.example.test 三类主机，其余请求 route.continue()，容器也没断网，所以 STATUS_LOG 和 FINAL 第十四批只写「三类主机请求 0」，不写「外部请求 0」。逐张和材料分支 2540db88 上 appendix/visual/P4.8/ 的同名文件比 `shasum -a 256`：变了的必须恰好是 events-768-light-zh、events-768-light-en、events-768-dark-zh、events-768-dark-en 四张；W5a、W5b 记了【跳过】的，必须一张都不变。变化的集合不是这样的，截图这一处停下交 supervisor，不提交任何图；最终门禁、冻结和 P4 推送照常，supervisor 在第二次材料推送之前回了的照通知做，没回的图不推，FINAL ⑥ 记一句。四张新图放进材料分支，同名覆盖，随第 10 项 f 的第二次材料推送。
     - 完成线：c7–c11b 各自的新用例和变异按期望，c7 上 D-59 第 4 项两个变异的复跑记进 STATUS_LOG；广场不变式核过；36 张截图四指标全 0，哈希变化恰好是那四张（照截图那一款停下交 supervisor 的，FINAL ② 第 5 项那一行记「截图哈希或四指标未按期望，见 ⑥」）。仍开着：P4.8 的 iPad 和小程序真机（Eric）。
  6. **校历解析的四处修正（#380，c12，不写库）和 ENGINEERING §9.3 合同定稿（材料，给 D-61）。** 不新建 api/_*.js 模块（新模块会打挂所有经 inlineSharedApiImports 加载的套件），SHARED_MODULES 不变。测试输入一律在测试里由现有的 campus-sample.ics、campus-series-3.ics 做字符串替换得到，不新建带新 UID 的 fixture 文件，不引入新的 `…@illinois.edu` 字面量（17d ② 会拦；只用基准树里已有的 90000001、90000003–90000009 和 90000002-1/-2/-3；不带后缀的 90000002 在基准树里没有，写了会被拦；不新写任何 UID），也不靠折行、拼接之类改写表示去躲扫描。
     - a. api/_campus-ics.js（行号@0e7fbc13）：
       - 第 104 行 `...first, ends_at: end.ends_at, occurrence_count: group.length,` 里的 `ends_at: end.ends_at` 改成 `ends_at: end.ends_at ?? (group.length > 1 ? end.starts_at : null)`，这一行其余不动：系列最后一场没有 DTEND 时取它的开始时间；单场没有 DTEND 仍是 null，第 149–150 行的现有断言照旧过。
       - 第 38 行 `title_en: title.slice(0, 160)` 改成按码点截断 `Array.from(title).slice(0, 160).join('')`；api/_community-events.js 第 156 行 `event.title_en.trim().slice(0, 160)` 同样改成 `Array.from(event.title_en.trim()).slice(0, 160).join('')`。
       - 第 41 行的 location 也按码点截到 160（表约束 20261120122054 第 164 行）：`location: fields.LOCATION ? Array.from(fields.LOCATION.value).slice(0, 160).join('') : null`。
       - 第 79 行之前加一道检查：当前层是 VEVENT（`stack.at(-1) === 'VEVENT'`）且属性名是 RRULE、RDATE、EXDATE、RECURRENCE-ID 或 DURATION 时 `return { error: 'bad_ics' }`；只在 VEVENT 这一层判，VALARM 里的 DURATION、TRIGGER 不受影响。
       - 第 98–106 行的分组循环里，同一 UID 组既有全天场又有定时场的，`return { error: 'bad_ics' }`（现在第 105 行的 `group.every` 会悄悄得到 all_day=false，起点却是全天那场的午夜）。
     - b. 测试（api/_campus-ics.test.mjs、api/_community-events.test.mjs，只新增）：去掉 series-3 第三场的 DTEND，clock 用现有的 2026-11-13T18:00Z，断言 ends_at 是 '2026-11-22T17:30:00.000Z'；SUMMARY 为 'a'×159 加 U+1F600 加 'tail'，断言 `title_en.isWellFormed()`、`[...title_en].length === 160`、以 U+1F600 结尾，'a'×160 加 emoji 截成 160 个 a，normalizeCampusEvent 同样两条；LOCATION 300 个 'L' 截成 160 码点，159 个字符加 emoji 截断后 well-formed；sample 里分别加 `RRULE:FREQ=WEEKLY;COUNT=5`、RDATE、EXDATE、RECURRENCE-ID，以及把 DTEND 换成 `DURATION:PT2H`，各自是 `{ error: 'bad_ics' }`，对照：VEVENT 里嵌 `BEGIN:VALARM`/`TRIGGER:-PT15M`/`DURATION:PT15M`/`ACTION:DISPLAY`/`END:VALARM`，仍得到一行；series-3 第一场改成 `DTSTART;VALUE=DATE:20261120` 并去掉它的 DTEND，是 bad_ics；第 83–90 行旁另加一条：LOCATION 的文件文本是 `C:\\new\\,x\\;y`（JS 写成 `'LOCATION:C:\\\\new\\\\,x\\\\;y'`），期望 location 是 `'C:\\new\\,x\\;y'`。再加一条给现有行为钉桩（§9.3 新写的拒收）：sample 第 9 行 `LOCATION:Synthetic public hall` 换成 `LOCATION;ALTREP="cid:room1.example.invalid":Synthetic public hall`，期望 `{ error: 'bad_ics' }`（第 57 行按第一个冒号切开，第 83 行的参数正则不认半截引号；值里不带 @，17d ② 不会拦）。变异各自必须红：第 104 行改回 `end.ends_at`；第 38 行改回 `.slice(0, 160)`；去掉地点截断；从拒收集合删掉任一个名字（对应那条红）；把拒收放宽到任何嵌套层（VALARM 对照红）；删掉混合检查；第 87 行改成 `unescapeText(unescapeText(value))`（现有 15 条在这个变异下全绿，新那条必须红）；第 83 行参数正则的结尾引号改成可选（`"([^"]*)"?`）→ ALTREP 那条红。
     - c. ENGINEERING §9.3（材料，第 726–735 行）写定 D-61 要用的合同，本批不写代码：
       - 第 726 行末尾加：「VEVENT 层出现 RRULE、RDATE、EXDATE、RECURRENCE-ID、DURATION 整份报 bad_ics（v1 不展开重复规则，也不用 DURATION 推结束）；同一 UID 组全天和定时混用报 bad_ics；带引号且含冒号的参数值（如 `ALTREP="cid:…"`）整份报 bad_ics。接源之前要用选定日历的整本导出核对过这几种写法。」
       - 第 728 行「`ends_at` 取最后一场的结束」后加「；最后一场没有 DTEND 时取它的开始时间」。第 729 行「trim 后 ≤160」改成「trim 后不超过 160 个码点，截断不切开代理对」，并加「`location` 同样按码点截到 160」。
       - 第 735 行 not_found 那一句改成：「`not_found`（404）：写 last_checked_at；第一次写 missing_since、missing_checks = 1；只有 missing_since ≤ now() − interval '12 hours' 时才写 missing_checks = 2 并改 `unavailable`（hidden 保持 hidden），计数封顶 2。这样任何能走到的状态里 `missing_checks >= 2` 都意味着第一次 404 在 12 小时以前，冻结的 unhide_event（20261120122054 第 1249 行，只判 >=2）不用改就等价于 DoD ④；边界用 `<=`（D-60 代定，见第十四批 ⑧）。」
       - 另加三条：「系列自然顺延（第一场结束后 starts_at 后移）不算改期：apply 在同一函数里抵消冻结的 community_events_schedule_change 触发器（20261120122054 第 344–369 行）写的 previous_starts_at 和 schedule_changed_at，不改触发器。」「campus 行的详情第 11 行读 last_seen_at，经一个 SECURITY DEFINER 的只读函数给 anon、authenticated，不加列级授权（VERIFY 钉着 anon 的列清单）。」「256 KB 上限按 92 个 VEVENT 150,535 字节推算约装 160 场（推算，没实测），对真实数据先触发 too_large，400 场上限走不到。」
     - 完成线：c12 的新用例和八个变异按期望；§9.3 的文字随第 9 项推送。仍开着：P4.7 DoD ④（还没有写库路径，D-61）；DoD ⑥ 末句「接源之前先查」（要等整本导出和 D-33 使用条款）。
  7. **发布辅助（#380，c13、c14b；排在后面，可按第 10 项的截止规则跳过）。**
     - a. 仓库根 RUNBOOK.md 新增一个小节 `### Community P3+P4 release`，放在「Schema-coupled release order」（第 440 行起）里面、「Community P4」那几段和 verify-deployed-rpcs 那张表之后、`### Checking whether production actually matches the repo`（第 624 行）之前，英文写，给发布当天照做：
       - 每个库（先 staging，后生产）在同一次操作里按顺序做完 20261120100354 → 20261120122054 → 20261122035253 → 20261123201501 → B，每步先 PRECHECK、再迁移、再 VERIFY，写出每步预期的 NOTICE；每条迁移经 Supabase 官方 ledger-aware 迁移端点按完整名称应用一次，PRECHECK 和 VERIFY 各自在新开的只读连接上跑，不在应用迁移的连接里接着发（照根 RUNBOOK「2026-07 candidate release sequence」第 15–16 条和 ENGINEERING §11 托管迁移那一行）；B 之后依次重跑 VERIFY_20261122035253、VERIFY_reply_notice_switch，两条都要 enabled=f，B 之后不再跑 VERIFY_A。
       - 一张表，每条迁移一行：文件名、文件 sha256、顶层 `BEGIN;` 和 `COMMIT;` 的行号、删掉这两行之后发送内容的 sha256（四条已冻结迁移的行号依次是 45/1701、63/1501、6/322、4/148，删后 sha256 前缀依次是 5df0d6b1、6c8d4560、8e857842、e1c7b92d，supervisor 本机算过；B 由 OMO 算）。写明 apply_migration 的 name 填完整文件名主体（例如 `20261120100354_community_watch_save_activity`），账本 version 记的是应用时刻，核账本按 name 或探对象，不按 version（D-51 第 6 项）。
       - 第二张表：PRECHECK、VERIFY 文件里要删掉的 `\set ON_ERROR_STOP on` 行号（PRECHECK_20261120100354 第 12 行、VERIFY_20261120100354 第 5 行、PRECHECK_20261120122054 第 11 行、VERIFY_20261120122054 第 3 行、PRECHECK_20261122035253 第 3 行、VERIFY_20261122035253 第 5 行、PRECHECK_20261123201501 第 2 行、VERIFY_20261123201501 第 3 行、VERIFY_reply_notice_switch 第 19 行，加上 B 的 PRECHECK、VERIFY）。拿不到 NOTICE 时，改用开关一节里会返回行的 SELECT 核 enabled=f。
       - 三条照设计报错的原文，照抄下面三条（第 10 项 c 第 3–5 步回放后对照的实际输出必须与它们逐字相同）：20261120122054 之后的 VERIFY_20261120100354 是 `community_watch_save_function_body:public.admin_list_moderation_audit_log(integer,integer,text):720fe81c9d72c7729ce2d184a8a8fd36:this migration`（材料 STATUS_LOG 第 2650、3011 行的实测，后一次在 20261120122054 冻结为 a8c0e083 之后；20261122035253、A、B 都不碰这个函数，也不碰 VERIFY_20261120100354 循环里排在它前面的四个函数，五条都应用后首行不变）；20261122035253 之后的 VERIFY_20261120122054 是 `community_events_function_body:private.community_events_member_guard():7eb7680e59995c1dc8e9d754603ed790:this migration`；B 之后的 VERIFY_A 是 `community_event_sync_function_body:public.apply_caaci_event_snapshot(boolean,jsonb):55227c4b42b7ac90e9b1ba34f274b057`。
       - 合并当天的几条（写给 supervisor）：两个 PR 改 base 用 REST PATCH（`gh pr edit` 在本仓库会因 Classic Projects 弃用字段失败）；`git merge -s ours` 之前两道核对：`git rev-parse S^{tree}` 等于 `git rev-parse H^{tree}`、`git merge-base --is-ancestor H HEAD`；squash 时不用 `--delete-branch`（删 base 分支会关闭依赖它的 PR 且不能重开，STATUS 阻塞第 12 条）。新文字里不另写项目 ref，引用根 RUNBOOK 已有的项目说明。
       - 配一条测试 `scripts/community-release-checklist-boundary.test.mjs`（名字【OMO自决】，计入 TEST）：从这一节解析出第一张表，对每一行从文件现算 sha256、`^BEGIN;$`/`^COMMIT;$` 的行号（必须各恰好一行）和删掉这两行后的 sha256，与表逐字相等；表里的迁移必须恰好是 supabase/migrations 里时间戳晚于 20261114015420 的全部 .sql，按时间戳严格递增；第二张表的每个行号上必须恰好是 `\set ON_ERROR_STOP on`。变异（临时改 RUNBOOK、跑完恢复核 sha256）：改一位 sha → 红；对调两行 → 红；表里漏掉 B 那一行 → 红。`node --test scripts/runbook-safety-boundary.test.mjs` 照旧绿（新加的 `](#…)` 链接必须能解析成标题 slug）。
     - b. c13：scripts/verify-public-read-schema.mjs 第 71 行（成员开关那次 `results.push`）之后、第 72 行（P3.6 那段注释）之前，对 claim_community_event_sync、apply_caaci_event_snapshot、finish_community_event_sync 各发一次 `POST /rest/v1/rpc/<名字>`，请求头、redirect、超时照第 76–81 行，命名参数一律传 null（`{ source_in: null, interval_in: null }`、`{ complete_in: null, rows_in: null }`、`{ source_in: null, outcome_in: null, error_code_in: null }`）。只接受 401（函数存在、anon 不能调，RUNBOOK 第 584–594 行那张表，2026-08-27 在生产核过）；404 报 `public_schema_mismatch: community event sync rpc <名字> returned HTTP 404; apply the reviewed migrations to this test target before testing the candidate`；其余状态报 `public_schema_unexpected_response`；每个 `results.push({ name, status })`。null 参数下即使授权配错也没有副作用：claim 撞主键非空报 23502，apply 报 22023，finish 改 0 行。这个探测只能证明 A 已应用，证明不了 B，B 仍靠 VERIFY_B。测试（scripts/public-read-schema.test.mjs）：照抬头把第 7–8 行的 `migrated` 替身改成三个同步函数回 401、第 15 行改成 13、第 14 行的注释补上三个同步函数；第 57 行 `results.at(-1)` 那条不动，探测排在 topic state 之前，末项仍是它（插在第 87 行之后会让第 57 行红，supervisor 实测过）；第 103–106 行的 missingState、oddState 用 `migrated` 兜底，三个同步函数拿到 401，照旧走到 topic state 才报错；新增一条：三个函数分别回 404、200、400，各自 rejects，404 的消息带函数名；全部回 401 时通过。变异：判断改成 `status !== 404` → 200 那档红；删掉整段 → 404 那档红。合并前 staging 必须已经应用 A，否则 #380 改 base 以后的 PR CI 会在这里红（这正是目的）；S-1 探针（RUNBOOK §5.2）本批不跑。
     - c. 托管方式的本地演练（不进仓库，只留 ~/work/evidence/D60/）。在 c14b 提交之后做：要比对的另一半是 c14b 写进根 RUNBOOK 的文字。用第 3 项 c 复制到 ~/work/evidence/D60/ 的那份 lsql-replay-controls.sh（没有的先从 ~/work/evidence/D59/ 复制；第 10 项 c 用同一份）。用 git archive 把 P4 head 的 supabase/ 导到 ~/work/evidence/D60/hosted-tree/supabase/，删掉 20261120100354、20261120122054、20261122035253、20261123201501 和 B 五个迁移文件（L-SQL 就回放到 20261114015420，模拟生产现状，files=182），另把五个迁移删掉顶层 BEGIN/COMMIT 两行的版本、各 PRECHECK/VERIFY 删掉 `\set` 行的版本放进 hosted-tree/supabase/_hosted/。用那份 controls 副本对 hosted-tree 回放，不带任何时间戳参数：带了的话，lsql-replay.sh 在链尾对每个时间戳无条件跑 REGRESSION_<ts>（材料 RUNBOOK §5.1 第 445 行那个循环不看迁移在不在），而 hosted-tree 里这五个迁移已经删掉，REGRESSION 必然报错（D-59 第 8 项 L402 的回放也是不带时间戳的）。预期 files=182 replayed=182 errors=0 done=1 rc=0。PRECHECK、VERIFY 只由 AFTER_REPLAY 钩子从 _hosted/ 发：钩子里以 postgres 一次发一个文件，顺序照 a 的清单，最后跑三条照设计报错的 VERIFY。发法要模拟托管端点：托管的迁移端点自己开事务（材料 RUNBOOK 第 374 行），所以迁移用 `psql -X -1 -c "$(cat <文件>)"`，-1 在整段外面包一层 BEGIN/COMMIT；PRECHECK、VERIFY 模拟 execute_sql，不加 -1，用 `psql -X -c "$(cat <文件>)"`。不要用不带 -1 的 `-c` 发迁移：整段 simple-query 本来就在隐式事务块里，里面的 BEGIN 只会悄悄转成显式块，保留还是删掉 BEGIN/COMMIT 都没有警告，什么也测不出（supervisor 在本机 PostgreSQL 17 上实测过；容器是 supabase/postgres 17.6，这段事务块逻辑从 PG 10 起没变）。断言：除那三条照设计报错的 VERIFY 以外每步 rc=0；日志里 `there is already a transaction in progress` 和 `there is no transaction in progress` 都是 0 次；每步的 NOTICE 和三条照设计报错的首行与 a 写进 RUNBOOK 的文字逐字相同；不一致的，原文记进 STATUS_LOG，停第 7 项交 supervisor，不改 c14b 去迁就，第 10 项 c 那次对照照常做。两个对照另开一次回放做（主回放的容器里迁移已经应用过，不能再发）：用 -1 发 20261120100354 没删 BEGIN/COMMIT 的原文件，上面两条 WARNING 都必须出现（内层 COMMIT 提前提交了外层事务，这正是要删这两行的原因）；保留 `\set` 发 PRECHECK_20261123201501（`\set` 在它第 2 行；在第 1 行时 psql 会把整串当元命令，报的是 psql 自己的错），必须在服务端报 `syntax error at or near "\"`。`SET LOCAL can only be used in transaction blocks` 在这两种发法下都不会出现，不记。
     - 完成线：a 的测试和变异、b 的测试和变异、c 的断言和两个对照按期望。仍开着：托管库上 NOTICE 能不能显示、A 三个函数在托管库上的实际 ACL（Eric 应用时核）。
  8. **main 跟进：巡检夹具加固（新分支 codex/community-smoke-fixture-20261124，从 321a916f 开，目录 ~/work/illini-smoke-fixture，umask 022 建，目录 755，草稿 PR，base main；不在关键路径，容器锁空着就排进去，可按截止规则跳过）。** 推送这个表外分支由本条抬头授权；不复用已经 squash 掉的 codex/community-smoke-stub-20261123。建法：`git -C ~/work/illini fetch origin`，`umask 022; git -C ~/work/illini worktree add -b codex/community-smoke-fixture-20261124 ~/work/illini-smoke-fixture 321a916f`。
     - c1 改动（行号@321a916f）：
       - app/smoke/stub-backend.ts 第 64–67 行：导出纯函数 `stubSocketMatches(url: URL, origin: string): boolean`（https 换成 wss 之后 origin 完全相等）；handler 里路径等于 `/realtime/v1/websocket` 的记 `served.add('ws:realtime')`，其余路径 `errs.push(`unstubbed WS ${path}`)`；最后统一 `await socket.close({ code: 1000, reason: 'smoke stub' })`（不传参数时页面看到的 code 是 0，断言没有确定值）。
       - installStubBackend 改为返回 `Promise<ReadonlySet<string>>`，记实际服务过的项：表写裸名，RPC 写 `rpc:<名>`，realtime 写 `ws:realtime`。
       - pages.smoke.spec.ts 在第 233 行巡检循环正上方加 `const STUB_READS: Readonly<Record<string, readonly string[]>> = { 'pages/index/index': ['items'], 'pages/plaza/index': ['items', 'posts'] }`，每条注释写明哪个页面在什么时候读；第 194–201 行不动（以后合进 P4 时不冲突）。第 240 行改成 `const served = stubBackendEnabled(supabaseUrlForBuild(), process.env) ? await installStubBackend(page, errs, { … }) : undefined`；第 243 行之后加 `if (served) expect([...served].sort(), `stubbed reads on ${route}`).toEqual([...(STUB_READS[route] ?? [])].sort())`。这个 if 必须有：CI 上夹具不启用、served 为空，不守卫的话 CI 的 public sweep 上首页、广场都会红；本地验不了这个守卫，唯一的对照是 PR 的 CI。
       - viewport-inset-consumers.spec.ts 第 152–153 行：先取出 `{ scroll, client }` 两个数，再写 `expect(scroll, `document scrollHeight must exceed clientHeight at 820x${height} (home content taller than the viewport)`).toBeGreaterThan(client)`，意思不变，失败时能看到数值。IGNORE 不加、不改。
       - 四条新自检，都不打开应用：T1（纯函数）STUB_READS 所有值的并集等于 STUB_TABLES 加上 'rpc:' + STUB_RPC 的键，STUB_READS 的每个键都在 PAGES 里；T2（about:blank 上先装夹具再 fetch stub origin）`GET /rest/v1/items?select=id` 回 200 和 '[]'，同一路径带 accept `application/vnd.pgrst.object+json` 回 406 且 JSON 的 code 是 PGRST116，accept 写成 `…;nulls=stripped` 也回 406，`HEAD /rest/v1/posts` 回 200 且读得到 `content-range: */0`，`GET /rest/v1/profiles` 和 `POST /rest/v1/items` 都回 501，errs 恰好是 `['unstubbed GET /rest/v1/profiles','unstubbed POST /rest/v1/items']`，served 恰好是 {items, posts}；T3 先装夹具，再给 `https://socket-probe.invalid/` 装一个回空白 HTML 的 route 并 goto 过去（routeWebSocket 只对之后新建的文档生效），在页面里新建两个 WebSocket：连 `/realtime/v1/websocket?vsn=1.0.0` 的收到 `{ code: 1000, reason: 'smoke stub' }` 且没有 error 事件，连 `/functions/v1/socket` 的让 errs 恰好是 `['unstubbed WS /functions/v1/socket']`，served 恰好是 {'ws:realtime'}；T4（纯函数表格）stub origin 的 wss 为 true，同主机的 https、ws 为 false，`wss://abcdefghijklmnopqrst.supabase.co` 为 false，`wss://00000000000000000000.supabase.co.example.invalid` 为 false。
       - 九个变异，各自单独跑、跑完恢复、核三个文件 sha256：M1 删掉 routeWebSocket 调用 → T3 红；M2 匹配函数改成 `() => true` → T4 红；M3 去掉路径判断、一律静默关闭 → T3 红；M4 406 分支改成 200 '[]' → T2 红；M5 includes 改成 `=== 'application/vnd.pgrst.object+json'` → T2 的 nulls=stripped 那条红；M6 删掉 access-control-expose-headers → T2 红；M7 只往 STUB_TABLES 加 'profiles' → T1 红；M8 从 STUB_READS 的 plaza 删掉 'posts' → plaza 浅深两条巡检红（报 stubbed reads）且 T1 红；M9（应用侧临时改动）把 useCommunityHome.ts 第 95 行那次 items 读取换成 `Promise.resolve({ data: [], error: null })` → plaza 浅深两条红，errs 为空、只有读表集合不等（证明名单项真被请求）。
     - c2（可选，可扣，不影响本项完成线）：app/src/composables/useAppToast.ts 第 62、76 行去掉 `// #ifndef H5` 和对应的 `// #endif`，让 bannerHosts 和 registerToastHost 在 H5 也存在（H5 生产构建里没人用，会被 tree-shake）；第 79–84 行只给小程序用的回退不动。app/smoke/conditional-import-boundary.test.mjs 加一条：.vue 文件从本地模块按名导入的每个名字，在那个模块按 H5 做条件编译之后都必须仍被导出；改之前它只报 'components/AppToast.vue imports registerToastHost'，改后绿；变异：重新包回 `#ifndef H5` → 红。另核 smoke 的 webServer 日志里不再出现 'Failed to scan for dependencies'。
     - 门禁：`SMOKE_SPECS="$(cd ~/work/illini-smoke-fixture/app/smoke && ls *.spec.ts | grep -v -e compiled-chunk-recovery -e compiled-draft-persistence | tr '\n' ' ')" $RC ~/work/illini-smoke-fixture install typecheck h5 h5accept mp mpci migrations test smoke npmaudit`，同一行跑完：smoke 0 failed、skipped 1，Running 575（571 加 T1–T4）；TEST 2664/2663/0/1、pg_skips 0（做了 c2 的是 2665/2664/0/1）；mpci 主包仍是 1,381,447；另跑 `:699 --repeat-each=60`，60/60。推送前照 17d 扫（基准 321a916f），开草稿 PR，正文照实写对照结果。PR 上的 CI 必须全绿；红了的读日志找原因，修好、本地重跑这一行门禁通过后可以推第二次；还红就停，STATUS_LOG 记 run 号和原因交 supervisor。合并由 supervisor 做，squash 说明手写。
     - 完成线：门禁、变异和 PR CI 全绿。仍开着：supervisor squash 以后，下一次 main 合进 P3、P4 时补 STUB_READS（STATUS 阻塞第 31 条的新写法）。
  9. **文档更正（材料分支；STATUS_LOG 只追加；FINAL 第十三批（第 1399–1575 行）不改，更正写进第十四批 ②）。** sha256 一律用 shasum 或 manifest 生成，不手抄。
     - a. FINAL 第十四批 ② 末尾仿第 1484 行的格式写一段「更正第十三批：…本批更正只追加，没有回改第十三批或旧 STATUS_LOG。」，逐条：① ④1（第 1501 行）里 20261120100354 的 sha256 少了一组「d4」（第 49 位起），只有 62 位，正确值以 manifest.sha256 第 186 行为准（从 head 的 manifest 拷出写入）；应用前以 `(cd supabase/migrations && shasum -a 256 -c manifest.sha256)` 为准。② ⑤（第 1519 行）「A 只在最后通过后冻结一次」改为：A 在原候选 74caf746 的门禁、186 链、四对照、60 轮、36 图和终审之后按 L446 冻结（冻结记录 0785419 先推）；0e7fbc13 的门禁 check-20261124T023745Z 和 L-SQL lsql-20261124T032427Z 都在冻结之后；两者 supabase/ 的树相同（c04dbb1d），A 没有重冻；与 D-59 第 10 项的字面顺序不符，实质不受影响。③ ⑥（第 1541 行）的 L437 应为 L451（L437 是 74caf746 的回执）。④ ⑧ 灰字那一行（第 1571 行）补一句：CT 后缀和「与今天不在同一年时带年份」是相对 SPEC 第 673、766 行例文的偏差（D-59 原写 673、764，764 是漂移前的行号），SPEC 例文未改。⑤ ④3（第 1503 行）补列两个开关的前提：从 P4 最终 head（c14a 之后，写明 SHA）的仓库根 RUNBOOK 取「Reply notice switch」「Member events switch」两节「Before turning it on」下的条目（回复通知三条、成员活动四条）逐条照抄，按标题取、不按行号取（c14a、c14b 会让行号后移）；B 做了的，回复通知第 1 条抄出来带着 c14a 改过的那一支（A 和 B 都应用了的先过 VERIFY_<B>，不跑 VERIFY_A）；第 3 项整串没推的，c14a 不改这两节，抄出来与 0e7fbc13 第 672–698、831–839 行相同。另补 L403 的六条探针结果：话题标题只含 U+200B、U+3164、U+034F、U+061C，评论正文只含 U+200B，商品标题只含 U+200B，都以 authenticated 存入、SQLSTATE 00000、各 1 行，三个阳性对照通过，全部回滚。④3 列的缺口本身也不全，全表见 ENGINEERING §13 第 13 行（本批）；这些码位插进保留词或链接能绕过两道预检，只由它们组成的标题、说明、地点能存进去并显示为空白。⑥ 第十二批 ⑥（第 1370–1374 行）「客户端会拦」只对 Z 以内的码位成立；Z 以外的 Default_Ignorable 码位（全表见 ENGINEERING §13 第 13 行）能拆开保留词和链接，只由它们组成的标题、说明、地点，服务端和客户端都不拦。⑦ ③、⑤ 里 scan52 的描述改为「5 个邮箱形状命中：4 个合成 iCalendar UID、1 个 URL 用户信息负例」，清除方式是改表示，不作先例（以后照第 9 项 h 的例外通道）；这 5 处（api/__fixtures__/community-events/campus-allday-earlier-end.ics、campus-allday-equal-end.ics、campus-allday-multiday-dst.ics、campus-allday-spring-no-end.ics 第 4–5 行 UID 在 @ 前折行，api/_community-events.test.mjs 第 255–256 行用 URL API 拼出带用户信息的地址）是 D-59 既有的，D-60 豁免、保留不改，以后不再新增。⑧ ⑥ 里 registerToastHost「原因未定位」改为已知旧问题：第 626、1369 行早已归因到 `#ifndef H5` 条件编译，main 上同样有；修法在第 8 项 c2。⑨ ② D-59.7 补记：768 英文合作组织标签被截断并被 S2 卡片盖住（events-768-light-en、events-768-dark-en），四项指标测不到，fe80882c 起就有，本批 W5a、W5b 修。⑩ ⑤ 补对账：scan17d.log 第 53 行（0e7fbc1，exit 0）记在本地 wip/d59-p4-delivery-20261124 名下，对应远端 ref codex/community-events-20261120；第 52 行（74caf74，exit 1）没有对应任何推送；第 25 行是视口子任务对未提交工作区的扫描。⑪ ②（第 1426 行）D-59.7 的「外部请求0」只统计了 caaciorg.com、calendars.illinois.edu、*.example.test 三类主机，其余请求一律 route.continue() 放行，容器也没有断网，不能证明拍图期间零外发；本批改写「三类主机请求 0」。
     - b. #380 正文（REST PATCH，不用 `gh pr edit`）：`gh pr view 380 --json body -q .body > ~/work/evidence/D60/pr380.before.md` 存旧正文；新正文写到 ~/work/evidence/D60/pr380.body.md：开头一段改成五条迁移（顺序见根 RUNBOOK「Community P4」）；发布顺序表改成五行，sha256 用脚本从 P4 最终 head 的 manifest.sha256 第 186–190 行生成；第 14 行「每一步先 PRECHECK、核哈希」改成核哈希用 `(cd supabase/migrations && shasum -a 256 -c manifest.sha256)`；第 16 行的冻结措辞照 a 的 ② 改写，并写 B 的冻结（L 号）；第 36 行的「依 E13 新部署」改成「按 docs/SUPERVISED_RELEASE.md 新部署」，第 73 行的「E13 发布」改成「受监督发布（docs/SUPERVISED_RELEASE.md）」；第 75 行改成指向 ENGINEERING §13 第 13 行的完整码位表，不再写「等」；第 67 行改成「本分支已合 main 321a916f，巡检 0 失败，四条件豁免退役」；另写 D-60 第 2–7 项的摘要和最终验证表；去掉已经不成立的句子。写之前照 17d 扫（`scan17d.py <P4 远端 head> --text ~/work/evidence/D60/pr380.body.md --log`），exit 0 才写：`gh api -X PATCH repos/$REPO/pulls/380 -F body=@$HOME/work/evidence/D60/pr380.body.md`。写完 `gh api repos/$REPO/pulls/380 > ~/work/evidence/D60/pr380.readback.json` 读回，比对写死成这一条：`python3 -c 'import json,sys,hashlib; a=json.load(open(sys.argv[1]))["body"].replace("\r\n","\n").rstrip("\n"); b=open(sys.argv[2]).read().rstrip("\n"); print(a==b, hashlib.sha256(b.encode()).hexdigest())' ~/work/evidence/D60/pr380.readback.json ~/work/evidence/D60/pr380.body.md`，必须打印 True，结果记进 STATUS_LOG。不要拿 `gh … -q .body` 的输出比 sha256：它在末尾多打一个换行，恒不相等。同一份 JSON 里 draft 是 true、base.ref 仍是 codex/community-p3-20261120；正文还要过第 10 项 g 的十六进制核对。打印 False 的先 diff 看差在哪：只差空白的记下，不算写入失败，不为它用第二次写入。这次写入计入 ⑤。
     - c. STATUS：第 243 行（阻塞第 1 条）「P3、P4 的两个迁移」改成「P3、P4 的五条迁移（20261120100354、20261120122054、20261122035253、20261123201501、B；顺序见阻塞第 32 条和根 RUNBOOK『Community P4』）」，并补 #382（9171976e，已发布 dpl_9KmHcW）、#383（d3bfc17e）、#384（321a916f，只动测试，未发布）；第 296 行（第 32 条）的冻结措辞照 a 的 ② 改写，迁移改成五条，加 B 的 sha256 前 8 位和冻结 L 号；第 297 行（第 33 条）删去重复计的 D-28（第 2 条前提就是它），加「码位全表见 ENGINEERING §13 第 13 行」；第 295 行（第 31 条）照第 2 项 f 按 P3、P4 本批的实际推送改写；第 270 行（第 15 条）开头标【已完成：第四批收尾规则】；第 299 行（第 35 条）的「新交付0e7fbc1实际Running N=768」改成本批 P4 最终 head 的 Running N，同一句的「按三份既有CI样本线性推算分别51.69、31.12、36.51分钟，第一种超过上限6.69分钟」是按 N=768 算的，一起换成第十四批 ④ 新表按这个 N 的推算（几份样本、各多少分钟、哪份超过上限多少，照新表写；都不超的写「都不超过45分钟」），末尾加「新表见第十四批 ④；第十二、十三批原表不改」；第 300 行（第 36 条）的「CAACI路径须先应用A」改成「CAACI路径须先应用A和B（B 没完成时只写 A）」，「学校路径等D-60完成P4.7写入」改成「学校路径等D-61的学校写库」；第 56 行 CI 那一段改成「合并后 main 321a916f 的 push run 45248909343 七个 job 全部 success，schedule run 45264381766 success」，并补本批 P3、P4、新分支的 CI 情况（P3、P4 的 base 不是 main，没有 CI）；版本表的 code_sha、基线、各分支远端 head、tony-ws worktree、本批交付 worktree 几行照本批实际改；P4.4、P4.7 第二步、P4.8 那几行照本批结果改；新增阻塞第 37 条（缺席计数溢出：B 已写好并冻结，P4.11 应用五条，归 Eric）、第 38 条（空的完整快照不加守卫，supervisor 代定，Eric 可推翻）、第 39 条（apply、finish 失败已改成 apply_*、finish_* 码，读法见根 RUNBOOK「CAACI events sync」）、第 40 条（P4 目录已在第 1 项对账，74caf746 改名保留不推）。STATUS 第 14–38 行（第十一至十三批的开工背景）逐字照录的部分不改，本批背景另起一节（第 0 项）。
     - d. 材料分支 RUNBOOK：§3 表第 131 行整行改成「| ~/work/illini-smoke-stub | codex/community-smoke-stub-20261123（从 d3bfc17e 起，PR #384，supervisor 于 2026-11-23 19:26:06Z squash 进 main 321a916f） | D-59 第 1 项，已结束，不再推送 | 已建好，保留不改 |」（四列，第一列目录不变）；表里写着草稿或待建的 PR 状态照 STATUS 版本表改成已合并并写 merge SHA（第 107 行 #369 ad986c9、第 114 行 #375 e9c2604、第 115 行 #373 随 #371 进 057d07d、第 116 行 #377 05e0959、第 117 行 #376 b4d615b、第 128 行 #381 66e14a45、第 129 行 #382 9171976e、第 130 行 #383 d3bfc17e）；第 124 行和 delivery-tree 一行照第 1 项 e；新增一行「~/work/illini-smoke-fixture | codex/community-smoke-fixture-20261124（从 321a916f 起，草稿 PR，base main） | D-60 第 8 项：夹具加固；最多两次推送 | umask 022 后从固定 321a916f 建立，目录 755；D-60 具名授权表外分支，合并归 supervisor」。§11 E4（第 720 行）后加一个子项：「P3.7、P4.11：在 P4 head 上执行 `(cd supabase/migrations && shasum -a 256 -c manifest.sha256)`，相关几行都要 OK，不手抄哈希来比；应用顺序照仓库根 RUNBOOK『Community P4』和『Community P3+P4 release』；结果留言到 #379、#380。」
     - e. ENGINEERING：§9.2 第 692 行「前向迁移 A」改成「前向迁移 A（`20261123201501_community_event_sync.sql`，sha256 前 8 位 bb2f91e6，全值以 manifest 为准）和 B（`<B 文件名>`，只把缺席计数封顶为 2）」；第 697 行「四条迁移」改成「Community P4 列出的全部迁移」；§9.9 表第 801 行 `claim_failed` 那一行的「开关前须四迁移VERIFY通过」改成「开关前须 Community P4 列出的全部迁移 VERIFY 通过」；第 708 行第 5 步改成「只有最终complete为true才处理未出现且有效结束时间≥now()−179天的caaci行：missing_checks加1并封顶2（B 起为 `LEAST(missing_checks + 1, 2)`；A 原式没有上限，列是smallint，一行连续缺席约273–296天后每次完整apply都报22003整体回滚，推算）；第一次缺席时写missing_since；连续两次完整快照都缺席转unavailable，hidden保持hidden。rows_in为空的最终完整快照照常记缺席，不设守卫（v1 唯一的取消信号是删除，守卫会让最后几场被删的活动撤不下来）；worker 把这次的码记为 empty_snapshot，outcome 仍为 ok，不报 Sentry。读missing_checks的只有unavailable_check和unhide_event，都判>=2。partial只upsert，最终last_outcome为partial。」§9.9 表里加两行：「`apply_http_<状态码>`、`apply_timeout`、`apply_failed`、`apply_result_invalid` | Supabase 的 apply 调用失败或返回形状不对；apply_failed 也包括同一个 try 里、发出 apply 调用之前的投影异常（投影输入已由 normalizeCaaciEvents 校验），以及请求没到达 Supabase 的网络、DNS、TLS 失败（fetch 抛出的错误由 api/background-jobs.js 第 130–134 行原样重抛）；apply 是一个事务，本次快照没写入；400 通常是 apply 里行级名单以外的 SQL 错误，404 通常是函数不存在或 schema cache 没刷新（PostgREST 文档的映射，没实测）| 已入库行不动，last_outcome=failed；查 Supabase 的 Postgres/API 日志，不查官网；apply_failed 而 Supabase 日志里没有这次 apply 请求的，是投影异常或请求没到达 Supabase：同一次运行的 Vercel 函数日志里有 `[community-events-sync] finish not recorded` 或 `[background-jobs] worker incomplete` 的，多半是连不上 Supabase；两行都没有的，从日志分不出这两种（apply 失败本身不写日志，Sentry 只带 outcome、code、rejected）」「`empty_snapshot` | 最终完整、rows_in 为空的快照 | 照常记缺席；outcome=ok，不报 Sentry」；表下加一句「`finish_*` 码只进日志，不写 sync_state；`schema_mismatch` 只指上游 schema 不符」。§9.3 照第 6 项 c。§9.4 第 747 行第二条改成：「`create_partner_event`、`update_partner_event`：OWNER 角色，`created_by` 写 `COMMUNITY_OFFICIAL_PROFILE_ID`。校验：组织 active；`page_url` 走与 `isAllowedEventLink(page_url, 该组织 allowed_link_hosts)`（api/_community-events.js 第 166 行一带）相同的白名单：https、≤500 字、不带 userinfo 和端口，host 是 caaciorg.com、illinois.edu 或其子域（forms.illinois.edu 除外）或该组织登记的域名，否则 `event_link_not_allowed`；有报名链接时 `register_url` 的 host 小写后必须完全等于该组织 `allowed_link_hosts` 中的一项，不带 userinfo 和端口；`consent_ref` 由管理端必填，RPC 与组织记录逐字比较，不等返回 `partner_consent_mismatch`，写入的是组织记录里的值；合作组织行的 `organizer_name` 写 NULL（组织名由 list_community_events 的 partner_name_* 给出；name_zh 允许 1 字，organizer_name 要求 2–80 字）；地点必填，去两端空白后 1–160 字；`summary` 1–120 字；`starts_at` 在 `[now(), now() + 180 days]`；`update_partner_event` 不能改 page_url、partner_id、consent_ref（source_key 依赖 page_url），要换原页先 hide_event 再新建；四个动作都只给 OWNER；`upsert_event_partner` 逐项校验 allowed_link_hosts（小写 DNS 名、不带 scheme 和端口、去重、不能是 forms.illinois.edu）。」§9.9 再补 `event_link_not_allowed`、`partner_consent_mismatch`、`event_partner_not_active`、`partner_event_exists` 四个码（写入时拒绝）。§13 第 13 行（第 913 行）第二列改成：「成员活动守卫的 Z（20261122035253 第 103 行）和客户端 EVENT_INVISIBLE（app/src/utils/communityEvents.ts 第 6 行）各 21 码位；在它们和 W（同文件第 5 行）之外，Unicode 的 Default_Ignorable_Code_Point 还剩 U+034F、U+061C、U+115F–U+1160、U+17B4–U+17B5、U+180B–U+180D、U+180F、U+2065、U+206A–U+206F、U+3164、U+FE00–U+FE0F、U+FFA0、U+FFF0–U+FFF8、U+1BCA0–U+1BCA3、U+1D173–U+1D17A、U+E0000–U+E0FFF（U+2065、U+FFF0–U+FFF8 和 E0000–E0FFF 里的空位未分配）。插进保留词或链接能绕过两道预检；标题、说明、地点只由这些码位组成时服务端和客户端都放行，可能显示为空。只有 U+200B、U+3164、U+034F、U+061C 实测过（在 main 的话题、评论、商品上，L403），其余按 Unicode 属性推出，没做渲染测试」；第三列（影响）不改；第四列（负责人）改成「Eric（决定）」；第五列（怎么查 / 截止）改成「D-59.8 的探针见 STATUS_LOG L402–L403；修就按整类 Default_Ignorable 定边界，不逐个补码位；本批不修，由 Eric 决定」。这份码位表要机械核对：在 ~/work/evidence/D60/ 写一次性脚本，从 communityEvents.ts 第 5–6 行解析出 W、Z，用 `\p{Default_Ignorable_Code_Point}` 求差集，与文档列表逐项比，diff 为空；在容器的 Node 22 和宿主机 node 上各跑一次（Unicode 版本不同时如实记差异）；变异：从文档副本删掉 U+180F，diff 必须非空。§13 第 14 行（第 914 行）第五列改成「已对齐（D-60）：见 §9.4、SPEC §6.7.11、BACKLOG P4.5 ①」。
     - f. SPEC 第 741 行改成「管理端必填：组织名、原页链接（域名须过外链白名单：caaciorg.com、illinois.edu 及子域、该组织登记的域名，forms.illinois.edu 除外）、授权记录编号（consent_ref，须与该组织登记的编号逐字一致）、开始时间、地点；选填报名链接（域名必须在该组织登记的域名内）、结束时间。」BACKLOG 第 1319 行末尾加「授权记录编号须与该组织登记的编号逐字一致，原始公告链接须过外链白名单（ENGINEERING §9.4）。」不改迁移和代码；P4.5 的实现仍等 D-32。
     - g. 仓库根 RUNBOOK.md（#380，随 c14a）：「Community P4」第 560–562 行（「After A, run … must still report `enabled=f`.」三行）删掉，在第 559 行之后加第 5 步：「5. Run PRECHECK_<B>, apply <B 文件名>, then pass VERIFY_<B>; its NOTICE reads `community_event_sync_cap_verified`. After B, run VERIFY_20261122035253 again, followed by VERIFY_reply_notice_switch; both switch notices must still report `enabled=f`.」五条连着应用，第 5 步末尾的 After B 句取代原来的 After A 句，两个开关的检查只在 B 之后跑一次；照第 564–566 行的格式加一句：B 之后 VERIFY_20261123201501 照设计停下，第一条报错是 `community_event_sync_function_body:public.apply_caaci_event_snapshot(boolean,jsonb):55227c4b42b7ac90e9b1ba34f274b057`；第 543 行的「four」、第 568–570 行和第 771 行的四条迁移改成五条或「all migrations in Community P4」；「Reply notice switch」里从第 686 行中间的「If A (`20261123201501`)」起、到第 689 行「as listed in Community P4 above.」止的那一句改成两支（第 686 行开头的「`supabase/_ops/VERIFY_reply_notice_switch.sql`.」属于第 684–686 行的上一句，不动），只应用了 A 的那一支保留：「If A (`20261123201501`) is applied and B is not, first pass VERIFY_20261123201501, then run those two checks in the same order. If A and B are both applied, first pass VERIFY_<B> instead (VERIFY_20261123201501 stops by design after B), then run those two checks in the same order, as listed in Community P4 above.」（VERIFY 文件名照原文写成 `supabase/_ops/…` 的全名）；「CAACI events sync」里从第 773 行中间的「D-59 implements and」起、到第 775 行末止的那一句改成不按批次写的措辞（「The repository implements … and tests it only with an injected fetch; the first real dry-run is one authorized workstation GET after P4.3 is released.」），第 772–773 行的「P4.3 must be released, and the authorized workstation GET must return 200 JSON.」保留，第 779–780 行「Follow E13 and the supervised release procedure」改成「Deploy it through the supervised release procedure in `docs/SUPERVISED_RELEASE.md`」；在第 810 行那段 SELECT 之后加一张「Reading last_error_code」表：http_*/timeout/too_large/upstream_redirect/bad_json/schema_mismatch/unexpected_private_fields 看官网或边缘；apply_* 看 Supabase（400、404 写 usually；另写一句 apply_failed also covers a projection error raised before the call and a request that never reached Supabase (a network, DNS or TLS failure). For an apply_failed with no matching apply request in the Supabase logs, a `[community-events-sync] finish not recorded` or `[background-jobs] worker incomplete` line in that run's Vercel function logs points to a connection problem; with neither line the logs cannot tell the two apart, because the apply failure itself is not logged and Sentry carries only outcome, code and rejected）；claim_failed 看迁移和 VERIFY；deadline 只在 Sentry、不写 sync_state；rows_rejected 是个别行被约束或审核拒绝；empty_snapshot 是 CAACI 回了完整但为空的快照——先在浏览器看 caaciorg.com/events，那边有活动就是 feed 有问题，立刻用上面的 infinity 急停冻结现状（之后不再记缺席，只缺席一次的行仍可见），feed 恢复后改回 NULL，行会自己回来；再加一句 B 还没应用时的恢复：一行 `UPDATE public.community_events SET missing_checks = 2 WHERE source_type = 'caaci' AND missing_checks > 2;`，以 postgres 在 SQL 编辑器执行，B 应用之后不再需要。Sentry 服务端告警表（第 968–976 行）加一行：`api/background-jobs` | community events sync needs attention | CAACI 同步 failed、partial 或有被拒行；apply_* 码指向 Supabase | [CAACI events sync](#caaci-events-sync)。第 7 项 a 的新节在 c14b（第 9 项 g 本身是 c14a）。改完跑 `node --test scripts/runbook-safety-boundary.test.mjs`，并核 `git grep -n 'E13' -- RUNBOOK.md` 为 0 行、`grep -c 'four migrations' RUNBOOK.md` 为 0。
     - h. 材料分支 RUNBOOK §12 第 17d 条（第 775 行）里「推送后 `git ls-remote` 的 sha 必须等于 scan17d.log 里这个分支最后一行的 HEAD」改成「推送后 `git ls-remote <远端 ref>` 的 sha 必须等于 scan17d.log 里最后一条 HEAD 等于被推提交、且 exit 0 的记录；扫描在另一个本地分支名下跑的，同一次 STATUS_LOG 写明『本地分支 → 远端 ref』」；第 777 行 ② 末尾加「合成值命中时只有两条路：改用 `.invalid`、`example.test`、`example.invalid` 结尾的值，或改用 <基准> 树里已有的同形值（例如 campus-sample.ics 里已有的 UID）；都不行就停下，请 supervisor 批例外。不得靠改写表示（折行、拼接、编码、运行时构造）让正则看不见。D-59 既有的 5 处（4 个合成 .ics 的 UID 折行、api/_community-events.test.mjs 第 255–256 行运行时拼出的用户信息地址）由 D-60 豁免保留，不作先例，不再新增」。
     - 完成线：a–h 都写进对应文件，随第 10 项 f 的材料推送和 #380 推送落地；e 的码位核对 diff 为空。仍开着：无。
  10. **门禁、冻结、推送和收尾（改写 D-59 第 10 项）。**
     - a. 顺序与提交：先做第 1 项；P3 的合并、子集、全量和推送（第 2 项 a）与 P4 的工作交替排，一次只放一个容器（每个提交的变异写成一个脚本，在那个提交刚做完时的 head 上、一次持锁里跑完，恢复后核 sha256；有的变异期望只在那个提交上成立：L1–L3 只在 c2 上跑，M8 照第 4 项 b 修前、修后各跑一次，广场不变式照第 5 项在 c6、c7 上量，最终 head 上都不重跑）。P4 上的提交顺序固定为：c1 合 321a916f → 第 2 项 c 修前对照 → c2 名单 →（c2b viewport 修复，只在需要时）→ c3 B 及伴随文件 → c4 B 的夹具和 node 测试 → c5 错误码和 empty_snapshot → c6 测试缺口 → c7 W1 → c8 W2 → c9a W4b → c9b W4a → c10 W5a、W5b → c11a W3 → c11b W6 → c12 解析器 → c13 schema 探测 → c14a 根 RUNBOOK 的改动（第 9 项 g）→ c14b 根 RUNBOOK 新节「Community P3+P4 release」和它的测试（第 7 项 a）→ c15 合 P3′。一个提交只装一项或一个子项，扣一项不会带走别的项。每一项先过了本项的测试再提交。最终门禁（b）、L-SQL 和回放后对照（c）或别的后跑的检查查出某个还没推送的提交有缺陷的，在当前 head 上补一个只装那一项改动的修复提交（提交说明写明修的是哪个 cN），排在已有提交之后（做了 c15 的排在 c15 之后），记进 STATUS_LOG；然后重跑那一项本项的测试、一次 17d 干跑和查出问题的那一步（第 7 项 c 和截图哈希对不上的，照它们自己的规定，不在这里修）；b 已经在之前的 head 上跑过的，在新 head 上重跑 b（含 :699 六十轮和最终截图）。b 只认最终 head 上最后一次 b；c 认最后一次 c，它所在的 head 与最终 head 之间 `git diff <那次 c 的 head> <最终 head> -- supabase scripts/fixtures` 必须为空（不为空的在最终 head 上重跑 c）：e 的「都通过」、f 推送的 head，以及 FINAL、STATUS、#380 正文引用的门禁日志名都照这条认，b、c 各写明所在的 head 和日志名。B 冻结之前，第 3 项的修复提交可以改 B、三份 _ops 文件和 manifest.sha256 第 190 行（前 189 行照旧一个字节不改）；改了 supabase/ 或 scripts/fixtures 的重跑 c，改了 B、三份 _ops 或 c14b 而 7 c 已经做过的重做 7 c（改了 B 的，c14b 那张表也要跟着改，算第 7 项的修复提交）。修复提交算它所修那一项的提交：那一项扣掉时一起扣，「B 整串扣掉」那一款的「第 3 项那一串」也包括第 3 项的修复提交。第 8 项任何时候锁空着都可以排进去；第 9 项随时可做；第 7 项 c 在 c14b 之后、B 冻结之前做（e）；c3 提交之前先照第 3 项 c 早跑一次 L-SQL；viewport 那一处修复（第 2 项 a、d）哪边先写出来以哪边为准，另一边照搬。17d 干跑：P4 每做完一个提交就干跑一次 `scan17d.py 0e7fbc13 --diff-base <c1> --log`（有了 c15 以后再加 `--diff-base <c15>`），c15 之后、最终门禁之前再整段跑一次；P3 在全量门禁之前干跑一次 `scan17d.py 4e7bd214 --diff-base <合并提交> --log`。干跑只写 scan17d.log、不推送；17d 的对账只认最后一条 HEAD 等于被推提交、exit 0 的记录，多扫几次不冲突。命中的照第 9 项 h 的新 ② 改值，不改写表示：命中在最新提交里的用 `git <17b 的两个 -c 参数> commit --amend` 改；P4 命中在更早的、还没推送的提交里的，照下面四步重建的 ①–③ 做，起点是那个提交的父提交，cherry-pick 它以后 amend 改掉命中的值，其后的提交照原顺序（RUNBOOK §12 第 17d 条「只改写没推送的提交」；重建时 cherry-pick 之后再 amend，只用于这种情形，别的缺陷照上面的修复提交那一款）；不做 ④：③ 之后在新 head 上重跑被 amend 那个提交本项的测试和一次 17d 干跑，然后回到上面的提交顺序接着做，门禁、冻结和推送照 b–f。命中到 P4 推送前那次扫描才第一次出现的，同样只做 ①–③，然后照 b 重跑门禁，`git diff <重建前的 head> HEAD -- supabase scripts/fixtures` 不为空的再跑 c（B 已冻结的照 e 追加「冻结复核」；B 整串扣掉、没有冻结的不写），照 d 核对，再照 f 推送；命中落在 B 文件本身而 B 已冻结的，停下交 supervisor。命中在 c1 里的，或 P3 的命中不在它的最新提交里的，停下交 supervisor。
     - 截止：2026-11-26 12:00 CT 时 P4 还没进最终门禁的，按 8 → 7 → 6 → 5 的顺序把没做完的项记【跳过】；第 5 项内部按 W6（c11b）→ W3（c11a）→ W4a（c9b）→ W5a 和 W5b 一起（c10）→ W2（c8）的顺序扣，W1（c7）和 W4b（c9a）不扣；第 1、2、3、4、9 项不砍。到点一次全部记，顺序只是记录的顺序；按子项算，已经提交的算做完：P4 上第 5 项各 W 的 c7–c11b、第 6 项的 c12、第 7 项 b 的 c13 和 a 的 c14b，已经提交的都保留（没跑完的变异接着跑），没提交的记【跳过】、不再做（W1、W4b 没提交的接着做）；c12 没提交的第 6 项整项记【跳过】，c12 已提交的第 6 项 c 照写（材料文字，随第 9 项推送）；第 7 项 c 不是提交，到点还没开工的记【跳过】，已开工的做完，判法见 e 和硬截止那一款；c14b 没做的，7 c 也不做；c14a 照做；第 8 项照下面「任一项或子项记了【跳过】」那一款按状态记。所以软截止不扣已经提交的提交，不用重建。被记【跳过】的子项在工作区里还没提交的改动，收进一个永不推送的 wip 分支（STOP-6b），不 stash、不 reset、不 clean：先核 `git status --porcelain --untracked-files=all` 列出的都是它的文件（有别的就停下交 supervisor），`git switch -c wip/d60-p4-skipped-<子项>`、`git add -A`、`git <17b 的两个 -c 参数> commit -m "<自己写的一句，写明这个子项没做完、D-60 软截止>"`，再 `git switch codex/community-events-20261120`，核工作区 0 行。然后照 a 的顺序做完剩下不扣的提交（例如 c14a、c15），再进最终门禁。某一项或子项照 RUNBOOK §12 第 14 条处理（修两轮不过就换思路，共五次仍不过记【跳过】）最终记了【跳过】的，它自己的提交不推（第 3 项照「B 整串扣掉」那一款）。
     - 要扣掉夹在中间的提交时，不 reset、不改写、不删已有的提交，照下面四步重建。四步重建只用于 P4 第一次推送之前（a 里 17d 命中的 ①–③ 例外：第一次推送之后补的、还没推送的提交也可以这样改，起点不早于第一次推送后的远端 head）；第一次推送之后要扣的提交一律 `git <17b 的两个 -c 参数> revert <sha>` 后普通推送（BACKLOG §0.5 第 2 条），不重建；c3、c4（B、manifest.sha256 第 190 行和它们的伴随文件）推送之后不 revert，B 有问题只能另起前向迁移，停下交 supervisor。① 起点是第一个要扣的提交的父提交：只扣第 5–8 项的提交时是 c6 或更晚的那个；扣 c3、c4（「B 整串扣掉」那一款）时是 c2（有 c2b 的是 c2b）。不从 0e7fbc13 起，起点也永远不早于 c1：c1 是合并提交，cherry-pick 会把它压成普通提交，321a916f 不再是新 head 的祖先，第 2 项五样里的 ⑤ 和 STATUS 阻塞第 31 条要求的「普通 merge」都会破。扣项时起点不早于 c2；只有 a 里的 17d 干跑命中落在 c2 里时，起点才是 c1。② 换名之前 `git status --porcelain --untracked-files=all` 必须 0 行（正在做的改动先做完提交，或照截止那一款收进 wip 分支）。照第 1 项的做法换名，不在 wip 分支上推：`git branch -m codex/community-events-20261120 wip/d60-p4-pre-rebuild-<n>`、`git branch --unset-upstream wip/d60-p4-pre-rebuild-<n>`（n 从 1 起，永不推送，STOP-6b），再 `git switch -c codex/community-events-20261120 <起点>`、`git branch --set-upstream-to=origin/codex/community-events-20261120`，核 `git branch -vv`。③ 按原顺序 cherry-pick 起点之后要推的非合并提交；c15 不 cherry-pick，在新分支上照第 2 项 e 重新普通 merge P3′ 并核树，排在 c15 之后的修复提交在这次 merge 之后照原顺序 cherry-pick。扣掉一个提交让后面某个提交 cherry-pick 冲突的：后面那个提交本身可扣，就一起扣；属于不扣的（W1、W4b、c14a，以及第 2–4 项的提交和它们的修复提交），手工解冲突，只保留它自己的改动，重跑它那一项的测试，冲突和解法记进 STATUS_LOG。④ 只用于扣项的重建（17d 命中的重建只做 ①–③，见 a）：重建发生在 a 的提交顺序还没走完时，先照 a 的顺序把剩下还要做的提交（例如 c14a）和 c15 做完；然后在新 head 上重跑下面 b（含 :699 六十轮和最终截图）和 c 的 L-SQL（扣了 B 的照「B 整串扣掉」那一款改跑），过了照 d 核对 → 照 e 冻结（e 的前提含第 7 项 c；重建前已做完 7 c、c14b 原样 cherry-pick 过来的不重做），冻结记录随第一次材料推送先推（c3、c4 整串扣掉的没有冻结，只跳过 e 的冻结记录，P4 推送照旧等第 7 项 c，见「B 整串扣掉」）→ 照 f 推 P4（推送前的快进核对写在 f）。重建本身不推送。
     - 任一项或子项记了【跳过】，第 9 项和第 10 项 i 里引用它的句子同一批改写成「未做（【跳过】，原因）」，不留指向不存在的小节、分支、提交或修复的引用：第 6 项【跳过】时，第 9 项 e 不改 §9.3，⑧ 去掉 §9.3 那条；第 7 项按子项改写，整项【跳过】三条都做：7 a（c14b）【跳过】时，第 9 项 d 的 E4 子项去掉「和『Community P3+P4 release』」，④ 的【supervisor 做】那行改成「改 base 和 `-s ours` 照 D-60 第 7 项 a 写的两道核对（本批没写进根 RUNBOOK）」；7 b（c13）【跳过】时，④ 去掉「第 7 项 b 的探测在 A 缺失时会红」，⑧ 去掉 verify-public-read-schema 那条；7 c【跳过】时，⑥ 照硬截止那一款按 7 c 的状态写（软截止时没开工的记「托管方式演练未做」）。第 8 项按状态改写（软截止时还没完成的到点停下，不再改、不再推送，~/work/illini-smoke-fixture 里没提交的改动收进一个永不推送的 wip 分支（STOP-6b），不 stash、不 reset、不 clean：先核 `git status --porcelain --untracked-files=all` 列出的都是第 8 项的文件（有别的就停下交 supervisor），`git switch -c wip/d60-smoke-fixture-skipped`、`git add -A`、`git <17b 的两个 -c 参数> commit -m "<自己写的一句，写明第 8 项没做完、D-60 截止>"`，再 `git switch codex/community-smoke-fixture-20261124`（不切 P4 的分支：它在 ~/work/illini-events-20261120 里检出着，两个目录同属 ~/work/illini，git 不让切过去），核工作区 0 行；软截止没触发的，第二次材料推送之前还没完成的同样照这里记，见 f）：没建 worktree 的记【跳过】，第 9 项 d 不加新分支那一行，⑧ 去掉 main 夹具那条，⑤ 新分支写「未建」；建了 worktree、没推送过的记【跳过】，第 9 项 d 那一行照加，第二列去掉「草稿 PR」，第四列末尾加「未推送，D-60 截止停下」，⑤ 写「推送 0 次」，⑧ 去掉 main 夹具那条；推送过的不记【跳过】，记「未完成（原因）」：第 9 项 d 那一行照加，第四列末尾加「PR #<号> 未合，CI 未绿，D-60 截止停下」，⑤ 写真实的推送和扫描次数、草稿 PR 号、最后一次 CI run 号和结论，⑧ 那条照留并注明「PR 未合，CI 未绿」，STATUS_LOG 写明停在哪一步交 supervisor；第 8 项或它的 c2 没做时，第 9 项 a ⑧ 的「修法在第 8 项 c2」改成「修法未做」；W5a、W5b【跳过】时，第 9 项 a ⑨ 的「本批 W5a、W5b 修」改成「本批未修」；W2、W4a、W5a、W5b 记了【跳过】的，⑧ 去掉对应那条。
     - 2026-11-27 12:00 CT 硬截止：没开工的记【跳过】（第 9 项和第 10 项 f–j 的材料、FINAL、STATUS 和收尾不算新开工，照做）；第 7 项 c 到这时还没通过的，只把 7 c 记【跳过】，c13、c14b 照推（c14b 自己的测试是过的，不扣），按 7 c 的状态写：没开工的，原因写「到硬截止未开工」，⑥ 记「托管方式演练未做」，冻结不再等它；正在跑的连同它两个对照的那次回放一起跑完（最多两次回放的工夫），e 的冻结、P4 推送和 #380 正文写入都等它跑完、按它的结果写，通过了不记【跳过】，没通过的按下一种；演练跑了而没通过的（文字和 c14b 写进根 RUNBOOK 的对不上，或某步 rc≠0、出现那两条事务 WARNING、两个对照不符；停下在等 supervisor 的和还在照 RUNBOOK §12 第 14 条重试的都算），原因写「演练未通过，supervisor 未裁定」，⑥ 记「托管方式演练已做，未通过：<一句写明是哪一种>（原文见 STATUS_LOG L<号>），c14b 未按演练修正，supervisor 未裁定」，④ 单列一条「发布前先由 supervisor 裁定 7 c 的结果；裁定之前不照根 RUNBOOK『Community P3+P4 release』操作托管库」，#380 正文第 7 项的摘要、第 9 项 c 的 STATUS 阻塞和第 9 项 d 的 E4 子项末尾各写同一句（E4 子项已随第一次材料推送推过的，这一句随第二次补）；已开工的跑完当前门禁，判为通过才推送，判不过的不推这一步的提交（BACKLOG §0.5 第 1 条；要扣中间的提交照上面的四步重建），STATUS_LOG 记下停在哪一步和日志名。「当前门禁」是一个整体：b 的全量门禁连同 :699 六十轮和最终截图，加上 c 的 L-SQL、回放后对照、负对照和变异轮；已开工的整体跑完再判冻结和推送，整体里还没开始的部分不算新开工（负对照、变异轮不符的，硬截止后不再修，直接照 c 末尾那条记进 STATUS_LOG 和 FINAL ⑥ 交 supervisor，B 照 e 冻结）。第 3 项那一串没过当前门禁的，照下一款。
     - B 整串扣掉：硬截止时第 3 项那一串（c3、c4 和第 3 项的修复提交）没过当前门禁的，或第 3 项照 RUNBOOK §12 第 14 条最终记了【跳过】的，这一串整串不推，B 也就不冻结、没有冻结记录（只跳过 e 的冻结记录，e 对第 7 项 c 的等待照下面第 7 项 c 那句；FINAL ② 第 3 项那一行写「未完成（原因）」，第 3 项照 §12 第 14 条记了【跳过】的写「未做（【跳过】，原因；B 整串扣掉）」）。这时：c3 已经提交的照四步重建扣掉，重建起点是 c2（有 c2b 的是 c2b），c3 还没提交的不用重建，工作区里第 3 项没提交的改动照软截止那一款收进永不推送的 wip 分支 `wip/d60-p4-skipped-b`（STOP-6b；不 stash、不 reset、不 clean，提交说明写明 B 整串扣掉），核工作区 0 行后再跑下面的 L-SQL；L-SQL 改跑 `$LSQL ~/work/illini-events-20261120 20261120100354 20261120122054 20261122035253 20261123201501`，files=186 replayed=186，不报 CAP_TOTAL、不跑 VERIFY_B 和它的负对照，回放后对照里 VERIFY_A 改回「通过」，第 5–7 步不跑；c14a、c14b 已经提交的不 cherry-pick，在新分支上各自重写成一个新提交（它们的修复提交也不 cherry-pick，改动并进重写的提交），还没写的直接照这里写：c14a 去掉第 9 项 g 里 B 的第 5 步和它后面那句「B 之后 VERIFY_20261123201501 照设计停下」，第 560–562 行的 After A 句保留不删，「Reply notice switch」第 686–689 行和第 543、568–570、771 行保持 0e7fbc13 的四条写法不改，恢复 SQL 那句保留、去掉「B 应用之后不再需要」，c14a 末尾那条核对改成 `grep -c 'four migrations' RUNBOOK.md` 为 1（只剩第 771 行）；c14b 第一款的顺序到 20261123201501 为止，末句改成「A 的 VERIFY 通过之后依次重跑 VERIFY_20261122035253、VERIFY_reply_notice_switch，两条都要 enabled=f」（去掉「B 之后…」和「B 之后不再跑 VERIFY_A」），两张表去掉 B 那一行和 B 的 PRECHECK、VERIFY 行号，照设计报错只抄前两条（去掉「B 之后的 VERIFY_A」那条，对应第 10 项 c 第 3、4 步），变异「表里漏掉 B 那一行」改成「表里漏掉最后一行」；#380 正文、FINAL ④ 和根 RUNBOOK 的迁移一律只列四条（#380 正文的发布顺序表用 manifest 第 186–189 行）。第 7 项 c：硬截止之前触发的，c14b 改写之后照四条做 7 c，已经对含 B 的 c14b 做过或正在做的也重做（照 a「改了 B、三份 _ops 或 c14b 而 7 c 已经做过的重做 7 c」；hosted-tree 只删四个迁移文件，files 仍是 182；照设计报错的 VERIFY 只跑前两条），软截止时已记 7 c【跳过】的照旧不做；P4 推送和 #380 正文写入照 e 等这次 7 c 通过，停下交 supervisor 的等通知，到硬截止还没通过的照硬截止那一款按状态写。到硬截止才触发的，这里取代硬截止那一款对 7 c 状态的写法：已经对含 B 的 c14b 做过或正在做的（正在跑的照那一款先跑完）不按四条重做（演练对照的是含 B 的 c14b），记 7 c【跳过】，原因写「B 整串扣掉、c14b 改写」，⑥ 记「托管方式演练未按四条做」；含 B 的那次演练没通过的，⑥ 再写明是哪一种，④ 单列那条和 #380 正文、STATUS 阻塞、E4 子项里的那一句照那一款「演练跑了而没通过的」写；还没开工的照那一款记「到硬截止未开工」。材料同一批改：第 9 项 b 的第 16 行只照 a 的 ② 改写冻结措辞，B 写「未完成、未冻结」，不写 B 的冻结 L 号；第 9 项 c 的阻塞第 1、32 条写四条迁移，新阻塞第 37 条写成「缺席计数溢出未修：B 未完成；下一批前由 Eric 决定接受（溢出时照根 RUNBOOK 那条恢复 SQL 处理）还是等 B」，不写 B 的 sha256 和 L 号；第 9 项 e 的 §9.2 第 692 行只写 A，第 708 行写 A 原式（「missing_checks加1，没有上限；列是smallint，一行连续缺席约273–296天后每次完整apply都报22003整体回滚，推算；B 未完成」），其余照写；④ 单列一行「缺席计数溢出未修」交 Eric；P3.7、P4.11 那行只列四条，去掉「B 之后不跑 VERIFY_A」和它后面的括号；去掉开关那条里的「B 应用之后先过 VERIFY_<B>，不跑 VERIFY_A」；授权那条去掉「或 VERIFY_B 报 `community_event_sync_cap_function_grants:…`」，括号里的「两份 VERIFY」改成「VERIFY_A」；public smoke 那条去掉「，B 只能靠 VERIFY_B」；⑧ 去掉「B 只封顶」；⑥ 记 VERIFY_A 不钉 proisstrict 仍未补，默认 ACL 那句只写 VERIFY_A，「第十三批 minor 的去向」里缺席计数溢出写「未修：B 未完成」。
     - b. P4 最终 head 跑 `SMOKE_SPECS="$(cd ~/work/illini-events-20261120/app/smoke && ls *.spec.ts | grep -v -e compiled-chunk-recovery -e compiled-draft-persistence | tr '\n' ' ')" $RC ~/work/illini-events-20261120 install typecheck h5 h5accept mp mpci migrations test smoke npmaudit`，同一行跑完，每个 STEP 都是 rc=0。TEST 必须 fail=0 skipped=1 pg_skips=0，tests 不少于 3054，增量要逐个对上本批新增的 node 用例（c4、c5、c6、c8 的 navigation-intent、c11b 的胶囊用例、c12、c13、c14b，用 git diff 列出每个文件新增几条，加起来必须等于差值，对不上的写明原因）。smoke 0 failed、skipped 1，Running N 不少于 775（768 加合并带进来的 7 条：pages.smoke 两条自检、viewport 5 条），再加本批新增的 Playwright 用例、减去被替换的两档（community-event-desktop.spec.ts 循环里的 'search'、'login'），逐条列出，对不上的写明原因。巡检 68 条 0 失败；community-events.spec.ts、viewport-inset-consumers.spec.ts、marketplace-responsive.spec.ts:699 和 :767、本批新增和改过的 spec 都必须 0 失败。viewport-inset-consumers.spec.ts 已在 c2 的子集里第一次跑过；最终门禁上它红了，照门禁失败处理（RUNBOOK §12 第 14 条），不改 #383 的断言。只在分支上失败、而且分支没改过它所在 spec 的，照 D-56 第 5 项在分支上和 321a916f 的一次性 worktree（`git worktree add --detach ~/work/confirm-main-321a916f 321a916f`，只跑不提交，跑完 `git worktree remove`，不带 --force）上各连跑 3 次，main 上也失败、报错原文相同的记「main 上同样不稳定」、写进 STATUS 阻塞，不挡推送（抬头列的那几个 spec 除外）。npmaudit 这一步查的是 registry 当时的漏洞库，结果随外部变化：红了先在同一个 321a916f 一次性 worktree 上跑同一步（`$RC ~/work/confirm-main-321a916f install npmaudit`），报的是同一条 advisory 的，原文记进 STATUS 阻塞交 supervisor，这次门禁按通过算（可以照 e 冻结），不挡推送，也不改依赖；只在分支上报的，照门禁失败处理。P3 和第 8 项的门禁同样照这一款。mpci 主包与 1,469,411 的差值、event 分包与 37,679 的差值都写进 STATUS 主包表，逐项解释（预计来自 communityNavigation.ts、plaza onShow、navigationIntent.ts、EventCard.vue、活动三页）。最终 head 另跑一组 `SMOKE_SPECS="marketplace-responsive.spec.ts:699 --repeat-each=60" $RC ~/work/illini-events-20261120 smoke`，60/60。最终 head 上 36 张截图的重拍和比对（第 5 项截图那一款）也算 b 的尾部，跟着 b 跑，但它的结果不算进 b 过没过：哈希集合对不上的照那一款只停截图；axe=null 的先核容器里 /dev-env 的挂载再重拍一次，仍是 null 的同样只停截图；其余四指标不为 0 的算第 5 项的缺陷：硬截止之前照 a 的修复提交那一款修；硬截止之后不再修，照那一款只停截图交 supervisor。
     - c. L-SQL：`$LSQL ~/work/illini-events-20261120 20261120100354 20261120122054 20261122035253 20261123201501 <B 时间戳>`：files=187 replayed=187 errors=0 done=1 rc=0；P3_TOTAL 703/703；EV_TOTAL 855/855；MEV_TOTAL 38/38；SYNC_TOTAL cases=35 pass=35 fail=0（REGRESSION_A 在链尾跑，测的是 B 的函数）；CAP_TOTAL cases=8 pass=8 fail=0，用例逐条说明；链内的 VERIFY_A（跑在 B 之前）、PRECHECK_B、VERIFY_B 都通过。然后用 ~/work/evidence/D60/ 里那份 lsql-replay-controls.sh（第 3 项 c 第一次用时复制的那份，没有的先从 ~/work/evidence/D59/ 复制；原脚本和 appendix/env 的存档都不改），回放完、B 已应用之后，在同一个容器里依次跑（`$LSQL` 退出时就删容器，要用钩子趁容器还在时做）：
       1. VERIFY_20261122035253 通过，NOTICE 是 `community_member_events_switch|enabled=f`（证明 B 没动它钉住的对象）；
       2. VERIFY_reply_notice_switch.sql 通过，NOTICE 是 `community_reply_notice_switch|enabled=f`；
       3. VERIFY_20261120122054 照设计报错，第一条是 `community_events_function_body:private.community_events_member_guard():7eb7680e59995c1dc8e9d754603ed790:this migration`；
       4. VERIFY_20261120100354 照设计报错，第一条是 `community_watch_save_function_body:public.admin_list_moderation_audit_log(integer,integer,text):720fe81c9d72c7729ce2d184a8a8fd36:this migration`；
       5. VERIFY_A 照设计报错，第一条是 `community_event_sync_function_body:public.apply_caaci_event_snapshot(boolean,jsonb):55227c4b42b7ac90e9b1ba34f274b057`，同时用 `SELECT md5(prosrc)` 实测这个值，必须与 c3 从文件字节算的相同；
       6. VERIFY_B 通过，NOTICE 是 `community_event_sync_cap_verified`；
       7. PRECHECK_B 照设计报错，第一条是 `community_event_sync_cap_precheck_function:public.apply_caaci_event_snapshot(boolean,jsonb):55227c4b42b7ac90e9b1ba34f274b057`。
       第 3–5 步的三条首行必须与本条第 7 项 a 列出的三条原文逐字相同（直接比本条的文字，第 7 项或它的 a 记了【跳过】、c14b 没做时也照这三条比），不同就停下交 supervisor，不改 RUNBOOK 去迁就。再做 VERIFY_B 的负对照，每个单独做、恢复后重跑 VERIFY_B 通过；必须报指定的那一项，报出别的错误不算负对照成立：三个函数各改一处函数体（CREATE OR REPLACE，属性照原样写）→ 各报 `_body`；apply 改成 SECURITY INVOKER → `_attributes`；finish 加 STRICT → `_attributes`；claim 加 STRICT → `_attributes`；`GRANT EXECUTE ON FUNCTION public.apply_caaci_event_snapshot(boolean,jsonb) TO anon` → `_grants`；finish 先 DROP 再建成 returns void（函数体的 RETURN 跟着改，owner、SECURITY DEFINER、search_path、授权照原样补回）→ `_result`；apply 先 DROP 再建、把 rows_in 改名（其余照原样）→ `_arguments`；新建重载 `public.apply_caaci_event_snapshot(boolean, jsonb, integer)` → `_overloads`。最后是 REGRESSION_B 的变异轮，在同一个容器里用 CREATE OR REPLACE 换 apply 的函数体（从 B 文件生成，每个变异一个单独的 psql 调用），跑 REGRESSION_B，记下哪几条红，再恢复 B 的定义、重跑 REGRESSION_B 和 VERIFY_B 都通过：m1 去掉 LEAST → 恰好用例 1、2、3、4 红，1、2 的报错以 22003 开头（3 的第三次得 unavailable:3，4 从 2 涨到 3）；m2 封顶改成 3 → 恰好 1、2、3、4 红；m3 删掉 179 天窗口（把 `\n       AND coalesce(ends_at, starts_at) >= pg_catalog.now() - interval '179 days';` 换成 `;`）→ 恰好 6 红；m4 `ALTER FUNCTION public.apply_caaci_event_snapshot(boolean,jsonb) STRICT` → 恰好 8 红。负对照报出别的错误，或变异轮红的集合和这里不一样的，说明 VERIFY_B 或 REGRESSION_B 有问题，不说明 B 错了（B 由上面的 L-SQL、第 5 步的 md5 和第 3 项 b 的 node 测试证明）：先照 a 的修复提交那一款改三份 _ops 文件，照那一款重跑 b、c；修两轮仍不符的，原文记进 STATUS_LOG 和 FINAL ⑥ 交 supervisor，不再等，B 照 e 冻结。
     - d. 推送前核：`git diff 0e7fbc13 -- <六条冻结迁移>` 为空；manifest.sha256 与 0e7fbc13 相比只多末尾一行（第 3 项整串扣掉的，与 0e7fbc13 完全相同）；`git diff 0e7fbc13 -- app/src/pages/plaza/` 只落在 onShow 那一段；`git diff 0e7fbc13 -- app/src/components/CommunityHeader.vue .github vercel.json` 为空；`git status --porcelain --untracked-files=all` 为空。P3、P4 每次推送之前（第 2 项 a 的 P3 推送也算）另 `git fetch origin`，照抬头「本批 origin/main 再前进时」那一款逐个提交判 `<起点>..origin/main`，判为后一种的，P3、P4 都不推送，照那一款等 supervisor 通知，结论记进 STATUS_LOG。
     - e. 冻结：最终门禁、:699 六十轮、L-SQL 和回放后对照都通过（VERIFY_B 的负对照和 REGRESSION_B 的变异轮怎么算见 c 末尾），而且第 7 项和 7 c 都没有记【跳过】时第 7 项 c 的断言和两个对照也通过之后（第 7 项 c 停下交 supervisor 的，等 supervisor 的通知再冻结；到 2026-11-27 12:00 CT 还没通过的，照硬截止那一款记 7 c【跳过】，冻结不再等它（那时正在跑的等它跑完，见硬截止那一款）），把 B 的冻结记录（「<B 文件名> 冻结」和它的 sha256）写进材料分支 STATUS_LOG，随第一次材料推送先推，再推 P4。冻结之后不再改 B；B 推送之后照 9c 不再原地改，要改另起迁移。冻结之后 P4 head 只要变了（例如 CI 外的修补、cherry-pick 重建），就重跑 b（含 :699 六十轮和最终截图），`git diff <冻结时 head> HEAD -- supabase scripts/fixtures` 不为空的再跑 c，并在 STATUS_LOG 追加一条「冻结复核」，写明 B 的 sha256 没变。
     - f. 推送（每次推送、开 PR、改 PR 正文之前都照 §12 第 17d 条扫，推后核 ls-remote 等于 scan17d.log 里最后一条 HEAD 等于被推提交、exit 0 的记录）：P3 推送 1 次，最多 2 次（第二次只限第一次推送之后才发现 P3 的 viewport 要修那种情况，见第 2 项 a）：第一次 `scan17d.py 4e7bd214 --diff-base <合并提交> --log`；第二次 `scan17d.py <P3 第一次推送后的远端 head> --log`，必须在 P4 的 c15 之前（c15 合的 P3′ 就是 P3 本批最后推送的 head），c15 之后才发现要推的不推 P3，停下交 supervisor。P4 推送 1 次，最多 2 次，每次推送前核 `git merge-base --is-ancestor origin/codex/community-events-20261120 HEAD` 返回 0（远端 head 是新 head 的祖先，推送才是快进；不是 0 的停下交 supervisor，不 force push），再用 `git push origin codex/community-events-20261120` 按本名推送：第一次 `scan17d.py 0e7fbc13 --diff-base <c1> --diff-base <c15> --log`（没做 c15 的只给 c1）；第二次只限第一次推送之后才发现、要修补的情况（照四步重建那一款开头的规定 revert 或补一个提交，不重建；17d 命中照那里写的例外），推送前照 b 重跑门禁（B 已冻结的照 e 追加「冻结复核」），17d 的基准换成第一次推送后的远端 head：`scan17d.py <第一次推送后的远端 head> --log`（这一段里有新的合并提交的，照样每个给一次 --diff-base）；第二次推送连同它的「冻结复核」必须在第二次材料推送之前做完，第二次材料推送之后才发现的不推，写进收尾的 STATUS_LOG 交 supervisor。P4 第二次推送时 #380 正文已经写过的，正文里写到 head、门禁日志名或验证表的，用正文的第二次写入同步（照第 9 项 b 扫描、写入、读回，照 g 核对），同样在第二次材料推送之前做完。#380 正文写入 1 次，最多 2 次（第二次只用于第 9 项 b 的写入失败或上面这次同步；两样都要的，停下交 supervisor）。新分支推送最多 2 次、开草稿 PR 1 次（第 8 项）；第二次材料推送之前第 8 项还没完成的，照「任一项或子项记了【跳过】」那一款对第 8 项的写法按状态记，之后新分支不再推送。材料分支最多 3 次：第一次以 B 的冻结记录为准（必须在 P4 推送之前），第 1 项 e、第 9 项 d、e（含第 6 项 c 的 §9.3）、f、h 这时已经做完的随它一起推，没做完的挪到第二次，不让这几项文档挡住 P4 推送（第 3 项整串没推、没有冻结记录的，第一次就只装做完的这几项）；第二次是第 9 项 a（FINAL 第十四批 ② 末尾的「更正第十三批」）、第 9 项 c（STATUS）、FINAL「第十四批（D-60）」其余各节、四张新图和第一次没赶上的那几项，同一个提交，在 P4 推送和正文写入之后（9 c 要写的各分支远端 head 和推送结果这时才有）；第三次是收尾的 STATUS_LOG。需要第四次的，停下等 supervisor 通知，不自己推。P3、P4、#380 都不转 ready、不改 base、不合并。
     - g. 十六进制核对（机械，写成 ~/work/evidence/D60/hexcheck.sh，不进仓库；脚本第一行 `export LC_ALL=C`：UTF-8 locale 下 GNU grep 把汉字当单词字符，紧贴汉字的哈希两边没有 `\b`，会漏检）：取 `git show <P4 最终 head>:supabase/migrations/manifest.sha256 | awk '{print $1}'` 作名单；对 FINAL 第十四批全节（`awk '/^## 第十四批/,0' FINAL.md`）、#380 新正文和读回的正文各核两件事：① `grep -oE '\b[0-9a-f]{64}\b'` 找出的每一个都在名单里；② `grep -oE '\b[0-9a-f]{50,63}\b'` 的个数为 0。对照：把 FINAL 第十四批副本里 20261120100354 那个值删掉一组「d4」再跑，必须报红，恢复后变绿；另在副本里把一个名单内的值紧贴汉字写一次（如「为<值>，」），① 找到的个数必须多 1。第 7 项 a 的「删后 sha256」不在 manifest 里，所以只写进仓库根 RUNBOOK，不写进 FINAL 第十四批和 #380 正文；#380 正文、截图等文件的 sha256 同样只写进 STATUS_LOG，FINAL 里只写前 8 位。
     - h. 子任务照 §12 第 17 条起（omo-steer.sh：派出前、派出后和每次发 steer 之前都 check，第十三批漏过一次，见 i ⑥；STATUS_LOG 每次记 check 的结果），并照第 0 项带 category。
     - i. 用 create_goal 设目标，范围是本条第 0–10 项，完成线是 FINAL「第十四批（D-60）」和 STATUS 在同一个提交推送。按 D-42 第 8 项建一个 3600 秒的续跑提醒（先 list，只留一个）。FINAL「第十四批（D-60）」用八节格式：
       - ① 起止与 SHA 范围：main、材料、P3、P4、新分支五行，远端 SHA 和 PR 状态推送前用 gh pr view、git ls-remote 复核；
       - ② 完成的任务：D-60.0–D-60.10 各一行加最终检查表，末尾是第 9 项 a 的「更正第十三批」；
       - ③ [OMO自决] 清单；
       - ④ 等 Eric 或 supervisor 的清单，逐条写，每条附 supervisor 的建议（建议不是批准）：P4.11 拆成 a、b（建议批准：a 是五条迁移、#379 和 #380 合并、一次 H5 受监督发布，沿用第一步导航；b 是 P4.10、小程序和原 DoD ②③）；P3.7 和 P4.11 按顺序应用五条迁移：20261120100354、20261120122054、20261122035253、20261123201501、B，各附从 P4 最终 head 的 manifest 生成的 sha256，核哈希用 `shasum -a 256 -c manifest.sha256`，B 之后不跑 VERIFY_A（建议 B 与 A 同一窗口应用，不建议把溢出当已知问题接受）；staging 上 VERIFY_A 报 `community_event_sync_function_grants:…` 或 VERIFY_B 报 `community_event_sync_cap_function_grants:…` 的，先停，把 proacl 原文交 supervisor，不改函数授权（两份 VERIFY 精确的授权期望只在 supabase/postgres 17.6.1.104 镜像上证明过，托管库的默认 ACL 没核过）；#380 合并前，public smoke 要在依次应用了五条迁移并分别 VERIFY 的库上跑绿（第 7 项 b 的探测在 A 缺失时会红，B 只能靠 VERIFY_B）；CI 超时（照 FINAL 第十三批 ④7 的公式，用那三份样本加 main 321a916f 的 run 45248909343 的 public、authenticated 两个 smoke job（`gh run view` 只读取各步耗时），按本批 P4 最终的 Running N 重算一张新表，第十三批那张不改；.github 的改动属 9a【硬】，Eric 同意后由 supervisor 开 config PR，排在 #379 squash 之前；建议批准把 public、authenticated 两个 smoke job 的超时调到 70 分钟并加镜像步骤，依据是这张表的推算，不是实测）；回复通知开关、成员活动开关的前提逐条见第十四批 ② 末尾「更正第十三批」的 ⑤（从 P4 最终 head 的根 RUNBOOK 那两节按标题抄的）；B 应用之后先过 VERIFY_<B>，不跑 VERIFY_A；成员活动开关另见下一条；成员活动开关前要不要先补可见文本边界（建议补齐之前不开，按整类 Default_Ignorable 另起前向迁移，不挡 P4.11a）；D-33 使用条款（白名单保持 []；建议 Eric 读完 UIUC 日历的使用条款后在 #380 留言定白名单，候选仍是 3715 和 7，DECISIONS 第 72 行）；E8（建议现在就做，它是 P4.3 到 P4.11b 最长的一段）；E6（建议创建 P4 发布候选之前设好 COMMUNITY_OFFICIAL_PROFILE_ID）；D-28（建议开成员开关之前点名轮值的人）；回复通知开关的前提 3（建议改成「P3 H5 已发布，且没有任何已安装的小程序版本」，要 Eric 确认没有体验版在用户手里）；预挂 CAACI 同步（建议只在 E8 已经启动后做：先插 infinity 行，再在 Production 设 `COMMUNITY_SYNC_CAACI_EVENTS=1`，然后建候选）；iPad 检查（建议在 docs/SUPERVISED_RELEASE.md 第 4 步的候选唯一 URL 上做）。另起一行「【supervisor 做】合并新分支的 PR；以后合并 #379、#380 时手写 squash 说明；改 base 和 `-s ours` 照根 RUNBOOK『Community P3+P4 release』」；
       - ⑤【硬】与【暂停推送】事件：照 D-57 第 2 项对材料、P3、P4、新分支四个分支各写「推送 N 次、有扫描记录 N 次」，#380 正文写入和开 PR 各另写；
       - ⑥ 未测项与风险，其中必写：托管库上三个同步函数的默认 ACL 是否等于本地镜像（VERIFY_A、VERIFY_B 精确钉着只给 service_role，不等就会照设计停下）；另附一张「第十三批 minor 的去向」：本批修了的写修在哪一项；17a 发送前漏跑 check 那一条（序号 20261123104253）写「第十三批已事后补跑并修好助手；本批照第 10 项 h，派出前后和每次发 steer 前都 check，STATUS_LOG 每次记结果」；没修的写延后理由，至少有下面三条：同步 CLI 只测了 `--write`、没有门禁跑 scripts/sync-community-events.mjs 本身、skipped_budget 不报 Sentry（ENGINEERING §9.2 已写「被跳过的拍会顺延」，真实 dry-run 要等 P4.3 上线后那一次授权 GET）；校时测试逐分钟只比了 2026-11-01 和 2027-03-14，2027-11-07 只有每 15 分钟一档（规则按年算，2026-11-01 的回拨已逐分钟比过，风险低）；1280 下 S1 侧栏比主栏页头低约 130px（SPEC 第 644 行没规定对齐，只是观感）。⑦ 下一批（不接 BACKLOG，候选是 ④、D-61 的学校写库和上面三条延后项）；
       - ⑧ 代 Eric 定的事，每条写选了什么、理由、怎么撤回：B 只封顶（不带 DML、新返回键、CHECK）；错误码按调用位置拆成 apply_*、finish_*（上游码不变）；空的完整快照不加守卫、记 empty_snapshot、不报 Sentry（Eric 可推翻）；W1 回车才交接；W2 往登录白名单加三条活动路由、路径放宽到三段；W4a 详情只在 caaci 行读同步状态（偏离 D-59 第 3 项）；W4b 灰字只在未来列表；W5b 768–1023 不显示 S2（推翻 D-57 和 D-59 第 4 项的 768 部分）；W5a 来源标签用省略号；§9.3 学校 not_found 的 12 小时条件编码进计数、边界用 `<=`；§9.4 合作组织合同对齐（page_url 过白名单、consent_ref 管理端必填且须相等、organizer_name 写 NULL、page_url 不可改、只给 OWNER）；四条件豁免退役、main 对照改 321a916f（P3 或 P4 本批没有推送的照第 2 项 f 改写）；verify-public-read-schema 加三个同步函数的探测；main 夹具的 WebSocket 只认 realtime 路径。
     - j. 推送之后再结束目标、取消续跑提醒，然后追加一条 STATUS_LOG 记这两件事，照 17d 扫描后推送（材料第三次），scan17d.log 留一行，然后停下。不从 BACKLOG 往下接任务。
     - k. 仓库仍是公开的，安全补充照旧；核查清单原文、账号邮箱、口令、凭据和 /home 开头的绝对路径不进仓库、提交说明、PR 正文和评论。
     - 完成线：P3、P4、#380 正文、材料分支都按 f 推送并核过远端；FINAL 第十四批和 STATUS 同一个提交；g 的核对通过；目标结束、提醒取消。仍开着：④ 列的全部 Eric 事项；D-61 的学校写库（迁移 C）。
- **D-61 第十五批：P3/P4 上线后的第一批——#385 跟上 main 并给四条活动路由补巡检名单；前向迁移 C（学校活动逐条刷新的两个服务函数和详情第 11 行的只读函数，不含导入）、它的运维文件和默认关着的刷新 worker；发布清单测试拆段；第十四批的测试尾巴；发布事实和第十四批更正写进材料**（2026-11-27 CT，Claude（Eric 自己账号上的 supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-20 03:17 CT 原话「可以，所有东西我都批准了，你继续弄吧，反正还有额度，直接猛攻」，和 2026-11-27 01:55 CT 原话「可以，你操作吧，然后后面就不用我的账号的chatgpt跑了，换成caaci的，我可以重新登录一下两个号，后面就正常用那边的Claude就可以」（第 0 项）。【硬】条照旧高于本条，本条不放开任何【硬】条。七条已冻结、并已应用到两个托管库的迁移 20261112120000（e2a85c3e…）、20261114015420（0dc2ceaf…）、20261120100354（c2a18ee8…）、20261120122054（a8c0e083…）、20261122035253（b93ea1ed…）、20261123201501（下称 A，bb2f91e6…）、20261125004742（下称 B，80395cc7…）一个字节都不改；manifest.sha256 里 a60aa563 上已有的 190 行一个字节都不改，只在 campus 分支末尾追加第 3 项新迁移 C 那一行（第 191 行）。这七条的任何修正只能另起前向迁移；RUNBOOK §12 第 9c 条的原地修改例外不重开。C 在第 10 项 c 写明的时点冻结一次，冻结以前改 C 不算改冻结迁移，冻结以后要改只能另起迁移 D。行号一律指 a60aa563（代码，main）、4fc14fff（#385）和 97209532（材料）上的实际行号；#385 合并 main 之后的行号写成「c1 后第 N 行」。本条只追加在 DECISIONS.md，其余材料文件的行号不变。本条的代码块按所在列表的层级整体多缩进了几个空格（围栏 ``` 那一行前面有几个空格，就是每行要去掉的量），照抄时去掉这层缩进；本条给的 sha256、md5 都按去掉缩进后的字节算，照抄得到的值和本条不同就是抄错了，先查差异，不改本条的期望去迁就。下文 `<C>` 指 C 的文件名 `<C 时间戳>_community_campus_checks.sql`，`<17b>` 指 RUNBOOK §12 第 17b 条那两个 `-c` 身份参数，`$EV` 是 ~/work/evidence/D61。本条写明的非【硬】例外只有：
  - 分支：推送 BACKLOG §1 表外的三个分支，名字照写，不按 RUNBOOK §3 改日期：codex/community-smoke-fixture-20261124（#385，不开新 PR）、codex/community-campus-checks-20261127、codex/community-b14-followups-20261127（各开草稿 PR 一次，base main）。三个分支都 base main、互相独立：没有叠起来的 PR，不用 `-s ours`，任一分支出问题不挡另外两个推送。推送次数见第 10 项 d。codex/community-p3-20261120、codex/community-events-20261120 已合并，本批起不再推送（第 9 项 h 在 RUNBOOK §12 第 6b 条加注）。
  - main 前进：supervisor squash 本批三个 PR 之一的，照 BACKLOG §14 第 2 行的前一种处理（更新 STATUS 的基线，继续），不论它改了哪些文件。其他前进逐个提交看 `git log --stat <起点>..origin/main`（起点起初是 a60aa563，每次照前一种处理之后换成当时的 origin/main）：只动了 app/smoke/、文件名含 `.test.` 的文件和 .md 的，照前一种；动了别的（supabase/、.github、vercel.json、package*.json、app/src/、api/）的照后一种：STATUS 阻塞写一条报 Eric（原文交 supervisor 转达），三个代码分支都不推送，等 supervisor 通知，本地工作照做。第 2 项开工时判一次，以后每次代码推送之前再判一次，结论写进 STATUS_LOG。本批分支不主动合 main；GitHub 在 PR 上报冲突时才照第 2 项 c1 的写法普通 merge，不 rebase。
  - 17d 提前适用：从第 1 项起，第 9 项 g 的新 17d 原文落进材料之前，所有推送、开 PR、改 PR 正文也照那段原文对账。
  - 第 3–5、8 项在依赖没有全部「通过」时开工（BACKLOG §0.1 第 2 条）：P4.7 第二步依赖的 P4.2 是「部分」，第三步和解析器加固只做本条写明的部分；D-33 的白名单仍等 Eric。
  - 改已有断言或钉值的预期，只限下面这些，不算 STOP-14 的删断言：
    - README.md 第 91 行的 187 → 188、第 92 行在 B 那一项后面加 C 一项，并把这一行 P3/P4 五项的「尚未应用」改成「2026-11-26 已在 staging、生产应用」、社区标题/板块和 20261114015420 两项的改成「已在 staging、生产应用」（没有测试钉这几处措辞）；scripts/release-migration-count-boundary.test.mjs 第 37 行 187 → 188（第 6 项 c）；
    - scripts/community-release-checklist-boundary.test.mjs 照第 6 项 a 整个重写：第 24 行 `file.slice(0, 14) > '20261114015420'` 是唯一放宽的条件，换成钉死的五个文件名加 RELEASED_THROUGH，原有断言（含时间戳严格递增、指令行内容两条）全部保留并加严；
    - api/_community-events-sync-budget.test.mjs 第 89 行 `assert.equal(logs.length, 1)` 收紧成整条日志；api/_community-events-sync.test.mjs 第 108–110 行改从最后一个定义 apply_caaci_event_snapshot 的迁移读键集（第 7 项 A、A2）；
    - app/smoke/community-event-layout.spec.ts 第 83–100 行（到文件末尾）的 768 用例改成 768、900、1023 三档循环，断言不变（第 7 项 W5b）；
    - #385 上 app/smoke/pages.smoke.spec.ts 只改 c1 后第 201 行那句注释和第 245–246 行的 STUB_READS（第 2 项）；
    - 测试辅助（不是断言）：api/_community-events-sync-worker.test.mjs 第 9 行的 keys、第 37 行之后的开关设置、第 54 行之前的目的地分支、第 60 行的 claim 分支（另加两个学校 RPC 分支）和第 85 行 syncCalls 的正则（第 5 项）；scripts/fixtures/community-member-events-database.mjs 只在第 82 行之后追加一个导出，已有的三个导出不改（第 3 项）。
  - 第 6 项改仓库根 RUNBOOK.md 的「Schema-coupled release order」（第 582 行之后加一段）、「Community P3+P4 release」「CAACI events sync」三节和「Server-side alerts and what they actually mean」表（加一行），新增「Community campus checks release」「Campus events checks」两节，ENV_CHECKLIST.md 新增一节三行。第 9 项照本条写明的内容改 STATUS、BACKLOG、ENGINEERING、FINAL 和材料分支 RUNBOOK（§3 表、§11 E4 和 E6、§12 第 6b 条、第 17 条引言、第 17d 条）；§12 第 17 条由 supervisor 维护，OMO 只按第 9 项 g 的原文改。
  - 门禁判法沿用 D-60 抬头那一款：页面巡检必须 0 失败，RUNBOOK §3「全部 rc=0」和 BACKLOG §0.3「smoke 0 failed」适用，只保留 D-56 第 5 项「main 上同样不稳定」那一款；main 对照用第 1 项 e 建、f 起用的 ~/work/confirm-main-a60aa563。这一款对 pages.smoke.spec.ts、community-event-layout.spec.ts、marketplace-responsive.spec.ts:699 和 :767、本批新增和改过的 spec 都不适用。npmaudit 照 D-60 第 10 项 b 那一款判；CI 边界命令里已知的那一条偶发照第 10 项 b 重跑一次，以重跑为准。
  - STOP-14：第 10 项 c 里 VERIFY_C 的负对照或 REGRESSION_C 的变异轮修两轮仍不符的，不走「再试 3 次、【跳过】」，照第 10 项 c 记录、交 supervisor，C 照常冻结（D-60 第 10 项 c 对 B 是同一写法）。C 本身的测试（第 3 项的 node 测试、第 10 项 c 的 L-SQL 链）不在这条例外里。
  - 临时 worktree：第 10 项 b 复现 PR 合并引用用的 ~/work/confirm-mergeref-<分支简称> 不进 §3 表，用完照那一款删；它在的时候 `git worktree list` 多这一行不算违反 §3。

  其余现有断言真因此翻转的，不改，记进 STATUS_LOG 交 supervisor。三个代码 PR 都不转 ready、不改 base、不合并（合并由 supervisor 做）；材料 #370 照旧。其余规则一条都不放开。用号照第 0 项。本条下发前过了独立审阅，按审阅意见改过。
  0. **背景（照抄进 STATUS，新节标题写「第十五批开工背景（D-61 第 0 项，逐字照录）」，放在第 14 行「第十四批开工背景」之前，STATUS 第 14–48 行一字不动；照抄前用 `gh pr view <号> --json state,mergeCommit,baseRefName,isDraft,headRefOid` 把 379、380、385、386 各核一遍，对不上的照实另写一行，不改本项原文）。**
     - 现场事实（supervisor 2026-11-27 约 09:00Z 实查，UTC）：合并链是 #386 → 30d847e1（2026-11-26T04:44:02Z，两个 smoke job 的上限 45 → 70 分钟）；#379 → e46606b1（05:57:05Z，审过的 head 8e45b5d3，树 e09ac890）；#380 → a60aa563（06:31:59Z，审过的 head 8dd4c8c1，树 c199d177；8dd4c8c1 是 962f785b 加 supervisor 的 axe 修正 21ab889c、普通合 P3 的 8e45b5d3，再用 `-s ours` 记下 e46606b1）。21ab889c 不是 main 的祖先，它的内容随 a60aa563 进了 main：app/smoke/community-event-desktop.spec.ts 和 community-event-freshness.spec.ts 里四处把整份 visual audit 跟 `axe: []` 比的断言改成 `{ ...audit, axe: audit.axe ?? [] }`。main 的 push run 45768847900（a60aa563，七个 job）、45764889702（e46606b1）、45757069295（30d847e1）都是 success。合并过的分支都没删。仍开着的草稿：#385（codex/community-smoke-fixture-20261124，4fc14fff，base main，从 321a916f 起 2 个提交）、#370（材料分支 codex/community-plan-v5，97209532）。
     - 生产 H5：dpl_H8f7D4i8pzVfK3Gzcnoybfhp7FJw（a60aa563），www 从 2026-11-26 07:12:04Z 起服务；supervisor 按 docs/SUPERVISED_RELEASE.md 第 5 步只走观察路径核过 deployment-identity。回退办法是 promote dpl_9KmHcW（9171976e）。
     - 托管迁移：五条 P3/P4 迁移由 Eric 跑 supervisor 的 17 步执行脚本应用到两个库，PRECHECK、VERIFY 全部通过；第 3、9、16、17 步之后读开关行，两库都是 enabled=false；最后读回 apply_caaci_event_snapshot 的 md5，两库都是 55227c4b42b7ac90e9b1ba34f274b057。账本一律按 name 核，version 是应用时刻，不是文件名时间戳：
       - staging（hygkwxugskijadgfisji，2026-11-26 03:17:42–50Z）：20261120100354 → 20261126031743，20261120122054 → 20261126031744，20261122035253 → 20261126031745，20261123201501 → 20261126031747，20261125004742 → 20261126031748。此前 supervisor 经 Eric 批准补了两条对账：staging_reconcile_20260903070000_function_whitespace（20261126030631，函数空白差异）和 20261003175231_admin_support_email_ledger（20261126031116，生产早已有）。staging 仍缺 20260811140018、20260811143207，另有十几处函数体与生产不同，本批不碰。
       - 生产（04:43:20–28Z）：20261126044321、20261126044323、20261126044324、20261126044325、20261126044326，顺序同上。生产没有那两条对账。
     - 开关：回复通知、成员活动两库都是关；COMMUNITY_SYNC_CAACI_EVENTS 没设；E6 COMMUNITY_OFFICIAL_PROFILE_ID 没设，所以 set_post_official 和 create_event_discussion 返回 409（api/admin/index.js 第 1923、1954 行）。生产 community_events 0 行、community_event_sync_state 0 行（2026-11-25 22:43 CST 只读查）。
     - 第十四批核查结论：0 blocker；1 major：STATUS.md 第 308 行阻塞第 31 条没照 D-60 第 2 项 f 写（没有「已结：」、门禁日志名和以后补名单的规则），STUB_READS 在 STATUS、FINAL、BACKLOG、RUNBOOK 里一次都没出现。minor 的去向见 FINAL 第十五批 ⑥（第 10 项 f）。另有一处只有 CI 看得见的缺陷：tony-ws 的门禁把 axe 挂在 /dev-env（app/smoke/visual-audit.ts 第 16 行读 `/dev-env/tools/…/axe.min.js`），CI 不挂；OMO 的门禁和 supervisor 的核查都绿，只有按 CI 原样、不挂 /dev-env 跑才看得到 16 条失败，supervisor 在合并前用 21ab889c 修掉。FINAL 第十四批 ④ 第 3 条「托管默认 ACL 未测」已过时：两库的 VERIFY_A、VERIFY_B 都钉了 proacl 并且通过。
     - 用号（取代 D-60 第 0 项）：omo 二进制已升到 5.1.84（sha256 前 8 位 14b9dfee；旧二进制备份为 5.1.68），派发时 supervisor 把主会话重启到 5.1.84 续上同一会话，模型 anthropic-subscription/claude-opus-5-5（xhigh）。omo.json 的 7 个 category 都是 Claude 在前、GPT 在后，exclude_models openai/* 不变。Claude 顺序 default → account-2 → account-5 → account-4（11-27 重登）→ account-3（登录过期），各号 7 天上限 85%。ChatGPT 顺序 login-4 → login-5（CAACI 的两个号，11-27 新登）→ default、login-2（SIWC 槽位，登录过期，在 tony-ws 上不能重新授权）→ login-3（Eric 自己的号，Eric 11-27 定「留着排最后」，本批不靠它，只在前面的号都不可用时由 omo 自动轮到）。login-4、login-5 也按 85%（supervisor 按 11-21 的号池规则类推代定，Eric 可推翻，见第 10 项 f ⑧）。supervisor 的 watcher 在 82% 提醒，过线的号由 supervisor 临时排到后面。supervisor 09:00Z 的读数：default 7 天 0%，account-4 41%，account-2、account-5 的读数是 5 天前的；login-4 16%，login-5 0%。OMO 不查用量、不切号、不切模型、不调 account_order、不改 ~/.omo；子任务的类别只用 D-57 第 10 项那 7 个，派子任务一律带 category，不用 subagent_type 代替；失败后最多改派一次；出现 fallback 或换号时记一行。停下以 supervisor 的通知为准，停下时照 D-51 第 1 项把已完成的部分写进 STATUS 和 FINAL。公开材料里只写槽位名，不写人名和邮箱。
     - 17d 的号池邮箱表由 supervisor 在 11-27 补到 8 行（权限 600）；OMO 只核 `test -s` 和去掉空行后的行数，不读内容。
  1. **开工对账（不推送，所有其他项之前做）。**
     - a. 只读核两项，写进 STATUS_LOG：`omo --version` 是 5.1.84；`omo doctor --models` 里 7 个 category 的首选都是 Claude。不符的停下交 supervisor，不自己修。
     - b. 存本条：`git -C ~/work/illini-docs pull --ff-only` 拿到本条，把 DECISIONS.md 里 D-61 全文存成 $EV/D-61.md（`mkdir -p $EV`）。会话压缩或换号以后按项重读这份文件，不凭记忆执行。
     - c. 本条下发之前就在跑的 terminal monitor 全部 task_cancel，一个都不等（预计 12 个，都是 D-56、D-58 时期挂的，已过时；个数不是 12 的照实写）。取消完照 §12 第 17c 条核一次那三件事；STATUS_LOG 记一条 [OMO自决]，写个数和 id。
     - d. 四项核对，写进 STATUS_LOG：① `git -C ~/work/illini fetch origin` 后 `git -C ~/work/illini rev-parse origin/main` 以 a60aa563 开头（不是的照抬头 main 前进那一款判）；② ~/work/illini-smoke-fixture 的 `git rev-parse HEAD` 和 `git ls-remote origin codex/community-smoke-fixture-20261124` 都以 4fc14fff 开头，`git status --porcelain --untracked-files=all` 0 行；③ ~/work/illini-p3、~/work/illini-events-20261120 工作区 0 行，从本条起退役、只读，不 pull、不提交、不推送；④ `test -s ~/omo-ctl/pool-emails.txt` 通过，`grep -cv '^[[:space:]]*$' ~/omo-ctl/pool-emails.txt` 是 8。②–④ 不符时：② 停第 2 项交 supervisor，不 stash、不 reset、不 clean；③ 只照实记；④ 任何分支（含材料）都不推送，STATUS 阻塞写一条等 supervisor，本地工作照做。
     - e. 三个新 worktree，`umask 022` 后建，目录 755：
       - `git -C ~/work/illini worktree add -b codex/community-campus-checks-20261127 ~/work/illini-campus-20261127 a60aa563`
       - `git -C ~/work/illini worktree add -b codex/community-b14-followups-20261127 ~/work/illini-b14-followups a60aa563`
       - `git -C ~/work/illini worktree add --detach ~/work/confirm-main-a60aa563 a60aa563`（基线和「main 上同样不稳定」的对照，只跑不提交，收尾时 `git worktree remove`，不带 --force）。
     - f. 基线（下面所有预期计数都以它为准）。在 ~/work/confirm-main-a60aa563 上依次跑：
       - `SMOKE_SPECS="$(cd ~/work/confirm-main-a60aa563/app/smoke && ls *.spec.ts | grep -v -e compiled-chunk-recovery -e compiled-draft-persistence | tr '\n' ' ')" $RC ~/work/confirm-main-a60aa563 install typecheck h5 h5accept mp mpci migrations test smoke npmaudit`（同一行跑完，下称「全量」）；
       - `SMOKE_SPECS="marketplace-responsive.spec.ts:699 --repeat-each=60" $RC ~/work/confirm-main-a60aa563 smoke`；
       - `$LSQL ~/work/confirm-main-a60aa563 20261120100354 20261120122054 20261122035253 20261123201501 20261125004742`；
       - 第 10 项 b 的「CI 边界命令」（目录换成这个 worktree）。
       STATUS_LOG 记：日志名；TEST 行的 tests、pass、fail、skipped、pg_skips（下称 B_TEST）；smoke 的 Running N 和 passed、failed、skipped（B_SMOKE）；smoke 日志里 `[WebServer]` 行含 `Failed to scan for dependencies` 的条数；L-SQL 的 files、replayed 和五个 TOTAL 行（B_LSQL）；mpci 主包和 event 分包字节；CI 边界命令的 `# tests`、`# fail`、`# skipped` 和耗时（B_CI）；每一条失败用例的原文（交 supervisor；supervisor 认定为 main 上同样不稳定的，才作为后续分支的对照名单）。预计值（推算，以实测为准）：TEST 3093/3092/0/1、pg_skips 0；smoke Running 802、801 passed、1 skipped；Failed to scan 1 条；L-SQL files=187 replayed=187，P3_TOTAL 703、EV_TOTAL 855、MEV_TOTAL 38、SYNC_TOTAL 35、CAP_TOTAL 8；主包 1,469,678，event 37,721（main 与第十四批最终 head 962f785b 只差 ci.yml 和两个 spec 的断言）。除 npmaudit（照抬头那一款）和 CI 边界命令的已知偶发（照第 10 项 b 那一款）以外，任何一步 rc≠0 的，失败原文交 supervisor；supervisor 判定之前任何代码分支都不推送，这次基线也不当「main 上同样不稳定」的对照名单，第 2–8 项的本地提交、变异和 L-SQL 照常做。CI 边界命令在基线上因为环境（cpuset、镜像、挂载）失败的，单独记一条，只影响 B_CI 这一组对照，不挡别的项。
     - 第 1 项要写进材料的（RUNBOOK §3 表、§12 第 6b 条）见第 9 项 h，随第一次材料推送。
     - 完成线：a–f 都写进 STATUS_LOG，B_TEST、B_SMOKE、B_LSQL、B_CI、主包、分包六组数都在。仍开着：无。
  2. **#385 跟上 main，给四条活动路由补 STUB_READS（~/work/illini-smoke-fixture，分支 codex/community-smoke-fixture-20261124）。**
     - 依据：P3、P4 先进了 main，#385 还停在 321a916f。合并本身没有冲突，但只合并的话 T1 会红：c1 后第 196–210 行的 STUB_TABLES、STUB_RPC 有 community_event_sync_state、list_community_events、community_member_events_open，第 242–247 行的 STUB_READS 只有首页和广场两项。ci.yml 里所有 checkout 都没写 `ref:`，PR 事件测的是分支 head 加 main 的合并引用，所以只推 c1 的话新的 PR run 会红，c1、c2 必须同一次推送一起推。#385 上已有的 run 不用重跑：重跑沿用当时的合并提交，测不到新的 main。
     - c1，合并提交，提交里不夹任何手工改动：`git <17b> merge --no-ff -m "Merge main <origin/main 前 8 位> into codex/community-smoke-fixture-20261124" <当时 origin/main 的 SHA>`，不加 -X，不 rebase。核五样写进 STATUS_LOG：① `git rev-parse HEAD^{tree}` 是 a3c92f29（main 仍是 a60aa563 时）；② `git diff --stat origin/main HEAD` 恰好 5 个文件、+137/−12；③ `git diff origin/main HEAD -- supabase .github vercel.json` 为空；④ `git show --cc --format= HEAD` 为空；⑤ `git merge-base --is-ancestor <合并的 SHA> HEAD` 返回 0。main 已经不是 a60aa563 的：新提交碰到 app/smoke/pages.smoke.spec.ts、stub-backend.ts、viewport-inset-consumers.spec.ts、conditional-import-boundary.test.mjs、app/src/composables/useAppToast.ts 或 app/src/components/AppToast.vue 的，不合并，停这一项交 supervisor；没碰的照样合并，① 改用 patch-id 核：`git diff origin/main HEAD -- app/smoke/pages.smoke.spec.ts | git patch-id --stable` 第一列是 55e3ab82924d886ef6dc51c53dad80a34875f6bf，另外四个文件合起来是 76f9c1cc0ff26d330109607017c1aea927795291。
     - 修前对照（只在 c1 上跑一次，这是名单提交必需的证据）：`SMOKE_SPECS="pages.smoke.spec.ts -g 'T1 stub read inventory'" $RC ~/work/illini-smoke-fixture smoke`，必须 1 failed，期望列表比实际多出且只多出 community_event_sync_state、rpc:community_member_events_open、rpc:list_community_events 三项，原文写进 STATUS_LOG。T1 绿了或多出的项不同，停这一项交 supervisor。
     - c2，名单提交，只改 app/smoke/pages.smoke.spec.ts，+9/−3。c1 后第 201 行（a60aa563 第 201 行）原文 `  // The events list (onShow) and event detail (load) read CAACI's last successful sync; no row keeps the stale line hidden.` 改成：
       ```ts
         // The events list reads CAACI's last successful sync on show, event detail only once a CAACI row loads; no row keeps the stale line hidden.
       ```
       c1 后第 245–246 行（4fc14fff 第 236–237 行）原文 `  // Plaza reads its public listing rail, public feeds, topic summaries and count on mount.` 和 `  'pages/plaza/index': ['items', 'posts'],` 换成下面八行，第 247 行的 `}` 不动：
       ```ts
         // Plaza reads its public listing rail, public feeds, topic summaries, count and upcoming-events rail on mount.
         'pages/plaza/index': ['items', 'posts', 'rpc:list_community_events'],
         // The events list reads the upcoming list, CAACI's last successful sync and the members switch on show.
         'pages/events/index': ['community_event_sync_state', 'rpc:community_member_events_open', 'rpc:list_community_events'],
         // Opened without an id, event detail reads nothing; the sync state is read only once a CAACI row loads.
         'pages/event/detail/index': [],
         // The create page reads the members switch on show; it ships off, so the page stops there.
         'pages/event/create/index': ['rpc:community_member_events_open'],
       ```
       c1 的树是 a3c92f29 时，改完文件的 sha256 是 ca7aa240c069d47665efff0a8c8049f60d4ab44367efc2a959f242f523168990，`git rev-parse HEAD^{tree}` 是 e37a8461。这些值是按代码推的：广场 useCommunityHome.ts 第 110 行；活动列表 events/index.vue 第 181–188 行经 useCommunityEvents.ts 第 73、86、103 行；不带 id 的详情页在 detail/index.vue 第 143 行得到 null，第 147 行只在 caaci 行读同步状态；发起页 create/index.vue 第 131 行读开关、第 134 行在开关为 false 时就返回。照 a60aa563 第 201 行旧注释给详情页加 sync_state，巡检会红。最终以本地 stub 巡检实测的 served 集合为准：某条路由报 `stubbed reads on <路由>` 的，照报出的实际集合改名单，STATUS_LOG 逐路由写推断值、实测值和读的代码位置，下面对应的变异按实测重算；实测给详情页多出任何一项的，停这一项交 supervisor（那与第 143、147 行矛盾）。STUB_TABLES、STUB_RPC 的值，T1–T4，巡检用例体，stub-backend.ts 一概不动。
     - 门禁（在 c2 上；第 10 项 b 的写法）：全量 + :699 六十轮 + CI 边界命令。预期相对第 1 项 f 的基线：TEST tests = B_TEST + 1（4fc14fff 在 conditional-import-boundary.test.mjs 加的 1 条），fail 0、skipped 1、pg_skips 0；smoke Running = B_SMOKE + 4（T1–T4），0 failed，skipped 同基线；pages 巡检 68 条 0 失败；smoke 日志里 `unstubbed` 0 行，`Failed to scan for dependencies` 0 条（基线的那 1 条正是 4fc14fff 修掉的）；主包、event 分包与基线相同（useAppToast 这处改动只影响 H5）。可选：两边 h5 步骤之后各跑 `cat dist/build/h5/assets/*.js | grep -c bannerHosts`（在 app/ 下），两边都应是 0，不是 0 的记进 STATUS_LOG，不改代码。
     - 变异（在 c2 上，每个单独跑 `SMOKE_SPECS="pages.smoke.spec.ts" $RC ~/work/illini-smoke-fixture smoke`，跑完恢复、核被改文件的 sha256 与变异前相同）：N1 从 plaza 删 'rpc:list_community_events' → plaza 浅深两条红，T1 仍绿；N2 从 events 删 'community_event_sync_state' → T1 红，events 浅深两条红；N3 把 detail 改成 `['community_event_sync_state']` → detail 浅深两条红，T1 绿；N4 把 create 改成 `[]` → create 浅深两条红，T1 绿；N5 把 detail/index.vue 第 147 行的 `if (row?.source_type === 'caaci') ` 去掉（无条件读）→ detail 浅深两条红、errs 为空；N6 把 useCommunityHome.ts 第 110 行的 `supabase.rpc('list_community_events', …)` 换成 `Promise.resolve({ data: [], error: null })` → plaza 浅深两条红；N7 删 events/index.vue 第 181–183 行 → events 浅深两条红；N8 把 create/index.vue 第 131 行改成 `const open = false` → create 浅深两条红；V4 把 useAppToast.ts 里 registerToastHost 重新包回 `// #ifndef H5` → `RUN_CMD='cd app && node --test smoke/conditional-import-boundary.test.mjs' $RC ~/work/illini-smoke-fixture cmd` 的第二条用例红、报 `components/AppToast.vue imports registerToastHost`。4fc14fff 上做过的 M1–M9 不重跑；当时 M9 指的 useCommunityHome.ts 第 95 行，在 main 上已经是第 107 行。CI 上 `stubBackendEnabled` 在 GITHUB_ACTIONS 下为 false（stub-backend.ts 第 13 行），逐路由断言在 CI 上被跳过，CI 只证明 T1–T4；逐路由的读法只能靠这里的本地门禁和变异证明。
     - 推送：照第 10 项 d，一次快进推送带上 c1 和 c2，第二次只修 CI。PR 正文最多追加一次（第 10 项 d），英文一段，写本批做了什么：合并了 main a60aa563（合并提交不带改动，树 a3c92f29），STUB_READS 新增了广场的 rpc:list_community_events 和活动列表、详情（不带 id 时为空）、发起页三条路由，改正了第 201 行的注释；不写路径、账号或核查发现。不改 base，不标 ready。
     - 完成线：c1 五样和修前对照、c2 的门禁、九个变异都按期望记进 STATUS_LOG；推送后 PR CI 所有不被跳过的 job success，run 号记下。仍开着：合并 #385（supervisor；STATUS 阻塞第 41 条）。
  3. **前向迁移 C：学校活动逐条刷新（方式 A）的两个服务函数和详情第 11 行的只读函数（~/work/illini-campus-20261127；与第 4 项、第 6 项 b、c 同一个提交 k2，这样每个提交都是绿的）。** 范围只有 claim_campus_event_checks、apply_campus_event_check、community_campus_event_checked_at 三个新函数。C 不含 import，不碰任何 admin_* 对象和三张管理词表：VERIFY_20261122035253 第 37 行钉着 admin_execute_mutation 的 md5、第 412–414 行钉着三张管理词表，它是成员开关前提 1（根 RUNBOOK 第 985 行）和回复开关前提里正在用的那份 VERIFY（第 797–803 行），C 一碰管理端，这两个开关的前提就失效。导入（迁移 D）、管理端 preview/import、第 11 行的客户端和 public schema 探针都留给 D-62。
     - 门复用 A 的 `claim_community_event_sync('campus', interval '30 seconds')` 和 `finish_community_event_sync('campus', …)`，这两个函数一字不改，也不加同名重载（VERIFY_B 第 56–63 行按名字数到 3）；急停照 CAACI 写 `('campus', 'infinity')`（第 6 项 e）。claim 的间隔是严格小于（A 第 21 行），cron 相邻两拍最少约 50 秒，30 秒每拍都能领到；写成 50 秒或更长会随机漏拍。第一次领取会插入 sync_state 的 campus 行，这一行 anon 可读（20261120122054 第 248 行只许 caaci、campus 两个 source）。
     - 文件 `supabase/migrations/<C>`。时间戳取写文件时的 UTC（`date -u +%Y%m%d%H%M%S`），必须晚于 20261125004742 和 origin/main 上任何迁移，写进 STATUS_LOG；写之前核两样：`git log --format=%h a60aa563..origin/main -- supabase/migrations` 为空；`git ls-tree --name-only origin/main supabase/migrations/ | grep -E '/[0-9]{14}_' | sort | tail -1` 是 supabase/migrations/20261125004742_community_event_sync_cap.sql。有一样不符的不写，停这一项交 supervisor。内容逐字如下，文件以一个换行结尾（照抄后整份文件的 sha256 是 37ca561a5cc6cb3919e4c11927bd1bfbbfb5005b8fac29b972c0ede7ef7f1eaf，顶层 `BEGIN;` 在第 5 行、`COMMIT;` 在第 215 行；三个函数体的 md5(prosrc) 依次是 fcbfeb9588d7afb7bb322e69d9d70077、2364941fca7d19f0b17caad53d238671、35dfcb4e82b8b5bb0ebb44f27f6f6bb7）：
       ```sql
       -- P4.7 step 3: refresh campus events one by one (mode A) and read one row's
       -- last confirmation for the detail page. Apply after 20261125004742 and its
       -- VERIFY. Three new functions only: no row, table, constraint, index, trigger,
       -- policy or table grant changes, and no existing function is replaced.
       BEGIN;
       SET LOCAL lock_timeout = '5s';
       SET LOCAL statement_timeout = '60s';

       DO $guard$
       DECLARE
         expected record;
         stored text;
       BEGIN
         FOR expected IN
           SELECT * FROM (VALUES
             ('public.claim_community_event_sync(text,interval)', 'a730ca4867b03e5379ee497571c7cae8'),
             ('public.apply_caaci_event_snapshot(boolean,jsonb)', '55227c4b42b7ac90e9b1ba34f274b057'),
             ('public.finish_community_event_sync(text,text,text)', '1ea1588cb277079ab5911ba84924f450'),
             ('private.community_events_schedule_change()', 'e4a2e33f688e3f6d4e192a3426b0ea36'),
             ('private.community_events_member_guard()', '7eb7680e59995c1dc8e9d754603ed790'),
             ('private.community_events_moderate_text()', 'c3da68f508cbcee6724a6926892300ed'),
             ('public.update_updated_at()', 'da5ac28a58c8b4bb30209bf0d3d7082c')
           ) AS known(signature, body_md5)
         LOOP
           SELECT pg_catalog.md5(routine.prosrc) INTO stored
             FROM pg_catalog.pg_proc AS routine
            WHERE routine.oid = pg_catalog.to_regprocedure(expected.signature);
           IF stored IS DISTINCT FROM expected.body_md5 THEN
             RAISE EXCEPTION 'community_campus_checks_precondition:function:%:%', expected.signature, coalesce(stored, 'missing');
           END IF;
         END LOOP;
         FOR expected IN
           SELECT * FROM (VALUES
             ('public.community_events', 'community_events_campus_shape', $d$CHECK (((source_type <> 'campus'::text) OR ((source_key ~ '^[0-9]{1,6}/[0-9]{1,12}$'::text) AND (page_url = ('https://calendars.illinois.edu/detail/'::text || source_key)) AND (register_url IS NULL) AND (registration_mode = 'calendar_page'::text) AND (organizer_name IS NOT NULL) AND (COALESCE(title_en, ''::text) <> ''::text) AND (partner_id IS NULL) AND (organizer_user_id IS NULL))))$d$),
             ('public.community_events', 'community_events_unavailable_check', $d$CHECK (((availability <> 'unavailable'::text) OR (missing_checks >= 2)))$d$),
             ('public.community_event_sync_state', 'community_event_sync_state_source_check', $d$CHECK ((source = ANY (ARRAY['caaci'::text, 'campus'::text])))$d$)
           ) AS known(relation, constraint_name, definition)
         LOOP
           SELECT pg_catalog.regexp_replace(pg_catalog.pg_get_constraintdef(c.oid), '\s+', ' ', 'g') INTO stored
             FROM pg_catalog.pg_constraint AS c
            WHERE c.conrelid = pg_catalog.to_regclass(expected.relation) AND c.conname = expected.constraint_name;
           IF stored IS DISTINCT FROM expected.definition THEN
             RAISE EXCEPTION 'community_campus_checks_precondition:constraint:%', expected.constraint_name;
           END IF;
         END LOOP;
         IF pg_catalog.to_regprocedure('public.claim_campus_event_checks(integer)') IS NOT NULL
            OR pg_catalog.to_regprocedure('public.apply_campus_event_check(uuid,text,jsonb)') IS NOT NULL
            OR pg_catalog.to_regprocedure('public.community_campus_event_checked_at(uuid)') IS NOT NULL THEN
           RAISE EXCEPTION 'community_campus_checks_precondition:already_applied';
         END IF;
       END
       $guard$;

       CREATE FUNCTION public.claim_campus_event_checks(limit_in integer)
       RETURNS jsonb
       LANGUAGE plpgsql SECURITY DEFINER
       SET search_path = pg_catalog
       AS $function$
       DECLARE
         claimed jsonb;
       BEGIN
         IF limit_in IS NULL OR limit_in < 1 OR limit_in > 2 THEN
           RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_check_limit_invalid';
         END IF;
         -- The claim is the lease: a row whose request fails, times out or is cut
         -- off is not requested again for six hours.
         WITH picked AS (
           SELECT event.id, event.last_checked_at AS previous
             FROM public.community_events AS event
            WHERE event.source_type = 'campus' AND event.availability <> 'hidden'
              AND coalesce(event.ends_at, event.starts_at) >= pg_catalog.now()
              AND (event.last_checked_at IS NULL
                   OR event.last_checked_at < pg_catalog.now() - interval '6 hours')
            ORDER BY event.last_checked_at NULLS FIRST, event.id
            LIMIT limit_in
            FOR UPDATE SKIP LOCKED
         ), leased AS (
           UPDATE public.community_events AS event
              SET last_checked_at = pg_catalog.now()
             FROM picked
            WHERE event.id = picked.id
           RETURNING event.id, event.source_key, picked.previous
         )
         SELECT coalesce(pg_catalog.jsonb_agg(
                  pg_catalog.jsonb_build_object('id', leased.id, 'source_key', leased.source_key)
                  ORDER BY leased.previous NULLS FIRST, leased.id), '[]'::jsonb)
           INTO claimed
           FROM leased;
         RETURN claimed;
       END;
       $function$;
       ALTER FUNCTION public.claim_campus_event_checks(integer) OWNER TO postgres;
       REVOKE ALL ON FUNCTION public.claim_campus_event_checks(integer) FROM PUBLIC, anon, authenticated;
       GRANT EXECUTE ON FUNCTION public.claim_campus_event_checks(integer) TO service_role;

       CREATE FUNCTION public.apply_campus_event_check(event_id_in uuid, outcome_in text, row_in jsonb)
       RETURNS jsonb
       LANGUAGE plpgsql SECURITY DEFINER
       SET search_path = pg_catalog
       AS $function$
       DECLARE
         before_row public.community_events%ROWTYPE;
         after_row public.community_events%ROWTYPE;
         new_starts timestamptz;
         rolled boolean := false;
         rejected boolean := false;
       BEGIN
         IF outcome_in IS NULL OR outcome_in NOT IN ('ok', 'not_found', 'error')
            OR (outcome_in = 'ok') <> coalesce(pg_catalog.jsonb_typeof(row_in) = 'object', false)
            OR (outcome_in = 'ok' AND (
                 ARRAY(SELECT pg_catalog.jsonb_object_keys(row_in) ORDER BY 1)
                   IS DISTINCT FROM ARRAY['all_day', 'content_hash', 'ends_at', 'location', 'occurrence_count',
                                          'review_flag', 'source_updated_at', 'starts_at', 'title_en']
                 OR coalesce(row_in ->> 'review_flag', 'title_says_cancelled') <> 'title_says_cancelled')) THEN
           RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_check_invalid';
         END IF;
         SELECT * INTO before_row FROM public.community_events
          WHERE id = event_id_in AND source_type = 'campus'
          FOR UPDATE;
         IF NOT FOUND THEN
           RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_check_event_invalid';
         END IF;

         IF outcome_in = 'error' THEN
           UPDATE public.community_events SET last_checked_at = pg_catalog.now() WHERE id = event_id_in;
         ELSIF outcome_in = 'not_found' THEN
           -- Two checks at least twelve hours apart must both miss the row before it
           -- is withdrawn, so missing_checks >= 2 keeps unhide_event's meaning.
           UPDATE public.community_events
              SET last_checked_at = pg_catalog.now(),
                  missing_since = coalesce(missing_since, pg_catalog.now()),
                  missing_checks = CASE
                    WHEN missing_since IS NULL THEN 1
                    WHEN missing_since <= pg_catalog.now() - interval '12 hours' THEN 2
                    ELSE missing_checks END,
                  availability = CASE
                    WHEN availability = 'hidden' THEN 'hidden'
                    WHEN missing_since <= pg_catalog.now() - interval '12 hours' THEN 'unavailable'
                    ELSE availability END
            WHERE id = event_id_in;
         ELSE
           new_starts := (row_in ->> 'starts_at')::timestamptz;
           -- A series whose first session ended moves on to the next one; that is
           -- not a schedule change, so the trigger's notes are put back below.
           rolled := before_row.occurrence_count > 1
             AND (row_in ->> 'occurrence_count')::integer = before_row.occurrence_count
             AND (row_in ->> 'ends_at')::timestamptz IS NOT DISTINCT FROM before_row.ends_at
             AND new_starts > before_row.starts_at
             AND before_row.starts_at <= pg_catalog.now();
           BEGIN
             UPDATE public.community_events AS event
                SET title_en = row_in ->> 'title_en',
                    starts_at = new_starts,
                    ends_at = (row_in ->> 'ends_at')::timestamptz,
                    all_day = (row_in ->> 'all_day')::boolean,
                    occurrence_count = (row_in ->> 'occurrence_count')::integer,
                    location = row_in ->> 'location',
                    source_updated_at = (row_in ->> 'source_updated_at')::timestamptz,
                    content_hash = row_in ->> 'content_hash',
                    review_flag = CASE
                      WHEN row_in ->> 'review_flag' = 'title_says_cancelled' THEN 'title_says_cancelled'
                      WHEN NOT rolled AND new_starts IS DISTINCT FROM event.starts_at
                       AND new_starts <= pg_catalog.now() + interval '48 hours'
                      THEN 'source_time_changed_near_start'
                      ELSE event.review_flag END,
                    last_seen_at = pg_catalog.now(), last_checked_at = pg_catalog.now(),
                    missing_checks = 0, missing_since = NULL,
                    availability = CASE WHEN event.availability = 'hidden' THEN 'hidden' ELSE 'visible' END
              WHERE event.id = event_id_in;
             IF rolled THEN
               -- community_events_schedule_change runs BEFORE UPDATE and overwrites
               -- these two columns within the statement above.
               UPDATE public.community_events
                  SET previous_starts_at = before_row.previous_starts_at,
                      schedule_changed_at = before_row.schedule_changed_at
                WHERE id = event_id_in;
             END IF;
           EXCEPTION WHEN SQLSTATE '23514' OR SQLSTATE '23502' OR SQLSTATE '23505'
                       OR SQLSTATE '22001' OR SQLSTATE '22023' THEN
             rejected := true;
             -- The source still has the row; a refused unavailable row keeps its
             -- count, which community_events_unavailable_check requires.
             UPDATE public.community_events
                SET last_checked_at = pg_catalog.now(),
                    missing_checks = CASE WHEN availability = 'unavailable' THEN missing_checks ELSE 0 END,
                    missing_since = CASE WHEN availability = 'unavailable' THEN missing_since END
              WHERE id = event_id_in;
           END;
         END IF;
         SELECT * INTO after_row FROM public.community_events WHERE id = event_id_in;
         RETURN pg_catalog.jsonb_build_object(
           'availability', after_row.availability, 'missing_checks', after_row.missing_checks, 'rejected', rejected);
       END;
       $function$;
       ALTER FUNCTION public.apply_campus_event_check(uuid, text, jsonb) OWNER TO postgres;
       REVOKE ALL ON FUNCTION public.apply_campus_event_check(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
       GRANT EXECUTE ON FUNCTION public.apply_campus_event_check(uuid, text, jsonb) TO service_role;

       CREATE FUNCTION public.community_campus_event_checked_at(event_id_in uuid)
       RETURNS timestamptz
       LANGUAGE sql STABLE SECURITY DEFINER
       SET search_path = pg_catalog
       SET statement_timeout = '3s'
       AS $function$
         SELECT event.last_seen_at
           FROM public.community_events AS event
          WHERE event.id = event_id_in AND event.source_type = 'campus'
            AND event.availability = 'visible'
            AND coalesce(event.ends_at, event.starts_at) >= pg_catalog.now() - interval '180 days'
       $function$;
       ALTER FUNCTION public.community_campus_event_checked_at(uuid) OWNER TO postgres;
       REVOKE ALL ON FUNCTION public.community_campus_event_checked_at(uuid) FROM PUBLIC, anon, authenticated, service_role;
       GRANT EXECUTE ON FUNCTION public.community_campus_event_checked_at(uuid) TO anon, authenticated;

       COMMIT;
       ```
     - 这几处是有意的，不要「改好」：guard 里的七个 md5 和三条约束文本都逐字取自已在两库通过的 VERIFY_20261122035253（第 28–30、44、151、184、188 行）和 VERIFY_B（第 16–18 行），不取 VERIFY_20261120122054 的（035253 改过 member_guard，VERIFY_122054 在 035253 之后本来就按设计失败，根 RUNBOOK 第 725–726 行）；staging 其余漂移的对象不在 guard 里，所以 PRECHECK_C 不会因为它们停下。领取时就写 `last_checked_at = now()` 当租约，所以不论请求成败，每行每 6 小时最多请求一次；领取排除 hidden，谓词与冻结的部分索引 community_events_campus_check_idx（20261120122054 第 244–245 行）一致，被下架的行缺席计数停在下架那一刻，unhide 之后按冻结的 missing_checks 回到 visible 或 unavailable，下一轮刷新再纠正。community_events_schedule_change 是 BEFORE UPDATE 触发器（20261120122054 第 344–369 行），starts_at 一变就覆盖同一条 UPDATE 里的 previous_starts_at 和 schedule_changed_at，所以系列顺延只能用第二条 UPDATE 写回；revision 照样 +1。moderate_text 对 campus 行的地点同样生效（scripts/community-events.test.mjs 第 130–133 行），被拒必须在子事务里接住，只捕获 A 第 100–101 行那五个 SQLSTATE；入参不合格的 22023 在子事务之外抛出，整次调用失败。not_found 的 12 小时用 `<=`，计数封顶 2：任何走得到的状态里 `missing_checks >= 2` 都表示第一次 404 在 12 小时以前，冻结的 unhide_event（20261120122054 第 1249 行，只判 `>= 2`）不用改就满足 P4.7 DoD ④。
     - C 不做：任何 DML；新列、约束、索引、触发器、策略、表或列授权；CREATE OR REPLACE 任何已有函数；同名重载；碰三张管理词表。机械核对（写进 STATUS_LOG）：`grep -cE 'admin_|moderation_keywords|CREATE OR REPLACE|ALTER TABLE|CREATE (UNIQUE )?INDEX|CREATE TRIGGER|CREATE POLICY|INSERT INTO|DELETE FROM' supabase/migrations/<C>` 是 0；guard 里的每个 32 位 md5 都能在 a60aa563 的 VERIFY_20261122035253 或 VERIFY_20261125004742 里 `git grep -F` 到。
     - 同一个提交里还有（ENGINEERING §5.0 第 1 条）：manifest.sha256 末尾追加第 191 行 `<C 的 sha256>  <C>`（`shasum -a 256` 生成，两个空格，前 190 行一个字节不改）；第 6 项 c 的 README 和计数；第 6 项 b 的根 RUNBOOK 新节（三张表和它的说明）；下面的夹具和 node 测试。改计数之前先单跑 `node --test scripts/release-migration-count-boundary.test.mjs scripts/community-release-checklist-boundary.test.mjs`，必须红（187 对 188；新节不存在），记进 STATUS_LOG，全部改完再跑必须绿。`npm run verify:migrations` 通过；`git diff a60aa563 -- <七条冻结迁移>` 为空；`git diff a60aa563 -- supabase/migrations/manifest.sha256` 只多末尾一行。
     - 夹具：scripts/fixtures/community-member-events-database.mjs 第 82 行之后追加（readMigration 第 5 行已经导入）：
       ```js
       // The campus checks build on the capped sync functions they leave as they are.
       export function startCampusChecksDatabase() {
         const db = startEventSyncCapDatabase()
         try {
           db.sql(readMigration('<C>'))
           return db
         } catch (error) {
           db.stop()
           throw error
         }
       }
       ```
     - node 测试：新文件 scripts/community-campus-checks.test.mjs，普通 PostgreSQL，计入 TEST，连库的用例带 `{ skip: SKIP }`。文件头和助手照下面写（supervisor 在 a60aa563 上加 C 原样跑过，下面的期望值都是实测）：
       ```js
       import assert from 'node:assert/strict'
       import test from 'node:test'
       import { readMigration, readOps } from './fixtures/community-p3-database.mjs'
       import { BLOCKED_WORD, EVENT_CAACI } from './fixtures/community-events-database.mjs'
       import {
         id, SKIP, startCampusChecksDatabase, startEventSyncCapDatabase, startEventSyncDatabase,
       } from './fixtures/community-member-events-database.mjs'

       const C = '<C>'
       const SYNC = [
         'public.claim_community_event_sync(text,interval)',
         'public.apply_caaci_event_snapshot(boolean,jsonb)',
         'public.finish_community_event_sync(text,text,text)',
       ]
       const NEW = [
         'public.apply_campus_event_check(uuid,text,jsonb)',
         'public.claim_campus_event_checks(integer)',
         'public.community_campus_event_checked_at(uuid)',
       ]
       const event = n => id(9700 + n)
       const key = n => `3715/${90000000 + n}`

       // Signature, arguments, result, security, strictness, volatility, settings, owner, grants, body,
       // parallel safety, cost, kind and language.
       function contract(db, names) {
         return db.sql(`SELECT string_agg(p.oid::regprocedure::text||'|'||pg_get_function_arguments(p.oid)||'|'||
           pg_get_function_result(p.oid)||'|'||p.prosecdef::text||'|'||p.proisstrict::text||'|'||p.provolatile::text||'|'||
           coalesce(p.proconfig::text,'')||'|'||p.proowner::regrole::text||'|'||coalesce(p.proacl::text,'')||'|'||md5(p.prosrc)||'|'||
           p.proparallel::text||'|'||p.procost::text||'|'||p.prokind::text||'|'||l.lanname,
           E'\\n' ORDER BY p.oid::regprocedure::text)
           FROM pg_proc AS p JOIN pg_language AS l ON l.oid = p.prolang
          WHERE p.oid = ANY (ARRAY[${names.map(name => `'${name}'::regprocedure`).join(',')}])`)
       }

       // Times are whole seconds, as ICS times are. Pass times here, not through `set`:
       // changing starts_at later fires the schedule-change trigger.
       function seed(db, n, set = '', times = {}) {
         const starts = times.starts ?? "date_trunc('second', now()) + interval '3 days'"
         const ends = times.ends ?? "date_trunc('second', now()) + interval '3 days 2 hours'"
         db.sql(`INSERT INTO public.community_events (id, source_type, source_key, organizer_name, title_en, starts_at, ends_at,
             occurrence_count, page_url, registration_mode, location)
           VALUES ('${event(n)}', 'campus', '${key(n)}', 'Synthetic calendar', 'Synthetic campus gathering ${n}',
             ${starts}, ${ends}, ${times.count ?? 1},
             'https://calendars.illinois.edu/detail/${key(n)}', 'calendar_page', 'Synthetic public hall')`)
         if (set) db.sql(`UPDATE public.community_events SET ${set} WHERE id = '${event(n)}'`)
       }
       const reset = db => db.sql(`DELETE FROM public.community_events WHERE source_type = 'campus';
         DELETE FROM public.community_event_sync_state WHERE source = 'campus'`)
       const state = (db, n, columns = "availability||':'||missing_checks") =>
         db.sql(`SELECT ${columns} FROM public.community_events WHERE id = '${event(n)}'`)
       const check = (n, outcome, row = null) =>
         `public.apply_campus_event_check('${event(n)}', '${outcome}', ${row === null ? 'NULL' : `'${JSON.stringify(row)}'::jsonb`})`
       const row = (overrides = {}) => ({
         title_en: 'Synthetic campus gathering', starts_at: '2030-01-10T17:30:00.000Z', ends_at: '2030-01-10T19:30:00.000Z',
         all_day: false, occurrence_count: 1, location: 'Synthetic public hall', source_updated_at: '2030-01-01T18:00:00.000Z',
         content_hash: 'a'.repeat(64), review_flag: null, ...overrides,
       })
       // One service call in one transaction; setup runs as postgres first, so now() is shared.
       const service = (db, statement, setup = '') =>
         db.sql(`BEGIN; ${setup} SET LOCAL ROLE service_role; SELECT ${statement}; COMMIT;`)
       // The client directive is psql's; the server sees the rest, as through the hosted endpoint.
       const ops = name => readOps(name).split('\n').filter(line => line !== '\\set ON_ERROR_STOP on').join('\n')
       const refusal = (db, sql) => {
         try { db.sql(sql); return 'passed' } catch (error) { return /ERROR:\s+(.*)/.exec(String(error.stderr))?.[1] ?? String(error) }
       }
       ```
       四条顶层用例，k2 时共 12 条（第四条含 8 条子用例；第 5 项再加 1 条）：
       - 「campus checks leave the sync functions alone and grant exactly the intended roles」：`startEventSyncCapDatabase()` 和 `startCampusChecksDatabase()` 上 `contract(db, SYNC)` 逐字相同；C 之后 `db.grants(NEW)` 恰好是 `['public.apply_campus_event_check(uuid,text,jsonb):service_role', 'public.claim_campus_event_checks(integer):service_role', 'public.community_campus_event_checked_at(uuid):anon,authenticated']`；anon、authenticated 各用 `db.attempt('SELECT public.claim_campus_event_checks(1)', { role })` 得 `42501:permission denied for function claim_campus_event_checks`，对 `check(1, 'error')` 得 `…apply_campus_event_check`；`contract(db, NEW)` 匹配 `/claim_campus_event_checks\(integer\)\|limit_in integer\|jsonb\|true\|false\|v\|\{search_path=pg_catalog\}\|postgres\|/` 和 `/community_campus_event_checked_at\(uuid\)\|event_id_in uuid\|timestamp with time zone\|true\|false\|s\|\{search_path=pg_catalog,statement_timeout=3s\}\|postgres\|/`；`contract(db, NEW).split('\n').map(line => line.split('|').slice(-4).join('|'))` 是 `['u|100|f|plpgsql', 'u|100|f|plpgsql', 'u|100|f|sql']`（按签名排序：apply、claim、checked_at）。
       - 「campus check migration refuses a second run and a database without B」：C 之后再执行一次 C，抛错含 `community_campus_checks_precondition:already_applied`；在 `startEventSyncDatabase()`（只有 A）上执行 C，抛错含 `community_campus_checks_precondition:function:public.apply_caaci_event_snapshot(boolean,jsonb):a7cb04d8c754da448cd570ca6768964f`。guard 让 C 不能重复执行，这是故意的，不要改成幂等。
       - 「the campus preflight and verification hold on stock PostgreSQL」：见第 4 项。
       - 「campus checks on stock PostgreSQL」：一个库，8 条子用例，每条先 `reset(db)`：
         1. 「claim leases due rows in order and skips hidden, ended and recently checked rows」：seed 1（visible）、2（`availability = 'unavailable', missing_checks = 2, missing_since = now() - interval '1 day'`）、3（hidden、admin）、4（times `starts: "now() - interval '2 hours'", ends: "now() - interval '1 minute'"`）、5、6；同一个事务里先把 5 的 last_checked_at 设成 `now() - interval '6 hours 1 second'`、6 的设成 `now() - interval '6 hours'`，再以 service_role 连调三次 `claim_campus_event_checks(2)`：依次是 key(1)、key(2)（id 也依次是 event(1)、event(2)），然后 key(5)，然后 `[]`；之后 1 的 last_checked_at 非空、3 的为空；limit 为 0、3、NULL 都得 `22023:campus_check_limit_invalid`。
         2. 「a second connection skips the row the first one holds」：seed 1、2；`db.together(['CREATE TEMP TABLE got AS SELECT public.claim_campus_event_checks(1) AS x; SELECT pg_sleep(2); SELECT x FROM got', "SELECT pg_sleep(0.5); SET LOCAL lock_timeout = '200ms'; SELECT public.claim_campus_event_checks(1)"], { role: 'service_role' })`：两个答案各一行，合起来恰好是 key(1)、key(2)（不断言谁拿到哪行）。
         3. 「not_found withdraws only after twelve hours, caps the count and keeps hidden rows hidden」：seed 1，用 `service` 连做四次 not_found，第二次的 setup 把 missing_since 设成 `now() - interval '12 hours' + interval '1 second'`，第三次设成 `now() - interval '12 hours'`：四个返回值依次是 visible/1、visible/1、unavailable/2、unavailable/2（rejected 都是 false）；seed 2（hidden、admin、missing_checks 1、missing_since `now() - interval '13 hours'`）做 not_found 得 hidden/2；再 `db.mutate('operator', 'unhide_event', { event_id: event(2), reason: 'Source details rechecked for this synthetic regression.' })`，`state(db, 2)` 是 `unavailable:2`。
         4. 「error writes only the check time」：seed 1（missing_checks 1、missing_since `now() - interval '1 hour'`），error 返回 visible/1/false，`(to_jsonb(e) - 'last_checked_at' - 'updated_at')::text` 前后相同，last_checked_at 非空。
         5. 「ok refreshes nine source columns, revives an unavailable row and keeps a hidden one」：seed 1（unavailable/2）、2（hidden）；`row({ title_en: 'Synthetic refreshed gathering', location: 'Synthetic second hall' })` 让 1 得 visible/0/false、2 得 hidden/0/false；1 的 `title_en|location|organizer_name|page_url|missing_since 为空|last_seen_at 非空` 是 `Synthetic refreshed gathering|Synthetic second hall|Synthetic calendar|https://calendars.illinois.edu/detail/3715/90000001|true|true`；row 多一个 organizer_name、多一个 page_url、少 content_hash、review_flag 是 'source_time_changed_near_start'、error 带 row、ok 不带 row、outcome 'gone' 都得 `22023:campus_check_invalid`；不存在的 id 得 `22023:campus_check_event_invalid`。
         6. 「a series moving to its next session is not a schedule change; a real move near the start is」：seed 1（count 3，starts `date_trunc('second', now()) - interval '1 day'`，ends `… + interval '2 days'`），ok 的 row 开始时间后移一天、结束和场次数不变 → `previous_starts_at 为空:schedule_changed_at 为空:review_flag:revision` 是 `true:true:none:2`；seed 2（starts +5 天），ok 改到一天后 → previous_starts_at、schedule_changed_at 非空，review_flag 是 source_time_changed_near_start；seed 3（count 3，starts +3 天，ends +10 天），ok 后移一天 → previous_starts_at 等于原开始时间，review_flag 为空（没开始的系列后移是真改期）。
         7. 「a refused place returns rejected without failing and leaves an unavailable row as it was」：地点 `A ${BLOCKED_WORD} hall`；unavailable/2 的行得 unavailable/2/true，地点和 missing_since 不变；missing_checks 1 的 visible 行得 visible/0/true。
         8. 「the detail line reads a visible campus row only」：以 anon 和 authenticated 读 `coalesce(public.community_campus_event_checked_at(id)::text, 'null')`：visible 且 last_seen_at 有值的行非 'null'；hidden、unavailable、181 天前结束的行、不存在的 id、夹具里那条 visible 的 caaci 行（EVENT_CAACI；它的 last_seen_at 本来为空，先以 postgres `UPDATE public.community_events SET last_seen_at = now() WHERE id = '${EVENT_CAACI}'`，否则这一项什么都没测）都是 'null'。
       踩过的坑，改的时候别丢：每条子用例先 `reset`，因为夹具在 20261120122054 之后插了一条 campus 行（organizationRows 里的 7/123456），不删它会被领走；时间只经 `seed` 的第四个参数在 INSERT 里给，并且截到整秒——之后再 UPDATE starts_at 会触发改期记录，带微秒的时间经 JS 往返会丢精度，顺延判据的「结束时间不变」就不成立；需要相同 now() 的准备和调用放在同一个事务里（`service` 的第三个参数，和第 1 条子用例那一串）；两连接那条靠第一个连接持锁 2 秒、第二个连接 0.5 秒后带 200ms lock_timeout 去领，结果不依赖谁先起。
     - 变异（每个临时改 C、照第 10 项 a 单跑 scripts/community-campus-checks.test.mjs、跑完恢复并核 C 的 sha256 回到 37ca561a…；改了函数体或授权的变异，第 4 项那条用例也会跟着红，这是预期。行号指照抄后的 C；目标文字在 C 里不止一处的只改写明的那一处，用脚本改时先断言被改的正是那一行）：去掉领取时写租约（只改第 79 行，即 `leased` 里 `UPDATE public.community_events AS event` 下面那一行，`SET last_checked_at = pg_catalog.now()` 改成 `SET last_checked_at = event.last_checked_at`；第 125、130、184 行同样的文字不动）→ 领取那条红；去掉 `AND event.availability <> 'hidden'` → 领取那条红；6 小时边界 `<` 改 `<=` → 领取那条红；删掉第 71 行整行 `AND coalesce(event.ends_at, event.starts_at) >= pg_catalog.now()`（第 209 行 checked_at 里同样的文字不动）→ 领取那条红；去掉 `SKIP LOCKED` → 两连接那条红；第 134 行（missing_checks 那个 CASE）的 12 小时边界 `<=` 改 `<` → not_found 那条红；封顶的 `THEN 2` 改成 `THEN missing_checks + 1` → not_found 那条红；第一次就写 2 → not_found 那条红；error 时也清 missing_since → error 那条红；键的精确比较改成 `NOT row_in ?& ARRAY[...]`（只要求九个键都在）→ ok 那条红；`IF rolled THEN` 改成 `IF rolled AND false THEN` → 系列那条红；顺延判据去掉 `AND before_row.starts_at <= pg_catalog.now()` → 系列那条红（未开始的系列后移被误判成顺延）；EXCEPTION 子句改成只接 `SQLSTATE 'ZZ999'` → 地点被拒那条红；checked_at 去掉 `AND event.availability = 'visible'` → 详情那条红；checked_at 去掉第 207 行的 ` AND event.source_type = 'campus'` → 详情那条红（靠第 8 条子用例里那条 caaci 行）；C 末尾、`COMMIT;` 之前追加一段 `CREATE OR REPLACE FUNCTION public.finish_community_event_sync(...)`，内容照抄 A 第 130–143 行、只把 `RETURN FOUND;` 改成 `RETURN  FOUND;` → 第一条（合同含 md5）和第二条都红；claim 的 GRANT 加上 `, anon` → 第一条红；claim 的 REVOKE 去掉 `PUBLIC, ` → 第一条红。每个变异之后 `git status --porcelain` 只剩本来要提交的文件。
     - 系列顺延的反例枚举（不进门禁，只记录；脚本放 $EV，不进仓库）：用上面 `service` 的写法分别试「同时改某一场的时间且场次数不变」「旧第一场正在进行中时来源把它改到当天晚些」「场次数变了」「结束时间变了」「全天系列」五种，STATUS_LOG 逐种写判成顺延还是真改期、previous_starts_at 和 review_flag 的结果，写进 FINAL ⑥。另外 `git grep -n -w revision a60aa563 -- app/src api scripts supabase/migrations supabase/_ops` 找 revision 的读方，STATUS_LOG 按「客户端读、服务端返回或授权、比较或条件使用」三类分开报告（只报告，不改）。
     - 完成线：k2 提交，上面的机械核对、修前红修后绿、node 测试和十八个变异都按期望记进 STATUS_LOG；第 10 项 c 的 L-SQL 通过、C 冻结；系列反例和 revision 读方已报告。仍开着：C 由 Eric 在 staging、生产应用（FINAL ④）；P4.7 DoD ⑥（单条 ICS 核对和撤下活动的返回，等 Eric 授权 GET）。
  4. **C 的运维文件（同一分支，与第 3 项同一个提交 k2）。** 三个文件放 supabase/_ops/，时间戳与 C 相同（L-SQL 按 `<ts>_*` 匹配），都必须过 scripts/database-operations-boundary.test.mjs（第 44–87 行：PRECHECK_、VERIFY_ 恰好一行 `^BEGIN;$`、一行 `^SET TRANSACTION READ ONLY;$`、一行 `^ROLLBACK;$` 且它是最后一条可执行语句，没有 `^COMMIT;$`；第 90–106 行：REGRESSION_ 有 `^BEGIN;$`、没有 `^COMMIT;$`、以 ROLLBACK 收尾）。PRECHECK_C 和 VERIFY_C 的 `\set ON_ERROR_STOP on` 分别在第 2、3 行（第 6 项 b 的表照这个写）。
     - `PRECHECK_<C>`：第 1 行注释 `-- Read-only preflight. Run as postgres after VERIFY_20261125004742 and before the campus checks migration.`，第 2–5 行逐行照抄 PRECHECK_20261125004742 第 2–5 行，最后一行 `ROLLBACK;`；`DO $precheck$` 块按顺序做四件事，第一个不符就报：① C 的 guard 那张七个函数的 VALUES 表原样，报 `community_campus_checks_precheck_function:<签名>:<实测 md5 或 missing>`；② 三条约束原样（同样先 `regexp_replace(…, '\s+', ' ', 'g')`），报 `community_campus_checks_precheck_constraint:<约束名>`；③ 三个新函数都不存在，否则报 `community_campus_checks_precheck_already_applied`；④ 对 public.community_events、public.community_event_sync_state 先核 `to_regclass` 不为空（报 `community_campus_checks_precheck_table_missing:<表>`，PRECHECK_B 少的就是这一条），再核 service_role 对它们没有任何列的 INSERT、UPDATE（报 `community_campus_checks_precheck_direct_write:<表>`）。在只有 A 的库上它报 apply 的 md5 不符（a7cb04d8… 对 55227c4b…），C 之后它按设计报 already_applied。
     - `VERIFY_<C>`：文件头照 VERIFY_20261125004742 第 1–6 行（注释改成说明它验证三个学校函数、之后接 VERIFY_B 和两份开关 VERIFY），`DO $verify$` 里对下面三行逐个检查，每一步一种报错：
       ```text
       签名                                              返回                       参数                                              body md5                           volatility  proconfig（用 | 连接）                      EXECUTE 给
       public.claim_campus_event_checks(integer)         jsonb                      limit_in integer                                  fcbfeb9588d7afb7bb322e69d9d70077   v           search_path=pg_catalog                       service_role
       public.apply_campus_event_check(uuid,text,jsonb)  jsonb                      event_id_in uuid, outcome_in text, row_in jsonb   2364941fca7d19f0b17caad53d238671   v           search_path=pg_catalog                       service_role
       public.community_campus_event_checked_at(uuid)    timestamp with time zone   event_id_in uuid                                  35dfcb4e82b8b5bb0ebb44f27f6f6bb7   s           search_path=pg_catalog|statement_timeout=3s  anon,authenticated
       ```
       ① `to_regprocedure` 为空 → `community_campus_checks_function_missing:<签名>`；② `pg_get_function_result` 不等 → `_result:<签名>`；③ `pg_get_function_arguments` 不等 → `_arguments:<签名>`；④ md5(prosrc) 不等 → `_body:<签名>:<实测>`；⑤ owner 不是 postgres、prosecdef 不是 true、provolatile 不等、proisstrict 不是 false、`coalesce(array_to_string(proconfig, '|'), '')` 不等、语言（`pg_language.lanname`：claim、apply 是 plpgsql，checked_at 是 sql）不等、proparallel 不是 'u'、procost 不是 100、prokind 不是 'f' → `_attributes:<签名>`；⑥ 把 aclexplode(proacl) 里 EXECUTE、grantee 不是 postgres 的按名字排序、逗号连接（grantee 0 写 PUBLIC），不等于上表最后一列，或有任何一项 is_grantable → `_grants:<签名>:<列出的角色或 none>`（前缀都是 `community_campus_checks_function`）。三个都过了以后：public 下 proname 是这三个名字的 pg_proc 恰好 3 行，否则 `community_campus_checks_function_overloads:<行数>`；community_events 恰好 37 个约束、4 条策略、5 个非内部触发器，community_event_sync_state 恰好 4 个约束、1 条策略，否则 `community_campus_checks_table_shape`；最后 `RAISE NOTICE 'community_campus_checks_verified'`。列级授权和其余对象不在这里重复，由发布第 4–6 步重跑的三份 VERIFY 证明。
     - `REGRESSION_<C>`（只在 L-SQL 跑，supabase_admin；每个场景都回滚）：前半段逐字如下（第 10 行插一个合成屏蔽词，照 REGRESSION_A 第 66 行的做法）：
       ```sql
       -- Disposable L-SQL only. Never run this write regression on a hosted database.
       -- Each scenario rolls back; denied EXECUTE is checked through the catalog here.
       -- Actual denied calls run only on stock PostgreSQL in community-campus-checks.test.mjs.
       \set ON_ERROR_STOP on
       BEGIN;
       SET LOCAL lock_timeout = '5s';
       SET LOCAL statement_timeout = '900s';
       SET LOCAL search_path = pg_catalog, public;

       INSERT INTO public.moderation_keywords(keyword) VALUES ('campuscheckblockedmarker');
       CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
       $$ SELECT ('caac1127-2026-4000-8000-' || lpad(n::text,12,'0'))::uuid $$;
       CREATE FUNCTION pg_temp.seed(n integer, starts timestamptz DEFAULT date_trunc('second',now())+interval '3 days',
         ends timestamptz DEFAULT date_trunc('second',now())+interval '3 days 2 hours', count integer DEFAULT 1)
       RETURNS void LANGUAGE sql AS $$
         INSERT INTO public.community_events (id,source_type,source_key,organizer_name,title_en,starts_at,ends_at,
           occurrence_count,page_url,registration_mode,location)
         VALUES (pg_temp.id(n),'campus','3715/'||(90000000+n),'Synthetic calendar','Synthetic campus gathering '||n,
           starts,ends,count,'https://calendars.illinois.edu/detail/3715/'||(90000000+n),'calendar_page','Synthetic public hall')
       $$;
       CREATE FUNCTION pg_temp.row(starts timestamptz, ends timestamptz, extra jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE sql AS $$
         SELECT jsonb_build_object('title_en','Synthetic campus gathering','starts_at',starts,'ends_at',ends,'all_day',false,
           'occurrence_count',1,'location','Synthetic public hall','source_updated_at',now(),'content_hash',repeat('a',64),
           'review_flag',NULL) || extra
       $$;
       CREATE FUNCTION pg_temp.check(n integer, outcome text, payload jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql AS $$
       DECLARE target uuid := pg_temp.id(n); answer jsonb;
       BEGIN
         SET LOCAL ROLE service_role;
         answer := public.apply_campus_event_check(target, outcome, payload);
         RESET ROLE;
         RETURN answer;
       END
       $$;
       CREATE FUNCTION pg_temp.claim(n integer) RETURNS text LANGUAGE plpgsql AS $$
       DECLARE answer jsonb;
       BEGIN
         SET LOCAL ROLE service_role;
         answer := public.claim_campus_event_checks(n);
         RESET ROLE;
         RETURN coalesce((SELECT string_agg(item.value->>'source_key', ',' ORDER BY item.ordinality)
           FROM jsonb_array_elements(answer) WITH ORDINALITY AS item), '');
       END
       $$;
       CREATE FUNCTION pg_temp.read(n integer) RETURNS text LANGUAGE plpgsql AS $$
       DECLARE target uuid := pg_temp.id(n); answer text;
       BEGIN
         SET LOCAL ROLE anon;
         answer := coalesce((public.community_campus_event_checked_at(target) = now())::text, 'null');
         RESET ROLE;
         RETURN answer;
       END
       $$;
       CREATE FUNCTION pg_temp.state(n integer) RETURNS text LANGUAGE sql AS $$
         SELECT availability||':'||missing_checks FROM public.community_events WHERE id = pg_temp.id(n)
       $$;
       CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
       BEGIN
         IF actual IS DISTINCT FROM wanted THEN
           RAISE EXCEPTION 'CAMPUS scenario %: got %, wanted %',label,coalesce(actual,'NULL'),wanted;
         END IF;
       END
       $$;
       CREATE FUNCTION pg_temp.error(statement text) RETURNS text LANGUAGE plpgsql AS $$
       BEGIN
         EXECUTE statement;
         RETURN 'accepted';
       EXCEPTION WHEN OTHERS THEN
         RESET ROLE;
         RETURN SQLSTATE;
       END
       $$;
       ```
       后半段：`CREATE TEMP TABLE campus_cases(ord integer, name text, statement text)`，用例和期望如下（每例开头的数据都用 `pg_temp.seed`；`walk`、`made`、`before_row` 是逐例 DO 块里的变量；时间都写 `date_trunc('second',now())+interval …`）；逐例执行、ZX001 回滚和汇总照抄 REGRESSION_B 第 151–182 行，表名改成 campus_results，每例之前删 campus 的 sync_state 行和 campus 行，逐例 NOTICE 写 `CAMPUS_CASE|%|pass=%|%`，汇总写 `CAMPUS_TOTAL|cases=%|pass=%|fail=%`，有失败就 RAISE：
       1. claim-order-lease：seed 1；2 改 unavailable/2；3 改 hidden/admin；4 用 `now()-interval '2 hours'` 到 `now()-interval '1 minute'`；5 的 last_checked_at 改 `now()-interval '6 hours 1 second'`；6 改 `now()-interval '6 hours'`。`pg_temp.claim(2)||'|'||pg_temp.claim(2)||'|'||pg_temp.claim(2)` 是 `3715/90000001,3715/90000002|3715/90000005|`。
       2. not-found-walk：同第 3 项子用例 3，`walk` 是 `visible:1,visible:1,unavailable:2,unavailable:2`，最后一次返回 `unavailable:2:false`。
       3. hidden-not-found：hidden/admin、missing_checks 1、missing_since `now()-interval '13 hours'`，not_found 后是 `hidden:admin:2`。
       4. error-only-checked：error 前后 `to_jsonb(e)-'last_checked_at'-'updated_at'` 相等，`last_checked_at=now()` 为 true。
       5. ok-revives：unavailable/2 和 hidden 两行各做一次 ok（开始 +4 天），状态 `visible:0,hidden:0`；第一行 `title_en|location|organizer_name|missing_since 为空|last_seen_at=now()` 是 `Synthetic refreshed gathering|Synthetic second hall|Synthetic calendar|true|true`。
       6. series-rolls：seed(1, -1 天, +2 天, 3)，ok 的开始是 `date_trunc('second',now())`、结束不变、`'{"occurrence_count":3}'`，结果 `true:true:none:2`（开始虽在 48 小时内，顺延不打 near_start 标记）。
       7. real-move-near-start：seed 开始 +5 天，ok 改到 +1 天，`previous_starts_at = 原开始` 为 true、review_flag 是 source_time_changed_near_start。
       8. refused-place：unavailable/2 的行，ok 的地点是 `campuscheckblockedmarker`，返回 `unavailable:2:true`，地点仍是 `Synthetic public hall`、missing_since 非空。
       9. invalid-input：用 `pg_temp.error(format(...))` 以 supabase_admin 依次试 ok 带多一个 organizer_name、outcome 'gone'、error 带 row、不存在的 id（`pg_temp.id(99)`）、`claim_campus_event_checks(3)`，结果是 `22023,22023,22023,22023,22023`。
       10. detail-line：四行分别是 visible、hidden、unavailable/2、181 天前结束，都设 `last_seen_at=now()`；`pg_temp.read(1..4)` 和 `pg_temp.read(99)` 是 `true,null,null,null,null`。
       11. function-contract：三个函数 `prosecdef AND NOT proisstrict` 的个数是 3；`has_function_privilege` 为真的（角色:函数）恰好是 `anon:read,authenticated:read,service_role:apply,service_role:claim`（read 是 checked_at）。
       pg_temp 助手在切到 service_role 或 anon 之前就算好 id，切换之后不再调任何 pg_temp 函数；被拒的调用不在 SET ROLE 下去调没有 EXECUTE 的函数（STATUS 阻塞第 19 条：本地镜像上这样调会让后端 SIGSEGV），拒绝只从目录核。supervisor 把整份 REGRESSION_C 换成 fixture 的替身屏蔽词，在普通 PostgreSQL 上跑过 11/11；supabase 镜像上的结论看第 10 项 c。
     - 第 3 项 node 测试里的用例「the campus preflight and verification hold on stock PostgreSQL」测两份只读文件（用 `ops` 去掉 psql 指令行、`refusal` 取首错）：PRECHECK_C 在 `startEventSyncDatabase()` 上得 `community_campus_checks_precheck_function:public.apply_caaci_event_snapshot(boolean,jsonb):a7cb04d8c754da448cd570ca6768964f`，在 `startEventSyncCapDatabase()` 上得 'passed'，在 C 之后得 `community_campus_checks_precheck_already_applied`；VERIFY_C 在 C 之后得 'passed'；把 VERIFY_C 文本里 `'fcbfeb9588d7afb7bb322e69d9d70077'` 换成 `…078'` 得 `community_campus_checks_function_body:public.claim_campus_event_checks(integer):fcbfeb9588d7afb7bb322e69d9d70077`；四个库内负对照各做、各恢复、恢复后再得 'passed'：`GRANT EXECUTE ON FUNCTION public.claim_campus_event_checks(integer) TO anon` → `community_campus_checks_function_grants:public.claim_campus_event_checks(integer):anon,service_role`；`ALTER FUNCTION public.community_campus_event_checked_at(uuid) VOLATILE` → `community_campus_checks_function_attributes:public.community_campus_event_checked_at(uuid)`；`ALTER FUNCTION public.claim_campus_event_checks(integer) PARALLEL SAFE`（恢复用 `PARALLEL UNSAFE`）→ `community_campus_checks_function_attributes:public.claim_campus_event_checks(integer)`；`ALTER FUNCTION public.apply_campus_event_check(uuid,text,jsonb) RENAME TO apply_campus_event_check_moved` → `community_campus_checks_function_missing:public.apply_campus_event_check(uuid,text,jsonb)`。普通 PostgreSQL 上 VERIFY_20261122035253 本来就会报 update_updated_at 的授权（D-60 第 3 项 b），所以 node 测试只跑 C 自己的两份文件；那三份旧 VERIFY 的结论只看第 10 项 c 的 L-SQL。
     - 变异：两份只读文件的负对照就是上面那条用例；REGRESSION_C 的变异轮见第 10 项 c。
     - 完成线：随 k2 提交；node 测试 12 条全绿；第 10 项 c 的 L-SQL、回放后对照和负对照按期望；然后照第 10 项 c 冻结 C。仍开着：C 应用到托管库（FINAL ④）。
  5. **学校刷新 worker，默认关（同一分支，提交 k4）。** 开关 `COMMUNITY_SYNC_CAMPUS_EVENTS` 只认 '1'，本批不设；没设时不请求、不调任何学校 RPC，background-jobs 响应的键不变。白名单 `CAMPUS_CALENDARS` 保持 []，api/_community-events.test.mjs 第 89 行的 `assert.deepEqual(CAMPUS_CALENDARS, [])` 不动；测试只经 `calendars` 参数注入白名单，不逐字断言源码。所有测试真实 fetch 0 次。不新建 api/_*.js：新代码放进 api/_community-events-sync.js，它和 _campus-ics.js、_campus-time.js 已在 api/_test-module-loader.mjs 第 7 行的 SHARED_MODULES 里；api/ 下 24 个函数入口和 vercel.json 不动，不加 cron。
     - api/_community-events-sync.js 第 2 行 `import { normalizeCaaciEvents } from './_community-events.js'` 换成下面两行，第 1 行不动：
       ```js
       import { parseCampusIcs } from './_campus-ics.js'
       import { CAMPUS_CALENDARS, normalizeCaaciEvents, normalizeCampusEvent } from './_community-events.js'
       ```
       文件末尾（第 136 行之后）追加下面这段。第 1–136 行的其余部分（syncCaaciEvents、stepTimeout、httpFailureCode、failureCode、rpcFailureCode）一个字节不改，`git diff a60aa563 -- api/_community-events-sync.js` 只有第 2 行那一处删除：
       ```js
       export const CAMPUS_CHECKS_PER_RUN = 2
       // Strictly below the shortest gap between two cron ticks (about 50 seconds), so every tick may check.
       export const CAMPUS_CHECK_CLAIM_INTERVAL_SECONDS = 30
       const CAMPUS_KEY = /^([0-9]{1,6})\/([0-9]{1,12})$/
       const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
       // The only columns a refresh may change (apply_campus_event_check refuses any other key).
       const CAMPUS_ROW_KEYS = ['all_day', 'content_hash', 'ends_at', 'location', 'occurrence_count',
         'review_flag', 'source_updated_at', 'starts_at', 'title_en']

       // Mode A: one event's own ICS. Nothing is requested for a calendar outside the allowlist.
       export async function fetchCampusEvent(fetch, sourceKey, timeoutMs, now, calendars = CAMPUS_CALENDARS) {
         if (!calendars.length) return { error: 'campus_calendar_not_allowed' }
         const key = CAMPUS_KEY.exec(typeof sourceKey === 'string' ? sourceKey : '')
         if (!key) return { error: 'bad_ics' }
         const [, calendarId, eventId] = key
         if (!calendars.some(calendar => String(calendar.id) === calendarId)) return { error: 'campus_calendar_not_allowed' }
         try {
           const response = await fetchBounded(fetch,
             `https://calendars.illinois.edu/icalGmail/${calendarId}/${eventId}.ics?hourOffset=0&timeZone=America%2FChicago`, {
               method: 'GET',
               headers: { accept: 'text/calendar', 'user-agent': 'CornfieldSync/1 (+https://www.illinimarket.com)' },
               redirect: 'manual',
             }, { timeoutMs, maxBytes: MAX_BYTES })
           if (response.status === 404) return { not_found: true }
           if (!response.ok) return { error: httpFailureCode(response.status, response.headers) }
           const parsed = await parseCampusIcs(await response.text(), { now, event_id: eventId })
           if (parsed.error) return parsed
           if (parsed.rows.length !== 1) return { error: 'bad_ics' }
           const card = normalizeCampusEvent({ ...parsed.rows[0], calendar_id: calendarId }, calendars)
           if (card.error) return card
           return { row: Object.fromEntries(CAMPUS_ROW_KEYS.map(name => [name, card[name]])) }
         } catch (error) {
           return { error: failureCode(error) }
         }
       }

       function campusApplied(value) {
         return Boolean(value) && typeof value === 'object'
           && Object.keys(value).sort().join() === 'availability,missing_checks,rejected'
           && ['visible', 'unavailable', 'hidden'].includes(value.availability)
           && Number.isInteger(value.missing_checks) && value.missing_checks >= 0 && value.missing_checks <= 2
           && typeof value.rejected === 'boolean'
       }

       export async function syncCampusEvents({ deadline, call, fetch, calendars = CAMPUS_CALENDARS }) {
         if (process.env.COMMUNITY_SYNC_CAMPUS_EVENTS !== '1') return null
         let claimed
         try {
           claimed = await call('claim_community_event_sync', {
             source_in: 'campus', interval_in: CAMPUS_CHECK_CLAIM_INTERVAL_SECONDS + ' seconds',
           }, stepTimeout(deadline))
         } catch (error) {
           return failed(error instanceof SyncDeadlineError ? 'deadline' : 'claim_failed')
         }
         if (claimed !== true) return claimed === false
           ? { outcome: 'not_due', code: null, rejected: 0 } : failed('claim_failed')

         let result
         let step = 'checks'
         try {
           const rows = await call('claim_campus_event_checks', { limit_in: CAMPUS_CHECKS_PER_RUN }, stepTimeout(deadline))
           if (!Array.isArray(rows) || rows.length > CAMPUS_CHECKS_PER_RUN
               || !rows.every(row => row && UUID.test(row.id) && CAMPUS_KEY.test(row.source_key))) result = failed('checks_result_invalid')
           else {
             let code = null
             let rejected = 0
             step = 'apply'
             for (const row of rows) {
               const checked = await fetchCampusEvent(fetch, row.source_key, stepTimeout(deadline), new Date(Date.now()).toISOString(), calendars)
               const outcome = checked.row ? 'ok' : checked.not_found ? 'not_found' : 'error'
               const applied = await call('apply_campus_event_check', {
                 event_id_in: row.id, outcome_in: outcome, row_in: checked.row ?? null,
               }, stepTimeout(deadline))
               if (!campusApplied(applied)) { result = failed('apply_result_invalid', rejected); break }
               if (applied.rejected) { rejected++; code ??= 'rows_rejected' }
               if (checked.error) code ??= checked.error
               // A 503 asks us to stop; the rows not requested keep their six-hour lease.
               if (checked.error === 'http_503') break
             }
             result ??= { outcome: code ? 'partial' : 'ok', code, rejected }
           }
         } catch (error) {
           result = failed(rpcFailureCode(step, error))
         }
         if (result.code === 'deadline') {
           console.error('[community-events-sync] campus finish skipped', { code: 'deadline' })
           return result
         }
         try {
           const finished = await call('finish_community_event_sync', {
             source_in: 'campus', outcome_in: result.outcome, error_code_in: result.code,
           }, stepTimeout(deadline))
           if (finished !== true) console.error('[community-events-sync] campus finish not recorded', { code: 'unexpected_failure' })
         } catch (error) {
           const code = rpcFailureCode('finish', error)
           if (error instanceof SyncDeadlineError) result = failed('deadline', result.rejected)
           console.error('[community-events-sync] campus finish not recorded', { code })
         }
         return result
       }
       ```
       要点：白名单在发任何请求之前检查（空白名单在读入参之前就拒，照 parseCampusEventLink 第 134–135 行）；请求固定为单条 ICS，请求头只有 accept 和 user-agent，不带 Authorization 或 Cookie，`redirect: 'manual'`，上限 256 KB，超时照 stepTimeout；normalizeCampusEvent 返回整张卡片（api/_community-events.js 第 154–160 行），只投影 CAMPUS_ROW_KEYS 那九列；404 是 not_found，其余非 2xx 用 httpFailureCode 分类，503 写完这一行就停，没请求的行靠领取时写的 6 小时租约；空 VCALENDAR 得 bad_ics，按 error 只写 last_checked_at（ENGINEERING §13 缺口 8，第 9 项 f 写明这类行撤不下来）；claim_campus_event_checks 失败记 `checks_*`，apply 失败记 `apply_*`；deadline 不调 finish，规则照 CAACI 第 121–124 行；函数永不向外抛。
     - api/background-jobs.js 四处，其余不动：
       - 第 8 行改成 `import { syncCaaciEvents, syncCampusEvents } from './_community-events-sync.js'`；
       - 第 188 行 `  let communitySync = null` 之后加一行 `  let campusSync = null`；
       - 第 276 行（CAACI 块的 `}`）之后、第 277 行 purge 之前加：
         ```js
             if (process.env.COMMUNITY_SYNC_CAMPUS_EVENTS === '1') {
               if (deadline - Date.now() > 12_000) {
                 campusSync = await syncCampusEvents({ deadline, call, fetch })
                 counts.community_campus_checks = campusSync.outcome
               } else counts.community_campus_checks = 'skipped_budget'
             }
         ```
       - 第 294 行（CAACI 的 Sentry 块的 `}`）之后加：
         ```js
             if (campusSync && (campusSync.outcome === 'failed' || campusSync.outcome === 'partial' || campusSync.rejected > 0)) {
               await reportToSentry('api/background-jobs', 'community campus checks need attention', {
                 outcome: campusSync.outcome, code: campusSync.code, rejected: campusSync.rejected,
               })
             }
         ```
       预算：整次运行 25 秒（第 22 行），学校块排在 CAACI 之后、purge 之前，自己再判一次剩余 >12 秒；每一步照 stepTimeout 给 purge 和 status 留 5 秒。
     - 测试一：新文件 api/_community-campus-checks.test.mjs（只测模块，7 条，计入 TEST）。文件头照 api/_community-events-sync.test.mjs 第 1–20 行：先把 globalThis.fetch 换成数次数、抛错的替身再 `await import('./_community-events-sync.js')`，after 里断言真实 fetch 0 次；afterEach 恢复 COMMUNITY_SYNC_CAMPUS_EVENTS、Date.now、console.error。助手 `run(options)`：开关默认 '1'（`Object.hasOwn(options, 'flag')` 时照给的值，undefined 就删掉）；没给 `clock` 时 `Date.now = () => Date.parse('2026-11-13T18:00:00Z')`；`call(name, args, timeoutMs)` 记下每次调用，`options.onCall?.(name)`，`throwOn` 等于 name 时抛 `options.error`，否则按名字返回：claim_community_event_sync → `options.claim ?? true`，claim_campus_event_checks → `Object.hasOwn(options, 'rows') ? options.rows : [ROWS[0]]`，apply_campus_event_check → `Object.hasOwn(options, 'applied') ? options.applied : { availability: 'visible', missing_checks: 0, rejected: false }`，finish → `options.finish ?? true`，其他名字抛错（null 必须能原样传进去，所以不用 `??`）；注入的 fetch 记下 `{ url: String(url), init }`，`options.respond?.(url, 次数)` 不给时回 200、text/calendar、campus-sample.ics 原文；calendars 默认 `[{ id: '3715', name_en: 'Synthetic calendar' }]`，`Object.hasOwn(options, 'calendars')` 时照给的值；deadline 默认 `Date.now() + 25_000`。`ROWS` 是 `{ id: 'caac1127-2026-4000-8000-000000000001', source_key: '3715/90000001' }` 和 `…-000000000002`、`'3715/90000003'`。七条：
       1. 「only the exact campus flag starts a campus check」：开关 undefined、''、'0'、'true'、'1 ' 时结果都是 null，调用和请求都是 0 次。
       2. 「the campus gate reuses the source claim and its interval constant」：`CAMPUS_CHECKS_PER_RUN` 是 2，`CAMPUS_CHECK_CLAIM_INTERVAL_SECONDS` 是 30；claim 回 false 得 `{ outcome: 'not_due', code: null, rejected: 0 }`，调用只有 `['claim_community_event_sync', { source_in: 'campus', interval_in: '30 seconds' }]`，请求 0；claim 抛 `provider_status_404` 得 `failed/claim_failed`，只调了 claim；rows 为 [] 得 `ok/null/0`，claim_campus_event_checks 的参数是 `{ limit_in: 2 }`，finish 是 `{ source_in: 'campus', outcome_in: 'ok', error_code_in: null }`；rows 为 [] 且 finish 回 false 时结果仍是 ok/null/0，日志恰好是 `[['[community-events-sync] campus finish not recorded', { code: 'unexpected_failure' }]]`。
       3. 「the production allowlist requests nothing and records every claimed row as an error」：calendars `[]`、rows 两行 → 请求 0，两次 apply 都是 `{ event_id_in, outcome_in: 'error', row_in: null }`，结果和 finish 都是 partial/campus_calendar_not_allowed；calendars 只有日历 7 时同样请求 0、apply 是 error。
       4. 「one fixed, unauthenticated, bounded request per row and only nine columns cross」：请求 1 次，URL 逐字是 `https://calendars.illinois.edu/icalGmail/3715/90000001.ics?hourOffset=0&timeZone=America%2FChicago`，method GET，redirect manual，`Object.keys(init.headers).sort()` 是 `['accept', 'user-agent']`，accept 是 text/calendar，user-agent 逐字同 CAACI；apply 的 outcome_in 是 ok，`Object.keys(row_in).sort()` 是那九个键，title_en 是 'Synthetic campus gathering'，starts_at 是 '2026-11-20T17:30:00.000Z'，content_hash 是 64 位十六进制；`JSON.stringify(apply 参数)` 里没有 'organizer@example.test'、'Synthetic description.'、'key=synthetic'、'allowed_link_hosts'、'comment_count'、'organizer_name'；结果 ok/null/0。
       5. 「a 404 is not_found, a 503 stops the run and a mismatched UID is an error」：404 text/html（campus-404.html）→ apply 是 not_found、row_in null，结果 ok/null/0；两行、首个请求 503 → 请求 1 次、apply 1 次（error），结果 partial/http_503；只领到 `3715/90000003` 而回的是 sample（UID 90000001）→ apply 是 error，结果 partial/campus_uid_mismatch。
       6. 「rejected rows, bad results and failed calls finish with stable codes」：apply 回 rejected:true → partial/rows_rejected/1；rows 是 null、{}、id 不是 uuid、source_key 是 '3715/x'、三行 → 都是 failed/checks_result_invalid 且请求 0；apply 回 null、{}、availability 'gone'、missing_checks 3、多一个键 → 都是 failed/apply_result_invalid；claim_campus_event_checks 抛 `provider_status_404` → checks_http_404，抛 `provider_timeout` → checks_timeout，抛非 Error 的 `{ message: 'provider_status_503' }` → checks_failed，apply 抛 `provider_status_400` → apply_http_400，抛 `provider_malformed` → apply_failed；这五种 finish 都是 failed 加同一个码，日志为空。
       7. 「every campus step gets its own budget and a late run skips finish」：`t.mock.method(globalThis, 'setTimeout', …)` 记下每次的时长；clock 自己控制，每次 call 让 now += 2000、每次请求让 now += 1000，rows 两行。deadline = now + 14_000：调用和超时依次是 claim 5000、claim_campus_event_checks 5000、apply 4000、apply 1000，请求的超时依次是 5000、2000，finish 因预算不足没调，结果 failed/deadline/0，日志恰好是 `[['[community-events-sync] campus finish not recorded', { code: 'deadline' }]]`。deadline = now + 11_000：只调了 claim、claim_campus_event_checks、apply，结果 failed/deadline/0，日志恰好是 `[['[community-events-sync] campus finish skipped', { code: 'deadline' }]]`。
       逐条的变异（每个临时改模块、照第 10 项 a 单跑这个文件和 worker 测试、跑完恢复并核 sha256）：模块的开关判断改成 `!process.env.COMMUNITY_SYNC_CAMPUS_EVENTS` → 1 红；删掉 `if (claimed !== true) return …` 那两行 → 2 红；删掉 `if (finished !== true) console.error(…)` 那一行 → 2 红；把两处白名单检查挪到 fetchBounded 之后 → 3 红；请求头加 `cookie: 'x'` → 4 红；`return { row: card }` 代替投影 → 4 红；删掉 404 分支 → 5 红；删掉 503 的 break → 5 红；调 parseCampusIcs 时不传 event_id → 5 红；去掉 `rows.length > CAMPUS_CHECKS_PER_RUN` → 6 红；fetchCampusEvent 的超时写死 5000 → 7 红。
     - 测试二：api/_community-events-sync-worker.test.mjs 改测试辅助、加 3 条（计入 TEST）。辅助的五处改动（不改任何断言）：第 9 行 keys 末尾加 `'COMMUNITY_SYNC_CAMPUS_EVENTS'`（不加的话环境里残留的值会改结果）；第 37 行之后加 `  if (options.campusFlag !== undefined) process.env.COMMUNITY_SYNC_CAMPUS_EVENTS = options.campusFlag`；第 54 行之前加 `    if (url.hostname === 'calendars.illinois.edu') return new Response('', { status: 404 })`（没有这一行，学校请求会被第 54 行的抛错盖住）；第 60 行换成下面这几行（CAACI 的行为不变，另加两个学校 RPC 分支）；第 85 行的正则 `/community_event|caaci_event/` 换成 `/community_event|caaci_event|campus_event/`（不换的话 claim_campus_event_checks、apply_campus_event_check 都看不见，「学校 RPC 0 次」会假绿）：
       ```js
             case 'claim_community_event_sync':
               if (body.source_in === 'campus') return json(options.campusClaim ?? true)
               options.onClaim?.(); return json(options.claim ?? true)
             case 'claim_campus_event_checks': return json(options.campusRows ?? [])
             case 'apply_campus_event_check':
               if (options.campusApplyStatus !== undefined) return new Response('{"message":"Synthetic database detail"}', {
                 status: options.campusApplyStatus, headers: { 'content-type': 'application/json' },
               })
               return json({ availability: 'visible', missing_checks: 0, rejected: false })
       ```
       三条新用例（campusRows 用上面 ROWS 那两行）：
       1. 「only the exact campus flag adds a response field or any campus request」：CAACI 开关不设、campusFlag 是 undefined、''、'0'、'true'、'1 ' 时，状态 200，`Object.keys(body).sort()` 等于 baselineKeys，syncCalls 为 []，对 calendars.illinois.edu 的请求 0 次，Sentry 0 条；campusFlag '1'、campusClaim false 时 `body.community_campus_checks` 是 not_due，syncCalls 只有 claim_community_event_sync。
       2. 「campus checks run after CAACI and before cleanup, and only with more than twelve seconds left」：两个开关都是 '1' 时 syncCalls 依次是 claim_community_event_sync、apply_caaci_event_snapshot、finish_community_event_sync、claim_community_event_sync、claim_campus_event_checks、finish_community_event_sync，最后两个 RPC 是 purge 和 status，最后一次 finish 的 body 是 `{ source_in: 'campus', outcome_in: 'ok', error_code_in: null }`，Sentry 0 条；只开学校开关、照 :165–177 的写法让剩余时间是 12_000 和 11_999 时，`community_campus_checks` 都是 skipped_budget、syncCalls 为 []、最后两个 RPC 仍是 purge 和 status。
       3. 「the default allowlist requests nothing; partial and failed campus checks report once」：campusFlag '1'、campusRows 两行：学校请求 0 次，`community_campus_checks` 是 partial，两次 apply 的 body 都是 error、row_in null，Sentry 恰好 1 条，message 是 `community campus checks need attention`，extra 是 `{ outcome: 'partial', code: 'campus_calendar_not_allowed', rejected: 0 }`；再加 `campusApplyStatus: 503`：状态 200，`failed`，Sentry 1 条、extra 是 `{ outcome: 'failed', code: 'apply_http_503', rejected: 0 }`，日志和 Sentry 里都没有 'Synthetic database detail'，Sentry 在 background_job_status 之后；再换成 `emptyFinish: true`（第 69 行已有的选项，学校的 finish 回空正文）：状态 200，`community_campus_checks` 仍是 partial，日志里恰好一条 `[community-events-sync] campus finish not recorded`，Sentry 恰好 1 条。
       变异：background-jobs 的判断改成 `Boolean(process.env.COMMUNITY_SYNC_CAMPUS_EVENTS)` → 1 红（'true' 那档模块返回 null，读 campusSync.outcome 抛错，worker 返回 503）；学校块的阈值 12_000 改 10_000 → 2 红；学校块挪到 purge 之后 → 2 红；删掉学校的 Sentry 块 → 3 红。原有 9 条照旧全绿。
     - 测试三：scripts/community-campus-checks.test.mjs 第 2 行改成 `import test, { after } from 'node:test'`、加 `import { readFileSync } from 'node:fs'`，再把下面前五行（fetch 守卫和 `syncCampusEvents` 的导入）放在 import 之后、其余那条用例放在文件末尾（真模块、真迁移，fixture 的单条 ICS 只把日期挪到三天后；结果 ok、请求 1 次、行被刷新、sync_state 的 campus 行 `ok:true`）：
       ```js
       const originalFetch = globalThis.fetch
       let realFetchCalls = 0
       globalThis.fetch = () => { realFetchCalls++; throw new Error('Real network is forbidden') }
       const { syncCampusEvents } = await import('../api/_community-events-sync.js')
       after(() => { globalThis.fetch = originalFetch; assert.equal(realFetchCalls, 0) })

       test('the real campus projection is accepted by the real service RPCs', { skip: SKIP }, async () => {
         const previous = process.env.COMMUNITY_SYNC_CAMPUS_EVENTS
         process.env.COMMUNITY_SYNC_CAMPUS_EVENTS = '1'
         const db = startCampusChecksDatabase()
         try {
           reset(db)
           seed(db, 1)
           // The fixture's only event, moved three days ahead; nothing else in it changes.
           const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10).replaceAll('-', '')
           const ics = readFileSync(new URL('../api/__fixtures__/community-events/campus-sample.ics', import.meta.url), 'utf8')
             .replaceAll('20261120T', day + 'T')
           const literal = value => value === null ? 'NULL' : "'" + String(value).replaceAll("'", "''") + "'"
           let requests = 0
           const result = await syncCampusEvents({
             deadline: Date.now() + 20_000,
             calendars: [{ id: '3715', name_en: 'Synthetic calendar' }],
             fetch: async () => { requests++; return new Response(ics, { headers: { 'content-type': 'text/calendar' } }) },
             call: async (name, args) => {
               let expression
               switch (name) {
                 case 'claim_community_event_sync':
                   expression = `public.claim_community_event_sync(${literal(args.source_in)}, ${literal(args.interval_in)}::interval)`
                   break
                 case 'claim_campus_event_checks':
                   expression = `public.claim_campus_event_checks(${Number(args.limit_in)})`
                   break
                 case 'apply_campus_event_check':
                   expression = `public.apply_campus_event_check(${literal(args.event_id_in)}::uuid, ${literal(args.outcome_in)}, `
                     + (args.row_in === null ? 'NULL' : literal(JSON.stringify(args.row_in)) + '::jsonb') + ')'
                   break
                 case 'finish_community_event_sync':
                   expression = `public.finish_community_event_sync(${literal(args.source_in)}, ${literal(args.outcome_in)}, ${literal(args.error_code_in)})`
                   break
                 default: throw new Error('Unexpected local RPC')
               }
               try {
                 return JSON.parse(db.as('SELECT to_jsonb(' + expression + ')', 'service_role'))
               } catch {
                 throw new Error('provider_status_400')
               }
             },
           })
           assert.deepEqual(result, { outcome: 'ok', code: null, rejected: 0 })
           assert.equal(requests, 1)
           assert.equal(state(db, 1, "title_en||'|'||location||'|'||missing_checks||'|'||(last_seen_at IS NOT NULL)::text||'|'||length(content_hash)"),
             'Synthetic campus gathering|Synthetic public hall|0|true|64')
           assert.equal(db.sql("SELECT last_outcome || ':' || (last_success_at IS NOT NULL)::text FROM public.community_event_sync_state WHERE source = 'campus'"), 'ok:true')
         } finally {
           db.stop()
           if (previous === undefined) delete process.env.COMMUNITY_SYNC_CAMPUS_EVENTS
           else process.env.COMMUNITY_SYNC_CAMPUS_EVENTS = previous
         }
       })
       ```
       变异：CAMPUS_ROW_KEYS 加一个 `'organizer_name'` → 这条红（apply 报 22023，call 抛 provider_status_400，结果 apply_http_400）。这是投影九列和 C 的入参校验对得上的唯一证明。
     - 加了 import 以后，经 inlineSharedApiImports 加载 handler 的 31 个套件都要在全量 TEST 里跑过（第 10 项 b）。
     - 完成线：k4 提交，三组测试和十六个变异按期望；`git diff a60aa563 -- vercel.json` 为空，`git diff --name-status a60aa563 -- api | grep -v '^M'` 只有 `A	api/_community-campus-checks.test.mjs`。仍开着：开关和白名单（D-33）归 Eric；真实请求本批 0 次。
  6. **发布清单测试拆段、C 的发布节、迁移计数、根 RUNBOOK 和 ENV_CHECKLIST（同一分支；a 是 k1，b、c 随 k2，d–g 是 k3）。**
     - a. k1（在 C 之前，所以本身是绿的）：scripts/community-release-checklist-boundary.test.mjs 整个换成下面这份。原来第 24 行把所有晚于 20261114015420 的迁移都当成「Community P3+P4 release」的待发布项，C 一落盘它就红；顺手把 C 塞进那张表能让它变绿，但会把已经做完的发布记错。新写法：P3+P4 节钉死为五个已应用的文件；比 `RELEASED_THROUGH = '20261125004742'` 新的迁移必须出现在新节 `### Community campus checks release`，新节也有三张表；两节都解析第三张步骤表（每条迁移 PRECHECK → APPLY → VERIFY，再接各自的重跑）、每步的 NOTICE、正文的顺序句和被取代 VERIFY 的首错（写成显式的 (after, verified) 对子，C 没有取代任何 VERIFY，所以是 []）；cells() 只按没转义的 `|` 切分，NOTICE 单元格里的 `\|` 才不会被切坏；取节时遇到下一个 `##` 或 `###` 就停（新节排在一个 `##` 之前）。原测试第 13 行那个标题字符串不改。
       ```js
       import assert from 'node:assert/strict'
       import { createHash } from 'node:crypto'
       import { readFile, readdir } from 'node:fs/promises'
       import test from 'node:test'

       const root = new URL('../', import.meta.url)
       const sha256 = value => createHash('sha256').update(value).digest('hex')
       // A NOTICE cell escapes its pipe; split only on unescaped pipes.
       const cells = line => line.trim().split(/(?<!\\)\|/).slice(1, -1)
         .map(cell => cell.trim().replace(/^`(.*)`$/, '$1').replaceAll('\\|', '|'))
       // Applied to staging and production on 2026-11-26 (D-61 item 0). A later
       // release section takes every migration after this one.
       const RELEASED_THROUGH = '20261125004742'
       const RELEASED = [
         '20261120100354_community_watch_save_activity.sql',
         '20261120122054_community_events.sql',
         '20261122035253_community_member_events.sql',
         '20261123201501_community_event_sync.sql',
         '20261125004742_community_event_sync_cap.sql',
       ]
       const MEMBER = 'VERIFY_20261122035253_community_member_events.sql'
       const REPLY = 'VERIFY_reply_notice_switch.sql'

       function sectionOf(source, heading) {
         const start = source.indexOf(heading + '\n')
         return start < 0 ? null : source.slice(start + heading.length + 1).split(/\n#{2,3} /)[0]
       }

       async function migrationFiles() {
         return (await readdir(new URL('supabase/migrations/', root))).filter(file => /^\d{14}_.+\.sql$/.test(file)).sort()
       }

       // One release section: its bytes, directive and step tables, the stated order
       // and the first errors of the VERIFY files it supersedes.
       async function checkRelease(source, { heading, files, rechecks, suffix, firstErrors, deep = true }) {
         const section = sectionOf(source, heading)
         assert.ok(section !== null, heading + ' must exist and list ' + files.join(', '))
         const tables = section.split(/\n\s*\n/).filter(block => block.startsWith('|'))
         assert.ok(tables.length >= (deep ? 3 : 2), heading + ': bytes, directives and steps must be tabulated')
         const migrationLines = tables[0].split('\n')
         assert.deepEqual(cells(migrationLines[0]),
           ['Migration file', 'File SHA-256', 'BEGIN line', 'COMMIT line', 'Sent SQL SHA-256'])
         const migrations = migrationLines.slice(2).map(cells)
         assert.deepEqual(migrations.map(row => row[0]), files, heading + ': every migration, once, in timestamp order')
         for (let index = 1; index < files.length; index++) {
           assert.ok(files[index - 1].slice(0, 14) < files[index].slice(0, 14), heading + ': migration timestamps must increase strictly')
         }
         for (const row of migrations) {
           assert.equal(row.length, 5)
           const [file, expectedHash, expectedBegin, expectedCommit, expectedPayloadHash] = row
           const bytes = await readFile(new URL('supabase/migrations/' + file, root))
           assert.equal(sha256(bytes), expectedHash, file + ': file hash')
           const lines = bytes.toString('utf8').split('\n')
           const begin = lines.flatMap((line, index) => line === 'BEGIN;' ? [index + 1] : [])
           const commit = lines.flatMap((line, index) => line === 'COMMIT;' ? [index + 1] : [])
           assert.equal(begin.length, 1, file + ': exactly one top-level BEGIN')
           assert.equal(commit.length, 1, file + ': exactly one top-level COMMIT')
           assert.equal(String(begin[0]), expectedBegin, file + ': BEGIN line')
           assert.equal(String(commit[0]), expectedCommit, file + ': COMMIT line')
           const payload = lines.filter((_, index) => index + 1 !== begin[0] && index + 1 !== commit[0]).join('\n')
           assert.equal(sha256(payload), expectedPayloadHash, file + ': sent SQL hash')
         }

         const operationLines = tables[1].split('\n')
         assert.deepEqual(cells(operationLines[0]), ['PRECHECK or VERIFY file', 'Remove line'])
         const operations = operationLines.slice(2).map(cells)
         const own = files.flatMap(file => ['PRECHECK_' + file, 'VERIFY_' + file])
         assert.deepEqual(operations.map(row => row[0]), own.concat(rechecks.filter(file => !own.includes(file))),
           heading + ': every migration needs its own PRECHECK and VERIFY, followed by the rechecks')
         for (const row of operations) {
           assert.equal(row.length, 2)
           const [file, position] = row
           const lines = (await readFile(new URL('supabase/_ops/' + file, root), 'utf8')).split('\n')
           const directives = lines.flatMap((line, index) => line === '\\set ON_ERROR_STOP on' ? [index + 1] : [])
           assert.equal(directives.length, 1, file + ': exactly one client directive')
           assert.equal(String(directives[0]), position, file + ': directive line')
           assert.equal(lines[Number(position) - 1], '\\set ON_ERROR_STOP on', file)
         }
         if (!deep) return

         const stepLines = tables[2].split('\n')
         assert.deepEqual(cells(stepLines[0]), ['Step', 'Operation', 'File', 'Expected NOTICE'])
         const steps = stepLines.slice(2).map(cells)
         assert.deepEqual(steps.map(row => row[0]), steps.map((_, index) => String(index + 1)), heading + ': steps are numbered 1..N')
         assert.deepEqual(steps.map(row => [row[1], row[2]]), files
           .flatMap(file => [['PRECHECK', 'PRECHECK_' + file], ['APPLY', file], ['VERIFY', 'VERIFY_' + file]])
           .concat(rechecks.map(file => ['VERIFY', file])),
         heading + ': each migration is prechecked, applied and verified in timestamp order, then the rechecks run')
         for (const [, operation, file, notice] of steps) {
           if (operation === 'APPLY') { assert.equal(notice, 'none', file); continue }
           const sql = await readFile(new URL('supabase/_ops/' + file, root), 'utf8')
           const raised = [...sql.matchAll(/RAISE NOTICE '([^']+)'/g)].map(match => match[1].replace('%', 'f'))
           assert.deepEqual(raised, notice === 'none' ? [] : [notice], file + ': expected NOTICE')
         }
         assert.ok(section.replace(/\s+/g, ' ').includes('The order is ' + files.map(file => '`' + file.slice(0, 14) + '`').join(' → ') + suffix),
           heading + ': the prose order names every migration in timestamp order')

         const found = [...section.matchAll(/^- After `?(\d{14}|B)`?, VERIFY_(\d{14}):\n {2}`([^`]+)`\.$/gm)]
         assert.deepEqual(found.map(match => [match[1], match[2]]), firstErrors, heading + ': superseded VERIFY first errors')
         for (const [, after, verified, error] of found) {
           const replacing = after === 'B' ? files.at(-1) : files.find(file => file.startsWith(after))
           const run = files.find(file => file.startsWith(verified))
           const [prefix, signature, md5] = error.split(':')
           const runSql = await readFile(new URL('supabase/_ops/VERIFY_' + run, root), 'utf8')
           const replacingSql = await readFile(new URL('supabase/_ops/VERIFY_' + replacing, root), 'utf8')
           assert.ok(runSql.includes(`RAISE EXCEPTION '${prefix}:`), error + ': prefix raised by the superseded VERIFY')
           assert.ok(runSql.includes(`'${signature}'`), error + ': signature checked by the superseded VERIFY')
           assert.match(md5, /^[0-9a-f]{32}$/)
           assert.ok(replacingSql.includes(`'${md5}'`), error + ': md5 is what the replacing VERIFY pins')
         }
       }

       test('the applied P3+P4 release keeps its five migrations and its hosted SQL bytes', async () => {
         const files = await migrationFiles()
         assert.deepEqual(files.filter(file => file.slice(0, 14) > '20261114015420' && file.slice(0, 14) <= RELEASED_THROUGH), RELEASED,
           'the applied release section is closed; a new migration belongs to a later section')
         await checkRelease(await readFile(new URL('RUNBOOK.md', root), 'utf8'), {
           heading: '### Community P3+P4 release', files: RELEASED, rechecks: [MEMBER, REPLY], suffix: ' (B).',
           firstErrors: [['20261120122054', '20261120100354'], ['20261122035253', '20261120122054'], ['B', '20261123201501']],
         })
       })

       test('every migration after the applied release is in the campus checks release', async () => {
         const pending = (await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH)
         const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
         if (!pending.length) {
           assert.equal(sectionOf(source, '### Community campus checks release'), null, 'no pending migration, no release section')
           return
         }
         await checkRelease(source, {
           heading: '### Community campus checks release', files: pending,
           rechecks: ['VERIFY_20261125004742_community_event_sync_cap.sql', MEMBER, REPLY], suffix: ' (C).', firstErrors: [],
         })
       })
       ```
       k1 上的验证（各自单独做、跑完恢复、核 RUNBOOK.md 和测试文件的 sha256）：原样跑 2 条全绿；对调 P3+P4 步骤表的第 14、15 行 → 第一条红；把 P3+P4 第 728 行首错里的 md5 改一位（只改这一处，第 574 行同样的值不动）→ 第一条红；把第 12 步的 NOTICE 改成 none → 第一条红；R1：放一个未跟踪的 C 副本 `supabase/migrations/20991231000000_probe_c.sql`（内容任意一条现成迁移的副本），只跑这一个测试文件 → 第二条红，报新节必须存在并列出它，跑完删掉、`git status --porcelain` 为空。
     - b. 随 k2：仓库根 RUNBOOK.md 第 766 行（「Checking whether production actually matches the repo」最后一段之后的空行）之后、第 767 行 `## Reply notice switch` 之前，插入新节再加一个空行，`## Reply notice switch` 前面仍是一个空行。这个位置离第 730–736 行、第 938 行和第 956–962 行都远，k3 的改动不会和它相邻。四个占位从文件字节现算（脚本放 $EV，不手抄）：`<C 的 sha256>`、BEGIN、COMMIT 行号和删掉这两行之后发送内容的 sha256；照抄第 3 项的 C 时依次是 37ca561a5cc6cb3919e4c11927bd1bfbbfb5005b8fac29b972c0ede7ef7f1eaf、5、215、dbec0a07fad8488cb3a936167231ec1de6b47ac80b7199e5e4b9cf3f6faa210f。第二、三张表要读 PRECHECK_C、VERIFY_C 的字节，所以它们和 C 在同一个提交里，k2 上整份测试就是绿的。
       ```markdown
       ### Community campus checks release

       Run this sequence once for each database, staging first, then production, after
       the Community P3+P4 release above is complete there. The release owner applies
       the reviewed file; this checklist does not authorize an agent to apply hosted
       migrations or merge the PR. The transport rules of Community P3+P4 release
       apply unchanged: remove only the lines listed below, apply through the
       ledger-aware migrations endpoint under the full filename stem, and send each
       PRECHECK and VERIFY as its own read-only request.

       #### Migration bytes

       | Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
       |---|---|---:|---:|---|
       | `<C>` | `<C 的 sha256>` | <BEGIN 行号> | <COMMIT 行号> | `<发送内容 sha256>` |

       #### SQL client directives

       | PRECHECK or VERIFY file | Remove line |
       |---|---:|
       | `PRECHECK_<C>` | 2 |
       | `VERIFY_<C>` | 3 |
       | `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 |
       | `VERIFY_20261122035253_community_member_events.sql` | 5 |
       | `VERIFY_reply_notice_switch.sql` | 19 |

       #### Application steps

       | Step | Operation | File | Expected NOTICE |
       |---:|---|---|---|
       | 1 | PRECHECK | `PRECHECK_<C>` | none |
       | 2 | APPLY | `<C>` | none |
       | 3 | VERIFY | `VERIFY_<C>` | `community_campus_checks_verified` |
       | 4 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
       | 5 | VERIFY | `VERIFY_20261122035253_community_member_events.sql` | `community_member_events_switch\|enabled=f` |
       | 6 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=f` |

       The order is `<C 时间戳>` (C). Steps 4-6 show that C left the sync functions and
       both switches as they were; both switches must report `enabled=f`. C supersedes
       no VERIFY file. Start a run only at a PRECHECK step, end it only on a VERIFY
       step, and refuse an APPLY whose name the ledger already holds. If an APPLY
       does not return 200 or 201, read the ledger by name before anything else:
       committed, absent, or unknown. Do not set `COMMUNITY_SYNC_CAMPUS_EVENTS` during
       this sequence.

       If the hosted tool does not expose NOTICE, run
       `SELECT singleton, enabled FROM private.community_member_event_config;` after
       step 5 and `SELECT singleton, enabled FROM private.community_reply_notice_config;`
       after step 6; each must return exactly one row with singleton true and enabled
       false.

       Run this sequence on a database only while both switches are off there. If
       either switch has been turned on, do not start it: the release owner first
       revises this section and `scripts/community-release-checklist-boundary.test.mjs`.

       Until a client calls these three functions, merging the campus checks change
       does not require C on either database: with `COMMUNITY_SYNC_CAMPUS_EVENTS`
       unset no deployed code calls them, and the switch stays unset until this
       sequence has passed on production. Until this sequence has passed on a
       database, `scripts/schema-drift-probe.mjs` lists `claim_campus_event_checks`,
       `apply_campus_event_check` and `community_campus_event_checked_at` as missing
       there; that is expected, not drift.
       ```
       新加的 APPLY 那句和后三段是散文：不以 `- After` 开头、不进表；k1 的测试只读表、顺序句和首错，加上它们照旧绿。
       k2 上的变异（各自单独做、恢复、核 sha256）：R2 把 C 那一行也写进 P3+P4 第一张表 → 第一条红；R3 对调新节第 2、3 步 → 第二条红；R4 把新节 Sent SQL SHA-256 改一位 → 第二条红；R5 删新节第 4 步 → 第二条红；R6 放一个未跟踪的、晚于 C 的副本 `20991231000000_probe_later.sql`，只跑这个测试文件 → 第二条红，删掉后恢复绿。
     - c. 随 k2：README.md 第 91 行「仓库当前共有 187 个 migration SQL 文件」的 187 改 188；第 92 行三处改动，其余分项不动：① `20261120100354`、`20261120122054`、`20261122035253`、`20261123201501`、`20261125004742` 这五项括号里的「，尚未应用」都换成「，2026-11-26 已在 staging、生产应用」（第 0 项）；② 「社区标题/板块候选（尚未应用）」换成「社区标题/板块候选（已在 staging、生产应用）」，「（`20261114015420`，尚未应用）」换成「（`20261114015420`，已在 staging、生产应用）」（两条都已在两库应用，材料 STATUS 第 19、256 行；两库的应用日期不同，不写日期）；③ 「1 条 2026-11 CAACI 缺席计数封顶候选（`20261125004742`，2026-11-26 已在 staging、生产应用），以及」改成「1 条 2026-11 CAACI 缺席计数封顶候选（`20261125004742`，2026-11-26 已在 staging、生产应用）、1 条 2026-11 学校活动逐条刷新与详情核对时间候选（`<C 时间戳>`，尚未应用），以及」。没有测试钉这几处措辞（release-migration-count-boundary 只钉总数、「38 条候选」和几个文件名）；scripts/release-migration-count-boundary.test.mjs 第 37 行 `assert.equal(sqlCount, 187)` 的 187 改 188。
     - d. k3，仓库根 RUNBOOK.md 四处（前三处在「Community P3+P4 release」，第四处在「Schema-coupled release order」），原文和新文都照下面逐字。k3 的 d–g 一律按本条引用的原文定位，不按行号：k2 在第 766 行之后插入了新节，第 767 行以后的内容（e、f 引的第 938、956–962、970、972 行）都后移了。改写用一个脚本做（放 $EV），脚本先断言每段原文在文件里恰好出现一次，再替换。
       - 第 638 行之后（第一段之后）空一行加一段：
         ```text
         This sequence was applied in full on staging (2026-11-26 03:17:42-03:17:50Z) and production (04:43:20-04:43:28Z). Do not run it again on either database.
         ```
       - 第 686 行这一句：
         ```text
         Every step must succeed with the NOTICE below; `none` means no NOTICE.
         ```
         换成（同一段第 687–689 行不动）：
         ```text
         Each PRECHECK and VERIFY raises an exception at its first failed check, so a run that ends without an error has passed. VERIFY_20261120100354 and VERIFY_20261122035253 print their switch NOTICE before their last checks, so a NOTICE alone is not success. The hosted query endpoint returns rows, not NOTICEs: through it, a step passes when the response is HTTP 200 or 201 with an empty JSON array, and fails on any other response. Before sending a PRECHECK or VERIFY, check that it contains `SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. `none` below means the file emits no NOTICE.
         ```
       - 第 714–716 行里这一句（从第 714 行的 `If` 起，到第 716 行行尾的 `enabled=false.` 止，含中间两个换行；第 714 行开头的 `success gate. ` 和第 716 行末的换行保留）：
         ```text
         If the hosted tool does not expose NOTICE, use the SELECTs
         that return the switch rows in [Reply notice switch](#reply-notice-switch)
         and [Member events switch](#member-events-switch) and require enabled=false.
         ```
         换成下面一行。k2 的新节里也有 `If the hosted tool does not expose NOTICE, run`，所以脚本按这三行整段断言恰好一次，不按开头半句定位：
         ```text
         If the hosted tool does not expose NOTICE, run `SELECT singleton, enabled FROM private.community_reply_notice_config;` after steps 3 and 17 and `SELECT singleton, enabled FROM private.community_member_event_config;` after steps 9 and 16; each must return exactly one row with singleton true and enabled false. After step 17, `SELECT pg_catalog.md5(prosrc) FROM pg_catalog.pg_proc WHERE oid = 'public.apply_caaci_event_snapshot(boolean,jsonb)'::regprocedure;` must return `55227c4b42b7ac90e9b1ba34f274b057`.
         ```
       - 第 582 行（「Before pull request #380 is merged」那段的最后一行 `backend.`）之后空一行加一段（run 45765292898 是 #380 审过的 head 8dd4c8c1 上的 PR CI，public smoke 06:01–06:30Z 通过，supervisor 读回）：
         ```text
         This condition was met on 2026-11-26: CI run 45765292898 on the reviewed head 8dd4c8c1 passed `public-smoke` against staging after all five migrations had been applied there, and #380 was merged at 06:31:59Z.
         ```
       四处都不碰三张表、顺序句和首错（第 646–672、691–712、720–728 行），k1 的测试照旧绿。不写执行脚本的路径和内容。
     - e. k3：第 970 行（「CAACI events sync」最后一段）之后、第 972 行 `## Member events switch` 之前加一节：
       ````markdown
       ## Campus events checks

       The switch is `COMMUNITY_SYNC_CAMPUS_EVENTS`. Only the exact value `1` enables
       it. Eric sets or removes it in Vercel's **Production** environment only; either
       change needs one new supervised production deployment before it affects the
       running worker. With the switch off the worker requests nothing and calls no
       campus RPC.

       Before enabling it, all of these hold for the production database: the
       Community campus checks release above has passed there; DECISIONS D-33 has
       selected calendars and a released change has filled `CAMPUS_CALENDARS`; and
       the campus import path is released. While the allowlist is empty, every
       claimed row is recorded as `campus_calendar_not_allowed` and nothing is
       requested.

       Each run claims at most two campus rows that are visible or unavailable, have
       not ended, and were not checked in the last six hours. The claim itself sets
       `last_checked_at`, so a row is requested at most once in six hours whatever
       the outcome. A 404 starts the absence clock; a second 404 at least twelve
       hours after the first withdraws the row (in the worst case about 18 hours
       after the source removes it: up to six hours until the first 404, then
       twelve).
       A 503 stops the run. A file that parses to no event (`bad_ics`) never
       withdraws a row.

       To stop new claims at once, the release owner runs this as `postgres`:

       ```sql
       INSERT INTO public.community_event_sync_state (source, last_attempt_at)
       VALUES ('campus', 'infinity')
       ON CONFLICT (source) DO UPDATE SET last_attempt_at = 'infinity';
       ```

       To allow claims again:

       ```sql
       UPDATE public.community_event_sync_state
          SET last_attempt_at = NULL
        WHERE source = 'campus';
       ```

       | code | first action |
       |---|---|
       | `campus_calendar_not_allowed` | Expected until D-33; otherwise check `CAMPUS_CALENDARS`. |
       | `http_*`, `timeout`, `too_large`, `upstream_redirect`, `bad_ics`, `campus_uid_mismatch`, `campus_unexpected_tz`, `campus_too_many_occurrences` | Check the event page on calendars.illinois.edu. |
       | `unexpected_failure`, `bad_json` | The request got no usable response (a network, DNS or TLS failure, or a body that could not be read). If it repeats, check that calendars.illinois.edu is reachable. |
       | `checks_*`, `apply_*`, `checks_result_invalid`, `apply_result_invalid` | Check Supabase and the Community campus checks release. |
       | `claim_failed`, `deadline` | Seen only in Sentry and the worker response; not written to sync_state. |
       | `rows_rejected` | A refreshed row was refused by a constraint or the keyword filter. |

       A failed, partial or rejected-row outcome reports the fixed Sentry message
       `community campus checks need attention` with only outcome, code and
       rejected count. The worker response's `community_campus_checks` is the
       outcome, `not_due`, or `skipped_budget`.
       ````
       同在 k3：「Server-side alerts and what they actually mean」表里 logger 为 `api/background-jobs`、message 为 `community events sync needs attention` 的那一行（a60aa563 第 1129 行，按原文定位）之后加一行，锚点落在上面的 `## Campus events checks`：
       ```text
       | `api/background-jobs` | community campus checks need attention | campus refresh failed or partial, or a refreshed row was rejected; `checks_*` and `apply_*` codes point to Supabase | [Campus events checks](#campus-events-checks) |
       ```
     - f. k3：第 938 行
       ```text
       | `claim_failed` | Check the reviewed migrations and their VERIFY results. |
       ```
       换成（claim 失败时 api/_community-events-sync.js 第 83–87 行直接返回、不调 finish）：
       ```text
       | `claim_failed` | Seen only in Sentry and the worker response; like `deadline`, it is not written to sync_state, so the SELECT above still shows the previous run. Check the reviewed migrations and their VERIFY results. |
       ```
       再删掉第 956–962 行「Before B is applied …」那一段和它的 SQL 块，连同其后那一个空行（B 已在两库应用）。没有测试读这几行。
     - g. k3：ENV_CHECKLIST.md 第 241 行之后、第 242 行 `### Auto-injected by Vercel (do nothing)` 之前加：
       ```markdown
       ### Community events (background-jobs worker and admin API)

       | Var | Vercel | GH Actions | Local | If missing |
       |---|---|---|---|---|
       | `COMMUNITY_SYNC_CAACI_EVENTS` | optional, exact `1`, Production only | ❌ | ❌ | CAACI events are not synchronized. Enable only as RUNBOOK "CAACI events sync" says; a change needs a new deployment. |
       | `COMMUNITY_SYNC_CAMPUS_EVENTS` | optional, exact `1`, Production only | ❌ | ❌ | Campus events are not refreshed. Enable only as RUNBOOK "Campus events checks" says; a change needs a new deployment. |
       | `COMMUNITY_OFFICIAL_PROFILE_ID` | ✅ before official posts and event discussions | ❌ | ⚠️ optional | `set_post_official` and `create_event_discussion` return 409 `official_profile_not_configured` (`api/admin/index.js`). |
       ```
     - 测试：d–g 改完，`node --test scripts/community-release-checklist-boundary.test.mjs scripts/runbook-safety-boundary.test.mjs scripts/database-operations-boundary.test.mjs scripts/consent-version-deploy-order-boundary.test.mjs` 全绿（runbook-safety 会核所有 `](#…)` 链接能落到标题上，本条新加的文字只有告警表那一行带链接，落到 `## Campus events checks`；consent-version-deploy-order 钉着「Schema-coupled release order」的三句原文，第四处改动不碰它们）。散文不加逐字断言。
     - 完成线：a 的验证、k2 上 R2–R6、c 的修前红修后绿都记进 STATUS_LOG；d–g 随 k3 提交。机械核对（campus 最终 head 上，写进 STATUS_LOG；括号里是 a60aa563 上的值；每条先在副本上把对应改动恢复成 a60aa563 的原文，核对必须不通过）：RUNBOOK.md 里 `grep -cF 'Every step must succeed with the NOTICE below'` 为 0（1），`grep -cF 'The hosted query endpoint returns rows, not NOTICEs'` 为 1（0），`grep -cF 'use the SELECTs'` 为 0（1），`grep -cF 'after steps 3 and 17 and'` 为 1（0），`grep -c '^This sequence was applied in full on staging'` 为 1（0），`grep -c '^This condition was met on 2026-11-26'` 为 1（0），`grep -c '^### Community campus checks release$'` 为 1（0），`grep -cF 'that is expected, not drift'` 为 1（0），`grep -c '^## Campus events checks$'` 为 1（0），`grep -cF 'it is not written to sync_state, so the SELECT above still shows the previous run'` 为 1（0），`grep -cF 'Before B is applied'` 为 0（1），`grep -cF 'community campus checks need attention | campus refresh'` 为 1（0）；ENV_CHECKLIST.md 里 `grep -c '^### Community events (background-jobs worker and admin API)$'` 为 1（0），`grep -cE '^\| .COMMUNITY_(SYNC_CAACI_EVENTS|SYNC_CAMPUS_EVENTS|OFFICIAL_PROFILE_ID). \|'` 为 3（0）；README.md 里 `grep -o '尚未应用' README.md | wc -l` 为 1（7），`grep -o '2026-11-26 已在 staging、生产应用' README.md | wc -l` 为 5（0）。第 5 项记了【跳过】的，Campus events checks 那条和告警表那条为 0、ENV 三行那条为 2；g 或 f 的删段记了【跳过】的，对应几条照 a60aa563 的值核。仍开着：根 RUNBOOK 新节由 supervisor 照着重新配执行脚本（托管端点不返回 NOTICE，脚本要在第 5、6 步之后各读回一次开关行；FINAL ④）。
  7. **第十四批的测试尾巴（~/work/illini-b14-followups，分支 codex/community-b14-followups-20261127；只改测试，不改任何源码；提交 f1 = A，f2 = A2，f3 = W5b）。**
     - A（f1）：rpcFailureCode 的四道守卫（api/_community-events-sync.js 第 48–55 行的 try/catch、第 50 行的 `instanceof Error`、第 52 行状态码正则的 `[45]\d{2}`、`^`、`$`）和第 49 行的 deadline 分支现在都钉不住：D-60 第 4 项 a 说测试里那个一读 message 就抛错的对象（现在第 168 行）钉着前两道守卫，这不成立——它不是 Error 实例，第 50 行先返回了，try/catch 根本走不到。
       - api/_community-events-sync.test.mjs 第 172 行（`['apply size', …]`）之后加六行：
         ```js
             ['non-Error status', { throwOn: 'apply_caaci_event_snapshot', error: { message: 'provider_status_503' } }, 'apply_failed'],
             ['non-Error timeout', { throwOn: 'apply_caaci_event_snapshot', error: { message: 'provider_timeout' } }, 'apply_failed'],
             ['hostile Error', { throwOn: 'apply_caaci_event_snapshot', error: Object.defineProperty(new Error('provider_timeout'), 'message', { get() { throw new Error('Synthetic private detail') } }) }, 'apply_failed'],
             ['apply 302', { throwOn: 'apply_caaci_event_snapshot', error: new Error('provider_status_302') }, 'apply_failed'],
             ['apply 5030', { throwOn: 'apply_caaci_event_snapshot', error: new Error('provider_status_5030') }, 'apply_failed'],
             ['apply prefixed status', { throwOn: 'apply_caaci_event_snapshot', error: new Error('xprovider_status_503') }, 'apply_failed'],
         ```
       - api/_community-events-sync-budget.test.mjs 第 89 行 `  assert.equal(logs.length, 1)` 换成 `  assert.deepEqual(logs, [['[community-events-sync] finish not recorded', { code: 'deadline' }]])`，并在第 90 行 `})` 之后加一条：
         ```js

         test('a budget exhausted before apply skips finish and logs the deadline', async () => {
           process.env.COMMUNITY_SYNC_CAACI_EVENTS = '1'
           const start = 100_000
           let now = start
           Date.now = () => now
           const calls = [], logs = []
           console.error = (...args) => logs.push(args)
           const result = await syncCaaciEvents({
             deadline: start + 20_000,
             call: async name => { calls.push(name); now = start + 14_500; return true },
             fetch: async () => new Response(feed),
           })
           assert.deepEqual(result, { outcome: 'failed', code: 'deadline', rejected: 0 })
           assert.deepEqual(calls, ['claim_community_event_sync'])
           assert.deepEqual(logs, [['[community-events-sync] finish skipped', { code: 'deadline' }]])
         })
         ```
       - api/_community-events-sync.test.mjs、api/_community-events-sync-budget.test.mjs、api/_community-events-sync-worker.test.mjs 三个文件从 51 条变成 58 条，全绿。变异（每个临时改 api/_community-events-sync.js、照第 10 项 a 只跑这三个文件、恢复后核 sha256）：M13 去掉 rpcFailureCode 的 try/catch → 'hostile Error' 红；M14 删第 50 行 → 'non-Error status'、'non-Error timeout' 红；M15 删第 49 行 → 预算的两条日志断言红；M16 `[45]\d{2}` 改 `\d+` → 'apply 302'、'apply 5030' 红；M17 去掉 `$` → 'apply 5030' 红；M18 去掉 `^` → 'apply prefixed status' 红。
     - A2（f2，nice）：api/_community-events-sync.test.mjs 第 108–110 行只读迁移 A，B 是用 `CREATE OR REPLACE` 生效的那一份。第 4 行改成 `import { readdirSync, readFileSync } from 'node:fs'`；第 108–109 行换成下面六行，第 110 行的 `assert.deepEqual(databaseKeys, expectedKeys)` 保留：
         ```js
           const migrations = new URL('../supabase/migrations/', import.meta.url)
           const definitions = readdirSync(migrations).filter(name => /^\d{14}_.+\.sql$/.test(name)).sort()
             .map(name => readFileSync(new URL(name, migrations), 'utf8'))
             .filter(sql => /^CREATE (?:OR REPLACE )?FUNCTION public\.apply_caaci_event_snapshot\(/m.test(sql))
           assert.ok(definitions.length >= 2, 'A creates the snapshot function and B replaces it')
           const databaseKeys = [...new Set([...definitions.at(-1).matchAll(/source_row ->> '([^']+)'/g)].map(match => match[1]))].sort()
         ```
       变异不许改 B：放一个未跟踪的 `supabase/migrations/20991231000000_probe_snapshot_keys.sql`，内容是 B 的副本、把 `'time_zone'` 换成 `'tz'`，只跑 `node --test api/_community-events-sync.test.mjs`（在 app/ 下用 `../api/…`）→ 这条红；删掉文件，`git status --porcelain` 为空。不在这个状态下跑全量（manifest 和发布清单测试也会红）。
     - W5b（f3）：app/smoke/community-event-layout.spec.ts 第 83–100 行只测 768，侧栏在 769–1023 之间重新出现时门禁拦不住（EventsSidebar.vue 第 30 行默认 `display: none`，第 39 行 `@media (min-width: 1024px)`）。第 83–100 行（从 `test.describe('event sidebar at 768px'` 到文件末尾那个收 describe 的 `})`；文件共 100 行）换成：
         ```ts
         for (const width of [768, 900, 1023]) test.describe(`event sidebar at ${width}px`, () => {
           test.use({ viewport: { width, height: 900 }, screen: { width, height: 900 },
             isMobile: false, hasTouch: false, deviceScaleFactor: 1 })
           test('the open creation switch leaves the full width to the list', async ({ page }) => {
             await layoutFixture(page)
             await page.goto('/#/pages/events/index', { waitUntil: 'networkidle' })
             await expect(page.locator('.header .me-entry')).toBeVisible()
             const widths = await page.locator('.ev-main').evaluate(element => {
               const content = element.closest('.secondary-content')
               if (!(content instanceof HTMLElement)) throw new TypeError('Expected secondary content')
               return { main: element.getBoundingClientRect().width, available: content.clientWidth }
             })
             console.log('W5_MAIN_WIDTH ' + width + ' ' + JSON.stringify(widths))
             await page.screenshot({ path: `test-results/d60-layout/sidebar-${width}.png`, animations: 'disabled' })
             await expect(page.locator('.events-sidebar')).toHaveCSS('display', 'none')
             expect(widths.main).toBe(widths.available)
           })
         })

         test.describe('event sidebar at 1024px', () => {
           test.use({ viewport: { width: 1024, height: 900 }, screen: { width: 1024, height: 900 },
             isMobile: false, hasTouch: false, deviceScaleFactor: 1 })
           test('the sidebar returns at the desktop breakpoint', async ({ page }) => {
             await layoutFixture(page)
             await page.goto('/#/pages/events/index', { waitUntil: 'networkidle' })
             await expect(page.locator('.ev-main')).toBeVisible()
             await expect(page.locator('.events-sidebar')).toHaveCSS('display', 'flex')
           })
         })
         ```
       768 那条的标题不变；smoke 多 3 条。1024 是正对照，只断言 display，不量宽度（≥1024 时 .secondary-content 不一定是容器）。这几条不调 visual audit；本批任何新加的视觉断言都要写 `audit.axe ?? []` 或 `if (audit.axe)`，因为 CI 没有 axe。只在 tony-ws 的 smoke 容器里跑：`SMOKE_SPECS="community-event-layout.spec.ts" $RC ~/work/illini-b14-followups install smoke`（这个 worktree 是第 1 项 e 新建的，第一次跑必须带 install；之后的 M5、M5c、M5d 只跑 smoke），4 档全绿。变异（临时改 EventsSidebar.vue，恢复后核 sha256，不提交）：M5 在第 39 行之前插 `@media (min-width: 900px) { .events-sidebar.with-create { display: flex; } }` → 900、1023 两条红，768 仍绿；M5c 第 39 行改 `(min-width: 1000px)` → 1023 红；M5d 第 39 行改 `(min-width: 1025px)` → 1024 红。
     - 门禁和推送照第 10 项 b、d。预期相对基线：TEST tests = B_TEST + 7（f1；f2 不加条数）；smoke Running = B_SMOKE + 3（f3）。
     - 完成线：f1–f3 各自的测试和变异按期望，门禁通过，草稿 PR 的 CI 全绿；`git diff --name-only a60aa563 HEAD | grep -vE '\.test\.mjs$|\.spec\.ts$'` 输出 0 行（反向：在副本里改一个源文件，必须有输出）。仍开着：无。
  8. **解析器加固（nice，campus 分支最后一个提交 k5）。** api/_campus-ics.js 第 79 行现在是 `      if (stack.at(-1) === 'VEVENT' && ['RRULE', 'RDATE', 'EXDATE', 'RECURRENCE-ID', 'DURATION'].includes(name)) {`：按名字逐字比较，小写的 `rrule:` 和 `EXRULE:` 都照常得到一行。改成：
       ```js
             if (stack.at(-1) === 'VEVENT' && ['RRULE', 'RDATE', 'EXDATE', 'EXRULE', 'RECURRENCE-ID', 'DURATION'].includes(name.toUpperCase())) {
       ```
       第 82 行 FIELDS 的匹配仍然逐字：小写的 summary 读不到标题、报 bad_ics，这是失败即关闭，可以接受。api/_campus-ics.test.mjs 末尾加一条（只新增，原有用例和 fixture 不动）：用 campus-sample.ics 做字符串替换，在 `END:VEVENT` 之前插 `rrule:FREQ=WEEKLY;COUNT=5` 得 `{ error: 'bad_ics' }`；插 `EXRULE:FREQ=WEEKLY` 得 bad_ics；插一段 `BEGIN:VALARM`、`ACTION:DISPLAY`、`duration:PT15M`、`TRIGGER:-PT15M`、`END:VALARM` 仍得到 1 行（对照）；`now` 用 '2026-11-13T18:00:00Z'。变异：去掉 toUpperCase → 小写那条红；删 EXRULE → EXRULE 那条红；把 `stack.at(-1) === 'VEVENT'` 放宽成 `stack.includes('VEVENT')` → VALARM 对照红。a60aa563 上这三种输入依次是 1 行、1 行、1 行（supervisor 无网络实测），所以前两条在改之前是红的，记进 STATUS_LOG。
     - 完成线：k5 提交，三条断言和三个变异按期望，`git diff --name-only <k5>^ <k5>` 恰好是 api/_campus-ics.js、api/_campus-ics.test.mjs 两行；ENGINEERING §9.3 第 726 行照第 9 项 f 写「不分大小写，含 EXRULE」。没做的，第 9 项 f 照写「按属性名逐字比较（大写），不含 EXRULE」。仍开着：无。
  9. **材料（~/work/illini-docs，codex/community-plan-v5；STATUS_LOG 只追加；FINAL 第十四批（第 1577–1832 行）不改，更正写进第十五批 ②）。** sha256 一律用 shasum 或 manifest 生成，FINAL 里只写前 8 位。仓库是公开的：不写人名、邮箱、本机路径、执行脚本的路径和内容、凭据相关事项，也不写生产库的项目标识（STOP-2 按字符串判，第 0 项只写「生产」）。
     - a. STATUS 新节：照录第 0 项（见第 0 项标题）。STATUS_LOG 追加一条【supervisor 指示】「P3/P4 已合并并上线（D-61 第 0 项）」，code_sha 写 a60aa563，docs_sha 写第 1 项 b 之后的 `git -C ~/work/illini-docs rev-parse HEAD`（D-61 落进 DECISIONS 的那个提交，RUNBOOK §8 第 2 步）；97209532 只是本条材料行号的基准。
     - b. STATUS 版本表和 CI 段（措辞【OMO自决】，事实照下面）：第 53 行把「本批#379、#380、#385保持草稿，OMO未合PR、未发布」换成「#386(30d847e1)、#379(e46606b1，审过的head 8e45b5d3)、#380(a60aa563，审过的head 8dd4c8c1)已由supervisor squash；本批#385和两个新草稿PR保持草稿，OMO未合PR、未发布」；第 54 行 code_sha 换成 `a60aa563e7171a2a690b98710d62f6370662fd45（main，#380于2026-11-26 06:31:59Z合并，树c199d177等于审过的head 8dd4c8c1）`；第 55 行基线 main 换成 a60aa563（D-61 起点；本批分支都从它开、不主动合 main）；第 56–57 行照实写本批的材料推送；第 58 行写 #379、#380 已合并、三个旧分支没删、没有开着的 PR 依赖它们，#385 和两个新分支的远端 head；版本表末尾加两行「生产 H5 | dpl_H8f7D4i8pzVfK3Gzcnoybfhp7FJw（a60aa563，2026-11-26 07:12:04Z 起服务）；回退 promote dpl_9KmHcW（9171976e）」「托管账本 | 两库各五条，按 name 核，version 是应用时刻；对照见『第十五批开工背景』」。第 66 行整段换成：main a60aa563 的 push run 45768847900 七个 job 全部 success（public smoke 35 分 26 秒、protected staging smoke 34 分 56 秒、Boundary regressions 3 分 41 秒），此前 e46606b1 的 45764889702、30d847e1 的 45757069295 都是 success；合并前的 PR run：#379 45760456744（8e45b5d3）和 #380 45765292898（8dd4c8c1）各 5 个 job success，protected staging 和 Production release readiness 两个 job 按 pull_request 跳过，public smoke 依次 40 分 32 秒、29 分 53 秒；#386 45617000639 第 2 次尝试（连已迁移的 staging）success（supervisor 记录）；本批三个代码 PR 的 run 号和结论见 FINAL 第十五批 ①、⑤。第 59 行 tony-ws worktree 写 illini-p3、illini-events-20261120 退役只读，新加 illini-campus-20261127、illini-b14-followups 和 confirm-main-a60aa563（写明收尾时 remove）；第 60 行本批交付 worktree 改成本批三个代码 worktree。抬头第 3 行（写于、作者）、第 5 行 next_task_id 和第 8、10 行的第十四批摘要照本批实际改写。
     - c. STATUS 验收表（措辞【OMO自决】，事实照下面）：第 240 行 P3.1–P3.8 写 P3.7 两库已应用并 VERIFY（staging 20261126031743、生产 20261126044321，name 20261120100354_community_watch_save_activity），#379 已合 e46606b1（合并前 PR run 45760456744）并随 a60aa563 发布，回复开关两库 false，P3.7 DoD ① 的 PR 留言待 Eric 定替代，其余既有部分项保留；第 244 行 P4.2、P4.9 写已合 a60aa563 并上生产 H5，P4.9 另一半等 E6；第 245 行 P4.8 写已上生产 H5，iPad、微信归 Eric；第 246 行 P4.4 写 A、B 两库已应用、apply md5 两库 55227c4b，开关没设，真实 dry-run 等 P4.3 和一次授权 GET；第 247 行 P4.7 第二步保留「部分」，末尾加「DoD ④ 由 D-61 的迁移 C 在本地满足；DoD ⑥ 等 Eric 授权单条 ICS 的 GET」，其后加一行「P4.7 第三步 | 部分（D-61 本地完成） | campus 分支 <head>：迁移 C 与运维文件、worker（默认关）、L-SQL 和全部控制，日志名；C 未应用到任何托管库，白名单仍 []，真实请求 0 次」（第 5 项记了【跳过】的，worker 那半写未做）；第 248 行拆成三行：「P4.5 | 本批未验收 | 真实数据等 D-32」「P4.11a | 通过 | 2026-11-26 两库 17 步、#379/#380 合并（PR run 45760456744、45765292898）、dpl_H8f7 发布（D-61 第 0 项）」「P4.11b | 未开始 | 依赖 P4.10，以及 P4.3 或学校导入」；第 249 行 P4.10 写前提 ① 仍不满足：生产 community_events 0 行，CAACI 路径等 P4.3 上线并开同步，学校路径等 C 应用、D-33 白名单和导入（D-62）；第 250 行 P4.6 写成员迁移两库已应用、开关 false，DoD ⑥ 等 Eric。
     - d. STATUS 阻塞。第 31、37、41 条在第二次材料推送时写（c1、c2、门禁日志、campus 远端 head、6 f 是否提交这时才确定），第一次材料推送不碰这三条；其余各条随第一次：
       - 第 31 条（第 308 行）整条换成下面这句，尖括号照实填（P3/P4 那几个日志名和 L 号已核过 97209532 的 STATUS_LOG）：「31. 已结：P3 80aae635 起（check-20261124T235148Z，L493）、P4 c2 e5097bea 起（check-20261124T233431Z，L487；P4 最终 check-20261125T072124Z，L537）巡检 0 失败，D-56 第 5 项四条件豁免和 D-57 第 11 项 pages.smoke 那一款退役。P3、P4 已于 2026-11-26 squash 进 main（e46606b1、a60aa563），不会再有 main 合进 P3、P4；这条规则改挂 #385：#385 合 main 时先普通 merge，再单独一个提交补 STUB_READS（广场加 rpc:list_community_events；活动列表读三项；不带 id 的详情页什么都不读，显式写 []；发起页只读成员开关），同一个提交把 pages.smoke.spec.ts 第 201 行那句注释改准；本批 c1 <c1 前 8 位>、c2 <c2 前 8 位>，门禁 <c2 的全量日志名>（L<号>）。#385 squash 进 main 以后，任何改变巡检路由读法的提交，在同一个提交里改 STUB_READS。」第二次材料推送时第 2 项还没做完（记了【跳过】或停下交 supervisor）的，开头「已结：」照写（豁免早已退役），把「本批 c1…（L<号>）。」换成「#385 本批未完成（原因见 STATUS_LOG L<号>）。」。
       - 第 1 条（第 256 行）开头加「【P3/P4 已上线：D-61 第 0 项】」；把「P3、P4 的五条迁移（…）由 Eric 在 staging、生产应用（P3.7、P4.11），不在这一轮上线范围；P3 迁移应用后通知开关保持关闭，P3 的 H5 和小程序都发布后，由 Eric 打开（D-54 第 2 项 c）。」换成「P3、P4 的五条迁移已于 2026-11-26 由 Eric 在 staging（03:17Z）、生产（04:43Z）应用并 VERIFY，#379、#380 已 squash 进 main（e46606b1、a60aa563），a60aa563 已作为 dpl_H8f7D4i8pzVfK3Gzcnoybfhp7FJw 发布到生产 H5；两个开关仍关，小程序未发布；成员开关的前提见第 33 条，回复开关的前提见根 RUNBOOK『Reply notice switch』和 FINAL 第十五批 ④ 第 5 条。」；末句「D60未应用这五条托管迁移，也未合并或发布。」删掉。
       - 第 12 条（第 278 行）开头加「【已完成：#379、#380 已于 2026-11-26 改 base 并 squash 进 main（D-61 第 0 项）；三个旧分支和 codex/config-smoke-timeout-20261125 删不删归 supervisor 或 Eric】原记录：」。
       - 第 22 条（第 293 行）整条换成「22. staging 账本另有两条对账（2026-11-25 经 Eric 批准，supervisor 做）：staging_reconcile_20260903070000_function_whitespace（20261126030631）和 20261003175231_admin_support_email_ledger（20261126031116）。staging 仍缺 20260811140018、20260811143207，另有十几处函数体与生产不同，本批不补；迁移 C 的 guard 不依赖它们（D-61 第 3 项）。」
       - 第 32 条（第 309 行）开头加「【已完成：五条迁移已在两库依次应用并 VERIFY，#380 已合并（D-61 第 0 项）】原记录：」；第 35 条（第 312 行）开头加「【已结：#386 把两个 smoke job 的上限改为 70 分钟；加镜像步骤 Eric 未批，建议放弃（FINAL 第十五批 ④）】原记录：」；第 36 条（第 313 行）开头加「【P4.11a 已完成（D-61 第 0 项）；P4.11b 待做，拆法见 BACKLOG，待 Eric 确认】原记录：」；第 37 条（第 315 行）开头加「【已完成：B 已在两库应用，apply md5 两库都是 55227c4b（D-61 第 0 项）；B 之前才用的那段恢复 SQL 由 campus 分支 <k3 前 8 位> 从根 RUNBOOK 删去，随 campus PR 合并生效（D-61 第 6 项 f）】原记录：」（6 f 的删段记了【跳过】的，分号后那半句不写）；第 40 条（第 318 行）开头加「【已结：P4 已合并，~/work/illini-events-20261120 退役只读（D-61 第 1 项）】原记录：」。
       - 第 33 条（第 310 行）末尾加「两库第 9、16 步之后读开关行都是 enabled=false（D-61 第 0 项）。」
       - 新增第 41 条：「41. #385 由 supervisor 合并，合并前名单提交的 PR CI 必须全绿（规则见第 31 条）。迁移 C 只在 campus 分支（<campus 远端 head 前 8 位>），任何托管库都没有应用；应用照根 RUNBOOK『Community campus checks release』，由 supervisor 配执行脚本、Eric 逐库放行（FINAL 第十五批 ④）。」
     - e. BACKLOG（行号@97209532）：
       - §1 分支表第 83、84 行的第四列「草稿 PR，base main」分别换成「#379，2026-11-26 已 squash 进 main e46606b1，不再推送；表里没做完的任务（如 P5.5）从 main 另开 codex/community-* 分支」「#380，2026-11-26 已 squash 进 main a60aa563，不再推送；后续任务从 main 另开分支」。
       - 第 1427–1438 行（从 `### P4.11 Eric：P4 迁移上 staging，生产发布` 到它的 **回退** 那一行）换成下面两节，解开 P4.10 ⑤ 和 P4.11 互相依赖的环：
         ```markdown
         ### P4.11a Eric：P3/P4 迁移上两库，合并 #379/#380，一次 H5 受监督发布

         **目标**：P3、P4 的五条迁移在 staging 和生产应用并 VERIFY，#379、#380 合进 main，生产 H5 发布一次，导航沿用第一步。
         依赖：P3.7、P4.2、P4.4、P4.8、P4.9｜负责：Eric（应用、放行）/ supervisor（合并、发布）｜Eric：按仓库根 RUNBOOK「Community P3+P4 release」逐库放行
         **DoD**：
         - ① 两库照「Community P3+P4 release」17 步全部通过，开关行都是 enabled=false。
         - ② 两个 PR 的 CI 里不被跳过的 job 全部 success；合并后 main 的 push CI 七个 job 全部 success。
         - ③ main 绿之后按 docs/SUPERVISED_RELEASE.md 发布一次 H5，并回读 deployment-identity。
         - ④ 结果写进 STATUS_LOG。

         **状态**：完成 2026-11-26（DECISIONS D-61 第 0 项）。
         **回退**：RUNBOOK §13「H5 生产」；迁移只能前向修正。

         ### P4.11b Eric：活动来源上线、导航第二步和小程序

         **目标**：活动页在生产上有非网友来源的可见活动，导航第二步和小程序同一版发布。
         依赖：P4.11a、P4.10，以及 P4.3（E8）或学校导入（D-33、迁移 C 和 D-62 的导入）｜负责：Eric｜Eric：开同步开关或录入第一条学校活动；按 E13 发布
         **DoD**：
         - ① 生产 `community_event_sync_state` 里所开来源的 `last_outcome = 'ok'`。
         - ② 生产活动页至少有 1 条非网友来源的可见活动。
         - ③ P4.10 和小程序同一版发布（D-12）。
         - ④ 结果写进 STATUS_LOG。

         **证据**：STATUS_LOG。标签 [生产]
         **回退**：RUNBOOK §13「H5 生产」「生产库」。
         ```
       - 连带改：第 1422 行「随 P4.11 和小程序同一版发布」改成「随 P4.11b 和小程序同一版发布」；第 1285 行「由 P4.11 的同步结果证明」改成「由 P4.11b 的同步结果证明」；第 1293 行「生产上的开关和查看归 P4.11」改成「…归 P4.11b」；第 1587 行 P5.1 的依赖「P4.11」改成「P4.11b」。P3.7（第 1169 行起）不改。
       - P4.7：第 1358 行（第二步最后一条）之后加一段「**第三步（D-61，方式 A 刷新；导入留 D-62）**：前向迁移 C 的三个函数（ENGINEERING §9.3）；api/_community-events-sync.js 的 syncCampusEvents，由 background-jobs 在 `COMMUNITY_SYNC_CAMPUS_EVENTS` 为 '1' 时调用，默认关；仓库根 RUNBOOK「Community campus checks release」「Campus events checks」。」DoD ④（第 1364 行）末尾加「D-61 起由迁移 C 的 not_found 规则加冻结的 unhide_event 满足（ENGINEERING §9.3）。」DoD ⑥（第 1366 行）的末句「接 UIUC 源之前先查源里有没有这种写法（D-56 4i）。」换成「白名单打开之前，按 D-33 授权，对选定日历的若干条单条 ICS 各请求一次，核对 ALTREP 等写法，并查被撤下的活动返回什么（§13 缺口 8）。」，⑥ 保持开着。DoD 末尾加：「- ⑦ 第三步：迁移 C 的 node 测试、L-SQL（含 REGRESSION_C 11 例）和 VERIFY_C 负对照全部按期望；C 之后 VERIFY_20261125004742、VERIFY_20261122035253、VERIFY_reply_notice_switch 仍通过。」「- ⑧ 开关不是 '1' 时 worker 不请求、不调任何学校 RPC，background-jobs 响应的键不变；白名单为 [] 时即使开关打开也不发任何学校请求。」
     - f. ENGINEERING（行号@97209532）：
       - §9.2 第 690 行末句「学校开关 `COMMUNITY_SYNC_CAMPUS_EVENTS` 的接线、fetch 和写库留 D-60，本批不实现。」换成「学校开关 `COMMUNITY_SYNC_CAMPUS_EVENTS` 由 D-61 接线：同样只认 '1'，只设在 Production，由 Eric 操作；没设时不请求、不调任何学校 RPC，background-jobs 响应的键不变。D-61 只做刷新，导入留 D-62，所以开关打开以后、有学校行之前，worker 只领取和收尾。」
       - §9.2 第 692 行「和 B（`20261125004742_community_event_sync_cap.sql`，只把缺席计数封顶为 2） 仅提供三个函数：」换成「仅提供三个函数（B `20261125004742_community_event_sync_cap.sql` 只用 CREATE OR REPLACE 换掉其中的 apply_caaci_event_snapshot，把缺席计数封顶为 2）：」。
       - §9.3 第 726 行：「场次超过 400 → `campus_too_many_occurrences`」换成「一份文件里 VEVENT 累计超过 400 个（整份累计，不按 UID 分组，api/_campus-ics.js 第 74 行）→ `campus_too_many_occurrences`；normalizeCampusEvent 另外检查单行的 occurrence_count」；「VEVENT 层出现 RRULE、RDATE、EXDATE、RECURRENCE-ID、DURATION 整份报 bad_ics」换成「VEVENT 层出现 RRULE、RDATE、EXDATE、EXRULE、RECURRENCE-ID、DURATION（不分大小写，D-61 第 8 项）整份报 bad_ics」（第 8 项没做的照它的完成线写）；末两句「带引号且含冒号的参数值（如 `ALTREP="cid:…"`）整份报 bad_ics。接源之前要用选定日历的整本导出核对过这几种写法。」换成「只读的七个属性（UID、SUMMARY、DTSTART、DTEND、LOCATION、LAST-MODIFIED、TZID）带引号且含冒号的参数值（如 `LOCATION;ALTREP="cid:…"`）整份报 bad_ics：解析器在第一个冒号处切行，切出的半截引号过不了参数正则（第 57、86 行）。其余属性在解析参数之前就整行丢弃（第 82 行），所以 `ORGANIZER;CN="Office: …"`、`DESCRIPTION;ALTREP="cid:…"` 不报错。方式 A 没有整本导出可核（campus-events.md §1）：白名单打开之前，按 D-33 授权，对选定日历的若干条单条 ICS 各请求一次，核对这几种写法。」
       - 第 728 行「最后一场没有 DTEND 时取它的开始时间」换成「定时系列最后一场没有 DTEND 时取它的开始时间；全天场次没有 DTEND 时 parseOccurrence 已补成下一个香槟本地 00:00（api/_campus-ics.js 第 32–36 行），系列结束随之取这个值」。
       - 第 730 行整条换成：「- 系列自然顺延（旧场次数 >1、场次数和结束时间都不变、开始时间后移、旧开始时间 ≤ now()，判据同下面的刷新一条）不算改期：apply 用第二条 UPDATE 把冻结的 community_events_schedule_change 触发器（20261120122054 第 344–369 行）写的 previous_starts_at 和 schedule_changed_at 写回原值，revision 仍 +1，不改触发器。」
       - 第 731 行末尾加「D-61 的迁移 C 提供 `community_campus_event_checked_at(event_id_in uuid) returns timestamptz`：STABLE，statement_timeout 3s，只对 visible、有效结束时间在 180 天内的 campus 行返回 last_seen_at，只授 anon、authenticated；客户端调用和 public schema 探针留 D-62：PR 开 CI 之前 staging 要有 C（PR 的 public smoke 连 staging），合并之前生产也要有 C（main 的 public smoke 连生产，verify-public-read-schema 在浏览器之前跑；ci.yml@a60aa563 第 388–392、427–429 行）。学校的 26 小时灰字维持 D-59（只做 CAACI）。」
       - 第 732 行整句移到方式 A 一节（第 734 行那一节）末尾，开头改成「方式 A 的单条 ICS 上限 256 KB：」；方式 B 一节第 741 行之后加「1 MB 按同一比例（约 1,636 字节/VEVENT）推算约 641 个 VEVENT（推算，没实测），先触发的是整份 400 个 VEVENT 的上限，不是 too_large；方式 B 选的日历，导出要同时满足 ≤1 MB 和 VEVENT ≤400。方式 A、B 共用 sync_state 的 campus 行（source 只许 caaci、campus，20261120122054 第 248 行）：方式 A 的刷新已经用了这一行的门和 last_outcome，D-33 只能二选一；两种都要的，另起前向迁移改这条约束。」
       - 第 734 行标题里的「（管理端 `preview_campus_event` 只读预览 → `import_campus_event` 写入）」后加「（导入留 D-62）」。
       - 第 738 行整条换成：「- 刷新（D-61 迁移 C 和 worker，默认关）：门复用 A 的 `claim_community_event_sync('campus', interval '30 seconds')` 和 `finish_community_event_sync('campus', …)`，两者一字不改，急停照 CAACI 写 `('campus', 'infinity')`；30 秒严格小于 cron 相邻两拍的最小间隔（约 50 秒），每拍都能领到。过了门以后 `claim_campus_event_checks(limit_in)`（limit_in 只许 1–2，worker 每次 2）领取：campus 行、`availability <> 'hidden'`、有效结束时间 ≥ now()、`last_checked_at` 为空或早于 6 小时前，按 `last_checked_at nulls first, id`，FOR UPDATE SKIP LOCKED，谓词与冻结的 community_events_campus_check_idx 一致；领取时就写 `last_checked_at = now()` 当租约，不论请求成败，每行每 6 小时最多请求一次。hidden 行不领取，缺席计数停在下架那一刻，unhide 后按冻结的 missing_checks 回到 visible 或 unavailable，下一轮再纠正。逐条请求单条 ICS（白名单在请求之前检查），结果交给 `apply_campus_event_check(event_id_in, outcome_in, row_in)`：`ok` 只更新 title_en、starts_at、ends_at、all_day、occurrence_count、location、source_updated_at、content_hash、review_flag 九列（row_in 的键必须恰好是这九个，review_flag 只许空或 title_says_cancelled，否则 22023），写 last_seen_at、last_checked_at，清零缺席计数，unavailable 回 visible，hidden 保持；行级子事务只捕获 23514、23502、23505、22001、22023，被拒时只写 last_checked_at（原 visible、hidden 的清缺席计数，unavailable 的不动），返回 rejected=true；系列自然顺延（旧场次数 >1、场次数和结束时间都不变、开始时间后移、旧开始时间 ≤ now()）用第二条 UPDATE 把 previous_starts_at、schedule_changed_at 写回原值，revision 仍 +1；不是顺延、而新开始时间在 48 小时内的写 source_time_changed_near_start，row_in 带 title_says_cancelled 的写它，其余保留原值。`not_found`（404）：写 last_checked_at；第一次写 missing_since、missing_checks = 1；只有 missing_since ≤ now() − interval '12 hours' 时才写 missing_checks = 2 并改 `unavailable`（hidden 保持 hidden），计数封顶 2，任何能走到的状态里 `missing_checks >= 2` 都意味着第一次 404 在 12 小时以前，冻结的 unhide_event（20261120122054 第 1249 行）不用改就满足 DoD ④。`error` 只写 last_checked_at；收到 503 时本次剩余请求全部停止。返回值恰好是 `{availability, missing_checks, rejected}`。worker 的 outcome：全部 ok、not_found 或零行为 ok；有行级错误或被拒为 partial，code 取第一个码（被拒记 rows_rejected）；claim_campus_event_checks 失败或返回形状不对为 failed（`checks_*`、`checks_result_invalid`），apply 失败或返回形状不对为 failed（`apply_*`、`apply_result_invalid`）；deadline 不调 finish。failed、partial 或 rejected>0 时报一次 Sentry，message 固定 `community campus checks need attention`，extra 只有 {outcome, code, rejected}。来源撤下之后最坏约 18 小时转 unavailable（最多 6 小时才轮到第一次 404，再加 12 小时窗口，推算）；从第一次 404 算起约 12 小时。sync_state 的 campus 行由第一次领取插入，anon 可读，只给 finish 记 last_outcome；学校的 26 小时灰字维持 D-59。空 VCALENDAR 报 bad_ics、按 error 处理，如果 UIUC 对撤下的活动返回 200 加空日历或 410，这一行永远撤不下来（§13 缺口 8）。」
       - §9.9 表里 `http_404` 那一行的「学校方式A照§9.3记缺席」换成「学校方式 A 刷新记 not_found，本次 outcome 仍可为 ok」；campus_* 那一行的「刷新时不动」换成「刷新时不请求（白名单外）或按 error 只写 last_checked_at」；表末加一行「| `checks_http_<状态码>`、`checks_timeout`、`checks_failed`、`checks_result_invalid` | 学校刷新的 claim_campus_event_checks 调用失败或返回形状不对 | 已入库行不动，已领取的行等满 6 小时租约；last_outcome=failed |」；`apply_*` 那一行的含义列末尾加「学校刷新的 apply_campus_event_check 失败同样记 `apply_*`」。
       - §9.10 末尾加一条：「D-61：scripts/community-campus-checks.test.mjs（普通 PostgreSQL：三个同步函数合同不变、新函数授权、guard 拒绝重复和缺 B、PRECHECK_C/VERIFY_C 和五个负对照、领取顺序与租约、两连接 SKIP LOCKED、not_found 四步与封顶、error、ok、系列顺延与真改期、地点被拒、详情第 11 行、真实投影进真实 RPC）；api/_community-campus-checks.test.mjs（开关、门、白名单、请求形状、九列投影、404/503/UID、结果与码、预算）；api/_community-events-sync-worker.test.mjs 的三条学校用例；REGRESSION_<C> 11 例（L-SQL）；发布清单测试的两节。所有测试真实 fetch 0 次，白名单只经参数注入。」
       - 第 5 项记了【跳过】的，这三处改写：第 690 行末句换成「学校开关 `COMMUNITY_SYNC_CAMPUS_EVENTS` 的接线、fetch 和写库留 D-62；D-61 只有迁移 C 的三个函数（§9.3），没有代码读这个开关。」；第 738 行开头的「- 刷新（D-61 迁移 C 和 worker，默认关）：」换成「- 刷新（D-61 迁移 C；worker 留 D-62，下面写 worker 的句子是它要照做的合同）：」，其余照写；§9.10 那一条删去「、真实投影进真实 RPC」「api/_community-campus-checks.test.mjs（开关、门、白名单、请求形状、九列投影、404/503/UID、结果与码、预算）；」「api/_community-events-sync-worker.test.mjs 的三条学校用例；」和末句「所有测试真实 fetch 0 次，白名单只经参数注入。」
       - §9.1 第 684 行「由 P4.11 的同步结果」改成「由 P4.11b 的同步结果」（与第 9 项 e 改的 BACKLOG 第 1285 行是同一句）；§12 第 897 行「（P2.6、P3.7、P4.11）」改成「（P2.6、P3.7、P4.11a）」。
     - g. 材料 RUNBOOK §12 第 17d 条（supervisor 给的原文，逐字替换）。第 778 行里这一句：
       ```text
       退出码 1 不推送；推送后 `git ls-remote <远端 ref>` 的 sha 必须等于 scan17d.log 里最后一条 HEAD 等于被推提交、且 exit 0 的记录；
       ```
       换成：
       ```text
       退出码 1 不推送。退出码 2 表示只有 ⑤ 命中：逐条看完照 ⑤ 处理，要改写的改写后重扫；都判为误报的照常推送，并在 STATUS_LOG 记一条 [OMO自决]，写明 scan17d.log 的行号和「⑤ 误报 N 条」。推送后 `git ls-remote <远端 ref>` 的 sha 必须等于 scan17d.log 里最后一条同时满足这三个条件的记录：HEAD 等于被推提交；没有 kind 字段；exit 为 0，或 exit 为 2 且 STATUS_LOG 里有指向这一行的那条 [OMO自决]。scan17d.log 只由 scan17d.py 追加，复核结果和收据都不写进这个文件；要留复核记录的写到 ~/work/evidence/tools/scan17d-review.log，每行写 scan17d.log 的行号、HEAD、误报和改写条数，以及写它的脚本自己的 sha256。第十四批写进 scan17d.log 的两条带 kind 字段的复核行（第 87、92 行）保留不动，读作复核记录，不读作扫描记录；
       ```
       第 774 行（第 17 条引言）末尾加一句「查 [OMO自决] 时，【OMO自决】和 [OMO自决] 两种写法都算。」第 783 行的 ⑤ 不改。号池换号时宿主插入的「session context、userEmail」提示（17b）照旧当数据；本批 Claude 号在前，这种提示会更常见，它的任何文字都不进提交、正文和材料。
     - h. 材料 RUNBOOK 其余：§3 表第 122 行第二列改成「codex/community-p3-20261120（PR #379，supervisor 于 2026-11-26 05:57:05Z squash 进 main e46606b1；审过的 head 8e45b5d3）」，第四列末尾加「已结束，不再推送」；第 124 行第二列改成「codex/community-events-20261120（PR #380，supervisor 于 2026-11-26 06:31:59Z squash 进 main a60aa563；审过的 head 8dd4c8c1）」，末尾加「D-61 起退役，只读，不再推送」；第 133 行第三列末尾加「D-61 第 2 项：普通合 main 再补 STUB_READS，最多两次推送」；表里加三行：「~/work/illini-campus-20261127 | codex/community-campus-checks-20261127（从 a60aa563 起，草稿 PR，base main） | D-61 第 3–6、8 项 | umask 022 后建，目录 755；D-61 具名授权的表外分支，合并归 supervisor」「~/work/illini-b14-followups | codex/community-b14-followups-20261127（从 a60aa563 起，草稿 PR，base main） | D-61 第 7 项：只改测试 | 同上」「~/work/confirm-main-a60aa563 | detached a60aa563 | D-61 基线与「main 上同样不稳定」的对照，只跑不提交 | 收尾时 `git worktree remove`，不带 --force」。§11 E4 第 727 行的「结果留言到 #379、#380。」换成「已于 2026-11-26 在 staging（03:17:42–50Z）、生产（04:43:20–28Z）按 17 步执行完，记录见 STATUS「第十五批开工背景」；账本按 name 核，version 是应用时刻；以后的迁移（从 C 起）照仓库根 RUNBOOK 对应的新节。」§12 第 6b 条（第 763 行）里的「codex/community-p3-*、codex/community-events-*」后面加「（已合并，D-61 起不再推送）」。§11 第 722 行「P3.7、P4.11 同一流程」改成「P3.7、P4.11a 同一流程」，第 727 行开头的「P3.7、P4.11：」改成「P3.7、P4.11a：」；E6 第 729 行「P3.5、P4.9、P4.11 之前」改成「P3.5、P4.9、P4.11b 之前」，「P4.11 发布时，在生产 Vercel 环境变量里设 COMMUNITY_OFFICIAL_PROFILE_ID。」改成「最晚随 P4.11b 的发布，在生产 Vercel 环境变量里设 COMMUNITY_OFFICIAL_PROFILE_ID（P4.11a 那次发布没设；supervisor 建议随下一次受监督的 H5 发布，见 FINAL 第十五批 ④ 第 7 条）。」
     - i. STATUS_LOG 追加三条更正（should），各是一条新记录，照 STATUS_LOG 的格式：标题依次是 `### L<nn> · <时刻> CT · 更正 L521`、`### L<nn> · <时刻> CT · 更正 L550、L551（补 [OMO自决]）`、`### L<nn> · <时刻> CT · 更正 L470`，下面各有那 9 个字段（task_id 写 D-61.9i，code_sha 写 —），对应那一条的原文逐字写进「计数」字段（17d ⑤ 命中时按 DECISIONS.md 里能 git grep 到的原文判误报）。只追加，不回改原条目：
       ```text
       ① L521 说 390 详情截图顶栏的回退和标题没画出来，不对：event-detail-390-light-en.png、event-detail-390-dark-zh.png 都画出了返回箭头和「Events / 活动」标题，那句作废。
       ② 补记第十四批第二次 17d 命中的 [OMO自决]：材料第二次推送 6fa22a3，原扫是 scan17d.log 第 91 行、exit 2，⑤ 误报 1 条，类别是公开文件名（L550、L551 只记了内容、没有标签），不写命中原文。
       ③ L470 用的是【OMO自决】，计数时按 [OMO自决] 算（D-61 第 9 项 g）。
       ```
     - j. FINAL「第十五批（D-61）」：八节格式见第 10 项 f。② 末尾照第 1643 行的格式写「更正第十四批：」，下面七条照抄，最后一句「本批更正只追加，没有回改第十四批或旧 STATUS_LOG。」：
       ```text
       ① ③ 漏了 L470 的【OMO自决】：c1 用 interpret-trailers 生成说明后 `merge -F`，代替 D-60 第 2 项的 `merge --no-ff -m`；a324a5bd 的父提交是 0e7fbc13、321a916f，树 b2952fdd，--cc 为空。
       ② ③ 漏了第二次 17d 命中：材料第二次推送 6fa22a3，原扫第 91 行 exit 2，⑤ 1 条，是公开 VERIFY 文件名的误报（L550、L551）。
       ③ ⑤ 表里材料分支的「⑤复核87 exit0」应读作：第 87、92 行是 OMO 写的复核记录，不是扫描器记录；材料推送 3 次，对应的扫描器记录是第 86 行（exit 2）、第 91 行（exit 2）、第 93 行（exit 0），按 D-61 改过的 17d 对账。
       ④ L521 说 390 详情截图顶栏的回退和标题没画出来，不对：两张图都画出了返回箭头和标题。
       ⑤ STATUS 阻塞第 31 条没照 D-60 第 2 项 f 写，本批按 D-61 第 9 项 d 改写。
       ⑥ #380 正文删掉了几项仍然成立的限制（同步开关的变量名和非生产 cron 不算开关、成员开关关闭只停新发起、P4.9 讨论帖用中文模板、consent_ref 和 180 天边界、撤稿时限的推算）；#380 已合并，正文不再改，这些限制分别在根 RUNBOOK（a60aa563 第 883–887、1031–1032 行）和 ENGINEERING 第 709、778 行、§9.4 里。
       ⑦ 第十四批的门禁都在挂了 axe 的 tony-ws 上跑，CI 不挂；四处 visual audit 在 CI 上必红，由 supervisor 的 21ab889c 在合并前修掉。本批每个代码分支另跑一次不挂 /dev-env 的 boundary-tests 原命令，它只覆盖 node 测试；tony-ws 上的 smoke 一律挂 /dev-env，所以视觉断言要写成 `audit.axe ?? []` 或 `if (audit.axe)`（D-61 第 7 项、第 10 项 b），否则只有 PR CI，或手动不挂 /dev-env 跑一次 smoke，才看得到。
       ```
     - 机械核对（在材料最终 head 上，写进 STATUS_LOG）：`grep -c STUB_READS docs/community-platform/STATUS.md` ≥ 2；`grep -c '^31\. 已结：' docs/community-platform/STATUS.md` 恰好 1；`grep -n 'code_sha' docs/community-platform/STATUS.md` 那一行含 a60aa563e7171a2a690b98710d62f6370662fd45；`grep -n '^## 第十五批开工背景\|^## 第十四批开工背景' docs/community-platform/STATUS.md` 第十五批在前；`head -n 1832 docs/community-platform/appendix/batch/FINAL.md | cmp - <(git show 97209532:docs/community-platform/appendix/batch/FINAL.md)` 返回 0（97209532 的 FINAL 正好 1832 行，第十四批是第 1577–1832 行），第 1833 行是空行、第 1834 行是 `## 第十五批（D-61）`；`grep -c '^更正第十四批：' docs/community-platform/appendix/batch/FINAL.md` 为 1；`git diff 97209532 -- docs/community-platform/STATUS_LOG.md | grep -c '^-[^-]'` 为 0；`grep -c '^### P4.11[ab] ' docs/community-platform/BACKLOG.md` 为 2，`grep -cE 'P4\.11([^ab]|$)' docs/community-platform/BACKLOG.md docs/community-platform/ENGINEERING.md docs/community-platform/RUNBOOK.md` 三个文件都是 0（97209532 上依次是 5、2、3）；`grep -c '且 exit 0 的记录' docs/community-platform/RUNBOOK.md` 为 0，`grep -c '没有 kind 字段' docs/community-platform/RUNBOOK.md` 为 1，`grep -cF '【OMO自决】和 [OMO自决] 两种写法都算' docs/community-platform/RUNBOOK.md` 为 1；`grep -c '结果留言到 #379、#380' docs/community-platform/RUNBOOK.md` 为 0；第 31 条：`grep -cE '^31\. 已结：.*本批 c1 [0-9a-f]{8}、c2 [0-9a-f]{8}，门禁 check-[0-9TZ]+（L[0-9]+）' docs/community-platform/STATUS.md` 为 1，c2 那 8 位等于 STATUS_LOG 第 2 项记的 c2（第 2 项没做完的改核 `grep -c '^31\. 已结：.*#385 本批未完成' docs/community-platform/STATUS.md` 为 1）；`grep -nE '<[^>]*>' docs/community-platform/STATUS.md` 0 行（有输出的逐行看：没填的占位填上）；9 a：`grep -oE '20261126(03174[3-8]|04432[1-6])' docs/community-platform/STATUS.md | sort -u | wc -l` 为 10；9 c：`grep -c '^| P4.11a | 通过 |' docs/community-platform/STATUS.md`、`grep -c '^| P4.7 第三步 |' docs/community-platform/STATUS.md` 各为 1；9 e：`sed -n '83,84p' docs/community-platform/BACKLOG.md | grep -c '不再推送'` 为 2，`grep -c '第三步（D-61' docs/community-platform/BACKLOG.md` 为 1，`grep -c '接 UIUC 源之前先查源里有没有这种写法' docs/community-platform/BACKLOG.md` 为 0；9 f：`grep -c '接源之前要用选定日历的整本导出核对过这几种写法' docs/community-platform/ENGINEERING.md` 为 0，`grep -c '（导入留 D-62）' docs/community-platform/ENGINEERING.md` 为 1；9 h：`grep -c '~/work/illini-campus-20261127' docs/community-platform/RUNBOOK.md` 为 1，`grep -c 'D-61 起退役，只读，不再推送' docs/community-platform/RUNBOOK.md` 为 1；9 i（没记【跳过】时）：`grep -c 'scan17d.log 第 91 行' docs/community-platform/STATUS_LOG.md` 至少 1，`grep -cE '^### L[0-9]+ · .* · 更正 (L521|L550、L551|L470)' docs/community-platform/STATUS_LOG.md` 为 3；9 b：`grep -c '^| 生产 H5 |' docs/community-platform/STATUS.md`、`grep -c '^| 托管账本 |' docs/community-platform/STATUS.md` 各为 1，`grep -c 45768847900 docs/community-platform/STATUS.md` 至少 1；9 d 其余各条：`grep -cE '^(1\. 【P3/P4 已上线：D-61 第 0 项】|12\. 【已完成：#379、#380|22\. staging 账本另有两条对账|32\. 【已完成：五条迁移|35\. 【已结：#386|36\. 【P4\.11a 已完成|37\. 【已完成：B 已在两库应用|40\. 【已结：P4 已合并|41\. #385 由 supervisor 合并)' docs/community-platform/STATUS.md` 为 9，`grep -c '^33\. .*两库第 9、16 步之后读开关行都是 enabled=false（D-61 第 0 项）。$' docs/community-platform/STATUS.md` 为 1，`grep -c 'D60未应用这五条托管迁移' docs/community-platform/STATUS.md` 为 0，`grep -c '回复开关的前提见根 RUNBOOK' docs/community-platform/STATUS.md` 为 1；9 f 其余（都在 ENGINEERING.md 里，用 `grep -cF`）：「的接线、fetch 和写库留 D-60，本批不实现」为 0，「整份累计，不按 UID 分组」「定时系列最后一场没有 DTEND」「community_campus_event_checked_at(event_id_in uuid) returns timestamptz」「方式 A 的单条 ICS 上限 256 KB」「刷新（D-61 迁移 C 和 worker，默认关）」「D-61：scripts/community-campus-checks.test.mjs」「（不分大小写，D-61 第 8 项）」各为 1（第 8 项记了【跳过】的，最后一条改核「按属性名逐字比较（大写），不含 EXRULE」为 1），「checks_http_」至少 1，「只把缺席计数封顶为 2） 仅提供三个函数」「第一场结束后 starts_at 后移」各为 0，「只用 CREATE OR REPLACE 换掉其中的 apply_caaci_event_snapshot」「由 D-61 接线」各为 1（第 5 项记了【跳过】的，「由 D-61 接线」改核「的接线、fetch 和写库留 D-62」为 1，「刷新（D-61 迁移 C 和 worker，默认关）」改核「刷新（D-61 迁移 C；worker 留 D-62」为 1，另核「api/_community-campus-checks.test.mjs」为 0）；STATUS 原第 14–48 行不动：`N=$(grep -n '^## 第十四批开工背景' docs/community-platform/STATUS.md | cut -d: -f1); sed -n "${N},$((N+34))p" docs/community-platform/STATUS.md | cmp - <(git show 97209532:docs/community-platform/STATUS.md | sed -n 14,48p)` 返回 0。每一条核对先在副本上做一次反向：把对应的改动恢复成 97209532 的原文，核对必须不通过；FINAL 前 1832 行、STATUS 原第 14–48 行和 STATUS_LOG 没删行这三条不变性核对，反向改成在副本里故意违反（改第十四批里的一个字节；改那 35 行里的一个字节；删 STATUS_LOG 的一行），核对必须不通过。
     - 完成线：a–i 都写进对应文件，随第 10 项 d 的材料推送落地；机械核对和反向都按期望。仍开着：无。
  10. **门禁、冻结、推送和收尾。**
     - a. 顺序与提交：先做第 1 项；三个代码分支互相独立，一次只放一个容器（RUNBOOK §1 的资源规则，容器锁 ~/work/illini-dev-env/.containers.lock），容器空着时按 #385 → campus → followups 的先后排，材料随时可做。提交顺序固定：#385 是 c1 → 修前对照 → c2；campus 是 k1（第 6 项 a）→ k2（第 3、4 项和第 6 项 b、c）→ k3（第 6 项 d–g）→ k4（第 5 项）→ k5（第 8 项）；followups 是 f1（A）→ f2（A2）→ f3（W5b）。一个提交只装本条写明的那一项或那几个子项，扣一项不会带走别的项；每一项先过本项的测试再提交；每个提交的变异写成一个脚本，在那个提交刚做完时的 head 上、一次持锁里跑完，恢复后核 sha256。本条写的「单跑」「只跑」某几个测试文件，一律在容器里、持锁跑：`RUN_CMD='cd app && node --test <从 app/ 起的路径…>' $RC <目录> cmd`；连库的 scripts/community-campus-checks.test.mjs 每次核输出 `# skipped 0`（没有 PG17 的环境里连库用例会 SKIP，变异就像是没变红）。每做完一个提交干跑一次 17d（`python3 ~/work/evidence/tools/scan17d.py <基准> [--diff-base <合并提交>] --log`）。<基准> 照 17d 是推送前的远端 head：第一次推送之前，#385 是 4fc14fff（给 c1 的 --diff-base），两个新分支是起点 a60aa563；第一次推送以后一律换成 origin/<分支>，--diff-base 只给这个范围里的合并提交。命中在最新提交里的用 `git <17b> commit --amend` 改；命中在更早、还没推送的提交里的，`git <17b> commit --fixup=<那个提交>` 之后 `GIT_SEQUENCE_EDITOR=: git <17b> rebase -i --autosquash <起点>`：<起点> 在第一次推送之前 #385 是 c1、新分支是 a60aa563，之后是 origin/<分支>。这只改写没推送的提交，和材料 RUNBOOK §8 第 7 步对没推送的提交 `pull --rebase` 是同一种读法，不是 §12 6a「不 rebase 已推送的分支」的例外。rebase 之前核 `git rev-list --merges <起点>..HEAD` 为空；不为空的（例如 PR 报冲突时补的普通 merge）不 rebase，停下交 supervisor；命中在 c1 本身或已冻结的 C 里的，也停下交 supervisor。改完重跑被改那个提交本项的测试和一次 17d 干跑，STATUS_LOG 记新旧 SHA 对照。后跑的检查查出某个还没推送的提交有缺陷的，在当前 head 上补一个只装那一项改动的修复提交（提交说明写明修的是哪个提交），重跑那一项的测试和查出问题的那一步。要扣掉已经提交的提交，一律 `git <17b> revert <sha>`，不重建、不 reset。
     - b. 门禁（每个代码分支的最终 head 上；campus 的「CI 边界命令」另在冻结 C 之前、c 款的冻结 head 上跑一次）：
       - 全量：第 1 项 f 那一行，目录换成这个分支的 worktree，每个 STEP 都 rc=0；另跑 `SMOKE_SPECS="marketplace-responsive.spec.ts:699 --repeat-each=60" $RC <目录> smoke`，60/60。
       - CI 边界命令：照 .github/workflows/ci.yml 第 98–100、121–123 行原样，在 tony-ws 的测试镜像里、不挂 /dev-env 跑，`IMAGE` 取 run-checks.sh 第 36 行同样的值。`D` 必须是绝对路径（双引号里的 `~` 不展开），`G` 照 run-checks.sh 第 38 行算。`--cpuset-cpus=0-3` 让容器里 `os.availableParallelism()` 是 4，node --test 的默认并发就是 3，和 ubuntu-latest 的 4 个 vCPU 一样，ci.yml 的命令文字不用改。第一次用之前单独核 `flock ~/work/illini-dev-env/.containers.lock podman run --rm --cpuset-cpus=0-3 "$IMAGE" node -p 'require("os").availableParallelism()'` 打印 4（它和下面的 CI 边界命令各自取锁，分开跑，不嵌套）；rootless podman 不许设 cpuset、或打印的不是 4 的，去掉 `--cpuset-cpus=0-3`，在 node 命令里加 `--test-concurrency=3`（4 个 vCPU 时的默认值），写进 ⑧：
         ```bash
         D=$(cd <目录> && pwd -P); G=$(git -C "$D" rev-parse --path-format=absolute --git-common-dir)
         flock ~/work/illini-dev-env/.containers.lock podman run --rm --userns=keep-id --cpuset-cpus=0-3 -e HOME=/cache/home -e CI=true -e GITHUB_ACTIONS=true \
           -v "$HOME/.cache/illini-dev:/cache" -v "$D:$D" -v "$G:$G:ro" -w "$D" "$IMAGE" \
           bash -lc 'cd supabase/migrations && shasum -a 256 -c manifest.sha256 >/dev/null && cd ../../app && start=$(date +%s) && node --test ../api/*.test.mjs ../scripts/*.test.mjs smoke/*.test.mjs; rc=$?; echo "CI_BOUNDARY rc=$rc secs=$(( $(date +%s) - start ))"; exit $rc'
         ```
         这条命令自己取锁：单独跑，不放进已经持有 .containers.lock 的脚本或 flock 里（否则会一直等自己）。输出存进 $EV，记 `# tests`、`# fail`、`# skipped` 和秒数。必须 rc=0、fail 0；tests 与同一 head 上全量的 TEST 行相同（campus 的冻结 head 上没有全量，和同一 head 上 `$RC <目录> install test` 的 TEST 行比），不同的逐个解释。fail>0 时：唯一的失败是 scripts/ci-first-release-supervised-host.test.mjs 第 133 行那条、报错原文含 `supervised_operation_timeout` 的，是已知偶发（FINAL 第五批 ⑥：全量并发下偶发，#370 的 CI run 43509639602 也红在这里，单独连跑 5 次都过，根因没查；这个测试 2026-10-26 以后没改过），重跑整条命令一次，以重跑为准，两份输出都存 $EV，STATUS_LOG 记一行「main 上同样不稳定（FINAL 第五批 ⑥）」；重跑又红，或有别的失败的，在同一个目录和 ~/work/confirm-main-a60aa563 上用同样的容器把每个失败的文件各单独跑 3 次，原文交 supervisor 判，判定之前照 rc≠0 处理（基线上照第 1 项 f 末尾那一款，分支上不冻结 C、不推送）。CI 的 boundary-tests job 上限 45 分钟（ci.yml 第 79 行）：tony-ws 的秒数只作参考，超过 B_CI 加 600 秒的写进 FINAL ⑥；真实用时以 PR run 的 `gh run view <id> --json jobs` 里 Boundary regressions 的 startedAt、completedAt 为准（main 的 run 45768847900 是 3 分 41 秒），FINAL ⑥ 写这个时长。
       - 预期计数（全部相对第 1 项 f 的基线，逐文件对账）：#385 是 TEST + 1、smoke + 4；followups 是 TEST + 7、smoke + 3；campus 是 TEST + 25（k1 +1，k2 +12，k4 +11，k5 +1）、smoke + 0；被记【跳过】的提交照实扣掉。对账办法：每个改过或新加的测试文件，在 worktree 的 app/ 下单跑 `node --test <文件>` 记 `# tests`，减去同一文件在 a60aa563 上的值（新文件为 0），加起来必须等于总差值；smoke 用 Running N 的差值逐个 spec 核（#385 的 pages.smoke +4，W5b 的 community-event-layout +3）。对不上的写明原因，不靠改计数凑。三个分支在 tony-ws 上都必须：TEST fail 0、skipped 1、pg_skips 0；smoke 0 failed、skipped 同基线；巡检 68 条 0 失败；抬头点名的 spec 0 失败；smoke 日志里 `Failed to scan for dependencies`：#385 为 0（第 2 项），campus、followups 恰好等于基线的条数（预计 1：这两个分支不合 main，#385 的修正不在它们上面），条数不同或报错文字变了的，原文记进 STATUS_LOG 交 supervisor；主包、event 分包与基线相同（三个分支都不改 app/src 以外的打包输入，#385 的 useAppToast 只影响 H5），不同的写进 STATUS 主包表并解释。只在分支上失败、而且分支没改过它所在 spec 的，照 D-56 第 5 项在分支和 ~/work/confirm-main-a60aa563 上各连跑 3 次判。
       - PR CI：推送以后，PR CI 每个不被跳过的 job 都必须 success，记 run 号（`gh run list --branch <分支> --event pull_request --limit 1 --json databaseId,headSha,status,conclusion`，`gh run view <id> --json jobs`）。PR 上的 public smoke 连 staging（ci.yml 第 392 行），启动浏览器之前跑 verify-public-read-schema（第 427–429 行）；verify-deployed-rpcs 只扫 app/src、只在合并后的 authenticated smoke 里跑（第 465–467、527–528 行）。三个分支都不加 app/src 里的 supabase.rpc 调用、不加探针，所以 PR 和合并后的 CI 都不依赖 staging 有没有 C；管理页不在挂载时发请求的规矩照旧。PR CI 红了而 tony-ws 绿的，先假设「跑的不是同一件事」（/dev-env 上的 axe、staging 而不是 stub、Chromium 对 webkit、默认并发；PR 的合并引用里含有比分支起点新的 main，例如 supervisor 中途合了本批另一个 PR，这时 `umask 022` 后 `git -C ~/work/illini worktree add --detach ~/work/confirm-mergeref-<分支简称> origin/<分支>`，在里面 `git merge --no-commit --no-ff origin/main`，先 install 再复现，不提交；用完先 `git -C <那个目录> merge --abort`，核 `git status --porcelain` 为空，再 `git -C ~/work/illini worktree remove <那个目录>`，不带 --force，仍被拒的原样留着、STATUS_LOG 记一句），查清再修，修复照 a 那一款补提交，用第二次推送。失败的 job 在 tony-ws 上复现不了、失败点在 staging 网络或第 1 项 f 记下的不稳用例里的，不算代码红：照材料 RUNBOOK §7 第 2 种办法，请 supervisor 转 Eric 点「Re-run failed jobs」，不占推送次数；只有 supervisor 同意时才用第二次推送推空提交（campus 的空提交照样要满足 d 里 C、_ops、manifest 的 diff 为空）。记结论之前核 run 的 headSha 等于刚推的 head（#385 上已有 4fc14fff 的 run 45529252152，不算本批）。
     - c. L-SQL 和冻结 C（campus；lsql-replay.sh 挂的是工作区的 supabase/，所以 k2 提交前可以先早跑一次，正式结论以 k2 提交以后、`git status --porcelain -- supabase scripts/fixtures` 为空时跑的这一次为准，这次所在的 head 下称 L 头）：`$LSQL ~/work/illini-campus-20261127 20261120100354 20261120122054 20261122035253 20261123201501 20261125004742 <C 时间戳>`：files=188 replayed=188 errors=0 done=1 rc=0；P3_TOTAL、EV_TOTAL、MEV_TOTAL、SYNC_TOTAL、CAP_TOTAL 等于 B_LSQL；CAMPUS_TOTAL cases=11 pass=11 fail=0，逐例照抄；链内的 PRECHECK_C、VERIFY_C 都通过。然后用第十四批那份 controls 脚本的副本（~/work/evidence/D60/lsql-replay-controls.sh 复制到 $EV；原脚本和 appendix/env 的存档不改）。副本的回放后钩子按下面第 1–6 步重写（第 7 步另跑一次），B 专用的步骤（VERIFY_B 的负对照、REGRESSION_B 的变异轮等）一律删掉；`$LSQL` 退出时就删容器，所以所有对照都在钩子里、趁容器还在时做。重写后的钩子放 $EV，sha256 写进 STATUS_LOG。回放完、C 已应用之后在同一个容器里依次跑：
       1. VERIFY_20261125004742 通过，NOTICE `community_event_sync_cap_verified`；
       2. VERIFY_20261122035253 通过，NOTICE `community_member_events_switch|enabled=f`；
       3. VERIFY_reply_notice_switch.sql 通过，NOTICE `community_reply_notice_switch|enabled=f`；
       4. PRECHECK_C 照设计报错，第一条是 `community_campus_checks_precheck_already_applied`；
       5. VERIFY_C 的五个负对照（照第 4 项那条 node 用例：md5 改一位的副本 → `_body`；GRANT 给 anon → `_grants`；VOLATILE → `_attributes`；PARALLEL SAFE → `_attributes`；改名 → `_missing`），每个恢复后 VERIFY_C 再通过；
       6. REGRESSION_C 的变异轮：在同一个容器里用 CREATE OR REPLACE 换 apply_campus_event_check 的函数体（从 C 文件生成，每个变异一个单独的 psql 调用），跑 REGRESSION_C，记下哪几例红，再恢复 C 的定义、重跑 REGRESSION_C 和 VERIFY_C 都通过：去掉 `IF rolled THEN` 那段写回 → 恰好 series-rolls 红；missing_checks 那个 CASE 里 12 小时边界的 `<=` 改 `<` → 恰好 not-found-walk 红；EXCEPTION 子句只接 'ZZ999' → 恰好 refused-place 红。
       7. 管理端变异回放：在工作区 C 的 `COMMIT;` 之前临时加一行 `ALTER FUNCTION public.admin_execute_mutation(text,uuid,text,text,jsonb) SET statement_timeout = '5s';`，再跑一次 $EV 里的 controls 副本，这次钩子只跑第 2 步：第 2 步必须报错、第一条以 `community_member_events_function_attributes:public.admin_execute_mutation(text,uuid,text,text,jsonb):` 开头，这次回放 rc≠0 是预期（这次变异下 VERIFY_20261122035253 应当报错）；恢复 C、核 sha256 回到 37ca561a…。这证明 C 一旦碰管理端，正在用的开关前提就失效。
       负对照报出别的错误、或变异轮红的集合不对的，说明 VERIFY_C 或 REGRESSION_C 有问题：照 a 那一款只改这两份文件，重跑本项和第 4 项那条 node 用例。C 不改（它的字节、sha256 和 md5 由第 3 项钉死，临时变异除外）；查出 C 本身有缺陷的，停下交 supervisor。修两轮仍不符的，原文记进 STATUS_LOG 和 FINAL ⑥ 交 supervisor，不再等，C 照下一段冻结（抬头列的 STOP-14 例外），FINAL ② 第 3、4 项那一行记「负对照、变异轮或第 7 步未全部按期望，见 ⑥」。第 7 步不符的不改任何文件（VERIFY_20261122035253 已冻结），原文照样记，也不挡冻结。
       冻结 C 的时点：本项全部按期望（不符的照上一段），并且在同一个 head H 上 `$RC <目录> install test` 和 CI 边界命令都通过、`git diff <L 头> H -- supabase scripts/fixtures` 为空之后。H 可以就是 L 头，也可以在它之后：k3–k5 不碰 supabase/ 和 scripts/fixtures/，可以在冻结之前提交，不必等。H 记作冻结 head。冻结时把「<C> 冻结」、冻结 head，以及 C、PRECHECK_C、VERIFY_C、REGRESSION_C 四个文件的 sha256 写进材料 STATUS_LOG（ENGINEERING §11：托管应用之前要记迁移和三个伴随文件；随第二次材料推送公开）。这和 D-58 到 D-60「冻结记录先推进材料、再推代码」的顺序相反，是材料只有三次推送的结果：C 不在任何托管库，Eric 只在合并之后应用，C 的 sha256 也随 campus 分支 manifest 第 191 行一起公开（⑧ 记这一条）。冻结以后不再改 C、三份 _ops 文件和 manifest 第 191 行；最终门禁查出 C 本身的缺陷的，不改 C，停下交 supervisor（只能另起迁移 D）。冻结之后 head 每变一次，`git diff <冻结 head> HEAD -- supabase scripts/fixtures` 不为空的重跑本项，STATUS_LOG 追加一条「冻结复核」。
     - d. 推送。每次推送、开 PR、改 PR 正文之前都照第 9 项 g 的新 17d 扫描，推后核 `git ls-remote origin <远端 ref>` 等于 scan17d.log 里最后一条符合那三个条件的记录。每次代码推送之前另 `git fetch origin`，照抬头 main 前进那一款判 `<起点>..origin/main`，判为后一种的三个代码分支都不推送。推送前核 `git status --porcelain --untracked-files=all` 为空、`git diff a60aa563 -- <七条冻结迁移> .github vercel.json` 为空（材料分支只核前一条）。材料分支的扫描得 exit 2、逐条判为误报的，[OMO自决] 要和被推的内容在同一个提交里。从预扫到正式扫这一段只由主会话做：开始之前先等在跑的子任务结束，期间不派子任务、任何分支都不跑 17d 干跑，免得别的记录占掉预写的行号。先不带 --log 预扫一次，把 [OMO自决] 写进 STATUS_LOG（行号写 scan17d.log 当前行数加 1，即下一条记录的行号），用 `git <17b> commit --amend` 并进这次要推的最后一个提交（它还没推送；第二次推送时就是 FINAL 和 STATUS 那个提交），再带 --log 正式扫；正式那条必须正好落在这一行、exit 2、⑤ 条数与预扫相同，不同的改 [OMO自决] 后重来。快进核对：已有远端 ref 的先 `git merge-base --is-ancestor origin/<分支> HEAD` 返回 0（不是 0 的停下交 supervisor，不 force push）。任何代码分支的第二次推送之前，在要推的 head 上照 b 重跑全部门禁（全量、:699 六十轮、CI 边界命令）；campus 的这个 head 与冻结 head 在 supabase/、scripts/fixtures/ 上有差异的，另照 c 追加「冻结复核」。次数上限：
       - #385：推送 ≤ 2（第一次带上 c1 和 c2；第二次只修 CI），`git push origin codex/community-smoke-fixture-20261124`；PR 正文追加 1 次：`gh pr view 385 --json body -q .body > $EV/pr385.before.md`，新正文写到 $EV/pr385.body.md，`scan17d.py … --text $EV/pr385.body.md` 扫过后用 REST PATCH 写（`gh api -X PATCH repos/<owner>/<repo>/pulls/385 -F body=@$EV/pr385.body.md`；`gh pr edit` 在本仓库会因 Classic Projects 的弃用字段失败），读回逐字比较。
       - campus：推送 ≤ 2，草稿 PR 1 次。第一次推送之前核：~/work/illini-docs 的 STATUS_LOG 里已有第 10 项 c 的「<C> 冻结」记录（冻结 head 和四个 sha256，可以还没推送），并且 `git diff <冻结 head> HEAD -- supabase scripts/fixtures` 为空，或者冻结之后已有对应当前 head 的「冻结复核」；不符的不推。第一次在最终门禁之后一次推完：`git push -u origin codex/community-campus-checks-20261127`，`gh pr create --draft --base main --head codex/community-campus-checks-20261127 --title "feat(community): refresh campus events one by one behind a switch that ships off" --body-file $EV/pr-campus.body.md`；第二次只修 CI，并且 `git diff <第一次推送的 head> -- supabase/migrations/<C> supabase/_ops supabase/migrations/manifest.sha256` 必须为空。
       - followups：推送 ≤ 2，草稿 PR 1 次（标题 `test(community): pin the sync error guards, the deadline log and the sidebar breakpoints`）；第二次只修 CI。
       - 材料：≤ 3。第一次在第 1 项之后：第 9 项 a、d（阻塞，第 31、37、41 条除外）、g（17d）、h（§3 表和 6b）和这时已经做完的其余几项；第二次在所有代码推送和 PR CI 都有结论之后：STATUS（含各分支远端 head、run 号、C 的冻结记录和阻塞第 31、37、41 条）、FINAL「第十五批（D-61）」和第一次没赶上的各项，同一个提交，推之前用代码分支的最终 head 复核所有 file:line；第三次是收尾的 STATUS_LOG。需要第四次的停下，等 supervisor 通知。
       PR 正文用英文，写清做了什么、测了什么、本批不做什么（campus 写明：C 没有应用到任何托管库，合并不要求 staging 先有 C，应用照根 RUNBOOK 新节，开关默认关、白名单为 []），不写路径、账号、邮箱、核查发现和号池事件。三个 PR 都不转 ready、不改 base、不合并。
     - e. 截止：
       - 检查点：从 STATUS_LOG 第一条 D-61 记录起 24 小时，第 3 项的完成线还没达到（node 测试和第 10 项 c 的 L-SQL 没在同一个 head 上全绿）的，第 5 项整项挪到 D-62，记【跳过】，原因写「检查点」；不压缩 C 的测试。
       - 软截止 2026-11-29 12:00 CT：还没进最终门禁的分支，按下面的顺序把没做完的项或子项记【跳过】：8（k5）→ 7-A2（f2）→ 第 6 项 a 里对 P3+P4 节的追加断言（只在 k1 还没提交时适用：k1 改成对 P3+P4 调用 `checkRelease` 时传 `deep: false`，只核前两张表；k1 是 campus 的第一个提交，已经提交的照下面「算做完、保留」）→ 第 9 项 i（STATUS_LOG 更正；材料分支没有最终门禁，三条更正还没提交的就按这里砍）→ 7-W5b（f3）→ 7-A（f1）→ 第 6 项 g 和 f 的删段 → 第 5 项（k4）。不砍：第 1、2、3、4 项，第 6 项的拆段、C 的发布节和计数，第 9 项其余，第 10 项。到点一次全部记，顺序只是记录的顺序；按子项算，已经提交的算做完、保留，没跑完的变异接着跑；没提交的改动收进永不推送的 wip 分支（STOP-6b）：先核 `git status --porcelain --untracked-files=all` 列出的都是这个子项的文件（有别的就停下交 supervisor），`git switch -c wip/d61-<分支简称>-skipped-<子项>`、`git add -A`、`git <17b> commit -m "<一句话，写明这个子项没做完、D-61 软截止>"`，再切回原分支，核工作区 0 行；不 stash、不 reset、不 clean。三个代码分支互相独立，一个分支停下不挡另外两个。
       - 硬截止 2026-11-30 12:00 CT：没开工的记【跳过】（第 9 项（已在软截止记【跳过】的 9 i 除外）、第 10 项 d–g 的材料、FINAL、STATUS 和收尾不算新开工，照做）；已开工的跑完当前门禁，判为通过才推送，不过的不推这一步的提交（BACKLOG §0.5 第 1 条），STATUS_LOG 记停在哪一步和日志名。
       - 任一项或子项记了【跳过】，第 9 项和 FINAL 里引用它的句子同一批改写成「未做（【跳过】，原因）」，不留指向不存在的提交、小节或测试的引用。
       - 第 5 项记了【跳过】的：k3 不写 6 e 那一节和告警表那一行，6 g 不加 `COMMUNITY_SYNC_CAMPUS_EVENTS` 那一行（没有代码读它）；k3 已经提交的，照 a 那一款补一个只删这三处的修复提交，不 revert 整个 k3。campus PR 标题改成 `feat(community): add the campus event check functions (migration C); worker deferred`，正文写 worker 留 D-62。followups 的 PR 标题只写实际做了的子项。
     - f. 收尾：用 create_goal 设目标，范围是本条第 0–10 项，完成线是 FINAL「第十五批（D-61）」和 STATUS 在同一个提交推送；按 D-42 第 8 项建一个 3600 秒的续跑提醒（先 list，只留一个）。子任务照 §12 第 17 条起（omo-steer.sh：派出前、派出后和每次发 steer 之前都 check，STATUS_LOG 每次记结果），并照第 0 项带 category。FINAL「第十五批（D-61）」用八节格式：
       - ① 起止与 SHA 范围：main、材料、#385、campus、followups 五行（#379、#380 写已合并的 squash SHA 和审过的 head），远端 SHA 和 PR 状态推送前用 `gh pr view`、`git ls-remote` 复核；
       - ② 完成的任务：D-61.0–D-61.10 各一行，加最终检查表（三个分支的门禁日志名、CI 边界命令的秒数、L-SQL 日志名、PR run 号）；逐文件增量表把新增和删除的用例分开列；末尾是第 9 项 j 的「更正第十四批」；
       - ③ [OMO自决] 清单（两种括号写法都要找全）；
       - ④ 等 Eric 或 supervisor 的清单，逐条写，每条附 supervisor 的建议（建议不是批准）：
         1. 应用 C：staging 先、生产后，照根 RUNBOOK「Community campus checks release」PRECHECK_C → APPLY → VERIFY_C，再重跑 VERIFY_B、VERIFY_20261122035253、VERIFY_reply；应用之前核 C 和三个伴随文件的 sha256 等于 STATUS_LOG 的冻结记录（ENGINEERING §11）。新节要求两个开关都关着才开始，所以建议两库都应用完 C 以后，再开回复开关（第 5 条）和成员开关（第 6 条）。建议在 campus PR 合并之后做，由 supervisor 照新节配执行脚本（现有那份只覆盖 P3/P4 那次发布，不能拿来跑 C；托管端点不返回 NOTICE，新脚本要在第 5、6 步之后各读回一次开关行；OMO 不跑执行脚本，也不连任何托管库），Eric 逐库放行；staging 其余漂移不先对齐，C 的 guard 不依赖它们。
         2. D-33：读完使用条款，选定白名单（候选 3715、7）。建议这之前保持 []，之后用单独一个 PR 填白名单，排在导入（迁移 D）上线之后。
         3. 真实 GET（P4.7 DoD ⑥）：授权对选定日历的若干条单条 ICS 各请求一次，同时查被撤下的活动返回什么（ENGINEERING §13 缺口 8）。建议由 supervisor 在 Mac 上做，不交给 OMO。
         4. `COMMUNITY_SYNC_CAMPUS_EVENTS=1`：建议本批之后也先不开；前提是 C 已在生产 VERIFY、白名单已发布、导入路径已上线。
         5. 回复通知开关前提 3（根 RUNBOOK 第 813–816 行）：建议改成「P3 H5 已发布，且没有任何用户安装的小程序版本」；建议两库应用完 C 之后再开（第 1 条）。
         6. 成员活动开关：要定 D-28 的轮值人、前提 4 的书面决定和 STATUS 第 30 条。建议先做 Default_Ignorable 那条前向迁移（D-62），并在两库应用完 C 之后再开（第 1 条）；这个开关要早于导入的，迁移 D 必须另带一份成员开关 VERIFY。
         7. E6：建议现在就登录拿两个 profile id，设 Production 环境变量，随下一次受监督的 H5 发布生效（那次发布会带上 #385 的 useAppToast 改动和默认关着的 worker）。
         8. E8 / P4.3：外部维护者那段是整条路里最长的，照旧推进。
         9. CAACI 同步预挂：建议不预挂，等 P4.3 上线。
         10. P3.7 DoD ① 和 E4 的 PR 留言：建议接受 STATUS_LOG 的 [supervisor 记录] 作为替代，不再对外写入。
         11. P4.11a/b 的拆法：建议确认，DoD 照第 9 项 e。
         12. CI 镜像步骤：建议放弃；70 分钟上限下实测用时 30–40 分钟。
         13. OMO 账号：login-3 已由 Eric 定为「留着排最后」；两个失效的 SIWC 槽位（default、login-2）删不删仍等 Eric；login-4、login-5 的上限 supervisor 暂定 85%，Eric 可改。建议两个 SIWC 槽位等 CAACI 两个号连续用满一周、没有掉登录再删。
         14. iPad：在生产 dpl_H8f7 上看一遍。
         15. 删分支：codex/community-restricted-20261113、codex/community-p3-20261120、codex/community-events-20261120、codex/config-smoke-timeout-20261125 删不删由 supervisor 或 Eric 定，删了不能撤回。建议等本批三个 PR 合并、main 的 push CI 绿了再删；删之前用 `gh pr list --state open --json headRefName,baseRefName` 核没有开着的 PR 以它们为 head 或 base。
         16. C 合并进 main 与 C 应用到托管库的先后：建议先合并、后应用。campus 分支不加 app/src 的 RPC 调用和探针，PR 和合并后的 CI 都不依赖 staging 有没有 C；开关不是 '1' 时 worker 不调任何学校 RPC（worker 测试第一条证明）。这与根 RUNBOOK「Schema-coupled release order」（先应用、后合并）不同；新节末段只写条件（没有客户端调用这三个函数时，合并不要求两库先有 C；生产跑完那一节之前开关不设；这期间 schema-drift-probe 把三个函数列为缺失是预期内的），先后由 Eric 定；D-62 加了第 11 行客户端和探针以后，合并之前两库都要先有 C（第 9 项 f）。C 由 supervisor 照新节配执行脚本，Eric 逐库放行。
         17. npm audit 的放行到期：ci.yml@a60aa563 第 211 行给 vite 公告 GHSA-8g5g-mxqh-grgj 的放行到 2026-12-13。三个 PR 都不改依赖，PR CI 跳过审计；合并后 main 的 push run 一定跑审计（第 151–153 行），2026-12-13 以后合并的，Boundary regressions 会红、production-release-readiness 拦住发布，与 PR 内容无关；2026-12-14 起每周一的定时 run 也会红。建议三个 PR 的合并和下一次受监督的 H5 发布排在 2026-12-13 之前；来不及的，先由 Eric 定这条公告怎么处理（升级，或另开 PR 改放行日期），再合并。
         另起一行「【supervisor 做】合并三个 PR（#385 必须等名单提交的 CI 全绿）。main 的分支保护要求合并前分支是最新的（strict），main 的 push run 又会被下一次 push 取消，所以串行合并：合一个，等 main 的 push run 七个 job 全部 success；下一个 PR 在 OMO 对它的推送都结束以后用 GitHub 的 Update branch 更新，选 merge、不选 rebase（各提交和 C 的 SHA 不变，FINAL 里记的 SHA 仍成立），等四个必需检查和 public smoke 通过再合；第三个照同样做。最后是下一次受监督的 H5 发布」。
       - ⑤【硬】与【暂停推送】事件：照 D-57 第 2 项对材料、#385、campus、followups 四个分支各写「推送 N 次、有扫描记录 N 次」，PR 正文写入和开 PR 各另写；材料那一行把收尾的第三次也算进去，写明它在本节之后；
       - ⑥ 未测项与风险，其中必写：撤下的活动返回什么仍未知，空 VCALENDAR 报 bad_ics，这类行永远撤不下来；C 没有应用到任何托管库，worker 没有发过真实请求；第 3 项系列顺延五种反例的结果；revision 的读方；三个分支 CI 边界命令的秒数和 PR run 里 Boundary regressions 的时长；第十四批 ④ 第 3 条、⑥ 第一条的托管默认 ACL：两库的 VERIFY_A、VERIFY_B 已钉 proacl 并通过（D-61 第 0 项），不再是未测项；第十四批增量表的净数含删除：desktop spec +13−2（search、login 两档），sync 测试 +8−1（原「finish failures log once…」拆成三条）；第十四批 minor 的去向表（修了的写修在哪一项：rpcFailureCode 守卫和 deadline 日志 → 7-A；投影只读 A → 7-A2；根 RUNBOOK claim_failed → 6 f；§9.3 的 ALTREP 和 400 场、§9.2 第 692 行「A 和 B 仅提供三个函数」→ 9 f；发布清单不解析步骤表 → 6 a；W5b 只钉 768 → 7-W5b；FINAL 增量表不分新增删除 → 本批 ②；registerToastHost 的依赖扫描报错 → 第 2 项；17d 的 exit 2 和复核行 → 9 g；第二次 17d 命中没有标签、③ 漏 L470、L521 截图那句 → 9 i、9 j；STATUS 阻塞第 31 条 → 9 d；pages.smoke 第 201 行那句注释 → 第 2 项 c2；阻塞第 1 条缺 #382–#384 → 不成立（STATUS.md 第 256 行末尾本来就有那句补充）；#380 正文删掉的限制 → 不改正文，见更正第十四批 ⑥。没修的写理由：claim、finish 外层判断 SyncDeadlineError 的 Proxy 逃逸现实里走不到；PRECHECK_B 少 to_regclass，已在两库跑完；VERIFY_B 不查 proparallel、procost（已在两库跑完；VERIFY_C 已查，第 4 项）；desktop spec 第 124–141 行缩进（断言逐条等价，只为缩进再改一次已合并的 spec，没有行为收益）；requireAuth 在 initializing 期间点了没反应，D-60 W2 就要求与广场一致；P3+P4 节合并当天那段缺合并门槛句，那次发布已经做完）。第十四批核查按 OMO 的记录接受、没有复跑的：c4 另外四个变异（SECURITY DEFINER、STRICT、search_path、178 天，L505）、W4a 和 W4b 规定的变异（L516、L517）、c3 早跑的 L-SQL（L498）；P3、P4 已在两库应用并 VERIFY 通过，本批不复跑。核查另记的三个 nit 只记录、不改：ENGINEERING 第 809 行写「通常」、根 RUNBOOK 第 937 行写「usually」，说的是同一件事；第十四批 ⑥ 没点名 E13 悬空和 tony-ws 的 P4 目录，P4 已合并上线，那个目录本批退役只读（第 1 项 d）；FINAL 第十四批 ② 写了「现场差异另记」，其实没有差异，第十四批不回改。⑥ 的去向表、没修的理由和 ⑧ 各条都照抄本条原文，17d ⑤ 命中时按 DECISIONS.md 里能 git grep 到的原文判误报；
       - ⑦ 下一批（不接 BACKLOG；候选是迁移 D 和管理端导入、第 11 行客户端和三条 public schema 探针（两库都有 C 之后再合并，第 9 项 f）、Default_Ignorable 那条迁移）；另写一句：SPEC 第 1376 行「最早可走通：P4.11（生产）」还是旧编号，SPEC 不在本批授权改的文件里，留下一批（第 594 行标题里的「P4.1–P4.11」是区间，不改）；
       - ⑧ 代 Eric 定的事，每条写选了什么、理由、怎么撤回：C 只做刷新、不含导入（理由见第 3 项开头）；门复用 A 的 claim/finish('campus', 30 秒)；领取写租约、排除 hidden；系列顺延的判据；login-4、login-5 上限 85%；17d 认 exit 2 加 [OMO自决]、排除带 kind 的行；P4.7 DoD ⑥ 末句改成核单条 ICS；新节名和 RELEASED_THROUGH；#385 详情显式写 []；第十四批的测试尾巴单开一个分支；根 RUNBOOK 的 NOTICE 句改成托管端点的判定；删去 B 之前才用的恢复 SQL；学校的 26 小时灰字维持 D-59；C 的冻结记录随第二次材料推送公开、晚于 campus 推送（撤回：以后的迁移照旧先推冻结记录）；BACKLOG 先按 P4.11a/b 拆写（撤回：并回一节，④ 第 11 条）；E4 和 P3.7 DoD ① 的 PR 留言改由 STATUS_LOG 的记录代替（撤回：Eric 要留言的由 supervisor 补发，④ 第 10 条）；#385 第 201 行注释在 c2 里一起改（撤回：另一个提交改回）；ENV_CHECKLIST 不加「api/ 每个 COMMUNITY_* 读取点都有一行」的覆盖断言（理由：campus 分支上 api/ 只读这三个 COMMUNITY_* 变量，第 6 项完成线的 grep 已核三行都在，加测试会扩大本批范围；撤回：D-62 加新变量时一起加）；第 10 项 b 用了 `--test-concurrency=3` 代替 `--cpuset-cpus` 的，写明原因（撤回：回到不加参数的原命令）。
       推送之后再结束目标、取消续跑提醒、`git -C ~/work/illini worktree remove ~/work/confirm-main-a60aa563`（不带 --force；被拒就留着），追加一条 STATUS_LOG 记这三件事和 remove 的结果，照 17d 扫描后推送（材料第三次），停下。不从 BACKLOG 往下接任务。
     - g. 十六进制核对（机械，写成 $EV/hexcheck.sh，不进仓库，第一行 `export LC_ALL=C`）：取 campus 最终 head 的 `supabase/migrations/manifest.sha256` 第一列作名单；对 FINAL 第十五批全节、三个 PR 的新正文各核两件事：① `grep -oE '\b[0-9a-f]{64}\b'` 找出的每一个都在名单里；② `grep -oE '\b[0-9a-f]{50,63}\b'` 的个数为 0。对照（FINAL 只写前 8 位，正文里本来没有完整值）：先往副本里插入 manifest 名单里的一个完整值，① 必须通过；再删掉它的两位，② 必须报红；恢复后变绿。_ops 文件和 RUNBOOK 表里的发送内容 sha256 不在 manifest 里，所以只写进根 RUNBOOK 和 STATUS_LOG，FINAL 只写前 8 位。
     - 仓库仍是公开的，安全补充照旧：核查清单原文、账号邮箱、口令、凭据、以家目录开头的绝对路径（17d ③）和执行脚本的路径不进仓库、提交说明、PR 正文和评论。
     - 完成线：三个代码分支和材料分支都按 d 推送并核过远端；FINAL 第十五批和 STATUS 同一个提交；g 的核对通过；目标结束、提醒取消。仍开着：④ 列的全部事项；迁移 D 和第 11 行客户端（D-62）。
- **D-62 第十六批：迁移 D（学校活动改成版主粘贴链接导入一次、手动刷新，删掉定时复查）和 C+D 两库九步发布节；管理端导入、预览、刷新和限流；删 worker 的学校路径；详情第 11 行、署名、「非学校官方」标注、回链、探针和白名单 3715 单开一个 PR；report-views 定位修正；第十五批更正写进材料**（2026-12-07 CT，Claude（supervisor 会话）按 D-43 定并写入）：依据是 Eric 2026-11-20 03:17 CT 原话「可以，所有东西我都批准了，你继续弄吧，反正还有额度，直接猛攻」；2026-11-27 弹窗选「现在依次合三个」「合完就发布」「等 D-62 和迁移 D 一起」；2026-11-28 弹窗选「先上线，被要求就撤」「关掉，改版主手动刷新」，并答 Webtools「没登录过」、玉米地和 CAACI「都不是 RSO」；2026-12-07 原话「好的，你继续操作吧反正，尽量先用号池里面的跑任务」。【硬】条照旧高于本条。【硬】条里只放开一条具名例外，即「D 的 9c 例外」（【硬】条 §12 9c 的具名例外，写法照 D-58 第 4 项）：只限 <D>、PRECHECK_/VERIFY_/REGRESSION_<Dts>_community_campus_manual.sql 和 manifest.sha256 第 192 行。在第 9 项 c 写明的冻结之前，推送过也可以用新提交修改（不 rebase、不 force push），每次修改都在 STATUS_LOG 记新旧 sha256。依据：D 不在 main 上，也不在任何账本里。冻结以后要改，只能另起迁移 E。有效到 FINAL 第十六批推送为止。第 8 项 g 把这条同步进材料 RUNBOOK §12 9c。八条冻结迁移 20261112120000（e2a85c3e…）、20261114015420（0dc2ceaf…）、20261120100354（c2a18ee8…）、20261120122054（a8c0e083…）、20261122035253（b93ea1ed…）、20261123201501（A，bb2f91e6…）、20261125004742（B，80395cc7…）、20261127175345（C，37ca561a…）一个字节都不改；manifest.sha256 第 1–191 行不改，只在 α 末尾追加 D 那一行（第 192 行）；C 的 PRECHECK、VERIFY、REGRESSION 三份 _ops 不改。D 在第 9 项 c 写明的时点冻结一次。行号一律指 c3b6ae6b（代码，main）和 e535c8a9（材料）。本条只追加在 DECISIONS.md。代码块整体多缩进的空格照 D-61 抬头那一款去掉。记号：`$EV` = ~/work/evidence/D62；`<Dts>` = D 的 UTC 时间戳（第 3 项 a 生成，晚于 20261127175345）；`<D>` = `<Dts>_community_campus_manual.sql`；`<17b>` 照 RUNBOOK §12 第 17b 条；`$RC`、`$LSQL` 同 D-61；「CI 边界命令」见第 9 项 b。本条写明的非【硬】例外只有：
  - 分支：三个新代码分支，名字照写（日期是本条下发日，supervisor 若改日下发，下发前把本条里的 20261207 统一替换）：followups `codex/community-b15-followups-20261207`（~/work/illini-b15-followups）、α `codex/community-campus-import-20261207`（~/work/illini-campus-import）、β `codex/community-campus-client-20261207`（~/work/illini-campus-client），各开草稿 PR 一次，base main，都从 c3b6ae6b 起、互相独立，没有叠起来的 PR，不用 `-s ours`。不从已合并的三条远端分支（1a5dd986、999999db、2aaa624a）续：它们的 head 是 Update branch 做的合并提交。D-61 的三个 worktree（~/work/illini-smoke-fixture、~/work/illini-campus-20261127、~/work/illini-b14-followups）从本条起退役、只读。
  - main 前进：照 D-61 抬头那一款，起点换成 c3b6ae6b；supervisor squash 本批 PR 之一照前一种处理。
  - 第 3–7 项在依赖没有全部「通过」时开工（BACKLOG §0.1 第 2 条）：P4.7 第四步只做本条写明的部分。
  - 改已有断言或钉值，只限下面这些，不算 STOP-14 的删断言（被删断言对应的代码同一提交删掉）：
    - α：README.md:91「仓库当前共有 188 个」→ 189，并在列表里加 D 一项；scripts/release-migration-count-boundary.test.mjs:37 `assert.equal(sqlCount, 188)` → 189（第 3 项 h）。
    - α：scripts/community-release-checklist-boundary.test.mjs 照第 4 项 b 改写；:113–121 第一条测试一个字节都不改。
    - α：api/_campus-ics.test.mjs:96 `{ rows: [original] }` → `{ rows: [original], skipped: 0 }`；:255–256 换成循环（第 5 项 a、b）。
    - α：api/_community-events.test.mjs:271 的期望 `{ error: 'bad_ics' }` → `{ error: 'campus_link_invalid' }`（第 5 项 d）。
    - α：api/_community-campus-checks.test.mjs：a3 把 :106、:128 两条改成直接测 fetchCampusEvent（:115 的 UA 期望随之改成新 UA，断言见第 5 项 c），删 :30、:116–117、:125；a4 删 :64、:73、:93、:144、:173 五条和只为它们存在的辅助代码（行号见第 5 项 g）；api/_community-events-sync-worker.test.mjs 删 :9 数组里的 `'COMMUNITY_SYNC_CAMPUS_EVENTS'`、:38、:63（campus 分支那一行）、:65–70、:248–312，换成一条；scripts/community-campus-checks.test.mjs:12 的 import 和 :315–367 那条改成直接调 claim、fetchCampusEvent、apply，删 :357（sync 返回值）和 :361 sync_state 断言（第 5 项 g）。
    - α：api/_admin-event-actions.test.mjs:246 的列循环加四个列名（第 5 项 e 的 select 改动，随第 6 项在 a8）。
    - α：app/smoke/community-event-console.test.mjs、community-event-console.spec.ts 的夹具行补四个键（第 6 项）。
    - β：api/_community-events.test.mjs:89 `assert.deepEqual(CAMPUS_CALENDARS, [])` 改钉 3715 一条，:88 标题、:90、:258 改成显式传 `[]`；api/_community-events-sync-worker.test.mjs:249–250 的 source_key 前缀和 :290 标题（第 7 项 d）；scripts/public-read-schema.test.mjs:22–23 注释和 13 → 18；app/smoke/community-event-freshness.spec.ts:92–107 的循环改成 caaci、campus 显示；community-events.spec.ts:315 改新署名全文、:412、:505 的 named() 末尾加声明、:350 那条加首页声明计数；pages.smoke.spec.ts:201、:249 两句注释；community-event-layout.spec.ts:56、:71 两条加 `.evc-note` 的右边界和遮挡检查（第 7 项）。
    - followups：app/smoke/community-report-views.spec.ts:64 一行换两行（第 2 项）。
    - 测试辅助（不是断言）：scripts/fixtures/community-member-events-database.mjs 只在末尾追加一个导出（第 3 项 j）。
  - 第 4 项整节替换根 RUNBOOK.md:769–830「Community campus checks release」，在 :851–881、:1095–1104 两节各加一条前提、顶部导航 :25–26 各补半句，把 :1029–1082「Campus events checks」整节改写成版主操作说明，删 :1242 告警表一行和 ENV_CHECKLIST.md:247。第 8 项照本条改 STATUS、BACKLOG、ENGINEERING、SPEC、DECISIONS（只在 D-33 一条末尾追加）、campus-events.md、材料 RUNBOOK 第 695 行，以及材料 RUNBOOK §3 worktree 表、§12 6b 的分支列表和 §12 9c 的例外清单（第 8 项 g）。
  - 门禁判法照 D-61 抬头那一款，main 对照换成 ~/work/confirm-main-c3b6ae6b；另加 community-report-views.spec.ts:51 在 α、β 上的一条具名例外（第 9 项 b「已知偶发」）。
  - 临时 worktree：照 D-61 抬头那一款，第 9 项 b 复现 PR 合并引用用的 ~/work/confirm-mergeref-<分支简称> 不进 §3 表，用完照那一款删；它在的时候 `git worktree list` 多这一行不算违反 §3。
  - STOP-14：第 9 项 c 里 VERIFY_D 负对照或 REGRESSION_D 变异轮修两轮仍不符的，照 D-61 对 C 的写法记录、交 supervisor，D 照常冻结，判法见第 9 项 c「STOP-14 判法」。D 本身的 node 测试、原版回放和钩子第 1–5 步、6.1b–6.4b、7.z1、7.z2 不在这条例外里。
  - 号池地址：第 8 项 f 读 ~/omo-ctl/pool-emails.txt 作替换的匹配表，只在进程内用，不打印、不写文件（替换 D-61 第 0 项「不读内容」那一句，只限这一步）。8f 同时放开材料 RUNBOOK §12 17d 末条「已在远端的旧行……不动，等 Eric 定」，只限 RUNBOOK.md、SPEC.md、ENGINEERING.md 三个现行文件，以及 8f 扫描时计数不为 0 的其他现行文件里的号池地址行（supervisor 按 D-43 代定，见 FINAL ⑧）；改写后的行不抄地址。STATUS_LOG、DECISIONS、FINAL 照旧不动。

  其余现有断言真因此翻转的，不改，记进 STATUS_LOG 交 supervisor。三个代码 PR 都不转 ready、不改 base、不合并（合并由 supervisor 做）；材料 #370 照旧。其余规则一条都不放开。本条下发前过了独立审阅。
  0. **背景（照抄进 STATUS，新节标题「第十六批开工背景（D-62 第 0 项，逐字照录）」，放在「第十五批开工背景」那一节之前，现有行一字不动；照抄前用 `gh pr view <号> --json state,mergeCommit,headRefOid` 核 385、387、388，对不上的另写一行）。**
     - 现场（supervisor 2026-12-04 00:25Z 实查，2026-12-07 11:30Z 复核）：main = c3b6ae6b（#388 squash，2026-11-28T01:52Z），之前依次是 #387 4ddd2a61、#385 e53505a9、#380 a60aa563。三个 squash 都带 --match-head-commit；树：e53505a9 = 1a5dd986 的树 e37a8461，4ddd2a61 = 999999db 的树 38a5dc9b，c3b6ae6b = 2aaa624a 的树 daf083ff。main 的 push run 46089334963、46092456481、46095270119 七个 job 全绿，之后的定时 CI run 46523247981（2026-11-30）success（12-06 三次 Dependabot Updates 失败，不是 CI）。三条已合并分支没删。supervisor 2026-12-07 11:30Z 复核：main、生产 H5、材料分支 e535c8a9 都没变。
     - 生产 H5：dpl_4ofAJcMtE8FfXZDVNJmyg5WuYDSd（c3b6ae6b），2026-11-28T02:24:27Z READY，两个正式域名自动指向它，www 02:24:35Z 切换；回读 deployment-identity、首页、广场、活动页 0 错误，background-jobs 每分钟 200。回滚目标 dpl_H8f7D4i8pzVfK3Gzcnoybfhp7FJw。
     - 迁移 C 在 main，没有应用到任何托管库。Eric 11-27 定：C 和 D 在同一次受监督执行里依次应用，逐库放行。
     - 开关：回复通知、成员活动两库都关；COMMUNITY_SYNC_CAACI_EVENTS、COMMUNITY_SYNC_CAMPUS_EVENTS 都没设；E6 没设；CAMPUS_CALENDARS = []。两个开关在两库都跑完 C+D 发布节第 9 步之前都不开。COMMUNITY_SYNC_CAMPUS_EVENTS 永远不设，本批删掉读它的代码。
     - D-33（Eric 2026-11-28）：白名单先开 3715（ISSS），不先问 ISSS；被要求就在 24 小时内下架并删库；7 不开。6 小时自动复查不开：robots.txt 的 `Disallow: /ical` 按前缀覆盖 /icalGmail/；改成版主粘贴链接时抓一次加版主手动刷新。只存标题、起止、地点、场次数、日历 id、活动 id、上次核对时间；不存 DESCRIPTION、ORGANIZER、CONTACT、URL 属性和图片。署名「来源：<日历名>，University of Illinois Urbana-Champaign 公开日历」；标签中性样式，旁边写「非学校官方，与学校无隶属关系」；显示「最后核对时间，以原页为准」；不进广告位、付费置顶、推广邮件；UA 写站名和站点联系地址；关于页留联系地址。
     - 11-28 实测（Eric 11-27 授权，13 次请求，supervisor 发）：/icalGmail 的 404 一律是同一个 683 字节的 Tomcat 页，「撤下」「id 错」「日历错」「日历不存在」逐字节相同；已结束的活动仍 200；系列保留已结束场次（7/33564089 共 228 场，236,896 字节，是 262,144 的 90%）；样本里没有 RRULE、RDATE、EXDATE、RECURRENCE-ID、STATUS、SEQUENCE；3715 的每周咨询各是独立 id、一个 VEVENT；c3b6ae6b 的解析器把 7/33564089 整条判 bad_ics（第 1 场全天开始配更早的带时间结束，先在 api/_campus-ics.js:28–30 判错、经 :72 返回，不是 :102）；SUMMARY 里的 `\"` 原样保留；LAST-MODIFIED 不稳定；发出的请求 URL 就是 fetchCampusEvent 的 `/icalGmail/<cal>/<id>.ics?hourOffset=0&timeZone=America%2FChicago`，都是 200 或 404。`/detail/<cal>/<id>` 路径式从没请求过；列表页上的链接是 `/detail/<cal>?eventId=<id>`。
     - 第十五批核查：0 blocker，3 条 major 复现后降为 minor。本批修的：report-views 定位（第 2 项）、k5 大小写（第 5 项 a）、发布节的五处缺口和 _ops 哈希没钉（第 4 项）、回放后钩子不传 rc（第 1 项 g）、REGRESSION_C 没有非 campus 行（第 3 项 REGRESSION_D 第 15 例）、学校设计的 M1、M2、m1、m2、m6、m8（第 3 项 D）；m5、m9（worker 的 429 和白名单外日历）随第 5 项 g 删 worker 路径消失、材料五个日志名和三处记录、STATUS_LOG 删行检查改成逐字节前缀 cmp、四条过程记录、npm 预测不成立、L581 补证（第 8 项 a）；#385、#387 的 PR 正文已由 supervisor 改正。m4（函数级 SET statement_timeout 不起作用）、m7（被拒不写 last_seen_at）只写进 ENGINEERING（第 8 项 b）。m3（顺延判据假设单条 ICS 保留已结束场次）：11-28 实测成立（7/33564089 共 228 场，61 场已结束），不改代码，写进 ENGINEERING §9.3。根 RUNBOOK:1076「Seen only in Sentry and the worker response」（worker 响应里没有 code）随第 4 项 e 整节改写消失；根 RUNBOOK:1003 CAACI claim_failed 一行「the SELECT above still shows the previous run」的措辞、清单测试不管时间戳早于 RELEASED_THROUGH 的新迁移（总数由 release-migration-count-boundary 钉住）本批不改，记进 FINAL ⑦。
     - 用号：OMO 主会话不变（5.1.84，claude-opus-5-5 xhigh，Claude 在前）；号池规则照 D-61 第 0 项（各 Claude 号 7 天 85%，login-3 排最后）。Eric 12-07 要求尽量用号池跑任务：本批起草和审阅由 supervisor 用号池跑，OMO 主会话只执行。公开材料只写槽位名。
  1. **开工对账（不推送，所有其他项之前做）。**
     - a. 只读核，写进 STATUS_LOG：`omo --version` 是 5.1.84；`omo doctor --models` 7 个 category 首选都是 Claude。不符的停下交 supervisor。
     - b. `git -C ~/work/illini-docs pull --ff-only` 拿到本条，DECISIONS.md 里 D-62 全文存成 $EV/D-62.md（`mkdir -p $EV`）。压缩或换号以后按项重读这份文件。
     - c. 列出在跑的 terminal monitor 和子任务，预计 0 个；有的全部 task_cancel，STATUS_LOG 记 [OMO自决]、个数和 id。本批开的 monitor 或后台会话在完成之前被 kill 的，同样记 [OMO自决]、id 和原因。
     - d. 核四项写进 STATUS_LOG：① `git -C ~/work/illini fetch origin` 后 origin/main 以 c3b6ae6b 开头（不是的照抬头 main 前进那一款）；② D-61 三个 worktree 各 `git status --porcelain --untracked-files=all` 0 行，只记不改；③ `test -s ~/omo-ctl/pool-emails.txt` 通过、`grep -cv '^[[:space:]]*$' ~/omo-ctl/pool-emails.txt` 是 8，不符的任何分支都不推送、STATUS 阻塞写一条；④ `git -C ~/work/illini branch --list 'codex/community-*-20261207'` 为空。
     - e. 四个 worktree，先 `umask 022`：
       - `git -C ~/work/illini worktree add -b codex/community-b15-followups-20261207 ~/work/illini-b15-followups c3b6ae6b`
       - `git -C ~/work/illini worktree add -b codex/community-campus-import-20261207 ~/work/illini-campus-import c3b6ae6b`
       - `git -C ~/work/illini worktree add -b codex/community-campus-client-20261207 ~/work/illini-campus-client c3b6ae6b`
       - `git -C ~/work/illini worktree add --detach ~/work/confirm-main-c3b6ae6b c3b6ae6b`（基线和对照，只跑不提交，收尾时 remove，不带 --force）。
       建完对每个目录核 `stat -c %a <目录>` 是 755、`find <目录> -path '*/.git' -prune -o -type f -perm /022 -print | wc -l` 是 0，**这一条写进 STATUS_LOG**（第十五批漏记，见第 8 项 a ④）。
     - f. 基线（下面所有预期计数都相对它）。在 ~/work/confirm-main-c3b6ae6b 上依次跑：D-61 第 1 项 f 那行「全量」（目录换成这个）；`SMOKE_SPECS="marketplace-responsive.spec.ts:699 --repeat-each=60" $RC ~/work/confirm-main-c3b6ae6b smoke`；`$LSQL ~/work/confirm-main-c3b6ae6b 20261120100354 20261120122054 20261122035253 20261123201501 20261125004742 20261127175345`；CI 边界命令；`SMOKE_SPECS="community-report-views.spec.ts:51 --repeat-each=10" $RC ~/work/confirm-main-c3b6ae6b smoke`（第 2 项的修前发生率，失败数照实记，不算基线失败）。STATUS_LOG 记日志名和 B_TEST（tests/pass/fail/skipped/pg_skips）、B_SMOKE（Running N/passed/failed/skipped）、`Failed to scan for dependencies` 条数、B_LSQL（预计 files=188 replayed=188 errors=0 done=1 rc=0，`CAMPUS_TOTAL|cases=11|pass=11|fail=0`，另记 P3/EV/MEV/SYNC/CAP 五个 TOTAL）、主包和 event 分包字节、B_CI（`# tests`/`# fail`/`# skipped`/秒数）。数值以实测为准。`git diff c3b6ae6b -- .github vercel.json` 为空。除 npmaudit 和 CI 边界命令的已知偶发（第 9 项 b）以外任何一步 rc≠0 的，原文交 supervisor，判定之前代码分支都不推送，本地工作照做。侦察在 Mac 上见过 14 条 app/smoke node 测试因 node_modules 软链在基线上失败；tony-ws 的 confirm-main 基线上出现的，照 BACKLOG §14 第 3 条记进阻塞项（文件名和首行报错）、交 supervisor，判定之前代码分支都不推送。
     - g. 回放后钩子重写（D-61 的 ~/work/evidence/D61/lsql-after-replay.sh 里 `local rc=$?` 从不改总 rc，不能照搬）。把 ~/work/evidence/D60/lsql-replay-controls.sh 复制成 $EV/lsql-replay-controls.sh（原件和 appendix/env 存档不改），新钩子写成 $EV/lsql-after-replay.sh，规则：
       1. 每一步的期望在钩子里各写成一行 `EXPECT_<名>='<期望>'`，25 个变量名写死为：`EXPECT_1` … `EXPECT_5`、`EXPECT_6_1a`、`EXPECT_6_1b` … `EXPECT_6_4a`、`EXPECT_6_4b`、`EXPECT_7a` … `EXPECT_7j`、`EXPECT_7z1`、`EXPECT_7z2`（第 6 步点换成下划线，第 7 步去掉点），对照副本只用规则 5 和第 9 项 c 写死的 sed 从主钩子生成。钩子开头 `mkdir -p "$HOOK_OUT" && : > "$HOOK_OUT/summary.txt"`（lsql-run.sh 和 controls 都不建 `$E/hook`）。每一步在 `$HOOK_OUT/summary.txt` 写一行 `STEP <id> expect=<期望> got=<实测> ok=<t|f>`。<id> 是第 9 项 c 的步号；子步骤写成 6.1a/6.1b … 6.4a/6.4b（a 负对照，b 恢复后的 notice）、7.a … 7.j、7.z1、7.z2，第 1–7 步全跑时恰好 25 行。期望三种写法：`notice:<NOTICE 全文>`、`error:<首错前缀>`（取 psql 输出第一条 `ERROR:` 之后的文字做前缀比较；比较前去掉 `ERROR:`、`NOTICE:` 后面的前导空白，同 D-61 的 `sed -E 's/.*ERROR: +//'`）、`cases:<CAMPUSD_CASE 里 pass=f 的例名，逗号分隔，排序>`；只有 `error:` 是前缀比较，`notice:` 和 `cases:` 都按整串逐字比较（`cases:` 空期望只认空的实测）。got= 一律这样取：这次 psql 输出里有 `ERROR:` 的，取第一条，写成 `error:<去掉前导空白的文字>`；否则取全部 `NOTICE:` 行，去掉前导空白后按出现顺序用 `;` 连接，写成 `notice:<…>`（`cases:` 步骤照下面的规则）；两样都没有的写 `got=none`。`notice:` 期望必须与这样取出的整串逐字相等，多出一条 NOTICE 也记 ok=f。凡应当报错的步骤都写成 `expect=error:`，不再用「回放 rc≠0 是预期」。只跑 `HOOK_STEPS` 列出的大步（照 D-61 钩子的 `want()`）。psql 次数：6.xa 两次（改动；VERIFY_D）；6.xb 一次，依次执行恢复语句和 VERIFY_D，ok 取这次 psql 没有 `ERROR:` 且 NOTICE 相符；7.a–7.j 各三次（变异；REGRESSION_D；恢复）；7.z1、7.z2 各一次。改动、变异或恢复那一次输出 `ERROR:` 的，该子步骤记 ok=f；VERIFY_D 或 REGRESSION_D 那一次的错误是期望内的（REGRESSION_D 有失败例时结尾那条 `CAMPUSD regression failed` 也是），`cases:` 只从 CAMPUSD_CASE 的 NOTICE 行解析；6.xb 和 7.x 的恢复无论前面结果如何都执行。角色同 D-61 钩子的 run_as：REGRESSION_D 以 supabase_admin 跑，其余（VERIFY、PRECHECK、改动、变异、恢复）以 postgres 跑。
       2. 钩子里预期出现的错误只进 $HOOK_OUT，不进 $LOG（免得抬高 errors 计数）。某一步 ok=f 不中断：HOOK_STEPS 列出的步骤全部跑完、summary 写满以后，钩子最后一行按 `grep -q ' ok=f$' "$HOOK_OUT/summary.txt"` 的结果 `exit 1` 或 `exit 0`。
       3. controls 副本第 72 行 `if [ -n "${AFTER_REPLAY:-}" ]; then . "$AFTER_REPLAY"; fi` 换成 `if [ -n "${AFTER_REPLAY:-}" ]; then ( . "$AFTER_REPLAY" ); hook_rc=$?; else hook_rc=0; fi`（子 shell 继承 PSQL 数组和 NAME、LOG、REPO；钩子的 `exit 1` 只退出子 shell，后面的汇总照常执行），输出行加 `hook_rc=<n>`，最后的判定改成 `[ "$rc" -eq 0 ] && [ "$hook_rc" -eq 0 ] && [ "$files" -eq "$replayed" ] && [ "$errors" -eq 0 ] && [ "$done_" -eq 1 ]`。
       4. 运行脚本：把 ~/work/evidence/D61/lsql-run.sh 复制成 $EV/lsql-run.sh，只改这几处：用法 `lsql-run.sh <label> <目录> <head> "<大步号>" <TS…>`（TS 从参数取，不再写死；<head> 一律传完整 40 位 SHA，HEAD_MISMATCH 是与 `rev-parse HEAD` 的字符串比较）；E 改成 `$EV/lsql/$label`，`$E` 已存在时以非 0 退出、什么都不跑（重跑用新 label，如 formal-2、freeze-recheck-1，STATUS_LOG 逐次记 label）；钩子取 `${HOOK_FILE:-$EV/lsql-after-replay.sh}`，controls 用 $EV 的副本；去掉 HOOK_C（钩子改用 glob 找 D 的文件：`$REPO/supabase/migrations/*_community_campus_manual.sql`、`$REPO/supabase/_ops/PRECHECK_*_community_campus_manual.sql`，VERIFY_、REGRESSION_ 同样；每个必须恰好匹配一个，否则用到它的那一步记 ok=f）；收据写 $EV/runs/receipts.txt，开头的 `mkdir -p "$E"` 改成先查 `$E` 不存在、再 `mkdir -p "$EV/runs" "$E"`（D-61 的脚本靠 D61/runs 本来就在）。它原有的取容器锁、HEAD_MISMATCH（97）、DIRTY（98，`LSQL_ALLOW_DIRTY=1` 时跳过）、CONTAINER_BUSY（95）和 `SKIP_PLAIN=1`（不跑原版回放）保留。`$LSQL`（原版 lsql-replay.sh）只用于 f 的基线。脚本的退出码和 receipts.txt 里的 rc 只反映前置检查（97、98、95），过了前置检查一律是 0，不作结论：「总判定」= `$E/run.stdout` 里的 `CONTROLS rc=0`；原版回放 = `PLAIN rc=0` 加 plain.stdout 的 LSQL 行；hook_rc 读 controls.stdout 的 LSQL 行。
       5. 必红对照（confirm-main 上，C 已回放、没有 D，只跑第 1–3 步）：`SKIP_PLAIN=1 $EV/lsql-run.sh ctl-pos ~/work/confirm-main-c3b6ae6b "$(git -C ~/work/confirm-main-c3b6ae6b rev-parse HEAD)" "1 2 3" 20261120100354 20261120122054 20261122035253 20261123201501 20261125004742 20261127175345` 必须 hook_rc=0、summary 3 行全 ok=t。再生成 `sed "s/^EXPECT_2=.*/EXPECT_2='notice:community_member_events_switch|enabled=t'/" $EV/lsql-after-replay.sh > $EV/lsql-after-replay-neg.sh`（核 `diff $EV/lsql-after-replay.sh $EV/lsql-after-replay-neg.sh | grep -c '^[<>]'` 是 2），加 `HOOK_FILE=$EV/lsql-after-replay-neg.sh` 用 label ctl-neg 同样跑一次：必须 hook_rc=1，且 summary 里恰好 STEP 2 ok=f。得 0 的，这个钩子作废，用它得出的结论全部重跑。钩子作废、修好重跑两轮后，ctl-neg、s8neg、s7neg、s7neg2 仍有不按期望的，停下，把四个对照的 summary 原文交 supervisor；判定之前不跑 formal，也不冻结 D。ctl-neg 只覆盖 `notice:` 比较；`error:`、`cases:` 比较的必红对照 s8neg、s7neg、s7neg2 要 D 存在，在第 9 项 c 的「正式前对照」里、formal 之前跑，判法相同。
       钩子在本项一次写完整（含第 4–7 步；D 还不存在时 glob 不匹配，不影响 ctl-pos、ctl-neg 只跑的第 1–3 步）。主钩子的 sha256 每变一次，五个副本（neg、s8、s8neg、s7neg、s7neg2）都用写死的 sed 重新生成，ctl-pos、ctl-neg 和（D 已存在时）s8、s8neg、s7neg、s7neg2 全部用 -<n> 新 label 重跑（n 从 2 起），然后才能跑 formal。主钩子和每个副本、controls 副本、lsql-run.sh 的 sha256，以及每次运行的 label、`CONTROLS rc`（跑了原版的加 `PLAIN rc`）、hook_rc、summary 路径写进 STATUS_LOG。钩子的步骤内容见第 9 项 c。
     - 完成线：a–g 都写进 STATUS_LOG，B_TEST、B_SMOKE、B_LSQL、B_CI、主包、分包六组数都在，ctl-pos 得 hook_rc=0、ctl-neg 得 hook_rc=1。仍开着：无。
  2. **followups：report-views 定位修正（~/work/illini-b15-followups；只改 app/smoke/community-report-views.spec.ts）。**
     - 原因：:64@c3b6ae6b `    await expect(page.getByText(text('report.thanksCommunity'), { exact: true })).toBeVisible()`。post/index.vue:1130 的 uni.showToast 产生 `.uni-simple-toast__text`；App.vue:819–845 的 installToastAnnouncer 在 :841 50ms 后把同一句写进 `body > div.sr-only[role=status]`。getByText 晚于 50ms 求值时命中两个元素，strict mode violation；playwright.config.ts:52 `retries: 0`。
     - g1：:64 换成下面两行（不加 import，announced 已在第 2 行导入；不改测试标题；不碰 App.vue、post/index.vue）：
       ```ts
           await expect(page.locator('.uni-simple-toast__text')).toHaveText(text('report.thanksCommunity'))
           await expect.poll(() => announced(page)).toEqual([text('report.thanksCommunity')])
       ```
     - 修前复现（一次持锁跑完，跑完恢复并核 sha256）：在原 :64 前临时插 `    await page.waitForTimeout(300)`，`SMOKE_SPECS="community-report-views.spec.ts:51" $RC ~/work/illini-b15-followups smoke`，390、1280 两条都报 `strict mode violation`，原文进 STATUS_LOG。390 不报的只记一句（窄屏 toast 结构不同），以 1280 为准。
     - 修后：同样插 300ms 等待跑一次，两条都绿；去掉等待后 `SMOKE_SPECS="community-report-views.spec.ts:51 --repeat-each=10"`，必须 20/20。
     - 变异（每个恢复后核 sha256）：V1 post/index.vue:1130 的 `t('report.thanksCommunity')` → `t('report.thanks')`：两种宽度都红，失败在 toast 那条（`.uni-simple-toast__text` 的 toHaveText；它不是 soft 断言，失败后 announced 那条不执行）。V2 App.vue:841 `region.textContent = message` → `region.textContent = ''`：只有 announced 那条红，toast 那条绿。V3 恢复原 :64 并保留 300ms 等待：红。
     - g2（nice，砍序第 2）：docs/NPM_DEPENDENCY_TRIAGE.md:6–26「Status 2026-11-20」整节（到 :28 `## Historical 2026-10-05 snapshot` 之前）改写为：已装 vendor vite 6.4.6（app/package.json:80），npm audit 0 个漏洞，ci.yml 那条放行走不到；route B 已完成。scripts/license-boundary.test.mjs:55 读的那句在 :165–166（「no」在 :165 行尾、断行），不在改写范围内，不动。变异：删 :165 行尾的 `no` 和 :166 开头的 `dependency declaring a copyleft or source-available license.` → license-boundary 那条红。
     - 计数：TEST +0，smoke +0（同一条测试；:65 以后行号 +1）。
     - 完成线：g1 推送、草稿 PR 开、PR CI 全绿；STATUS_LOG 有修前复现原文、20/20 和三个变异结果。仍开着：supervisor 合并（建议最先合）。
  3. **迁移 D 及其 _ops 和测试（α，~/work/illini-campus-import；与第 4 项同一提交 a5，测试 a6）。**
     - a. 文件：`supabase/migrations/<Dts>_community_campus_manual.sql`，`<Dts>` 用建文件时的 `date -u +%Y%m%d%H%M%S`。开头写注释（P4.7 第四步；与 C 同一次受监督执行、C 之后应用；只替换、新增、删除 campus 函数，不碰任何表的列、约束、索引、触发器、策略、授权，不碰 admin_* 对象和三张管理词表——它们被 VERIFY_20261122035253:37、:89–108、:151、:199–203、:394、:412–414、:430 钉着，那份 VERIFY 是成员开关的现行前提），然后第 5 行 `BEGIN;`、`SET LOCAL lock_timeout = '5s';`、`SET LOCAL statement_timeout = '60s';`，最后一行 `COMMIT;`。d、e、f 的每个函数（CREATE OR REPLACE 连同其后的 ALTER OWNER、REVOKE、GRANT）前后各放一行标记注释 `-- d62:fn:<函数名>:begin`、`-- d62:fn:<函数名>:end`；钩子第 6、7 步从 D 取单个函数时用 `awk '/^-- d62:fn:<名>:end$/{f=0} f; /^-- d62:fn:<名>:begin$/{f=1}'` 取两标记之间的内容，不整份重跑 D（guard 会报 already_applied）。
     - b. guard（一个 `DO $guard$` 块，顺序不能动）：
       1. **第一步**查 already_applied：`to_regprocedure('public.import_campus_event(text,text,jsonb,uuid)') IS NOT NULL OR to_regprocedure('public.begin_campus_event_refresh(uuid)') IS NOT NULL` → `RAISE EXCEPTION 'community_campus_manual_precondition:already_applied'`。放后面的话，第二次运行先报 claim missing（原型复现过）。
       2. 九个 md5，照 C:14–31 的循环，前缀 `community_campus_manual_precondition:function:%:%`：claim_campus_event_checks(integer) fcbfeb9588d7afb7bb322e69d9d70077、apply_campus_event_check(uuid,text,jsonb) 2364941fca7d19f0b17caad53d238671、community_campus_event_checked_at(uuid) 35dfcb4e82b8b5bb0ebb44f27f6f6bb7、private.community_events_schedule_change()、private.community_events_member_guard()、private.community_events_moderate_text()、public.update_updated_at()（这四个的全值照抄 C:19–22）、private.assert_moderated_text(text,text) bae3b8646a2fb7121a92f0ba17a90c1d、public.admin_execute_community_events(text,uuid,text,text,jsonb) f3095aaa03fcc202ae3b5e99e1eede08。
       3. 两条约束，照抄 C:34–35 的两行和 C:38 之后的比较，前缀 `community_campus_manual_precondition:constraint:%`。
       4. `SELECT count(*) FROM public.community_events WHERE source_type = 'campus'` 必须为 0，否则 `community_campus_manual_precondition:campus_rows:%`（D 改了 campus 行 missing_checks 的含义）。
     - c. `DROP FUNCTION public.claim_campus_event_checks(integer);`（定时复查在库层不存在）。
     - d. `import_campus_event(source_key_in text, organizer_name_in text, row_in jsonb, actor_in uuid) RETURNS jsonb`，LANGUAGE plpgsql SECURITY DEFINER，`SET search_path = pg_catalog`，OWNER postgres，`REVOKE ALL … FROM PUBLIC, anon, authenticated`，`GRANT EXECUTE … TO service_role`。依次：
       1. `source_key_in IS NULL`、`source_key_in !~ '^[0-9]{1,6}/[0-9]{1,12}$'`、`actor_in IS NULL`、row_in 不是 object、键集不等于 C:111–113 那九个、review_flag 不是 NULL/'title_says_cancelled'、`row_in ->> 'starts_at'`/`'all_day'`/`'occurrence_count'`/`'title_en'` 任一为 NULL、或 `btrim(row_in ->> 'title_en') = ''` 或 `char_length(row_in ->> 'title_en') > 160` → `RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_import_invalid'`。
       2. `SELECT id INTO existing FROM public.community_events WHERE source_type = 'campus' AND source_key = source_key_in`；有就 `RETURN jsonb_build_object('event_id', existing, 'created', false)`，一列不改。必须先查：BEFORE INSERT 触发器在 ON CONFLICT 判冲突之前执行，不先查时重复导入一个地点含屏蔽词的已有 key 也会被拒。
       3. 在 `BEGIN … EXCEPTION WHEN SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '22P02' OR SQLSTATE '22003' THEN RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_import_invalid'; END` 里做全部类型转换（starts、ends、all_day、occurrence_count、source_updated_at）。
       4. all_day 为真而 `(starts AT TIME ZONE 'America/Chicago')::time <> '00:00'` 或 ends 不为空且同样不是 00:00 → campus_import_invalid（BACKLOG P4.7 DoD ⑥）；`ends IS NOT NULL AND ends < starts`，或 `all_day AND (ends IS NULL OR ends <= starts)`，也 → campus_import_invalid；`NOT isfinite(starts)` 或 ends 不为空且 `NOT isfinite(ends)` 也 → campus_import_invalid；occurrence_count 不在 1–400 之间，或 `char_length(row_in ->> 'location') > 160`，也 → campus_import_invalid（否则冻结 NOT NULL 20261120122054:159、:161、:162 抛 23502，冻结 CHECK :156、:162、:164、:195–196、:200–201、:227 抛原始 23514，campusRpc 会把它们映射成 campus_outcome_unknown）。
       5. `coalesce(ends, starts) < now()` → `RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_import_ended'`。
       6. `PERFORM private.assert_moderated_text(row_in ->> 'title_en', 'event_title')`；地点由 20261120122054:544–546 的触发器过。
       7. INSERT 只写：source_type 'campus'、source_key、organizer_name、title_en、starts_at、ends_at、all_day、occurrence_count、location、page_url = `'https://calendars.illinois.edu/detail/' || source_key_in`（冻结 CHECK 20261120122054:223–228 要求路径式）、registration_mode = 'calendar_page'（同一 CHECK :226）、review_flag、content_hash、source_updated_at、first_seen_at = last_seen_at = last_checked_at = now()、created_by = actor_in。title、summary 留 NULL。`ON CONFLICT (source_type, source_key) DO NOTHING RETURNING id`；没拿到 id（并发输了）就重读已有行，返回 created false。返回 `{event_id, created: true}`。
     - e. `begin_campus_event_refresh(event_id_in uuid) RETURNS text`，同样的属性和授权（只 service_role）。`SELECT … FOR UPDATE`；不是 campus 行 → 22023 `campus_refresh_event_invalid`；`coalesce(ends_at, starts_at) < now()` → 55000 `campus_refresh_ended`；`last_checked_at > now() - interval '1 minute'` → 55000 `campus_refresh_too_soon`；否则 `UPDATE … SET last_checked_at = now()` 并返回 source_key。hidden 行也允许（版主下架后仍可核原页）。
     - f. `CREATE OR REPLACE FUNCTION public.apply_campus_event_check(uuid, text, jsonb)`，签名、属性、授权、九键校验和 C:191–192 的返回三键不变，只改下面几处。建 D 之前照 ENGINEERING §5.0 第 5 条，在 α worktree 跑 `git log origin/main --since=2026-11-27 -- supabase/migrations`（只到 C）和 `git grep -l apply_campus_event_check origin/main -- supabase/migrations`（只得 C 一个文件），两条输出记进 STATUS_LOG：
       - C:126–140 的 not_found 分支整段换成（M1、M2 由此消失；任何 404 都只记录，不改 availability，missing_checks 永远 ≤ 1，所以 unhide_event 的冻结规则 20261120122054:1249 总是回到 visible）：
         ```sql
           ELSIF outcome_in = 'not_found' THEN
             -- D-62: a 404 cannot tell a withdrawn event from a wrong link (2026-11-28). Record it; a moderator decides.
             UPDATE public.community_events
                SET last_checked_at = pg_catalog.now(),
                    missing_since = coalesce(missing_since, pg_catalog.now()),
                    missing_checks = GREATEST(missing_checks, 1)
              WHERE id = event_id_in;
         ```
       - ok 分支（m8）：C:142–149 的类型转换和 rolled 计算全部挪进 C:150 那个 BEGIN 里；C:178–179 的处理器在原有五个码之外加 `OR SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '22P02' OR SQLSTATE '22003'`。
       - 全天偏离芝加哥 00:00：在子事务里、UPDATE 之前，条件同 d 第 4 步，`RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_check_invalid'`，落成 rejected。
       - m2：在 rolled 之前加 `kept := before_row.occurrence_count > 1 AND before_row.starts_at <= now() AND new_starts < before_row.starts_at AND before_row.starts_at <= new_ends AND new_ends < now(); IF kept THEN new_starts := before_row.starts_at; END IF;`（整个系列已结束时解析器退回 group[0]，开始时间不回跳）。C:101–106 的 DECLARE 加 `new_ends timestamptz; kept boolean;`；在 C:150 的 BEGIN 里（m8 挪进去的 new_starts 赋值之后、kept 之前）先 `new_ends := (row_in ->> 'ends_at')::timestamptz;`，rolled（C:147）和 UPDATE（C:154）里的 ends_at 都改用 new_ends。
       - m1：C:173–176 的写回改成 `SET previous_starts_at = NULL, schedule_changed_at = NULL`。
       - m6：title_en 有变化时 `PERFORM private.assert_moderated_text(row_in ->> 'title_en', 'event_title')`（在子事务里，抛 23514/22023 落成 rejected）。
       - m7 维持：处理器不写 last_seen_at；C:181–182 的注释换成 `-- last_seen_at is when the shown details last matched the source; a refused update leaves it.`
     - g. community_campus_event_checked_at 不改（函数级 `SET statement_timeout` 留着无害；它不提供保护，见第 8 项 b m4）。
     - h. 同一提交 a5 还要：manifest.sha256 追加第 192 行：`(cd supabase/migrations && shasum -a 256 <D>) >> supabase/migrations/manifest.sha256`，再核 `tail -1` 是 `<64 位 hex>␠␠<D>`（同第 191 行，只有裸文件名；CI 边界命令在 migrations 目录里跑 `shasum -c`）；README.md:91、release-migration-count:37 的 188 → 189；第 4 项的发布节和清单测试。缺一样中间提交就红（清单测试 :123–134 把 D 算作 pending）。
     - i. 三份 _ops（时间戳同 D，都要过 database-operations-boundary）。开头照 C 的同名文件：PRECHECK_D 第 1 行注释、第 2 行 `\set ON_ERROR_STOP on`、第 3、4 行 `BEGIN;`、`SET TRANSACTION READ ONLY;`；VERIFY_D 第 1–2 行注释、第 3 行 `\set ON_ERROR_STOP on`、第 4、5 行 `BEGIN;`、`SET TRANSACTION READ ONLY;`（与第 4 项 a 指令表的 2、3 一致）；两份的最后一句都是 `ROLLBACK;`。REGRESSION_D 的开头照 REGRESSION_C。
       - `PRECHECK_<Dts>_community_campus_manual.sql`，依次：already_applied（第一步，前缀 `community_campus_manual_precheck_already_applied`）；与 guard 相同的九个 md5 和两条约束（`_precheck_function:`、`_precheck_constraint:`）；campus 行数 0（`_precheck_campus_rows`）；service_role 对 community_events、community_event_sync_state 没有 INSERT/UPDATE（照 PRECHECK_C:49–57，`_precheck_table_grants`）。不查角色级 statement_timeout（supervisor 裁定删掉这项）。
       - `VERIFY_<Dts>_community_campus_manual.sql`：结构照 VERIFY_C:14–65。函数部分只钉函数自身的属性，不钉角色级设置（supervisor 裁定）；另钉 claim 不存在、表形状、campus 行状态（见下）。四个函数各钉 结果类型、参数文本、md5（prosrc）、volatility、proconfig、语言、owner postgres、secdef、not strict、parallel u、cost 100、kind f、执行者：import（jsonb；`source_key_in text, organizer_name_in text, row_in jsonb, actor_in uuid`；v；`search_path=pg_catalog`；plpgsql；service_role）、begin（text；`event_id_in uuid`；v；service_role）、apply（D 里的新 md5；service_role）、checked_at（35dfcb4e82b8b5bb0ebb44f27f6f6bb7；s；`search_path=pg_catalog|statement_timeout=3s`；sql；anon,authenticated）。四个名字在 public 下各只有一个重载；claim_campus_event_checks 不存在（`community_campus_manual_claim_present`）；表形状照 VERIFY_C:74–85（37/4/5/4/1）；campus 行里没有 availability='unavailable'，也没有 missing_checks > 1（`_campus_state`）。最后 `RAISE NOTICE 'community_campus_manual_verified';`。首错前缀：`community_campus_manual_function_body:%:%`、`_function_grants:%:%`、`_function_attributes:%:%`、`_function_missing:%`。
       - `REGRESSION_<Dts>_community_campus_manual.sql`（只在 L-SQL 跑）：写法照 REGRESSION_C:10–72，NOTICE 照 REGRESSION_C:222、:230 的竖线格式：`CAMPUSD_CASE|<名>|pass=<t|f>|<detail>` 和 `CAMPUSD_TOTAL|cases=16|pass=<n>|fail=<n>`，每例回滚；照 REGRESSION_20261120122054:138–140 种一个 operator token 和一位版主 profile。权限只用 has_function_privilege 或目录查询测：镜像 17.6.1.104 里用没有 EXECUTE 的角色调函数会让 backend 段错误、整库 crash recovery。同一事务里 now() 不变，测「61 秒前」要直接 UPDATE last_checked_at。不断言 updated_at 不变（begin 写 last_checked_at 会触发 touch）。16 例：
         1 import-new：created true；`availability||':'||missing_checks` = 'visible:0'；page_url、来源类别正确；title、summary NULL；created_by 是版主；三个时间戳 = now()；checked_at(id) = now()。
         2 import-again：换标题再导入 → created false、同一 id、标题不变；直接 UPDATE 成 hidden/admin 后再导入 → false 且仍 hidden。
         3 import-refusals：依次 campus_import_ended、`moderation_block:event_title:`、`moderation_block:event_location:`、坏时间 campus_import_invalid、多一个键 campus_import_invalid、全天 starts 2027-01-15T05:00:00Z、ends 2027-01-16T05:00:00Z（冬令时，芝加哥 23:00）campus_import_invalid、ends 早于 starts campus_import_invalid、starts_at 为 JSON null campus_import_invalid、ends 'infinity' campus_import_invalid、occurrence_count 0 campus_import_invalid、地点 161 个字符 campus_import_invalid、organizer 1 个字符 23514；最后 campus 行数 0。
         4 import-all-day-dst：2027-03-14T06:00Z 到 2027-03-15T05:00Z 被接受。
         5 begin-refresh：到期行返回 key 且 last_checked_at = now()；同事务再调 → 55000 too_soon；59 秒前 → too_soon；61 秒前 → key；已结束 → campus_refresh_ended；CAACI 行 → campus_refresh_event_invalid；hidden 行 → key。
         6 not-found-no-hide：连续三次 404，中间把 missing_since 改到 13 小时前、3 天前，结果 'visible:1,visible:1,visible:1'；404 从不覆盖 missing_since：第一次之后 = now()，第二次之后 = 13 小时前，第三次之后 = now() - interval '3 days'；hidden 行遇 404 得 'hidden:admin:1'。
         7 moderator-hide-after-404：两次 404 相隔超过 12 小时（missing_since 改到 13 小时前），然后 hide_event 返回 `{"success": true}`、'hidden:admin:1'，unhide_event 后 'visible:1'。
         8 not-found-then-ok：'visible:0'，missing_since NULL，last_seen_at = now()。
         9 series-roll-clears（m1）：count 3，previous_starts_at、schedule_changed_at 种成**非 NULL**；顺延后两列为 NULL，revision +1。
         10 series-ended-keeps-start（m2）：种 starts now-3h、ends now-1h、count 2；送 starts now-3d、ends now-1h；starts 不变、previous NULL、无改期标记、revision 不变。
         11 real-move-near-start：沿用 REGRESSION_C 第 7 例。
         12 title-filtered（m6）：标题含屏蔽词 → rejected true、标题不变；干净的新标题照常写入。
         13 refusal-keeps-last-seen（m7）：种 last_seen_at = now()-1 天、missing 1；地点含屏蔽词 → rejected true，last_seen_at 不变，last_checked_at = now()，missing 清成 0/NULL。
         14 bad-types-rejected（m8）：starts 'not-a-time'、occurrence_count 1.5、all_day 'maybe'、全天偏离午夜，各自 rejected true 不抛错，title_en、starts_at、ends_at、all_day、occurrence_count、location 六列不变（不断言 last_seen_at，它只由第 13 例钉）。
         15 detail-line：可见 campus 行 → now()；hidden 行、结束超过 181 天的行、last_seen_at = now() 的可见 **CAACI 行**、不存在的 id → NULL。
         16 function-contract：claim 不存在；四个函数都 secdef、not strict；执行映射恰好 'anon:read,authenticated:read,service_role:apply,service_role:begin,service_role:import'。
     - j. 普通 PG 的 node 测试（a6，新文件 scripts/community-campus-manual.test.mjs，`{ skip: SKIP }` 照 scripts/community-campus-checks.test.mjs；真实 fetch 0 次，照该文件 :10–13 的守卫）。fixture：scripts/fixtures/community-member-events-database.mjs 末尾只追加 `export function startCampusManualDatabase()`：调 startCampusChecksDatabase()，先 `DELETE FROM public.community_events WHERE source_type = 'campus'`（注释写：fixture 的 EVENT_CAMPUS '7/123456'，scripts/fixtures/community-events-database.mjs:90–92，会触发 D 的 campus_rows guard），再应用 D。九条：
       1. D 不改被依赖对象：三个同步函数、checked_at、五个触发器函数、admin_execute_mutation、admin_execute_community_events 的 md5 和属性在 D 前后相同；claim 已删；授权恰好如设计。
       2. guard：第二次运行首错 `…:already_applied`；有 campus 行时 `…:campus_rows:1`；在 startEventSyncCapDatabase（没有 C）上 `…:function:public.claim_campus_event_checks(integer):missing`。
       3. startCampusChecksDatabase（只有 C）上先执行与 startCampusManualDatabase 相同的 DELETE，PRECHECK_D 通过；不删时首错 `community_campus_manual_precheck_campus_rows`；D 之后 PRECHECK_D 首错 `community_campus_manual_precheck_already_applied`，VERIFY_D 通过；四个负对照各只看首错前缀、恢复后 VERIFY_D 再通过：① 用 awk 从 D 取 apply 那段，在 `-- D-62: a 404 cannot tell` 那行注释末尾加一个字符后执行（库里 apply 的 md5 变了） → `_function_body:public.apply_campus_event_check(uuid,text,jsonb)`；② GRANT EXECUTE ON import TO anon → `_function_grants`；③ ALTER FUNCTION apply STABLE → `_function_attributes`；④ 用 C:54–94 原文重建 claim → `community_campus_manual_claim_present`。D 之后 VERIFY_C 首错 `community_campus_checks_function_missing:public.claim_campus_event_checks(integer)`，PRECHECK_C 首错 `community_campus_checks_precheck_already_applied`。
       4. 两个连接同时导入同一 key：一个 created true、一个 false，只有一行。
       5. 两个连接同时 begin：一个拿到 key，一个 too_soon。并发 begin 之前先以 postgres 执行 `UPDATE public.community_events SET last_checked_at = now() - interval '2 minutes' WHERE id = <event_id>`（行由 import_campus_event 种出时 last_checked_at = now()，不拨回两个连接都得 too_soon；原因同第 6 条）。
       6. 导入和刷新走查（对应 REGRESSION 1–14），hide、unhide 用 db.mutate 走 hide_event/unhide_event。导入写了 last_checked_at = now()，一分钟节流会拦下紧随其后的 begin：凡导入后接 begin 的地方，先以 postgres 执行 `UPDATE public.community_events SET last_checked_at = now() - interval '2 minutes' WHERE id = <event_id>`（写法同 REGRESSION_D 第 5 例）。
       7. 非 campus 行读 checked_at 返回 NULL。
       8. 删库 SQL 只删 campus：从根 RUNBOOK「Campus events checks」节的 `#### Removing rows on request` 小节取出两个 ```sql 块（第 4 项 e），把 `<calendar>` 换成 '3715'、`<event>` 换成 '90000001'，在种了两条 3715 campus 行、一条 7 的 campus 行和一条 partner 诱饵行的库上依次跑。诱饵行：source_type 'partner'，source_key '3715/90000009'，partner_id 用 fixture 的 PARTNER，consent_ref 'CONSENT-001'，title、summary 非空，page_url 'https://chess.example.test/open'，registration_mode 'info_only'，其余写法照 scripts/fixtures/community-events-database.mjs:87–89（CAACI、member 行的 source_key 被 20261120122054:212、:230 限成 36 位 UUID 形状，造不出 '3715/…'）。按 key 那一块只删 3715/90000001；按日历那一块再删剩下的 3715 行；7 的 campus 行、partner 诱饵行和 fixture 原有的 CAACI 行都在。变异：把 RUNBOOK 块里的 `source_type = 'campus' AND ` 删掉 → 诱饵行被删，红。
       9. 合同测试（should，砍序第 6）：照该文件 :315 的写法，fixture fetch 返回 api/__fixtures__/community-events/campus-sample.ics（日期挪到三天后），白名单参数注入 `[{ id: '3715', name_en: 'Synthetic calendar' }]`；fetchCampusEvent 的 row 交给 import_campus_event 必须 created true、九列与投影一致；再以 postgres 执行 `UPDATE public.community_events SET last_checked_at = now() - interval '2 minutes' WHERE id = <event_id>`（原因同第 6 条：导入写了 last_checked_at，不拨回 begin 必抛 too_soon），然后对这行 begin 加 apply('ok') 得 rejected false。变异：CAMPUS_ROW_KEYS（api/_community-events-sync.js:145–146）加 'organizer_name' → 这条红（campus_import_invalid）。
       变异（每个单独改 D 的工作区副本、只跑这个文件、恢复后核 sha256、核输出 `# skipped 0`）：not_found 换回 C:132–139 的 CASE → 6 红；顺延改回写 before_row → 6 红；删 DROP → 1 红、3 里 VERIFY_D 首错变 `_claim_present`；already_applied 挪到 guard 最后 → 2 红（首错变 claim missing）；begin 去掉 FOR UPDATE 和一分钟判断 → 5 红；INSERT 去掉 `ON CONFLICT … DO NOTHING` → 输掉的连接抛 23505，4 红；在 D 副本的 `COMMIT;` 前加钩子 M-g 那段（C:199–213 改成 CREATE OR REPLACE、去掉 `AND event.source_type = 'campus'`）→ 7 红（7 先把 fixture 的 CAACI 行 UPDATE 成 last_seen_at = now()，让这个变异有值可读）。
     - 计数：本项 TEST +9（合同测试被砍则 +8）。
     - 完成线：第 9 项 c 的 L-SQL（files=189、CAMPUSD_TOTAL 16/16、hook_rc=0；STOP-14 例外生效时按第 9 项 c 的 STOP-14 判法）和本项九条 node 测试在同一 head 全绿，D 冻结记录进 STATUS_LOG。仍开着：C+D 两库应用（④ 第 1 条）。
  4. **根 RUNBOOK 的 C+D 发布节和清单测试（α，与第 3 项同一提交 a5；e 随 a4）。**
     - a. 整节替换 RUNBOOK.md:769–830（从 `### Community campus checks release` 到 `## Reply notice switch` 前的空行），标题不改，新小节一律用 `####`（sectionOf 碰到 `##`/`###` 就截断，表按位置取）。英文全文照下面，`<…>` 由 OMO 从文件字节现算填入：
       ```markdown
       ### Community campus checks release

       Run this sequence once for each database, staging first, then production, after
       the Community P3+P4 release above is complete there. One run applies C, then D;
       C is never applied alone. The release owner applies the reviewed files; this
       checklist does not authorize an agent to apply hosted migrations or merge a PR.
       Remove only the lines listed below, apply through the ledger-aware migrations
       endpoint under the full filename stem, and send each PRECHECK and VERIFY as its
       own read-only request. Before sending a PRECHECK or VERIFY, check that it contains
       `SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
       a PRECHECK or VERIFY step passes only when the
       response is HTTP 200 or 201 and the body is exactly the empty JSON array `[]`; any
       other status, any other body or no response fails the step. An APPLY passes only
       when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger read then
       holds its full filename stem.

       #### Migration bytes

       | Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
       |---|---|---:|---:|---|
       | `20261127175345_community_campus_checks.sql` | `37ca561a5cc6cb3919e4c11927bd1bfbbfb5005b8fac29b972c0ede7ef7f1eaf` | 5 | 215 | `dbec0a07fad8488cb3a936167231ec1de6b47ac80b7199e5e4b9cf3f6faa210f` |
       | `<D>` | `<sha256>` | 5 | <n> | `<sha256>` |

       #### SQL client directives

       | PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
       |---|---:|---|---|
       （七行，依次：PRECHECK_20261127175345…、VERIFY_20261127175345…、PRECHECK_<Dts>…、VERIFY_<Dts>…、VERIFY_20261125004742…、VERIFY_20261122035253…、VERIFY_reply_notice_switch.sql；Remove line 依次 2、3、2、3、3、5、19）

       #### Before every run

       - `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment.
       - A ledger read by name gives the starting step in the table below; a ledger that holds D without C stops the run.
       - `SELECT count(*) FROM public.community_events WHERE source_type = 'campus';` returns 0.
       - `SELECT singleton, enabled FROM private.community_member_event_config;` and
         `SELECT singleton, enabled FROM private.community_reply_notice_config;` each
         return exactly one row with singleton true and enabled false.

       #### Application steps

       | Step | Operation | File | Expected NOTICE |
       |---:|---|---|---|
       （九行：1 PRECHECK_C none；2 APPLY C none；3 VERIFY_C `community_campus_checks_verified`；4 PRECHECK_D none；5 APPLY D none；6 VERIFY_D `community_campus_manual_verified`；7 VERIFY_20261125004742 `community_event_sync_cap_verified`；8 VERIFY_20261122035253 `community_member_events_switch\|enabled=f`；9 VERIFY_reply_notice_switch `community_reply_notice_switch\|enabled=f`）

       The Expected NOTICE column is what a psql replay prints; the hosted endpoint returns no NOTICE, so there each step is judged only by the rule at the top of this section.
       The order is `20261127175345` → `<Dts>` (C, then D). VERIFY_20261127175345 runs
       only at step 3, between C and D: D removes `claim_campus_event_checks`, so it
       stops by design after D. After steps 8 and 9 run the two switch reads above; each
       must still return one row with enabled false. A run on a database goes from its
       starting step through step 9. Steps 7-9 are part of the release, not an optional
       extra: a run that stops after step 3 or step 6 has not finished. Never run the two
       databases at the same time. Neither switch is turned on anywhere until step 9 has
       passed on both databases.

       #### If a step fails

       Stop at the first failure. Record the HTTP status and the first line of the error.
       Do not edit the ledger, do not create, replace or drop a function by hand, and read
       the ledger by name before sending any APPLY again.

       | Failure | State of the database | Next |
       |---|---|---|
       | PRECHECK fails | Nothing of this migration applied | Stop. Fix nothing on the database; the release owner reviews the error. |
       | APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3 for C, step 6 for D. |
       | APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
       | APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
       | VERIFY of C or D fails | The migration is applied but not as reviewed | Stop. If VERIFY_C fails, do not apply D. Follow Migration roll-forward. |
       | Steps 7-9 or a switch read fail | C and D are applied | Stop. Change no switch. Revise this section and its test first. |

       | Ledger holds | Start at step |
       |---|---:|
       | neither | 1 |
       | `20261127175345_community_campus_checks` only | 3 |
       | both | 6 |

       A ledger that holds D without C is unknown: stop.

       A change that adds these functions may merge while `CAMPUS_CALENDARS` is empty and
       no client calls them. A change that makes a client call them or fills the campus
       allowlist merges only after step 9 has passed on production. Until this sequence
       has passed on a database, `scripts/schema-drift-probe.mjs` lists the C and D
       functions as missing there; that is expected, not drift.
       ```
       删去的原句：:808–809「Start a run only at a PRECHECK step, end it only on a VERIFY step」、:824–825「merging the campus checks change does not require C on either database」。不写「After `<Dts>`, VERIFY_20261127175345」这种首错行（清单测试 :98–110 只认 `prefix:signature:md5`，表达不了两段的 function_missing）。本节不写执行脚本、生产 ref、邮箱。
     - b. scripts/community-release-checklist-boundary.test.mjs（RELEASED_THROUGH 仍是 '20261125004742'；:113–121 第一条不动）：
       - 加常量 `const CAP = 'VERIFY_20261125004742_community_event_sync_cap.sql'` 和 `FROZEN`（文件名 → [文件 sha256, 发送 sha256]）：C 37ca561a5cc6cb3919e4c11927bd1bfbbfb5005b8fac29b972c0ede7ef7f1eaf / dbec0a07fad8488cb3a936167231ec1de6b47ac80b7199e5e4b9cf3f6faa210f；PRECHECK_C e43023540f17560e8aac8631fcf9fd04c5fa937da61b8e64b62b1e07af088980 / 0499e25c2a7acba04fd432eb92cb04c48289641b030a13a76d8bae6d9cfb6807；VERIFY_C d75d5626aa6e9e99b671eb27ad00563cd2c9a875ae1ffb6090189f5d0637b90a / 3e1b39ff1c5af949536ccad84d8ebe693438b1d2ddd57f2c846a25f1449f5e45；CAP 9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d / f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7；MEMBER ad6068460143fac194a4e7438e6882a76d4562c3281b8d3e8e088867cef9b223 / 3b0a2f6ce4d6ec7314f8edd81d0b4429cf2be58a1e2b145b5e36acc9057e2566；REPLY 5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82 / 201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe（OMO 在 c3b6ae6b 上现算核一遍；发送哈希是去掉指令行后的字节）。D、PRECHECK_D、VERIFY_D 三个文件的两个哈希在冻结提交 a9 里加。
       - checkRelease 加选项 `hashed`（默认 false，P3+P4 不变）：为 true 时 :65 的表头要求四列 `['PRECHECK or VERIFY file', 'Remove line', 'File SHA-256', 'Sent SQL SHA-256']`、:71 行长 4，逐行核 sha256(文件字节)、sha256(去掉指令行后的字节) 等于两格，FROZEN 里有的文件两格还要等于冻结值；迁移表同样比冻结值。checkRelease 返回 `{ section, tables, steps }`。
       - 第二条（:123–134）：rechecks `[CAP, MEMBER, REPLY]`，suffix `' (C, then D).'`，`hashed: true`，firstErrors `[]`。之后断言：`#### Before every run` 在 `#### Application steps` 之前，并含两条开关 SELECT、campus 行数 SELECT 和 COMMUNITY_SYNC 那一句；正文空白归一后逐字含发送前检查句（`Before sending a PRECHECK or VERIFY, check that it contains` 起到 `contains no \`COMMIT;\`.` 止）、判据句、APPLY 判据句、NOTICE 列说明句（`The Expected NOTICE column is` 起到 `the rule at the top of this section.` 止）、`'through step ' + steps.length`、`'a run that stops after step ' + [VERIFY_C 步号, VERIFY_D 步号].join(' or step ') + ' has not finished'`、`'merges only after step ' + steps.length + ' has passed on production.'`；`doesNotMatch(/end it only on a VERIFY step|does not require C on either database/)`；tables[3] 表头 `['Failure', 'State of the database', 'Next']`、六个第一列逐字，committed 那行含 `'step ' + VERIFY_C 步号 + ' for C, step ' + VERIFY_D 步号 + ' for D'`；tables[4] 去掉表头后等于 `` [['neither', '1'], ['`20261127175345_community_campus_checks` only', String(<VERIFY_C 步号>)], ['both', String(<VERIFY_D 步号>)]] ``（cells() 只在整格以反引号开头并结尾时去反引号，这一格以 only 结尾，反引号保留；cells() 返回字符串）。
       - 新增第三条（must：它钉的是两个开关节里新加的前提句，属于发布节，不在砍序里）：sectionOf('## Reply notice switch') 和 sectionOf('## Member events switch') 都含 `The Community campus checks release has passed step 9 on both databases.` 变异：从任一节删这句 → 红。
       - 变异（一个脚本，每个单独做、恢复、核 RUNBOOK 和测试 sha256；用 `node --test --test-reporter=tap`，非 TTY 下默认 reporter 不输出 `not ok`）。每个只让第二条红、第一条一直绿：删判据句；`exactly the empty JSON array` 改成 `an empty JSON array`；`#### Before every run` 改名；删 member 那条 SELECT；续跑表 C only 改 4、改 2；删 `APPLY: unknown` 行；`step 3 or step 6` 改 `step 3`；VERIFY_C 文件哈希改一位；改 VERIFY_C 文件并同步两格（冻结常量处红）；VERIFY_B 发送哈希改一位；删第 7 步；对调第 5、6 步；加回 `end it only on a VERIFY step`；指令表退回两列；committed 行写成 `step 4 for C`；改合并那句；放一个未跟踪的更晚迁移副本；删 COMMUNITY_SYNC 那条；删发送前检查句；删 campus 行数那条 SELECT；删 NOTICE 列说明句。共 22 个（「C only 改 4」「改 2」算两个）；外加 D-61 原有的 R2–R6。
     - c. 两个开关节：:851–881 的列表末尾加第 4 条、:1095–1104 的列表末尾加第 5 条，原文 `The Community campus checks release has passed step 9 on both databases.`；:865–872 那段末尾加一句 `Once C and D are applied (condition 4), first pass VERIFY_<Dts>_community_campus_manual.sql, then VERIFY_20261125004742_community_event_sync_cap.sql (VERIFY_20261127175345 stops by design after D), then run those two checks in the same order, as in steps 6-9 of the Community campus checks release.`（`:1095` 那句「all four conditions」改成「all five conditions」）。顶部导航 :25–26 两行的第一格末尾各补 ` (only after the Community campus checks release has passed step 9 on both databases)`，例如 `| Community P3 is released; reply notices are still off (only after the Community campus checks release has passed step 9 on both databases) | [Reply notice switch](#reply-notice-switch) |`。
     - d. 冻结：P3+P4 节（RUNBOOK.md:635–738）一个字节都不改（第一条测试钉着）。RUNBOOK.md:445「Merging to `main` deploys the frontend」已过时（vercel.json:6 关着自动部署），本批不改，发布顺序以第 9 项 e 为准。
     - e. （a4）RUNBOOK.md:1029–1082「Campus events checks」整节改写，标题不改（runbook-safety-boundary 的锚 `#campus-events-checks` 不悬空），内容依次：① 不定时请求 calendars.illinois.edu（Eric 2026-11-28，robots.txt）；版主在管理台活动页粘贴列表页链接 → 预览（请求一次单条 ICS）→ 导入；导入不再请求；每行「刷新」请求一次；单行 1 分钟、每位管理员每小时 20 次、全站每小时 60 次，限流存储不可用时拒绝；末尾加英文一句 `Import only events open to the public, such as talks and workshops; do not import academic-calendar dates, holidays, deadlines or advising queues (D-33).` 再接一句 `Do not put a campus event, or the discussion topic of one, in a banner, and do not pin or feature that topic (D-33).`（都是纯文字，不加测试）。② 404 只记录 missing_since，分不清撤下和链接错（2026-11-28 实测），版主打开原页核对，需要时用 hide_event 下架。③ 错误码表：`campus_link_invalid`、`campus_calendar_not_allowed`、`bad_ics`、`too_large`、`campus_too_many_occurrences`、`http_*`（实际可能出现：http_403、http_403_edge、http_429、http_503、http_4xx、http_5xx）、`unexpected_failure`、`bad_json`、`campus_import_ended`、`campus_refresh_ended`、`campus_refresh_too_soon`、`campus_moderation_block`、`campus_rate_limited`、`campus_preview_expired`、`campus_unavailable`、`campus_outcome_unknown`、`timeout`、`upstream_redirect`、`campus_uid_mismatch`、`campus_unexpected_tz`、`campus_request_invalid`、`campus_preview_invalid`、`campus_import_invalid`、`campus_refresh_event_invalid`、`rate_limit_unavailable`，每个一句含义一句动作。④ `#### Removing rows on request`：开头一句英文 `Takedown requests arrive at the support address shown in the About block; the person who reads that mailbox forwards each one to a moderator the same day, and the 24 hours run from receipt.`（纯文字，不加测试）；版主 24 小时内对每行 hide_event；讨论帖另用 takedown_content；删库由 Eric 以 postgres 在 SQL editor 执行，只用下面两块之一；只有按日历删的，再提交一个把该日历移出 CAMPUS_CALENDARS 的 PR（按 key 删的不动白名单）：
       ```sql
       -- One event.
       DELETE FROM public.community_events
        WHERE source_type = 'campus' AND source_key = '<calendar>/<event>';
       ```
       ```sql
       -- Every event of one calendar.
       DELETE FROM public.community_events
        WHERE source_type = 'campus' AND split_part(source_key, '/', 1) = '<calendar>';
       ```
       ④ 在两块 SQL 之后再写一句英文：`A link removed by key is not imported again: record its source_key (nothing else) in the project's STATUS_LOG, and check that record before importing a link from that calendar.`（按日历删的，那本日历移出白名单后本来导不进。）指向 community_events 的外键只有 duplicate_of，ON DELETE SET NULL（20261120122054:181）。同一提交删 ENV_CHECKLIST.md:247 整行和 RUNBOOK.md:1242 告警表里 `community campus checks need attention` 那一行（发出它的 api/background-jobs.js:302–306 在第 5 项 g 删掉）。
     - 完成线：a5 上清单测试三条和 runbook-safety-boundary 全绿，22 个变异各只红第二条；`git diff -U0 c3b6ae6b -- RUNBOOK.md | grep '^@@'` 的每个 hunk 旧行号都落在 :25–26、:769–830、:851–881、:1029–1082、:1095–1104、:1242 六段之内。仍开着：两库九步（④ 第 1 条）；两库都跑完以后由下一批把 RELEASED_THROUGH 提到 D、加「已应用、不要再跑」一句。
  5. **服务端：解析器、抓取、链接、管理端三个动作、限流、删 worker 路径（α；a1–a4、a7）。** 合并后什么都不生效：CAMPUS_CALENDARS 仍为 []，app/src 不新增 `.rpc(`，verify-public-read-schema 不动。api 侧不新增 import 来源：只能 import api/_test-module-loader.mjs:7 SHARED_MODULES 里已有的文件；admin/index.js 不写 `fetch(`（api/_edge-redirect-runtime-boundary.test.mjs:65–74 要求 `fetch(` 次数等于 `redirect: 'manual'` 次数）。
     - a. （a1，should，砍序第 4）api/_campus-ics.test.mjs:255–256 换成（:254、:257–258 不动）：
       ```js
         for (const name of ['RRULE', 'RDATE', 'EXDATE', 'EXRULE', 'RECURRENCE-ID', 'DURATION']) {
           const mixed = [...name].map((char, i) => i % 2 ? char.toLowerCase() : char).join('')
           for (const spelled of [name, name.toLowerCase(), mixed]) {
             assert.deepEqual(await parseCampusIcs(insert(`${spelled}:X`), clock), { error: 'bad_ics' }, spelled)
           }
         }
       ```
       变异（api/_campus-ics.js:79）：A `name.toUpperCase()` → `name.toLocaleUpperCase('tr')`；B → `name === 'rrule' ? 'RRULE' : name`；C → `name`。A、B 在 c3b6ae6b 的旧测试下全绿、新测试下只这一条红；C 新旧都红。a2 之后再跑一遍：递归属性仍让整份文件 bad_ics（:79 直接 return，不走 skip）。TEST +0。
     - b. （a2，should，砍序第 5；`\"` 反转义算 must，砍序第 5 只砍跳过坏场次）api/_campus-ics.js：
       - :4 `/\\([\\;,nN])/g` → `/\\([\\;,nN"])/g`。
       - :28–30 拆成两句：
         ```js
           if (!uid || !title || !start || (fields.DTEND && !end)
             || (fields['LAST-MODIFIED'] && !modified)) return { error: 'bad_ics' }
           // D-62: one session whose end does not fit its start is skipped; the file stands only if the same event has good sessions.
           if (end && (start.allDay !== end.allDay || end.instant < start.instant)) return { error: 'bad_ics', skip: uid[1] }
         ```
       - :52 之后加 `  const skipped = []`；:71–74 改成：
         ```js
                 const occurrence = parseOccurrence(fields)
                 if (occurrence.skip) skipped.push(occurrence.skip)
                 else if (occurrence.error) return occurrence
                 else occurrences.push(occurrence)
                 if (occurrences.length + skipped.length > 400) return { error: 'campus_too_many_occurrences' }
         ```
       - :94 改成 `if (event_id != null && [...occurrences.map(row => row.event_id), ...skipped].some(id => id !== String(event_id))) return { error: 'campus_uid_mismatch' }`。
       - :99 之后加 `  if (skipped.some(id => !groups.has(id))) return { error: 'bad_ics' }`。
       - :115 → `  return { rows, skipped: skipped.length }`。content_hash、九键不变；occurrence_count 只数好场次。
       - 不新增 .ics 夹具（新 UID 会被 RUNBOOK §12 17d ② 当成基准树没有的邮箱拦下）。测试里由 campus-series-3.ics（UID 90000002-1..-3，基准树已有）改出坏首场：`DTSTART;VALUE=DATE-TIME:20261120T113000` → `DTSTART;VALUE=DATE:20261120`，`DTEND;VALUE=DATE-TIME:20261120T133000` → `DTEND;VALUE=DATE-TIME:20261119T190000`，下称 badFirst。UID 只用基准树已有的整行，不新造，也不靠拼接、模板或运行时构造（17d ②；D-59 的豁免不作先例）：坏场次要换成别的活动 id 时，把 campus-series-3.ics 第 4 行那一整行 UID 换成 campus-sample.ics 第 4 行那一整行 UID（两行都在测试里从夹具文件按行号原样读出来用，测试源码和本条正文都不手写这两个值）；凑场次时从 campus-series-3.ics 切出第 2 个 VEVENT 的原文（含它原有的 UID 行）重复插入（api/_campus-ics.js:70–98 按 VEVENT 计数、按 event_id 分组，不按 UID 去重）。新增文字里不出现基准树没有的 `<数字>@<域名>` 值。
       - 测试：:96 期望改为 `{ rows: [original], skipped: 0 }`。新增三条（时钟用 :17 的 clock）：① badFirst 正序、倒序（照 :66–67 拆 VEVENT）都得 skipped 1、rows 1 条、event_id '90000002'、occurrence_count 2、all_day false、starts_at `2026-11-21T17:30:00.000Z`、ends_at `2026-11-22T19:30:00.000Z`；② badFirst 再把第 2、3 场同样改坏（三场全坏）→ bad_ics；badFirst 的坏场次 UID 行照上面换成 campus-sample.ics 第 4 行 → bad_ics，同时传 event_id '90000002' → campus_uid_mismatch；在 badFirst 里再插 398 个第 2 个 VEVENT 的原文，合计 1 个坏场次、400 个好场次 → campus_too_many_occurrences，同一份去掉坏场次那个 VEVENT 后 parse 得 occurrence_count 400（好场次正好 400，「上限只数好场次」的变异才红得了）；③ campus-series-3.ics 只把三处 `SUMMARY:Synthetic series` 换成 `SUMMARY:Synthetic \"Quoted\" series`（不用 badFirst，5b 跳过部分被砍时也能跑）→ title_en === 'Synthetic "Quoted" series'，`\\\"` 只反转义一次。:127、:234 原样通过。
       - 变异：恢复整份拒绝 → ①② 红、:127 保持绿；删孤立检查 → ② 红；字符类去掉 `"` → ③ 红；上限只数好场次 → ② 红；UID 检查不看 skipped → ② 红。TEST +3。
     - c. （a3，must）api/_community-events-sync.js：
       - :7 之后加 `const CAMPUS_MAX_BYTES = 512 * 1024 // R12: about 1,039 bytes a session, so 400 sessions come before this cap.` 和 `const CAMPUS_USER_AGENT = 'Cornfield/1 (+https://www.illinimarket.com; <地址>)'`，`<地址>` 逐字照抄 api/admin/index.js:60 SUPPORT_EMAIL_FROM 的值（与 api/geocode.js:342 同一个；不新造地址，17d ② 会拦）。
       - :159 的 user-agent 改用 CAMPUS_USER_AGENT；:161 `maxBytes: MAX_BYTES` → `maxBytes: CAMPUS_MAX_BYTES`；:169 → `return { row: { ...Object.fromEntries(CAMPUS_ROW_KEYS.map(name => [name, card[name]])), source_updated_at: null }, skipped: parsed.skipped }`（LAST-MODIFIED 不稳定、不在只存清单里，学校行一律送 null；content_hash 本来不含它）。测试（也在 a3：UA 在这一提交改，:115 必须同提交改）：api/_community-campus-checks.test.mjs 顶部加 `const CAMPUS_UA = 'Cornfield/1 (+https://www.illinimarket.com; ' + /const SUPPORT_EMAIL_FROM = '([^']+)'/.exec(readFileSync(new URL('./admin/index.js', import.meta.url), 'utf8'))[1] + ')'`、`const CALENDARS = [{ id: '3715', name_en: 'Synthetic calendar' }]` 和一个记录请求的 fixture fetch（默认回 :56 那样的 sample 200），删 :30（只有 :115 用）；:12 的解构加 fetchCampusEvent（`{ CAMPUS_CHECK_CLAIM_INTERVAL_SECONDS, CAMPUS_CHECKS_PER_RUN, fetchCampusEvent, syncCampusEvents }`），a4 再收成 `{ fetchCampusEvent }`。:106 改成直接 `const checked = await fetchCampusEvent(fetch, '3715/90000001', 5000, '2026-11-13T18:00:00Z', CALENDARS)`：:108–114 不变，:115 改成等于 CAMPUS_UA；`Object.keys(checked.row).sort()` 等于 NINE，title_en、starts_at、content_hash 同 :119–121，`checked.row.source_updated_at === null`，`checked.skipped === 0`；:122–124 的泄漏检查改查 `JSON.stringify(checked)`；删 :116–117、:125（没有 apply 调用和 result）。:128 同样直接调：回 campus-404.html 404 → deepEqual `{ not_found: true }`；回 503 → `{ error: 'http_503' }`；source key `'3715/90000003'` 配 sample → `{ error: 'campus_uid_mismatch' }`；标题改成 `a 404 is not_found, a 503 is http_503 and a mismatched UID is an error`。变异：去掉 `source_updated_at: null` → :106 红；UA 改回 CornfieldSync/1 → :106 红。:157 请求 URL 不改（11-28 实测就是它）。CAACI 的 :7、:65 不动。
     - d. （a3，must）api/_community-events.js：
       - :136–138 改成：
         ```js
           const match = typeof value === 'string'
             && /^https:\/\/calendars[.]illinois[.]edu\/(?:detail\/([0-9]{1,6})(?:\?eventId=([0-9]{1,12})|\/([0-9]{1,12})\/?)|icalGmail\/([0-9]{1,6})\/([0-9]{1,12})(?:[.]ics)?(?:\?[^#\s]*)?)$/.exec(value)
           if (!match) return { error: 'campus_link_invalid' }
           const calendar_id = match[1] ?? match[4]
           const event_id = match[2] ?? match[3] ?? match[5]
         ```
         :139 删，:140–141 不变。查询串不保存。:135 白名单为空先拒保持在最前。
       - :157 → `    organizer_name: calendar.name_en,`（录入值不能盖掉署名）。:158 page_url 保持路径式（冻结 CHECK 20261120122054:223–228）。
       - 测试：:271 期望改 campus_link_invalid。新增一条：白名单参数 `[{ id: '3715', name_en: 'Synthetic calendar' }]`，`/detail/3715?eventId=90000001`、`/detail/3715/90000001`、`/icalGmail/3715/90000001.ics?hourOffset=0&x=1`、`/icalGmail/3715/90000001` 都得 `{ calendar_id: '3715', event_id: '90000001' }`；`/detail/3715?eventId=1&x=2`、`/detail/3715?eventId=`、`/detail/3715/1/extra`、`/export/3715`、13 位 id、空串得 campus_link_invalid；`/detail/7?eventId=1` 得 campus_calendar_not_allowed；`normalizeCampusEvent({ …合法投影, calendar_id: '3715', organizer_name: 'X' }, calendars).organizer_name === 'Synthetic calendar'`。变异：去掉 `?eventId=` 分支 → 红；去掉 `$` → extra 那例红；:135 挪到匹配之后 → :258 那例红；:157 改回 `??` → 红。TEST +1。
     - e. （a7，must）api/admin/index.js：
       - :796 之后加
         ```js
         // D-62 campus import and refresh: apart from the three capability sets (hasExactRoleCapabilities, :389) and from
         // admin_execute_mutation (its vocabularies are pinned); operator and owner, like hide_event.
         const CAMPUS_EVENT_ACTIONS = new Set(['preview_campus_event', 'import_campus_event', 'refresh_campus_event'])
         ```
         不能并进 MODERATION_ACTIONS、OWNER_ACTIONS、SECURITY_ACTIONS：:389–404 逐个比库里报的能力，多一个就让所有令牌认证失败。
       - 顶部加 `import { CAMPUS_CALENDARS, parseCampusEventLink } from '../_community-events.js'` 和 `import { campusApplied, fetchCampusEvent } from '../_community-events-sync.js'`（a4 把 campusApplied 改成 export）。
       - :1976 之后加 `  if (CAMPUS_EVENT_ACTIONS.has(body.action)) return handleCampusEvent(request, auth, body)`。
       - handleCampusEvent 控制流（第一句 `if (auth?.role !== 'operator' && auth?.role !== 'owner') throw codedError('admin_capability_denied')`；第二句 `if (!CAMPUS_CALENDARS.length) throw codedError('campus_calendar_not_allowed')`，在任何 RPC、限流和学校请求之前；CAMPUS_CALENDARS 只从顶部 import 取，调 parseCampusEventLink 和 fetchCampusEvent 时都显式传它，测试据此注入）：
         - preview：body 键恰好 `action, link`，link 是 ≤ 500 字符的字符串，否则 `campus_request_invalid`；`parseCampusEventLink(link, CAMPUS_CALENDARS)` 出错就抛那个码；限流（f）；service role 读 `community_events?select=id,availability&source_type=eq.campus&source_key=eq.<key>`，有行就返回 `{ data: { status: 'exists', event_id, availability } }`，不抓取；否则 `fetchCampusEvent(fetch, key, 5000, new Date(Date.now()).toISOString(), CAMPUS_CALENDARS)` 一次。返回 200 `{ data: { status, code, source_key, calendar_name, page_link, row, skipped, preview_token, expires_at } }`：status 'ok'（有 row）、'not_found'、'error'（code 原样）；page_link 用 `https://calendars.illinois.edu/detail/<cal>?eventId=<id>`；preview_token 只在 'ok' 时签发。来源的问题都放 data.status，不走 HTTP 错误。
         - preview_token：`<base64url(JSON.stringify({ v: 1, admin_id, source_key, row, skipped, exp }))>.<await hmacHex('campus-preview', payload)>`（hmacHex 在 :271），exp = 现在 + 600 秒。base64url 段：`new TextEncoder().encode(JSON.stringify(…))` 得字节，逐字节拼成二进制串再 `btoa`，去掉 `=`、`+/` 换成 `-_`；验签通过后反向解码，用 `new TextDecoder().decode(…)` 还原再 JSON.parse。不能直接 `btoa(JSON.stringify(…))`：标题里的非 Latin-1 字符（弯引号、破折号）会抛 InvalidCharacterError。
         - import：body 键恰好 `action, preview_token`；拆两段，重算 HMAC 后等长逐字节比较（循环异或累加，不用 `===`），不等 → `campus_preview_invalid`；admin_id ≠ auth.adminId → `campus_preview_invalid`；过期 → `campus_preview_expired`；row 键集不是九键 → `campus_preview_invalid`；日历已不在 CAMPUS_CALENDARS → `campus_calendar_not_allowed`。然后 `campusRpc('import_campus_event', { source_key_in, organizer_name_in: <白名单里该日历的 name_en>, row_in: row, actor_in: auth.adminId })`，返回 `{ data: { event_id, created } }`。import 不请求学校、不吃两个限流桶（仍受 :2242 的每 IP 120/分钟）。
         - refresh：body 键恰好 `action, event_id`，event_id 是 UUID；限流（f）；`campusRpc('begin_campus_event_refresh', { event_id_in })` 得 source_key；`fetchCampusEvent(fetch, source_key, 5000, new Date(Date.now()).toISOString(), CAMPUS_CALENDARS)` 一次；`outcome = checked.row ? 'ok' : checked.not_found ? 'not_found' : 'error'`；`campusRpc('apply_campus_event_check', { event_id_in, outcome_in: outcome, row_in: checked.row ?? null })`；`campusApplied` 不过 → `campus_outcome_unknown`。返回 `{ data: { status: outcome, code: checked.error ?? null, skipped: checked.skipped ?? 0, availability, missing_checks, rejected } }`。
         - campusRpc(fn, args)：照 supportEmailRpc（:1240）的写法，service role POST `/rest/v1/rpc/<fn>`；只认 D 的逐字哨兵：`campus_import_invalid`、`campus_import_ended`、`campus_refresh_event_invalid`、`campus_refresh_ended`、`campus_refresh_too_soon` 原样抛；以 `moderation_block:` 开头 → `campus_moderation_block`；code 为 PGRST202、42883、42P01 → `campus_unavailable`；其他 → `campus_outcome_unknown`。永不回传 PostgREST 原文。
       - handler catch（:2322–2342）加映射：`campus_request_invalid`、`campus_link_invalid`、`campus_import_invalid`、`campus_preview_invalid`、`campus_refresh_event_invalid` → 400；`campus_calendar_not_allowed` → 403；`campus_preview_expired`、`campus_import_ended`、`campus_refresh_ended`、`campus_refresh_too_soon`、`campus_moderation_block` → 409；`campus_rate_limited` → 429；`campus_unavailable`、`campus_outcome_unknown`、`rate_limit_unavailable` → 503。这三个动作不返回 admin_outcome_unknown。
       - resource community_events 的 select（:1641–1643）在 `topic:posts(title,status)` 前追加 `source_key,last_checked_at,last_seen_at,missing_since,`。不加 content_hash、created_by（api/_admin-event-actions.test.mjs:249 钉着）。:246 的列循环加这四列。这一条放在 a8，与第 6 项的校验器、CommunityEventRow 和两个夹具同一提交（synth 第 3 节：select 先加而校验器没加的 head 上，管理台活动页整页为空，测试抓不到）。
     - f. 限流（a7，must）：preview 在已有行检查之前、refresh 在 begin 之前，依次 `rpc('edge_rate_hit', { bucket_in: 'admin:campus-fetch:' + auth.adminId, max_in: 20, window_secs_in: 3600 })`、`rpc('edge_rate_hit', { bucket_in: 'admin:campus-fetch:all', max_in: 60, window_secs_in: 3600 })`。任一回 false → `campus_rate_limited`；不是 true/false 或抛错 → `throw codedError('rate_limit_unavailable')`，经上面的 catch 映射成 503（与 :2244、:2247 同一个码）。必须在 begin 之前：begin 写 last_checked_at 会占掉这一行一分钟。
     - 测试（a7）：新文件 api/_admin-campus-events.test.mjs，照 api/_admin-event-actions.test.mjs:58–64 的 loadHandler（inlineSharedApiImports + data: URL）；白名单这样注入：在 inlineSharedApiImports 之前，把 admin 源码里那一行 `import { CAMPUS_CALENDARS, parseCampusEventLink } from '../_community-events.js'` 换成 `import { parseCampusEventLink } from '../_community-events.js'` 加 `const CAMPUS_CALENDARS = Object.freeze(<注入值>)` 两行，断言恰好替换一次；每条都显式注入（默认 `[{ id: '3715', name_en: 'Synthetic calendar' }]`，第 2 条注入 `[]`）。共享模块由 api/_test-module-loader.mjs:9–26 在加载时预先内联，改不到，所以不碰 api/_community-events.js:2，β 改 :2 不影响这个文件；时钟用替换 `Date.now()` 的同样办法。mock fetch 分 supabase.test 和 calendars.illinois.edu，真实网络 0 次。十二条：
       1. 角色：security_admin 三个动作都 403 admin_capability_denied，除 :2242 网络限流和 :2251 validateBearer 的 admin_token_authorization_v2 之外 RPC 0、学校请求 0；operator、owner 都放行。变异：只放 owner → operator 那例红；三个动作加进 MODERATION_ACTIONS → 所有认证例红。
       2. 白名单为空（注入 `[]`）：三个动作都 403 campus_calendar_not_allowed，学校请求 0，除网络限流和 admin_token_authorization_v2 之外 RPC 0。变异：白名单检查挪到限流之后 → 红。
       3. preview 三种链接写法各只请求一次固定 URL（逐字等于 :157 模板），method GET，redirect 'manual'，user-agent 等于 CAMPUS_USER_AGENT。变异：CAMPUS_USER_AGENT 改回 c3b6ae6b :159 的旧 UA → 红。
       4. preview 遇已有行：status 'exists'，学校请求 0。变异：preview 不查已有行 → 学校请求 1 次，红。
       5. preview 来源结果：404 → 'not_found'、没有 preview_token；bad_ics、too_large、http_503 → 'error'、code 原样。变异：not_found 也签发 preview_token → 红。
       6. import 合法 token：恰好一次 import_campus_event，参数逐字 `{ source_key_in, organizer_name_in: 'Synthetic calendar', row_in: <九键>, actor_in: <adminId> }`，学校请求 0；另一例夹具标题是 `Synthetic “Quoted” – series`，preview → import 往返后 row_in.title_en 逐字等于它。变异：编码改成直接 `btoa(JSON.stringify(…))` → 这例红。
       7. import 拒绝：row 改一位、换另一位 admin 的令牌、过期、少一个键都 400/409 且 RPC 0。变异：去掉验签 → 篡改那例红；去掉 admin_id 比较 → 换人那例红。
       8. refresh 在网络限流和 admin_token_authorization_v2 之后的调用序列恰好 `edge_rate_hit(个人) → edge_rate_hit(全站) → begin → 学校 GET → apply`；返回体字段逐字。变异：对调两个 edge_rate_hit → 序列断言红。
       9. refresh 分支：begin 回 55000 campus_refresh_too_soon → 409、学校请求 0；404 → apply 的 outcome_in 'not_found'、返回 status 'not_found'；apply 回 rejected true → status 'ok'、rejected true。变异：not_found 映射成 'error' → 红。
       10. 限流：两个桶参数逐字；个人桶 false → 429、全站桶不调、学校 0；全站桶 false → 429；回 'yes'、HTTP 500、抛错都 503 且学校 0；refresh 被限流时 begin 0 次。变异：max_in 改 200 → 红；失败改成放行 → 503 那几例红；限流挪到 begin 之后 → 「begin 0 次」红。
       11. 哨兵：PostgREST 回 `{"message":"Synthetic private detail","code":"XX000"}` → 503 campus_outcome_unknown，响应体不含原文；PGRST202 → 503 campus_unavailable；五个 D 哨兵和 `moderation_block:event_title:` 各映射到上表状态。变异：campusRpc 的其他分支改成 `throw codedError(body.message)` → XX000 那例响应体含 `Synthetic private detail`，红；PGRST202 映射改成 campus_outcome_unknown → 红。
       12. 请求形状：多一个键、link 501 字符、event_id 不是 UUID → 400 campus_request_invalid，RPC 0。变异：去掉键集检查 → 多键例红。
       现有 api/_admin-*.test.mjs、scripts/admin-*.test.mjs、api/_edge-redirect-runtime-boundary.test.mjs 原样通过。TEST +12。
     - g. （a4，must）删 worker 的学校路径（D 已删 claim，留着的代码调不通；与 robots.txt 的决定一致；仓库不留死代码）：
       - api/_community-events-sync.js：删 :139–141（两个常量和注释）、:143（UUID，只有 :201 用）、:183–238（syncCampusEvents）；:175 `function campusApplied` 改成 `export function campusApplied`。CAMPUS_KEY、CAMPUS_ROW_KEYS、fetchCampusEvent 保留。
       - api/background-jobs.js：:8 → `import { syncCaaciEvents } from './_community-events-sync.js'`；删 :189、:278–283、:302–306。
       - api/_community-campus-checks.test.mjs（7 条 → 4 条）：删 :64、:73、:93、:144、:173 五条，以及只为它们存在的辅助代码：:7–9（originalFlag、originalNow、originalError）、:16–21 的 afterEach（:3 的 import 随之去掉 afterEach）、:24–27 ROWS、:31 finishArgs、:33–62 run()；:12 改成 `const { fetchCampusEvent } = await import('./_community-events-sync.js')`。保留 :6、:10–11、:13–15、:22、:28–29 和 a3 加的 CAMPUS_UA、CALENDARS、fixture fetch，以及 a3 改写的两条。新增两条：③ 300 KiB 合法 ICS 被接受、600 KiB 得 too_large，UA 逐字等于 CAMPUS_UA；④ 返回体用第 5 项 b 的 badFirst 写法（campus-series-3.ics 第 1 场改坏），`fetchCampusEvent(fetch, '3715/90000002', 5000, '2026-11-13T18:00:00Z', CALENDARS)` 得 skipped 1。变异：:161 退回 MAX_BYTES → ③ 红；UA 改回 CornfieldSync/1 → ③ 红；不透传 skipped → ④ 红。:144 的 rejected 和坏结果覆盖已在 e 的第 9、11 条。
       - api/_community-events-sync-worker.test.mjs：:9 数组删 `'COMMUNITY_SYNC_CAMPUS_EVENTS'`（新测试自己设、自己恢复）；删 :38、:63（`if (body.source_in === 'campus') …` 那一行）、:65–70、:248–312；加一条 `the campus flag adds nothing: no response field and no campus request`：设 COMMUNITY_SYNC_CAMPUS_EVENTS='1' 跑 worker，响应体没有 community_campus_checks 键，calendars.illinois.edu 请求 0 次，RPC 名里没有 'campus'，测试结束恢复环境变量。变异：把 background-jobs 那段加回来 → 红。
       - scripts/community-campus-checks.test.mjs：:12 改 import `{ fetchCampusEvent }`；:315–367 改成测试里直接 `SELECT public.claim_campus_event_checks(1)`（C 仍有它）取行，对每行 fetchCampusEvent + `apply_campus_event_check`，断言 :358–360 不变，删 :357（sync 返回值）和 :361（sync_state，学校路径不再有）；:315 的标题不改；删 :316–317、:364–365 的开关设置，把 :328–356 的 syncCampusEvents 调用换成直接 claim、fetchCampusEvent、apply 的循环；循环里调 `fetchCampusEvent(<:331 那个计数的 fixture fetch>, row.source_key, 5000, new Date(Date.now()).toISOString(), [{ id: '3715', name_en: 'Synthetic calendar' }])`，即 :330 的白名单改由第 5 个参数显式传入（α 上 CAMPUS_CALENDARS 仍是 []，不传只得 campus_calendar_not_allowed，:359 必红）。
       - ENV_CHECKLIST.md:247、RUNBOOK 那节随第 4 项 e。
       - TEST：campus-checks −3、worker −2、scripts 0。
     - 完成线：a1–a4、a7 各自的测试和变异按期望，`git grep -n "COMMUNITY_SYNC_CAMPUS_EVENTS\|syncCampusEvents\|claim_campus_event_checks" -- api app/src ENV_CHECKLIST.md` 只剩 api/_community-events-sync-worker.test.mjs 那一条新测试里的环境变量名。仍开着：白名单（β）。
  6. **管理台 UI 和 i18n（α，a8，must；第 5 项 e 的 select 改动同在 a8）。**
     - app/src/pages/admin/index.vue:
       - :278 那一行之后、:279 之前加导入面板 `<view class="campus-import" data-test="campus-import">`：标题 admin.campusImportTitle；`<input maxlength="500" :placeholder="t('admin.campusLinkPh')" :aria-label="t('admin.campusLinkPh')" data-test="campus-link">`（:aria-label 不能少：app/smoke/core-keyboard-a11y.test.mjs:49–60 拒收没名字的输入框）；「预览」按钮 `data-action="preview_campus_event"`（「预览」「导入」「刷新」三个按钮都照 :291–293 的形状写：`:class="['mini-btn', { disabled: <busy> }]" role="button" :tabindex="<busy> ? -1 : 0" :aria-disabled="<busy> ? 'true' : 'false'"` 加 data-action 和 @click；app/smoke/admin-keyboard-a11y.test.mjs:46–52 和 core-keyboard-a11y.test.mjs:190 起钉这几项）。预览卡（status 'ok'）：标题、起止（用 eventConsoleMeta 同一种芝加哥时间写法）、地点（写成 `{{ String(<预览行>.location ?? '') }}`，不在插值里裸读 `.location`：app/smoke/localized-user-facing-labels.test.mjs:99–118、:130–147 把括号深度 0 的 `.location` 记为 offender，这个测试保持绿）、`t('admin.campusPreviewMeta', { count, calendar })`、skipped > 0 时 admin.campusSkipped、原页链接（page_link，target _blank，rel noopener）、「导入」按钮 `data-action="import_campus_event"`。'exists' 显示 admin.campusExists；'not_found' 显示 admin.campusNotFoundPreview、没有导入按钮；'error' 显示对应 admin.campusErr.*。面板里不写 `resource: 'community_events'` 字面量（app/smoke/community-event-console.test.mjs:30–36 钉它只出现一次）。
       - 学校行：:288 之后加状态行：last_checked_at 有值时 `t('admin.campusLastChecked', { when })`；missing_since 有值时 `<text class="pill pill-pending" data-test="campus-missing">{{ t('admin.campusNotFound', { when }) }}</text>`；missing_since 为空且 `eventConsoleCampusStale(e)` 为真时 `<text class="pill pill-pending" data-test="campus-stale">{{ t('admin.campusStale', { when }) }}</text>`（{when} 填 last_seen_at，写法同 campusLastChecked）；不自动隐藏、不改按钮。状态行旁加原页链接：`<a :href="eventConsoleCampusLink(e)" target="_blank" rel="noopener" data-test="campus-source-link">{{ e.source_key }}</a>`（v-if 链接不为 null；文字就是 source_key，不加 i18n 键，版主按单条删库时记的也是它）。:293 之后加刷新按钮 `data-action="refresh_campus_event"`，条件 `eventConsoleCanRefresh(e, Date.now())`。
       - :973 之前、CommunityEventRow 里加 `source_key: string; last_checked_at: string | null; last_seen_at: string | null; missing_since: string | null`；isStrictCommunityEventRow（:1844–1866）的键数组在 :1847 的 `'partner', 'topic',` 之后接这四个（`'topic', 'source_key', 'last_checked_at', 'last_seen_at', 'missing_since',`；插在前面会让 app/smoke/community-event-console.test.mjs:38 的正则红，那条不改），校验 `typeof value.source_key === 'string' && (value.source_type !== 'campus' || /^\d{1,6}\/\d{1,12}$/.test(value.source_key))`（20261120122054:150 是 NOT NULL；CAACI、member 是 UUID 形状，partner 是任意文本，如 scripts/fixtures/community-events-database.mjs:88 的 `chess-club|https://…`，只校验 campus 形状），三个时间为 null 或 ISO。
       - 三个请求不走 apiPost（:3088：它预留幂等日志，超时后去 admin_mutation_requests 对账，这三个动作不进那张表，一次超时就锁台）。新写 `postCampus(body, owner)`，放在 `async function apiPostLocked<T>`（:3154）那个函数之后（不放进 apiPost 到 apiPostLocked 之间：app/smoke/admin-request-target-boundary.test.mjs:262–270、:357–360 按位置切片）；第一句 `if (!adminWritesReady.value) throw new Error('admin_reconciliation_required')`（与 apiPost :3093 同一条件、同一个错，showAdminRequestError :1128 已有对应文案）；然后照 app/src/api/adminSupportReply.ts 单独发 POST /api/admin，带 bearer，不带 Idempotency-Key；超时或 5xx 只提示 admin.campusErr.unknown（导入按 key 幂等，刷新有 1 分钟节流，重试安全）。busy 复用 moderationMutationBusy，key `campus:link` 和 `event:<id>`。成功后 `loadTab('community_events', owner, true)`，toast admin.campusImported / admin.campusRefreshed / rejected 时 admin.campusRefreshRejected。
     - app/src/utils/eventConsole.ts（不加 import，community-event-console.test.mjs:20 只改写 `'./eventTime'` 一个 import）：新导出
       ```ts
       /** D-62: a campus row may be refreshed until it ends, hidden or not, as begin_campus_event_refresh allows. */
       export function eventConsoleCanRefresh(row: Pick<EventConsoleRow, 'source_type' | 'starts_at'> & { ends_at: string | null }, now: number): boolean {
         return row.source_type === 'campus' && Date.parse(row.ends_at ?? row.starts_at) >= now
       }
       ```
       （与 D 的 `coalesce(ends_at, starts_at) < now()` 同一判据；EventConsoleRow 接口不改。）同文件再新导出（不加 import）：
       ```ts
       /** D-62: the moderator checks a campus row on the page its own list links to (?eventId=), never the stored path form. */
       export function eventConsoleCampusLink(row: { source_type: string; source_key: string | null }): string | null {
         const match = row.source_type === 'campus' && row.source_key ? /^([0-9]{1,6})\/([0-9]{1,12})$/.exec(row.source_key) : null
         return match ? `https://calendars.illinois.edu/detail/${match[1]}?eventId=${match[2]}` : null
       }
       ```
       同文件再新导出（不加 import）：
       ```ts
       /** D-62: a refresh was refused (m7 keeps last_seen_at), so the shown details are older than the last check. */
       export function eventConsoleCampusStale(row: { source_type: string; last_checked_at: string | null; last_seen_at: string | null; missing_since: string | null }): boolean {
         return row.source_type === 'campus' && row.missing_since === null && row.last_checked_at !== null && row.last_seen_at !== null
           && Date.parse(row.last_checked_at) > Date.parse(row.last_seen_at)
       }
       ```
     - i18n（文件是 app/src/composables/i18n/messages/zh.ts、en.ts，下文简称 zh.ts、en.ts）：zh.ts:1411、en.ts:1419（'admin.eventHasDiscussion'，事件那一组的末尾）之后同名同序加 28 个键（中文 / 英文）：admin.campusImportTitle 导入学校活动 / Import a campus event；admin.campusLinkPh 粘贴 calendars.illinois.edu 的活动链接 / Paste a calendars.illinois.edu event link；admin.campusPreview 预览 / Preview；admin.campusImport 导入 / Import；admin.campusRefresh 刷新 / Refresh；admin.campusPreviewMeta {count} 场 · 来源：{calendar} / {count} occurrences · Source: {calendar}；admin.campusSkipped 有 {count} 场的时间格式不对，已跳过，其余照常导入 / {count} occurrence(s) had malformed times and were skipped; the rest import as usual；admin.campusExists 这条活动已经导入过，可以在下面的列表里刷新 / This event is already imported; refresh it in the list below；admin.campusImported 已导入 / Imported；admin.campusRefreshed 已刷新 / Refreshed；admin.campusRefreshRejected 学校页面的新内容没通过检查，页面上仍显示原来的内容 / The new campus details did not pass review; the event keeps its previous details；admin.campusStale 上次刷新时学校页面的新内容没通过检查，页面上仍是 {when} 的内容 / The last refresh found campus details that did not pass review; the page still shows the details from {when}；admin.campusLastChecked 上次刷新 {when} / Last refreshed {when}；admin.campusNotFound {when} 起学校日历返回 404。可能已经撤下，也可能链接有误，系统分不清。请打开原页核对，需要时手动下架。 / Since {when} the campus calendar answers 404. The event may have been removed or the link may be wrong; the two look the same. Open the campus page to check, and take the event down yourself if needed.；admin.campusNotFoundPreview 学校日历返回 404：可能已经撤下，也可能链接有误。没有导入。 / The campus calendar answered 404: the event may have been removed or the link may be wrong. Nothing was imported.；admin.campusErr.link 认不出这个链接。请从学校日历的列表页复制活动链接。 / This link is not recognized. Copy the event link from the campus calendar list page.；admin.campusErr.calendar 这个日历还没开放导入。 / Imports from this calendar are not open.；admin.campusErr.badIcs 学校日历返回的内容解析不了，没有写入。 / The campus calendar returned something that could not be read; nothing was written.；admin.campusErr.tooLarge 这个活动的日历文件超过 512 KB，没有写入。 / This event's calendar file is over 512 KB; nothing was written.；admin.campusErr.tooMany 这个活动超过 400 场，没有写入。 / This event has more than 400 occurrences; nothing was written.；admin.campusErr.source 学校日历暂时没有正常回应（{code}），请稍后再试。 / The campus calendar did not answer normally ({code}). Try again later.；admin.campusErr.ended 活动已经结束，不再导入或刷新。 / This event has ended; it is no longer imported or refreshed.；admin.campusErr.tooSoon 一分钟内刚刷新过，请稍后再试。 / Refreshed less than a minute ago. Try again shortly.；admin.campusErr.moderation 标题或地点含屏蔽词，没有写入。 / The title or location contains a blocked word; nothing was written.；admin.campusErr.rateLimited 抓取太频繁，请稍后再试。 / Too many fetches. Try again later.；admin.campusErr.expired 预览已过期，请重新预览。 / The preview has expired. Preview again.；admin.campusErr.unavailable 导入功能还没在这个数据库上启用。 / Importing is not enabled on this database yet.；admin.campusErr.unknown 没有完成，可以再试一次。 / That did not go through. You can try again.。showAdminRequestError（:1122–1144）和预览卡 'error' 分支按这张表取键：campus_link_invalid → campusErr.link；campus_calendar_not_allowed → calendar；bad_ics、campus_uid_mismatch、campus_unexpected_tz → badIcs；too_large → tooLarge；campus_too_many_occurrences → tooMany；以 `http_` 开头的码（按前缀匹配，不用 `/^http_\d+$/`：http_4xx、http_5xx、http_403_edge 也要落到这里）、timeout、upstream_redirect、unexpected_failure、bad_json → source（{code} 填原码）；campus_import_ended、campus_refresh_ended → ended；campus_refresh_too_soon → tooSoon；campus_moderation_block → moderation；campus_rate_limited → rateLimited；campus_preview_expired → expired；campus_unavailable → unavailable；campus_request_invalid、campus_preview_invalid、campus_import_invalid、campus_refresh_event_invalid、campus_outcome_unknown、rate_limit_unavailable 和其他 → unknown。
     - 测试：
       - app/smoke/community-event-console.test.mjs：row() 夹具补四个键；新增一条 eventConsoleCanRefresh：campus 未结束 true、已结束 false、caaci/partner/member false、hidden 的 campus true；同一条里 eventConsoleCampusLink：campus `3715/90000001` → `https://calendars.illinois.edu/detail/3715?eventId=90000001`，caaci 行和 source_key null → null。同一条里 eventConsoleCampusStale：campus 行 last_checked_at 晚于 last_seen_at 且 missing_since 为 null → true；两者相等、missing_since 有值、last_seen_at 为 null、caaci 行 → false。变异：不看 source_type → 红；不看结束 → 红；Stale 不看 missing_since → 红。TEST +1。
       - app/smoke/community-event-console.spec.ts：api.rows 每行补四个键（不补则严格校验器拒掉整页、现有 6 条全红；partner 行的 source_key 用带 `|` 的文本，钉住非 campus 行不校验形状）；新增八条（每条单独 `test(`，不套宽度循环；⑦ 是一条 test，在内部循环四种宽度和主题组合）：① 粘贴 `https://calendars.illinois.edu/detail/3715?eventId=90000001` → 预览，POST 体逐字 `{"action":"preview_campus_event","link":…}`、请求头没有 idempotency-key → 预览卡有标题和 `来源：Synthetic calendar` → 导入，POST 体逐字 `{"action":"import_campus_event","preview_token":…}` → 列表重读 1 次；② preview 回 not_found：404 文案、没有导入按钮；③ preview 回 error（too_large、bad_ics、timeout 各一次）：对应文案，timeout 落到 source 文案且含 `timeout`；④ skipped 2：跳过提示；⑤ 学校行刷新：POST 体逐字 `{"action":"refresh_campus_event","event_id":…}`，再点回 409 campus_refresh_too_soon 显示 tooSoon 文案；⑥ 刷新回 status not_found：状态行出现、hide 按钮仍在、行仍可见；学校行的 `[data-test="campus-source-link"]` href 逐字等于 `https://calendars.illinois.edu/detail/3715?eventId=90000001`、target `_blank`；CAACI 行没有刷新按钮、状态行和这个链接；另一条学校行 last_checked_at 晚于 last_seen_at、missing_since 为 null → `[data-test="campus-stale"]` 文案等于 copy 的 campusStale 填 last_seen_at，其他行没有；⑦（开头 `test.setTimeout(120_000)`）390 和 1280 × 浅色和深色各一次 visualAudit：small、contrast 为空，`audit.axe ?? []` 为空，横向溢出 0；⑧ 管理台处于结果恢复状态（adminWritesReady 为 false，照页面加载时读未对账幂等记录的那条路径造，格式照 app/smoke/admin-idempotency-journal.test.mjs）时点预览：没有 POST 发出，显示 admin.outcomeRecoveryBlocked 文案；spec 里造不出这个状态的，这条记【跳过】、原因进 STATUS_LOG，smoke 计数照扣 1。断言文案用 copy[key]，不抄中文。变异：postCampus 改走 apiPost → ① 红；postCampus 去掉 adminWritesReady 检查 → ⑧ 红；刷新按钮条件去掉 campus → ⑥ 红；链接改用 page_url 原值 → ⑥ 红；校验器漏 missing_since → 整页空、列表例红；not_found 也显示导入按钮 → ② 红；timeout 不映射到 source → ③ 红；去掉 skipped 提示 → ④ 红；campus_refresh_too_soon 映射到 unknown → ⑤ 红；导入面板加 `width: 120vw` → ⑦ 溢出红；去掉 campusStale 的 missing_since 条件 → ⑥ 红。smoke +8。
     - 完成线：a8 上 console 两个测试文件全绿、十四个变异按期望（test.mjs 三个、spec 十一个；⑧ 记【跳过】时为七条、smoke +7、十三个变异；④ 随 5b 砍掉时同样是七条、smoke +7、十三个变异；两样都砍时六条、smoke +6、十二个变异），i18n 键对齐测试通过。仍开着：无。
  7. **客户端 β（~/work/illini-campus-client；b1–b5；合并条件：生产跑完 C+D 第 9 步之后，第 9 项 e）。**
     - a. （b1）探针按 D 之后的形状。scripts/verify-public-read-schema.mjs:93 之后加：
       ```js
         // D-62: the campus import, refresh and check functions are service-role only; the
         // detail line's reader answers anyone; the scheduled claim no longer exists after D.
         for (const [routine, args] of [
           ['import_campus_event', { source_key_in: null, organizer_name_in: null, row_in: null, actor_in: null }],
           ['begin_campus_event_refresh', { event_id_in: null }],
           ['apply_campus_event_check', { event_id_in: null, outcome_in: null, row_in: null }],
         ]) {
           const name = `community campus rpc ${routine}`
           const campus = await fetchImpl(new URL(`/rest/v1/rpc/${routine}`, url), {
             method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
             body: JSON.stringify(args), redirect: 'error', signal: AbortSignal.timeout(10_000),
           })
           await campus.body?.cancel()
           if (campus.status === 401) { results.push({ name, status: campus.status }); continue }
           if (campus.status === 404) throw new Error(`public_schema_mismatch: ${name} returned HTTP 404; apply the reviewed migrations to this test target before testing the candidate`)
           throw new Error('public_schema_unexpected_response')
         }
       ```
       然后 checked_at：body `{ event_id_in: '00000000-0000-0000-0000-000000000000' }`，非 200 → `public_schema_mismatch: community campus checked-at rpc returned HTTP ${status}; apply the reviewed migrations to this test target before testing the candidate`；body 不是 `null` → public_schema_unexpected_response；通过记 `{ name: 'community campus checked-at rpc', status: 200 }`。最后 claim：body `{ limit_in: null }`，必须 404（记 `{ name: 'community campus claim rpc absent', status: 404 }`）；401 → `public_schema_mismatch: community campus claim rpc still exists (HTTP 401); apply migration D to this test target`；其他 → unexpected。scripts/public-read-schema.test.mjs:22 注释加「five campus probes」、:23 13 → 18；migrated() 对三个服务函数回 401、checked_at 回 200 `null`、claim 回 404。新增一条：三个服务函数分别回 404、200、400（404 报 mismatch 原文，其余 unexpected）；checked_at 回 401、404、500 报 mismatch 带状态码，body `"2026-11-12T20:05:00+00:00"`、`[]`、`{}`、`false` 报 unexpected；claim 回 401 报 still exists、回 200 报 unexpected；`results.filter(r => r.name.startsWith('community campus '))` 的 status 依次是 [401, 401, 401, 200, 404]（这五条排在 topic state 之前；:65 的 `results.at(-1)` 仍是 topic state，不改）；五个请求 body 逐字、不带 Authorization、redirect 'error'、signal 是 AbortSignal。变异：404 也当通过 → 红；去掉 body 必须 null → 红；claim 期望改成 401 → 红。TEST +1。
       - β 的 PR public smoke 连 staging（ci.yml:392；supervisor 用 `gh variable list` 核过 PR_SMOKE_SUPABASE_URL 是 staging），staging 跑完第 9 步之前在「Verify public read schema before browser startup」这一步必红，报错原文 `public_schema_mismatch: community campus rpc import_campus_event returned HTTP 404; apply the reviewed migrations to this test target before testing the candidate`。PR 正文写明这一句。不准为了变绿删或跳过探针（STOP-14）。这一步红了以后，public-smoke 里排在它后面的「Install Playwright (webkit + chromium)」「Verify touch zoom」「Smoke (logged-out page sweep only)」都被跳过（ci.yml:427–458 没有 `if: always()`），所以 β 的 Playwright 改动在 staging 跑完第 9 步之前只有 tony-ws 的结果。探针用 anon 调三个只授权给 service_role 的函数是安全的：托管库对 :72–93 的同步探针每次都回 401，从没崩过；段错误只出现在本地回放镜像 17.6.1.104 上。所以 REGRESSION_D 只用 has_function_privilege 测权限，托管探针可以直接调。
     - b. （b2）详情第 11 行。app/src/composables/useCommunityEvents.ts :77 之后加（不加 import；第二个参数写字面对象，verify-deployed-rpcs 才读得到 event_id_in，scripts/verify-deployed-rpcs.mjs:161–168）：
       ```ts
         // D-62: when the campus calendar last matched this row (SPEC 6.7.6 row 11); null when there is no answer.
         // PostgREST sends six fractional digits; keep three so every engine parses it.
         async function campusCheckedAt(eventId: string): Promise<string | null> {
           return supabase.rpc('community_campus_event_checked_at', { event_id_in: eventId })
             .then(({ data, error }) => {
               const value = !error && typeof data === 'string' ? data.replace(/(\.\d{3})\d+/, '$1') : null
               return value && Number.isFinite(Date.parse(value)) ? value : null
             }, () => null)
         }
       ```
       :148 的 return 加 campusCheckedAt。app/src/pages/event/detail/index.vue：:124 解构加 campusCheckedAt；:147 之后加 `    else if (row?.source_type === 'campus') void campusCheckedAt(row.id).then(value => { if (mine === epoch) lastSuccess.value = value })`；:78 改成 `v-if="(event.source_type === 'caaci' || event.source_type === 'campus') && lastSuccess"`，文字 `t(event.source_type === 'campus' ? 'events.checkedAtCampus' : 'events.checkedAt', { when: formatEventCheckedAt(lastSuccess, language, now) })`。i18n：zh.ts:1115 之后 `'events.checkedAtCampus': '来源信息核对于 {when}，以学校页面为准',`；en.ts:1123 之后 `'events.checkedAtCampus': 'Source last checked {when}. Check the campus page for changes.',`。列表页不加读取，学校 26 小时灰字不做（维持 D-59）。
       - node（app/smoke/community-event-reads.test.mjs 新增一条）：回 `'2026-11-12T20:05:00.123456+00:00'` → `'2026-11-12T20:05:00.123+00:00'`；data null、error、`[]`、`'not a time'`、reject（Promise 在 rpc 被调用时才创建）都 null；每种都恰好一次 `{ name: 'community_campus_event_checked_at', args: { event_id_in: id } }`。变异：去掉 typeof → `[]` 那条红；去掉 `() => null` → reject 红；参数名改 id_in → 调用断言红；去掉小数截断 → 第一条红。TEST +1。
       - Playwright（community-event-freshness.spec.ts）：:92–107 的循环改成 caaci、campus 显示、member、partner 不显示（campus 用 route 回值）；新增五条：① 学校详情 route `**/rest/v1/rpc/community_campus_event_checked_at` 回 `"2026-12-07T15:04:05.123456+00:00"`，英文 `Source last checked Dec 7, 9:04 AM CT. Check the campus page for changes.`、中文 `来源信息核对于 12月7日 09:04 CT，以学校页面为准`，13px，请求体逐字 `{"event_id_in":"<夹具 campus id>"}` 只 1 次——**这条在 WebKit 上通过是 β 的合并门槛之一**（文案中的时间格式以 formatEventCheckedAt 现有输出为准，先跑一次照实测写，不改格式函数）；② 回 `null`、500、`[]` 都不显示，标题和按钮照常；③ pending 时页面先出、没有第 11 行，放行后出现；④ member、partner、caaci、不带 id 四种打开方式 networkidle 后这个 RPC 计数 0；⑤（一条 test，开头 `test.setTimeout(240_000)`，照 app/smoke/a11y-tree.spec.ts:111 的先例，内部循环八种组合）390 和 1280 × 浅色和深色 × 中文和英文 visualAudit：small、contrast、`audit.axe ?? []` 为空，溢出 0。:176–215 的 sync_state 计数保留。新测试都单独 route 这个 RPC：community-topic-fixture.ts:94、community-events.spec.ts:87–99 对没列出的请求回 `[]` 200。变异：删 campus 分支 → ① 红；对所有来源都调 → ④ 红；学校行用 events.checkedAt → ① 红；`null`、`[]` 不判空直接渲染 → ② 红；第 11 行等 RPC 返回后才渲染整页 → ③ 红；第 11 行字号改成 10px → ⑤ small 红。smoke +5。
     - c. （b3）署名、声明、回链：
       - app/src/utils/communityEvents.ts（不加 import）新导出
         ```ts
         // D-33: link to the campus page the way its own list does; the path form was never requested.
         export function campusPageLink(pageUrl: string | null): string | null {
           const match = pageUrl ? /^https:\/\/calendars\.illinois\.edu\/detail\/([0-9]{1,6})\/([0-9]{1,12})$/.exec(pageUrl) : null
           return match ? `https://calendars.illinois.edu/detail/${match[1]}?eventId=${match[2]}` : null
         }
         ```
         :247–248 改成 `} else if (event.source_type === 'campus') { const link = campusPageLink(event.page_url); if (allowed(link)) actions.push({ kind: 'campus', primary: false, url: link })`（已结束不出按钮，:233 不动，SPEC 6.7.9）。
       - 署名：zh.ts:1077 → `'events.about.campus': '来源：{organizer}，University of Illinois Urbana-Champaign 公开日历。列在学校日历上不等于学校主办。',`；en.ts:1085 → `'events.about.campus': 'Source: {organizer}, a public University of Illinois Urbana-Champaign calendar. Being on a campus calendar does not make it a university event.',`。
       - 声明：新键 `'events.campusNote'` 中文 `非学校官方，与学校无隶属关系`、英文 `Not an official university listing; not affiliated with the university`。放四处：详情 :38–41 的 `.ed-source` 改成 `.ed-source-head{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2)}`，加 `<text v-if="event.source_type === 'campus'" class="ed-campus-note" data-test="event-campus-note">`（12px `--t-meta`，`--ink-soft`）；EventCard.vue:20 之后加 `<text v-if="event.source_type === 'campus'" class="evc-note" data-test="event-campus-note">{{ t('events.campusNote') }}</text>`，样式 `.evc-note{font-size:12px;line-height:18px;color:var(--ink-quiet);min-width:0;overflow-wrap:anywhere}`，**不用 .evc-tag**（:96–100 nowrap+ellipsis 会截断，布局测试会把它当标签量）；EventCard 的 label（:66–70）在 source 之后插入 campusNote（卡片是一个 role=button，读屏只读 aria-label）；列表、首页紧凑卡、话题引用卡都用 EventCard，一起带上；EventsSidebar.vue:5–8 的 campus 行说明下面加一行同一个键。不用 `--campus-*` 颜色、Block I、校徽。
       - 关于页（D-33「关于页留联系邮箱」）：app/src/components/CommunityAbout.vue@c3b6ae6b 只在 :10「反馈」按钮背后 `mailto:${SUPPORT_EMAIL}`（:17、:21），地址不显示成文字。:5 之后加 `<text class="ca-body" data-test="about-campus-removal">{{ t('home.aboutCampusRemoval', { email: SUPPORT_EMAIL }) }}</text>`（SUPPORT_EMAIL 已在 :17 导入，取自 app/src/config/runtime.ts:56–57）。新键紧跟 zh.ts、en.ts 的 home.aboutBody 之后，同名同序：中文 `学校日历收录的活动，来源单位要求撤下的，请写信到 {email}，我们 24 小时内下架。`，英文 `If a listing from a campus calendar should come down, write to {email}; we take it down within 24 hours.`。Playwright：app/smoke/community-home.spec.ts 顶部加 `import zh from '../src/composables/i18n/messages/zh'`（notification-titles-are-one-language.spec.ts:4 也这样导入，导入链里没有 runtime.ts）；在 :531 `if (size === DESKTOP)` 块里、「② 1280」那条 test 结束（:611 的 `})`）之后新增一条 test，标题 `about block: the campus takedown line`，开头 `await openHome(page, { posts: SHOWCASE, items: SHOWCASE_ITEMS })`（页面是中文）；`.ch-side [data-test="about-campus-removal"]` 的文字合乎 `(zh as Record<string, string>)['home.aboutCampusRemoval']`：按 `{email}` 切成前后两段，文字以前段开头、以后段结尾，中间那段匹配 `/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/`。spec 不 import app/src/config/runtime.ts（它在模块顶层读 import.meta.env，Playwright 的 Node 端会抛错），也不写地址字面量；「反馈」按钮是 click 里设 window.location.href（CommunityAbout.vue:21），DOM 上读不到地址。变异：删这一行 → 红。smoke +1。
       - node（community-event-list.test.mjs，新增两条）：① `campusPageLink('https://calendars.illinois.edu/detail/3715/33558080')` 和 eventActions 的 url 都是 `https://calendars.illinois.edu/detail/3715?eventId=33558080`；尾斜杠、查询串、多一段、http、子域伪装、已经是 `?eventId=`、null 都返回 null 且不出按钮；已结束不出按钮。② 源码守卫：EventCard.vue、EventsSidebar.vue、event/detail/index.vue 的 `<style>` 里不出现 `--campus-`。变异：`url: event.page_url` → ① 红；正则去 `$` → ① 红；给学校标签加 `color:var(--campus-orange)` → ② 红。TEST +2。
       - Playwright（community-events.spec.ts）：:315 改新署名全文；:412、:505 的 named() 末尾加 `` ` · ${copy['events.campusNote']}` ``；新增两条：① 学校详情声明等于 campusNote 且与 `[data-test="event-source"]` 在同一个 `.ed-source-head` 里，点 `[data-action="campus"]` 后 opened 等于 `[['https://calendars.illinois.edu/detail/7?eventId=100002','_blank','noopener,noreferrer']]`，PARTNER、CAACI、MEMBER 详情声明个数 0，列表每个 `.evc[data-source="campus"]` 恰好 1 个声明、其他 0 个，桌面学校侧栏行含 campusNote；②（一条 test，内部循环四种组合）390 和 1280 × 浅色和深色下学校 `.evc-tag`、`.ed-tag` 计算出的 color 等于同页 partner 标签。首页那条（:350）在 :358 之后加：近期活动块里每张学校卡（`.evc[data-source="campus"]`）恰好 1 个 `[data-test="event-campus-note"]`、其他卡 0 个（+0；只加断言）。话题页活动引用卡（:543）的夹具只有 CAACI 行，本批不加学校引用卡的测试，STATUS_LOG 写明，FINAL ⑥ 记为未测。变异：EventCard 在紧凑模式下用 v-if 隐藏声明 → 首页那条红；声明挪到 `.ed-source-head` 外面 → ① 红；学校标签改用另一个颜色变量 → ② 红。community-event-layout.spec.ts：夹具加一条英文学校行，:56、:71 两条里对 `.evc-note` 做 expectTagsInsideCards 同样的右边界和遮挡检查（+0）。变异：`.evc-note` 加 `white-space:nowrap` → 390 英文超出卡片，红。smoke +2。
     - d. （b4）白名单：api/_community-events.js:2 → `export const CAMPUS_CALENDARS = Object.freeze([Object.freeze({ id: '3715', name_en: 'International Student and Scholar Services' })]) // D-33: Eric 2026-11-28.`；api/_community-events.test.mjs:89 → `assert.deepEqual(CAMPUS_CALENDARS, [{ id: '3715', name_en: 'International Student and Scholar Services' }])`，同一条加 `parseCampusEventLink('https://calendars.illinois.edu/detail/7/1')` → campus_calendar_not_allowed（用路径式：β 上没有 α 的 `?eventId=` 正则，main 的 :137 对那种写法得 bad_ics）。3715 开放后，依赖默认白名单为空的现有断言改成显式传空白名单：:88 标题 → `campus rejects calendars off an empty allowlist, and accepts a parsed projection only`；:90 → `normalizeCampusEvent({ calendar_id: '3715' }, [])`；:258 → `parseCampusEventLink(input, [])`（α 的变异「:135 挪到匹配之后 → :258 那例红」在显式 `[]` 下仍成立）。api/_community-events-sync-worker.test.mjs:249–250 的 source_key `3715/90000001`、`3715/90000003` → `7/90000001`、`7/90000003`，:290 标题 `the default allowlist requests nothing; …` → `a calendar off the allowlist requests nothing; …`（换成 7 以后这块测试的行为与改前相同；α 删掉整块，合并时取 α 的删除，见第 9 项 e ④）。api/_admin-campus-events.test.mjs 只在 α 上，它显式注入白名单、不读 :2，β 不碰。改完单跑 api/_community-events.test.mjs、api/_community-events-sync-worker.test.mjs、api/_community-campus-checks.test.mjs、api/_campus-ics.test.mjs 全绿。变异：白名单加 '7' → :89 那条红。TEST +0。
     - e. （b5）pages.smoke.spec.ts：STUB_TABLES、STUB_RPC、STUB_READS 都不改；:249 注释 → `  // Opened without an id, event detail reads nothing; the sync state is read only once a CAACI row loads and the campus checked-at function only once a campus row loads.`，:201 照同一意思改。不要把 community_campus_event_checked_at 加进 STUB_RPC：巡检打开详情不带 id，读不到它，T1（:255–259）会红。变异：往 STUB_RPC 加 `['community_campus_event_checked_at','null']` → T1 红。
     - f. 截图（synth 7g）：仓库 spec 产出的会变：events-390-zh、events-1280-zh、home-events-390-zh、home-events-1280-zh、d60-layout 的 list-*、home-*（首页关于块也多一行）；新拍学校详情 8 张，就是第 7 项 b Playwright ⑤ 那条 test 的循环（390/1280 × 浅色/深色 × 中文/英文），断言照 ⑤ 写成 `audit.axe ?? []`。材料 appendix/visual/P4.8 的重拍（events 14 张、home-events 14 张、新增 event-detail-campus 12 张）是砍序第 3；夹具 page_url `https://calendars.illinois.edu/detail/3715/90000001`、organizer_name `International Student and Scholar Services`、合成标题和时间。材料重拍在 tony-ws 上跑，每张跑 SPEC §9.6：small、contrast 为空，axe 必须非 null 且为空，390 横向溢出 0。
     - 完成线：β 推成草稿；PR CI 只有 public-smoke 一个 job 失败，失败在「Verify public read schema before browser startup」这一步、报 a 的原文，它后面的步骤被跳过；其余不被跳过的 job 都 success；β 的全部 smoke（含第 11 行 WebKit 那条）在 tony-ws 上过。β 推送时 PR 已与 main 冲突的（`gh pr view <号> --json mergeable` 为 CONFLICTING），PR CI 那一句改成 tony-ws 全量加 CI 边界命令全绿，STATUS_LOG 记冲突状态和推送后的 headSha，不再等 PR CI，交 supervisor。仍开着：α 合并后由 supervisor 做 β 的冲突合并（第 9 项 e ④）；staging 跑完第 9 步后由 supervisor 取一次以当前 origin/main 为基底的 β pull_request run（第 9 项 e ④），public-smoke 必须 success；生产跑完第 9 步之后才合；之后一次受监督 H5 发布。
  8. **材料（~/work/illini-docs，codex/community-plan-v5；STATUS_LOG、FINAL 只追加）。**
     - a. 更正第十五批（must）：FINAL 第十六批 ② 末尾写「更正第十五批：」九条，每条一句：① ⑥ 第 6 条、STATUS 第 42 条和 L579 把 report-views 归到 #385 的 registerToastHost，不对：spec:64 的 getByText 同时命中 App.vue installToastAnnouncer 的 sr-only role=status 和 `.uni-simple-toast__text`；#385 没碰这条路径；本批第 2 项已修。② ⑤ 材料行应为「推送 3 次、扫描记录 3 次（第 99、112、113 行，exit 0），第三次 e535c8a9 在本节之后」。③ ② D-61.3、D-61.4 两行补「第 7 步未按期望，见 ⑥」；⑥ 补：第 7 步回放 rc=0 与预期不同，原因是钩子不把对照结果并进 rc，第 1–7 步的 rc=0 都不能当证据；supervisor 用带断言的钩子复跑，第 1–6 步按期望，第 7 步 rc=1、首错前缀正确（lsql-20261127T233205Z、233613Z）。④ ② D-61.1 的 e 没有 STATUS_LOG 记录；核查在盘上核过目录 755、组或其他可写文件 0 个。⑤ ③ 第 2 条应为：同一地址批前就在材料 RUNBOOK 第 695 行、SPEC、ENGINEERING、STATUS_LOG 各 1 处和 DECISIONS 2 处，第十五批删 1 处、未新增；第十六批在 RUNBOOK、SPEC、ENGINEERING 里换成槽位名（8f），STATUS_LOG、DECISIONS 的残留见 ⑥（不写地址本身）。⑥ 五个日志名：L570 183232Z→183217Z，L574 194008Z→193958Z，L580 205320Z→205316Z，L581 205643Z/205705Z→205646Z/205710Z。⑦ ④ 第 17 条的预测不成立：vite 是 app/vendor 自建的 6.4.6（app/package.json:80），审计 0 个漏洞，ci.yml:211 的放行走不到，12-13 不会变红。⑧ FINAL.md:1862「提交顺序照 e」应为 a；L576「api/ 没有命中」实有 10 处（都是翻译任务的 revision）；L570「298 处」实为 284。⑨ L581 的修前红只证到小写 rrule；EXRULE 的修前行为由核查在 a60aa563 上补测，得 1 行。末尾加一句：#385（T1 那句）、#387（原因和「不做什么」）的 PR 正文已由 supervisor 改正。另起一段「第十五批的过程记录（核查另记）」四条，每条一句：monitor 第二轮 kill 掉了自己的基线 monitor；c2 先提交后跑测试；第 1 项没做完就开了别的项；全批没有派子任务。STATUS_LOG 追加「更正 L559」「更正 L570、L574、L580、L581」「更正 L579」「补记 D-61 第 1 项 e」四条，格式照 L556，原条目不动。STATUS 第 41 条改写成「迁移 C 已随 #388 进 main（c3b6ae6b），两库都未应用；C 和 D 照根 RUNBOOK『Community campus checks release』九步一起应用，supervisor 配执行脚本，Eric 逐库放行（D-62）」；第 42 条改写成真实原因和修复所在的 followups PR，PR 合并后由 supervisor 标「已结」。
     - 核对（替换 D-61 的 `grep -c '^-[^-]'`，它看不见以「- 」开头的行被删）：STATUS_LOG.md 和 FINAL.md 各 `n=$(git show e535c8a9:docs/community-platform/<文件> | wc -c); cmp -n "$n" <(git show e535c8a9:docs/community-platform/<文件>) docs/community-platform/<文件>` exit 0；DECISIONS.md 同样（本批只在 D-33 一条末尾追加一句，见 b，所以 DECISIONS 改用 `git diff -U0 e535c8a9 -- docs/community-platform/DECISIONS.md | grep '^-' | grep -v '^--- '` 恰好输出 1 行且以 `-- **D-33 ` 开头，`git diff --numstat e535c8a9 -- docs/community-platform/DECISIONS.md` 的删除列是 1）；五个正确日志名（183217Z、193958Z、205316Z、205646Z、205710Z）按文件核：每个名字 `git diff e535c8a9 -- docs/community-platform/STATUS_LOG.md | grep '^+' | grep -c <名>` 恰好 1，FINAL.md 同样恰好 1（在第十六批 ② 里）。反向对照：副本里删任意一行「- task_id:」，cmp 必须变红。
     - b. STATUS、BACKLOG、ENGINEERING、SPEC、DECISIONS（must）：
       - STATUS:255「D-33 已按 D-43 代定 A」→「Eric 2026-11-28 定：先开 3715，不先问 ISSS；不定时抓取，只在版主操作时抓单条」；:261 末句「DoD ⑥ 等 Eric 授权单条 ICS 的 GET」→「DoD ⑥ 的单条 GET 已在 2026-11-28 做完（13 次，supervisor 发，Eric 授权）」；:262 → 「部分（D-61 本地完成）| C 已随 #388 进 main c3b6ae6b，未应用；worker 按 D-33 删除（D-62）」，其后加一行「P4.7 第四步 | 部分（D-62）| 迁移 D、导入和手动刷新、C+D 发布节；未应用」；:265、:266 的学校路径前提改成「C+D 两库九步、β 合并、受监督发布、Eric 导入第一条」；:281 删「D-33、」；第 24 条末尾追加「现行文件已换成槽位名（D-62 8f），记录文件里剩下的去留见 FINAL 16 ④ 第 10 条。」
       - BACKLOG:120「D-32、D-33」→「D-32」；:1348 Eric 栏写「D-33 已定（2026-11-28）」；:1360 之后加「**第四步（D-62）**：迁移 D、管理端预览/导入/手动刷新、C+D 发布节；不定时请求 calendars.illinois.edu，只在版主操作时发单次 GET（Eric 2026-11-28 决定）。」；DoD ④（:1366）、⑥（:1368）、⑧（:1370）原文一字不改，各在句末追加：④「D-62 起：campus 行遇 404 只记录 missing_since，不自动撤下（D 的 not_found 规则）；下架由版主 hide_event（D-62 8b）。」⑥「D-62 起：单条 GET 已在 2026-11-28 请求 13 次，404 分不清撤下和地址错，已结束仍 200；全天活动的结束落在香槟本地 00:00 由 import_campus_event 检查（D-62 8b）。」⑧「D-62 起：仓库里没有定时请求 calendars.illinois.edu 的代码路径（D-62 8b）。」DoD 末尾追加 ⑨「C+D 发布节和清单测试：判据句、第 1 步前的开关检查、失败表、续跑表、所有发送文件的双哈希（D-62 8b）。」P4.11b :1447 依赖改成「P4.11a、P4.10，以及 P4.3（E8）或学校导入（C+D 两库九步、β 合并并发布）」；:1449 DoD ① 原句不改，其后追加「①b（学校路径，代替 ① 对学校来源的要求；学校来源没有 sync_state 行）：生产至少 1 条 3715 活动可见，详情第 11 行显示核对时间，署名和『非学校官方』标注在（D-62 8b）。」STATUS_LOG 记一条：「这是 D-62 授权的追加，不算 BACKLOG §0.1 第 4 条说的改 DoD」（先例 D-55 3f、D-56 4i）。
       - ENGINEERING §9.3（:714 起）：标题 → 「9.3 UIUC 校历（P4.7；D-33 已定，2026-11-28）」；:717 末句 → 「11-28 实测：撤下、id 错、日历错、日历不存在的 404 逐字节相同（683 字节 Tomcat 页）；已结束的活动仍 200」；:718 末尾加「11-28 已是 404」；:725 → 白名单在 β 里变成 `[{ id: '3715', name_en: 'International Student and Scholar Services' }]`；在 :732 前插一段「**定时与人工**：Eric 2026-11-28 决定：不定时抓取，只在版主操作时抓单条。理由：robots.txt 的 `Disallow: /ical` 按前缀覆盖 /icalGmail/。」；:726 的反转义清单加 `\"`，并加一句「单场起止形状不对的跳过这一场，同一活动没有好场次时仍报 bad_ics（D-62 5b）」；:729 的 `source_updated_at ← LAST-MODIFIED` → 「source_updated_at 学校行一律 null（LAST-MODIFIED 不稳定，不在只存清单里）」；:730 的「写回原值」→「顺延时把两列置 NULL（D-62 m1）」，revision 仍 +1；:731 末句 → 「C+D；客户端调用和探针在 β；β 先推草稿，在探针那一步有预期内的红；staging 第 9 步之后由 supervisor 取新的 PR run；生产第 9 步之后才合 β」；:733 小标题去掉「（导入留 D-62）」并写导入、刷新是 service_role RPC，经 /api/admin 的三个动作；:734 改成三种链接写法；:735 改成「上限 512 KiB（学校专用，CAACI 仍 256 KiB），UA 写站名和站点支持地址」；:736 改成「organizer_name 固定取白名单里的日历名；不收 title、summary（D-33 只存清单）」；:737 整段换成手动刷新语义（begin 单行 1 分钟、hidden 也可、404 只记录、限流 20/60 每小时、m7：被拒不写 last_seen_at，第 11 行是『展示内容最后一次与来源一致的时间』）；:738 → 「512 KiB 让 400 场上限先触发（R12 约每场 1,039 字节）」；§9.3 末尾加 m4：「函数级 SET statement_timeout 在 SECURITY DEFINER 函数里不起作用，实际上限是调用角色的设置；list_community_events、community_member_events_open、community_campus_event_checked_at 上的 3s 都不提供保护」；再加 m3：「顺延判据假设单条 ICS 保留已结束场次，11-28 实测成立（7/33564089 共 228 场，61 场已结束）」。§9.6、§9.10 把「函数级超时提供保护」的句子改成同一说法，§9.10 测试清单加本批四个测试文件。§9.7（:774 起）加一句偏离：「学校导入不走 admin_execute_mutation，不进管理审计；created_by 记版主；下架和恢复仍走有审计的 hide_event/unhide_event（D-62，supervisor 按 D-43 代定）」。§9.9 加第 5 项 e 的错误码。§9.11（:830 起）加「不定时请求 calendars.illinois.edu」和「学校活动不进广告位、付费置顶、精选或推广邮件（D-33）；现有置顶和精选只作用于帖子（app/src/utils/communityHome.ts:158–176），以后新增推广位要排除 source_type='campus'；现有横幅（upsert_banner）、置顶和精选（set_post_pinned、set_post_featured，20261120122054:860–907）能放进学校活动的讨论帖，靠版主规则（根 RUNBOOK「Campus events checks」①）排除，没有代码守卫」。§9.8 加一句：「`calendars.illinois.edu/detail/<cal>?eventId=<id>` 与 `/detail/<cal>/<id>` 是同一来源；跨来源去重目前不把两者归一，留 D-63」。§13 第 8 行改成已答。
       - SPEC：627 来源条 → 「来源：{日历名}，University of Illinois Urbana-Champaign 公开日历。列在学校日历上不等于学校主办。」并注「旁边：非学校官方，与学校无隶属关系」；644 侧栏 S1 学校行加声明；655 第 3 行加「学校卡在来源标签后加声明」；673 第 11 行加学校行「来源信息核对于 {M月D日 HH:mm}，以学校页面为准」（数据来自 community_campus_event_checked_at）；776 末格 → 「真实，2026-11-12 读自单条 ICS；`/detail/<cal>/<id>` 路径式线上能否打开未验证（详情页本身也没请求过），回链用列表页的 `?eventId=` 写法」；活动文案表（1256–1309）新增 events.about.campus、events.campusNote、events.checkedAtCampus 三行（表里原来没有 events.about.campus，是新增不是改）；1376「最早可走通：P4.11（生产）」→「P4.11b（生产）」（FINAL 15 ⑦ 留的）；学校来源那一节加「学校活动不进广告位、付费置顶、精选或推广邮件（D-33）；现有横幅、置顶、精选靠版主规则排除学校活动和它的讨论帖，没有代码守卫」；5.2 S4 关于块加「学校日历活动被要求撤下的联系方式」一句（home.aboutCampusRemoval）。这个键不进 §11「HOME.3 首页」表（它是 D-33 的撤下联系句，不是 HOME.3 首页文案），app/smoke/community-home-catalog.test.mjs 不动（:74 仍是 29）。
       - DECISIONS:72 D-33 一条末尾追加（不改原文）：「Eric 2026-11-28 改定：先开 3715（ISSS），不先问 ISSS，被要求就在 24 小时内下架并删库；不定时抓取，只在版主操作时抓单条；7 不开（D-62）。」
     - c. FINAL「第十六批（D-62）」八节格式照 D-61 第 10 项 f；④ 照第 9 项 f 的清单逐条写，每条带「建议」二字；⑧ 照第 9 项 f。
     - d. （nice，砍序第 1）appendix/research/campus-events.md 末尾追加「## 9. 2026-11-28 实测（Eric 11-27 授权，13 次请求）」：第 0 项「11-28 实测」那一条的各点；852/33560645 已消失；UID 形状写成文字「活动 id、连字符、序号，后接学校域名」；列表页露出 `/export/<id>` 和 `/detail/<id>?eventId=<n>`，没请求；robots.txt Disallow 清单照列，加一句事实「/ical 按前缀覆盖 /icalGmail/，/detail 和 /list 不在其中」；请求记录表 13 行（路径不带查询参数 | 状态 | 类型 | 字节；第 1–12 行都在 2026-11-28 09:08–09:09Z 发出，探针记录没有逐条时间，表里照这样写，第 13 行 09:43Z），照抄下面，不自己请求：1 `/icalGmail/3715/33558080` 200 text/calendar 1,359；2 `/icalGmail/852/33560645` 404 text/html 683；3 `/icalGmail/3715/1` 404 text/html 683；4 `/icalGmail/7/33558080` 404 text/html 683；5 `/icalGmail/999999/33558080` 404 text/html 683；6 `/list/3715` 200 text/html 160,545；7 `/icalGmail/3715/33558083` 200 text/calendar 1,287；8 `/icalGmail/3715/33565041` 200 text/calendar 946；9 `/icalGmail/3715/33547224` 200 text/calendar 548；10 `/list/7` 200 text/html 967,224；11 `/icalGmail/7/33559137` 200 text/calendar 3,520；12 `/icalGmail/7/33564089` 200 text/calendar 236,896；13 `/robots.txt` 200 259。表不全或与本条对不上的，8d 记【跳过】（原因「缺请求记录」），不得请求 calendars.illinois.edu 补数据；写「取代 §4 的『未知』」。不写任何「robots.txt 允许人工抓取」之类判断。核对：`git diff e535c8a9 -- docs/community-platform/appendix/research/campus-events.md | grep '^+'` 里含 `@`、`key=`、`ORGANIZER:`、`CONTACT:`、`URL:` 的行都为 0。
     - e. campus-events.md:101 的单位邮箱改成「单位邮箱，略」（不算砍序）。
     - f. 号池登录地址（must）：现行文件 RUNBOOK.md（第 695 行等）、SPEC.md、ENGINEERING.md 里出现的号池地址换成槽位名。做法：写 $EV/redact-pool.py（不进仓库），读 ~/omo-ctl/pool-emails.txt，跳过空行，作字面量匹配表（每行 `re.escape` 后按 `re.IGNORECASE` 匹配，同 17d ② 的 `-i`），只在内存里用；对三份文件逐处替换：RUNBOOK.md 第 695 行（先核这一行恰含 2 个匹配）整行换成 `| ChatGPT 号 | default、login-2 的登录地址（略），都走 SIWC，plan 已开 |`；其他行用同一行里在这个地址之前、离它最近的槽位名（default、login-2 等），`<槽位名> 是 <地址>` 整段换成 `<槽位名> 的登录地址（略）`，只有地址的换成 `<槽位名> 的登录地址（略）`，同一行没有槽位名的换成 `号池登录地址（略）`；只打印「文件:行号:替换次数:槽位名集合相同 t|f」，每个改动行替换前后出现的槽位名集合必须相同（f 的停下交 supervisor）。STATUS_LOG.md、FINAL.md 是只追加的记录，不改（8a 的前缀 cmp 也不允许）；DECISIONS.md 的 2 处在已定决定的原文里，决定原文按 D 编号保留、不改（supervisor 的选择；本批对 DECISIONS 只在 D-33 末尾追加，见 b）；git 历史不改写。核对：`git grep -c -i -F -f <(grep -v '^[[:space:]]*$' ~/omo-ctl/pool-emails.txt) -- docs/community-platform/RUNBOOK.md docs/community-platform/SPEC.md docs/community-platform/ENGINEERING.md` 输出为空（只看计数，不看内容）；同一条命令对 STATUS_LOG.md、DECISIONS.md 只记计数（预计 1 和 2），作为已知残留写进 STATUS_LOG 和 FINAL ⑥，去留等 Eric（④ 第 10 条）。再对 `git ls-files docs/community-platform` 下所有文本文件（排除 STATUS_LOG.md、DECISIONS.md、appendix/batch/FINAL.md）跑同一条只计数的命令；计数不为 0 的现行文件同样用 redact-pool.py 的规则换成槽位名，文件名写进 STATUS_LOG 和 FINAL ⑧，换完重跑，整份输出为空。
     - g. §3 worktree 表和 §12 6b（must，随材料第一次推送；先例是 D-61 第 9 项 h）：材料 RUNBOOK §3 表在第 136 行之后加四行，写法同第 133–136 行：~/work/illini-b15-followups、~/work/illini-campus-import、~/work/illini-campus-client 三行写分支名、「从 c3b6ae6b 起，草稿 PR，base main」、D-62 的项号（第 2 项；第 3–6 项；第 7 项）和「umask 022 后建，目录 755；D-62 具名授权的表外分支，合并归 supervisor」；~/work/confirm-main-c3b6ae6b 写「detached c3b6ae6b；D-62 基线与对照，只跑不提交；收尾时 `git worktree remove`，不带 --force」。第 133–135 行的分支格补「已由 supervisor squash 进 main」和第 0 项核过的 PR 号、squash 提交，用途格末尾加「D-62 起退役，只读，不再推送」；第 136 行 confirm-main-a60aa563：`git -C ~/work/illini worktree list` 里已经没有的改成「已 remove」，还在的写「D-62 起退役，只读」。§12 6b 的已推分支列表加 D-62 的三个新分支名。§12 9c 的例外清单末尾照 D-54、D-55、D-58 那几条的写法加「DECISIONS D-62 抬头『D 的 9c 例外』，只限 <D>、它的三份 _ops 和 manifest.sha256 第 192 行，冻结之前，到 FINAL 第十六批推送为止」。核对：核对时 ~/work/confirm-mergeref-* 必须已经删掉；`git -C ~/work/illini worktree list` 列出的其余每个目录都在 §3 表里；不在的记进 STATUS_LOG 交 supervisor，不删。
     - 材料里不出现号池地址、主办方邮箱、带 key 的 URL、执行脚本的路径和内容、生产库标识（STOP-2）。
     - 完成线：a–c、e–g 都在材料分支，核对全部通过；d 做了或记【跳过】。仍开着：FINAL ④ 全部。
  9. **门禁、冻结、推送、截止和收尾。**
     - a. 顺序与提交：先做第 1 项；一次只放一个容器（容器锁 ~/work/illini-dev-env/.containers.lock），容器空着时按 followups → α → β 排，材料随时可做。提交固定：followups g1 → g2；α a1（5a）→ a2（5b）→ a3（5c、5d）→ a4（5g、4e）→ a5（第 3 项 a–i、第 4 项 a–c，同一提交）→ a6（3j）→ a7（5e 除 select 以外、5f）→ a8（第 6 项，加 5e 的 select 和 :246 四列）→ a9（冻结 D：FROZEN 加 D、PRECHECK_D、VERIFY_D 三个文件各两个哈希）；β b1 → b2 → b3 → b4 → b5。第 9 项 c 在 a5 推送以后要求的修复提交，排在它出现时的 head 上。一个提交只装写明的项；每项先过本项测试再提交；每个提交的变异写成一个脚本，在那个提交刚做完的 head 上一次持锁跑完，恢复后核 sha256；连库的测试每次核 `# skipped 0`。单跑测试用 `RUN_CMD='cd app && node --test --test-reporter=tap <路径…>' $RC <目录> cmd`。17d 干跑、`--amend`/`--fixup` + `rebase -i --autosquash`、补修复提交、`revert` 的规则照 D-61 第 10 项 a，起点换成 c3b6ae6b 或 origin/<分支>。
     - b. 门禁（每个代码分支最终 head；α 另在冻结 head 上跑 CI 边界命令）：
       - 全量：第 1 项 f 那行，目录换成分支 worktree，每个 STEP rc=0；`:699 --repeat-each=60` 60/60。
       - CI 边界命令（不挂 /dev-env，`--test-concurrency=3`，`IMAGE` 照 ~/work/illini-dev-env/run-checks.sh 第 35–36 行以 REPO=<目录> 算出（只抄第 36 行得到的是不存在的 `pw-node22-pg17`），先核 `podman image exists "$IMAGE"`，镜像名记进 STATUS_LOG；`G` 照第 38 行；单独取锁，不嵌套）：
         ```bash
         D=$(cd <目录> && pwd -P); G=$(git -C "$D" rev-parse --path-format=absolute --git-common-dir)
         flock ~/work/illini-dev-env/.containers.lock podman run --rm --userns=keep-id -e HOME=/cache/home -e CI=true -e GITHUB_ACTIONS=true \
           -v "$HOME/.cache/illini-dev:/cache" -v "$D:$D" -v "$G:$G:ro" -w "$D" "$IMAGE" \
           bash -lc 'cd supabase/migrations && shasum -a 256 -c manifest.sha256 >/dev/null && cd ../../app && start=$(date +%s) && node --test --test-concurrency=3 ../api/*.test.mjs ../scripts/*.test.mjs smoke/*.test.mjs; rc=$?; echo "CI_BOUNDARY rc=$rc secs=$(( $(date +%s) - start ))"; exit $rc'
         ```
         rc=0、fail 0；tests 与同一 head 上全量的 TEST 行相同（冻结 head 上没有全量的，和第 9 项 c 在同一 head 上跑的 `$RC <目录> install test` 的 TEST 行比）。scripts/ci-first-release-supervised-host.test.mjs:133 报 `supervised_operation_timeout` 的已知偶发照 D-61 第 10 项 b 重跑一次。新的视觉断言一律 `audit.axe ?? []`：tony-ws 的 smoke 挂 /dev-env 带 axe，CI 不挂。
       - 预期计数（相对第 1 项 f，逐文件对账：每个改过或新加的测试文件在 worktree 和 confirm-main 上各单跑记 `# tests`，差值加总必须等于总差；smoke 用 Running N 逐 spec 核）：followups TEST +0、smoke +0。α TEST +22（_campus-ics +3、_community-events +1、_community-campus-checks −3、sync-worker −2、community-campus-manual +9、checklist +1、_admin-campus-events +12、community-event-console.test +1），smoke +8（console spec）。β TEST +4（public-read-schema +1、event-reads +1、event-list +2），smoke +8（freshness +5、events +2、首页关于块 +1）。记【跳过】的照实扣（5a −0、5b −2（连带 5g ④ 再 −1、第 6 项 smoke ④ −1）、合同测试 −1）。按推送点逐文件对账：α 第一次（a6）TEST +9（_campus-ics +3、_community-events +1、_community-campus-checks −3、sync-worker −2、checklist +1、community-campus-manual +9；_admin-campus-events、community-event-console.test 和 console spec 在这个点不参与）、smoke +0；α 第二次（a8）和第三次（a9）TEST +22、smoke +8；followups 两次都是 +0；β 两次都是 TEST +4、smoke +8。对不上的写原因，不改计数凑。三个分支：TEST 行 `fail=0 skipped=1 pg_skips=0`（BACKLOG §0.3）；smoke 0 failed；巡检 0 失败；`Failed to scan for dependencies` 等于基线条数；主包、event 分包：followups、α 与基线相同（α 改的是管理分包，主包不同的写进 STATUS 主包表并解释），β 写实测差值。
       - `git diff c3b6ae6b -- .github vercel.json` 为空；冻结检查：`git diff c3b6ae6b -- supabase/migrations/20261112120000_community_post_topics.sql supabase/migrations/20261114015420_restricted_account_writes.sql supabase/migrations/20261120100354_community_watch_save_activity.sql supabase/migrations/20261120122054_community_events.sql supabase/migrations/20261122035253_community_member_events.sql supabase/migrations/20261123201501_community_event_sync.sql supabase/migrations/20261125004742_community_event_sync_cap.sql supabase/migrations/20261127175345_community_campus_checks.sql 'supabase/_ops/*20261127175345*' .github vercel.json` 为空、`head -191 supabase/migrations/manifest.sha256 | cmp - <(git show c3b6ae6b:supabase/migrations/manifest.sha256)` exit 0。
       - 已知偶发（具名例外）：α、β 不含 g1，community-report-views.spec.ts:51 报 `strict mode violation`、命中 `.uni-simple-toast__text` 和 sr-only role=status 的失败，照 D-56 第 5 项判为「main 上同样不稳定」（对照是第 1 项 f 的十轮记录）：单跑这个 spec 重跑一次，以重跑为准，两份日志都记进 STATUS_LOG；报错原文不同的照常交 supervisor。PR CI 上：报错原文相同的，记 run 号和报错原文，照 D-61 第 10 项 b 请 supervisor 点 Re-run failed jobs（不占推送次数），以重跑那次的结论为准；OMO 不自己重跑。
       - PR CI：推送后每个不被跳过的 job 都 success（β 除第 7 项 a 那一步），记 run 号，核 headSha。PR 红而 tony-ws 绿的，照 D-61 第 10 项 b 先假设跑的不是同一件事（axe、staging、Chromium、并发、合并引用里更新的 main），~/work/confirm-mergeref-<分支简称> 的建法和删法照那一款。
     - c. L-SQL 和冻结 D（α；正式结论以 a6 或更晚、`git status --porcelain -- supabase scripts/fixtures` 为空时的那次为准，所在 head 称 L 头；a5 上的回放只算早跑记录：a6 改 scripts/fixtures，第 3 项的 node 测试也在 a6；下面的 <L 头> 一律是完整 40 位 SHA，`git -C ~/work/illini-campus-import rev-parse HEAD` 取）：
       - `$EV/lsql-run.sh formal ~/work/illini-campus-import <L 头> "1 2 3 4 5 6 7" 20261120100354 20261120122054 20261122035253 20261123201501 20261125004742 <Dts>`（**不列 20261127175345**：REGRESSION_C 在整条链之后跑，D 之后必红；先过下面的「正式前对照」，用同一个主钩子 sha256）：原版回放那次 files=189 replayed=189 errors=0 done=1 rc=0；controls 那次同样，且 hook_rc=0、summary 25 行全 ok=t；P3/EV/MEV/SYNC/CAP 五个 TOTAL 等于 B_LSQL；`CAMPUSD_TOTAL|cases=16|pass=16|fail=0`，逐例照抄；PRECHECK_D 紧挨 REPLAY <D> 之前、VERIFY_D 紧挨之后，都通过。B_LSQL 里的 CAMPUS_TOTAL 在分支上不出现，STATUS_LOG 写明原因，不凑计数。
       - 钩子步骤（第 1 项 g 的格式，D 已应用后在同一容器里依次跑）：
         1. VERIFY_20261125004742 `expect=notice:community_event_sync_cap_verified`
         2. VERIFY_20261122035253 `expect=notice:community_member_events_switch|enabled=f`
         3. VERIFY_reply_notice_switch `expect=notice:community_reply_notice_switch|enabled=f`
         4. PRECHECK_D `expect=error:community_campus_manual_precheck_already_applied`
         5. VERIFY_C `expect=error:community_campus_checks_function_missing:public.claim_campus_event_checks(integer)`
         6. VERIFY_D 四个负对照（第 3 项 j 第 3 条的 ①–④，步号 6.1a–6.4a，各 `expect=error:<前缀>`），每个恢复后 6.1b–6.4b `expect=notice:community_campus_manual_verified`。改动和恢复成对写死（照 D-61 钩子的 PAIRS）：① 用 awk 从 D 取 apply 那段、`-- D-62: a 404 cannot tell` 那行注释末尾加一个字符后执行 | 从 D 文件重建 apply（同样用 awk 取那段）；② `GRANT EXECUTE ON FUNCTION public.import_campus_event(text,text,jsonb,uuid) TO anon` | `REVOKE EXECUTE ON FUNCTION public.import_campus_event(text,text,jsonb,uuid) FROM anon`；③ `ALTER FUNCTION public.apply_campus_event_check(uuid,text,jsonb) STABLE` | `ALTER FUNCTION public.apply_campus_event_check(uuid,text,jsonb) VOLATILE`；④ 用 C:54–94 原文重建 claim | `DROP FUNCTION public.claim_campus_event_checks(integer)`。
         7. REGRESSION_D 变异轮（步号 7.a–7.j；CREATE OR REPLACE，每个变异单独一次 psql，跑完 REGRESSION_D 立即从来源文件恢复被改的函数：M-g 的变异和恢复都从 C 文件 :199–213 生成（D 不改 checked_at），先用 sed 把 C:199 的 `CREATE FUNCTION` 换成 `CREATE OR REPLACE FUNCTION` 再取这几行，变异在此基础上再删 `AND event.source_type = 'campus'`，其余从 D 文件；全部做完再 7.z1 `expect=cases:`（空）和 7.z2 VERIFY_D notice；第 1、4、8、11、16 例没有变异轮，只由第 3 项 j 第 6 条的走查和 VERIFY_D 兜底，STATUS_LOG 写明）：M-a not_found 换回 C:132–139 的 CASE → `cases:moderator-hide-after-404,not-found-no-hide`；M-b 顺延写回 before_row → `cases:series-roll-clears`；M-c 删 m2 那段 → `cases:series-ended-keeps-start`；M-d apply 去掉标题过滤 → `cases:title-filtered`；M-e 处理器加 `last_seen_at = now()` → `cases:refusal-keeps-last-seen`；M-f 处理器去掉四个类型码 → `cases:bad-types-rejected`；M-g checked_at 去掉 `AND event.source_type = 'campus'` → `cases:detail-line`；M-h begin 去掉一分钟判断 → `cases:begin-refresh`；M-i import 去掉已有行查找、DO NOTHING 改成 `DO UPDATE SET title_en = excluded.title_en, availability = 'visible', hidden_reason = NULL` → `cases:import-again`；M-j import 去掉 ended 判断 → `cases:import-refusals`。
       - 正式前对照（首次在某个 L 头上、formal 之前跑。这几个对照只跟主钩子的 sha256 走、不跟 L 头走：L 头因修 D 而变、主钩子 sha256 没变的，不重跑，formal-<n> 沿用上次的对照结论，STATUS_LOG 在 formal 的 label 旁记沿用的对照 label 和它们当时的 head。主钩子 sha256 与 ctl-pos、ctl-neg 那次相同的，不重跑这两个；sha256 变了的，用 ctl-pos-<n>、ctl-neg-<n> 重跑，n 从 2 起递增，s8、s8neg、s7neg、s7neg2 同样加 -<n>）：在工作区 D 的 `COMMIT;` 之前临时加 `ALTER FUNCTION public.admin_execute_mutation(text,uuid,text,text,jsonb) SET statement_timeout = '5s';`，生成 `sed "s/^EXPECT_2=.*/EXPECT_2='error:community_member_events_function_attributes:public.admin_execute_mutation(text,uuid,text,text,jsonb):'/" $EV/lsql-after-replay.sh > $EV/lsql-after-replay-s8.sh`，跑 `LSQL_ALLOW_DIRTY=1 SKIP_PLAIN=1 HOOK_FILE=$EV/lsql-after-replay-s8.sh $EV/lsql-run.sh s8 ~/work/illini-campus-import <L 头> "2" <同上 TS>`：必须 hook_rc=0、总判定通过。再生成 `sed "s/^EXPECT_2=.*/EXPECT_2='error:community_member_events_function_attributez:'/" $EV/lsql-after-replay.sh > $EV/lsql-after-replay-s8neg.sh`，用 label s8neg 同样跑：必须 hook_rc=1，且 summary 恰好 STEP 2 ok=f（`error:` 比较的必红对照）。`LSQL_ALLOW_DIRTY=1` 只用于这两次。恢复 D、核 sha256。再生成 `sed "s/^EXPECT_7a=.*/EXPECT_7a='cases:not-found-no-hide'/" $EV/lsql-after-replay.sh > $EV/lsql-after-replay-s7neg.sh`，跑 `SKIP_PLAIN=1 HOOK_FILE=$EV/lsql-after-replay-s7neg.sh $EV/lsql-run.sh s7neg ~/work/illini-campus-import <L 头> "7" <同上 TS>`：必须 hook_rc=1，summary 恰好 STEP 7.a ok=f，7.b–7.j、7.z1、7.z2 都 ok=t（`cases:` 比较的必红对照）。再生成 `sed "s/^EXPECT_7a=.*/EXPECT_7a='cases:'/" $EV/lsql-after-replay.sh > $EV/lsql-after-replay-s7neg2.sh`，用 label s7neg2 同样跑第 7 步：必须 hook_rc=1、恰好 STEP 7.a ok=f（`cases:` 空期望的必红对照）。四个副本各核 `diff` 与主钩子恰好差一行（`grep -c '^[<>]'` 是 2），sha256 记进 STATUS_LOG；某个副本这一核不是 2，是 sed 写错、不是钩子错：改 sed 只重新生成这一个副本再跑它，不作废钩子。s8neg、s7neg、s7neg2 任一不符，或 s8 不符而不属于下面那一种：钩子作废，修好后重新生成副本，ctl-pos、ctl-neg、s8、s8neg、s7neg、s7neg2 全部用 -<n> 新 label 重跑，再跑 formal；两轮上限和停下交 supervisor 照第 1 项 g 规则 5。只有一种 s8 不符不作废、不挡冻结：s8 得 hook_rc=1，且 STEP 2 的 got= 是另一条以 `community_member_events_` 开头的首错（VERIFY_20261122035253 先报了别的检查），而 s8neg、s7neg、s7neg2 都按期望；这时原文照记、交 supervisor。
       - 不符的照 D-61 第 10 项 c 那一段处理（只改 VERIFY_D、REGRESSION_D；D 本身有缺陷的在冻结前改 D 并重跑本项；冻结前对 D、PRECHECK_D、VERIFY_D 的修改：a5 还没推送时用 `--fixup` 改回 a5 加 autosquash（起点 c3b6ae6b），同一提交里同步 manifest 第 192 行和 RUNBOOK 两张表的对应格（文件哈希、发送哈希、COMMIT 行）；a5 已推送时不 rebase、不 force push（§12 6a【硬】、BACKLOG §0.5 第 2 条），在当前 head 补一个修复提交，同一提交里改 D 或 _ops、manifest 第 192 行、RUNBOOK 两张表的对应格和受影响的测试，保证每个提交都是绿的，然后重跑本项；这个提交随 α 剩下的推送走，不加推送次数；修两轮仍不符的照抬头 STOP-14 例外）。正式前对照的判法见上一条。
       - STOP-14 判法：例外生效时，正式结论接受 hook_rc=1 和 controls 总判定失败，但要同时满足：summary 里 ok=f 的行只在 6.1a–6.4a、7.a–7.j 之内，并逐条记进 STATUS_LOG 交 supervisor；其余各行（1–5、6.1b–6.4b、7.z1、7.z2）全是 ok=t；原版回放那次 files=189 errors=0 rc=0；CAMPUSD_TOTAL 16/16。满足时，第 3 项完成线、本项冻结时点和第 9 项 f 检查点里的「hook_rc=0」「全部按期望」「全绿」都按这条算。
       - 冻结时点：本项全部按期望（或满足 STOP-14 判法），且同一 head H 上 `$RC <目录> install test` 和 CI 边界命令都通过、`git diff <L 头> H -- supabase scripts/fixtures` 为空。H 记作冻结 head。冻结提交 a9 只改清单测试的 FROZEN；把「<D> 冻结」、冻结 head 和 D、PRECHECK_D、VERIFY_D、REGRESSION_D 四个文件的 sha256 写进材料 STATUS_LOG（ENGINEERING §11）。这和 D-58 到 D-60「冻结记录先推进材料、再推代码」的顺序相反：材料只有三次推送，D 冻结之前还会按 D 的 9c 例外推送两次；D 不在任何托管库，Eric 只在合并之后应用；D 的 sha256 随 α 的 manifest 第 192 行公开。D-61 ⑧ 定的默认做法是以后的迁移先推冻结记录；本批材料仍只有三次推送，所以再偏离一次（⑧ 记这一条）。冻结以后不再改 D、三份 _ops 和 manifest 第 192 行；之后 head 每变一次，`git diff <冻结 head> HEAD -- supabase scripts/fixtures` 不为空就重跑本项并追加「冻结复核」。
     - d. 推送（每次推送、开 PR、改 PR 正文之前都照 17d 扫描，推后核 `git ls-remote origin <ref>` 等于 scan17d.log 最后一条对应记录；exit 2 照 D-61 第 9 项 g 的 [OMO自决] 规则对账；干扫不算推送；新增文字里不出现基准树没有的 `<数字>@<域名>` 字面量，也不靠拼接、模板或运行时构造造出这种值（UID 的写法见第 5 项 b）；UA 里的地址只能是基准树已有的那一个）。每次代码推送之前 `git fetch origin` 照抬头 main 前进那一款判；推送前核工作区 0 行、b 的 `.github vercel.json` 和冻结检查。快进核对照 D-61。每次代码推送之前（含第一次）都在要推的 head 上跑 b 的全部门禁。次数上限：
       - followups：推送 ≤ 2 + 草稿 PR 1：`git push -u origin codex/community-b15-followups-20261207`，`gh pr create --draft --base main --head codex/community-b15-followups-20261207 --title "test(community): assert the report toast and its announcement separately" --body-file $EV/pr-followups.body.md`。第一次推 g1（开 PR），第二次推 g2（g2 记【跳过】的不推）。
       - α：推送 ≤ 3 + 草稿 PR 1：第一次在 a5–a6 过了本项门禁之后（开 PR）；第二次在 a8 之后；第三次在冻结 a9 之后（第一次推送之前 STATUS_LOG 里已有 D 的早跑 L-SQL 记录即可；第三次之前必须已有「<D> 冻结」）。标题 `feat(community): import campus events by link and refresh them by hand (migration D); nothing turns on`。
       - β：推送 ≤ 2 + 草稿 PR 1：第一次在 b5 过门禁、且第 3 项已在 α 的某一个 head 上全绿（L-SQL 和九条 node 测试在 α 的同一 head 上，按第 9 项 c 的 STOP-14 判法算；β 的 head 不含 D，不在 β 上核）之后（开 PR），所以检查点触发时 β 必然还没推送；第二次只用于修 PR CI 里探针那一步以外的失败。标题 `feat(community): campus checked-at line, attribution, disclaimer and the ISSS allowlist`。
       - 材料：≤ 3。第一次在第 1 项之后（8a 的 STATUS_LOG 四条更正、8e、8f、8g）；第二次在所有代码推送和 PR CI 有结论之后（STATUS（含第 41、42 条）、FINAL 第十六批（含 8a 的「更正第十五批」和过程记录）、D 的冻结记录、第一次没赶上的各项，同一提交，推前用各分支最终 head 复核所有 file:line）；第三次是收尾 STATUS_LOG。
       要再多的停下等 supervisor。PR 正文英文，写做了什么、测了什么、不做什么（α：C、D 没有应用到任何托管库，白名单为 []，app/src 不调新函数，合并不发布、不要求 staging 先有 C+D；β：预期的红在哪一步、报什么错，合并条件是生产跑完第 9 步），不写路径、账号、邮箱、核查发现。三个 PR 都不转 ready、不改 base、不合并。
     - e. 合并和发布顺序（supervisor 和 Eric 做，OMO 只写进 FINAL ④）：① followups 最先合；② α 在 D 冻结、CI 全绿，且 β 已推送、β 的 PR CI 有结论（第 7 项完成线）之后，由 supervisor squash（--match-head-commit）；β 记【跳过】时去掉「β 已推送、β 的 PR CI 有结论」一项，其余不变；先合 α 会让 β 与 main 冲突、β 没有 PR CI（见 ④），vercel.json:6 关着自动部署，合并不发布，合并后 main 的 push CI 必须全绿；③ Eric 受监督执行 C+D：执行脚本由 supervisor 写（OMO 不写也不跑；脚本没有 --to-step，起点由 ledger 决定，终点永远是第 9 步，每个发送文件的两种 sha256 必须等于根 RUNBOOK 两张表），读 main 上 α 的合并提交（完整 SHA，先核 merge-base 和树），staging 跑 1–9 步、FINAL ok，再单独放行生产跑 1–9 步；④ α 合并后 β 与 main 在 api/_community-events-sync-worker.test.mjs 上冲突（α 删 :248–312，β 改 :249–250、:290），Update branch 做不了，冲突存在期间 β 没有 PR CI。这次合并不在本批、不占 β 的推送次数：supervisor 在本地把 main 普通 merge 进 β，这个文件取 main 的版本，在 tony-ws 上跑 CI 边界命令全绿后推送。staging 跑完第 9 步后，supervisor 取 β 的一次 pull_request run，它晚于 staging 第 9 步、以当前 origin/main 为基底：β 最近一次推送晚于 staging 第 9 步且之后 main 没再前进的，用那次推送自动触发的 run；否则先把当前 main 普通 merge 进 β 并推送（同上面的冲突合并做法），用这次推送触发的新 run，不用 Re-run（重跑沿用原事件的合并提交）。例外：β 的 head 已含当前 origin/main（`git merge-base --is-ancestor origin/main <β head>` exit 0），且 main 从那次 run 触发以来没有前进（那次 run 的合并提交的第一父提交等于当前 origin/main），但那次推送早于 staging 第 9 步时，merge 和 push 都是空操作、不会触发新 run：对那次 run 点 Re-run all jobs，以重跑结果为准；不想用 Re-run 的，推一个 `git commit --allow-empty` 提交触发新 run（不算 OMO 的推送次数），headSha 和核对照上面记录。「β 最近一次推送」的 run 只在 `git merge-base --is-ancestor <当时的 origin/main> <headSha>` exit 0（β 的 head 已含当时的 main）时可用，否则照上面先 merge 再推；记 run 号、headSha 和这次核对。放行生产第 1 步只看这次 run 的探针那一步：「Verify public read schema before browser startup」success，且它打印的 publicReadSchema JSON 里学校五项恰为 401、401、401、200、404（checked-at 那条 200 就证明 anon 能调到这个函数）。后面 smoke 步骤的结果（含第 11 行那条，这是 β 的 Playwright 改动第一次在 CI 上跑）只是 β 的合并条件，不挡生产 C+D；smoke 红了由 supervisor 修 β，生产 C+D 照常做。β 记【跳过】时没有这次 run：生产第 1 步之前的证据是 staging 第 1–9 步通过（main 上没有 β 的探针，本批不要求学校探针的读回），写进 FINAL ④。verify-deployed-rpcs 只在 authenticated-smoke 里跑（ci.yml:527–528），这个 job 只认 main 上的 push 或 workflow_dispatch（:465–467），PR run 里没有它，它的输出也只有计数；它对 checked_at 的覆盖是 β 合并后 main 的 push run（连 staging）的事后信号，不是生产第 1 步之前的门槛；生产跑完第 9 步之后才合 β（合并后 main 的 public smoke 连生产，生产缺 D 时 release readiness 红、域名不切，ci.yml:574–580）；⑤ 一次受监督 H5 发布带上 α 和 β，读回时另核 Vercel 各环境没有 COMMUNITY_SYNC_CAMPUS_EVENTS；⑥ Eric 以版主身份导入第一条 3715 活动（P4.11b），之后核列表、详情第 11 行、署名、声明、回链。串行合并：合一个，等 main 的 push run 七个 job 全绿；下一个 PR 在 OMO 的推送都结束后由 supervisor Update branch（merge），有冲突时照 ④ 由 supervisor 在本地合。OMO 本批不对任何代码分支 merge main。
     - f. 截止和收尾：
       - 检查点：从 STATUS_LOG 第一条 D-62 记录起 24 小时，第 3 项（D 的 L-SQL、node 测试）还没在同一 head 全绿（按第 9 项 c 的 STOP-14 判法算）的，β 整项挪到 D-63，记【跳过】，原因「检查点」；β 这时还没推送（第 9 项 d），已提交的收进永不推送的 wip 分支，做法照 D-61 第 10 项 e。
       - 软截止 2026-12-09 12:00 CT：还没进最终门禁的，按顺序记【跳过】：8d → g2 → 7f 的材料重拍 → 5a → 5b 的跳过坏场次（`\"` 反转义保留，a2 只装 :4 一处和 ③ 那条测试，TEST +1；连带：5c 返回 `skipped: 0`，:106 改写的 `skipped === 0` 照旧；5g ④ 删；第 6 项不加 admin.campusSkipped 键和预览卡的跳过提示（键数 27），console spec ④ 删；5e 照常，skipped 恒为 0）→ 第 3 项 j 第 9 条合同测试 → 整个 β。不砍：第 1 项、D 和它的测试、发布节、5c–5g、第 6 项、g1、8a–8c、8e–8g、本项。按子项算，已提交的算做完、保留；没提交的收进永不推送的 wip 分支，做法照 D-61 第 10 项 e。
       - 硬截止 2026-12-10 12:00 CT：照 D-61 第 10 项 e 那一款。任一项记了【跳过】，第 8 项和 FINAL 里引用它的句子同批改成「未做（【跳过】，原因）」。β 记【跳过】的：白名单保持 []，学校活动本批不上线，α 和 C+D 照样合并、应用（α 的合并条件和生产第 1 步的证据照第 9 项 e ②、④ 里 β 记【跳过】的写法）。
       - 收尾：create_goal 设目标（范围本条第 0–9 项，完成线是 FINAL「第十六批（D-62）」和 STATUS 同一提交推送）；按 D-42 第 8 项建一个 3600 秒的续跑提醒（先 list，只留一个）。子任务照 §12 第 17 条，带 category。FINAL 八节：① main、材料、followups、α、β 五行；② D-62.0–D-62.9 各一行，加门禁日志名、CI 边界秒数、L-SQL 日志名、PR run 号，逐文件增量表新增和删除分开列，末尾「更正第十五批」和过程记录；③ [OMO自决]；④ Eric 才能定、本批不等的事，每条带建议：
         1. C+D 两库九步：staging 先、生产后，各放行一次。建议 α 合并后连着做，中间不插别的发布；staging 第 9 步通过、取到第 9 项 e ④ 那次以当前 main 为基底的 β pull_request run 之后，先核这次 run 探针那一步 success、学校五项恰为 401、401、401、200、404（publicReadSchema JSON，checked-at 那条 200 即函数可调），再放行生产，后面 smoke 步骤的结果只挡 β 的合并；β 记【跳过】的，staging 第 1–9 步通过即放行生产，不提 β 的 run；verify-deployed-rpcs 不在 PR run 里，只作 β 合并后 main push run 的事后信号。
         2. β 合并之后的一次受监督 H5 发布。建议生产第 9 步通过后尽快做，让白名单与署名、标注同时上线。
         3. 第一条 3715 活动由 Eric 以版主身份导入（P4.11b），这是生产第一次请求 calendars.illinois.edu。建议发布当天做，第一条挑对公众开放的讲座或 workshop，之后核第 11 行和回链。
         4. 被要求下架时的删库 SQL 由 Eric 以 postgres 执行（根 RUNBOOK「Campus events checks」）。谁每天看支持邮箱、转给哪位版主由 Eric 定；建议 Eric 本人看，β 发布当天起生效。建议先 hide_event，24 小时内按 source_key 执行根 RUNBOOK 的单条 DELETE，把 source_key 记进 STATUS_LOG；只有来源单位要求整本日历撤下时，才按日历 DELETE 并提交移出白名单的 PR。
         5. 回复通知开关、成员活动开关（两库都跑完第 9 步之后才可考虑）；E6、E8、D-28。建议：回复通知开关两库第 9 步之后可以开，开之前先跑 VERIFY_reply；成员活动开关等 D-63 的 Default_Ignorable 迁移之后再定；E6 随 β 之后那次受监督 H5 发布一起设（11-28 的 dpl_4ofAJ 没带上）；E8、D-28 照 FINAL 15 ④ 原建议，不变。
         6. D-63 范围：Default_Ignorable 迁移 E 是否扩到话题、评论、商品。建议先只做成员活动，另两类单列。
         7. 删已合并的分支：codex/community-smoke-fixture-20261124、codex/community-campus-checks-20261127、codex/community-b14-followups-20261127，以及 D-61 ④ 第 15 条列的四个。建议删之前 `gh pr list --state open --json headRefName,baseRefName` 核没有开着的 PR 以它们为 head 或 base。
         8. 两个失效的 SIWC 槽位删不删；login-4、login-5 的 85% 上限。建议等 CAACI 两个号连续用满一周没掉登录再删，上限维持 85%。
         9. ci.yml:181–190 的过时注释（:183「locally rebuilt 6.4.4」）和 :211 走不到的放行：不改也不会变红。建议 supervisor 另开只改 ci.yml 的 PR，或不改。
         10. STATUS_LOG 1 处、DECISIONS 2 处记录里的号池登录地址是否改成槽位名。建议不改：git 历史里仍有，改了也去不掉；STATUS_LOG 是只追加记录，改了会破坏 8a 的前缀 cmp；DECISIONS 那 2 处在决定原文里，决定原文按 D 编号保留；以后新文字一律只写槽位名。
         再写一段「FINAL 第十五批 ④ 其余条目的去向」：已结——第 3 条（11-28 已做）、第 4 条（Eric 定永远不设，worker 路径本批删）、第 16 条（已照做：C 先合并、后应用）、第 17 条（不成立，见 ② 更正第十五批 ⑦）、【supervisor 做】（e53505a9、4ddd2a61、c3b6ae6b、dpl_4ofAJ）；不变、仍等 Eric——第 9、10、11 条，建议照原建议；第 12 条建议放弃；第 14 条建议改在 dpl_4ofAJ 上看，β 发布后再看一次；第 1、2、5–8、13、15 条已由 D-33 定下或并入本批第 1–9 条。
         另起一行「【supervisor 做】第 9 项 e 的合并顺序；C+D 执行脚本没有 --to-step，起点由 ledger 决定，终点永远是第 9 步，每个发送文件的两种 sha256 必须等于根 RUNBOOK 两张表」。⑤ 各分支推送 N 次、扫描记录 N 次、子任务 N 个（0 也写），材料行把收尾第三次算进去；⑥ 未测项（必写：`/detail/<cal>/<id>` 路径式未验证；C、D 没有应用；生产没请求过学校；WebKit 6 位小数只在 smoke 上测；限流数值是判断；m4 的托管角色超时值没核；D-33 的推广位约束靠版主规则（根 RUNBOOK），横幅、置顶、加精没有代码守卫；β 的 smoke 改动本批只在 tony-ws 上跑过，PR 上的 public-smoke 在探针那一步之后被跳过；号池地址在 STATUS_LOG 1 处、DECISIONS 2 处的残留，只写文件和行号，不写地址；话题页活动引用卡的学校声明没有测试（夹具只有 CAACI 行，第 7 项 c）；第 6 项 console spec ⑧ 记【跳过】的也写进这里）和第十五批 minor 的去向表（照第 0 项「第十五批核查」那一条）；⑦ 下一批（迁移 E 和 VERIFY_E：E 要让 VERIFY_E 完整接替 VERIFY_20261122035253 做成员开关的前提，根 RUNBOOK「Member events switch」前提 1 改指 VERIFY_E；scripts/community-member-invisible.test.mjs:17 的源码正则要先改成认 `/gu`；community_events_campus_check_idx 在 D 之后没有查询再用，被 VERIFY_20261122035253:356 钉着，删不删随 E 一起定；两库跑完后把 RELEASED_THROUGH 提到 D；`?eventId=` 与路径式的跨来源去重归一；根 RUNBOOK:1003 CAACI claim_failed 一行的措辞；清单测试不管时间戳早于 RELEASED_THROUGH 的新迁移；根 RUNBOOK:445「Merging to `main` deploys the frontend」在 vercel.json:6 关掉自动部署以后不成立，改成合并不发布、发布走受监督 H5 发布；两个开关节开头的「> When:」引语（RUNBOOK.md:834–836、:1086–1087）补上 C+D 第 9 步那条前提）；⑧ 代 Eric 定的事，每条写选了什么、理由、怎么撤回：白名单放 β；导入不进管理审计（created_by 记版主）；删库由 Eric 执行审过的 DELETE，测试钉它只删 campus；operator 和 owner 都能导入、刷新；UA 和关于页（新加的撤下联系一句）用仓库已有的站点支持地址；首页紧凑卡和话题引用卡也带声明；已结束不出回链；对外英文措辞（声明、署名、第 11 行、关于块的撤下联系句，原文见第 7 项 b–c；撤回：改 en.ts、zh.ts 对应键并同步 SPEC）；限流 20/60/1 分钟、fail closed；迁移 E 留 D-63；ci.yml 本批不改；号池地址：RUNBOOK、SPEC、ENGINEERING 和 8f 扫出的其他现行文件已换槽位名，不改写历史；STATUS_LOG 1 处（只追加记录）、DECISIONS 2 处（决定原文按 D 编号保留）仍含地址（④ 第 10 条）；campus-events.md:101 改「单位邮箱，略」；两个开关两库都跑完第 9 步之前不开，COMMUNITY_SYNC_CAMPUS_EVENTS 永远不设、worker 路径删掉；节流单行 1 分钟、hidden 可刷新；source_updated_at 送 null；预览遇已导入不抓取；按单条删库的 key 记进 STATUS_LOG、版主导入前先查（不改成只 hide 不删库：brief 定了按 source_key 删库）；冻结记录晚于代码推送公开、D 冻结之前推送过两次（第 9 项 c；理由：材料只有三次推送，D 不在任何托管库，Eric 只在合并后应用；撤回：下一批起材料推送预算加一次，冻结记录先推）；PRECHECK_D 不钉角色级超时（ENGINEERING m4；撤回：PRECHECK_D 加回这一项）；β 先推草稿、探针那一步预期红、不删探针（撤回：等 staging 有 C+D 再推 β）；WebKit 6 位小数那条 smoke 是 β 的合并门槛（撤回：降为未测项）；report-views 同时断言 toast 和读屏播报（撤回：只留一条）；回链一律 `?eventId=`、路径式标「未验证」（撤回：路径式核过后改回）；被拒时不写 last_seen_at，第 11 行是展示内容最后一次与来源一致的时间（撤回：等 D 冻结后另起迁移 E 改 apply 的处理器）；404 只记录 missing_since、不自动下架，由版主核对后 hide_event，理由：11-28 实测 404 分不清撤下和链接错（撤回：迁移 E 恢复 C 的两次 404 规则）；抓取 URL 不改，照 11-28 实测的 `.ics` 写法（撤回：改 URL 构造并重测）；执行脚本读 main 上 α 的合并提交，先核 merge-base 和树（撤回：改读 α 审过的 head）；「更正第十五批」附四条过程记录（撤回：删去这四条）。
       - 十六进制核对照 D-61 第 10 项 g，名单取 α 最终 head 的 manifest 第一列；FINAL 和 PR 正文只写前 8 位。
       - 推送之后结束目标、取消提醒、`git -C ~/work/illini worktree remove ~/work/confirm-main-c3b6ae6b`（不带 --force），追加一条 STATUS_LOG，照 17d 扫描后推送（材料第三次），停下。不从 BACKLOG 往下接任务。
     - 仓库是公开的：核查清单原文、邮箱、口令、凭据、以家目录开头的绝对路径和执行脚本路径不进仓库、提交说明、PR 正文和评论。
     - 完成线：三个代码分支和材料分支都按 d 推送并核过远端；FINAL 第十六批和 STATUS 同一提交；十六进制核对通过；目标结束、提醒取消。仍开着：④ 全部；β 的合并；迁移 E（D-63）。
- **D-63 第十七批：前向迁移 E——成员活动的可见文本边界按整类 Default_Ignorable 补齐，VERIFY_E 接替 VERIFY_20261122035253 做成员开关的前提；C+D 发布节转为已发布、RELEASED_THROUGH 提到 D；FINAL 16 ⑦ 其余各条的去留**（2026-12-15 CT，supervisor 按 D-43 定并写入）：依据是 Eric 2026-12-11 弹窗，选项原文见第 0 项。话题、评论、商品的 Default_Ignorable 另起一批，本批只记进 FINAL ⑦。
  - 基准：代码 main = `6eb48293d1ae72cddf332adbc696cbeba9e7a15d`（#391 squash；之前是 00ee773d = #390，68d4a3b = #389）；材料 codex/community-plan-v5 = `d381268d7a8d234f7fbb6618d11e4966fb41cb89`（D-62 收尾）。下文代码行号一律指 6eb48293，材料行号一律指 d381268d；写「@提交」只为醒目。
  - 记号：`<Ets>` = E 的 UTC 时间戳（第 1 项 e 生成，晚于 20261207155104）；`<E>` = `<Ets>_community_member_invisible.sql`；Z = 现行成员守卫的不可见类（21 个码位，20261122035253_community_member_events.sql:71 等七处）；W = 现行空白类（26 个码位，含 U+FEFF）；Z_E = E 的不可见类（第 2 项 b）；`$EV` = ~/work/evidence/D63；`$RC`、`$LSQL` 同 D-61（D-62 抬头同款）；VERIFY_D、VERIFY_cap、VERIFY_reply 分别指 VERIFY_20261207155104_community_campus_manual.sql、VERIFY_20261125004742_community_event_sync_cap.sql、VERIFY_reply_notice_switch.sql；`$TS6` = `20261120100354 20261120122054 20261122035253 20261123201501 20261125004742 20261207155104`，不列 20261127175345：REGRESSION_C 在整条链之后跑，D 之后必红（同 D-62 第 9 项 c）。
  - 裁定（OMO 12-12 草稿的 16 个决定点，supervisor 定；正文写「裁定 n」即指这里）：1 Z_E = 整类 Default_Ignorable_Code_Point 去掉 U+FEFF，含未分配码位，取自注明版本的 Unicode 数据文件，钉住个数；2 沿用「先去掉、再判空和定长」，只扩字符类；3 迁移、发布节、PRECHECK 首错前缀、分支照草稿命名；4 E 不删 community_events_campus_check_idx，记下一批；5 `?eventId=` 归一本批不做；6 三处根 RUNBOOK 文档修正单独成 e4，软截止最先砍；7 回复开关前提 3 改写成带日期的事实，保留提醒句；8 成员开关加第 6 条前提；9 回复开关前提 1 补 VERIFY_E 那一句，本批做；10 取消 D-62 的两条具名例外；11 清单测试加「不晚于 RELEASED_THROUGH 的迁移恰好 N 个」，N 从树上算；12 接受客户端正则的 `u` 标志，FINAL ⑥ 记微信运行时未测；13 冻结记录照 D-62 反序，随 FINAL；14 推送预算代码 ≤ 3 + PR 1、材料 ≤ 3，软截止下发后 48 小时、硬截止 72 小时；15 E 的执行脚本由 supervisor 写和跑，E 只须在成员开关之前完成；16 E 发布节「Before every run」成员开关 enabled=false、回复开关 enabled=true。
  - 分支：一个新代码分支 `codex/community-member-invisible-20261215`（~/work/illini-member-invisible）。分支从 6eb48293 起，草稿 PR 一次，base main。材料照旧 codex/community-plan-v5。
  - main 前进：照 D-62 抬头那一款，起点换成 6eb48293。
  - 改已有断言或钉值，只限下面这些，不算 STOP-14 的删断言：
    - README.md:91–92：:91「仓库当前共有 189 个」改成 190；:92 C 一项（`20261127175345`）的「尚未应用」改成「2026-12-12 已在 staging、生产应用」，紧跟其后、「以及」之前加两项：「1 条 2026-12 学校活动版主导入与手动刷新候选（`20261207155104`，2026-12-12 已在 staging、生产应用）」「1 条 2026-12 网友活动不可见字符整类候选（`<Ets>`，尚未应用）」。只有总数被测试钉着。scripts/release-migration-count-boundary.test.mjs:37 `assert.equal(sqlCount, 189)` 改成 190（第 2 项 f）。
    - scripts/community-member-invisible.test.mjs:7–24 照第 2 项 h 改写：:17 的源码正则不改（它本来就认 `/gu`）；:19 的客户端断言在 e2 改成「客户端码位集合 = 20261122035253 的集合（21 个）」，e3 改成「= E 的集合（4173 个）」。
    - scripts/community-release-checklist-boundary.test.mjs 照第 3 项 c 改写；:120–132 firstErrors 的查找范围照第 3 项 c ⑤ 放宽；其余断言一个字节不改。
    - app/smoke/community-member-event-writes.test.mjs:170–179 的用例表只在末尾追加两行（第 2 项 h，e3）。
    - 测试辅助（不是断言）：scripts/fixtures/community-member-events-database.mjs 只在末尾追加导出和 `startMemberInvisibleDatabase()`（第 2 项 h）。
    - e4：scripts/consent-version-deploy-order-boundary.test.mjs 只改 :135 的注释，:136–137 两条断言不改（第 4 项 ④ 的英文必须仍匹配它们）；scripts/verify-deployed-rpcs.mjs 的 :5 注释和 :360 的提示文字；scripts/user-email-language-boundary.test.mjs:68–69 的注释（第 4 项 ④）。这三个文件的改动是 e4 的附带改动（它们重复同一句已不成立的「合并即发布」），只改注释和提示文字，随 e4 一起砍。
    - scripts/community-member-events.test.mjs:10、:54–63 钉的是冻结的 20261122035253 的旧类，仍成立，不改。
    - 其余现有断言真因此翻转的，不改，记进 STATUS_LOG 交 supervisor。
  - RUNBOOK.md 只改这几处：
    - :783 与 :785 之间加一句「已发布、不再跑」（第 3 项 a）；
    - :865 与 :866 之间插入 E 的发布节（第 3 项 a）；
    - :25–26 索引表两行（第 3 项 b，e2）；
    - :887–912 回复开关前提 1 末尾加一句、:911–912 改写（第 3 项 b，e2），:1162–1171 与 :1222–1223 成员开关的前提（第 3 项 b，e2）；
    - :916–919 回复开关前提 3（第 4 项 ⑥，e2）；
    - :868–870、:1153–1154 两段「> When:」（第 4 项 ⑤，e4）；
    - :445–447、:456–458、:471–474、:1247–1248（第 4 项 ④，e4）；
    - :1042（第 4 项 ②，e4）。
  - 材料 RUNBOOK.md 只改 §3 worktree 表、§12 6b 分支列表和 §12 9c 例外清单（第 5 项）。
  - 门禁判法照 D-62 抬头那一款，main 对照换成 ~/work/confirm-main-6eb48293。D-62 的两条具名例外（listing-numbers-are-readable.spec.ts:146、:179；community-report-views.spec.ts:51 在 α、β 上）本批取消：g3、g1 已随 #389 进 main（68d4a3b）。基线上若仍红，照常写进 STATUS 交 supervisor。
  - 临时 worktree：照 D-62 抬头那一款。
  - STOP-14：第 7 项 c 里 VERIFY_E 负对照（7.1a、7.2a）或 REGRESSION_E 变异轮（8.01–8.19）修两轮仍不符的，照 D-62 对 D 的写法记录、交 supervisor，E 照常冻结。E 本身的 node 测试、原版回放、钩子第 1–6 步不在这条例外里。
  - 【硬】冻结（一个字节不改）：
    - 九条冻结迁移：D-62 第 9 项 b 的八条（含 20261127175345 C），加 20261207155104 D（路径见第 7 项 b）；
    - manifest.sha256 第 1–192 行；
    - C 和 D 的六份 _ops；
    - 三份复核 VERIFY：VERIFY_20261125004742_community_event_sync_cap.sql、VERIFY_20261122035253_community_member_events.sql、VERIFY_reply_notice_switch.sql（清单测试 FROZEN 已钉）。

    「E 的 9c 例外」（写法照 D-62 抬头那一款）：E 冻结之前，可以用新提交修改 E、PRECHECK_E、VERIFY_E、REGRESSION_E 和 manifest 第 193 行；冻结之后有缺陷，只能另起迁移 F。每次修改都在 STATUS_LOG 记新旧 sha256；本例外到 FINAL 第十七批推送为止。E、PRECHECK_E、VERIFY_E 冻结时进 FROZEN。REGRESSION_E 不是发送文件，它的冻结以 STATUS_LOG 记下的 sha256 为准。E 不应用到任何托管库；执行脚本 OMO 不写也不跑。
  - 用号：照 D-62 第 0 项。公开材料只写槽位名。
  - 其余规则一条都不放开：OMO 不碰任何托管库（只读也不碰）和凭据，不合并、不转 ready；calendars.illinois.edu、caaciorg.com 一律不请求，外部数据只取第 1 项 f 那一个 Unicode 文件；COMMUNITY_SYNC_CAMPUS_EVENTS 永远不设。

  0. **背景**。照抄进 STATUS，新节标题「第十七批开工背景（D-63 第 0 项，逐字照录）」，放在 STATUS.md:16「第十六批开工背景」之前，现有行一字不动。照抄的来源只有本条下面三段原文。照抄前用 `gh pr view <号> --json state,mergeCommit,headRefOid` 核 389、390、391；对不上的另起一行写在新节末尾，不算在「逐字相同」的范围内。
     - D-62 收尾现场（supervisor 2026-12-12 核实）：
       ① staging C+D 九步 FINAL ok，2026-12-12T00:24:29Z；ledger C 20261212002425、D 20261212002426。
       ② 生产 C+D 九步 FINAL ok（01:35Z 起跑）；ledger C 20261212013505、D 20261212013507。两库开关当时都是 false，campus 活动都是 0 条。
       ③ β PR run 48907493659（attempt 1，head 1e87c593）探针成功，学校五项 401、401、401、200、404。
       ④ #391 于 01:36:30Z squash 进 main，得 6eb48293；main push run 48913923794 七个 job 全绿。
       ⑤ H5 dpl_HznP8WKUCmV1n3eiZVNVRVDx6y5L（6eb48293）02:15:21Z READY，www 02:15:33Z 切过去；回滚目标 dpl_4ofAJcMtE8FfXZDVNJmyg5WuYDSd。Vercel 各环境都没有 COMMUNITY_SYNC_CAMPUS_EVENTS。
       ⑥ 已删七条已合并分支：community-smoke-fixture-20261124、community-campus-checks-20261127、community-b14-followups-20261127、community-restricted-20261113、community-p3-20261120、community-events-20261120、config-smoke-timeout-20261125。删前每条 tip 都等于它已合并 PR 的 head，没有开着的 PR 引用它们。
       ⑦ 仍等 Eric：第一条 3715 导入（P4.11b）；E6 仍未设。
     - Eric 2026-12-11 定的（弹窗原选项）：
       ① D-63 范围选「只做成员活动，OMO 先起草（推荐）」。
       ② 回复通知开关选「先 VERIFY 再开回复通知（推荐）」；前提 3（小程序）选「没人装，直接开」，即以发布负责人身份确认，没有任何小程序版本（正式版或体验版）在用户手里。
       ③ 支持邮箱选「我自己看（推荐）」，自 β 发布（2026-12-12）起生效。
       ④ 其余选「全部照建议（推荐）」：删七条已合并分支；两个失效的 SIWC 槽位暂留；85% 上限不变；ci.yml 的过时注释不改；旧记录里的号池登录地址不改写，以后只写槽位名。
     - 回复通知开关（supervisor 2026-12-12 补充）：两库已开，staging 2026-12-12T02:22:51Z、生产 02:23:33Z。开之前两库都在 supervisor 侧重跑了 VERIFY_reply_notice_switch，结果为 []。开之后两库都按根 RUNBOOK「Check it」检查：1 行、enabled=true；三个 API 角色没有表权限，也没有列权限；成员活动开关仍是 false。还没验两项：RUNBOOK 写的三账号 app 内实测（RUNBOOK.md:966–969），以及「下一次 digest 之后两类新通知 emailed_at 不为空的行数为 0」（:959–963 那条 SELECT）。
     - 完成线：STATUS 新节存在，除 gh 核对另起的行以外与上面三段逐字相同；STATUS 其余行的 diff 只在第 5 项写明的位置。
  1. **开工对账（不推送，在所有其他项之前做）。**
     - 唯一例外：第 5 项的 L674–L676 三条照录在 a 之前先写；本项的 STATUS_LOG 记录从 L677 起编号。
     - a–d 照 D-62 第 1 项 a–d：omo 版本与 category 首选；把 D-63 原文逐字存为 $EV/D-63.md；monitor、子任务、残留进程、容器都是 0；五项核对。其中 ① `git -C ~/work/illini fetch origin` 之后 origin/main 以 6eb48293 开头；② ~/work/illini-b15-followups、~/work/illini-campus-import、~/work/illini-campus-client 各 `git status --porcelain --untracked-files=all` 0 行，只记不改；③ 照 D-62 不变；④ `git -C ~/work/illini branch --list 'codex/community-member-invisible-*'` 为空；⑤ `git -C ~/work/illini worktree list` 与材料 RUNBOOK §3 表核对，STATUS_LOG 只写目录名（~/work/… 形式）和各自 HEAD 前 8 位，不贴原始输出；核 ~/work/confirm-main-c3b6ae6b 不在（第 5 项材料 RUNBOOK 第 140 行以此为据）。
     - e. umask 022 建 ~/work/illini-member-invisible（新分支，从 6eb48293）和 ~/work/confirm-main-6eb48293（detached），核目录 755、组或他人可写的文件 0 个，写进 STATUS_LOG。同时生成 `<Ets>`（当时的 UTC，14 位，晚于 20261207155104），写进 STATUS_LOG；第 2 项 a 和材料第一次推送都用它，不另生成。
     - f. confirm-main 基线，各记 B_* 基线：
       - 全量；
       - marketplace-responsive.spec.ts:699 六十轮；
       - `$LSQL ~/work/confirm-main-6eb48293 $TS6`：预计 files=189 replayed=189 errors=0 done=1 rc=0，记 P3/EV/MEV/SYNC/CAP/CAMPUSD 六个 TOTAL；
       - CI 边界。

       再取 Unicode 数据文件（只用来核下面三项；Z_E 的区间已逐字写在第 2 项 b，判据是那张表，不是这个文件）：`T=$(mktemp -d -p ~/work) && curl -fsS https://www.unicode.org/Public/18.0.0/ucd/DerivedCoreProperties.txt -o $T/DerivedCoreProperties-18.0.0.txt`，核三点：第一行是 `# DerivedCoreProperties-18.0.0.txt`；sha256 是 `09c928886a178fcafd93c29e4bd59073a058e5a100b716d425cb563ab50f68c9`；Default_Ignorable_Code_Point 段末尾是 `# Total code points: 4174`。三项和 sha256 写进 STATUS_LOG，然后 `gio trash $T`（失败不算本项不符：记进 STATUS_LOG，改用 `rm -r -- "$T"`）。文件不进 $EV（BACKLOG §0.4 不收外站原文）。不符就停下，交 supervisor。
       再算第 4 项 ③ 的 N：`git -C ~/work/confirm-main-6eb48293 ls-tree --name-only HEAD supabase/migrations/ | sed 's#.*/##' | grep -E '^[0-9]{14}_.+\.sql$' | awk 'substr($0,1,14) <= "20261207155104"' | wc -l`。预计 101：189 个 .sql 里，88 个三位数旧文件不在 migrationFiles() 的集合里。命令和输出写进 STATUS_LOG；不是 101 的，停下交 supervisor。
     - g. 回放后钩子：规则照 D-62 第 1 项 g 1–5，这些处改成 E 的：
       - 运行脚本和 controls：~/work/evidence/D62/lsql-run.sh 复制到 $EV，只改它的 `EV=` 那一行（D62→D63）；~/work/evidence/D62/lsql-replay-controls.sh 原样复制到 $EV（前后 sha256 相同）；两者复制前后的 sha256 写进 STATUS_LOG。钩子 $EV/lsql-after-replay.sh 新写，下面的 glob 只写在钩子里。
       - 变量名写死为 31 个：`EXPECT_1` … `EXPECT_6`、`EXPECT_7_1a`、`EXPECT_7_1b`、`EXPECT_7_2a`、`EXPECT_7_2b`、`EXPECT_8_01` … `EXPECT_8_19`、`EXPECT_8_z1`、`EXPECT_8_z2`。summary 的 id 依次为 1–6、7.1a、7.1b、7.2a、7.2b、8.01–8.19、8.z1、8.z2，第 1–8 步全跑时恰好 31 行。
       - `cases:` 从 REGRESSION_E 的 `EINV_CASE|<例名>|pass=<t|f>` 行解析。
       - glob 找 E 的文件（只在钩子里）：`$REPO/supabase/migrations/*_community_member_invisible.sql`，`$REPO/supabase/_ops/{PRECHECK,VERIFY,REGRESSION}_*_community_member_invisible.sql`。
       - 角色：REGRESSION_E 以 supabase_admin 跑，其余以 postgres 跑。

       钩子在本项一次写完整（步骤见第 7 项 c）。第 6 步只做前缀比较，不含 E 的 md5，所以 E 冻结前怎么改都不动钩子。
       必红对照（confirm-main 上，D 已回放、没有 E，只跑第 1–3 步）：
       - ctl-pos：`SKIP_PLAIN=1 $EV/lsql-run.sh ctl-pos ~/work/confirm-main-6eb48293 "$(git -C ~/work/confirm-main-6eb48293 rev-parse HEAD)" "1 2 3" $TS6`，必须 hook_rc=0、summary 3 行全 ok=t。
       - 生成 neg 副本：`sed "s/^EXPECT_2=.*/EXPECT_2='notice:community_reply_notice_switch|enabled=t'/" $EV/lsql-after-replay.sh > $EV/lsql-after-replay-neg.sh`，核 `diff … | grep -c '^[<>]'` 是 2。
       - ctl-neg：`HOOK_FILE=$EV/lsql-after-replay-neg.sh` 用 label ctl-neg 同样跑一次，必须 hook_rc=1、恰好 STEP 2 ok=f。

       其余（作废、重跑 -<n>、两轮上限）照 D-62 规则 5。
     - 完成线：a–g 各有一条 STATUS_LOG，基线数字、Unicode 文件三项、N 都齐全，ctl-pos 得 hook_rc=0，ctl-neg 得 hook_rc=1。
  2. **迁移 E、三份 _ops 和客户端。**
     - a. 用第 1 项 e 生成的 `<Ets>` 建 supabase/migrations/<E>。结构照 D（20261207155104_community_campus_manual.sql:1–8、:291）：
       - 前几行注释写明三点：E 只换成员活动的不可见类；不碰 admin_* 对象和三张管理词表；Z_E 来自 Unicode 18.0.0 DerivedCoreProperties.txt。
       - 第 5 行 `BEGIN;`，接着 `SET LOCAL lock_timeout = '5s';`、`SET LOCAL statement_timeout = '60s';`，最后一行 `COMMIT;`。
       - 每个函数前后各一行 `-- d63:fn:<函数名>:begin`、`-- d63:fn:<函数名>:end`；约束那两条语句前后各一行 `-- d63:constraint:community_events_member_shape:begin`、`…:end`。

       正文只有三件：
       - ① 约束：`ALTER TABLE public.community_events DROP CONSTRAINT community_events_member_shape;` 再 ADD。正文逐字取 20261122035253_community_member_events.sql:63–73，只把 :71 里的 Z 换成 Z_E；:73（status_note 只做空白归一）不动。
       - ② `CREATE OR REPLACE FUNCTION public.create_member_event(...)`：正文逐字取同文件 :75–165（含 `AS $function$` … `$function$;`），只把 :103、:106 两处 Z 换成 Z_E；属性照原样。CREATE OR REPLACE 保留授权，不重发 :310 的 GRANT。
       - ③ `CREATE OR REPLACE FUNCTION private.community_events_member_guard()`：正文逐字取同文件 :167–308，只把 :197、:198、:236、:237 四处 Z 换成 Z_E；SECURITY DEFINER 照原样；触发器不重建。

       E 不改 W（U+FEFF 仍按空白处理）。处理语义不变：先去 Z_E，再把 W 归成空格、btrim，然后判空和定长。别的函数、表、索引和授权一概不碰。
       写 E 之前照 ENGINEERING §5.0 第 5 条核 main 上没有更新的定义：在 ~/work/illini-member-invisible 跑 `git log --oneline origin/main --since=2026-11-22 -- supabase/migrations` 和 `git grep -l -e 'FUNCTION private.community_events_member_guard' -e 'FUNCTION public.create_member_event' origin/main -- supabase/migrations`；后者预计只列 20261120122054、20261122035253 两个文件（6eb48293 上实测如此）；origin/main 仍以 6eb48293 开头时，前者恰好四行：00ee773 (#390)、c3b6ae6 (#388)、a60aa56 (#380)、e46606b (#379)（a60aa56 带 20261120122054、20261122035253、20261123201501、20261125004742，其中 20261122035253 是两个函数的现行定义；e46606b 带 20261120100354；两者只是提交日期晚于 11-22），多出的提交要读它碰了哪些文件，碰了这两个函数的就停下。两段输出写进 STATUS_LOG；git grep 不符也停下交 supervisor。
       两个函数的 md5 静态取。照下面逐字建脚本（引号 heredoc，shell 不展开 `$`），用 `node $EV/prosrc-md5.mjs <迁移文件>` 跑（宿主机没有 node 时用 bun 跑同一文件）：
       ```bash
       cat > $EV/prosrc-md5.mjs <<'JS'
       import { readFileSync } from 'node:fs'
       import { createHash } from 'node:crypto'
       const s = readFileSync(process.argv[2], 'utf8')
       for (const [name, head] of [['create_member_event', 'FUNCTION public.create_member_event('], ['community_events_member_guard', 'FUNCTION private.community_events_member_guard(']]) {
         const at = s.indexOf(head)
         if (at < 0) throw new Error('missing ' + name)
         const m = /AS \$function\$([\s\S]*?)\$function\$/.exec(s.slice(at))
         console.log(name, createHash('md5').update(m[1]).digest('hex'))
       }
       JS
       ```
       先对 supabase/migrations/20261122035253_community_member_events.sql 跑，必须输出 `create_member_event 9e58b01a3b5dff8a355f7323413b3dc2` 和 `community_events_member_guard 7eb7680e59995c1dc8e9d754603ed790`（VERIFY_20261122035253 :33、:29 钉的值；6eb48293 上本脚本对该文件输出的正是这两个值），不符就停下；再对 <E> 跑，得 E 的两个值，即 pg_proc.prosrc 的 md5。E 的头注释不得含 `FUNCTION public.create_member_event(` 或 `FUNCTION private.community_events_member_guard(` 字样。第一次早跑 L-SQL 用实测值核对，写进 STATUS_LOG。
       E 冻结前每改一次，下面这些在同一个修复提交里同步：manifest 第 193 行；VERIFY_E :29、:33；PRECHECK_E ①；根 RUNBOOK E 节两张表的对应格和接替说明里的 md5；受影响的测试；STATUS_LOG 记改动文件的新旧 sha256。然后用新 label 重跑第 7 项 c。钩子不变，不用重跑对照。
     - b. Z_E 来源：Unicode 18.0.0 DerivedCoreProperties.txt（第 1 项 f 核过，sha256 见那里）的 Default_Ignorable_Code_Point，`# Total code points: 4174`。Z_E 是这个集合去掉 U+FEFF，共 4173 个码位。SQL 写法（199 字节，可打印 ASCII，原样使用）：
       `[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]`
       Z（21 个）是它的子集。相对 Z 新增 4152 个码位，分成 15 个连续段（与 ENGINEERING.md:946 一致）：034F、061C、115F–1160、17B4–17B5、180B–180D、180F、2065、206A–206F、3164、FE00–FE0F、FFA0、FFF0–FFF8、1BCA0–1BCA3、1D173–1D17A、E0000–E0FFF。其中含未分配的 U+2065、U+FFF0–U+FFF8 和 E0000–E0FFF 里的空位。PostgreSQL 17 在方括号里认这种 `\U` 八位写法；第 7 项 c 的原版回放和 REGRESSION_E 会再验一次。
     - c. supabase/_ops/PRECHECK_<E>：只读，第 1–5 行照 PRECHECK_20261207155104_community_campus_manual.sql:1–5（第 1 行注释，第 2 行 `\set ON_ERROR_STOP on`，第 3 行 `BEGIN;`，第 4 行 `SET TRANSACTION READ ONLY;`，第 5 行 `SET LOCAL search_path = pg_catalog;`），最后一行可执行语句是 `ROLLBACK;`，没有 `COMMIT;`，不打印 NOTICE；scripts/database-operations-boundary.test.mjs 必须通过。四项检查：
       - ① E 已应用（两个函数的 md5 已是第 2 项 a 算出的 E 值，或约束正文已含 Z_E）→ `RAISE EXCEPTION 'community_member_invisible_precheck_already_applied'`；
       - ② 两个函数的 md5 必须等于 VERIFY_20261122035253:29、:33 钉的 `7eb7680e59995c1dc8e9d754603ed790`、`9e58b01a3b5dff8a355f7323413b3dc2`，pg_get_constraintdef 必须等于 VERIFY_20261122035253:162 里 $d$ 与 $d$ 之间的那段（逐字节复制该字面量），否则 `community_member_invisible_precheck_drift:<对象>`；
       - ③ ADD CONSTRAINT 会校验现存行：只用新 :71 的表达式（先 Z_E，再 W，再 btrim）重算现存 member 行的 location，与存储值不等的行数必须是 0，否则 `community_member_invisible_precheck_rows:<数>`。status_note 的约束不变，不重算；
       - ④ 成员开关恰好一行且 enabled=false，否则 `community_member_invisible_precheck_switch_on`。
     - d. supabase/_ops/VERIFY_<E>（完整接替 VERIFY_20261122035253，做成员开关前提 1）：整份从 VERIFY_20261122035253_community_member_events.sql（469 行）复制，只改四处：
       - :1–4 的注释：仍是正好 4 行，`\set ON_ERROR_STOP on` 留在第 5 行。注释写明接替关系，并把「改了这里检查的对象就更新本文件」改成「另写一份 VERIFY，不改本文件」；
       - :29 member_guard 的 md5；
       - :33 create_member_event 的 md5；
       - :162 member_shape 的约束正文。

       其余不动，包括全部 31 处 RAISE EXCEPTION（30 种首错前缀）、:356 的 community_events_campus_check_idx 一行和 NOTICE `community_member_events_switch|enabled=%`，所以根 RUNBOOK 开关节照旧读这句 NOTICE。
     - e. supabase/_ops/REGRESSION_<E>：只在一次性 L-SQL 上跑的写回归，结构照 REGRESSION_20261122035253：:1–2 照它的两行注释写法（never run on a hosted database；每例回滚自己的子事务），:3 `\set ON_ERROR_STOP on`，:4 `BEGIN;`，:5–7 三条 SET LOCAL；不加 `SET TRANSACTION READ ONLY`；每例在自己的子事务里打开成员开关、执行、再回滚；末尾核开关没有泄漏；最后一条是 `ROLLBACK;`，没有 `COMMIT;`。每例打印 `EINV_CASE|<例名>|pass=<t|f>`，末尾打印 `EINV_TOTAL|cases=21|pass=<n>|fail=<n>`；有失败例时最后 `RAISE EXCEPTION 'EINV regression failed'`。21 例：
       - ① 15 例 `new-034F`、`new-061C`、`new-115F`、`new-17B4`、`new-180B`、`new-180F`、`new-2065`、`new-206A`、`new-3164`、`new-FE00`、`new-FFA0`、`new-FFF0`、`new-1BCA0`、`new-1D173`、`new-E0000`。每个新增段取首、尾码位（单码位段只取一个，共 24 个），分别作为标题、地点、说明、话题标题、话题正文的全部内容；与现行 Z 码位走同一条拒绝或清空路径，错误码相同。
       - ② `new-split-wording`：这 24 个码位夹在保留词或链接中间，预检照样拆不开，结果与现行 Z 码位相同。
       - ③ `neighbours-kept`：紧邻各段、不属于 Default_Ignorable 的码位（U+180A、U+2070、U+FE10、U+FFA1、U+FFF9、U+1BCA4、U+1D172、U+1D17B、U+E1000）原样保留。
       - ④ `feff-is-space`：U+FEFF 仍按空白处理。
       - ⑤ `old-21`：原 21 个码位行为不变。
       - ⑥ `non-member-rows`：非 member 行（caaci、partner、campus）的地点含新码位，照旧能写。
       - ⑦ `constraint-direct`：写法照 REGRESSION_20261122035253:138–140 的 `constraint-place`：在本例的子事务里 `ALTER TABLE public.community_events DISABLE TRIGGER community_events_member_guard;`，用 `pg_temp.constraint_error(format(…INSERT…))` 插入一条地点为 `chr(917569)||'ARC'`（U+E0041）的 member 行，期望 `23514:community_events_member_shape`。子事务回滚，不留任何状态。
     - f. supabase/migrations/manifest.sha256 第 193 行追加 E（第 1–192 行不动）；README.md:91–92、release-migration-count-boundary.test.mjs:37 照抬头那一款改。
     - g. 客户端（e3，单独一个提交，在 e2 之后）：app/src/utils/communityEvents.ts:6 的 `EVENT_INVISIBLE` 换成 Z_E 的 JS 写法，带 `u` 标志（类本体 193 字节）：
       `/[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\u{1BCA0}-\u{1BCA3}\u{1D173}-\u{1D17A}\u{E0000}-\u{E0FFF}]/gu`
       :4 的注释（说的是 EVENT_SPACE 的 26 个码位）和 EVENT_SPACE（:5）都不动；在 :6 之前新加一行 `// D-63: migration E's class, Unicode 18.0.0 Default_Ignorable_Code_Point minus U+FEFF (4173 code points).`。app/src/pages/event/useMemberEventWrites.ts:81–83 的用法不改（`.replace` 带全局标志，`u` 只改变码位的解释）。
     - h. 测试：
       - :17 的源码正则不改，FINAL 16 ⑦2 以「不需要」结。事实：:17 是 `/EVENT_INVISIBLE\s*=\s*\/(\[[^\n]+?\])\/g/`，`\/g` 之后没有锚定，本来就匹配 `/gu`。在 6eb48293 上：它对第 2 项 g 的客户端行匹配，第 1 组是完整的 193 字节类；对现行类加 `/gu` 也匹配，第 1 组等于 INVISIBLE。OMO 在 e2 之前把这两行和 :17 的正则写成 $EV/gu-probe.mjs（引号 heredoc，同 prosrc-md5.mjs），用 node 跑（宿主机没有 node 时用 bun 跑同一文件），输出和所用运行时写进 STATUS_LOG，作为 ⑦2 结的证据。本批没有 e1 提交。
       - e2，同一文件（以下都写在现有那条 test()（:10–25）里，不新增 test()；本文件只新增下面 PG17 那一条）：
         - 改成按码位集合比较：把 SQL 类（`\uXXXX`、`\UXXXXXXXX`、区间）和 JS 类（`\uXXXX`、`\u{X}`、区间）各展开成码位集合。
         - 新常量 `DEFAULT_IGNORABLE_18`：注释写「Unicode 18.0.0 DerivedCoreProperties.txt, Default_Ignorable_Code_Point, Total code points: 4174」，内容是 00AD、034F、061C、115F–1160、17B4–17B5、180B–180F、200B–200F、202A–202E、2060–206F、3164、FE00–FE0F、FEFF、FFA0、FFF0–FFF8、1BCA0–1BCA3、1D173–1D17A、E0000–E0FFF 的字面区间表。
         - 断言：该表展开后是 4174 个；20261122035253 的集合仍是原来 21 个（历史文件不变）；E 的集合等于该表去掉 U+FEFF，是 4173 个，并且包含 Z。不用运行时 `\p{…}` 做判据。
         - 客户端断言（原 :19）这时比的是「客户端集合 = 20261122035253 的集合（21 个）」。
         - :20–24「源码里没有原始不可见字符」的检查扩到 E 和三份 _ops，码位表用 Z_E 全集。
       - e2，同一文件新增一条 PG17 测试（`{ skip: SKIP }`，写法和辅助照 scripts/community-campus-manual.test.mjs:166–200）。fixture 是手搭的替身 schema：public.update_updated_at() 没有授权，所以 VERIFY_20261122035253 在它上面 E 之前停在 `community_member_events_function_grants:public.update_updated_at():`（PG17 容器上如此），E 之后停在 member_guard 的 function_body，即接替说明那一行（VALUES 行序 :29 在 :44 之前，每行先比 body 再比授权）；也没有 auth.users，社区 REGRESSION 跑不了。所以这条测试只做 fixture 上确定的部分：
         - 在 startCampusManualDatabase() 上（还没有 E），PRECHECK_E 通过；
         - 在 startMemberInvisibleDatabase()（startCampusManualDatabase() 之后再应用 E）上：PRECHECK_E 报 `community_member_invisible_precheck_already_applied`；VERIFY_D、VERIFY_cap、VERIFY_reply 通过；VERIFY_20261122035253 的首错等于根 RUNBOOK 接替说明那一行；VERIFY_E 的首错是 `community_member_events_function_grants:public.update_updated_at():`（说明两个函数的 md5 行已通过；测试注释写明这是 fixture 的差别，不是 E 的）；
         - 7.1a 负对照（member_guard 换回 Z）后 VERIFY_E 报 7.1a 的期望值。

         VERIFY_E 整份通过、7.2a、恢复后通过和 REGRESSION_E 只由第 7 项 c 的 L-SQL 证明；PR 正文和 FINAL ⑥ 写明 REGRESSION_E 只在 tony-ws 的 L-SQL 上验证过。
       - e3，同一文件：客户端断言改成「客户端集合 = E 的集合（4173 个）」。这是改原断言，不新增 test()。
       - e3：app/smoke/community-member-event-writes.test.mjs:170–179 的用例表末尾加两行，期望码与已有行相同：`['empty location (astral)', { location: String.fromCodePoint(0xE0041) }, 'member_event_location_invalid', 'location']`、`['reserved title (U+034F)', { title: \`hos${String.fromCodePoint(0x34F)}ted by\` }, 'member_event_reserved_wording', 'title']`。
       - e2：scripts/community-member-events.test.mjs 末尾新增三条，照 :18–43、:45–75、:77–85 那三条的写法：
         - VERIFY_E 相对 VERIFY_20261122035253 只改了 :1–4、:29、:33、:162；
         - E 里 N、Z_E 表达式的个数与 20261122035253 相同（10 个 N、7 个 Z_E），都是固定的可打印 ASCII；
         - E 不重发无关对象：对去掉 `--` 注释行以后的 E 照 :79–82 的名单断言（E 的头注释写着 admin_*，不去注释会误红），再断言恰好一对 DROP/ADD CONSTRAINT、两条 CREATE OR REPLACE FUNCTION。
       - fixture 末尾追加 `MIGRATION_E`、`PRECHECK_E`、`VERIFY_E`、`REGRESSION_E` 四个导出和 `startMemberInvisibleDatabase()`，已有导出不动。
       - 变异（每条新测试和改写的那条各至少一个，写进 STATUS_LOG）：变异后该条必须红；同时变红的别的测试逐条写明原因（例如发送文件改了，清单测试第三条的哈希行跟着红），解释得通的不算不符，解释不通的照 STOP-14 判。用这几个：测试里的 DEFAULT_IGNORABLE_18 删一段 → community-member-invisible 改写的那条；E 里一处 Z_E 换回 Z → community-member-events 第二条；E 正文（注释以外）加一行 `SELECT 1 FROM public.post_comments LIMIT 0;` → community-member-events 第三条；VERIFY_E 多改一行 → community-member-events 第一条；PRECHECK_E 去掉 ① → PG17 那条；客户端类删 E0000–E0FFF 段（e3）→ 客户端断言和 smoke 新加的 astral 一行；客户端类删 034F（e3）→ 客户端断言和 smoke 新加的 U+034F 一行。
     - i. community_events_campus_check_idx：E 不删，记下一批（裁定 4）。事实：
       - 它建在 20261120122054_community_events.sql:244，只服务于 C 的 claim_campus_event_checks（20261127175345_community_campus_checks.sql:68–74 的 `ORDER BY event.last_checked_at NULLS FIRST`）。
       - D 删了这个函数（RUNBOOK.md:828–830）。之后 6eb48293 上没有按 last_checked_at 排序或过滤的查询；管理端列表 api/admin/index.js:1650 按 `starts_at.desc,id.desc` 排。
       - 它被 VERIFY_20261120122054:299、VERIFY_20261122035253:356 钉着，PRECHECK_20261120122054:84 也列了。

       理由：顺手删它会扩大 E 的审阅面，还要动 VERIFY_E 的 :356；campus 行现在 0 条，几乎不占写入成本。随下一次动 campus 表的迁移一起删。
     - 完成线：e2、e3 各自绿；第 7 项 c 的 L-SQL formal 全部按期望（或满足 STOP-14 判法）；E 冻结。
  3. **E 的发布节、开关前提、清单测试（RELEASED_THROUGH 提到 D）。** 与 E 同一提交 e2：清单测试 :146–147 把晚于 RELEASED_THROUGH 的每条迁移都当作 C+D 那一节的待发布项，E 一落盘就红。
     - a. 根 RUNBOOK.md：
       - C+D 节 :783 之后加一段（照 :642 P3+P4 节的写法）：`This sequence was applied in full on staging (2026-12-12T00:24:29Z) and production (run started 01:35Z the same day). Do not run it again on either database: its Before every run requires the reply switch off, which no longer holds, and once the Community member invisible-text release has run on a database its step 8 stops by design.`（c ③ 只断言「applied in full … Do not run it again on either database」）
       - :865 之后、:866「## Reply notice switch」之前，新增 `### Community member invisible-text release`。结构逐段照 :769–864，以下几处写明：
       - 开头一段：前两句逐字写成 `Run this sequence once for each database, staging first, then production, after the Community campus checks release above has passed step 9 there. One run applies E alone.`，其后从 :773 的「The release owner applies the reviewed files」起，到 :783 的「holds its full filename stem.」止，逐字节照抄（不含 :773 开头的「C is never applied alone.」）。
       - 「Migration bytes」一行：E。
       - 「SQL client directives」五行，都带文件 SHA-256 和发送 SHA-256：PRECHECK_E（Remove line 2）、VERIFY_E（5）、VERIFY_D（3）、VERIFY_cap（3）、VERIFY_reply（19）。
       - 「Before every run」：
         - `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment.
         - A ledger read by name must hold `20261127175345_community_campus_checks` and `20261207155104_community_campus_manual`; otherwise stop. The same read gives the starting step in the table below.
         - 逐字两行：`` - `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled false. ``；`` - `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (the reply switch was turned on in both databases on 2026-12-12; if it is turned off again, change this line before running this section). ``（裁定 16）。VERIFY_reply 只报告开关、不判它（RUNBOOK.md:974–975），所以第 6 步照常跑。
         - `SELECT count(*) FROM public.community_events WHERE source_type = 'member';` 记下数，不要求 0。
       - 「Application steps」6 步：1 PRECHECK_E（none）→ 2 APPLY E（none）→ 3 VERIFY_E（`community_member_events_switch\|enabled=f`）→ 4 VERIFY_D（`community_campus_manual_verified`）→ 5 VERIFY_cap（`community_event_sync_cap_verified`）→ 6 VERIFY_reply（`community_reply_notice_switch\|enabled=f`）。「Expected NOTICE」照 :827 的定义是 psql 回放打印的值；回放里回复开关是关的，所以第 6 步写 `enabled=f`；托管端本来就不返回 NOTICE。
       - 散文：「The Expected NOTICE column …」一句照抄，然后依次是：
         - `The order is \`<Ets>\` (E).`
         - `After step 6 run the two switch reads above; the member switch must still return one row with enabled false and the reply switch one row with enabled true. A run on a database goes from its starting step through step 6. Steps 4-6 are part of the release, not an optional extra: a run that stops after step 3 has not finished. Never run the two databases at the same time. The member switch is not turned on anywhere until step 6 has passed on both databases.`
         - 接替说明，恰好两行：`- After \`<Ets>\`, VERIFY_20261122035253:`，下一行两个空格加 `` `community_member_events_function_body:private.community_events_member_guard():<E 的 member_guard md5>:this migration`. ``。md5 必须与 VERIFY_E :29 钉的值逐字节相同，清单测试会核。按静态读法，VERIFY_20261122035253 第 1 行 schedule_change 不变，第 2 行 member_guard 是第一个不符，所以首错可以在 e2 写出来，第 7 项 c 和 e2 的 PG 测试再实测确认。
       - 「If a step fails」表六行，首列依次是 `PRECHECK fails`、`APPLY: committed`、`APPLY: absent`、`APPLY: unknown`、`VERIFY of E fails`、`Steps 4-6 or a switch read fail`（与 C+D 那张 :845–850 同序）。`PRECHECK fails`、`APPLY: absent`、`APPLY: unknown` 三行其余格照 C+D 那张（:845、:847、:848）；另三行写全：`| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |`、`| VERIFY of E fails | E is applied but not as reviewed | Stop. Follow Migration roll-forward. |`、`| Steps 4-6 or a switch read fail | E is applied | Stop. Change no switch. Revise this section and its test first. |`。
       - ledger→起点表两行：`` `<Ets>_community_member_invisible` absent `` → 1；`` `<Ets>_community_member_invisible` `` → 3。
       - 结尾一段（替换 :860–864 那种合并条件）：`Migration E adds no function, and no client calls anything new, so the change may merge before this sequence runs; the client change only strips more text locally and works against either server. The order is: the change merges, then this sequence runs on staging, then on production; the member switch is considered only after step 6 has passed on both databases. \`scripts/schema-drift-probe.mjs\` reads the same with or without E (it matches names, not bodies or constraint text); only the ledger and \`VERIFY_<Ets>_community_member_invisible.sql\` show whether E is applied on a database.`

       起点由 ledger 决定，终点永远是第 6 步；每个发送文件的两种 sha256 必须等于这两张表（与 C+D 相同）。VERIFY_D、VERIFY_cap、VERIFY_reply 都没钉 E 改的三个对象（6eb48293 上 grep 可核），第 7 项 c 和 e2 的 PG 测试实测确认。VERIFY_C 在 D 之后按设计失败，不列。
       P3+P4 节（:635–:727）是 :642 已标为已发布的历史节，其中第 9、16 步和 :727 起的首错列表不改。
       D 的头注释（20261207155104:4）把 VERIFY_20261122035253 称为成员开关的前提；D 已冻结，不改，E 之后以根 RUNBOOK 成员开关前提 1 为准。PRECHECK_20261123201501:1 的「Run as postgres after VERIFY_20261122035253」同属已执行完的 P3+P4 链，不改。
       :542–570「Community P4」清单不改：它是 2026-11-26 已在两库执行完的历史步骤（:564 的「After B, run VERIFY_20261122035253 … again」同属历史）；E 之后的复核以回复开关前提 1 新加的那句和成员开关前提 1 为准。
     - b. 开关节：
       - 成员活动开关：:1164–1165 前提 1 改指 `supabase/_ops/VERIFY_<E>`（passes and prints `community_member_events_switch|enabled=f`）；加第 6 条「6. The Community member invisible-text release has passed step 6 on both databases.」（裁定 8）；:1162「all five conditions」改成「all six」；前提 3（:1168）改成「3. The H5 deployment reading this database includes the P4.6 client and the D-63 client, whose `EVENT_INVISIBLE` is migration E's class.」（旧客户端在本地放过 E 新增的码位，只能由服务端报错，所以开关等带 e3 的 H5，见第 7 项 f ⑤）；前提 4（:1169–1170）改成现在时的条件、日期作依据：「4. No Mini Program version, release or trial, is in users' hands when the switch is turned on (the release owner confirmed this on 2026-12-11, DECISIONS D-63; confirm it again on the day). Before a Mini Program version reaches users, decide again how versions from before P4.6 are handled.」（依据同第 4 项 ⑥ 的 Eric 12-11 事实）；:1222–1223 保留第一句「Record each database's switch time with its release.」，只把从「The new VERIFY can be」到 :1223 末尾那一句换成「`supabase/_ops/VERIFY_<Ets>_community_member_invisible.sql` can be run again with either value; it reports the switch without requiring it off.」。
       - 回复通知开关：:887–912 前提 1 末尾加一句（裁定 9）：「On a database where `<Ets>_community_member_invisible` is applied, run `supabase/_ops/VERIFY_<Ets>_community_member_invisible.sql` wherever a chain above names `VERIFY_20261122035253_community_member_events.sql`; the older file stops by design after E.」回复开关已在两库打开（第 0 项），不等 E；这句话照样要加，以后复核、或关了再开时都要用到。同一 hunk 里 :911–912 改成「Before the reply switch is first turned on, the member and reply switch notices must both read `enabled=f`; the reply notice is `community_reply_notice_switch|enabled=f`.」（开关已开，再复核时回复那半句不再成立；没有测试钉这两行）。
       - 索引表 :25–26（陈述事实，同前提 3；没有测试钉这两行）：:25 首格改成「Community P3 is released; reply notices were turned on in both databases (2026-12-12)」；:26 首格改成「Community P4.6 is released; member events are still off (only after the Community campus checks release has passed step 9 and the Community member invisible-text release has passed step 6 on both databases, and an H5 release carries the D-63 client)」；两行第二格不动。
     - c. scripts/community-release-checklist-boundary.test.mjs：
       - ① :11–13 注释改成两库应用 C+D 的记录（staging 2026-12-12T00:24:29Z、生产 01:35Z 起，ledger 见第 0 项）；`RELEASED_THROUGH = '20261207155104'`。
       - ② 新常量 `P3P4_THROUGH = '20261125004742'`，:138 那一处换用它；第一条测试其余字节不动。在 :21–23 的 MEMBER、REPLY、CAP 之后加 `const VERIFY_D = 'VERIFY_20261207155104_community_campus_manual.sql'`（④ 要用）。
       - ③ :146–186 第二条改成「已发布的 campus checks 节保留 C、D 和发送字节」：files 钉成 C、D 两个文件名，并断言 (P3P4_THROUGH, RELEASED_THROUGH] 区间的迁移恰好是这两个；（:167 的 `verified` 改按 C、D 两个文件算）:157–185 的其余断言照留；在第二条测试里另加一个断言（不新增 test()），断言第 3 项 a 那段「applied in full … Do not run it again on either database」在节里。
       - ④ 新增第三条「已发布节之后的每条迁移都在 member invisible-text 节里」：
         - pending = 晚于 RELEASED_THROUGH 的迁移（应恰好是 E）；
         - 调用 `checkRelease(source, { heading: '### Community member invisible-text release', files: pending, rechecks: [VERIFY_D, CAP, REPLY], suffix: ' (E).', hashed: true, firstErrors: [[pending[0].slice(0, 14), '20261122035253']] })`；
         - 再核：第 3 项 a「Before every run」的各行（回复开关那一行按 enabled true 写）；散文里的 `through step 6`、`a run that stops after step 3 has not finished`、`the reply switch one row with enabled true`、`The member switch is not turned on anywhere until step 6 has passed on both databases.`、结尾段第一、二句（第二句即「The order is: the change merges, …」）；失败表首列六项（按第 3 项 a 的顺序 deepEqual）；ledger 表两行；
         - `assert.doesNotMatch(prose, /each must still return one row with enabled false|Neither switch|merges only after/)`。
       - ⑤ :120–132：被接替的 VERIFY 现在只在本节的 files 里找（:124 `files.find`），E 一节只有 E，找不到 20261122035253。改成在全部迁移文件里按时间戳找，其余不变。
       - ⑥ 现在的第三条（:188–192，④ 插入后成为第四条）加两项：成员开关节含「The Community member invisible-text release has passed step 6 on both databases.」和 `VERIFY_<E>`，且前提 1 不再出现 VERIFY_20261122035253；回复开关节含 `VERIFY_<E>`。
       - ⑦ 冻结提交 e6 只在 FROZEN（:25–35）里加 E、PRECHECK_E、VERIFY_E 三个文件，各两个哈希。
       - ⑧ 第 4 项 ③ 的断言也放在这个文件（e5）。
       - 变异：RELEASED_THROUGH 退回 20261125004742，第二条和第三条都红（区间变空；pending 变成 C、D、E），e5 之后连第 4 项 ③ 那条共三条（101 变 99），其余不红；以下各只红对应那一条：E 一节漏一行复核；步骤表两行对调；成员开关前提 1 改回旧文件名；E 节写回「each must still return one row with enabled false」。
     - 完成线：清单测试在 e2 之后四条、e5 之后五条全绿（e5 记【跳过】时四条），上述变异按各自写明的条数红；runbook-safety 类边界测试全绿；最终 head 上 `git diff -U0 6eb48293 -- RUNBOOK.md | grep '^@@'` 每个 hunk 的旧行号都落在抬头列的几段之内。
  4. **FINAL 16 ⑦ 其余各条（FINAL.md:2166–2174）。**
     - ⑦1 → 第 2 项 a–d、第 3 项 b（做）；⑦3 → 第 2 项 i（不做，裁定 4，记 ⑦）；⑦4 → 第 3 项 c ①（做）。
     - ⓪ ⑦2（:17 的正则要认 `/gu`）：不需要，证据见第 2 项 h，写进 FINAL ②。
     - ① `?eventId=` 与路径式的跨来源去重归一（⑦5）：本批不做（裁定 5）。事实：
       - 去重在 api/_community-events.js:242–282：duplicateAssignments 按 normalizeEventUrl 之后的 page_url、register_url 是否相交，把不同来源的行并成一组；normalizeEventUrl（:22–37）不会把 `/detail/<cal>?eventId=<id>` 和 `/detail/<cal>/<id>` 归成一种。
       - 但 dedupeCommunityEvents、duplicateCandidates 在 6eb48293 上只有 api/_community-events.test.mjs 调用，没有生产调用方。
       - campus 行的 page_url 被约束钉成路径式（20261120122054:225），CAACI 行钉在 CAACI 站点（:213）。

       所以现在归一不改变任何线上行为。等去重函数有了调用方那一批再做：在 normalizeEventUrl 里统一成 `?eventId=`（与 api/admin/index.js:2096、communityEvents.ts:227 一致），并补测试。
     - ② 根 RUNBOOK:1042 CAACI claim_failed 一行（⑦6；FINAL 写的 :1003 是 c3b6ae6b 的行号）：做，e4。事实：
       - worker 响应只有 `community_events_sync: <outcome>`（api/background-jobs.js:274、:295）；code 只在 :290–293 送 Sentry 的那一段里。所以现文「Seen only in Sentry and the worker response」不对，和 FINAL.md:2160 记的 campus 那一行是同一个错。
       - 「the SELECT above still shows the previous run」也应写明是最后一次走到 finish 的那一次；只有 last_outcome、last_error_code 一定如此：认领在 claim_community_event_sync 里先写 last_attempt_at（20261123201501_community_event_sync.sql:17-21 的 INSERT … ON CONFLICT (source) DO UPDATE SET last_attempt_at；20261125004742 没有重定义它，只在 :18 钉了 md5），RPC 已提交但客户端超时（api/_community-events-sync.js:83–90）也报 claim_failed。

       改成（裁定 6）：`| \`claim_failed\` | Seen only in Sentry; the worker response carries the outcome (\`community_events_sync: failed\`) but no code. Like \`deadline\`, it is not written to sync_state, so last_outcome and last_error_code in the SELECT above still show the last run that reached finish (last_attempt_at may already show this attempt). Check the reviewed migrations and their VERIFY results. |`。只改这一行。
     - ③ 清单测试不管时间戳早于 RELEASED_THROUGH 的新迁移（⑦7）：做，e5（裁定 11）。事实：第一条测试只看 (20261114015420, RELEASED_THROUGH]；scripts/migration-version-boundary.test.mjs:11 冻到 20260719174928。在这两者之间新插一条更早的迁移，清单测试看不见，只有 release-migration-count-boundary 的总数会跟着变。
       做法：新增一条测试，用本文件的 migrationFiles()（只收 14 位时间戳文件名），断言其中时间戳不晚于 RELEASED_THROUGH 的恰好 101 个。101 是第 1 项 f 按命令算的；E 晚于 D，所以 E 之后仍是 101；88 个三位数旧文件不在这个集合里。
       变异：临时副本里加一个空迁移，文件名固定为 `supabase/migrations/20261001000000_e5_probe.sql`（真实 UTC 时刻、小写蛇形，晚于 20260719174928、早于 20261114015420，避开 migration-version-boundary 的冻结文件名摘要和第一条测试的区间），清单测试里只红这一条；预期之外但不算的跨文件红只有两条：release-migration-count-boundary 的总数，migration-version-boundary.test.mjs:251–266 的 manifest 全列检查。
     - ④ 根 RUNBOOK:445「Merging to `main` deploys the frontend」（⑦8）：做，e4。事实：vercel.json:5–7 是 `"git": { "deploymentEnabled": false }`，合并不发布，H5 走受监督发布。改法：
       - :445–447 改成：「Merging to `main` deploys nothing: vercel.json turns Git deployments off, and the frontend reaches users only through a supervised H5 release; no CI step applies `supabase/migrations` to production either. A PR that ships a new constant and its migration together can therefore still land *half* of itself at release time.」
       - :456–458 改成：「So, for any schema-coupled change: apply the migration to production **before** merging the frontend that depends on it, and before the H5 release that carries it. Expand first, deploy second. Both halves being in the same PR is not the problem; the order is.」
       - 这两段必须仍匹配 scripts/consent-version-deploy-order-boundary.test.mjs:136–137 的两个正则（区分大小写）：折行时「no CI step applies」和「apply the migration to production」各自留在同一行（上面的英文满足这两个正则；改完跑该测试即核）。:135 的注释改成 `// Merging deploys nothing; the migration must reach production before the H5 release. This order is what 08-06 broke.`，断言不改。
       - :471 改成「3. Only then merge, and only then ship the H5 release that carries it.」；:472 的「If you merged first」改成「If that H5 release went out first」，:472–474 其余不改。
       - Hotfix deploy 第 6 步 :1247–1248 改成「6. Merging deploys nothing (vercel.json turns Git deployments off): the fix reaches users only with the next supervised H5 release. After that release, monitor Sentry for new error patterns.」（没有测试钉这句；:529 的 P3 历史清单本来就把合并和发布分开，不改）。
       - scripts/verify-deployed-rpcs.mjs:360 的「Merging deploys the frontend only — see RUNBOOK "Schema-coupled release order".」改成「Merging deploys nothing; the frontend ships only with a supervised H5 release — see RUNBOOK "Schema-coupled release order".」；同一文件 :5 的「 * Merging a PR pushes the frontend. Nothing pushes `supabase/migrations/`, so a」改成「 * Merging deploys nothing: the frontend ships only with a supervised H5 release, and nothing pushes `supabase/migrations/`, so a」，:6 起不改（没有测试钉这两句）。
       - scripts/user-email-language-boundary.test.mjs:68 的注释改成 `  // An H5 release deploys these handlers and applies no migration, so between`，:69 开头的「the merge and the apply」改成「the release and the apply」，:69 其余不改；只改注释。
       - :449–454 那段 2026-08-06 的历史不动。
       - 同一句已不成立的话还在六处，本批都不改，记进 FINAL ⑦：README.md:206–207（:207 还把 vercel.json 写成 `{"**": false, "main": true}`）、:221「合并只推前端」（本批 README 只改 :91–92）；docs/QA_DEVICE_CHECKLIST.md:14「向 `main` 推送会触发生产部署」（不在本批可改范围）；.github/workflows/ci.yml:521–522 的注释（受 9a 约束；它不在 Eric 12-11 定不改的那几处之内，FINAL 16 ④ 第 9 条只说 :181–190、:211，改不改由下一批或 Eric 定）；api/meetup-notify.js:645–646、api/notification-digest.js:883–884 的注释（「merging to main ships this handler / these handlers」；本批不动 api/，改法同 user-email 测试 :68–69 那样只改注释）。
     - ⑤ 两个开关节开头的「> When:」（⑦9）：做，e4。条件本身不改，只让引语和前提一致；没有测试钉这两段。替换后的全文：
       - :868–870：「> When: migration `20261120100354_community_watch_save_activity` has been applied, the community P3 release has reached users, and the Community campus checks release has passed step 9 on both databases. Staging and production are switched separately.」
       - :1153–1154：「> When: `20261122035253_community_member_events` is applied, the P4.6 clients and an H5 release with the D-63 client are ready, the Community campus checks release has passed step 9 on both databases, and the Community member invisible-text release has passed step 6 on both databases. Enable staging first, then production separately.」
     - ⑥ 回复通知前提 3（RUNBOOK:916–919）：照裁定 7 改写，放进 e2（与第 3 项 b 同一提交），不随 e4 砍。事实：Eric 2026-12-11 弹窗选「没人装，直接开」，以发布负责人身份确认没有任何小程序版本（正式版或体验版）在用户手里；回复开关已据此在两库打开（第 0 项）。:916–919 改成：「3. No Mini Program version, release or trial, is in users' hands: the release owner confirmed this on 2026-12-11 (DECISIONS D-63). Before a Mini Program version reaches users, decide again how versions from before P3 are handled: an older version shows the raw key for every notice written after the switch is on.」没有测试钉前提 3 的文字。FINAL 14 第 12 条、FINAL 15 ④ 第 5 条的建议至此落地。
     - 完成线：e4、e5 各自绿；⑦1–⑦9 九条在 FINAL 里各有去向：做了的写进 FINAL ②，【跳过】或不做的写进 FINAL ⑦ 并附理由。
  5. **（材料）第一、二部分的记法：只追加。**
     - STATUS_LOG.md：原有 8856 行不动，前缀 cmp 对 d381268d。在 L673 之后追加三条（第 1 项 a 之前先写），格式照 L672：
       - L674「D-62 收尾现场（supervisor 2026-12-12 核实，OMO 照录）」：计数栏逐条照录第 0 项第一段 ①–⑥（ledger 名、run 号、dpl id、七个分支名原样）。docs_sha 写追加前的材料 HEAD。未测项写「第一条 3715 导入未做；E6 未设」。
       - L675「Eric 2026-12-11 定的（弹窗原选项）」：逐条照录第 0 项第二段 ①–④，选项文字连同「（推荐）」原样，包括支持邮箱的生效日和「其余」的五项内容。
       - L676「回复通知开关两库已开（supervisor 2026-12-12 核实，OMO 照录）」：计数栏照录两库开的时刻、开之前 VERIFY_reply_notice_switch 的结果 []、开之后「Check it」各项（1 行 enabled=true；三个 API 角色没有表权限、没有列权限；成员开关仍 false），以及前提 3 的依据（Eric 12-11「没人装，直接开」）。未测项写两条待验：
         - ① RUNBOOK.md:966–969 的三账号 app 内实测：测试账号一个发话题、一个关注、一个回复，第二个账号的通知列表出现一行、写着话题名；出现 `followed_post_reply:` 加 id 就关开关。
         - ② 下一次 digest 之后，:959–963 那条 SELECT 在两库都是 0；开关之后还没有新回复，没有样本。

         哪一项验到了，另追加一条记录，不回改 L676。

       三条都不写邮箱和路径。核对：`n=$(git show d381268d:docs/community-platform/STATUS_LOG.md | wc -c); cmp -n "$n" <(git show d381268d:docs/community-platform/STATUS_LOG.md) docs/community-platform/STATUS_LOG.md` exit 0；新增行里 `^### L674 `、`^### L675 `、`^### L676 ` 各 1 个。
     - DECISIONS.md：D-63 正文由 supervisor 插在 :3362（D-62 的完成线）之后、:3364「## 待定」之前；D-62 那一条（:2866–3362）和后面各节一字不动。OMO 不另改 DECISIONS。核对：`git diff -U0 d381268d -- docs/community-platform/DECISIONS.md | grep '^-' | grep -v '^--- '` 无输出。
     - STATUS.md（现行文件，不是只追加），只改这些位置：
       - 第 0 项的新节插在 :16 之前。
       - 第 33 条（:341）改写：成员开关的前提是根 RUNBOOK「Member events switch」的六个条件，含 C+D 第 9 步、E 第 6 步、带 D-63 客户端（e3）的受监督 H5 发布；Eric 2026-12-11 定 D-63 只做成员活动；E 已起草，各阶段状态照本批实际写。
       - 第 41 条（:350）改写成「C、D 已在两库应用（staging … ledger …；生产 … ledger …），成员开关仍关，回复开关两库已开（第 0 项）」。
       - 第 42–45 条只写 #389、#390、#391 已合并的事实，「已结」由 supervisor 标。
       - 验收表：
         - :267（P3.1–P3.8）把「回复开关两库false」替换为「回复开关两库已开（staging 2026-12-12T02:22:51Z、生产 02:23:33Z），两项待验见 L676」，这一格其余文字不动；
         - :274（P4.7 第二步）把「白名单仍[]，学校fetch/写库和撤下判断留D61」替换为「白名单 3715 已随 β 合并（#391）并发布（dpl_HznP8）；生产还没请求过学校，等 Eric 导入第一条」，这一格其余文字不动；
         - :275（P4.7 第三步）、:276（P4.7 第四步）改成 C、D 两库已应用（ledger 见第 0 项），β 已合并（#391）并发布（dpl_HznP8）；
         - :279（P4.11b）、:280（P4.10）的学校路径改成「只剩 Eric 导入第一条」；
         - :281（P4.6）末尾补「开关还等迁移 E 两库第 6 步和带 D-63 客户端（e3）的受监督 H5 发布（D-63）」。
       - 抬头 next_task_id 和本批摘要按 D-63 写。

       - 第 12 条（:309）的【】前缀里补「七条已合并分支 2026-12-12 已删（第 0 项）」，原记录不动。
       - 第 24 条（:326）把「记录文件里剩下的去留见 FINAL 16 ④ 第 10 条」改成「记录文件里剩下的，Eric 2026-12-11 定不改写，以后只写槽位名（第 0 项）」。
       - 第 29 条（:337）末尾补「dpl_HznP8 发出时没带上 E6；建议 Eric 在下一次受监督 H5 发布前设」。
       - :74「## 版本」之后、表头之前插入一行（空行隔开）：「以下版本表和「## CI」一节是第十五批（D-61）的记录，第十六批没有更新；现况以第十七批开工背景为准：生产 H5 dpl_HznP8（6eb48293，2026-12-12），main 6eb48293，两库账本都已有 C、D（第 0 项），七条已合并分支 2026-12-12 已删。」表和 CI 一节本身不改。

       :295 第 9 条仍然成立，不改。:21、:34 是逐字照录的旧背景，不改。
     - 材料 RUNBOOK.md（must，随材料第一次推送；先例是 D-62 第 8 项 g）：
       - §3 worktree 表：第 137–139 行的分支格各补「已由 supervisor squash 进 main」和第 0 项核过的 PR 号、squash 提交（#389 68d4a3b、#390 00ee773d、#391 6eb48293），项目格末尾补「D-63 起退役，只读，不再推送」；第 140 行 ~/work/confirm-main-c3b6ae6b 照第 136 行写成「已 remove」（第 1 项核 `git worktree list` 已无此目录；还在的不改这一行，记进 STATUS_LOG 交 supervisor）；第 140 行之后加两行：~/work/illini-member-invisible 写「codex/community-member-invisible-20261215（从 6eb48293 起，草稿 PR，base main）」「D-63 第 2–4 项」「umask 022 后建，目录 755；D-63 具名授权的表外分支，合并归 supervisor」；~/work/confirm-main-6eb48293 写「detached 6eb48293」「D-63 基线与对照，只跑不提交」「收尾时 `git worktree remove`，不带 --force」。
       - §12 6b（第 770 行）的分支列表在 codex/community-campus-client-20261207 之后加 codex/community-member-invisible-20261215。
       - §12 9c（第 773 行）在 D-62 那句「本例外到 FINAL 第十六批推送为止；其余迁移和 manifest.sha256 的其余各行不在例外内。」之后加：「（第十六批那句的「迁移 E」指 D 之后的下一条前向迁移；E 这个名字已由第十七批用作成员不可见类迁移，D 的缺陷今后另起新迁移。）第十七批由 DECISIONS D-63 抬头「E 的 9c 例外」另开一条具名例外，只限 <Ets>_community_member_invisible.sql（codex/community-member-invisible-20261215）、它的三份 _ops（同一时间戳的 PRECHECK_、VERIFY_、REGRESSION_）和 manifest.sha256 第 193 行，只在冻结之前；冻结以后照 9c 不再改，有缺陷只能另起迁移 F。每次修改都在 STATUS_LOG 记新旧 sha256。本例外到 FINAL 第十七批推送为止；其余迁移和 manifest.sha256 的其余各行不在例外内。」（`<Ets>` 写实际时间戳）
       - 核对：`git diff -U0 d381268d -- docs/community-platform/RUNBOOK.md | grep '^@@'` 的旧行号只落在 137–140、770、773。
       - §3 其余行和 6b 里已删分支的写法不改：它们已标「不再推送」，删除记录见 STATUS 第 12 条和 L674。
     - ENGINEERING.md:946（§13 第 13 行）：结论栏等 E 合并、两库应用以后由下一批改成「已修（E）」；本批只在处理栏补「E 已起草、已冻结（D-63），未合并、未应用；客户端在 D-63 分支随 e3 换成 Z_E（4173），同样未合并」，现状栏不动（随结论栏由下一批改）。随材料第二次推送（与 FINAL、STATUS 同一提交）；推前核 `git diff -U0 d381268d -- docs/community-platform/ENGINEERING.md | grep '^@@'` 只触及第 946 行。
     - 完成线：材料第一次推送里有 L674–L676、第 0 项背景和材料 RUNBOOK 三处，上面四条核对都通过。
  6. **提交顺序（代码分支）**：
     - e2：第 2 项 a–f；第 2 项 h 的 e2 部分（含 PG17 测试和 fixture）；第 3 项 a、b 和 c ①–⑥；第 4 项 ⑥。（c ⑦ 在 e6，c ⑧ 在 e5。）
     - e3：第 2 项 g；第 2 项 h 的 e3 部分。
     - e4：第 4 项 ②④⑤（含 consent 测试 :135 的注释、verify-deployed-rpcs.mjs:5 和 :360、user-email-language-boundary.test.mjs:68–69 的注释）。
     - e5：第 4 项 ③。
     - e6：冻结 E，只改 FROZEN。

     没有 e1（:17 不用改，见第 2 项 h）。一个提交只装写明的项，每项先过本项测试再提交。e2 提交前只要求 e2 涉及的 node 测试（含 PG17 测试）和变异通过；第 7 项 c 的 s4、s4neg、s8neg、s8neg2 和 formal 都在 e2 提交之后跑（lsql-run.sh 不收未提交的 E），失败就照 E 的 9c 例外用新提交修，再用新 label 重跑。
  7. **门禁、冻结、推送、截止和收尾**（写法照 D-62 第 9 项）。
     - a. 顺序：第 1 项先做；一次只放一个容器（同一把锁 ~/work/illini-dev-env/.containers.lock），umask 022，前后磁盘 ≥ 50 GB，门禁在后台会话里跑。
     - b. 门禁（在代码分支最终 head 上；冻结 head 另跑 install test 和 CI 边界）：全量、:699 六十轮、CI 边界命令、L-SQL formal。判法照 D-62 第 9 项 b，基线换成第 1 项 f。
       预期计数（逐文件对账，照 D-62 第 9 项 b）：TEST +8，各文件是 community-member-invisible +1（PG17 测试；e3 的客户端断言是改原断言）、community-member-events +3（e2）、community-release-checklist-boundary +2（第三条在 e2，第 4 项 ③ 那条在 e5）、app/smoke/community-member-event-writes +2（e3）。smoke（Playwright Running N）+0。按推送点：第一次（e2–e5）+8；冻结 head 不变。e5 记【跳过】时 TEST +7（community-release-checklist-boundary +1）；e4 不影响计数。
       `git diff 6eb48293 -- .github vercel.json` 为空。冻结检查：`git diff 6eb48293 -- supabase/migrations/20261112120000_community_post_topics.sql supabase/migrations/20261114015420_restricted_account_writes.sql supabase/migrations/20261120100354_community_watch_save_activity.sql supabase/migrations/20261120122054_community_events.sql supabase/migrations/20261122035253_community_member_events.sql supabase/migrations/20261123201501_community_event_sync.sql supabase/migrations/20261125004742_community_event_sync_cap.sql supabase/migrations/20261127175345_community_campus_checks.sql supabase/migrations/20261207155104_community_campus_manual.sql 'supabase/_ops/*20261127175345*' 'supabase/_ops/*20261207155104*' supabase/_ops/VERIFY_20261125004742_community_event_sync_cap.sql supabase/_ops/VERIFY_20261122035253_community_member_events.sql supabase/_ops/VERIFY_reply_notice_switch.sql .github vercel.json` 为空，并且 `head -192 supabase/migrations/manifest.sha256 | cmp - <(git show 6eb48293:supabase/migrations/manifest.sha256)` exit 0。
     - c. L-SQL：正式结论取 e2 或更晚、`git status --porcelain -- supabase scripts/fixtures` 为空的那次，所在 head 称 L 头。命令：`$EV/lsql-run.sh formal ~/work/illini-member-invisible <L 头 40 位> "1 2 3 4 5 6 7 8" $TS6 <Ets>`。要求：
       - 原版回放 files=190 replayed=190 errors=0 done=1 rc=0；controls 那次同样，且 hook_rc=0、summary 31 行全 ok=t。
       - P3/EV/MEV/SYNC/CAP/CAMPUSD 六个 TOTAL 等于 B_LSQL。回放脚本在整条链之后才跑所列时间戳的 REGRESSION，所以 MEV_TOTAL 就是 E 之后对 REGRESSION_20261122035253 的复跑。
       - `EINV_TOTAL|cases=21|pass=21|fail=0`，逐例照抄。
       - PRECHECK_E 紧挨 REPLAY <E> 之前、VERIFY_E 紧挨之后，都通过。

       钩子步骤（E 已应用后在同一容器里依次跑）：
       1. VERIFY_cap `expect=notice:community_event_sync_cap_verified`
       2. VERIFY_reply `expect=notice:community_reply_notice_switch|enabled=f`
       3. VERIFY_D `expect=notice:community_campus_manual_verified`
       4. VERIFY_E `expect=notice:community_member_events_switch|enabled=f`
       5. PRECHECK_E `expect=error:community_member_invisible_precheck_already_applied`
       6. VERIFY_20261122035253 `expect=error:community_member_events_function_body:private.community_events_member_guard():`（前缀；完整原文与第 3 项 a 接替说明那一行对照，写进 STATUS_LOG）
       7. VERIFY_E 两个负对照，改动和恢复成对写死：
          - 7.1a：用 awk 从 E 取 member_guard 那段（`-- d63:fn:community_events_member_guard:begin/end`），把四处 Z_E 换回 Z 后执行，`expect=error:community_member_events_function_body:private.community_events_member_guard():7eb7680e59995c1dc8e9d754603ed790:this migration`。
          - 7.2a：用 awk 从 E 取约束那段（`-- d63:constraint:…:begin/end`），把 Z_E 换回 Z 后执行，`expect=error:community_member_events_constraint:`。
          - 7.1b、7.2b：用 awk 从 E 文件按标记取原段执行恢复，然后 VERIFY_E `expect=notice:community_member_events_switch|enabled=f`。
       8. REGRESSION_E 变异轮（每个变异单独一次 psql，跑完 REGRESSION_E 立即用 awk 从 E 文件按标记恢复）：
          - 8.01–8.15：两个函数里的 Z_E 去掉第 2 项 b 所列第 k 个新增段，每轮只去这一段。去掉的类在钩子里写成字面量，码位数核为 4173 减该段大小。期望 `cases:new-<该段首码位>,new-split-wording`（排序后）。四轮要拆含旧码位的项，逐字写死：8.05（180B–180D）把 `\u180B-\u180F` 换成 `\u180E-\u180F`，4170；8.06（180F）换成 `\u180B-\u180E`，4172；8.07（2065）把 `\u2060-\u206F` 换成 `\u2060-\u2064\u2066-\u206F`，4172；8.08（206A–206F）换成 `\u2060-\u2069`，4167。
          - 8.16：约束里的 Z_E 去掉 E0000–E0FFF，期望 `cases:constraint-direct`。
          - 8.17：两个函数的 Z_E 加上 U+180A，期望 `cases:neighbours-kept`。
          - 8.18：两个函数的 W 去掉 U+FEFF，期望 `cases:feff-is-space`。
          - 8.19：两个函数的 Z_E 去掉 U+00AD，期望 `cases:old-21`。
          - 最后 8.z1 `expect=cases:`（空），8.z2 VERIFY_E notice。

          第 ⑥ 例 `non-member-rows` 没有变异轮：约束是 `source_type <> 'member' OR …`，守卫只管 member 行，这一例由 VERIFY_E 的约束正文和函数 md5 兜底。STATUS_LOG 写明。
       正式前对照（照 D-62 第 9 项 c，名字换成本钩子的步号）：
       - s4：在工作区 E 的 `COMMIT;` 之前临时加 `ALTER FUNCTION public.admin_execute_mutation(text,uuid,text,text,jsonb) SET statement_timeout = '5s';`。TS 列表只用 `$TS6`，不列 `<Ets>`：列了的话回放在 REPLAY <E> 之后立刻跑 VERIFY_E，它在 :37 那一行报 function_attributes，controls 总判定必败（D-62 的 s8 能过，是因为被测的 VERIFY 在 D 之前跑）。不列时 E 照样回放，钩子第 4 步照样看到改过的属性。命令：
         `sed "s/^EXPECT_4=.*/EXPECT_4='error:community_member_events_function_attributes:public.admin_execute_mutation(text,uuid,text,text,jsonb):'/" $EV/lsql-after-replay.sh > $EV/lsql-after-replay-s4.sh`
         `LSQL_ALLOW_DIRTY=1 SKIP_PLAIN=1 HOOK_FILE=$EV/lsql-after-replay-s4.sh $EV/lsql-run.sh s4 ~/work/illini-member-invisible "$(git -C ~/work/illini-member-invisible rev-parse HEAD)" "4" $TS6`
         必须 hook_rc=0、总判定通过。
       - s4neg：`sed "s/^EXPECT_4=.*/EXPECT_4='error:community_member_events_function_attributez:'/" $EV/lsql-after-replay.sh > $EV/lsql-after-replay-s4neg.sh`，同一条命令换 label s4neg、`HOOK_FILE=$EV/lsql-after-replay-s4neg.sh`，必须 hook_rc=1、恰好 STEP 4 ok=f。
       - 恢复 E，核 sha256。
       - s8neg（工作区已恢复，不带 LSQL_ALLOW_DIRTY）：
         `sed "s/^EXPECT_8_01=.*/EXPECT_8_01='cases:new-034F'/" $EV/lsql-after-replay.sh > $EV/lsql-after-replay-s8neg.sh`
         `SKIP_PLAIN=1 HOOK_FILE=$EV/lsql-after-replay-s8neg.sh $EV/lsql-run.sh s8neg ~/work/illini-member-invisible "$(git -C ~/work/illini-member-invisible rev-parse HEAD)" "8" $TS6 <Ets>`
         必须 hook_rc=1、恰好 STEP 8.01 ok=f。
       - s8neg2：同上，`EXPECT_8_01='cases:'`，副本和 label 都叫 s8neg2（`$EV/lsql-after-replay-s8neg2.sh`），必须 hook_rc=1、恰好 STEP 8.01 ok=f。

       四个副本各核与主钩子恰好差一行。其余（只跟主钩子 sha256 走、-<n> 重跑、s4 的那一种不符）照 D-62 第 9 项 c。STOP-14 判法照 D-62，ok=f 只许出现在 7.1a、7.2a、8.01–8.19。
     - d. 冻结时点照 D-62 第 9 项 c：本项全部按期望，且同一 head 上 install test 和 CI 边界都通过。e6 只在最后一次推送的 head（第一次推送；用了修 CI 推送就是它）的 PR CI 跑完、除与 E 无关的失败外全绿之后才提交；在那之前 E 仍在 9c 例外里。「与 E 无关」只认三种：① 同一 job 的同一条测试在第 1 项的 confirm-main 基线（B_*）上也失败；② job 在仓库代码运行之前就失败（runner、setup）；③ 只限「Smoke (public page sweep)」（PR run 打的是 staging，B_* 打的是桩地址）：同一个 spec 在树等于 6eb48293 的最近一次 main schedule 或 push run 上也失败，用 `gh run view <id> --log-failed` 核（push run 48913923794 全绿，只作参照）。main 的 run 打的是生产，所以只在 staging 上失败的不算这一种，照其余红处理。另外，在 B_* 上通过、在 PR CI 失败的，同一 head 允许对失败的 job 重跑一次（`gh run rerun <run id> --failed`，不算推送；token 没有这个权限就按其余红处理）；重跑通过的按偶发记，视同无关。job 名、run 号和证据都写进 STATUS_LOG。其余红的不提交 e6：修 CI 推送还没用就用它修，用过了就停下交 supervisor。e6 只改 FROZEN。把「<E> 冻结」、冻结 head，以及 E、PRECHECK_E、VERIFY_E、REGRESSION_E 四个 sha256 写进材料 STATUS_LOG。冻结记录随 FINAL 推送，即 D-62 的反序（裁定 13）。
     - e. 推送。规则照 D-62 第 9 项 d 原文，逐条适用：
       - 每次推送、开 PR、改正文之前都照 17d 扫描，推后核 ls-remote；干扫不算推送。
       - 新增文字里不出现基准树没有的 `<数字>@<域名>` 字面量，也不拼造。
       - 每次代码推送之前，先 `git fetch origin`，照抬头 main 前进那一款判；核工作区 0 行、b 的 `.github vercel.json` 检查和冻结检查；在要推的 head 上跑 b 的全部门禁。冻结推送（e6）跑 install test、CI 边界和 b 的两项检查，加 `git diff <L 头> HEAD -- supabase scripts/fixtures` 为空。

       次数上限（裁定 14）：
       - 代码分支 ≤ 3 + 草稿 PR 1：
         - 第一次在 e2–e5 中没记【跳过】的各项都过最终门禁之后（都在：e2–e5，TEST +8；e4 记【跳过】：e2、e3、e5，+8；e5 记【跳过】：e2–e4，+7；两项都记：e2、e3，+7），开 PR，标题 `feat(community): member events drop every default-ignorable code point (migration E); nothing turns on`；
         - 修 CI 推送：只用于修 PR CI，可以不用；
         - 冻结推送：冻结 e6 之后，是最后一次代码推送（没用修 CI 推送时是第二次，用了是第三次）。它的 PR CI 照第 7 项 d 的三种「与 E 无关」和同一 head 重跑一次的规则判：都属无关的，写进 STATUS_LOG 和 FINAL，然后做材料第二次推送；有其余红的，不做材料第二次推送，停下交 supervisor（E 已冻结，有缺陷只能另起迁移 F）。
       - 材料 ≤ 3：
         - 第一次在第 1 项之后：第 0 项背景、L674–L676、第 1 项的记录、第 5 项的材料 RUNBOOK 三处；
         - 第二次在冻结推送和它的 PR CI 有结论之后：FINAL 第十七批、STATUS 和 ENGINEERING.md:946 同一提交，含 E 的冻结记录；推前用最终 head 复核 FINAL 里所有 file:line；
         - 第三次：收尾 STATUS_LOG。

       要再多的，停下等 supervisor。PR 正文用英文，写做了什么、测了什么、不做什么：E 没有应用到任何托管库，REGRESSION_E 只在 tony-ws 的 L-SQL 上跑过，两个开关的状态如第 0 项，合并不发布；E 的发布节由 supervisor 写执行脚本并逐库执行（staging 先、生产后）。正文不写路径、账号、邮箱、核查发现。PR 不转 ready、不改 base、不合并。
     - f. 合并和发布顺序（supervisor 和 Eric 做，OMO 只写进 FINAL ④）：
       ① PR CI 全绿，或只剩第 7 项 d 认定为与 E 无关、并已写进 STATUS_LOG 的失败，由 supervisor squash。合并前 supervisor 先看树等于 6eb48293 的最近一次 main schedule run 里 Boundary regressions 的依赖审计那一步：本 PR 不动依赖文件，PR run 不跑它，main push 会跑；红了先单独处理，再合并。
       ② squash 之后的 main push run 七个 job 全绿（含 Production release readiness），run 号由 supervisor 记；不绿就不发 H5，supervisor 处理。
       ③ supervisor 照 E 的发布节逐库执行（执行脚本由 supervisor 写和跑，裁定 15）；staging 先、生产后，起点由 ledger 决定，终点第 6 步。
       ④ 客户端随下一次受监督 H5 发布；成员开关关着，先后不影响用户。
       ⑤ 两库第 6 步都过、带 e3 客户端的 H5 已发布（成员开关前提 3）、其余前提都满足以后，成员开关才可考虑。

       E 只须在成员开关之前完成，不挡第一条 3715 导入，也不挡回复开关（已开）。
     - g. 截止（裁定 14：下发后 48 小时、72 小时）：
       - 软截止 2026-12-17 21:00 CT：还没进最终门禁的，按顺序记【跳过】：e4（第 4 项 ②④⑤，裁定 6）→ e5（第 4 项 ③，裁定 11）。不砍：第 1 项、E 和三份 _ops、e2、e3、发布节和开关前提（含第 4 项 ⑥）、清单测试里 RELEASED_THROUGH 的改写、冻结。按子项算，已提交的算做完、保留；没提交的收进永不推送的 wip 分支，做法照 D-61 第 10 项 e。
       - 硬截止 2026-12-18 21:00 CT：照 D-61 第 10 项 e 那一款。任一项记了【跳过】，FINAL（②、④、⑦）和 STATUS 里引用它的句子同批改成「未做（【跳过】，原因）」；e4 记【跳过】时 ⑦6、⑦8、⑦9 和 e4 的附带改动进 FINAL ⑦，e5 记【跳过】时 ⑦7 进 FINAL ⑦。
     - h. 收尾：
       - create_goal 设目标：范围第 0–7 项，完成线是 FINAL「第十七批（D-63）」和 STATUS 同一提交推送。建一个 3600 秒的续跑提醒（先 list，只留一个）。
       - 推送之后结束目标、取消提醒，`git -C ~/work/illini worktree remove ~/work/confirm-main-6eb48293`（不带 --force），追加一条 STATUS_LOG，照 17d 扫描后推送（材料第三次），停下，不接 BACKLOG。
       - 仓库是公开的：核查清单原文、邮箱、口令、凭据、带密钥的 URL、人名（Eric 作为发布负责人照先例可写）、生产项目 ref、以家目录开头的绝对路径和执行脚本路径不进仓库、提交说明、PR 正文、评论、FINAL、STATUS、STATUS_LOG。
       - FINAL 八节的格式照 D-62 第 9 项 f，内容按本批写：
         - ② 末尾加一句：FINAL 16 ⑧ 第 25、26 条撤回路径里的「迁移 E」指当时的下一条前向迁移，不是本批的成员不可见类迁移 E；那两条若要撤回，另起新迁移。
         - ④ 写第 7 项 f 的顺序，另起「【supervisor 做】」一行。然后写一段「FINAL 第十六批 ④ 其余条目的去向」：
           - 已结：第 1 条（12-12 两库九步；β PR run 48907493659 的探针成功和学校五项 401、401、401、200、404 在放行生产之前已核）；第 2 条（受监督 H5 发布 dpl_HznP8，2026-12-12 02:15Z）；第 4 条（「我自己看（推荐）」，12-12 起生效；下架时的删库 SQL 流程不变）；第 6 条（「只做成员活动，OMO 先起草（推荐）」）；第 7 条（七条分支已删）；第 8 条（SIWC 槽位暂留，85% 不变）；第 9 条（ci.yml 不改）；第 10 条（不改写，以后只写槽位名）。
           - 部分结：第 5 条——回复开关已开，两项待验（L676；开关之后还没有新回复，digest 那项没有样本）；成员开关等 E 和前提 6；E6 未设，dpl_HznP8 发出时没带上，建议 Eric 在下一次受监督 H5 发布前设；E8、D-28 照原建议。
           - 仍等 Eric：第 3 条（第一条 3715 导入，P4.11b；建议照 FINAL 16 ④ 第 3 条不变：挑对公众开放的讲座或 workshop，导入后核第 11 行和回链；E 不挡它，见第 7 项 f）。
           - 【supervisor 做】三条 D-62 分支已合并（#389 68d4a3b、#390 00ee773d、#391 6eb48293）：codex/community-b15-followups-20261207、codex/community-campus-import-20261207、codex/community-campus-client-20261207，照 FINAL 16 ④ 第 7 条的核对（tip 等于已合并 PR 的 head，`gh pr list --state open --json headRefName,baseRefName` 没有 PR 用它们）之后删。
           - 第 11 条（private-chat-media.spec.ts:101）：照原建议继续观察，再超时再查，转记 ⑦；第 12 条（minimatch）：只是记录的事实，无需处理，不转记。
         - ⑥ 未测项必写：
           - 客户端正则 `u` 标志在微信小程序运行时没有实测，只有 CI 的 Build mp-weixin 编译（裁定 12）；
           - E 没有应用到任何托管库；
           - REGRESSION_E 只在 tony-ws 的 L-SQL 上验证，CI 的 PG17 测试不跑它；
           - 回复开关的两项待验（L676）；
           - 第一条 3715 导入未做，生产没请求过学校；
           - `/detail/<cal>/<id>` 路径式仍未验证；
           - 存储的地点去掉 Z_E 之后的显示（表情、地区旗）没有做渲染检查；
           - PR CI 没跑依赖审计（本 PR 不动依赖文件）。

           FINAL 16 ⑥ 第 2 条「C、D 没有应用」写明已由第 0 项关闭；其余 FINAL 16 ⑥ 各条，仍成立的照抄，不成立的写明由什么关掉。
         - ⑦ 下一批写：话题、评论、商品的 Default_Ignorable（Eric 12-11 定另起一批；现在钉着审核归一化用的另一套类，和成员活动的 Z、Z_E 不是同一个，位置按最终 head 复核：app/src/utils/contentSafety.ts:78，supabase/migrations/089_moderation_nfkc_normalize.sql:35、20260818162716_latin_contact_keywords_need_word_boundaries.sql:59、20260903060000_allow_contact_info_and_layer_ad_detection.sql:143，scripts/moderation-contact-and-ad-policy.test.mjs:235、:263；另有更窄的 `[\u200B-\u200F\uFEFF]`：024_content_moderation.sql:26、api/auth/wechat-login.js:388）；campus_check_idx；`?eventId=` 归一；同样写着「合并即发布」的过时文字 README.md:206–207、:221，docs/QA_DEVICE_CHECKLIST.md:14，ci.yml:521–522（受 9a 本批不改，不在 Eric 12-11 定不改的范围内）、api/meetup-notify.js:645–646、api/notification-digest.js:883–884；ENGINEERING §13 第 13 行的结论栏；FINAL 16 ④ 第 11 条；回复开关若再关掉：先改根 RUNBOOK E 节 Before every run 的回复开关那一行（裁定 16），再跑 E 的发布节；E 两库第 6 步通过以后：根 RUNBOOK E 节加已发布句、RELEASED_THROUGH 提到 <Ets>、清单测试相应改写。
         - ⑧ 至少写两条，每条写选了什么、理由、怎么撤回：
           - 冻结记录随 FINAL、晚于代码推送公开（裁定 13；撤回：下一批起材料推送预算加一次，冻结记录先推）；
           - 接受客户端正则的 `u` 标志（裁定 12；撤回：改回不带 `u` 的 BMP 写法，平面外码位只靠服务端）；
           - E 之后地点仍存去掉 Z_E 之后的值：变体选择符 U+FE00–U+FE0F、标签字符 U+E0020–U+E007F（地区旗）和韩文填充符也会从存储的地点里删掉，部分表情和地区旗显示会变（理由：沿用 D-58 的「存 S 之后的值」；撤回：前向迁移改成只在判断时去 Z_E）。
     - 完成线：代码分支和材料分支都按 e 推送并核过远端；FINAL 第十七批和 STATUS 同一提交；十六进制核对照 D-61 第 10 项 g 通过（名单取 E 冻结 head 的 manifest 第一列；FINAL 和 PR 正文只写前 8 位）；目标结束、提醒取消。仍开着：E 的两库发布、客户端 H5 发布、成员开关、回复开关的两项待验（L676）、第一条 3715 导入、E6。
- **D-64 第十八批：前向迁移 F——话题、评论、商品的可见文本边界与 scoped 审核；FINAL 17 ⑦ 其余各条**（2026-12-16 CT，supervisor 按 D-43 定并写入）：依据是发布负责人 2026-12-11 弹窗和 2026-12-15 起「不需要他本人的事由 supervisor 定」，选项原文见第 0 项。
  - **性质**：本条已并入 supervisor 对 r0 的 12 项裁定（下称「裁定 n」）和评审意见；OMO 照此逐条执行。用户可见的取舍由 supervisor 代发布负责人定，记进 FINAL ⑧。合并、托管库和发布仍等发布负责人。
  - **基准**：代码 main = `6eb48293d1ae72cddf332adbc696cbeba9e7a15d`；E 冻结 head = `61ab1d99b42faecbb3ba5c6728437b784822c5b3`（PR #392，叠在 main 上）；材料 codex/community-plan-v5 = `43b008ea5251f707033efb468a3afd74a1a6f994`。**行号规则**：E 的 diff（`git diff --stat 6eb48293 61ab1d99`，17 个文件：README.md、RUNBOOK.md、app/smoke/community-member-event-writes.test.mjs、app/src/utils/communityEvents.ts、scripts/community-member-events.test.mjs、scripts/community-member-invisible.test.mjs、scripts/community-release-checklist-boundary.test.mjs、scripts/consent-version-deploy-order-boundary.test.mjs、scripts/fixtures/community-member-events-database.mjs、scripts/release-migration-count-boundary.test.mjs、scripts/user-email-language-boundary.test.mjs、scripts/verify-deployed-rpcs.mjs、E 与三份 _ops、manifest.sha256）碰过的文件，行号一律指 @61ab1d99；其余文件两个提交逐字相同，写 @6eb48293 的行号在 61ab1d99 上同样成立。材料行号指 @43b008ea。
  - **T0**（supervisor 下发时已填；第 1 项开工前核）：T0 = `2026-12-16T14:00Z`（2026-12-16 08:00 CT）；软截止 = `2026-12-18T14:00Z`（2026-12-18 08:00 CT）；硬截止 = `2026-12-19T14:00Z`（2026-12-19 08:00 CT）。
  - **记号**：E = `20261216021530_community_member_invisible.sql`；`<Fts>` = F 的 UTC 时间戳（第 1 项 e 生成一次，晚于 20261216021530）；`<F>` = `<Fts>_community_public_content_invisible.sql`；PRECHECK_F、VERIFY_F、REGRESSION_F 是同一词干的三份 _ops；VERIFY_E、VERIFY_D、VERIFY_cap、VERIFY_reply 分别是 VERIFY_20261216021530_community_member_invisible.sql、VERIFY_20261207155104_community_campus_manual.sql、VERIFY_20261125004742_community_event_sync_cap.sql、VERIFY_reply_notice_switch.sql；Z_E = E 的不可见类（4173 个码位，即 Unicode 18.0.0 Default_Ignorable_Code_Point 去掉 U+FEFF）；W = E 的空白类（26 个，含 U+FEFF）；Q(s) = s 去掉 Z_E 后的判断副本；V(s) = Q(s) 再去掉 W，V 为空即「没有可见内容」；`$EV` = ~/work/evidence/D64；`$RC`、`$LSQL`、`$TS6` 同 D-63 抬头；`$TS7` = `$TS6 20261216021530`。
  - **「可见」的界限**：只表示去掉 Z_E 和 W 后还剩码位，不等于字体实际画出字形，也不是 grapheme 计数。V 不做 NFKC、不删标点、不写回。
  - **裁定**（supervisor 2026-12-16 定；正文写「裁定 n」即指这里）：
    1. 存储照现有入口原样（入口已有的 trim 照旧），只在判断副本里去 Z_E（Q 送审核，V 判可见）；不对存储值新增删字符、NFKC 或表情改写。代发布负责人定（FINAL ⑧）。
    2. 必填字段 V 为空即拒：话题标题、话题正文、无标题旧动态的正文（`posts.content`，**恰好单个 ASCII 空格除外**）、评论正文、商品标题。商品描述仍可选（null 或空串可以）；非空但全是 Z_E/W 的描述放行，照常走 scoped 审核。恰好 `' '` 仍是旧媒体占位；Z_E-only 输入永不转成占位。所以「全是 Z_E/W 的说明文字配图片或挂商品」的无标题动态也被拒。占位缺口要靠原子发布契约才能补，本批不做，记 FINAL ⑦。代发布负责人定（FINAL ⑧）。
    3. 原始容量上限（char_length、octet_length、客户端已有上限）不变，仍量原串；F 只加可见性检查。已有 min/max、UTF-16 与码点的差异作为已知限制保留。
    4. 范围：三类内容及其 i18n 值，覆盖第 2 项 b 末「写入路径清单」列的全部写入路径（authenticated 直写、成员活动 RPC 的话题标题和正文、管理员讨论话题、两个翻译 finisher），全部经由现有 authoritative 边界。只对目标字段把 Q 送进现有审核；全局 normalize、content_moderation_check、`private.assert_moderated_text(text,text)` 不改；数据库不加禁止全部链接的规则。comments.content_i18n 照 posts、items 加逐值检查，条件是正文用测试写明评论 finisher 在检查拒绝时停在什么状态（不得循环重试、不得卡住 lease）。按第 2 项 b ⑦⑧ 的写法，该条件成立。代发布负责人定（FINAL ⑧）。
    5. 已有行无需治理（两库计数全为 0，见第 0 项）；F 不对内容表做任何 DML。
    6. F 的分支在 E 冻结 head 61ab1d99 上新建（不 rebase、不 cherry-pick E），名为 `codex/community-public-content-invisible-<开工日 YYYYMMDD>`。开一个草稿 PR，base main；标题写明叠在 #392 上、须在它之后合并；正文写明 diff 里含 #392 的文件、只能在 #392 之后按 supervisor 指定的方式合并（句子见第 8 项 e）。合并归 supervisor（第 8 项 f ①）：先 squash #392；再在临时 worktree 里把 main 以 `-s ours` 合进 F 的冻结 head（只在 main 恰好是 6eb48293 加 #392 那一个 squash 提交、树等于 61ab1d99 的树时做），核结果树等于 F 冻结树，不加 --force 推上去，等这个 head 的 PR CI，再 squash F。理由：main 要求线性历史，#392 不能用 merge commit；#392 squash 之后，F 与 main 在 README.md:91、release-migration-count-boundary.test.mjs:37 和 manifest.sha256 末尾三方冲突（r3、r4 评审实测）。这一步是 supervisor 的操作，不算 OMO 的推送，不改 F 的冻结树；「squash 后 F 干净合入」不写进公开文字。OMO 永不 rebase、force push、merge main、改 base 或碰 #392。F 冻结前 E 的分支或 main 若有变动，OMO 停下报告。行号、manifest 第 194 行、README 总数都在 E 树上取。
    7. 命名照下文；发布七步为 1 PRECHECK_F、2 APPLY F、3 VERIFY_F、4 VERIFY_E、5 VERIFY_D、6 VERIFY_cap、7 VERIFY_reply。F 在某库上只在该库 E 节第 6 步通过之后跑，staging 先、生产后。【硬】F 不重定义、不删除、不改授权 VERIFY_E/D/cap/reply 钉住的任何对象，posts、post_comments、items 上不增删触发器；做不到就停下报告，本批不写接替 VERIFY。#392 评审的教训：每条「Before every run」以「otherwise stop」结尾；Expected NOTICE 与本节要求的开关状态一致（回复开、成员关）；REGRESSION_F 只打一种固定的逐例行；每个细节探针都能区分（对变异对象必红）；F 里多出的 DML 或 GRANT 有测试抓。F 的执行脚本由 supervisor 写和跑。
    8. `.github/`、vercel.json 零 diff；ci.yml:521–522 本批不改（「ci.yml 的过时注释不改」按宽义读），留在 FINAL ⑦。其余 ⑦4 各处照第 5 项 c 改，单独一个提交，软截止最先砍。
    9. campus_check_idx、`?eventId=` 本批不做，两条 FINAL ⑦ 连同触发条件保留。
    10. ⑦5、⑦8 只在 supervisor 交来两库 E 第 6 步通过的书面回执后才做；预计记【条件未到，跳过】。没有回执时，清单测试也必须支持 E、F 两个待发布节。
    11. 预算：代码 ≤ 3 次推送 + 草稿 PR 1 次；材料 ≤ 3 次推送。软截止 T0 + 48 h，硬截止 T0 + 72 h（T0 = 下发时刻，具体时刻见抬头「T0」一行）。软截止砍序：先 ⑦4 文档提交 f3，再条件提交 f4。核心不砍。
    12. 不继承 D-63 的「变异修两轮仍不符照常冻结」例外：任何真实的边界、PRECHECK、回放、写入或存储保真失败都挡冻结，交 supervisor。
  - **改已有断言、钉值或测试辅助，只限下面这些**（不算 STOP-14 的删断言）：
    - README.md:91–92：:91「仓库当前共有 190 个」改成 191；:92 在 E 那一项（`20261216021530`）之后、「以及」之前，照 E 那一项的写法加「1 条 2026-12 话题、评论、商品不可见文本候选（`<Fts>`，尚未应用）」。scripts/release-migration-count-boundary.test.mjs:37 `assert.equal(sqlCount, 190)` 改成 191。三处与 F 同一提交（ENGINEERING §5.0 第 1 条）。
    - scripts/community-release-checklist-boundary.test.mjs：照第 4 项 b 改（含 ⑤ 成员开关条件 7 那一行断言）；f4 做时另照第 5 项 e 改（加 `CAMPUS_THROUGH` 并让 :155 用它、RELEASED_THROUGH、101 那条按树重算、E 那条改成已发布节、F 那条的 pending）；其余字节不改。
    - app/smoke/community-member-event-writes.test.mjs:47：只改成 `assert.deepEqual(state.checks, [{ text: title, options: { kind: 'post', judgeCopy: true } }, { text: content, options: { kind: 'post', judgeCopy: true } }, { text: location, options: { kind: 'post' } }])`（第 3 项 c），其余字节不改。
    - app/smoke/contact-info-is-allowed.test.mjs:30–49 和 app/smoke/moderation-availability-boundary.test.mjs:23–36 两个加载器：各只加一步，用从 communityEvents.ts 逐字取的三行（`EVENT_SPACE`、`EVENT_INVISIBLE` 两个 `export const` 行和写成一行的 `hasVisibleText`，第 3 项 a）代替 contentSafety.ts 顶部那一行 `import { EVENT_INVISIBLE, hasVisibleText } from './communityEvents'`：三行去掉行首 `export `，正则字面量连同 `/gu`、`/g` 标志原样带过来（不用 community-member-invisible.test.mjs:61 的正则重建，它只取方括号、不取标志）。contact-info 那份的切片本来不含 import 行，三行接在切片前面，并把 `(value: string): boolean` 换成 `(value)`；moderation-availability 那份在已有的 `.replace` 之后加一个 `.replace`，把那一行 import 换成这三行。断言都不改。
    - app/smoke/error-copy-boundary.test.mjs：只追加第 3 项 e 的映射用例，已有断言不改。
    - scripts/fixtures/community-member-events-database.mjs：只在末尾追加 `MIGRATION_F`、`PRECHECK_F`、`VERIFY_F`、`REGRESSION_F` 四个导出和 `startPublicContentInvisibleDatabase()`（在 `startMemberInvisibleDatabase()` 之后只执行 F 的 ①–③，第 2 项 h）；已有导出不动。
    - f3 的附带改动：只限第 5 项 c 列的注释和文档行。
    - 下列旧定义测试照旧，不改：scripts/community-post-topics.test.mjs（只建 20261112120000、20260718230000）、scripts/street-public-english.test.mjs、scripts/listing-english.test.mjs、api/_public-content-translation.test.mjs、api/_listing-translation.test.mjs、api/_background-jobs.test.mjs、scripts/community-member-invisible.test.mjs（类仍是 communityEvents.ts:7 的同一个字面量，第 3 项 a）、scripts/moderation-contact-and-ad-policy.test.mjs（生产快照）。它们测的是历史定义，F 的行为放在新测试里。
    - 其余现有断言真因 F 翻转的，不改，记 STATUS_LOG 交 supervisor。
  - **根 RUNBOOK.md 只改**：E 节（:873–963）之后、「## Reply notice switch」（:965）之前插入 F 节（第 4 项 a）；f4 条件成立时 E 节加已发布句（第 5 项 e）；「## Member events switch」节和索引表 :26 那一行各只加 F 这一个前提（第 4 项 a 末）。其余开关节和索引表各行本批不改。
  - **材料 RUNBOOK.md 只改**：§3 worktree 表、§12 6b 分支列表、§12 9c 例外清单（第 6 项 c）。
  - **【硬】冻结**（一个字节不改）：十条冻结迁移（D-63 的九条加 E）；manifest.sha256 第 1–193 行；C、D 的六份 _ops；VERIFY_20261125004742、VERIFY_20261122035253、VERIFY_reply_notice_switch 三份复核 VERIFY；E 的三份 _ops 和清单测试 FROZEN 里已有的值；历史审核迁移 024、089、20260818162716、20260903060000；scripts/moderation-contact-and-ad-policy.test.mjs。

    「F 的 9c 例外」：F 冻结之前，可以用新提交修改 `<F>`、PRECHECK_F、VERIFY_F、REGRESSION_F 和 manifest 第 194 行；冻结之后有缺陷只能另起迁移 G。每次修改都在 STATUS_LOG 记新旧 sha256。本例外到 FINAL 第十八批推送为止。F、PRECHECK_F、VERIFY_F 冻结时进 FROZEN；REGRESSION_F 不是发送文件，它的冻结以 STATUS_LOG 记下的 sha256 为准。F 不应用到任何托管库。
  - **用号**：照 D-62 第 0 项。公开材料只写槽位名。
  - **其余规则一条都不放开**：OMO 不碰任何托管库（只读也不碰）和凭据，不合并、不转 ready、不碰 #392；calendars.illinois.edu、caaciorg.com 一律不请求；COMMUNITY_SYNC_CAMPUS_EVENTS 永远不设。新增源码和测试行只用 ASCII，码位写成转义（`\u{…}`、`\uXXXX`、`U&''` 或 `E''` 字符串），不写字面不可见字符；模型输出被安全分类器截断时，OMO 停下报告，不改写重试。公开文字不写邮箱、令牌、带密钥的 URL、人名、以家目录开头的绝对路径、生产项目 ref、执行脚本的路径或内容。

  0. **背景**。逐字照抄进 STATUS 新节「第十八批开工背景（D-64 第 0 项，逐字照录）」（放在「第十七批开工背景」之前，现有行一字不动）和 STATUS_LOG L705、L706（第一段进 L705，第二段进 L706，第 6 项 a）。照抄前用 `gh pr view 392 --json state,isDraft,headRefOid` 核 #392，对不上的另起一行写在新节末尾。
     - D-63 收尾现场（supervisor 2026-12-16 核实，OMO 照录）：
       ① PR #392（E）：草稿、OPEN、head 61ab1d99，两次 PR CI 全绿；独立评审 0 major、7 minor（教训见裁定 7）；未合并，未应用到任何托管库；合并和两库发布等发布负责人。
       ② E 的执行脚本已由 supervisor 写好、本地测过、两轮评审 0 major。
       ③ 三条 D-62 分支（codex/community-b15-followups-20261207、codex/community-campus-import-20261207、codex/community-campus-client-20261207）已删；删前核过 tip 等于已合并 PR 的 head，且没有开着的 PR 引用它们。
       ④ main 仍是 6eb48293；材料分支 43b008ea。
       ⑤ 两库只读聚合计数（2026-12-16 约 10:15Z；先核类：Z_E 4173 个码位、U+180A 不在类内、U+FEFF 归 W、content_moderation_check 为 STABLE）：话题、旧动态、评论、商品及其 i18n 值的每个字段里，含任一 Z_E 码位的值，两库都是 0 个；所以 full_ignorable_required、legacy_space、emoji_sensitive、moderation_newly_blocked 都是 0。只写这些 0 和时刻，不写行数。非 object i18n 的形状查询没有跑，F 用不到。
     - 发布负责人定的（弹窗原选项）：2026-12-11「只做成员活动，OMO 先起草（推荐）」，话题、评论、商品留到后一批，即本批；2026-12-11「全部照建议（推荐）」，含 ci.yml 的过时注释不改；自 2026-12-15 起在考试，不需要他本人的事由 supervisor 定，合并、托管库操作和发布仍等他。
     - 完成线：STATUS 新节存在，除 gh 核对另起的行以外与上面两段逐字相同。

  1. **开工对账（不推送，在其他各项之前做）。**
     - 先核抬头「T0」一行已是具体时刻，不是尖括号占位；还是占位就停下报告，不按本地开工时刻推算。
     - 唯一例外：第 6 项 a 的 L705、L706 两条在 a 之前先写；本项的 STATUS_LOG 记录从 L707 起编号。
     - a–d 照 D-63 第 1 项 a–d：omo 版本与 category 首选；把 D-64 原文逐字存为 $EV/D-64.md；monitor、子任务、残留进程、容器都是 0。另核五项：
       - ① `git -C ~/work/illini fetch origin` 之后，origin/main 以 6eb48293 开头，`git -C ~/work/illini rev-parse origin/codex/community-member-invisible-20261215` 以 61ab1d99 开头，`gh pr view 392 --json state,isDraft,headRefOid` 为 OPEN、草稿、headRefOid 以 61ab1d99 开头；任一不符就停下交 supervisor（裁定 6）。
       - ② `git -C ~/work/illini-member-invisible status --porcelain --untracked-files=all` 0 行，只记不改。
       - ③ `git -C ~/work/illini branch --list 'codex/community-public-content-invisible-*'` 为空。
       - ④ `git -C ~/work/illini worktree list` 与材料 RUNBOOK §3 表核对（STATUS_LOG 只写 ~/work/… 形式的目录名和各自 HEAD 前 8 位），并核 ~/work/confirm-main-6eb48293 已不在（L704 已 remove；第 6 项 c 以此为据）。
       - ⑤ `git -C ~/work/illini ls-tree --name-only 61ab1d99 supabase/migrations/ | grep -c '\.sql$'` 是 190，`git -C ~/work/illini show 61ab1d99:supabase/migrations/manifest.sha256 | wc -l` 是 193。
     - e. 先生成 `<Fts>`（当时的 UTC，14 位，晚于 20261216021530），写进 STATUS_LOG；第 2 项和材料第一次推送都用它，不另生成。`<开工日>` 一律是 `<Fts>` 的前 8 位（UTC 日期）。再 umask 022 建 ~/work/illini-public-content-invisible（新分支 `codex/community-public-content-invisible-<开工日>`，`git -C ~/work/illini worktree add -b <分支> ~/work/illini-public-content-invisible 61ab1d99`）和 ~/work/confirm-e-61ab1d99（`--detach 61ab1d99`）。核两者 `git rev-parse HEAD` 都等于 61ab1d99 的完整值、目录 755、组或他人可写的文件 0 个，写进 STATUS_LOG。
     - f. confirm-e 基线，各记 B_* 值：
       - 全量；marketplace-responsive.spec.ts:699 跑六十轮；CI 边界；
       - `$LSQL ~/work/confirm-e-61ab1d99 $TS7`：预计 files=190 replayed=190 errors=0 done=1 rc=0；记 P3/EV/MEV/SYNC/CAP/CAMPUSD/EINV 七个 TOTAL（EINV 应为 `EINV_TOTAL|cases=21|pass=21|fail=0`）。不符就停下交 supervisor。
     - g. 回放后钩子（规则照 D-63 第 1 项 g，这些处改成 F 的）：
       - ~/work/evidence/D63/lsql-run.sh 复制到 $EV，只改 `EV=` 那一行（D63→D64）；~/work/evidence/D63/lsql-replay-controls.sh 原样复制；两者复制前后的 sha256 写进 STATUS_LOG。任一源文件不存在就停下交 supervisor。钩子 $EV/lsql-after-replay.sh 新写。
       - 变量名写死为 30 个：`EXPECT_1` … `EXPECT_6`、`EXPECT_7_1a`、`EXPECT_7_1b`、`EXPECT_7_2a`、`EXPECT_7_2b`、`EXPECT_7_3a`、`EXPECT_7_3b`、`EXPECT_7_4a`、`EXPECT_7_4b`、`EXPECT_8_01` … `EXPECT_8_12`、`EXPECT_8_z1`、`EXPECT_8_z2`、`EXPECT_9_1`、`EXPECT_9_2`。summary 的 id 依次为 1–6、7.1a、7.1b、7.2a、7.2b、7.3a、7.3b、7.4a、7.4b、8.01–8.12、8.z1、8.z2、9.1、9.2；第 1–9 步全跑时恰好 30 行。
       - `cases:` 只在输出含 `PCINV_TOTAL|cases=24|` 时从 REGRESSION_F 的 `PCINV_CASE|<例名>|pass=<t|f>` 行解析（pass=f 的例名排序后逗号连接）；不含时记 got_of（首个 error/notice），所以中途中止的 REGRESSION_F 让 8.z1 和每个 8.0x 都 ok=f。
       - glob 只写在钩子里：`$REPO/supabase/migrations/*_community_public_content_invisible.sql`、`$REPO/supabase/_ops/{PRECHECK,VERIFY,REGRESSION}_*_community_public_content_invisible.sql`；E 的文件用完整文件名。
       - 角色：REGRESSION_F 和第 9 步的两份旧 REGRESSION 以 supabase_admin 跑（与 lsql-replay.sh 的 REGRESSION 段相同），其余以 postgres 跑。
       - 路径：lsql-run.sh 的 `EV` 没有 export，钩子在 `set -uo pipefail` 下由子 shell source，看不到 `$EV`（一引用就 unbound、hook_rc=1）。钩子开头写死 `EVD=${HOOK_OUT%/lsql/*}`（HOOK_OUT 是 `$EV/lsql/<label>/hook`，所以 EVD 就是证据目录），钩子里读写证据目录一律用 `$EVD/…`，不出现 `$EV`；label 取 `${HOOK_OUT%/hook}` 的末段。lsql-run.sh 不另改。
       - 钉值读取（step `R`，不进 summary）：钩子遇到 `R` 时以 postgres 跑 `$EVD/d64-reads.sql`（证据目录里的文件，不进仓库，不触发 lsql-run.sh 的 DIRTY），原样打印，不判 expect。d64-reads.sql 不提交（整份在一个事务里，最后 ROLLBACK；不设 READ ONLY，因为第 14 例要真实写入），打印：④–⑧ 五个函数的 md5(prosrc)、属主、prosecdef、provolatile、proconfig，以及照 VERIFY_E:72–81 算出的 API 角色 EXECUTE 集合（proacl 原文只打印备查，不作钉值）；posts、post_comments、items 各一串 `string_agg(tgname::text || ':' || tgtype::text, ',' ORDER BY tgname::text COLLATE "C")`（`NOT tgisinternal`，写法照 VERIFY_E:440–442）；第 2 项 f 第 14 例的非目标写入在 E 树上的结果（每条语句一个子事务，打印 SQLSTATE 和错误文本或 ok，最后 ROLLBACK）；第 2 项 f 第 18–20 例子例选定的英文句子，各在一个子事务里调 `private.assert_moderated_text(<句子>, <该例实际经过的 i18n 字段名，如 'post_content_i18n_en'>)`，打印 SQLSTATE 和错误文本，必须是 22023、以 `moderation_block:` 开头（不是就换句子，用 label `reads-<n>` 重跑；钩子此时还没冻结）。第 2 项 f 写定第 14 例、选定第 18–20 例的句子之后，f1 提交之前跑一次：`SKIP_PLAIN=1 $EV/lsql-run.sh reads ~/work/confirm-e-61ab1d99 "$(git -C ~/work/confirm-e-61ab1d99 rev-parse HEAD)" "R" $TS7`；输出和 d64-reads.sql 的 sha256 写进 STATUS_LOG。posts 那串必须等于 VERIFY_E:443 的字面量，否则停下。第 2 项 c–f 的 F 之前 md5、API 角色集合、三串触发器、第 14 例的钉值和第 18–20 例子例的句子都取这一次；属性和角色集合与第 2 项 d ⑥、e 写的字面量不符就停下。
       - 钩子第 1–6 步、第 9 步和 summary 在本项写完（步骤见第 8 项 c）。之后允许的改动只有两类，都只落在第 7、8 步：① 第 7、8 步的改动和恢复命令，在第 2 项 b 写出 F 之后写，可改到 m8 被接受为止（expect 不改）；② `EXPECT_8_*` 的值，照第 8 项 c 的测量轮 m8 实测填入，F 或 REGRESSION_F 在 9c 例外下改过之后重测重填。每次改动都把新 sha256 写进 STATUS_LOG，然后重跑 s7neg、s8neg、s8neg2；第 1–6 步和第 9 步字节不变，ctl-pos、ctl-neg 不重跑。第 7、8 步的每个改动命令执行后，钩子打印目标对象改动前后的值（函数的 md5(prosrc)，7.2a 的 API 角色集合、7.3a 的触发器串、7.4a 的属性串），前后相同就是钩子缺陷：修命令重测，不算真实失败。其余变量不再改。

       必红对照（confirm-e 上，E 已回放、没有 F，只跑第 1–4 步和第 9 步）：
       - ctl-pos：`SKIP_PLAIN=1 $EV/lsql-run.sh ctl-pos ~/work/confirm-e-61ab1d99 "$(git -C ~/work/confirm-e-61ab1d99 rev-parse HEAD)" "1 2 3 4 9" $TS7`，必须 hook_rc=0，summary 6 行全 ok=t；第 9 步 9.2 输出的 `REJECTED | ` 行经钩子里写死的规范化 `sed -E 's/(suspension_active:[0-9]+:)[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z/\1<ts>/'`（只把「suspended member posts a topic」那行里 now()+1 天的到期时刻换成 `<ts>`，REGRESSION_20261112120000:48–50）之后，由钩子写进 `$HOOK_OUT/9.2-rejected.txt`（每个 label 都写）。ctl-pos 跑完后，把 `$EV/lsql/ctl-pos/hook/9.2-rejected.txt` 复制成 `$EV/b-oldreg.txt`，这份就是 B_OLDREG；内容和 sha256 写进 STATUS_LOG。
       - reads0（ctl-pos 之前跑，证明 step R 能用）：`$EV/d64-reads.sql` 先只写一行 `SELECT 1;`，跑 `SKIP_PLAIN=1 $EV/lsql-run.sh reads0 ~/work/confirm-e-61ab1d99 "$(git -C ~/work/confirm-e-61ab1d99 rev-parse HEAD)" "R" $TS7`，必须 hook_rc=0，且 controls.stdout 里有这条 SELECT 的输出（`?column?` 一列、值 1）。不符就是钩子缺陷，修好后用 `reads0-<n>` 重跑（钩子此时还没冻结）。reads0 通过后，d64-reads.sql 才写成正式内容。
       - neg 副本：`sed "s/^EXPECT_2=.*/EXPECT_2='notice:community_reply_notice_switch|enabled=t'/" $EV/lsql-after-replay.sh > $EV/lsql-after-replay-neg.sh`，核 `diff … | grep -c '^[<>]'` 是 2。
       - ctl-neg：用 `HOOK_FILE=$EV/lsql-after-replay-neg.sh`、label ctl-neg 同样跑一次，必须 hook_rc=1、恰好 STEP 2 ok=f。

       其余规则（作废、`-<n>` 重跑、两轮上限）照 D-62 规则 5。两轮上限用完仍不符的，不冻结，停下交 supervisor（裁定 12）；D-62/D-63 的「照常冻结」例外不适用。
     - 完成线：a–g 各有一条 STATUS_LOG；基线数字、B_OLDREG（`$EV/b-oldreg.txt`）、reads0 和 ctl-pos 的 hook_rc=0、ctl-neg 的 hook_rc=1 都齐。

  2. **迁移 F 和三份 _ops。**
     - a. 写 F 之前照 ENGINEERING §5.0 第 5 条核对象的最新定义，**在 E 树上核**（E 树包含 origin/main 6eb48293 的全部迁移，第 5 条的两条 origin/main 命令本批改在 61ab1d99 上跑，裁定 6）：先跑 `git -C ~/work/illini log 61ab1d99 --since=2026-11-12 --format=%h -- supabase/migrations`，输出记进 STATUS_LOG，所列提交都不重定义下面五个函数（与下一条 grep 一致）；再跑 `git -C ~/work/illini-public-content-invisible grep -l -E 'FUNCTION (private\.(enforce_public_write_payload_boundary|assert_i18n_payload|validate_post_topic)|public\.(finish_public_content_translation|finish_listing_translation))\(' 61ab1d99 -- supabase/migrations`。预计恰好四行（git grep 每行带 `61ab1d99:` 前缀，下同），即 supabase/migrations/ 下的 20260718230000_authoritative_public_write_resource_boundaries.sql（:257、:664）、20260916202229_durable_listing_english.sql（:71）、20260917034051_public_content_english.sql（:85）、20261112120000_community_post_topics.sql（:38）。再核 `git -C ~/work/illini-public-content-invisible grep -n -E 'enforce_public_write_payload_boundary|assert_i18n_payload|validate_post_topic|finish_public_content_translation|finish_listing_translation|public_content_judgment|public_content_visible' 61ab1d99 -- supabase/_ops/VERIFY_20261216021530_community_member_invisible.sql supabase/_ops/VERIFY_20261207155104_community_campus_manual.sql supabase/_ops/VERIFY_20261125004742_community_event_sync_cap.sql supabase/_ops/VERIFY_reply_notice_switch.sql` 恰好输出一行，以 `61ab1d99:supabase/_ops/VERIFY_20261216021530_community_member_invisible.sql:443:` 开头（posts 触发器全集字面量里的触发器名 `validate_post_topic:23`，不是函数定义；F 不增删、不改这个触发器）；多出任何一行就停下（裁定 7 的【硬】约束）。两段输出写进 STATUS_LOG，不符就停下。
     - b. 用 `<Fts>` 建 supabase/migrations/`<F>`。结构照 E：第 1–4 行注释（F 只加判断副本，不改存储值；Z_E 与 E 同一份；不碰全局审核、私信、昵称、举报；不增删触发器、不加 GRANT、不写 DML），第 5 行 `BEGIN;`，接着 `SET LOCAL lock_timeout = '5s';`、`SET LOCAL statement_timeout = '60s';`，最后一行 `COMMIT;`；每个函数前后各一行 `-- d64:fn:<函数名>:begin`、`-- d64:fn:<函数名>:end`。正文只有下面九件，别的函数、表、索引、触发器和授权一概不碰：
       - ① `CREATE FUNCTION private.public_content_judgment(candidate text) RETURNS text`：`IMMUTABLE`、`SECURITY INVOKER`、`SET search_path = pg_catalog`；返回 `pg_catalog.regexp_replace(candidate, '<Z_E>', '', 'g')`（null 进 null 出）。`<Z_E>` 逐字用 E 的 199 字节写法：`[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]`。
       - ② `CREATE FUNCTION private.assert_public_content_visible(candidate text, field_name text) RETURNS void`：属性同 ①。candidate 为 null 时返回（是否允许 null 由原有的 assert_text_boundary 判）；否则 Q 一律调用 ① 取得（`private.public_content_judgment(candidate)`；F 里 Z_E 字面量只在 ① 出现一次），再按 W（逐字用 `[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]`）去空白，结果为空串就 `RAISE EXCEPTION 'public_write_boundary:%_invisible', field_name USING ERRCODE = '22023'`。
       - ③ `REVOKE ALL ON FUNCTION private.public_content_judgment(text), private.assert_public_content_visible(text,text) FROM PUBLIC, anon, authenticated, service_role;`（调用方都是 SECURITY DEFINER 的触发器函数，以属主身份执行）。
       - ④ `CREATE OR REPLACE FUNCTION private.assert_i18n_payload(jsonb,text,integer,integer,integer)`：正文逐字取 20260718230000:257–312，只改循环里两处：`assert_text_boundary(…)` 之后加 `IF field_name <> 'item_description_i18n' THEN PERFORM private.assert_public_content_visible(entry.value #>> '{}', field_name || '_' || entry.key); END IF;`；`assert_moderated_text` 的第一个参数换成 `private.public_content_judgment(entry.value #>> '{}')`。理由：它的调用方只有 item_title_i18n（:755–758）、item_description_i18n（:760–764）、post_content_i18n（:789–792），加上 ⑤ 新增的 comment_content_i18n，都是目标字段，Q 审核不分派；可见性只对 item_description_i18n 跳过：客户端把描述原文复制成 description_i18n 的一个值（publish/index.vue:1141、publish/edit.vue:962），裁定 2 放行的非空全 Z_E/W 描述必须连同它的 i18n 一起写得进去。属性和授权照原样。
       - ⑤ `CREATE OR REPLACE FUNCTION private.enforce_public_write_payload_boundary()`：正文逐字取 20260718230000:664–845，只改下面这些行。**每个新检查都放在该字段原有的 `assert_text_boundary` 之后，沿用原有的「`TG_OP = 'INSERT' OR NEW.<列> IS DISTINCT FROM OLD.<列>`」条件；原有的 size 码照旧先报。**
         - items.title（:729–730）：`assert_text_boundary` 之后加 `PERFORM private.assert_public_content_visible(NEW.title, 'item_title');`；`assert_moderated_text` 的第一个参数换成 `private.public_content_judgment(NEW.title)`。
         - items.description（:733–736）：不加可见性检查（裁定 2）；`assert_moderated_text` 的第一个参数换成 Q。
         - posts.content（:768–775）：在 `IF NEW.content IS DISTINCT FROM ' '` 里面，`assert_text_boundary` 之后加 `PERFORM private.assert_public_content_visible(NEW.content, 'post_content');`，`assert_moderated_text` 的第一个参数换成 Q。有无标题都一样（裁定 2）。
         - post_comments.content（:816–820）：同上，字段名 `comment_content`；在 :821 的 `END IF;` 之后、:823 `ELSIF TG_TABLE_NAME = 'reports'` 之前，与 content 那个 IF 并列另加 `IF TG_OP = 'INSERT' OR NEW.content_i18n IS DISTINCT FROM OLD.content_i18n THEN PERFORM private.assert_i18n_payload(NEW.content_i18n, 'comment_content_i18n', 8000, 32000, 65536); END IF;`。8000/32000 等于 finisher 的上限（20260917034051:110），不用原文的 1000。
         - item_location、profiles、messages、reports、ratings 各分支，以及媒体、尺寸、i18n 调用，一个字节不改。这个函数挂在七张表的 `authoritative_public_write_boundary` 触发器上（20260718230000:849–882：profiles、items、posts、messages、post_comments、reports、ratings），重定义会换掉七张表的执行体，所以非目标分支的行为由 REGRESSION_F 逐表核（第 2 项 f 第 14 例 non-target-unchanged）。属性（SECURITY DEFINER 等）照原样，不重发 :846 的 REVOKE，触发器不重建。
       - ⑥ `CREATE OR REPLACE FUNCTION private.validate_post_topic()`：正文逐字取 20261112120000:38–52，首行 `CREATE FUNCTION` 改成 `CREATE OR REPLACE FUNCTION`，原有四行（body_required、标题 `assert_text_boundary`、标题 `assert_moderated_text`）不动，在 `RETURN NEW;` 之前加：`IF TG_OP = 'INSERT' OR NEW.title IS DISTINCT FROM OLD.title THEN PERFORM private.assert_public_content_visible(NEW.title, 'post_title'); PERFORM private.assert_moderated_text(private.public_content_judgment(NEW.title), 'post_title'); END IF;`。理由：
         - 这个触发器是 `BEFORE INSERT OR UPDATE OF title, category`，原四行不分字段是否改过就跑；F 的新检查加了条件，管理员只改旧话题的分类时不会重新判旧标题（D7）。
         - 新检查排在原 size 检查之后：E 的 create_member_event 把只含 Z_E 的标题写成 `''`，REGRESSION_20261122035253 第 34、35 例（:209–214）钉的 `22023:public_write_boundary:post_title_size` 照旧（D12）。
         - posts 的触发器按名字排序，`authoritative_public_write_boundary` 先于 `validate_post_topic`；标题检查只放在 validate_post_topic 里，不放进 ⑤ 的 posts 分支。
       - ⑦ `CREATE OR REPLACE FUNCTION public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)`：正文逐字取 20260917034051:85–116，首行 `CREATE FUNCTION` 改成 `CREATE OR REPLACE FUNCTION`，属性（SECURITY INVOKER、`search_path=''`）照原样，不重发 :120–121 的 REVOKE/GRANT。只把 :112–113 那条 IF/ELSE UPDATE 包进一个子块：
         `BEGIN <原 IF/ELSE UPDATE> EXCEPTION WHEN SQLSTATE '22023' THEN IF SQLERRM LIKE 'public_write_boundary:%' OR SQLERRM LIKE 'moderation_block:%' THEN UPDATE translation_private.public_content_jobs SET lease=NULL,lease_until=NULL,last_failure='invalid_translation',available_at=now()+make_interval(secs=>least(21600,60*power(3,j.attempts)::integer)) WHERE kind=kind_in AND content_id=id_in; RETURN true; END IF; RAISE; END;`
         回写被边界拒绝时，结果是：内容行不变；任务写成 last_failure='invalid_translation'，lease 清空，按 :106–107 的同一退避推迟（第 k 次认领后推迟 60·3^k 秒，上限 6 小时）；attempts 仍由认领加一，到 6 次后 public_content_translation_status 记 failed（:118），后台任务按 api/background-jobs.js:255–256 报 Sentry。函数返回 true，所以 api/_public-content-translation.js:34–38 不抛错，background-jobs 这一轮其余各步（另一条翻译队列、聊天媒体清理、CAACI 同步、purge、积压检查）照常跑。没有无退避的重试，也不留 lease。这就是裁定 4 要的状态。
         已知小瑕疵：这一轮 worker 的 `public_translation_state` 写 `complete`（JS 不知道被拒），以 status 的 pending/failed 为准，记 FINAL ⑥。api 两个文件不改。子块里不带这两个前缀的 22023 和其他 SQLSTATE 照旧抛出；:110–111 的 `invalid_english_content`（没有 ERRCODE，即 P0001）在子块之前，不受影响。
       - ⑧ `CREATE OR REPLACE FUNCTION public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)`：正文逐字取 20260916202229:71–107，只把 :103 的 `UPDATE public.items SET title_i18n=new_title,description_i18n=new_description WHERE id=id_in;`（一条 UPDATE 同时写两个 i18n）照 ⑦ 包起来，失败分支更新 `translation_private.listing_jobs … WHERE item_id=id_in`（与 :89–90 同式）后 `RETURN true`；:105 的 DELETE 留在子块之外，被拒时不执行。理由：F 把 Q 审核和可见性加到 items 的 i18n 上以后，listing 的拒绝也更容易出现；两个 finisher 形状相同，一并处理。
       - ⑨ 不写 DROP、GRANT、ALTER TABLE、CREATE TRIGGER、INSERT/UPDATE/DELETE（⑦⑧ 函数体里本来就有的语句除外）。033_fix_trigger_security_definer.sql:165–215 的 `public.trg_moderate_posts()`、`public.trg_moderate_post_comments()`、`public.trg_moderate_items()`（触发器 moderate_*，024:79–119）不改，旧的全局审核照旧兜底。仍写这三张表的种子和夹具（app/smoke/community-topic-fixture.ts、scripts/fixtures/community-p3-database.mjs）不含 Z_E-only 文本；010 的欢迎帖 INSERT 是迁移历史，不是现行写入入口。
       - 写入路径清单（裁定 4 所指；都经 ⑤ 的 authoritative 边界，话题标题另经 ⑥）：客户端直写 usePlaza.ts:555 posts insert、:930 评论 insert、:691–707 posts.content_i18n 补写（⑤ posts/评论分支、④）；useItems.ts:634 insert、:769 update，含 publish/index.vue:307–324、publish/edit.vue:402–420 的双语补写（⑤ items 分支、④）；create_member_event RPC 的话题标题和正文（⑤ posts、⑥，第 21 例）；admin_execute_community_events 的 create_event_discussion（第 22 例）；管理端 set_post_* 和 restore_content（`public.admin_execute_community_governance`，20261120100354:1191–1231、:1138–1147，第 15 例）；两个翻译 finisher（⑦ ⑧，第 18–20 例）。计数、状态、下架/恢复和注销类写入（评论数触发器 085:288–290、20261120100354:269–275，like_count 010:234–236，favorite_count 019:38–40，浏览数 RPC 003:6，注销时商品状态 004:192、058:34，管理下架 073:53–57、075:49–57，restore_content，卖家改状态 useItems.ts:1241，`invalidate_post_english` 触发器 20260917034051:60）不碰 title/content/description/i18n；F 在 ⑤ ⑥ 加的每个检查都以 TG_OP = 'INSERT' 或该列改变为条件，所以这些写入不受影响（第 15 例）。客户端的翻译补写被 F 拒时照现有 try/catch 只 console.warn，行保留原语言的 map；listing 补写一条 UPDATE 同时写 title_i18n 和 description_i18n，任一值被拒两者都不写，记 FINAL 18 ⑦ 已知限制。rideshare 的 `listing_details` 里 origin、destination 也是公开文字，由 `private.guard_listing_details()`（20260905194646:45–58，items 上的 `guard_listing_details` 触发器）判；F 不改它，F 的商品范围只是 title、description 及其 i18n 值，这两个路线字段照旧量原串、原串送审核（第 14 例钉住），记 FINAL 18 ⑦。
     - c. 静态取 md5。照 D-63 第 2 项 a 的 prosrc-md5.mjs 写 $EV/prosrc-md5.mjs，改成按 `AS (\$[A-Za-z_]*\$)([\s\S]*?)\1` 取正文（兼容 `$$` 和 `$function$`），名单换成 ① ② ④–⑧ 七个函数。顺序：先写 b 和 f 第 14 例的语句，跑第 1 项 g 的 step R，再做本条的核对和 d ③ ⑤ ⑥、e 的字面量。先对四个旧文件跑，得 F 之前的五个值（④–⑧；① ② 是新函数，没有旧值），写进 STATUS_LOG；再对 `<F>` 跑，得 F 的值。node 测试的逐段 diff 允许 ⑥ ⑦ 首行的 `CREATE FUNCTION` → `CREATE OR REPLACE FUNCTION`。再与第 1 项 g reads 读出的实测值核对，不符就停下。F 的头注释不得含 `FUNCTION private.` 或 `FUNCTION public.` 字样。F 冻结前每改一次，下面这些在同一个修复提交里同步：manifest 第 194 行、VERIFY_F 的 md5 行、根 RUNBOOK F 节两张表、受影响的测试；STATUS_LOG 记新旧 sha256，然后用新 label 重跑第 8 项 c。
     - d. supabase/_ops/PRECHECK_F：只读，第 1–5 行照 PRECHECK_E 的写法（注释、`\set ON_ERROR_STOP on`、`BEGIN;`、`SET TRANSACTION READ ONLY;`、`SET LOCAL search_path = pg_catalog;`），最后一条可执行语句是 `ROLLBACK;`，没有 `COMMIT;`，不打印 NOTICE；scripts/database-operations-boundary.test.mjs 必须通过。检查六项：
       - ① `to_regprocedure('private.assert_public_content_visible(text,text)')` 不为 null → `community_public_content_invisible_precheck_already_applied`；
       - ② E 已应用：`private.community_events_member_guard()` 的 md5 是 E 的值（根 RUNBOOK E 节接替说明里那一个），否则 `community_public_content_invisible_precheck_missing_e`；
       - ③ ④–⑧ 五个函数按 ④ ⑤ ⑥ ⑦ ⑧ 的顺序逐个：`to_regprocedure(<签名>) IS NULL` 或 md5(prosrc) `IS DISTINCT FROM` c 算出的 F 之前的值 → `community_public_content_invisible_precheck_drift:<函数签名>`；
       - ④ posts、post_comments、items 上的 `authoritative_public_write_boundary`、posts 上的 `validate_post_topic` 都存在且启用，否则 `…_drift:<触发器名>`；
       - ⑤ 三张表的触发器全集各等于第 1 项 g reads 读出的那串（posts 那串即 VERIFY_E:443），否则 `…_drift:triggers:public.<表>`；
       - ⑥ 五个函数的属主是 postgres，API 角色 EXECUTE 集合照 VERIFY_E:72–86 的算法（aclexplode，只看 PUBLIC、anon、authenticated、service_role，不比原始 proacl）：④ ⑤ ⑥ 为 internal（'' 或 'service_role'），⑦ ⑧ 为 'service_role'（20260917034051:120–121、20260916202229:113–114），否则 `…_drift:grants:<函数签名>`。

       托管库上有仓库外的触发器、函数漂移或授权差异时在第 1 步就停，不会在 APPLY 之后才由 VERIFY_F 发现。
     - e. supabase/_ops/VERIFY_F：只读，结构同 PRECHECK_F，`ROLLBACK;` 结尾。
       - 检查依次为下面五组，报错文字照 VERIFY_E:65–85 的写法：`function_body` 为 `<前缀>:<签名>:<实际 md5>`，`function_settings` 为 `<前缀>:<签名>:<实际属主|prosecdef|provolatile|proconfig>`，`function_grants` 为 `<前缀>:<签名>:<实际集合>`，`triggers` 为 `<前缀>:public.<表>:<实际串>`，`probe` 为 `<前缀>:<探针输入>`；前缀是 `community_public_content_invisible_<检查名>`：
         - `function_body`：七个函数的 md5(prosrc) 等于 c 的 F 值；
         - `function_settings`：照 VERIFY_E:67–71 的列（属主、prosecdef、provolatile、proconfig 以 `|` 连接）逐个等于：属主都是 postgres；① ② `(false,'i','search_path=pg_catalog')`；④ `(true,'s','search_path=pg_catalog')`；⑤ ⑥ `(true,'v','search_path=pg_catalog')`；⑦ `(false,'v','search_path=""')`；⑧ `(false,'v','search_path=pg_catalog')`；
         - `function_grants`：照 VERIFY_E:72–86 的算法比 API 角色 EXECUTE 集合，不比原始 proacl：① ② 为 ''；④ ⑤ ⑥ 为 internal（'' 或 'service_role'）；⑦ ⑧ 为 'service_role'；
         - `triggers`：三张表的触发器全集等于 PRECHECK_F ⑤ 的同三串，对象写 `public.<表>`；
         - `probe`：`private.public_content_judgment(E'a\u200Db') = 'ab'`；`assert_public_content_visible` 对 `E'\u200B'`、`U&'\+0E0041'`、`E'\uFEFF'`、`E'\u3164 '` 报 `_invisible`，对 `'.'`、`U&'\+00180A'`、`'a'` 不报；对 Z_E 字面量 16 段的全部 27 个不同端点逐个调用全部报，对 U+180A、U+2070、U+FE10、U+FFA1、U+FFF9、U+1BCA4、U+1D172、U+1D17B、U+E1000 全部不报。
       - 全部通过后 `RAISE NOTICE 'community_public_content_invisible_verified'`。
     - f. supabase/_ops/REGRESSION_F：只在一次性 L-SQL 上跑，结构照 REGRESSION_E（:1–2 两行注释：never run on a hosted database；每例回滚自己的子事务；:3 `\set ON_ERROR_STOP on`；:4 `BEGIN;`；三条 SET LOCAL；最后 `ROLLBACK;`）。每例打印 `PCINV_CASE|<例名>|pass=<t|f>`，末尾打印 `PCINV_TOTAL|cases=24|pass=<n>|fail=<n>`，有失败例时 `RAISE EXCEPTION 'PCINV regression failed'`。24 例，每例都做真实的 INSERT/UPDATE/RPC：
       1. `topic-title-invisible`：标题为 `E'\u200B'`、`U&'\+0E0041'` 时报 `post_title_invisible`（作为话题标题插入，正文可见）。
       2. `topic-body-invisible`：同样的输入作为话题正文，报 `post_content_invisible`。
       3. `legacy-body-invisible`：无标题动态，正文 `E'\u200B'`，有图和无图都报 `post_content_invisible`。
       4. `legacy-space-placeholder`：恰好 `' '` 照旧能写。
       5. `comment-invisible`：报 `comment_content_invisible`。
       6. `item-title-invisible`：报 `item_title_invisible`。
       7. `item-desc-optional`：description 为 null、`''`、`E'\u200B\u200B'` 都能写；description 为 `E'\u200B\u200B'`、description_i18n 为 `jsonb_build_object('zh', E'\u200B\u200B')`（客户端发布的真实形状）也能写。
       8. `visible-ok`：每个必填字段只写 `'.'`、`U&'\+00180A'` 或一个汉字，都能写。
       9. `raw-size-kept`：原串超 char/octet 上限时，即使 Q 很短也报 `_size`；边界值能写。
       10. `emoji-preserved`：ZWJ 家庭表情、VS16 符号、标签地区旗、双区域指示符国旗写入后读回，`convert_to(…,'UTF8')` 完全相同。至少经 posts.content 写读两次（一条话题正文、一条无标题旧动态正文；8.09 只改 ⑤ 的 posts 分支，靠这两次才变红），其他字段可以另加。
       11. `split-short-word`：拉丁短词中间夹一个现有全局 normalize 不去掉的 Z_E 码位（同第 12 例，如 `U&'\+0E0041'`）时被审核拦下。
       12. `split-long-word`：拉丁长词中间夹一个现有 normalize 不去掉的 Z_E 码位（如 `'dai' || U&'\+0E0041' || 'gou'`，U+3164、U+115F、U+2065 各再一次）时被拦下（原串送审核时放行，由第 8 项 c 的 8.05 证明）。汉字词夹 Z_E 在 E 上已被 normalize 拦下（20260903060000:144），不作区分例。

       第 11、12 例在话题标题、动态正文、评论、商品标题上各写一次。
       13. `word-boundary-kept`：`'TV, Xbox'` 这类良性句子和联系方式允许政策照旧放行。
       14. `non-target-unchanged`：profiles 昵称、messages 正文、reports note、ratings comment、items.location，以及 rideshare 的 listing_details origin、destination（经 guard_listing_details）里夹 Z_E 的文字，结果与 E 树上相同（REGRESSION_F 写定时在 E 树上实测并写死）。
       15. `old-row-untouched`：先关触发器插入一行 Z_E-only 的旧话题和商品，再开触发器；改 like_count 或 status、`set_post_category`、`set_post_official`、`takedown_content`、`restore_content` 都能过，改标题或正文才报。管理动作经 `public.admin_execute_mutation` 调（api/admin/index.js:1025–1037 只是转发；实际写入在 20261120100354:1138–1147、:1191–1231），管理员身份和调用写法逐字照 REGRESSION_20261120122054（`pg_temp.mutate` :67–83、admin_tokens 种子 :138 起、:657–666 的 takedown/restore 写法）。
       16. `i18n-posts-items`：posts.content_i18n、items.title_i18n 的值为 Z_E-only 时报 `_i18n_<lang>_invisible`；items.description_i18n 的 Z_E-only 值能写（④ 只对它跳过可见性）；三者里夹 Z_E 的禁词都被拦下。
       17. `i18n-comment`：post_comments.content_i18n 同上；8000 字符以内的合法译文能写。
       18. `finisher-rejection-post`：claim → finish 传一个被边界拒绝的英文，返回 true；内容行不变；任务 last_failure='invalid_translation'、lease 为 null、available_at 已后移、attempts=1；把 attempts 推到 6 后 claim 返回 null，status 的 failed=1。子例：同一流程传一段可见、不含 CJK、但含 content_moderation_check 会拦的词的英文（句子在 E 树上由第 1 项 g 的 reads 实测，输出写进 STATUS_LOG 之后才写定本例），结果状态与上面相同（走 ⑦ 的 moderation_block 分支）。
       19. `finisher-rejection-comment`：评论版同 18（含子例）。
       20. `finisher-rejection-listing`：finish_listing_translation 版同 18（含子例，含禁词的是英文标题）。
       21. `member-rpc`：create_member_event 的标题和正文受 F 的 Q 审核；地点仍照 E 的规则；REGRESSION_20261122035253 第 34、35 例的输入仍报 `post_title_size`。
       22. `admin-discussion`：`create_event_discussion`（20261120122054:977 定义，:1184 INSERT 话题）按 token 鉴权，不按属主；管理员 token、官方账号和调用逐字照 REGRESSION_20261120122054（`pg_temp.mutate` :67–83、admin_tokens 种子 :138 起、带 official_profile_id 的成功写法照 scripts/community-events.test.mjs:494–507）；活动标题 Z_E-only 时报 `post_title_invisible`，可见时照常写入。
       23. `service-role-not-exempt`：以 service_role 写 Z_E-only 标题同样被拒。
       24. `size-code-first`：`''` 和 `'   '` 作为标题或正文时报 `_size`（不报 `_invisible`）。
     - g. supabase/migrations/manifest.sha256 第 194 行追加 F（第 1–193 行不动）；README.md:91–92、release-migration-count-boundary.test.mjs:37 照抬头那一款改，与 F 同一提交 f1。
     - h. 服务端测试（f1）：
       - 新文件 scripts/community-public-content-invisible.test.mjs：
         - 一条 node 测试读 `<F>` 正文：去掉 `--` 注释行以后，只含 b 列的九件；`CREATE OR REPLACE FUNCTION` 恰好五条、`CREATE FUNCTION` 恰好两条；没有 DROP、GRANT、CREATE TRIGGER、ALTER TABLE，也没有函数体以外的 INSERT/UPDATE/DELETE；④–⑧ 相对各自源段只差 b 写明的那些行（逐段 diff）；Z_E 字面量展开后等于 E 的集合（4173 个），这 199 字节在 F 里恰好出现一次且在 ① 段内，② 段含 `private.public_content_judgment(`。
         - 一条 PG17 测试（`{ skip: SKIP }`，写法照 scripts/community-member-invisible.test.mjs 的 PG17 那一条）。替身 schema 没有 translation_private、public.items 和 ④–⑧ 的旧定义，F 整份应用不上（⑦ ⑧ 的 DECLARE 类型在 CREATE 时解析），PRECHECK_F 的 ③ ④ ⑤ 也过不了，所以 CI 只测 F 的 ①–③：
           - 在 `startMemberInvisibleDatabase()` 上 PRECHECK_F 报错，首错写死为 `community_public_content_invisible_precheck_drift:private.assert_i18n_payload(jsonb,text,integer,integer,integer)`（替身里没有 ④–⑧，① ② 都过，③ 按顺序第一个就是 ④）；
           - `startPublicContentInvisibleDatabase()` 在 `startMemberInvisibleDatabase()` 之后只执行 `<F>` 里 ① ② 两段（按标记取）和 ③ 那一行；在它上面 VERIFY_E、VERIFY_D、VERIFY_cap、VERIFY_reply 的结果与之前相同，VERIFY_F `probe` 那组探针直接调用两个函数全部按 e 的期望，两个新函数对四个角色都没有 EXECUTE。
         - 第二条 PG17 测试（finisher 拒绝路径）：照 scripts/street-public-english.test.mjs:11–44 建库（替身 schema 加 20260916202229、20260917033744、20260917034051 及其 REGRESSION，两个 finisher 和 job 表都在），再按标记取 `<F>` 的 ⑦ ⑧ 两段、段首改成 `CREATE OR REPLACE FUNCTION` 执行（写法照该文件 :55–56）；在 posts、post_comments、items 上装测试专用的 BEFORE UPDATE 触发器，分三轮抛（都 `USING ERRCODE = '22023'`）：`'public_write_boundary:x'`、`'moderation_block:x:y'` 两轮断言第 18、19、20 例同样的状态（返回 true、内容行不变、last_failure='invalid_translation'、lease 为 null、available_at 后移）；`'other_boundary:x'` 那轮断言 finisher 抛出 SQLSTATE 22023、任务行不变（lease 仍在）。post_comments.content_i18n 由 20260917034051:3 加上，评论 finisher 在这里同样测。
       - 变异（每条新测试至少一个，写进 STATUS_LOG；同时变红的其他测试逐条写原因）：F 里多加一行 `GRANT EXECUTE ON FUNCTION private.public_content_judgment(text) TO authenticated;` → node 那条；F 正文加 `SELECT 1 FROM public.post_comments LIMIT 0;` → node 那条；F 正文在函数体之外加 `DELETE FROM public.post_comments WHERE false;` → node 那条（函数体以外的 DML；这条和加 GRANT 那条只跑 node 那条，变异后的 F 不回放）；⑤ 多改一行 messages 分支 → node 那条；Z_E 删 E0000–E0FFF 段 → node 那条和第一条 PG17（`U&'\+0E0041'` 探针）；⑦ 去掉 EXCEPTION 子块 → node 那条（逐段 diff）和第二条 PG17；⑦ 只去掉 `OR SQLERRM LIKE 'moderation_block:%'` → node 那条和第二条 PG17 的 moderation_block 那轮。PRECHECK_F 的 ① 由钩子第 6 步覆盖（去掉 ① 时报 drift，不是 already_applied）。
       - 只有本机一次性 L-SQL 能证明的（PR CI 证明不了）：F 整份应用、PRECHECK_F 通过与 already_applied、VERIFY_F 整份通过、REGRESSION_F 24 例（含评论 finisher 和触发器链上的真实拒绝）、F 之后整链复跑 MEV/EINV 等七个 TOTAL 和两份旧 REGRESSION（第 8 项 c 第 9 步）、第 8 项 c 的负对照。PR 正文和 FINAL ⑥ 都照此写，不写主机名。
     - 完成线：f1 的 node 测试和变异按期望；第 8 项 c 的 L-SQL formal 全部按期望（含第 9 步规范化后与 B_OLDREG 相同）；F 冻结。

  3. **客户端（f2，与 f1 同为核心）。**
     - a. 共享类：`app/src/utils/communityEvents.ts:7` 的 `export const EVENT_INVISIBLE = /[…]/gu`（4173 个码位）就是唯一的共享 Z_E 类，字面量不动，留在这个文件里（E 的 scripts/community-member-invisible.test.mjs:61 按字面量读它）。同一文件 `EVENT_INVISIBLE` 那一行之后加一行 `export function hasVisibleText(value: string): boolean { return value.replace(EVENT_INVISIBLE, '').replace(EVENT_SPACE, '') !== '' }`（必须写成一行，两个加载器按行取），不加新 import。两个类都带 g 标志，只许用在 `.replace` 里，不得 `.test`/`.exec`（lastIndex 会让结果交替）。所有判定可见性的地方都用这一个函数或这个类，不另写正则。直接 import 它们的只有 contentSafety.ts 和本来就 import communityEvents 的 useMemberEventWrites.ts；usePlaza.ts、useItems.ts、publish/index.vue 经 `checkContent` 的选项间接使用，communityPost.ts、publicResource.ts 不加 import（多份 app/smoke 加载器把这些文件编成 data: URL 单独加载，新的相对 import 在那里解析不了）。
     - b. `app/src/utils/contentSafety.ts`：`checkContent` 的选项加 `judgeCopy?: boolean` 和 `requireVisible?: boolean`（默认都是 false，行为不变）。`requireVisible` 为 true 时，在 min/max 之后、敏感词之前，`!hasVisibleText(s)` 就返回 `{ ok: false, category: 'invisible_only', action: 'block', reason: 'no visible text' }`，`SafetyCategory` 加 `'invisible_only'`。`judgeCopy` 为 true 时（只看 judgeCopy，与 requireVisible 无关），敏感词（:191 的 hasSensitiveWord）和 URL（:195 的 hasSuspiciousLink）改吃 Q = `s.replace(EVENT_INVISIBLE, '')`；hasSensitiveWord（:142–154）里短词分支用的 `lower`（:144，:147–148 用它匹配）改成 Q 的 `.normalize('NFKC').toLowerCase()`。`judgeCopy` 为 false 或没传时，:191、:195、:144 照原样吃原串。min/max 照旧量原串 trim 后的 `.length`（裁定 3）。文件顶部加一行 `import { EVENT_INVISIBLE, hasVisibleText } from './communityEvents'`（两个加载器按这一行替换），并核没有循环 import。checkContent 里新增的代码不带类型注解（contact-info 加载器 :47 会拒）。`normalize`、`dupKey`、`SENSITIVE_WORDS_ZH` 之前那一段不碰：frontend-account-race-regression.test.mjs:248–252 按字面切那几段。新增的类型写在 `export interface CheckOptions` 里，contact-info 加载器会把它整段删掉。remoteModerate（:226）的入参和本地去重键 dupKey（:312，用 normalize）也不改，调用方照旧传原文：F 改的是本地 checkContent 和数据库的判断，不改远端模型审核和本地去重的契约；这两条连同全局 normalize 一起记 FINAL 18 ⑦，触发条件：下一次改审核或去重边界。选项是普通的对象字段，调用方不新增 import，所以 app/smoke 里那几份只导出 checkContent/clearLocalDuplicate/isLocalDuplicate/remoteModerate 的 mock（community-post-topics、community-post-idempotency、like-count-drift、account-page-scope、restricted-account-actions 等）不受影响。直接读 contentSafety.ts 源码的只有 contact-info、moderation-availability-boundary 两个加载器（抬头例外）、frontend-account-race-regression:160、:248 的按字切片（被切的段不碰）和 response-transport-boundary:281 的文本匹配。
     - c. `judgeCopy`、`requireVisible` 的调用点（只限这些，不按 kind 推导）：
       - usePlaza.ts:497（话题标题）、:513（正文）、:902（评论），两个都带；
       - useItems.ts:585、:739（商品标题，两个都带），:588、:743（描述，只带 `judgeCopy`）；
       - publish/index.vue:1004（标题，两个都带）、:1015（描述，只带 `judgeCopy`）；
       - useMemberEventWrites.ts:108–110 只对 title、content 两项带 `judgeCopy`（地点不带；可见性 E 已判）；E 的 app/smoke/community-member-event-writes.test.mjs:47 照抬头例外改。

       publish/edit.vue 不改：它没有 checkContent 调用，标题由 useItems.updateItem:739 判。

       不带的非目标调用点，行为必须不变：useAuth.ts:793（昵称，kind 'item_title'）、useItems.ts:571、:751（listing_details，kind 'item_desc'）、私信。
     - d. 必填可见性由 c 的 `requireVisible` 实现，都在所在函数的远端审核和数据库写入之前，客户端报 `moderation_block:invisible_only`：
       - 话题标题：usePlaza.ts:497（在 :500 之前）；communityPost.ts 不改；
       - 正文：usePlaza.ts:513，trimmed 非空而不可见就拒，有无图片或商品都拒（裁定 2），不转成 `' '`；恰好 `' '` trim 后为空，不进这条；
       - 评论：usePlaza.ts:902；
       - 商品标题：useItems.ts:585、:739，publish/index.vue:1004。

       描述可选，不加。i18n：publicResource.ts 的 `assertI18nWrite` 不改：客户端写的 i18n 值是已判过的原文副本（publish/index.vue:1141、publish/edit.vue:962），描述的 i18n 照裁定 2 不判可见性（与第 2 项 b ④ 一致），其余 i18n 值由数据库判。
     - e. 报错文案：friendlyErrorMessage 把 `public_write_boundary:<字段>_invisible`（含 i18n 的 `<字段>_i18n_<lang>_invisible`）映射到 `content_required` 的文案（app/src/utils/index.ts:183），en/zh 都要。`MODERATION_MESSAGES`（app/src/utils/index.ts:164 起）加 `invisible_only`，文案与 `content_required` 相同，en/zh 都要；客户端的 `moderation_block:invisible_only` 由 :330–332 的现有查表取到。app/smoke/error-copy-boundary.test.mjs 追加这些 sentinel 的用例。F 的 RAISE 都带 `%` 且没有空格，:189–228 的句子扫描不收它们；F 送审核用的字段名都是已有的（post_title、post_content、comment_content、item_title、item_description、`<i18n 字段>_<lang>`），:340–369 不需要新文案。
     - f. 测试（新文件放在相邻的 app/smoke 目录；已有共享 harness 和 stub，如 memberWorld、community-post-topics.test.mjs:95、account-page-scope.test.mjs:143、helpers/auth-init-harness.mjs，一个字节不改）。分两类：
       - 行为测试（真实 checkContent）：新文件自带加载器，照 moderation-availability-boundary.test.mjs:23–36 用 ts.transpileModule 加载真实 contentSafety.ts，只替换 config/runtime、api/responseBody、accountScope、useSupabase 四个依赖；communityEvents 用抬头例外的三行替换，或加载真实 communityEvents.ts（连同 eventLinks、eventTime）。下面的 C2、非目标、描述例都在这里跑。
       - 接线测试（记录选项的 stub）。各来源的加载方式写死如下，不另造：
         - useMemberEventWrites：memberWorld（它已把 `{text, options}` 记进 checks）；
         - usePlaza：把 community-post-topics.test.mjs:8–12（`source`、`compile`、`topicModule`）和 :54–111（`sequence` 与 `loadPlaza`）复制进新文件，只把 :95 那条 contentSafety mock 的 `checkContent` 换成 `checkContent=(text,options)=>{(globalThis.__communityTopicTest.checks ??= []).push({ text, options });return {ok:true}}`（复制来的 sequence/loadPlaza 不建这个数组，所以在 mock 里惰性建），断言读 `globalThis.__communityTopicTest.checks`；
         - useItems：把 account-page-scope.test.mjs:8–23（`appRoot`、`source`、`moduleDataUrl`、`compiledDataUrl`）、:109–110（`accountScopeUrl` 与 `accountScope`）和 :134–160（mock 表与加载步骤）复制进新文件，只把 :143 的 `checkContent` 同样换成记录版本。:113–132 的 stub 不复制，新文件在加载前自定义 `globalThis.__accountPageTestSupabase = { auth: { getSession: async () => ({ data: { session: { user: { id: 'account-a' } } } }) }, from: () => <链> }`，`<链>` 的 select/eq/insert/update 等返回自身，终端调用（maybeSingle、single、then）一律 reject。调用前 `accountScope.transitionAccount('account-a')`（照 :164；createItem :522–531、updateItem :682–689 在第一次 checkContent 之前要求当前账号和 session.user）。输入写死：`details = { kind: 'rideshare', origin: 'Champaign', destination: 'Chicago', departure_date: '2027-01-15', departure_time: '09:30', seats: 2, price_unit: 'person', time_zone: 'America/Chicago' }`；`createItem({ title: 'Ride to Chicago', description: 'Leaving Friday morning', price: 20, category: 'rideshare', condition: 'good', location: '', images: [], listing_details: details })`；`updateItem('00000000-0000-4000-8000-000000000001', { title: 'Ride to Chicago', description: 'Leaving Friday morning', category: 'rideshare', listing_details: details })`。两次都在写入那步 reject（checks 在写入之前记下，catch 后断言）；记下的顺序恰好是 create [:571, :585, :588]、update [:739, :743, :751]，任一次少于 3 条就是 harness 错，不是 F 的结果；
         - publish/index.vue、useAuth.ts：不建模块加载器（页面 setup 脚本要 vue、uni 和整个表单状态；useAuth 唯一的 harness helpers/auth-init-harness.mjs:223–226 把 checkContent 设成 forbidden，按本项首句不改）。改用源码 AST 断言，取法照 community-member-event-writes.test.mjs:20–23（.vue 先取 `<script setup lang="ts">` 段，再 `ts.createSourceFile`）：找出文件里全部以 `checkContent` 为被调者的调用，个数写死（publish/index.vue 2 个，useAuth.ts 1 个），第二个实参必须是对象字面量；publish/index.vue 里 `kind: 'item_title'` 那个的属性恰好是 kind、judgeCopy、requireVisible，后两个都是 `true` 字面量，`kind: 'item_desc'` 那个恰好是 kind 和 `judgeCopy: true`；useAuth.ts 那个恰好只有 kind。
         - 断言：usePlaza :497/:513/:902、useItems :585/:739 记下的 options 带 `judgeCopy: true, requireVisible: true`；useItems :588/:743 只带 `judgeCopy: true`；useMemberEventWrites 的 title/content 带 judgeCopy、location 不带；useItems :571/:751 两个选项都不带；publish/index.vue、useAuth.ts 按上面的 AST 断言。
       - 本项每一行 C 测试都是具名测试；
       - 另加一例：对同一输入连续调用两次 `hasVisibleText`，结果相同；
       - 非目标（行为）：昵称（kind 'item_title'）、listing_details（kind 'item_desc'）不带选项，夹 Z_E 的禁词结果与 F 之前相同；
       - C2 平面外码位（行为）：`hasVisibleText` 和 `checkContent`（`judgeCopy`、`requireVisible`）各喂 `'\u{1D173}'`、`'\u{E0041}'`、`'\u{1BCA0}'` 单独出现（判为不可见、报 invisible_only）和夹在禁词中间（被拦）；`'\u{1BCA4}'`、`'\u{1D172}'` 单独出现判为可见；
       - 描述例（行为）：`checkContent('\u200B\u200B', { kind: 'item_desc', judgeCopy: true })` 通过（裁定 2）。描述的接线只核 options（:588/:743 只带 judgeCopy），不另设「走到写入」的接线例：stub 下 checkContent 和 assertI18nWrite 都是假的，证明不了行为；数据库一侧由 REGRESSION_F 第 7 例证明。
       - judgeCopy 单独生效（行为）：从 SENSITIVE_WORDS_EN 选一个长于 4 个字符的词，在中间夹 `\u{E0041}`；`checkContent(<它>, { kind: 'item_desc', judgeCopy: true })` 报 sensitive_word，`{ kind: 'item_desc' }`（没传选项）时通过（选不到这样的词就停下报告）；短词对照：`checkContent('\uFF4B\uFF59\uFF53', { kind: 'item_title' })`（全角 kys，昵称的调用形状）与 F 之前相同、通过，带 `judgeCopy: true` 时报 sensitive_word。
       - 变异「把每个调用点显式写的 judgeCopy/requireVisible 换成 `judgeCopy: kind === 'item_title' || kind === 'item_desc'`」（改在调用点，useAuth.ts:793 和 publish/index.vue 两处也照改，不改 checkContent 内部）：接线测试必须红（useAuth:793 的 AST 断言和 useItems:571/:751 多了 judgeCopy；usePlaza :497/:513/:902、useItems :585/:739、publish/index.vue:1004 少了 requireVisible，成员活动的 title/content 少了 judgeCopy），community-member-event-writes:47 也红（title、content 少了 judgeCopy）；
       - 变异「`EVENT_INVISIBLE` 去掉 `u` 标志」：在工作树里就地改 communityEvents.ts:7，跑 C2 各例（类在模块加载时报 SyntaxError，全红），恢复后核 sha256 等于变异前的值，写进 STATUS_LOG。
     - 完成线：f2 的测试和变异按期望；contact-info、moderation-availability-boundary、frontend-account-race、community-member-invisible、community-member-event-writes、community-event-list 都绿；app 目录下 ci.yml:123 那条 `node --test ../api/*.test.mjs ../scripts/*.test.mjs smoke/*.test.mjs` 在 f2 之后整份全绿。

  4. **F 的发布节和清单测试（f1）。**
     - a. 根 RUNBOOK.md 在 E 节之后、`## Reply notice switch` 之前插入 `### Community public-content invisible-text release`。结构逐段照 E 节（:873–963），以下各处写明：
       - 开头：`Run this sequence once for each database, staging first, then production, after the Community member invisible-text release above has passed step 6 there. One run applies F alone.` 其后从「The release owner applies the reviewed files」起到「holds its full filename stem.」止，逐字节照抄 E 节（:878–888）。
       - Migration bytes 一行：F。SQL client directives 六行，都带文件 SHA-256 和发送 SHA-256：PRECHECK_F、VERIFY_F、VERIFY_E（5）、VERIFY_D（3）、VERIFY_cap（3）、VERIFY_reply（19）。删哪一行、两种 sha 一律机械算出。
       - Before every run（每行以「otherwise stop」结尾）：
         - `` - `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop. ``
         - `` - A ledger read by name must hold `20261216021530_community_member_invisible`, and the release owner must hold the written result that the Community member invisible-text release passed step 6 on this database; otherwise stop. ``
         - `` - `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled false; otherwise stop. ``
         - `` - `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (the reply switch was turned on in both databases on 2026-12-12; if it is turned off again, change this line and the same line of the Community member invisible-text release before running either section); otherwise stop. ``
       - Application steps 七步：1 PRECHECK_F（none）→ 2 APPLY F（none）→ 3 VERIFY_F（`community_public_content_invisible_verified`）→ 4 VERIFY_E（`community_member_events_switch\|enabled=f`）→ 5 VERIFY_D（`community_campus_manual_verified`）→ 6 VERIFY_cap（`community_event_sync_cap_verified`）→ 7 VERIFY_reply（`community_reply_notice_switch\|enabled=t`）。
       - 列定义一句（替换 E 节「what a psql replay prints」那句）：`In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this section requires; a fresh psql replay prints the reply switch at its default, enabled=f, and the hosted endpoint returns no NOTICE, so there each step is judged only by the rule at the top of this section.`
       - 散文：`The order is \`<Fts>\` (F).`；`After step 7 run the two switch reads above; the member switch must still return one row with enabled false and the reply switch one row with enabled true. A run on a database goes from its starting step through step 7. Steps 4-7 are part of the release, not an optional extra: a run that stops after step 3 has not finished. Never run the two databases at the same time.` F 不接替任何 VERIFY，所以没有「After …, VERIFY_…」行。
       - If a step fails 表六行，首列依次为 `PRECHECK fails`、`APPLY: committed`、`APPLY: absent`、`APPLY: unknown`、`VERIFY of F fails`、`Steps 4-7 or a switch read fail`；其余格照 E 节，`APPLY: committed` 写 `Continue at the VERIFY step: step 3.`，第五行写 `| VERIFY of F fails | F is applied but not as reviewed | Stop. Follow Migration roll-forward. |`，最后一行写 `F is applied | Stop. Change no switch. Revise this section and its test first.`。
       - ledger→起点表：表前一句 `The ledger read in the second line above gives the starting step:`（不接在 Before every run 那一行末尾：裁定 7 要那一行以 otherwise stop 结尾）；表两行：`` `<F 词干>` absent `` → 1；`<F 词干>` → 3。
       - 结尾一段：`Migration F adds two private functions that no API role can call and redefines five existing functions in place without changing their signatures or grants; it adds no trigger and no client calls anything new, so the change may merge before this sequence runs, and the client change adds local visibility checks and moderates a judgment copy of these fields; it calls no new RPC and changes no stored value, so it works against either server. The order is: the member invisible-text change merges, then this change merges; on each database this sequence runs only after the Community member invisible-text release has passed step 6 there, staging first, then production. The member switch is not turned on anywhere until this sequence has passed step 7 on both databases. Until this sequence has passed step 2 on a database, \`scripts/schema-drift-probe.mjs\` lists \`private.public_content_judgment\` and \`private.assert_public_content_visible\` as missing there; that is expected, not drift. It does not compare the five redefined bodies, so only the ledger and \`VERIFY_<Fts>_community_public_content_invisible.sql\` show whether F is applied on a database.`
       - 开关节和索引表（让开关操作人也看得到上面那句前提；先例是 E 同时改了 :26 和开关节）：「## Member events switch」:1270 的 `all six conditions` 改成 `all seven conditions`，:1283 之后加 `7. The Community public-content invisible-text release has passed step 7 on both databases.`；索引表 :26 把 ` and the Community member invisible-text release has passed step 6 on both databases` 改成 `, the Community member invisible-text release has passed step 6 and the Community public-content invisible-text release has passed step 7 on both databases`。开关节和索引表别处不改。
     - b. scripts/community-release-checklist-boundary.test.mjs：
       - ① `checkRelease`（:55）加一个选项 `switches = {}`；:121 改成 `match[1].replace('%', switches[file] ?? 'f')`，其余不变。E 和其他节的调用不传它，所以行为不变；E 节表格照旧写 `enabled=f`（:923）。
       - ② E 那条测试（:194–228）：:196 `assert.equal(pending.length, 1, 'migration E alone is pending')` 改成 `assert.equal(pending[0], '20261216021530_community_member_invisible.sql', 'migration E is pending first')`；:200 的 `files: pending` 改成 `files: [migration]`。其余字节不改。
       - ③ 在它之后新增一条「F 在 public-content invisible-text 节里」：
         - `assert.deepEqual(pending, [E, F])`，F 为 pending 里以 `_community_public_content_invisible.sql` 结尾的那个（E 未发布时 pending 恰好是这两个）；
         - `checkRelease(source, { heading: '### Community public-content invisible-text release', files: [F], rechecks: ['VERIFY_20261216021530_community_member_invisible.sql', VERIFY_D, CAP, REPLY], suffix: ' (F).', hashed: true, firstErrors: [], switches: { [REPLY]: 't' } })`；
         - 再核 a 的 Before every run 四行（逐行 includes）、列定义句、`through step 7`、`a run that stops after step 3 has not finished`、结尾段前两句、成员开关那一句和 schema-drift-probe 那两句、失败表首列六项（deepEqual）和 `VERIFY of F fails` 整行（includes）、ledger 表前那一句和表两行；
         - `assert.doesNotMatch(prose, /Neither switch|merges only after/)`。
       - ④ 冻结提交 f5 只在 FROZEN（:29–42）里加 F、PRECHECK_F、VERIFY_F 三项，各两个哈希。
       - ⑤ 开关条件那条（:230–241）只在 :237 之后加一行 `assert.ok(member.includes('The Community public-content invisible-text release has passed step 7 on both databases.'), 'member switch condition 7')`，其余字节不改。
       - 「不晚于 RELEASED_THROUGH 的迁移恰好 101 个」那条（:243–246）不改：RELEASED_THROUGH 仍是 D。
       - 变异（红哪几条照写，各写原因）：F 节第 7 步写回 `enabled=f` → F 那条；F 节漏一行复核 → F 那条；F 节 Before every run 去掉一处「otherwise stop」→ F 那条；F 节指令表里 VERIFY_20261216021530 那一行改一个哈希 → 只红 F 那条；F 改名排到 E 之前（改名副本）→ E 那条（pending[0] 不是 E）和 F 那条（deepEqual）；RELEASED_THROUGH 改成 E → campus 那条（:155 的窗口多了 E）、E 那条（pending[0] 是 F）、F 那条（pending 是 [F]）和 101 那条（变成 102）；开关节删掉第 7 条 → 只红开关条件那条。
     - 完成线：清单测试六条全绿，变异按写明的测试红；runbook-safety 类边界测试全绿；最终 head 上 `git diff -U0 61ab1d99 -- RUNBOOK.md | grep '^@@'` 的 hunk 只落在三处：:26、:963–965 之间、:1270–1284 之间（f4 做了时另加 E 节那一处）。

  5. **FINAL 17 ⑦ 其余各条（FINAL.md:2317–2328@43b008ea）。**
     - a. ⑦1 部分结：三类内容的可见文本边界和判断副本由第 2–4 项做；⑦1 点名的全局 normalize 类（contentSafety.ts:78、089_moderation_nfkc_normalize.sql:35、20260818162716:59、20260903060000:143、scripts/moderation-contact-and-ad-policy.test.mjs:235、:263、024_content_moderation.sql:26）和 api/auth/wechat-login.js:388 按裁定 4 不改（全局审核与私信、昵称共用；其中迁移和生产快照测试是冻结的历史），连同触发条件「下一次动全局审核或昵称边界时」转 FINAL 18 ⑦。
     - b. ⑦2 campus_check_idx：本批不删（裁定 9）。钉它的有：20261120122054:244 建；VERIFY_20261120122054:299、PRECHECK_20261120122054:84、VERIFY_20261122035253:356、VERIFY_E:356。随下一次动 campus 表的迁移一起删，并写接替 VERIFY。D12 核它仍在、VERIFY_E 仍过。⑦3 `?eventId=`：本批不做（裁定 9）。去重函数在生产没有调用方；客户端回链 communityEvents.ts:228@61ab1d99 已生成查询式，api/_community-events.js:172 的 normalizeEventUrl 另用于 partner source_key。等有调用方那一批再做。两条都照原触发条件转 FINAL 18 ⑦。
     - c. ⑦4（f3，单独提交，软截止最先砍；裁定 8）：
       - README.md:206–207 改成：Git 自动部署关闭（vercel.json 的 `git.deploymentEnabled` 是 `false`），合并 `main` 不部署前端，CI 也不应用 supabase/migrations（RUNBOOK.md:445–447）；前端只随受监督的 H5 发布到达用户。:208–209 的 deployment-manifest 要求原样保留，新文字不重复它。
       - README.md:221 只删「合并只推前端。」一句，其余改成「（行首原有的警告符号保留）**schema 与前端耦合的改动，合并前（并在带它的 H5 发布前）必须先把迁移应用到生产**，见 RUNBOOK「Schema-coupled release order」。」；:222–224 的历史不动。
       - docs/QA_DEVICE_CHECKLIST.md:14–16 改成同一事实，保留每次核 deployment manifest 的要求。
       - api/meetup-notify.js:643–647、api/notification-digest.js:878–886：只把「merge 到 apply 之间」改成「受监督的 H5 发布与数据库应用之间」，只改注释。
       - ci.yml:521–522 不改（裁定 8）。

       必须仍绿的已有测试：scripts/user-email-language-boundary.test.mjs:67–79（两个 sender 在 user_email_prefs 600 字符内有 `try {`）、api/_blocked-email-boundary.test.mjs:1091–1096（两个文件不新增记录消息的 console 调用）、scripts/consent-version-deploy-order-boundary.test.mjs:132–138。纯文案，不加文案断言。
     - d. ⑦5 ENGINEERING §13 第 13 行（材料，随第二次推送）：只在 f4 做了时（回执按第 5 项 e 的时点算数）才在末格写「服务端已修（E，回执日期）」，整行别处不动；f4 记【条件未到，跳过】则 ⑦5 同记，ENGINEERING.md 零 diff。E、F 的实况只写进 STATUS 和 FINAL ⑦。⑦5 与 f4 同为裁定 11 的条件项，软截止时一起作第二刀（ENGINEERING.md 只在材料库，⑦5 与 f4 不能是同一个提交）。
     - e. ⑦8（f4，条件项）：回执要在首次代码推送之前最后一次门禁开跑时已在手，才算数。否则整批记【条件未到，跳过】，永不补进修 CI 推送或冻结推送。做的话：
       - E 节加一段带日期和环境的「applied in full … Do not run it again on either database.」；
       - 加常量 `CAMPUS_THROUGH = '20261207155104'`，:155 的上界改用它（campus 那条在 f4 下保持绿）；RELEASED_THROUGH 提到 20261216021530，101 那条按树重算成 102；
       - E 那条改成「已发布的 E 节」（照 campus 那条的写法），窗口断言为 (CAMPUS_THROUGH, RELEASED_THROUGH] 的迁移恰好 [E]；
       - F 那条的 pending 变成恰好 F。
     - f. ⑦6（private-chat-media.spec.ts:101）：继续观察，原样转 FINAL 18 ⑦。
     - g. ⑦7：转 FINAL 18 ⑦ 并扩到 F：回复开关若再关掉，先改 E、F 两节 Before every run 里回复开关那一行，再跑对应的节。F 节那一行已由第 4 项 b ③ 钉住。
     - 完成线：⑦1–⑦8 在 FINAL 18 里各有去向：做了的写进 ②，【跳过】或不做的写进 ⑦，附理由和触发条件。

  6. **材料（只追加；只改写明的位置）。**
     - a. STATUS_LOG.md（原 9202 行不动，前缀 cmp 对 43b008ea）。在 L704 之后追加，格式照 L704：
       - L705「D-63 收尾现场（supervisor 2026-12-16 核实，OMO 照录）」：照录第 0 项第一段 ①–⑤。docs_sha 写追加前的材料 HEAD；未测项写「独立评审的 7 条 minor 作为 F 的教训；E 合并和两库发布等发布负责人」。
       - L706「D-64 范围来源」：照录第 0 项第二段，选项文字连同「（推荐）」原样。
       - 号位被占就顺延，不覆盖；不写邮箱和路径。核对：`n=$(git show 43b008ea:docs/community-platform/STATUS_LOG.md | wc -c); cmp -n "$n" <(git show 43b008ea:docs/community-platform/STATUS_LOG.md) docs/community-platform/STATUS_LOG.md` exit 0；新增行里 `^### L705 `、`^### L706 ` 各 1 个。
     - b. DECISIONS.md：D-64 由 supervisor 插在 D-63 完成线之后、「## 待定」（:3755）之前；OMO 不改。核对：`git diff -U0 43b008ea -- docs/community-platform/DECISIONS.md | grep '^-' | grep -v '^--- '` 无输出。
     - c. 材料 RUNBOOK.md（must，随材料第一次推送，先例是 D-63 第 5 项）：
       - §3：第 141 行分支格末尾补「（#392，草稿，合并归 supervisor）」，项目格末尾补「D-64 起只读，不再推送」；第 142 行 ~/work/confirm-main-6eb48293 照第 136 行写成「已 remove」（以第 1 项 ④ 为据；还在的不改这一行，记 STATUS_LOG 交 supervisor）；第 142 行之后加两行：
         - ~/work/illini-public-content-invisible：「codex/community-public-content-invisible-<开工日>（从 61ab1d99 起；PR 在第一次代码推送时开：草稿，base main，叠在 #392 上）」（材料第二次推送时换成实际 PR 号，第 8 项 e）「D-64 第 2–5 项」「umask 022 后建，目录 755；D-64 具名授权的表外分支，合并归 supervisor」；
         - ~/work/confirm-e-61ab1d99：「detached 61ab1d99」「D-64 基线与对照，只跑不提交」「收尾时 `git worktree remove`，不带 --force」。
       - §12 6b（第 772 行）：分支列表在 codex/community-member-invisible-… 之后加 codex/community-public-content-invisible-<开工日>。
       - §12 9c（第 775 行）：在 D-63 那句之后加：「第十八批由 DECISIONS D-64 抬头「F 的 9c 例外」另开一条具名例外，只限 <Fts>_community_public_content_invisible.sql（codex/community-public-content-invisible-<开工日>）、它的三份 _ops（同一时间戳的 PRECHECK_、VERIFY_、REGRESSION_）和 manifest.sha256 第 194 行，只在冻结之前；冻结以后照 9c 不再改，有缺陷只能另起迁移 G。每次修改都在 STATUS_LOG 记新旧 sha256。本例外到 FINAL 第十八批推送为止；其余迁移和 manifest.sha256 的其余各行不在例外内。」（写实际时间戳和日期）
       - 核对：`git diff -U0 43b008ea -- docs/community-platform/RUNBOOK.md | grep '^@@'` 的旧行号只落在 141–142、772、775。
     - d. STATUS.md（现行文件，不是只追加；随材料第二次推送，与 FINAL 同一提交），只改这些位置（行号指 @43b008ea）：
       - 第 0 项的新节插在 :16 之前；
       - 抬头 :5 的 next_task_id 和 :8 的本批摘要按 D-64 写；
       - :93 把「现况以第十七批开工背景为准」改成「现况以第十八批开工背景为准」，句末「七条已合并分支 2026-12-12 已删。」之后补「三条 D-62 分支也已删（第十八批开工背景 ③）。」，这一行其余文字不动；
       - 验收表 P4.6（:300）末尾补「，以及迁移 F 两库第 7 步（D-64）」，这一格其余文字不动；
       - 第 12 条（:328）的【】前缀里补「三条 D-62 分支已删（D-64 第 0 项）」，原记录不动；
       - 第 33 条（:360）：「六个条件」改成「七个条件」，在「Community member invisible-text release（迁移 E）两库第 6 步」之后补「、Community public-content invisible-text release（迁移 F）两库第 7 步」，末尾补 F 的实际状态（分支、PR 号、冻结 head、未合并、未应用、REGRESSION_F 只在 L-SQL 上跑过）；其余文字不动。
       - 核对：`git diff -U0 43b008ea -- docs/community-platform/STATUS.md | grep '^@@'` 的旧行号只落在 5、8、15（插入）、93、300、328、360。
     - e. ENGINEERING.md:946（条件项，第 5 项 d）：f4 做了才随材料第二次推送，推前核 `git diff -U0 43b008ea -- docs/community-platform/ENGINEERING.md | grep '^@@'` 只触及第 946 行；f4 跳过时同一命令无输出。
     - 完成线：材料第一次推送里有 L705、L706、第 1 项的记录和 c 的三处，上面各项核对都通过。

  7. **提交顺序（代码分支）。**
     - f1：第 2 项 b–h；第 4 项 a、b ①–③ 和 ⑤（④ 在 f5）；README.md:91–92、release-migration-count-boundary.test.mjs:37、manifest 第 194 行；fixture 追加。
     - f2：第 3 项。
     - f3：第 5 项 c（只碰 README.md:206–207、:221，不碰 :91–92 的计数句）。
     - f4：第 5 项 e（条件项）。
     - f5：冻结 F，只改 FROZEN。

     另允许两类提交：9c 修复提交（第 2 项 c 列的同步项，在 f1 之后、f5 之前任意位置）；修 CI 提交（只改让 PR CI 变红的那几处，在 f5 之前）。每个都写进 STATUS_LOG。

     一个提交只装写明的项，每项先过本项测试再提交。第 8 项 c 的 s 对照和 formal 都在 f1 提交之后跑（lsql-run.sh 不收未提交的 F）。

  8. **门禁、冻结、推送、截止和收尾**（写法照 D-63 第 7 项）。
     - a. 第 1 项先做；一次只放一个容器（锁 ~/work/illini-dev-env/.containers.lock），umask 022，前后磁盘 ≥ 50 GB，门禁在后台会话里跑。
     - b. 门禁（代码分支最终 head 上；冻结 head 另跑 install test 和 CI 边界）：全量、:699 六十轮、CI 边界、L-SQL formal，判法照 D-63 第 7 项 b，基线换成第 1 项 f。TEST 增量逐文件对账：f1、f2 写完后把每个文件的 +N 写进 STATUS_LOG，首次推送前的门禁按它判；Playwright 条数按实际新 spec 算。
       - L-SQL formal 不必在每个新 head 重跑：`git diff <L 头> <最终 head> -- supabase scripts/fixtures` 为空时，L 头的 formal 结论带到最终 head；不为空就用新 label 重跑。
       - `git diff 61ab1d99 -- .github vercel.json` 为空。
       - 冻结检查（抬头【硬】冻结列的全部文件）：`git diff 61ab1d99 -- supabase/migrations/20261112120000_community_post_topics.sql supabase/migrations/20261114015420_restricted_account_writes.sql supabase/migrations/20261120100354_community_watch_save_activity.sql supabase/migrations/20261120122054_community_events.sql supabase/migrations/20261122035253_community_member_events.sql supabase/migrations/20261123201501_community_event_sync.sql supabase/migrations/20261125004742_community_event_sync_cap.sql supabase/migrations/20261127175345_community_campus_checks.sql supabase/migrations/20261207155104_community_campus_manual.sql supabase/migrations/20261216021530_community_member_invisible.sql 'supabase/_ops/*20261127175345*' 'supabase/_ops/*20261207155104*' 'supabase/_ops/*20261216021530*' supabase/_ops/VERIFY_20261125004742_community_event_sync_cap.sql supabase/_ops/VERIFY_20261122035253_community_member_events.sql supabase/_ops/VERIFY_reply_notice_switch.sql supabase/migrations/024_content_moderation.sql supabase/migrations/089_moderation_nfkc_normalize.sql supabase/migrations/20260818162716_latin_contact_keywords_need_word_boundaries.sql supabase/migrations/20260903060000_allow_contact_info_and_layer_ad_detection.sql scripts/moderation-contact-and-ad-policy.test.mjs` 无输出，且 `head -193 supabase/migrations/manifest.sha256 | cmp - <(git show 61ab1d99:supabase/migrations/manifest.sha256)` exit 0。
     - c. L-SQL：正式结论取 f1 或更晚、`git status --porcelain -- supabase scripts/fixtures` 为空的那次（所在 head 称 L 头）。命令：`$EV/lsql-run.sh formal ~/work/illini-public-content-invisible <L 头 40 位> "1 2 3 4 5 6 7 8 9" $TS7 <Fts>`。要求：
       - 原版回放 files=191 replayed=191 errors=0 done=1 rc=0；controls 那次同样，且 hook_rc=0、summary 30 行全 ok=t。
       - P3/EV/MEV/SYNC/CAP/CAMPUSD/EINV 七个 TOTAL 等于 B_LSQL（REGRESSION 在整条链之后跑，所以 MEV、EINV 就是 F 之后的复跑；MEV 第 34、35 例必须照旧报 `post_title_size`）；`PCINV_TOTAL|cases=24|pass=24|fail=0`，逐例照抄。MEV、EINV 测不到 F 换掉的五个函数体的旧行为，所以第 9 步另跑两份旧 REGRESSION。
       - PRECHECK_F 紧挨 REPLAY `<F>` 之前、VERIFY_F 紧挨之后，都通过。

       钩子步骤（F 已应用后在同一容器里依次跑）：
       1. VERIFY_cap `expect=notice:community_event_sync_cap_verified`
       2. VERIFY_reply `expect=notice:community_reply_notice_switch|enabled=f`（回放里开关是默认值）
       3. VERIFY_D `expect=notice:community_campus_manual_verified`
       4. VERIFY_E `expect=notice:community_member_events_switch|enabled=f`
       5. VERIFY_F `expect=notice:community_public_content_invisible_verified`
       6. PRECHECK_F `expect=error:community_public_content_invisible_precheck_already_applied`
       7. VERIFY_F 负对照，改动和恢复成对写死：
          - 7.1a：用 awk 从 20260718230000 取 enforce_public_write_payload_boundary 的原定义（:664 起到它的 `$function$;`）执行，`expect=error:community_public_content_invisible_function_body:private.enforce_public_write_payload_boundary():`；
          - 7.1b：从 `<F>` 按标记取原段执行恢复，然后 VERIFY_F 期望通过 notice；
          - 7.2a：`GRANT EXECUTE ON FUNCTION private.public_content_judgment(text) TO authenticated;`，`expect=error:community_public_content_invisible_function_grants:private.public_content_judgment(text):`；
          - 7.2b：`REVOKE … FROM authenticated;`，然后 VERIFY_F 期望通过 notice；
          - 7.3a：`CREATE TRIGGER d64_probe BEFORE UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION pg_catalog.suppress_redundant_updates_trigger();`，`expect=error:community_public_content_invisible_triggers:public.items:`；
          - 7.3b：`DROP TRIGGER d64_probe ON public.items;`，然后 VERIFY_F 期望通过 notice；
          - 7.4a：`ALTER FUNCTION private.assert_public_content_visible(text,text) SECURITY DEFINER;`，`expect=error:community_public_content_invisible_function_settings:private.assert_public_content_visible(text,text):`；
          - 7.4b：`ALTER FUNCTION private.assert_public_content_visible(text,text) SECURITY INVOKER;`，然后 VERIFY_F 期望通过 notice。
       8. REGRESSION_F 变异轮（每轮单独一次 psql，跑完立即用 awk 从 `<F>` 按标记恢复）。按标记取出的段，段首 `CREATE FUNCTION` 一律改写成 `CREATE OR REPLACE FUNCTION` 再执行（变异和恢复都这样，记录的就是改写后的副本；F 里 ① ② 仍是 `CREATE FUNCTION`）。期望 `cases:` 是测量轮 m8 实测的完整排序列表（第 1 项 g）；下列各例是必须包含的最少例（例如 8.01、8.03 预计还会红 topic-body-invisible，以实测为准）：
          - 8.01：① 的 Z_E 去掉 E0000–E0FFF → topic-title-invisible；
          - 8.02：⑤ 的 comments 分支去掉可见性调用 → comment-invisible；
          - 8.03：⑤ 的 posts 分支在 V 为空时跳过（当作占位）→ legacy-body-invisible；
          - 8.04：⑥ 把可见性检查移到 size 检查之前 → size-code-first、member-rpc；
          - 8.05：⑤ 的 items.title 审核换回原串 → split-short-word、split-long-word；
          - 8.06：⑦ 去掉 EXCEPTION 子块 → finisher-rejection-post、finisher-rejection-comment；
          - 8.07：⑧ 去掉 EXCEPTION 子块 → finisher-rejection-listing；
          - 8.08：⑥ 去掉 TG_OP/IS DISTINCT 条件 → old-row-untouched；
          - 8.09：⑤ 的 posts 分支加一行 `NEW.content := private.public_content_judgment(NEW.content);` → emoji-preserved；
          - 8.10：① 的 Z_E 加上 U+180A → visible-ok。
          - 8.11：⑦ 的处理器只去掉 `OR SQLERRM LIKE 'moderation_block:%'` → finisher-rejection-post、finisher-rejection-comment（子例）；
          - 8.12：⑧ 同样只去掉这一支 → finisher-rejection-listing（子例）。
          - 最后 8.z1 `expect=cases:`（空），8.z2 VERIFY_F 通过 notice。
       9. 旧 REGRESSION 复跑（F 换掉了它们测的函数体；回放只跑 `$TS7` 列出的时间戳，这两份不在其中）：9.1 REGRESSION_20260917_public_content_english.sql、9.2 REGRESSION_20261112120000_community_post_topics.sql，都用完整文件名 `\i`（不用 8 位 glob：20260917 会连带 REGRESSION_20260917_street_location_checks）。两步的 expect 都是 `clean:`：psql 退出码 0、输出里没有 `ERROR:` 行；9.2 另要求 `REJECTED | ` 行经第 1 项 g 同一条规范化之后，逐行等于 `$EVD/b-oldreg.txt`（B_OLDREG）。这个文件不存在时，只有 label 为 ctl-pos 才跳过这一条；其他 label 下 9.2 ok=f。ctl-pos 在 E 树上跑这一步，就是 `clean:` 判法的正对照。REGRESSION_20260718230000_authoritative_public_write_resource_boundaries.sql 不跑：整链回放后它在 E 树上已红（:225–229 的 public_chat_image 期望 `chat_media_private_storage_required`，20260916192738、20260916211900 之后实得 `chat_media_invalid_reference`，ON_ERROR_STOP 在此中止，:230–283 不执行）；它测的 items i18n 例由 REGRESSION_F 第 16、17 例覆盖。

       测量轮 m8（f1 提交之后、s 对照之前）：`EXPECT_8_*` 先填占位 `'cases:?'`，跑 `SKIP_PLAIN=1 $EV/lsql-run.sh m8 ~/work/illini-public-content-invisible "$(git -C ~/work/illini-public-content-invisible rev-parse HEAD)" "8" $TS7 <Fts>`（hook_rc=1 是预期）。每轮实测的 cases 列表写进 STATUS_LOG；改动前后值不同而缺上面任何一个最少例，是真实失败，交 supervisor（裁定 12）（前后值相同是钩子缺陷，照第 1 项 g 修）；多出的例逐条写原因。然后照实测填 `EXPECT_8_*`（第 1 项 g）。F 或 REGRESSION_F 在 9c 例外下改过之后，用 label m8-<n> 重测重填。

       正式前对照（照 D-63 第 7 项 c，名字换成本钩子的步号；副本都由 `sed` 从主钩子生成，各核与主钩子恰好差一行）：
       - s7neg：`sed "s/^EXPECT_7_1a=.*/EXPECT_7_1a='error:community_public_content_invisible_function_bodz:'/" $EV/lsql-after-replay.sh > $EV/lsql-after-replay-s7neg.sh`；`SKIP_PLAIN=1 HOOK_FILE=$EV/lsql-after-replay-s7neg.sh $EV/lsql-run.sh s7neg ~/work/illini-public-content-invisible "$(git -C ~/work/illini-public-content-invisible rev-parse HEAD)" "7" $TS7 <Fts>`，必须 hook_rc=1、恰好 STEP 7.1a ok=f；
       - s8neg：`EXPECT_8_02='cases:size-code-first'`，副本 `$EV/lsql-after-replay-s8neg.sh`，同样的命令把 label 换成 s8neg、steps 换成 "8"，必须 hook_rc=1、恰好 STEP 8.02 ok=f；
       - s8neg2：`EXPECT_8_02='cases:'`，副本 `$EV/lsql-after-replay-s8neg2.sh`，label s8neg2、steps "8"，同上。

       判定：formal 和 controls 30 行全 ok=t；s7neg 恰好 7.1a ok=f；s8neg、s8neg2 恰好 8.02 ok=f；m8 的 hook_rc=1，只按实测列表判。不符的不冻结，交 supervisor（裁定 12）。
     - d. 冻结时点：c 全部按期望，且同一 head 上 install test 和 CI 边界都通过。f5 只在最后一次推送的 head 的 PR CI 跑完、除「与 F 无关」的失败外全绿之后才提交。「与 F 无关」只认 D-63 第 7 项 d 的三种（基线 B_* 上同样失败；在仓库代码运行前就失败；只在「Smoke (public page sweep)」且最近一次树等于 6eb48293 的 main run 上同样失败），同一 head 的失败 job 允许重跑一次；job 名、run 号和证据写进 STATUS_LOG。其余红的不提交 f5：修 CI 推送还没用就用它修，用过了就停下交 supervisor。把「`<F>` 冻结」、冻结 head，以及四个文件的 sha256 写进材料 STATUS_LOG，随 FINAL 推送。
     - e. 推送（规则照 D-63 第 7 项 e）：每次推送、开 PR、改正文前照 17d 扫描，推后核 ls-remote；每次代码推送前 `git fetch origin`，核 origin/main 仍以 6eb48293 开头、origin 上 E 的分支仍是 61ab1d99、#392 仍开着，任一变动就停下报告，本地提交保留，不再推送（裁定 6）。
       - 代码 ≤ 3 + 草稿 PR 1：
         - 第一次在 f1–f4 中没记【跳过】的各项都过最终门禁之后。开 PR，base main，标题 `feat(community): topics, comments and listings reject invisible-only text (migration F); stacked on #392, merge after it`；正文用英文，先写 `This branch starts at #392's head 61ab1d99, so #392's files appear in the diff; merge it only after #392, as the supervisor directs.`，再写做了什么、测了什么、不做什么：F 未应用到任何托管库，REGRESSION_F 只在一次性本地 Postgres 回放（L-SQL）上跑过，存储文本保留原样，合并不发布，发布节由 supervisor 写执行脚本逐库执行。正文不写路径、账号、邮箱、核查发现。
         - 修 CI 推送只用于修 PR CI。
         - 冻结推送在 f5 之后，是最后一次代码推送。它的 PR CI 照 d 判：有其余红的不做材料第二次推送，停下交 supervisor（F 已冻结，有缺陷另起 G）。
       - 材料 ≤ 3：第一次在第 1 项之后（L705–L706、第 1 项的记录、第 6 项 c）；第二次在冻结推送和它的 PR CI 有结论之后（FINAL 第十八批、STATUS 同一提交，f4 做了时含 ENGINEERING.md:946，含 F 的冻结记录，§3 新行的 PR 写成实际 PR 号；推前用最终 head 复核 FINAL 里所有 file:line）；第三次是收尾 STATUS_LOG。
       - 要再多的，停下等 supervisor。PR 不转 ready、不改 base、不合并。
     - f. 合并和发布顺序（supervisor 和发布负责人做，OMO 只写进 FINAL ④）：① 合并前 supervisor 照 FINAL 17 ④① 读最近一次 main schedule run 的依赖审计步骤：基线 advisory GHSA-rfgr-cjwv-66j6（node-semver，STATUS_LOG L681）预计仍红，另行处理（依赖 PR，不在本批；它只在 F 合进 main 之后才合）。然后照裁定 6：F 冻结推送的 PR CI 有结论之前不合并 #392；squash #392（`--match-head-commit` 用 61ab1d99 的完整值）；核 `git rev-list --count 6eb48293..origin/main` 是 1、`origin/main^` 是 6eb48293 的完整值、`origin/main^{tree}` 等于 `61ab1d99^{tree}`，任一不符就停下重定；在临时 worktree 里 detach 到 F 冻结 head，`git merge --no-ff -s ours origin/main`，核 `HEAD^{tree}` 等于冻结 head 的树、`HEAD^2` 等于 origin/main，`git push origin HEAD:<F 分支>`（不加 --force，被拒就停）；这个 head 的 PR CI 照第 8 项 d 判；再 squash F（`--match-head-commit` 用这个合并提交的完整值）。两次 squash 之间 main 上不合别的 PR。② 两次合并各自的 main push run 全绿，只允许 Boundary regressions 里依赖审计那一步因 GHSA-rfgr-cjwv-66j6 单独失败、Production release readiness 因此红；③ 每个库先跑完 E 节第 6 步，再照 F 节跑七步，staging 先、生产后，执行脚本由 supervisor 写和跑；staging 第 7 步通过后，supervisor 在 main 上手动触发 CI（含 authenticated-smoke 和 staging 写入路径），通过后才跑生产；④ F 的客户端对 E、F 两种服务端都能用，H5 发布不因 F 暂停（旧客户端遇到 F 服务端的情形见 FINAL ⑥）；F 节要求成员开关关着，所以成员开关在两库 F 节第 7 步都过之前不开，这一依赖写进 FINAL ④，根 RUNBOOK「Member events switch」第 7 条和索引表 :26 已由第 4 项 a 写上。
     - g. 截止（裁定 11）：
       - 软截止 T0 + 48 h：还没进最终门禁的，按顺序记【跳过】：f3 → f4 与 ⑦5。不砍：第 1 项、F 和三份 _ops、发布节、清单测试、服务端和客户端测试、客户端 scope 改动、冻结。没提交的收进永不推送的 wip 分支，做法照 D-61 第 10 项 e。
       - 硬截止 T0 + 72 h：照 D-61 第 10 项 e。f1、f2 互相依赖，不能以半成品宣布完成。任一项记了【跳过】，FINAL ②④⑦ 和 STATUS 里引用它的句子同批改成「未做（【跳过】，原因）」。
     - h. 收尾：
       - create_goal 设目标：范围第 0–8 项，完成线是 FINAL「第十八批（D-64）」和 STATUS 同一提交推送。建一个 3600 秒的续跑提醒（先 list，只留一个）。推送之后结束目标、取消提醒，`git -C ~/work/illini worktree remove ~/work/confirm-e-61ab1d99`（不带 --force），追加一条 STATUS_LOG，照 17d 扫描后推送（材料第三次），停下，不接 BACKLOG。
       - FINAL 八节的格式照 D-63 第 7 项 h，内容按本批写：
         - ②：做了的各项；⑦1 部分结（第 5 项 a）；第 5 项 c 做了的各处。
         - ④：第 8 项 f 的顺序，另起「【supervisor 做】」一行；FINAL 17 ④ 其余各条的去向（已结、部分结、仍等发布负责人）。
         - ⑥ 未测项必写：
           - F 没有应用到任何托管库；
           - REGRESSION_F 只在一次性本地 Postgres 回放（L-SQL）上验证，CI 的 PG17 测试只用替身 schema（只测 ①–③ 和 ⑦ ⑧ 的拒绝路径）；
           - finish_listing_translation 的旧用例（20260916202229 没有 REGRESSION）只由 scripts/listing-english.test.mjs 在 PG17 的旧定义上跑过；F 之后的 ⑧ 只由 REGRESSION_F 第 20 例和第二条 PG17 测试覆盖；
           - 客户端共享类在微信小程序运行时没有实测（只有 Build mp-weixin 编译）；
           - 表情的渲染没有做检查（只核了存储字节）；
           - finisher 被拒的那一轮，worker 的 state 写 `complete`；
           - 两库计数只到 2026-12-16 约 10:15Z；
           - REGRESSION_20260718230000 自 20260916192738（私聊媒体）起在整链之后已红（public_chat_image 处中止，:230–283 不执行），本批不跑也不修；F 对旧行为的覆盖是 REGRESSION_F 第 14、16、17 例和第 8 项 c 第 9 步的两份旧 REGRESSION；
           - PR CI 没跑依赖审计；main 上的依赖审计预计仍因基线 advisory GHSA-rfgr-cjwv-66j6 红；
           - F 的服务端在发布前没有经 CI 或托管写入路径实测；PR smoke 跑的是没有 F 的 staging；
           - 第 2 步在生产跑过之后、带 F 客户端的 H5 发布之前，已发布的客户端提交只含 Z_E/W 的必填文字时显示通用错误，并向 Sentry 报一次 machine sentinel（app/src/utils/index.ts:394）；两库计数为 0，预计极少。

           FINAL 17 ⑥ 各条的去向：第 1–3、6–9 条（`u` 标志微信未测、E 未应用、REGRESSION_E 只在 L-SQL、路径式未验证、地点显示未检查、依赖审计、两项 smoke/readiness 只在特定事件上跑），仍成立的照写实质、不照抄原句（主机名写成「本机一次性 L-SQL」，人名写成「发布负责人」），第 2 条按 E 的实际状态写；第 4 条（回复开关两项待验）、第 5 条（3715 导入）按实际写；FINAL 17 ⑥ 转来的 FINAL 16 各条，仍成立的同样照写实质，不成立的写明由什么关掉。
         - ⑦ 下一批：
           - 旧无标题动态占位的原子发布契约（裁定 2）；
           - ci.yml:521–522：按发布负责人 12-11「全部照建议（推荐）」的宽义读，不改（supervisor 2026-12-16 定，未再问他；FINAL 17 ⑦4 曾写它不在该范围内）；触发条件：下一次因别的原因动 ci.yml；
           - ⑦1 里按裁定 4 不改的全局 normalize 类和 wechat-login.js:388（第 5 项 a）及其触发条件；remoteModerate 收原文、本地去重键 dupKey 仍用旧 normalize（第 3 项 b），触发条件：下一次改审核或去重边界；
           - rideshare 路线字段（listing_details 的 origin、destination）不在 F 的范围，照旧量原串、原串送审核（第 2 项 b）；触发条件：下一次改 listing_details 或 guard_listing_details；
           - campus_check_idx（全部钉住位置见第 5 项 b）及其触发条件；
           - `?eventId=` 及其触发条件；
           - private-chat-media.spec.ts:101；
           - 回复开关若再关掉，先改 E、F 两节那一行；
           - 已知限制（裁定 3）：已有 min/max、UTF-16 与码点的差异，客户端短词 NFKC 与数据库 folded 的差别，post_content_i18n 每值 2000 与 finisher 8000 的差别（现在被拒的会记成 invalid_translation）；
           - 客户端翻译补写被拒时只 console.warn；listing 补写一条 UPDATE 写两个 i18n，任一值被拒两者都丢（第 2 项 b 写入路径清单）；
           - 只含 Z_E/W 的必填输入能过表单的 trim 检查（plaza/index.vue:1234–1235、publish/index.vue:996、publish/edit.vue:850），提交时才以 content_required 文案被拒，不是 SPEC §6.5.3（SPEC.md:542）的字段下方错误；触发条件：下一次改发帖或发布表单；
           - ENGINEERING §5.2 错误码表没有 F 的 `_invisible` sentinel 和 `moderation_block:invisible_only`；触发条件：下一次改 §5.2；
           - 依赖审计基线 advisory GHSA-rfgr-cjwv-66j6；触发条件：下一次依赖 PR 或 main 审计步骤红；
           - 记【跳过】或【条件未到】的 ⑦4、⑦5、⑦8 各条。
         - ⑧ 代发布负责人定的事，每条写选了什么、理由、怎么撤回：
           - 裁定 1，存储照原样、只在判断副本里去 Z_E。理由：改动最小，两库没有行受影响。撤回：前向迁移改成存储清洗。
           - 裁定 2，必填字段的范围（含 Z_E-only 说明配图也拒）。理由：保留恰好 `' '` 的旧媒体占位和可选描述的现有契约，只拒没有可见内容的必填输入；两库没有受影响的行。撤回：前向迁移放宽对应分支。
           - 裁定 4，范围含 comments.content_i18n，finisher 把边界拒绝改记成 invalid_translation。理由：三类内容的 i18n 值逐值做同样的检查；finisher 被拒时停在有退避、不留 lease 的状态，第 18–20 例证明。撤回：前向迁移去掉 comments 分支的 i18n 调用，两个 finisher 恢复原定义。
           - 裁定 8，ci.yml:521–522 的过时注释按宽义读为不改。理由：发布负责人 12-11 的「全部照建议（推荐）」含「ci.yml 的过时注释不改」，按宽义读，不重开这个决定。撤回：下一批改这两行注释。
           - FINAL 17 ⑧1（冻结记录随 FINAL、晚于代码推送公开）本批照旧用于 F 的冻结记录（第 8 项 d），撤回方式同 FINAL 17 ⑧1。
           - FINAL 17 ⑧2（客户端正则 `u` 标志）现在也覆盖话题、评论、商品的客户端检查；撤回时这三类只剩服务端判。FINAL 17 ⑧3 仍有效：成员活动地点照旧存去掉 Z_E 之后的值，话题、评论、商品存原文（裁定 1）；两者统一要靠地点规则的前向迁移，触发条件：下一次改成员活动 guard。
         - 十六进制核对照 D-61 第 10 项 g（名单取 F 冻结 head 的 manifest 第一列；FINAL 和 PR 正文只写前 8 位）。
     - 完成线：代码分支和材料分支都按 e 推送并核过远端；FINAL 第十八批和 STATUS 同一提交；目标结束、提醒取消。仍开着：#392 与 F 的合并、E 和 F 的两库发布、带 F 客户端的 H5 发布、成员开关、回复开关的两项待验。

  **需要发布负责人另定的点**：无。r0 第 6 项的 12 个决定点已由裁定 1–12 结；代发布负责人定的写进 FINAL ⑧；合并、托管库操作和发布仍等他（第 8 项 f）。

  - **附：只读证据与文件范围**

    - 用本地 `git show`、`git grep` 在固定提交上核对；没有请求 GitHub、数据库或学校网站，没有运行应用、SQL、测试或容器。
    - `@6eb48293`（E 未改的文件，61ab1d99 上逐字相同）：
      - app/src/utils/contentSafety.ts:1–330、communityPost.ts:1–42、publicResource.ts:280–297；
      - app/src/composables/usePlaza.ts:465–640、690–753、820–1000，useItems.ts:560–650、725–782，useAuth.ts:785–800；
      - app/src/pages/publish/index.vue:988–1026、pages/event/useMemberEventWrites.ts:78–132；
      - api/_public-content-translation.js:1–39、api/_listing-translation.js:28–38、api/background-jobs.js:240–302、api/moderate.js:335–370；
      - supabase/migrations：001:71–100、010:135–200、024:15–140、033:163–215、20260718230000:198–316、639–887，20260916202229:68–110，20260917034051:60–123，20261112120000:1–70，20261120122054:240–248、1140–1200，20261122035253:75–165；
      - vercel.json:1–24、ENGINEERING.md §5.0（材料）；
      - r2 补读：app/src/utils/contentSafety.ts:38–60、168–200，app/src/utils/index.ts:160–168、316–345，usePlaza.ts:490–520、896–906，useItems.ts:725–760，publish/index.vue:1000–1022，useMemberEventWrites.ts:104–114，20260917034051:110–116，20260916202229:86–107，20260718230000:812–824。
    - `@61ab1d99`：
      - README.md:89–93、204–224；RUNBOOK.md:440–474、873–968；
      - app/smoke/moderation-availability-boundary.test.mjs:1–40、frontend-account-race-regression.test.mjs:155–175、244–256、response-transport-boundary.test.mjs:270–300，ci.yml:120–124，VERIFY_E:438–446；
      - scripts/community-release-checklist-boundary.test.mjs:1–246、scripts/release-migration-count-boundary.test.mjs:35–39、scripts/community-member-invisible.test.mjs:40–70；
      - app/src/utils/communityEvents.ts:1–9、228，app/smoke/contact-info-is-allowed.test.mjs:25–52、app/smoke/error-copy-boundary.test.mjs:185–230、335–372；
      - supabase/_ops 中对第 2 项 a 各函数名的 grep，REGRESSION_20261122035253:209–214；
      - `git diff --stat 6eb48293 61ab1d99`；SQL 迁移 190 个、manifest 193 行。
      - r5 补读：app/smoke/community-post-topics.test.mjs:1–115、account-page-scope.test.mjs:1–34、105–165、helpers/auth-init-harness.mjs:145–155、215–230、community-member-event-writes.test.mjs:1–45；app/src/composables/useAuth.ts:785–800、app/src/pages/publish/index.vue:1000–1018；RUNBOOK.md:24–28、1256–1290；scripts/community-release-checklist-boundary.test.mjs:229–246；supabase/_ops 的 REGRESSION_20260718230000、REGRESSION_20260917_public_content_english、REGRESSION_20261112120000 全文；20260718230000:240–256、20260917034051:60–123；illini-dev-env/lsql-replay.sh:55–75（只读）。
    - `@43b008ea`（docs/community-platform/）：RUNBOOK.md:125–160、765–780；appendix/batch/FINAL.md:2295–2334；STATUS_LOG.md L700–L704（:9146–9202）；DECISIONS.md:3363、3755；ENGINEERING.md:158–170。
- **D-65 第十九批：F 审阅的 4 条 minor（m1–m4）与 FINAL 18 ⑦ 第 11–14 条**（2026-12-16 CT，supervisor 按 D-43 定并写入）：依据是发布负责人 2026-12-15 起「不需要他本人的事由 supervisor 定」，原文见第 0 项。
  - **性质**：本条已并入 supervisor 对 r0 的 13 项裁定（下称「裁定 n」）和评审意见；OMO 照此逐条执行。用户可见的取舍由 supervisor 代发布负责人定，记进 FINAL ⑧。合并、托管库和发布仍等发布负责人。
  - **基准**：代码 main = `6eb48293d1ae72cddf332adbc696cbeba9e7a15d`；E 冻结 head = `61ab1d99b42faecbb3ba5c6728437b784822c5b3`（#392）；F 冻结 head = `670ae84d6f02a1d2986dc8e1a83aff6da58a38b5`（#393，叠在 #392 上）；材料 codex/community-plan-v5 = `f4ed7486af69930593302c2100f2098cb538582d`。**行号规则**：代码行号指 @670ae84d（省略时同此），材料行号指 @f4ed7486。app/package-lock.json、根 package-lock.json、app/package.json、package.json 在 6eb48293 与 670ae84d 之间没有改动，依赖相关行号两处通用。
  - **T0**（supervisor 下发时已填；第 3 项开工前核）：T0 = `2026-12-17T04:45Z`（2026-12-16 22:45 CT）；软截止 = `2026-12-19T04:45Z`（2026-12-18 22:45 CT）；硬截止 = `2026-12-20T04:45Z`（2026-12-19 22:45 CT）（裁定 10）。
  - **记号**：F = `20261216144317_community_public_content_invisible.sql`；E = `20261216021530_community_member_invisible.sql`；PRECHECK_F、VERIFY_F、REGRESSION_F、PRECHECK_E、VERIFY_E 同 D-64；Z_E = `EVENT_INVISIBLE`（app/src/utils/communityEvents.ts:7）；W = `EVENT_SPACE`（同文件 :5，26 个码位）；`<开工日>` = T0 的 UTC 日期（YYYYMMDD）；Fx = 本批代码分支 `codex/community-public-content-followups-<开工日>`；DEP = 依赖分支 `codex/config-semver-<开工日>`；g1–g5 = Fx 上的提交；PR-Fx、PR-DEP = 两个草稿 PR；`$EV` = ~/work/evidence/D65；`$RC` 同 D-63 抬头（D-64 沿用）；`$LOCK` = ~/work/illini-dev-env/.containers.lock。「单跑 <文件>」= `RUN_CMD='cd app && node --test <文件，路径相对 app/>' flock $LOCK $RC <工作树> cmd`，以该步 rc 为准。宿主机有 node（~/.local/opt/node/bin，由 ~/.bashrc 加进 PATH），只有仓库的 pre-push 钩子用它；本批 OMO 自己跑的 node、npm 命令都在容器里跑（$RC 的步骤或 cmd 步，持 `$LOCK`），宿主机上不装任何东西。「G」仍只指下一条前向迁移。
  - **裁定**（supervisor 2026-12-16 定；正文写「裁定 n」即指这里）：
    1. 命名照「记号」：代码分支 Fx、依赖分支 DEP；「G」留给下一条前向迁移。
    2. Fx 在 670ae84d 上新建（不 rebase、不 cherry-pick），装 m1–m4、⑦11、⑦14；DEP 在 6eb48293 上新建，只装锁文件。两个草稿 PR，base 都是 main。PR-Fx 的标题和正文首句写明叠在 #393 上、只在它之后按 supervisor 指定的方式合并。
    3. 本批不加迁移、不改任何冻结文件、不跑 L-SQL。依据：Fx 最终 head 上 `git diff 670ae84d -- supabase scripts/fixtures` 为空，F 的 L-SQL formal 结论（STATUS_LOG L725）带到 Fx。
    4. 根 RUNBOOK 只改 E、F 两节（m1、m4）；C+D 节已发布、钉着，不改。PR-Fx 的合并不与托管库发布挂钩：E、F 的执行脚本都在各自钉住的提交（#392、#393 的 squash）上读 RUNBOOK 节并核 SHA-256，main 上之后的改动不影响它们。正文只写合并顺序（裁定 8），合并不归 OMO。
    5. ⑦11（g3）代发布负责人定，不是条件项：只用已有文案键（plaza.errTitle、plaza.errBody、publish.needTitle），各表单保持现有的报错方式，plaza 发帖框照 SPEC §6.5.3。测试与变异：码位测试遍历全部码位；变异是在 Fx 工作树里原地去掉 EVENT_SPACE 的 `\uFEFF`（记 sha256、改、单跑、恢复、核 sha256）。理由：W 包含 String.prototype.trim 删掉的全部码位，所以把 `.trim()` 检查换成 hasVisibleText 只会收紧，不新增文案。记 FINAL ⑧。软截止砍序：先 g3，再 g5。
    6. cron-monitor 用改法 B（测试 DSN 和两条正则改用一个 36 位数字项目号），源码 api/_cron-monitor.js 不改。
    7. DEP 的依据：材料 RUNBOOK §12 第 8 条只允许 D-16 的变化和 D-41 批准的清单；D-41（2026-11-12）批准不加 --force 的 `npm audit fix` 做的安全修复。semver 6.3.1 → 6.3.2 是不加 --force 的 audit fix 对 GHSA-rfgr-cjwv-66j6 选的范围内补丁，所以 supervisor 裁定它属 D-41，另加 8b 具名例外（第 10 项 e）。DEP 的门禁：`flock $LOCK $RC ~/work/illini-config-semver install typecheck h5 mp mpci test npmaudit` exit 0。锁文件只用 `npx -y npm@11 update semver --package-lock-only --legacy-peer-deps`（第 9 项）生成，逐字段核；npm 改了别的任何东西，或命令非 0 退出，就丢掉结果、停下交 supervisor（不手改，不记【OMO自决】）。出现 GHSA-rfgr-cjwv-66j6 以外的 advisory，推送前停下交 supervisor。
    8. 合并顺序（supervisor 的裁定，不是发布负责人的决定）：#392 → #393（D-64 第 8 项 f）→ PR-DEP → PR-Fx，中间不合别的 PR；合并由发布负责人用 supervisor 的脚本做。PR-DEP、PR-Fx 各自 squash 之前，supervisor 在临时 worktree 里把分支并上 main，不加 --force 推送：
       - PR-DEP：`git merge --no-ff origin/main`；核 `git diff origin/main HEAD` 与 `git diff 6eb48293 <DEP head>` 逐字节相同（只有锁文件改动）。
       - PR-Fx（PR-DEP 之后）：`git merge --no-ff -X ours origin/main`（普通 merge 会冲突：按本批全部改动模拟，`git merge --no-ff origin/main` 报 CONFLICT 的是 RUNBOOK.md、app/smoke/community-public-content-checks.test.mjs、app/smoke/error-copy-boundary.test.mjs、app/src/utils/index.ts、scripts/community-release-checklist-boundary.test.mjs 五个文件（两边都改过的 app/src/pages/publish/index.vue 能干净合并），g5 跳过时少 RUNBOOK.md 和清单测试两个；`-X ours` 的结果与 Fx 自己的 diff 逐字节相同）；核 `git diff origin/main HEAD` 与 `git diff 670ae84d <Fx head>` 逐字节相同，且 `git diff <Fx head> HEAD` 与 `git diff origin/main^ origin/main`（PR-DEP 的 squash；origin/main^ 的树等于 670ae84d 的树）逐字节相同。
       两次都是：推送之后，这个合并 head 的 PR CI 照第 12 项 d 判（除三种「无关」外全绿），再用 `--match-head-commit <这个合并提交的完整值>` squash；PR run 红就停在 squash 之前，交回 supervisor（OMO 的 Fx 预算已关，修复另开一批）。
       这些推送是 supervisor 的，不占 OMO 预算。OMO 只把顺序和核对写进 FINAL ④、⑦，永不自己做。PR-DEP、PR-Fx 的这两次并入和它们的 squash，都在 OMO 材料第三次推送（第 12 项 f）之后或 OMO 报告停下之后才做，所以裁定 12 不需要接受它们。
    9. ENGINEERING.md:223 的过时行号与 §5.2 两行新行同一提交改。
    10. T0 由 supervisor 下发时以 UTC 和 CT 填；软截止 T0 + 48 h，硬截止 T0 + 72 h。
    11. 预算：Fx ≤ 3 次代码推送（第一次在最终门禁之后，最多两次修 CI）；DEP ≤ 2；草稿 PR 2 个；材料 ≤ 3。要再多的，停下等 supervisor。
    12. 批次期间的移动：发布负责人随时可能跑 supervisor 的合并脚本。从第 0 项的 PR 核对、开工核对（第 3 项 b）起，到每次推送（代码、开 PR、改正文、材料）之前，OMO 都 `git fetch origin`，只接受下列状态，记进 STATUS_LOG 后继续：
       - origin/main = 6eb48293；或 6eb48293 加一个树等于 61ab1d99 树的提交；或再加一个树等于 670ae84d 树的提交；
       - F 的分支 head = 670ae84d，或一个 merge commit：第一父是 670ae84d、树等于 670ae84d 的树；
       - E 的分支 head = 61ab1d99；
       - #392、#393 为 OPEN（草稿或已转 ready），head 不变（#392 = 61ab1d99；#393 = 670ae84d 或上面那个 merge commit）；或 #392 MERGED、#393 仍 OPEN（草稿或 ready，head 同上）；或按 #392、#393 的顺序都 MERGED。某个 PR 显示 MERGED 之后，它的 head 分支可以不在远端。照记看到的是哪一种。
       其余任何移动（main 上的别的提交、E 的分支移动、PR 未合并就关闭、#393 先于 #392 合并）：停下，本地提交保留，报告。#392 合并后，PR-Fx 与 main 冲突，GitHub 在 supervisor 做裁定 8 的合并之前不生成 merge ref。所以推送后 `gh pr view <PR-Fx> --json mergeable` 每 30 秒查一次、最多 10 次：结果是 CONFLICTING，或 10 次后仍是 UNKNOWN 而这个 head 没有 pull_request run，就把输出记进 STATUS_LOG，记【PR CI 待 supervisor 并入 main】，这一条满足 PR-Fx 的 PR CI 完成线。PR-DEP 的 PR CI 必须跑并通过（它与 main 干净合并）。
    13. Fx、DEP 都不碰 .github/、vercel.json（零 diff），ci.yml 不改。
  - **改已有断言、钉值或测试辅助，只限下面这些**（其余已有断言、各测试文件的加载器和 scripts/fixtures/ 一个字节不改）：
    - scripts/community-release-checklist-boundary.test.mjs:263：`'The ledger read in the second line above gives the starting step:'` 换成第 8 项的 F 节新起点句；E、F 两条测试（:197–231、:233–271）只追加第 8 项写的断言。
    - api/_cron-monitor.test.mjs:19、:135 两处 DSN 的项目号 `4507`，以及 :143、:189 两条正则里的 `4507`，换成第 7 项的 36 位项目号；这四行其余字节不改。
    - app/smoke/error-copy-boundary.test.mjs、app/smoke/community-public-content-checks.test.mjs：只在文件末尾追加新测试。
    - app/smoke/community-board-deeplink.test.mjs（g3，同一提交）：:193–215 的依赖对象里加一个 `hasVisibleText`，绑定的是照 community-public-content-checks.test.mjs:6–25 的写法从 app/src/utils/communityEvents.ts 加载的真实函数（不写替身）；只加这个键和加载它所需的最少几行，断言不改。原因：:174 那条测试从 plaza/index.vue 里取出 onSubmitPost 的源文字，用固定依赖对象跑（话题模式），g3 之后不加这个键就报 ReferenceError。
    - 新增测试文件 app/smoke/community-required-visible-forms.test.mjs（g3）。
  - **根 RUNBOOK.md 只改**：E 节 :880–882 的只读请求句、:909 句末「The same read gives the starting step in the table below.」那一句、:944 的第二格；F 节 :972–974 的只读请求句、:1035 的第二格、:1042。其余各节、各表、开关节、索引表都不改。E、F 两节的三张表（迁移字节、指令、步骤）和 Before every run 各行一个字节不改，唯一例外是 E 节 :909 句末那一句；该行到「; otherwise stop.」为止的前缀不改。
  - **材料只改**：STATUS_LOG.md 只追加；STATUS.md :5、:8 和 :16 之前插入新节；ENGINEERING.md §5.2 的 :223 和 :234 之后；材料 RUNBOOK.md §3 表（:143–144 及其后新行）、§12 6b（:774）、§12 8b（:776）；FINAL.md 在 :2475（文件末尾）之后追加第十九批。DECISIONS.md 由 supervisor 写入，OMO 不改。
  - **【硬】冻结**（一个字节不改）：D-64 抬头【硬】冻结的全部文件；F、PRECHECK_F、VERIFY_F、REGRESSION_F（sha256 见 STATUS_LOG L730）；manifest.sha256 第 1–194 行；清单测试 FROZEN 里已有的全部值。冻结检查命令照 D-64 第 8 项 b，列表末尾加 F 的四个文件，manifest 前缀改成 194 行，基准换成 670ae84d；另加：`git diff -U0 670ae84d <Fx head> -- scripts/community-release-checklist-boundary.test.mjs | grep '^@@'` 的旧行号只落在 :263 和 E、F 两条测试内（:197–271），FROZEN（:29–45）没有 hunk。
  - **其余规则一条都不放开**，唯一的具名例外是材料 RUNBOOK §12 8b 为 DEP 加的一条（第 10 项 e）。照 D-64 抬头最后一条：不碰托管库和凭据；不合并、不转 ready、不改 base、不 rebase、不 force；calendars.illinois.edu、caaciorg.com 不请求；COMMUNITY_SYNC_CAMPUS_EVENTS 不设；新增源码和测试行只用 ASCII，码位写转义；安全分类器截断就停下报告、不改写重试；公开文字不写邮箱、令牌、带密钥的 URL、人名、家目录绝对路径、生产项目 ref、执行脚本的路径或内容。另加：#392、#393 两个 PR 和它们的分支，OMO 只读，不推送、不评论、不改。

  0. **背景**。下面两段逐字照抄进 STATUS 新节「第十九批开工背景（D-65 第 0 项，逐字照录）」（插在 STATUS.md:16「第十八批开工背景」之前，现有行一字不动），第一段进 STATUS_LOG L733，第二段进 L734（第 10 项 a）。照抄前先 `git fetch origin`，再用 `gh pr view 392 --json state,isDraft,headRefOid`、`gh pr view 393 --json state,isDraft,headRefOid` 核两个 PR：不属于裁定 12 接受的状态，就停下、保留本地提交、报告，不写 L733–L734，也不写 STATUS 新节；属于但与第一段不同的，在 L733 末尾和 STATUS 新节末尾各另起一行写看到的状态，注明「裁定 12 接受」。
     - D-64 收尾之后的现场（supervisor 2026-12-16 核实，OMO 照录）：
       ① #392（E）、#393（F）是 OPEN 草稿，head 分别是 61ab1d99、670ae84d；都没有合并，也没有应用到任何托管库。supervisor 写好并测过一份合并脚本，由发布负责人在本批期间任何时候都可能跑：先合 #392，再照 D-64 第 8 项 f 把 F 的分支并上 main，再合 #393。跑完后，main = 6eb48293 + 一个树等于 61ab1d99 的 squash + 一个树等于 670ae84d 的 squash；F 的分支 head 是第一父 670ae84d、树等于 670ae84d 的 merge commit。
       ② supervisor 执行脚本用的 SQL 端点以数据库属主身份执行（staging 只读核过：current_user、session_user 都是 postgres；VERIFY_F 调用的两个 private 函数属主是 postgres）。只读角色能否执行它们，没有在托管库上测；说它不能，依据是 F:40 的 REVOKE。
       ③ E、F 的执行脚本都在各自钉住的提交（#392、#393 的 squash）上读 RUNBOOK 节并核 SHA-256；main 上之后的 RUNBOOK 改动不影响它们。
       ④ W（communityEvents.ts:5，26 个码位）包含 String.prototype.trim 删掉的全部码位，所以 x.trim() 为空时 hasVisibleText(x) 一定为 false。
       ⑤ node-semver advisory GHSA-rfgr-cjwv-66j6 于 2026-12-15T21:16:58Z 发布。它之前最后一次 schedule run（2026-12-15T06:14Z，6eb48293）的审计步骤通过。#392 合并后 main 的第一次 push run，预计只因这一条 advisory 在审计步骤失败；D-64 第 8 项 f 允许这样，直到依赖 PR 合并。
       ⑥ F 的独立评审（四个视角）0 blocker、0 major，4 条 minor m1–m4；它们和 FINAL 18 ⑦11–14 是本批范围。
     - 发布负责人定的和本批范围来源：自 2026-12-15 起发布负责人在考试，请 supervisor 定所有不需要他本人的事，合并、托管库操作和发布仍等他；2026-12-11「全部照建议（推荐）」，含 ci.yml 的过时注释不改（ci.yml 保持零 diff）。本批范围 = F 评审的 m1–m4 + FINAL 18 ⑦11–14；⑦15 条件未到。
     - 完成线：STATUS 新节存在，除 gh 核对另起的行以外与上面两段逐字相同。

  1. **现状（起草时已核，只读）**
     - a. **m1（只读请求没写角色）**：F 节 RUNBOOK.md:972–974 写「send each PRECHECK and VERIFY as its own read-only request」，没写端点和角色；E 节 :880–882、C+D 节 :777–779 是同一句。VERIFY_F:87 `IF private.public_content_judgment(E'a\u200Db') …`、:138 `PERFORM private.assert_public_content_visible(expected.input, 'probe');` 直接调两个函数，而 F:40 把它们的 EXECUTE 从 PUBLIC、anon、authenticated、service_role 收回。VERIFY_E、VERIFY_D、VERIFY_cap 不调函数（VERIFY_reply:31 那处是注释）。没有测试钉「own read-only request」这一句。
     - b. **m2（zh-Hant 落到通用文案）**：app/src/utils/index.ts:284 先 `toLowerCase()`，:323 `/^public_write_boundary:[a-z0-9_]+_invisible$/` 不收 `-`，所以 `…_i18n_zh-hant_invisible` 匹配不上 :323。服务端拒绝（code 22023）之后走 :408 的 SQLSTATE 分支，显示通用文案「操作失败」并报 Sentry；没有 code 的 Error 会在 :439 原样显示 sentinel。:394 的 MACHINE_SENTINEL 测的是没转小写的原串，类 `[a-z0-9]` 不收 `H` 和 `-`，所以这个 sentinel 从来走不到那里。F:78 收 `'zh-Hant'`，F:85、:92 拼 `field_name || '_' || entry.key`；publicResource.ts:5 的 `I18N_KEYS` 也收 `'zh-Hant'`。error-copy-boundary.test.mjs:407–423 只列了 `en`、`zh`。
     - c. **m3（两处客户端行为没有会变红的测试）**：communityEvents.ts:8 `hasVisibleText` 先去 Z_E 再去 W；现有测试（community-public-content-checks.test.mjs:32–37）的输入都不含 W，而 contentSafety.ts:183 的 `trim()` 会削掉首尾的 W，所以只有「Z_E 中间夹 W」或 trim 不削的 W（U+0085）能区分。contentSafety.ts:198 的判断副本与 :203 `hasSuspiciousLink(judged)`：:160 `URL_ANY` 要求 `www.` 连着，所以 `'www\u200B.evil.com'` 原串不命中、判断副本命中。现有测试没有链接用例。
     - d. **m4（起点句与 PRECHECK 失败行）**：F 节 :1002 按名字读的是 E 的 stem，:1042「The ledger read in the second line above gives the starting step:」后的起点表 :1044–1047 却按 F 的 stem 查。E 节 :909「…; otherwise stop. The same read gives the starting step in the table below.」那次读的是 C、D 的 stem，起点表 :951–954 按 E 的 stem 查。「| PRECHECK fails | Nothing of this migration applied | … |」在 :944（E）、:1035（F）：F 已应用而账本缺 F 时，PRECHECK_F 报 `community_public_content_invisible_precheck_already_applied`（PRECHECK_F:16），第二格与事实相反；Next 格「Stop.」不变。测试钉的位置：清单测试 F 节 :247–252（Before every run）、:254–264（散文 9 句，**:263 就是要改的那句**）、:266–267（失败表第一列）、:268、:270；E 节 :210–216（:212 只钉到「; otherwise stop.」）、:227–228、:230。失败表第二、三列没有测试钉。C+D 节 :777–779 有同样的只读请求句，:852 有同样的第二格；照裁定 4 不改（已发布、钉着，RUNBOOK 写明不再跑），记进 FINAL ⑦（第 12 项 g）。
     - e. **⑦11**：plaza/index.vue:1891–1892 的提交校验、:1234–1235 的清错 watch，publish/index.vue:996、publish/edit.vue:850 的标题检查，都用 `.trim()`；只含 Z_E/W 的输入能过，之后由 checkContent 拒绝，显示 content_required 文案。plaza 的字段下方错误已有（:618、:623、:635，SPEC §6.5.3，SPEC.md:540–545）。
     - f. **⑦12**：ENGINEERING.md §5.2（:223–234）没有 `public_write_boundary:<field>_invisible` 和 `moderation_block:invisible_only`；:223 写的 `index.ts:271`，在 670ae84d 上是 :281。
     - g. **⑦13**：app/package-lock.json 只有一份 semver：`node_modules/semver` 6.3.1；6 个依赖者都写 `^6.3.1`；`latest-6` = 6.3.2。基线审计只有 GHSA-rfgr-cjwv-66j6 这一条。PR 改了 `app/package(-lock)?.json` 时，ci.yml:145–163 才跑审计，审计在必过的 Boundary regressions job 里。仓库所有安装都带 `--legacy-peer-deps`（ci.yml 各 job、vercel.json buildCommand、run-checks.sh 的 install 步），app/.npmrc 里没有这个设置；不带这个参数时，npm@11 在 @dcloudio/vite-plugin-uni 的 peer vite@5.2.8 处报 ERESOLVE，锁文件不变（评审在 6eb48293 上实测）。
     - h. **⑦14**：api/_cron-monitor.js:95 用 randomUUID 生成 check_in_id 并写进日志；测试 DSN 的项目号是 `4507`（:19、:135），:143、:189 断言日志不含 `4507`，所以 id 偶尔含 `4507` 时测试变红（STATUS_LOG L727 的那次）。`destination()`（:30–39）接受任意长度的数字项目号。api/_cron-release.test.mjs:26、api/_delete-account.test.mjs:756、api/_resend-webhook-boundary.test.mjs:17、api/_sentry-report-boundary.test.mjs:23/:102/:120 也用 4507 DSN，但都不拿它去反向匹配随机 id，所以不改。
     - i. **main 分支保护**：strict；必过 Type-check、Build H5、Build mp-weixin、Boundary regressions；线性历史；对管理员同样生效。

  2. （r0 的方案已拆进第 4–9 项和第 12 项 g；本项无操作、无完成线。）

  3. **开工对账与基线（不推送，在其他各项之前做）**
     - 先核抬头「T0」一行已是具体时刻，不是尖括号占位；还是占位就停下报告，不按本地开工时刻推算。
     - 顺序：先做 b ⑥（材料 fetch、diff --stat 核对、merge --ff-only），再做第 0 项的 fetch 与 gh 核对（即 b ①，照裁定 12），再写第 10 项 a 的 L733、L734；本项的其余 STATUS_LOG 记录从 L735 起，先写【supervisor 指示】（含 b ① 的输出），然后做 a、b ②–⑤。
     - a. 原文归档：正式 D-65 全文逐字存为 `$EV/D-65.md`，记 sha256。目标和唯一的 3600 秒续跑提醒照 D-64 第 8 项 h（先 list，只留一个）。
     - b. 核对：
       - ① `git fetch origin` 之后，origin/main、E、F 两个分支和 `gh pr view 392/393 --json state,isDraft,headRefOid` 的结果属于裁定 12 接受的状态（照记是哪一种）；
       - ② 远端没有 Fx、DEP 两个分支；
       - ③ 进程、容器、monitor、子任务都是 0；
       - ④ worktree list 与材料 RUNBOOK §3 对表（confirm-e-61ab1d99 已不在）；
       - ⑤ ~/work/evidence/D64/baseline.sh、gate.sh、ciboundary.sh 复制到 `$EV`，源文件的 sha256 记进 STATUS_LOG。副本只允许这些改动：三个文件里 `~/work/evidence/D64` 一律换成 `~/work/evidence/D65`（含 EV=、ciboundary.sh 的 ci/ 目录和 runs/receipts.txt）；baseline.sh 的 `R=` 换成 ~/work/confirm-f-670ae84d、`H=` 换成 670ae84d6f02a1d2986dc8e1a83aff6da58a38b5，删掉 `step lsql …` 那一行；gate.sh 的 `R=` 换成 ~/work/illini-public-content-followups（H 由参数给）。其余字节不改。每个副本对源文件的 `diff -u` 记进 STATUS_LOG；`grep -c 'evidence/D64'` 三个副本都是 0。任一源文件不存在就停下。
       - ⑥ `git -C ~/work/illini-docs fetch origin`：`git diff --stat f4ed7486 origin/codex/community-plan-v5` 只涉及 DECISIONS.md（supervisor 写入 D-65 的提交），否则停下；然后 `git -C ~/work/illini-docs merge --ff-only origin/codex/community-plan-v5`，再做 b ①、写 L733（见上面「顺序」）。其他材料文件的行号基准仍是 f4ed7486。
       任一不符就停下报告。
     - c. 建工作树（umask 022，目录 755）：~/work/illini-public-content-followups（Fx，`worktree add -b <Fx> … 670ae84d`）、~/work/illini-config-semver（DEP，`-b <DEP> … 6eb48293`）、detached 的 ~/work/confirm-f-670ae84d（基线）。不管那时 main 在哪，三者的 HEAD 都分别核等于 670ae84d、6eb48293、670ae84d 的完整值。然后 `flock $LOCK $RC ~/work/illini-public-content-followups install`（rc 0），第 4–8 项的单跑和变异都用这份 node_modules。
     - d. 基线（confirm-f-670ae84d 上，`bash $EV/baseline.sh`）：全量、marketplace-responsive.spec.ts:699 跑六十轮、CI 边界，各记 B_* 值。预计 TEST 3176/3175/0/1（同 L730），smoke 824 过 1 跳过，B_AUDIT 只有 GHSA-rfgr-cjwv-66j6。B_AUDIT 若另有 2026-12-15T21:16:58Z 之后发布的 advisory，记下各自的 id 和发布时刻进 STATUS_LOG，继续 Fx，DEP 照裁定 7 在第 9 项停下；其余不一致照下面完成线停下。
     - 抖动规则（本项基线和第 9 项 DEP 门禁都适用）：唯一的红是 api/_cron-monitor.test.mjs、且日志里的 check_in_id 含 `4507` 时，在同一 head 上重跑一次，以重跑结果为准，两份日志都留。
     - 完成线：核对都符；基线与预计一致（不一致就停下报告）；都记进 STATUS_LOG。

  - **第 4–8 项的变异一律原地做**（照 D-64 mut-f1、mut-f2）：在 Fx 工作树里、本项改动未提交时做；变异前记 `git status --porcelain` 和被改文件的 sha256，改一处，单跑写明的测试文件，恢复，核 sha256 与变异前相同、`git status --porcelain` 不变。本项的测试和全部变异都按期望之后才提交。不用导出副本。

  4. **g1：m2，zh-Hant 的 _invisible 落到 content_required（Fx）**
     - 改：app/src/utils/index.ts:323 的正则改成 `/^public_write_boundary:[a-z0-9_-]+_invisible$/`；只改这一行。
     - 测试：在 app/smoke/error-copy-boundary.test.mjs 末尾追加一条，en、zh 两种语言下：
       - `public_write_boundary:post_content_i18n_zh-Hant_invisible`、`public_write_boundary:comment_content_i18n_zh-Hant_invisible`、`public_write_boundary:item_title_i18n_zh-Hant_invisible` 都等于 content_required 的文案；
       - 对照一：`public_write_boundary:post_content_i18n_zh-Hant_invisible:x` 不等于 content_required 的文案（锚 `$`）；
       - 对照二：`public_write_boundary:post_content_i18n_zh-Hant_language_shape` 不等于 content_required 的文案；
       - 三条 sentinel 和两条对照都用两种形状各断言一次：`new Error(s)`，和服务端实际发来的 `{ message: s, code: '22023' }`（走 :408 的 SQLSTATE 分支）。
     - 变异：① 正则改回 `[a-z0-9_]+` → 新测试变红（node:test 停在第一条 sentinel 的第一个断言）；② 去掉 `$` → 对照一变红。每次恢复后核 index.ts 的 sha256。
     - 完成线：单跑 smoke/error-copy-boundary.test.mjs rc 0；两条变异按期望。

  5. **g2：m3，W 与判断副本链接检查的测试（Fx）**
     - 改：只在 app/smoke/community-public-content-checks.test.mjs 末尾追加两条测试，源码不改。
     - 测试一「Z_E 中间夹的 W 也不算可见」：`hasVisibleText('\u200B \u200B')`、`hasVisibleText('\u200B\u3000\u200B')`、`hasVisibleText('\u0085')` 都是 false；`checkContent('\u200B\u3000\u200B', REQUIRED).category` 是 `'invisible_only'`；对照：`hasVisibleText('\u200B a')` 是 true。
     - 测试二「judgeCopy 对判断副本做链接检查」：`checkContent('www\u200B.evil.com', { kind: 'post', judgeCopy: true }).category` 是 `'suspicious_link'`；`checkContent('www\u200B.evil.com', { kind: 'post' }).ok` 是 true。
     - 变异：① communityEvents.ts:8 去掉 `.replace(EVENT_SPACE, '')` → 测试一在第一个断言处变红；② contentSafety.ts:203 改回 `hasSuspiciousLink(s)` → 测试二第一条变红。每次恢复后核 sha256。
     - 完成线：单跑 smoke/community-public-content-checks.test.mjs rc 0（新增两条通过）；两条变异按期望。

  6. **g3：⑦11，表单必填检查改用 hasVisibleText（Fx；裁定 5）**
     - 改：六处判断换成已有的 `hasVisibleText`（communityEvents.ts:8）：
       - plaza/index.vue:1234、:1235（watch 里写成 `if (hasVisibleText(value))`）；
       - plaza/index.vue:1891、:1892（`!hasVisibleText(composerTitle.value)`、`!hasVisibleText(composerText.value)`）；
       - publish/index.vue:996、publish/edit.vue:850（`if (!hasVisibleText(form.title))`）。
       三个文件各加一行 `import { hasVisibleText } from '../../utils/communityEvents'`。文案和报错方式都不变（plaza 显示在字段下方，publish、edit 仍弹 toast）。
     - 刻意不改：plaza 的 legacy 动态模式 :1901、:1979（不在 SPEC §6.5.3 内）；:1915（话题模式，在 :1891 的 errors 检查返回之后，g3 后只含 Z_E/W 的标题走不到它）；:1217、:1709（判断草稿是否为空，不是输入校验）；publish/index.vue:1014（选填的描述）；publish/index.vue:456（判断草稿有没有改动）、app/src/components/ListingPreview.vue:13（预览里的标题占位，两种发布表单都显示它）：都不是输入校验，g3 之后只含 Z_E/W 的标题在 :996、:850 提交前就被拒；publish/index.vue:1121–1122、edit.vue:936–937（发送前 trim 取值，不是检查）；评论框（plaza/index.vue:2284、:556、:559，post/index.vue:1145、:351、:354）。评论框不改的原因：没有字段错误界面，SPEC §6.5.3 只管发帖框；只含 Z_E/W 的评论仍由 checkContent 拒绝，显示 content_required 文案。这一条和动态模式 :1901、:1979 一起记进 FINAL ⑦（第 12 项 g）。
     - 已有测试：community-board-deeplink.test.mjs 照抬头清单加 `hasVisibleText` 依赖，同一提交。已核不受影响：community-composer-status.test.mjs:84（update 模式，走不到 :1891）、community-restricted-account.test.mjs（不绑 onSubmitPost）、community-post-topics.spec.ts:131–150、:165–190（H5 用例，输入都是可见文字，没有只由 Z_E/W 组成的值，:182 是中文正文；g3 对它不改变什么；必须在最终门禁的 smoke 步里保持绿）。本批不为 g3 加 H5 用例：语法树测试和码位测试已钉住六处判断和 hasVisibleText 的码位集合。publish、edit 的 needTitle toast 没有可见文字测试，语法树测试是它们唯一的覆盖。
     - 测试：新文件 app/smoke/community-required-visible-forms.test.mjs。communityEvents.ts 照 community-public-content-checks.test.mjs:6–25 的写法，从 ../src 读取并编译；语法树断言照该文件 :84–104 的写法：
       - plaza/index.vue：onSubmitPost 里 `const errors = { … }` 的 `title`、`body` 初值源文字分别是 `!hasVisibleText(composerTitle.value)`、`!hasVisibleText(composerText.value)`；`watch(composerTitle, …)`、`watch(composerText, …)` 回调里 if 的条件是 `hasVisibleText(value)`；
       - publish/index.vue、publish/edit.vue：consequent 里弹 `t('publish.needTitle')` 的那个 if，条件是 `!hasVisibleText(form.title)`；
       - 三个文件都 import 了 hasVisibleText；
       - 测试分条：每个 .vue 文件一条（含它的 import 断言），码位一条；
       - 码位测试：遍历 U+0000–U+10FFFF，`String.fromCodePoint(cp).trim() === ''` 的码位共 25 个；每一个单字符的 `hasVisibleText` 都是 false。
     - 变异：
       - ①–③ 每个文件改回 `.trim()` 一次（plaza :1891、publish :996、edit :850），各自只红对应文件的那一条测试（node:test 停在该测试第一个失败的断言）；恢复后核 sha256。
       - ④ 照裁定 5：原地把 communityEvents.ts:5 的 EVENT_SPACE 去掉 `\uFEFF`（记 sha256、改、单跑新测试文件、恢复、核 sha256）→ 只红码位测试。新测试从 ../src 编译的就是这个文件，不另做导出副本（见第 4 项前的规则）。
       - ⑤ plaza :1892 改回 `!composerText.value.trim()` → 只红 plaza 那一条；⑥ plaza :1234 的 watch 条件改回 `value.trim()` → 只红 plaza 那一条。各自恢复后核 sha256。
     - TEST 增量：新文件里的条数；community-board-deeplink.test.mjs +0。
     - 完成线：单跑新测试文件、smoke/community-board-deeplink.test.mjs、smoke/community-composer-status.test.mjs 都 rc 0；六条变异按期望；H5、mp-weixin 构建通过（门禁里的 h5、mp 两步）。

  7. **g4：⑦14，cron-monitor 测试的确定性（Fx；裁定 6）**
     - 改：api/_cron-monitor.test.mjs:19、:135 两处 DSN 的项目号，以及 :143、:189 两条正则里的 `4507`，都换成 `450745074507450745074507450745074507`（36 位）；源码不改。check_in_id 是 32 位十六进制，不可能含 36 位的子串。其余四个用 4507 DSN 的测试文件（第 1 项 h）不改。
     - 变异（原地，见第 4 项前的规则）：
       - ① 把 api/_cron-monitor.js:95 的 id 写死为 `'00000000000045078000000000000000'`：先在测试文件还没改时单跑 ../api/_cron-monitor.test.mjs → :143 和 :161 那五条红；再改好测试文件、源码仍是变异状态时单跑 → 25 条全绿；恢复源码。这一条的 `git status --porcelain` 前后比较，唯一允许的差别是 api/_cron-monitor.test.mjs（本项的改动）。
       - ② 在 api/_cron-monitor.js:80–81 check-in 那次 diagnostic 调用里加字段 `project: endpoint.split('/')[4]`（只写项目号，不含 `https` 和 key）→ 新测试 :143 因长项目号变红，:161 那五条在 :182（字段集合）变红。
     - 完成线：单跑 ../api/_cron-monitor.test.mjs rc 0；两条变异按期望；单跑 ../scripts/user-email-language-boundary.test.mjs、../api/_blocked-email-boundary.test.mjs rc 0。

  8. **g5：m1、m4，根 RUNBOOK 的 E、F 两节（Fx；裁定 4）**
     - 改（英文照写）：
       - F 节 :972–974：把「send each PRECHECK and VERIFY as its own read-only request」改成「send each PRECHECK and VERIFY as its own request through the Management API SQL endpoint as the database owner, not through a read-only role: VERIFY_20261216144317_community_public_content_invisible.sql calls two private functions whose EXECUTE this migration revokes from PUBLIC and the API roles and grants to no other role, so step 3 needs the owner. Each file still opens its own read-only transaction.」；后面「Before sending a PRECHECK or VERIFY, check that …」原样保留。
       - F 节 :1035 第二格改成「This run changed nothing; `community_public_content_invisible_precheck_already_applied` means F was applied before this run」，第一、三格不改。
       - F 节 :1042 改成「A ledger read by name for `20261216144317_community_public_content_invisible` gives the starting step:」。
       - E 节 :880–882 改成「send each PRECHECK and VERIFY as its own request through the Management API SQL endpoint as the database owner, the same way as the public-content invisible-text release below, so that both pending releases are sent alike. Each file still opens its own read-only transaction.」（不写函数，不写只读角色测过）。
       - E 节 :909 句末那一句改成「A ledger read by name for `20261216021530_community_member_invisible` gives the starting step in the table below.」（「; otherwise stop.」及之前的前缀不改）。
       - E 节 :944 第二格照 F 的改法写 `community_member_invisible_precheck_already_applied`（PRECHECK_E:25、:32）。
     - 测试：F 那条：:263 换成 F 节新起点句，另追加角色句、PRECHECK fails 行第二格含 `already_applied` 两条断言；E 那条追加角色句、起点句、PRECHECK fails 行第二格含 `already_applied` 三条断言。其余已有断言不改。
     - 变异（原地，见第 4 项前的规则；单跑 ../scripts/community-release-checklist-boundary.test.mjs）：
       - ① F 节 :1042 改回旧句 → F 那条红；
       - ② 删掉 F 节角色句 → F 那条红；
       - ③ E 节 :909 句末改回 → E 那条红；
       - ④ 删掉 E 节角色句 → E 那条红；
       - ⑤ F 节 :1035 第二格改回「Nothing of this migration applied」→ F 那条红；
       - ⑥ E 节 :944 第二格同样改回 → E 那条红。
     - 完成线：单跑清单测试 rc 0，6 条全绿；六条变异按期望；`git diff -U0 670ae84d -- RUNBOOK.md | grep '^@@'` 的 hunk 只落在 :880–882、:909、:944、:972–974、:1035、:1042。

  9. **DEP：⑦13，semver 6.3.1 → 6.3.2（DEP 分支；裁定 7）**
     - 改：`RUN_CMD='cd app && npx -y npm@11 update semver --package-lock-only --legacy-peer-deps' flock $LOCK $RC ~/work/illini-config-semver cmd`（容器里在 DEP 工作树的 app/ 下跑；不装 node_modules，不改 package.json）。必须带 `--legacy-peer-deps`：仓库所有安装都带这个参数，不带的话 npm@11 报 ERESOLVE，锁文件不变（第 1 项 g）。
     - 核对：
       - 这一步的 rc 是 0（裁定 7 核的退出码就是它）；
       - `git diff --numstat` 只有 app/package-lock.json；
       - JSON 逐条比：只有 `packages["node_modules/semver"]` 的 `version`（6.3.1 → 6.3.2）、`resolved`、`integrity` 变了，没有别的条目或顶层键变；6 个依赖者的 `^6.3.1` 原样。
       不符就丢掉结果，停下交 supervisor（裁定 7）。
     - 门禁：`flock $LOCK $RC ~/work/illini-config-semver install typecheck h5 mp mpci test npmaudit` exit 0（抖动规则见第 3 项）。预计 npmaudit 0 个 advisory；对照：基线 B_AUDIT 红在 GHSA-rfgr-cjwv-66j6。出现别的 advisory，推送前停下交 supervisor。
     - 提交：一个，`chore(deps): semver 6.3.2 for GHSA-rfgr-cjwv-66j6`；正文写明只改锁文件这一个条目、6 个依赖者的范围不变。
     - 草稿 PR：base main，正文英文：只改锁文件；按 supervisor 的顺序在 #392、#393 之后、PR-Fx 之前合并；审计在 PR CI 里跑。
     - 完成线：锁文件恰好三个字段变了；本地门禁 exit 0；PR-DEP 的 PR CI 除第 12 项 d 的三种「无关」外没有失败，且 Boundary regressions 的审计步骤跑过并通过（这一步没有例外）。

  10. **材料（只追加；只改写明的位置）**
      - a. STATUS_LOG.md：原 9604 行不动，在 L732（:9588–9604）之后追加。L733 照录第 0 项第一段 ①–⑥（末尾可有第 0 项写的「裁定 12 接受」一行）；L734 照录第 0 项第二段；从 L735 起是第 3 项的记录。号位被占就顺延，不覆盖。核对：`n=$(git show f4ed7486:docs/community-platform/STATUS_LOG.md | wc -c); cmp -n "$n" <(git show f4ed7486:docs/community-platform/STATUS_LOG.md) docs/community-platform/STATUS_LOG.md` exit 0；新增行里 `^### L733 `、`^### L734 ` 各 1 个。
      - b. DECISIONS.md：D-65 由 supervisor 插在 D-64 最后一行（:4166；:4167 是空行）之后、「## 待定」（:4168）之前；OMO 不改。核对：`git diff -U0 f4ed7486 -- docs/community-platform/DECISIONS.md | grep '^-' | grep -v '^--- '` 无输出。
      - c. STATUS.md（材料第二次推送，与 FINAL 同一提交）：第 0 项的新节插在 :16 之前；:5 的 next_task_id 和 :8 的本批摘要按 D-65 写。核对：hunk 旧行号只落在 5、8、15（插入）。
      - d. ENGINEERING.md（⑦12，材料第二次推送；裁定 9）：
        - :223 的 `app/src/utils/index.ts:271` 改成 `:281`；
        - §5.2 表 :234 之后加两行：`public_write_boundary:<field>_invisible`（含 `<field>_i18n_<lang>_invisible`）| F 的 `private.assert_public_content_visible`（由 `assert_i18n_payload`、`enforce_public_write_payload_boundary`、`validate_post_topic` 调用），客户端映射到 content_required；`moderation_block:invisible_only` | 客户端 checkContent 的 requireVisible（contentSafety.ts:196），映射到 content_required。
        - 核对：hunk 只在 :223、:234。
      - e. 材料 RUNBOOK.md（材料第一次推送；§3 里 Fx、DEP 两行的 PR 号在第二次推送补）：
        - §3：:143 F 那一行项目格末尾补「D-65 起只读，OMO 不再推送（合并前的并入 main 归 supervisor）」；:144 confirm-e 那一行照 :142 写成「已 remove」；:144 之后加 Fx、DEP、confirm-f-670ae84d 三行（写法照 :143–144；第一次推送时，Fx、DEP 两行在 :143 写「草稿 PR #393」的位置写「草稿 PR 待开」，第二次推送只把它换成「草稿 PR #<实际号>」）。
        - §12 6b（:774）：分支列表在 codex/community-public-content-invisible-… 之后加 Fx、DEP 两个分支名（写实际日期）。
        - §12 8b（:776）：在 D-53 那条例外之后加「（例外：DECISIONS D-65 第 9 项，只限分支 codex/config-semver-<开工日> 上把 app/package-lock.json 的 node_modules/semver 从 6.3.1 升到 6.3.2，只改 version、resolved、integrity 三项，不改 package.json、不改 overrides；属 DECISIONS D-41 批准的不加 --force 的 audit fix 范围，supervisor 按发布负责人 2026-12-15 的授权批准，修 GHSA-rfgr-cjwv-66j6）」（写实际日期）。
        - 9c 不加例外（本批没有迁移）。
        - 核对：`git diff -U0 f4ed7486 -- docs/community-platform/RUNBOOK.md | grep '^@@'` 的旧行号只落在 143–144、774、776。
      - f. FINAL.md：在 :2475（文件末尾）之后追加「## 第十九批（D-65）」八节，内容见第 12 项 g。
      - 完成线：材料第一次推送里有 L733–L734、第 3 项的记录和 e 的改动（Fx、DEP 的 PR 号除外，见第 12 项 c 的第二次推送），上面各项核对都通过。

  11. **⑦ 其余各条（FINAL.md:2448–2462）本批的去向**
      - ⑦1 旧无标题动态的占位：不做，要靠原子发布契约（D-64 裁定 2）。
      - ⑦2 ci.yml:521–522：不做；本批 `.github/` 零 diff（裁定 13）。
      - ⑦3 全局 normalize 类、wechat-login.js:388、remoteModerate 收原文、dupKey：不做。
      - ⑦4 rideshare 路线字段：不做。
      - ⑦5 campus_check_idx：不做，本批没有迁移。
      - ⑦6 `?eventId=`：不做。
      - ⑦7 private-chat-media.spec.ts:101：继续观察。
      - ⑦8 回复开关再关：条件未到。
      - ⑦9 已知限制：不做（D-64 裁定 3 保留）。
      - ⑦10 客户端翻译补写被拒只 console.warn：不做。
      - ⑦15（FINAL 17 ⑦5、⑦8）：本批不会收到两库 E 第 6 步的回执（发布等发布负责人），直接记【条件未到，跳过】。
      - ⑦11–⑦14：见第 6、4/5/8、10 d、9、7 项。

  12. **提交顺序、门禁、推送、截止、收尾**（写法照 D-64 第 7、8 项）
      - a. 提交顺序：Fx 上 g1 → g2 → g4 → g5 → g3；DEP 上一个提交。一个提交只装写明的项，每项先过本项测试和变异再提交。另允许修 CI 提交（只改让 PR CI 变红的那几处）。
      - b. 门禁（Fx 最终 head）：`bash $EV/gate.sh <标签> <Fx head 完整值>`（全量、:699 六十轮、CI 边界；标签不得是 baseline，也不与已用的标签重复）；判法照 D-64 第 8 项 b，基线换成第 3 项 d。TEST 增量逐文件对账（g1 +1、g2 +2、g3 = 新文件条数且 deeplink +0、g4 +0、g5 +0），写进 STATUS_LOG。npmaudit 与 B_AUDIT 的差别如果只来自基线之后新发布的 advisory，记进 STATUS_LOG 和 FINAL ⑦，不挡 Fx 的门禁（Fx 不动依赖）；同时用 `flock $LOCK $RC ~/work/confirm-f-670ae84d npmaudit` 在 confirm-f 上重跑审计核实（看 rc 和输出）。`git diff 670ae84d -- .github vercel.json` 为空；`git diff 670ae84d -- supabase scripts/fixtures` 为空（裁定 3）；冻结检查照抬头。DEP 的门禁照第 9 项。
      - c. 推送：
        - 每次推送（代码、开 PR、改正文、材料）前照裁定 12 fetch、核对；每次推送、开 PR、改正文前照 17d 扫描，推后核 ls-remote。Fx 的扫描基准是 670ae84d，DEP 的是 6eb48293。
        - 代码：Fx ≤ 3（第一次在最终门禁之后，最多两次修 CI），DEP ≤ 2（第一次在第 9 项门禁之后，最多一次修 CI），草稿 PR 2 个（裁定 11）。
        - 代码推送照常经过仓库的 pre-push 钩子（宿主机 node），不用 --no-verify；推送不拿 `$LOCK`，只在自己没有容器任务在跑时推送，不与门禁重叠。钩子要跑边界测试、type-check 和两个构建，推送放在后台会话里跑，不设短超时（至少 30 分钟）。钩子拦下推送，或推送在钩子跑完前被打断，而 ls-remote 没变时，这次不计入 Fx、DEP 预算：结束这次推送留下的进程（工作目录 /proc/<pid>/cwd 在 Fx 或 DEP 工作树里的 git、node、npm、sh 进程，以及命令行含 .githooks/pre-push 的 bash；OMO 自己的 shell 和会话除外），完整输出留进 `$EV`，同一 head 再推一次；第二次仍被拦或被打断，同样先结束残留进程，再停下报告。
        - PR-Fx 标题：`fix(community): follow-ups to migration F; stacked on #393, merge after it`；正文英文，首句 `This branch starts at #393's head 670ae84d, so #392's and #393's files appear in the diff; merge it only after #393, as the supervisor directs.`；再写做了什么、测了什么、不做什么（不加迁移，不碰任何托管库，合并不发布）。
        - 材料 ≤ 3：第一次在第 3 项之后（L733–L734、第 3 项的记录、第 10 项 e）；第二次在两个 PR 的 PR CI 都有结论之后：FINAL 第十九批、STATUS、ENGINEERING、材料 RUNBOOK §3 里 Fx、DEP 两行的 PR 号、STATUS_LOG 的追加，同一提交，只这五个文件；推前用最终 head 复核 FINAL 里所有 file:line，并重跑第 10 项 e 的 hunk 核对（旧行号仍只落在 143–144、774、776）；第三次是收尾 STATUS_LOG。
        - 每次材料提交（不只推送）前 `git -C ~/work/illini-docs fetch origin`：origin/codex/community-plan-v5 若在 OMO 上次推送之后只多了只改 DECISIONS.md 的提交，`merge --ff-only` 后再提交；其他移动就停下报告（不 rebase、不 force）。被拒为 non-fast-forward 的推送不计入材料预算。
        - 要再多的，停下等 supervisor。PR 不转 ready、不改 base、不合并。
      - d. PR CI 判法：照 D-64 第 8 项 d 的三种「无关」；同一 head 的失败 job 允许重跑一次；PR-Fx 的 mergeable 照裁定 12。本批没有冻结，所以 PR CI 的结论只决定能否做材料第二次推送。
      - e. 截止：软截止 T0 + 48 h 时还没进最终门禁的话，g3（⑦11）、g5（m1、m4）中还没提交的记【跳过】：g5 先于 g3 提交，所以总是先砍 g3、再砍 g5（裁定 5）；已提交的项保留（已过本项测试和变异）。跳过项未提交的改动照 D-61 第 10 项 e 收进永不推送的 wip 分支，Fx 工作区回到干净，记进 STATUS_LOG。不砍：g1、g2、g4、DEP、⑦12，没做完就继续做；g1、g2、g4 都提交后直接进最终门禁。硬截止照 D-61 第 10 项 e。任一项记了【跳过】，FINAL ②④⑦⑧ 和 STATUS 里引用它的句子同批改成「未做（【跳过】，原因）」。
      - f. 收尾：照 D-64 第 8 项 h：目标；唯一提醒；`git worktree remove ~/work/confirm-f-670ae84d`（不带 --force）；追加 STATUS_LOG；扫描；材料第三次推送；停下，不接 BACKLOG。目标工具要求审计通过才允许结束时，照 L732 的做法：先取消提醒、remove、写收尾记录并推送，再结束目标。
      - g. FINAL 第十九批八节，格式照第十八批，内容按本批写：
        - ②：做了的各项（Fx、DEP、材料），各写分支、head 前 8 位、PR 号。
        - ④：裁定 8 的顺序 #392 → #393 → PR-DEP → PR-Fx，另起「【supervisor 做】」一行，写两次并上 main 的命令和 diff 核对（PR-Fx 用 `-X ours`：普通 merge 会冲突，文件名照裁定 8 抄，全部做完时是那五个，g5 跳过时三个；修 CI 提交若改了别的文件，注明「实际冲突以 supervisor 并入时为准」；每次并入后等这个 head 的 PR CI、用 `--match-head-commit` squash，照裁定 8；`-X ours` 的结果与 Fx 自己的 diff 逐字节相同），并写明它们在 OMO 收尾之后做。PR-DEP squash 之后，先等它的 main push run 跑完：六个 job 和 Production release readiness 全绿（记 run 号，含审计步骤成功），再做 PR-Fx 的合并；PR-Fx 的 main push run 也必须全绿。任何 job 红（审计红在任何 advisory 上也算），就停在后续合并和发布之前，交 supervisor（main 的 push run 同组 cancel-in-progress，PR-Fx 合得太快会把它取消）。审计预期：从 #392 合并后 main 的第一次 push run 起（2026-12-15T21:16:58Z 之后的 schedule run 也算），审计步骤只因 GHSA-rfgr-cjwv-66j6 红，直到 PR-DEP 合并；出现别的 advisory 就停。main 上一次 run（push、手动触发或每周一 09:00Z 的 schedule）没跑完时，不做 PR-DEP、PR-Fx 的 squash，也不手动触发 CI；每一步等上一次 main run 结束并记 run 号（同组 cancel-in-progress）。D-64 第 8 项 f ③ 在 staging 之后于 main 上手动触发的 CI，和 main 的任何 H5 发布，都在 PR-DEP squash 且它的 main push run 全绿之后才做；在那之前 main 的 Production release readiness 只因审计红。PR-Fx 的合并不等托管库发布：两个执行脚本都在各自钉住的提交上读 RUNBOOK（第 0 项 ③）。E、F 的两库发布顺序照 D-64 第 8 项 f ③、FINAL 18 ④③④ 不变（各库先 E 第 6 步、再 F 七步，staging 先、生产后，成员开关在两库 F 第 7 步之前不开），仍等发布负责人；Fx、DEP 都不改变它。合并不归 OMO。FINAL 18 ④①–④ 各条的去向：①（#392、#393 的合并做法）并入本节的顺序，仍等发布负责人；③④ 写「不变，仍等」；其余按实际写已结、部分结或仍等。
        - ⑤：照第十八批的表，Fx、DEP 各一行（推送次数和各次 head、扫描记录、预算用量；钩子拦下或在钩子跑完前被打断、不计预算的推送也逐次记），PR-Fx、PR-DEP 各一行（开 PR 时的扫描、PR run 号，或【PR CI 待 supervisor 并入 main】），材料一行（推送次数，上限 3），子任务一行；写明有没有【暂停推送】或安全分类器截断，有就逐次记。
        - ⑥ 未测项必写：
          - Fx 的改动都没有在托管库或微信运行时上实测；
          - 执行脚本的 SQL 端点以数据库属主（postgres）身份执行（staging 只读核过，生产未核）；只读角色能否执行 F 的 private 函数没有在托管库上测，依据是 F:40；E 节的角色句只是预防，只读角色能否读 E、C+D 所查的 private 表没有核；
          - DEP 只在锁文件层面和本地门禁上验证；
          - Fx 与 DEP 不跑 L-SQL：`git diff 670ae84d <Fx head> -- supabase scripts/fixtures` 为空（第 12 项 b 的记录），F 的 L-SQL formal 结论（STATUS_LOG L725）带到 Fx（裁定 3）；DEP 只改锁文件；
          - g3 有语法树测试、码位测试和构建；community-post-topics.spec.ts 的 H5 用例只用可见文字输入（没有只含 Z_E/W 的输入），publish、edit 的 needTitle toast 没有可见文字测试，没有真机交互测试。
          FINAL 18 ⑥1–11 各条的去向：仍成立的照写实质，不照抄原句；不成立的写明由什么关掉。
        - ⑦：⑦11–14 的状态（在 Fx、DEP 上做完，未合并；⑦11 对话题发帖框和 publish、edit 表单已做，动态模式和评论框带走；⑦12 随材料完成；⑦13 在 PR-DEP 合并且 main 的第一次审计通过时关闭）；新增：ListingPreview.vue:13 用 `.trim()` 判断标题：标题只含 Z_E/W 且含 trim 不删的码位（Z_E、U+0085）时，预览标题显示为空白，而不是 publish.previewUntitled 占位（「你的商品标题」），触发条件：下一次改 ListingPreview；C+D 节 :777–779 的只读请求句和 :852 的 PRECHECK fails 第二格与 m1、m4 改前相同，未改（已发布、钉着，RUNBOOK 写明不再跑；裁定 4）；plaza 的 legacy 动态模式（:1901、:1979）和两个评论框仍用 `.trim()`（写 Fx 最终 head 上的 file:line），只含 Z_E/W 的输入提交后由 checkContent 以 content_required 文案拒绝，触发条件：下一次改动态模式或评论框；PR-DEP、PR-Fx 等合并（顺序与核对见 ④；PR-Fx 若记了【PR CI 待 supervisor 并入 main】，并入后的 PR run 由 supervisor 核）；main 的审计步骤从 #392 合并后的第一次 push run 起只因 GHSA-rfgr-cjwv-66j6 红，直到 PR-DEP 合并，触发条件：PR-DEP 合并后的第一次 main run；第 12 项 b 若记了新 advisory，也写在这里；FINAL 18 ⑦1–10 照第 11 项的去向逐条重列为下一批的项，带上 FINAL 18 写的触发条件，file:line 在 Fx 最终 head 上复核；⑦15 记【条件未到，跳过】，触发条件是两库 E 第 6 步的书面回执；末尾照第十八批的写法加一行「FINAL 18 ⑦ 各条的去向：第 n 条转上面第 m 条」。
        - ⑧ 每条写选了什么、理由、怎么撤回，分两组：
          - 代发布负责人定的：
            - 裁定 5（g3）：只含 Z_E/W 的必填输入在表单处按空输入拒绝，用已有文案。理由：W 包含 trim 删掉的全部码位，只收紧，不新增文案；plaza 照 SPEC §6.5.3。撤回：六处改回 `.trim()`。
            - 材料 RUNBOOK §12 8b 为 DEP 加的例外：理由：属 D-41（§12 第 8 条），是不加 --force 的 npm audit fix 对 GHSA-rfgr-cjwv-66j6 选的范围内补丁，只改锁文件一个条目的三个字段。撤回：PR-DEP 不合并（关闭），并删掉那条例外。
            - FINAL 18 ⑧1–6 各条的去向（仍有效或变化）。
          - supervisor 改了 r0 的裁定（supervisor 的裁定，不是代发布负责人定的，单列）：裁定 1（代码分支叫 Fx，G 留给下一条前向迁移）；裁定 4（PR-Fx 的合并不等两库发布，理由是两个执行脚本在各自钉住的提交上读 RUNBOOK 并核 SHA-256）；裁定 8（PR-Fx 并上 main 用 `-X ours`，理由是普通 merge 冲突；完整做法见 ④）。撤回方式写「由 supervisor 另定」。
        - 十六进制核对照 D-61 第 10 项 g（FINAL 和 PR 正文只写前 8 位）。
      - 完成线：Fx、DEP 和材料分支都按 c 推送，并核过远端；两个 PR 的 PR CI 都有结论（PR-Fx 可以是裁定 12 的【PR CI 待 supervisor 并入 main】）；FINAL 第十九批和 STATUS 同一提交；目标结束、提醒取消。仍开着：#392、#393、PR-DEP、PR-Fx 的合并，E 和 F 的两库发布，带 F 客户端的 H5 发布，成员开关。

  **需要发布负责人另定的点**：无。r0 的决定点 D1–D10 已由裁定 1–13 结；代发布负责人定的和 supervisor 改 r0 的裁定写进 FINAL ⑧；合并、托管库操作和发布仍等他。

  - **附：起草与评审时读过的文件和行号**（只读；代码 @670ae84d，材料 @f4ed7486，另注者除外）
    - 代码：RUNBOOK.md 各节标题、:774–780、:814、:852、:877–963、:965–1063；PRECHECK_E:25、:32，PRECHECK_F:16；scripts/community-release-checklist-boundary.test.mjs:58–137、:175–291；VERIFY_F:87、:138；F:40、:70–100；app/src/utils/index.ts:172、:185、:259、:281–284、:323、:394、:408、:439；publicResource.ts:1–10；communityEvents.ts:1–10；contentSafety.ts:61、:160–212；app/smoke/error-copy-boundary.test.mjs:404–424；community-public-content-checks.test.mjs:1–116；community-board-deeplink.test.mjs:174–223；community-post-topics.spec.ts:131–190；community-composer-status.test.mjs:50、:84；plaza/index.vue:556、:559、:618–635、:1217、:1234–1235、:1709、:1889–1915、:1979、:2284；post/index.vue:351、:354、:1145；publish/index.vue:244、:988–1006；publish/edit.vue:843–858；api/_cron-monitor.js:1–100；api/_cron-monitor.test.mjs:1–192；`git grep 4507` 命中的 api 测试。
    - 依赖与 CI（@6eb48293）：app/package-lock.json 的 semver 条目与依赖者；app/.npmrc、根 .npmrc；ci.yml:21–27、:68–77、:141–198 及 concurrency；vercel.json；run-checks.sh 的 install、npmaudit 步。
    - 材料：SPEC.md:538–546、:1099–1100；ENGINEERING.md:205–244；FINAL.md:2336、:2394–2475（共 2475 行）；DECISIONS.md:4163–4172；STATUS_LOG.md L725–L732（共 9604 行，L732 :9588）；STATUS.md:5、:8、:16；RUNBOOK.md:141–144、:774–777。
    - D-64 正式文 :1–80、:250–393；~/work/evidence/D64 的 baseline.sh、gate.sh、ciboundary.sh；~/work/illini-dev-env/run-checks.sh 的 inbox() 与 cmd 步。
- **D-66 第二十批：E、F 两库发布与成员活动开关的记录，清单测试的已发布节，build-compat 轮询测试的竞态，FINAL 19 ⑦ 的去向**（2026-12-18 CT，supervisor 按 D-43 定并写入）
  - **性质**：E、F 已在两库跑完，成员活动开关两库已开，H5 已发布 156c5bde（第 0 项）。本批只补记录、改清单测试的已发布节、修一个 CI 偶发、给 FINAL 19 ⑦ 定去向。不加迁移，不碰托管库，合并不发布任何用户看得到的东西（第 9 项 a）。PR-R 的合并、D-28 和其余只有发布负责人能定的事是开着的项，写进完成线和 FINAL 20 ⑦，不问 OMO。
  - **基准**：代码 main = `156c5bde2a90a87c067211a85514ad3cf5495f2d`（树 d9a46082；#395 的 squash）；其前依次是 ee6cd338（#394）、f4901816（#393）、2792c86d（#392）、6eb48293。材料 codex/community-plan-v5 = `2eb5475b73aa26df1de24e647a850d4b16da1cd0`。**行号规则**：代码行号指 @156c5bde，材料行号指 @2eb5475b（省略时同此）。
  - **T0**（supervisor 下发时已填；第 9 项 b 开工前核）：T0 = `2026-12-18T09:00Z`（2026-12-18 03:00 CT）；软截止 = `2026-12-20T09:00Z`（2026-12-20 03:00 CT）；硬截止 = `2026-12-21T09:00Z`（2026-12-21 03:00 CT）；`<开工日>` = 20261218。
  - **记号**：E = `20261216021530_community_member_invisible.sql`；F = `20261216144317_community_public_content_invisible.sql`；PRECHECK_E、VERIFY_E、PRECHECK_F、VERIFY_F 同 D-65；`<开工日>` = T0 的 UTC 日期；R = 本批代码分支 `codex/community-release-records-<开工日>`，工作树 ~/work/illini-release-records；PR-R = 它的草稿 PR；r1、r2 = R 上的提交；`$EV` = ~/work/evidence/D66；`$RC`、`$LOCK` 同 D-65；清单测试 = scripts/community-release-checklist-boundary.test.mjs；W 测试 = app/build-compat/watch/watcher.test.cjs；四个已合并工作树见第 8 项。
  - **裁定**：
    1. 一个代码分支 R，从 156c5bde 新建，一个草稿 PR，base main。r1 = 发布记录（第 2、3 项，同一提交，因为第 3 项的新断言读第 2 项的段落）；r2 = W 测试（第 5 项）。
    2. 本批不加迁移、不改任何冻结文件、不跑 L-SQL。R 只动根 RUNBOOK、根 README、清单测试和 W 测试；`git diff 156c5bde <R head> -- supabase scripts/fixtures` 为空；`git diff --name-only 156c5bde <R head> -- app/build-compat` 只列 W 测试（r2【跳过】时为空，第 9 项 f；index.cjs、watch/README.md、watch/package.json、各归档、钉值、锁文件都不动）；两条都由 r-checks.sh 的范围行核（第 9 项 b）。
    3. 根 RUNBOOK 只改：:26 状态行；E 节、F 节各在节首说明段之后加一段「已跑完」；「Member events switch」节 :1441。三张表（迁移字节、指令、步骤）、Before every run 各行、失败表、起点表、C+D 节、P3+P4 节一个字节不改。
    4. 清单测试只改第 3 项列出的行；FROZEN（:29–45）、checkRelease（:58–144）、P3+P4 那条（:146–154）不改。
    5. 顺序偏离（FINAL 19 ⑤）：接受，不补做（第 0 项 ⑩）。
    6. D-28：成员开关弹窗的「两库都开」记为「成员开关条件第 2 条已确认；D-28 未答复」。D-28 仍归发布负责人，仍挡 LEGAL.6 与 P5；OMO 不改 DECISIONS。
    7. FINAL 19 ⑦12、⑦13 不在本批：成员开关打开不是它们的触发条件。这一点由 supervisor 代发布负责人定（保持现有行为），记 FINAL 20 ⑧。
    8. 合并：PR-R 由发布负责人或经他弹窗批准的 supervisor 合并；OMO 不合并、不转 ready、不改 base。合并后不需要 H5 发布。
    9. 预算：R ≤ 3 次代码推送（第一次在最终门禁之后，最多两次修 CI）；草稿 PR 1 个；材料 ≤ 3。要再多的停下等 supervisor。
    10. 批次期间的移动：每次推送（代码、开 PR、改正文、材料）之前 `git fetch origin`，只核这几项：origin/main = 156c5bde；#392–#395 都是 MERGED；PR-R（开出之后）仍是草稿、base main、head 是 OMO 推的那个提交。PR-R 的 PR CI 有结论之后，PR-R 已被合并也是接受的状态：PR-R 是 MERGED，mergeCommit 只有一个父提交且是 156c5bde，mergeCommit 的树等于 OMO 最后推的 R head 的树；origin/main 等于这个 mergeCommit，或以它为祖先且 `git diff --name-only <mergeCommit> origin/main` 不含 R 改过的文件。这时把 mergeCommit 与 mergedAt 记进 STATUS_LOG，继续（之后没有代码推送）；STATUS :8、FINAL 20、材料 RUNBOOK §3 的 R 行把 PR-R 写作「已 squash 合并（<mergeCommit 前 8 位>）」，不再写草稿，FINAL 20 ⑦ 与完成线不再把 PR-R 的合并列为开着的项。合并若在材料第二次推送之后才第一次看到（第三次推送前的 fetch）：FINAL 与 STATUS 不再改，照推送时的样子留着；第三次推送的 STATUS_LOG 记 mergeCommit、mergedAt，并写一句「FINAL 20 ⑦ 与 STATUS :8 关于 PR-R 合并的说法由本条取代」；材料 RUNBOOK §3 的 R 行在第三次推送里改成「已 squash 合并（<mergeCommit 前 8 位>）」（第 7 项 e、第 9 项 g）。其余任一项不符（含 PR CI 有结论之前就已合并）：停下，本地提交保留，报告。材料分支的移动照第 9 项 d。别的 PR 的变化（关闭、评论、推送、新开）只记进 STATUS_LOG，不停。
    11. 网络：除了在工作树里 `npm ci` 从 registry 取包，不下载任何东西；chokidar 只读本机已装的 node_modules 副本。唯一例外：run-checks 的 npmaudit 步（`npx -y npm@11 audit` 与它对 registry 的 advisory 查询）照 D-65 允许。OMO 的子任务同样受此约束。
    12. R 不碰 .github/、vercel.json（零 diff），ci.yml 不改。
  - **改已有断言、钉值或测试辅助，只限**：清单测试第 3 项列出的各行；W 测试只限第 5 项写的那条测试（:31 起）和新加的一条，另可给 :12–19 的 `eventually` 加一个可选的每轮回调参数，并新加至多三个辅助函数（从同级目录改名进来、把目录的 mtime 补触到当前时刻、以新长度重写），只用于第 5 项 b ①–④ 与 d；:31 的测试名不改。其余已有断言、各测试文件的加载器、scripts/fixtures/ 一个字节不改。
  - **材料只改**：STATUS_LOG.md 只追加；STATUS.md :5、:8、:16 之前插入新节、:319、:320、:321、:327、:381、:390；ENGINEERING.md §13 :948 一行的末格；材料 RUNBOOK.md §3（:141、:143、:145–147 及其后新行）、§12 6b（:777）；FINAL.md 在 :2630（文件末尾）之后追加第二十批。DECISIONS.md 由 supervisor 写入，OMO 不改。
  - **【硬】冻结**（一个字节不改）：D-65 抬头【硬】冻结的全部文件（含 E、F 和它们的 PRECHECK、VERIFY、REGRESSION）；manifest.sha256 第 1–194 行；清单测试 FROZEN 里已有的全部值；根 RUNBOOK 里各发布节钉着 sha256 的表行。冻结检查用 `$EV/r-checks.sh`（D65 fx-checks.sh 的副本，允许的改动见第 9 项 b）：基准 156c5bde，原有的清单测试与 RUNBOOK 两段 hunk 循环整段换成下面三条 `git diff -U0 156c5bde <R head> -- <文件> | grep '^@@'` 规则：
    - 清单测试：每个 hunk 取旧起点 s、旧计数 n（省略为 1），n 为 0 时 e = s，否则 e = s + n − 1；s 到 e 整段落在 11–14、158、197–200、236–239、293 之一，或是纯插入（n = 0）且 s 为 225、267、286、291 之一；FROZEN（:29–45）没有 hunk。
    - RUNBOOK.md：恰好四个 hunk：`-26`（改一行）；E 段纯插入（旧计数 0），旧行号 891 或 892；F 段纯插入，旧行号 987 或 988；`-1441`（只换这一行，旧计数 1，新计数 4，见第 2 项 c）。插入 hunk 不得有 `-` 行。
    - README.md：只有 `-92`（改一行）。
  - **公开文字**：D-66 正文、RUNBOOK、README、测试注释、PR 正文都公开。不写邮箱、令牌、带密钥的 URL、人名、家目录绝对路径、生产项目 ref、执行脚本的路径或内容、任何生产行数（没有活动就写公开活动页上没有活动）。部署 id 与「6eb48293 的部署」这类写法可以。
  - **其余规则一条都不放开**：照 D-65 抬头最后一条（不碰托管库和凭据；不合并、不转 ready、不改 base、不 rebase、不 force；calendars.illinois.edu、caaciorg.com 不请求；COMMUNITY_SYNC_CAMPUS_EVENTS 不设；新增源码和测试行只用 ASCII，码位写转义；安全分类器截断就停下）。另加：OMO 只推 R 与材料分支；对仓库以外不提交任何东西（含上游 issue）。

  0. **背景**。下面两段逐字照抄进 STATUS 新节「第二十批开工背景（D-66 第 0 项，逐字照录）」（插在 STATUS.md:16「第十九批开工背景」之前，现有行一字不动），第一段进 STATUS_LOG L752，第二段进 L753。照抄前 `git fetch origin`，核 origin/main = 156c5bde、#392–#395 都是 MERGED；不符就停下报告。再核 ⑪：仍含「〔结果由 supervisor 派发前填入〕」就停下报告，不照抄。

     第一段「D-65 收尾之后的现场（supervisor 2026-12-18 核实，OMO 照录）」：
     ① 合并（都带 --match-head-commit；squash 正文都只列提交标题，d452f0b8 说明里那句没有进 main）：#392 → 2792c86d（2026-12-17T09:03:17Z），main push run 50016321058 审计步骤只因 GHSA-rfgr-cjwv-66j6 红、Production release readiness 随之红，其余五个 job 绿（D-64 第 8 项 f 允许）；F 分支以 -s ours 并上 main 得 52969c53，PR run 50023136059 全绿，#393 → f4901816（22:30:23Z），树 e49fdac3 等于 670ae84d 的树，main push run 50173445032 同上只有审计红；第一份合并脚本 09:55Z 中途退出过一次，没留下原因，22:29Z 由 supervisor 重跑完成，重跑先逐项核对已完成的步骤；DEP 分支以 --no-ff 并上 main 得 78345ebf，对 main 的 diff 只有 app/package-lock.json，PR run 50179231379 全绿，#394 → ee6cd338（23:40:38Z），main push run 50185310800 七个 job 全绿、审计执行并通过；Fx 分支以 -X ours 并上 main 得 4a749945，PR run 50190988463 全绿，#395 → 156c5bde（2026-12-18T00:49:43Z），树 d9a46082 等于 4a749945 的树。
     ② main push run 50195855499 第 1 次：Boundary regressions 红在 app/build-compat/watch/watcher.test.cjs:31「real polling events cover initial scan, future paths, edits, unlink, add/unwatch and close」，Timed out: file edit，4053 ms。判为偶发：这条测试在前 6 次 run 里用时 566–615 ms；整场 364 s，与同在 eastus、全部通过的 PR run 50190988463（357 s）相当；#395 不动 build-compat。第 2 次（只重跑失败的 job）七个 job 全绿，审计执行并通过。
     ③ staging：E FINAL ok 2026-12-18T01:30:27Z，账本 20261218013025；F FINAL ok 01:30:34Z，账本 20261218013032。supervisor 另外直接查库：账本两条都在；F 加的两个 private 函数、改写的五个函数和 E 改写的两个函数都在；assert_public_content_visible 对只含 U+200B、U+3164、U+00A0、U+FEFF 的串报 public_write_boundary:title_invisible，对普通文字和「a U+200B b」都放行。
     ④ main 上手动触发的 CI run 50201801606（01:31:15Z 开始，head 156c5bde，晚于 staging F 第 7 步）七个 job 全绿，审计执行并通过。
     ⑤ 生产：E FINAL ok 03:51:24Z，账本 20261218035121；F FINAL ok 03:51:33Z，账本 20261218035131。九个函数定义的 md5、community_events_member_shape 约束定义的 md5 与 staging 逐个相同；拒绝与放行的实测结果与 staging 相同。
     ⑥ H5：156c5bde 的部署 03:53:03Z READY，两个正式域名自动指向它。用新 nonce 回读 www 的 deployment-identity，部署、完整 commit、项目和 appOrigin 都一致；根域 308 到 www。Sentry 上传 168 个文件，Release 156c5bd；入口引用的 85 个 JS 的 .map 全部 404、都没有 sourceMappingURL。发布后运行时错误 0；活动页、社区页控制台 0 条，没有加载失败的资源。回滚目标是 6eb48293 的部署。
     ⑦ 成员活动开关：staging 03:55:42Z 开，生产 03:55:56Z 开，都由 supervisor 照根 RUNBOOK「Member events switch」的 Turn it on 发。两库都照 Check it 核过：1 行 enabled=true；anon、authenticated、service_role 都没有表 SELECT，也没有任何列权限；非表主的列授权 0；community_member_events_open() 为 true。
     ⑧ Vercel 三个环境（production、preview、development 分别 34、10、3 个变量）都没有 COMMUNITY_SYNC_CAMPUS_EVENTS。E6 仍未设，第一条 3715 仍未导入；H5 发布后用浏览器看，活动页上没有任何活动。
     ⑨ 四条已合并分支（codex/community-member-invisible-20261215、codex/community-public-content-invisible-20261216、codex/config-semver-20261217、codex/community-public-content-followups-20261217）2026-12-18 04:35Z 核过：tip 分别等于 61ab1d99、52969c53、78345ebf、4a749945，即各自已合并 PR 的 head，没有开着的 PR 以它们为 head 或 base。发布负责人放行后，supervisor 2026-12-18 约 04:56Z 逐条再核 tip 后删除，回读四条都已不在远端。
     ⑩ FINAL 19 ⑤ 的顺序偏离：supervisor 裁定接受，不补做（基线不读那两个工作树，结论不受影响；两者都在基线结束、材料第一次推送之后才推送）。
     ⑪ 两库成员开关打开之后，supervisor 在 main 上手动触发 CI run 50228168804（2026-12-18T04:54:42Z 创建，head 156c5bde）：第 1 次 Smoke (public page sweep) 红在 app/smoke/viewport-inset-consumers.spec.ts:203（Playwright 严格模式：名为 New topic 的按钮同时匹配广场空状态按钮和悬浮按钮），Production release readiness 随之红，其余五个 job 绿，审计执行并通过；这条用例的请求全部打桩，两个开关都影响不到它，判为偶发（原因记进 FINAL 20 ⑦ 新增的一条）；第 2 次（只重跑失败的 job，2026-12-18T06:07:47Z 结束）七个 job 全绿。

     第二段「发布负责人定的和本批范围来源」：2026-12-18 约 03:40Z 的弹窗，原选项：生产 E、F 选「现在跑 E 再跑 F（推荐）」；H5 选「E、F 之后发（推荐）」；成员开关选「两库都开」，这个选项的说明原文「你确认有人 48 小时内处理举报、没有小程序版本在用户手里；我在 H5 发布核完后先开 staging 再开生产，每次开完跑检查」。supervisor 把它记为「成员开关条件第 2 条已确认」，不算答复了 D-28（没有指定轮值伙伴，也没有每周小时数）。2026-12-18 04:16Z 发布负责人答「开 D-66」：本批范围 = 发布记录、清单测试的已发布节、W 测试的竞态、FINAL 19 ⑦ 的去向、材料。
     - 完成线：STATUS 新节存在，与上面两段逐字相同。

  1. **现状（起草时已核，只读）**
     - a. **状态行**：根 RUNBOOK.md:26「Community P4.6 is released; member events are still off (only after … ) | [Member events switch](#member-events-switch) |」；:25 是回复通知那一行，写法「Community P3 is released; reply notices were turned on in both databases (2026-12-12)」。没有测试钉 :25、:26（`git grep` 清单测试和 scripts/、app/smoke/、api/ 都没有命中）。
     - b. **已跑完的写法**：P3+P4 节 :644 一行（两库时间、「Do not run it again on either database.」）；C+D 节 :787–790 写两库时间、「Do not run it again on either database」和停下的原因（:789–790：Before every run 要求回复开关关着，这已不成立；E 跑过之后它的第 8 步照设计停下）。清单测试 :187 用正则钉 C+D 那一句。
     - c. **E 节**（:873–967）、**F 节**（:968–1070）现在再跑会停在哪：
       - Before every run 要求成员开关一行、enabled=false：E 节 :913，F 节 :1010；开关两库 2026-12-18 已开，这一行已不成立，跑之前就停。
       - 账本已有 stem，起点表（E :954–957，F :1051–1054）给第 3 步；从第 1 步起跑则 PRECHECK 照设计停：PRECHECK_E:25、:32 报 `community_member_invisible_precheck_already_applied`（守卫函数体已是 E 的 md5、约束已含 E 的类），:67 开关开时报 `community_member_invisible_precheck_switch_on`；PRECHECK_F:16 报 `community_public_content_invisible_precheck_already_applied`（`assert_public_content_visible` 已存在）。
       - VERIFY_E 不判开关（:294 注释「report its value without judging it」，:348 只发 NOTICE；根 RUNBOOK :1442–1443 也写它两种开关值都能再跑），所以 VERIFY 不是停的地方。
     - d. **开关时间记在哪**：「Member events switch」节 :1441「Record each database's switch time with its release.」没写记在哪。回复开关的时间只以日期记在 :25 和 E、F 两节 Before every run 的回复开关行（:914、:1011，「turned on in both databases on 2026-12-12」）；精确到秒的时间在材料 STATUS:52（第十七批开工背景）。
     - e. **清单测试**（295 行）：:14 `RELEASED_THROUGH = '20261207155104'`（D）；:11–13 注释写 C、D 两库账本；:158 C+D 那条用 `> P3P4_THROUGH && <= RELEASED_THROUGH` 圈出 [C, D]；:197–234 E 那条以 `> RELEASED_THROUGH` 取 pending，:199 断言 pending[0] 是 E；:236–276 F 那条 :239 断言 pending 正是 [E, F]；:278–290 开关那条；:292–295 断言 `<= RELEASED_THROUGH` 的 14 位时间戳迁移恰好 101 个。156c5bde 上 14 位时间戳迁移共 103 个：≤ D 101 个，≤ F 103 个，> F 0 个，D 与 F 之间正是 E、F。FROZEN（:29–45）已含 E、F 和它们 PRECHECK、VERIFY 的哈希。
     - f. **还说 E、F 未发布或成员活动关着的地方**（`git grep` 根 *.md、ENV_CHECKLIST、docs/、scripts/、app/smoke/、api/、app/src，见第 4 项）：要改的只有 RUNBOOK.md:26、README.md:92（E「`20261216021530`，尚未应用」、F「`20261216144317`，尚未应用」）、清单测试 :197–239。
     - g. **W 测试**：:31 那条在 run 50195855499 第 1 次红在 :50「file edit」，4053 ms；读码结论与 file:line 见第 5 项。W 测试不被测试 glob 直接收集，只经 scripts/build-compat.test.mjs:9 的 import 跑，它在 run-checks 的 test 步、CI 边界和 ci.yml:123 里都随 scripts/build-compat.test.mjs 一起跑，但 TAP 按测试名报：失败时是顶格的 `not ok <n> - real polling events cover initial scan, future paths, edits, unlink, add/unwatch and close`，YAML 的 `location:` 以 app/build-compat/watch/watcher.test.cjs:31:1 结尾；没有哪一行以 scripts/build-compat.test.mjs 命名它。
     - h. **材料**：FINAL 19 ④（:2533–2555）、⑥（:2574–2591）、⑦（:2593–2616）、⑧（:2621–2623）；STATUS:319 P4.11b、:320 P4.10、:321 P4.6、:381 阻塞第 33 条、:390 阻塞第 41 条（「成员开关仍关」）；ENGINEERING §13（:932–949）第 13 行（:948）；DECISIONS D-28（:4400–4404）、运营负责人表（:4460–4470）；材料 RUNBOOK §3 :141（illini-member-invisible，「#392，草稿」）、:143（illini-public-content-invisible，「草稿 PR #393」）、:145–147；STATUS_LOG 末条 L751（:9949）。
     - i. **四条分支**：04:35Z 核过，约 04:56Z 由 supervisor 删除，回读已不在远端（第 0 项 ⑨）。
     - j. **main CI 与开关**：开关打开（03:55:42Z、03:55:56Z）之后 main 上第一次 run 是 supervisor 手动触发的 50228168804（04:54:42Z 创建，head 156c5bde），结果见第 0 项 ⑪；它在开关打开的状态下跑了生产公开页巡检（ci.yml:383–458）与 staging 受保护 smoke（:460–571），发布就绪（:573–589）依赖两者，Vercel 分配正式域名前读它（:575）。若 ⑪ 记有能由开关已开解释的红 job，R 的四个文件修不了它：记进 FINAL 20 ⑦ 作发布负责人的开着的项，不在 R 里修，不停。两种 run 读的库不同（ci.yml:388–394）：main 的 push 与 workflow_dispatch 读仓库 secrets（已部署的生产 schema），PR run 读 vars.PR_SMOKE_SUPABASE_URL/KEY（预备的候选库，其开关状态 OMO 不知道）；PR 上不跑 staging 受保护 smoke 与发布就绪（:465–467、:577–579），所以 ⑪ 是它们在合并前唯一的证据，PR-R 的 public-smoke 不能拿 ⑪ 对照（第 9 项 e）。app/smoke/pages.smoke.spec.ts:206–219 的开关替身在 GITHUB_ACTIONS 下不用；app/src/pages/event/create/index.vue:131–134 在开关开时走另一条路径。

  2. **发布记录（R，r1）**
     - a. 根 RUNBOOK.md:26 换成：`| Community P4.6 is released; member events were turned on in both databases (2026-12-18) | [Member events switch](#member-events-switch) |`（写法照 :25）。
     - b. E 节：在 :891（「… holds its full filename stem.」）之后、:893（「#### Migration bytes」）之前加一段，与上下文之间各一个空行（:892 那个空行保留；hunk 旧行号 891 或 892 都接受，见抬头）：
       `This sequence was applied in full on staging (2026-12-18T01:30:27Z) and production`
       `(03:51:24Z the same day). Do not run it again on either database: its Before every run`
       `requires the member switch off, which no longer holds (it was turned on in both databases`
       `on 2026-12-18), and a run started at step 1 stops at its PRECHECK by design.`
       F 节：在 :987 之后、:989 之前加同样写法的一段，时间换成 01:30:34Z、03:51:33Z。两段的时间是 E、F 的 FINAL ok 时刻（第 0 项 ③⑤），由第 3 项的正则钉；状态行与 E、F 两段只写开关的日期，精确时刻只在开关节（c）。账本 stem 时间戳写进清单测试的注释（第 3 项），不写进 RUNBOOK（照 C+D 节 :787）。
     - c. 「Member events switch」节 :1441 一行换成四行（引导行以冒号结尾、紧接列表，列表后一个空行，:1442–1443 关于 VERIFY_E 的两行原样留在空行之后）：
       `Switch changes, oldest first (add each later change at the end of this list, with the database and the UTC time):`
       `- Staging: turned on at 2026-12-18T03:55:42Z.`
       `- Production: turned on at 2026-12-18T03:55:56Z.`
       （空行）
       开关的精确时刻只有这一处权威位置；状态行 :26 与 E、F 两段只写日期；材料 STATUS_LOG、FINAL 20 同记。
     - d. 根 README.md:92：「（`20261216021530`，尚未应用）」→「（`20261216021530`，2026-12-18 已在 staging、生产应用）」，「（`20261216144317`，尚未应用）」→「（`20261216144317`，2026-12-18 已在 staging、生产应用）」，写法照同一行 C、D 的「2026-12-12 已在 staging、生产应用」；:91 的「191 个 migration SQL 文件」不变（88 + 103）。
     - 测试与变异：见第 3 项（b、c 由第 3 项的新断言钉；a、d 不钉，理由见第 3 项）。
     - 完成线：hunk 与抬头的三条 `grep '^@@'` 相符；第 3 项的变异都按期望。

  3. **清单测试的已发布节（R，r1；FINAL 17 ⑦8 与 FINAL 19 ⑦17 触发）**。改前改后：
     | 行 | 改前 | 改后 |
     |---|---|---|
     | :11–13 | C、D 两库账本；「A later release section takes every migration after D.」 | 保留 C、D 两句，加 E、F：「E and F were applied in full on staging (E 2026-12-18T01:30:27Z, ledger 20261218013025; F 01:30:34Z, ledger 20261218013032) and production (E 03:51:24Z, ledger 20261218035121; F 03:51:33Z, ledger 20261218035131).」末句改成「… every migration after F.」 |
     | :14 | `RELEASED_THROUGH = '20261207155104'` | `RELEASED_THROUGH = '20261216144317'` |
     | :14 之后新增 | — | `// The campus checks release (C, then D) ends here.` 与 `const CAMPUS_THROUGH = '20261207155104'`；`const E_THROUGH = '20261216021530'` |
     | :158 | `file.slice(0, 14) <= RELEASED_THROUGH` | `file.slice(0, 14) <= CAMPUS_THROUGH`（期望 [C, D] 不变） |
     | :197 测试名 | 「every migration after the released sections is in the member invisible-text release」 | 「the released member invisible-text section keeps E and its sent bytes」 |
     | :198–200 | `pending = … > RELEASED_THROUGH`；`pending[0]` 是 E | `files = … > CAMPUS_THROUGH && <= E_THROUGH`；`assert.deepEqual(files, [E], 'the released member invisible-text section is closed; a new migration belongs to a later section')`；`const [migration] = files` |
     | :217–225 后追加 | — | `assert.match(prose, /This sequence was applied in full on staging \(2026-12-18T01:30:27Z\) and production \(03:51:24Z the same day\)\. Do not run it again on either database/)` |
     | :236 测试名 | 「F is in the public-content invisible-text release」 | 「the released public-content invisible-text section keeps F and its sent bytes」 |
     | :237–239 | `pending`；`deepEqual(pending, [E, F])` | `files = … > E_THROUGH && <= RELEASED_THROUGH`；`assert.deepEqual(files, [migration], 'the released public-content invisible-text section is closed; …')`，migration 照原 :238 的 find 取 |
     | :256–267 后追加 | — | 同 E 的那条正则，时间换成 F 的 |
     | :286 之后追加 | — | `assert.ok(member.includes('- Staging: turned on at 2026-12-18T03:55:42Z.'), …)`、production 同 |
     | :291 之后新增一条测试 | — | 「no migration after the released sections is waiting without a release section」：`assert.deepEqual((await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH), [], 'a migration after F needs its own release section in RUNBOOK.md and in this test')` |
     | :293 | `101` | `103` |
     - E、F 两条测试里现有的 Before every run 断言（:210–216、:250–255）、散文断言（:218–224、:257–266）、失败表与起点表断言都保留：那些句子仍在节里，作为记录。
     - 不钉 :26 和 README:92：现有测试不钉 :25；scripts/release-migration-count-boundary.test.mjs:30–43 只钉 README:91 的计数（191），没有测试钉 :92 的各迁移状态；只为一句索引加断言等于钉文字。
     - 测试名对账（基线与门禁 test 日志里测试名的多重集合差，照 L747 的做法）：本文件新增 3（:197、:236 的两个新名与守卫那条），消失 2（:197、:236 的两个旧名），净 +1。
     - 变异（R 工作树里原地做；①–④、⑦ 用 `$EV/mutate.sh`（D65 mutate.sh 的副本，第 9 项 b）：持锁、改一处、单跑清单测试、恢复、核 sha256 与 `git status --porcelain`）：
       - ① RELEASED_THROUGH 改回 `'20261207155104'` → F 那条（files 为空）、守卫那条（[E, F]）、计数那条（101 ≠ 103）红。
       - ② CAMPUS_THROUGH 改成 `'20261216144317'` → C+D 那条（[C, D, E, F]）与 E 那条（files 为空）红，其余绿。
       - ③ 删掉 E 节「已跑完」段 → 只红 E 那条（新正则）。
       - ④ 删掉 F 节「已跑完」段 → 只红 F 那条。
       - ⑤ 在 supabase/migrations/ 下临时加空文件 `20261217000000_d66_probe.sql` → 只红守卫那条（计数仍 103）。
       - ⑥ 临时加 `20261210000000_d66_probe.sql`（D 与 E 之间）→ E 那条（[probe, E]）与计数那条（104）红。
       - ⑦ 删掉开关节 Staging 那一行 → 只红开关那条。
       - ⑤⑥ mutate.sh 做不了（它只替换已有文件里的一处）。手工做，不写新脚本：在同一个 `flock $LOCK` 下依次记 `git status --porcelain`；建空的探针文件；单跑清单测试；`rm` 探针；核 `git status --porcelain` 与建之前相同、探针路径不存在。每条命令与输出记进 STATUS_LOG。探针不进 manifest；探针在时只跑清单测试这一个文件（scripts/release-migration-count-boundary.test.mjs 会因多一个 .sql 变红），删掉并核过之后才跑任何别的测试、门禁或推送。
     - 完成线：单跑清单测试通过；七条变异都按期望；hunk 只在上表的行。

  4. **其余仍写着「未发布」「关着」的地方的去向**（`git grep` @156c5bde，第 1 项 f）
     - 改：RUNBOOK.md:26（第 2 项 a）、README.md:92（第 2 项 d）、清单测试 :197–239（第 3 项）。
     - 不改，理由：
       - RUNBOOK E、F 两节和开关节里发布当时的规则：「The member switch is not turned on anywhere until …」（:933–934、:1063–1064）；「the member switch must still return one row with enabled false」（:929–931、:1028–1030）；「the member switch is considered only after step 6 has passed on both databases」（:962）；E 节说明段「so that both pending releases are sent alike」（:882–884，清单测试 :231 逐字钉）；各节「Until this sequence has passed …」（:870、:1064–1069）；开关节「When」与七个条件（:1364–1390）。加了「已跑完」段之后它们仍是正确的历史；清单测试钉着（:222、:231、:263、:285–286）。
       - RUNBOOK.md:1370–1374「new events are disabled by default」：说的是迁移的默认值，仍对。
       - app/smoke/pages.smoke.spec.ts:209（`community_member_events_open` 替身返回 false）、community-member-events.spec.ts:176（开关关时表单链接保持关闭）、scripts/public-read-schema.test.mjs:22、:90、scripts/community-member-events.test.mjs:112–184：测的是开关两种取值的行为或探针，不是生产状态。
       - scripts/fixtures/community-member-events-database.mjs:111、:128：只是 E、F 文件名常量（scripts/fixtures 零 diff）。
       - 材料 STATUS :52、:59、:72 等前几批开工背景：逐字照录，不改。（STATUS :321、:381、:390 要改，见第 7 项 c。）
       - 材料 ENGINEERING.md:561（开关关时报 `member_events_closed`）、:572（「开关默认关闭；打开的权限、前提和 VERIFY 顺序见代码分支 RUNBOOK…」）：说的是迁移默认值和关着时的行为，仍对。
       - ENV_CHECKLIST、docs/：没有命中。
     - 完成线：本项无代码改动；FINAL 20 ⑦ 列出上面不改的各处与理由。

  5. **build-compat 轮询测试的竞态（R，r2；run 50195855499）**
     - 依据：代码 @156c5bde；chokidar 读的是本机已装的 4.0.3（`chokidar-runtime`，与 156c5bde 的锁条目 app/package-lock.json:5987–5991 同一版本，`git diff 2af2a166 156c5bde -- app/build-compat` 为空）。适配器以 `require` 加载，解析到 CommonJS 构建（package.json exports "require": "./index.js"）；handler.js:4 是 `const fs_1 = require("fs")`，:268 调 `(0, fs_1.watchFile)(…)`，调用时才取属性，所以在文件被加入之前替换 `require('node:fs').watchFile` 能截到它。ESM 构建（esm/handler.js:1 具名导入）截不到；测试不得经 ESM 导入 chokidar。libuv 那一段出自起草时子任务读的上游源码（libuv v1.48.0 src/fs-poll.c:99、:208–215），标为「上游源码，未在本机核」。
     - a. **竞态在哪**：
       - 测试：:36 `usePolling: true, interval: 20`；:47 写 `missing/nested/new.txt` = `'added'`（5 字节），:48 等 add；:49 改写成 `'edited contents'`（15 字节），:50 等 change；`eventually` 的期限是 4000 ms（:13），4053 ms 就是期限到了，change 一次也没来。
       - 适配器：index.cjs:133–134 对 change 总是转发，没有定时器、stat 或 watchFile，不会丢 change。
       - 后端：chokidar 4.0.3 handler.js:582 先 stat 新文件，:396 同步调 `fs.watchFile`，:401 再发 add。`fs.watchFile` 的基准 stat 由 libuv 在线程池上异步取，第一次结果只存作基准、不回调。测试的改写若早于这次基准 stat，基准里已含改动，之后每次轮询都与基准相同，handler.js:273 的回调永远不触发。
       - 目录同样如此（add 那一步）：handler.js `_handleDir` 先 :547 等目录读完，:551 才挂目录的 `fs.watchFile`（基准 stat 同样异步），:596 返回后 :622 就 ready。所以 ready 可能早于 cwd 的基准 stat；测试 ready 之后马上建 `missing/`，若早于基准，cwd 的变化被吸进基准、永不报，之后没有任何写入再碰 cwd，`missing/nested/new.txt` 的 add 就不来（「Timed out: new nested file」，events 为空）。新目录本身也有同样的窗口：:547 读完新目录、:551 才挂它的 `fs.watchFile`，其间才出现的文件永不被发现。b ② 用改名关掉新目录这一段，用 cwd 的 mtime 补触容忍 cwd 基准晚到。审阅在 156c5bde 的临时工作树（node 22 容器、本机已装 4.0.3）里用加入改名与目录 mtime 补触之前的写法整文件跑 180 轮，3 轮这样红，都在 d 的新测试、都在 add 步；原测试 :47–48 的旧写法同样暴露。照现行 b ①–④ 与 d 的写法，两次审阅在同一容器里串行与多路并行分别跑 300 轮、350 轮，都 0 失败；变异 ① 每次都红在 Timed out: file edit、rc 1，没有挂住。所以 R 的 head 上五十轮全过是有依据的期望，任何一次 W 红都是第 9 项 c 的停下条件，不是预期的偶发。
       - 同一条测试里另外两处等待是同一个竞态（裁定见第 5 项 b ③④）：:54 在 cwd 里新建 `dynamic/start.txt`、:55 等「dynamic file」，与 :47–48 同形；:62 重新 add `dynamic` 后，`_handleDir` 先读目录（:63 等的 later.txt 由此发出）、再挂 `dynamic/` 的 `fs.watchFile`（基准 stat 异步），:64 写 `dynamic/future.txt` 若早于这次基准，变化被吸进基准，:65「re-add observes future file」超时。读码结论，没有在容器里复现。
       - 结论：漏报在 chokidar 的轮询后端，测试在 add 之后至多约 20 ms 就改写、在 ready 之后马上建目录，把它暴露出来；不在 index.cjs。真实开发模式下用轮询时，落在这个窗口里的那一次改动同样不报（下一次改动能报）。不是 mtime 精度：大小 5 → 15 字节。没有 runner 指标，所以「这一次就是这个原因」是推断（4053 ms 与期限吻合、重跑通过）。
     - b. **修法**（只改测试）：① :49–50 换成在 `eventually` 里每轮写入长度不同的新内容，直到收到 change。② :47–48 与新测试的 add 都不在 cwd 里直接写：先在 cwd 的同级目录（同一 fixture 根下、cwd 之外，例如 `path.join(root, 'prepared')`）建好 `missing/nested/new.txt`（内容 `'added'`），再用一次 `fs.renameSync(path.join(<同级目录>, 'missing'), path.join(cwd, 'missing'))` 移进 cwd，目录出现时文件已在里面；然后 `eventually` 等 add，每轮 add 还没来就 `fs.utimesSync(cwd, s, s)`，s = `Date.now() / 1000`（当前时刻，带小数秒；两轮相隔约 20 ms，逐轮严格递增），让 cwd 的轮询再读一次目录。s 不得晚于当前时刻：chokidar 只在目录的大小变了或 mtime 增大时报（handler.js:273），未来的 mtime 一旦记作上一次的值，之后该目录里任何没有被更晚的补触盖过的真实变化（例如补触用的是固定的未来值，或某一步的等待不补触）都被吞掉，直到真实时间追上它。③ :54–55 同样：在同级目录建好 `dynamic/start.txt`（内容不变），一次 `fs.renameSync` 移进 cwd，等「dynamic file」时每轮照 ② 补触 cwd。④ :64–65：`dynamic/future.txt` 照旧在 cwd 里写一次，等「re-add observes future file」时每轮 add 还没来就照 ② 补触 `path.join(cwd, 'dynamic')`。:51–52 的 unlink、:56–63（unwatch、:58–61 的负向检查、重新 add）、:67–76（含 :74–76 关闭后的负向检查）和其余两条已有测试都不改。不在 `eventually` 里删除重建（会多出 unlink 事件，:52 的「file unlink」可能因旧事件通过），add 的几步也不重写文件。`missing`、`dynamic` 在开始监听时都不存在，「future paths」的覆盖不变。平常仍是一次改名（或一次写入）、一次改动；坏情况下放出基准后一个轮询（约 20 ms）内收敛。它只容忍「ready 之后 cwd 的基准晚于改名、add 之后的第一次改动可能被吸收」；稳态改动不报照样 4 s 变红。加一段 ASCII 注释（各处共用）说明为什么改名进来、补触目录 mtime（只补到当前时刻）、改动重写到收到事件为止。注释与 PR 正文只写已核的事：竞态出自读 chokidar 4.0.3 CommonJS 构建（handler.js 行号）；CI 那次失败的原因写作推断（4053 ms 与 4000 ms 期限吻合、重跑通过）；libuv 的基准 stat 写作上游源码、未在本机核；确定性测试只复现改动那一步，add 的几步没有确定性复现。不改 index.cjs（补 stat 关不上窗口，还要去重和定时器）、不改 chokidar（与 watch/README.md:5「unmodified official `chokidar@4.0.3` runtime」相悖）、不加固定等待。向 chokidar 上游报告列为 FINAL 20 ⑦ 的后续，OMO 不在仓库以外提交。
     - c. **钉字节的两条测试**：
       - scripts/build-compat.test.mjs:15–26「build consumers install the reviewed compatibility packages with matching source bytes」：:25 当场比安装后的 chokidar 入口和源码 app/build-compat/watch/index.cjs 的 sha256（glob 同理），不存期望值；:36–39 钉 chokidar-runtime 是 4.0.3。W 测试不在比对之列，也不安装（watch/package.json `"files": ["index.cjs", "README.md"]`）。
       - scripts/bundled-braces-source.test.mjs:16–29：:20 断言只有 rollup、vite 两个归档，钉各自的 sha256、sha512 和锁行；Vite 重建时 rebuild-vite.py:181–183 用 Vite 自己的 chokidar。
       - 结论：只改 W 测试，不改任何钉值、不重建归档、锁不动。watch/README.md 在 `files` 里，改它会改变安装字节、触发 source-builds/README.md:11 的整套复核，所以不改。
     - d. **确定性复现**：W 测试同一文件里加一条测试「an edit made before the polling baseline stat is still reported」。挂监听之后、写文件之前，用 `t.after` 里恢复的替身换掉 `require('node:fs').watchFile` 和 `unwatchFile`：对 `path.join(cwd, 'missing/nested/new.txt')`（chokidar 传给 `fs.watchFile` 的是绝对路径，handler.js:396 → :268；比相对串什么也扣不到）把真正的 `fs.watchFile` 调用（也就是基准 stat）扣在一个闸门后，测试写完第一次改动之后才放；放之前先 `assert.ok(held.length > 0, 'the baseline stat of the new file is held')`，测试一旦不再复现这个交错就红。这样基准一定在改动之后取，就是 CI 那次输掉的交错，不靠运气。新测试的 add 用 b ② 的改名写法、改动用 b ①；原测试 :47–50 同样换成 b ②①。闸门在测试体里第一次改动之后放开；`unwatchFile` 替身对目标路径丢掉所有还扣着的调用；`t.after` 只把 `fs.watchFile`、`fs.unwatchFile` 换回原函数，监听关掉之后不再补放任何扣着的调用（补放会起一个没人 unwatch 的持久 StatWatcher，进程不退出，五十轮循环会挂住）；不加新的固定等待（:60 的 `pause(250)`、:74 的 `pause(100)` 是原有的观察，不在本项范围）。
       - 测试名对账：新增 1，消失 0；全量 run 里它随 scripts/build-compat.test.mjs 一起跑、以自己的测试名出现（第 1 项 g）。
     - 变异（R 工作树里原地做，单跑 `RUN_CMD='cd app && node --test build-compat/watch/watcher.test.cjs'`）：
       - ① 新测试里的循环改写换回单次改写（闸门照扣）→ 新测试每次都红（Timed out: file edit）。这是因果证据：基准晚于改动时单次改写必漏。
       - ② 原测试 :49–50 换回旧写法 → 单跑通常仍过（这正是偶发的样子），只记录，不作判据。
     - 完成线：W 测试单跑通过，:31 那条在第 9 项 c 的五十轮里每轮都过（含「dynamic file」那一步）；变异 ① 按期望；scripts/build-compat.test.mjs、scripts/bundled-braces-source.test.mjs 单跑通过；`git diff --name-only 156c5bde <R head> -- app/build-compat` 只有 watcher.test.cjs。d 的确定性测试只覆盖改动那一步的竞态；add 的三处等待（:47–48、:54–55、:64–65）的竞态由改名写法与目录 mtime 补触消除，没有确定性复现。

  6. **FINAL 19 ⑦ 各条的去向**（写进 FINAL 20 ⑦ 末尾「FINAL 19 ⑦ 各条的去向」）
     - 已关闭：
       - 8（回复开关若再关，先改 E、F Before every run 里那一行）：E、F 已在两库跑完，两节现在写明不再跑（第 2 项 b），这个提醒不会再触发；C+D 节对它自己的回复开关行也是这样处理的（:787–790）。
       - 11（FINAL 18 ⑦11–14 的状态）：FINAL 18 ⑦11 随 #395 进 main（156c5bde），随 156c5bde 的 H5 发布上线（第 0 项 ⑥）；FINAL 18 ⑦12 在材料 3f598756 完成；FINAL 18 ⑦13 由 #394（ee6cd338）关闭，main push run 50185310800 审计执行并通过（第 0 项 ①）；FINAL 18 ⑦14 随 #395 进 main。
       - 15（PR-DEP、PR-Fx 等合并）：四个 PR 都已合并（第 0 项 ①）。
       - 16（审计只因 GHSA-rfgr-cjwv-66j6 红到 PR-DEP 合并）：50185310800、50195855499 第 2 次、50201801606 审计都执行并通过。
       - 18（d452f0b8 说明那句）：156c5bde 的 squash 正文没有那句（`git show -s --format=%B 156c5bde` 核过）。
       - 17 里的 FINAL 17 ⑦8：由本批第 3 项做（RELEASED_THROUGH 提到 F）；条件「两库 E 第 6 步的书面回执」由第 0 项 ③⑤ 满足，F 同样。
       - 17 里的 FINAL 17 ⑦5：由本批第 7 项 d 在材料里做（ENGINEERING §13 第 13 行）。
     - FINAL 19 ⑦12（plaza 动态模式 :1902、:1980，两个评论框 plaza :2285、:556、:559，post :1145、:351、:354 仍用 `.trim()`）、FINAL 19 ⑦13（ListingPreview.vue:13）：不在本批（裁定 7），触发条件照旧。理由：开关打开不改这几处代码；只含 Z_E/W 的评论仍由 checkContent 以 content_required 文案拒绝，没有新的放行路径。
     - 其余照旧写触发条件：1（原子发布契约）、2（ci.yml:521–522，本批 .github/ 零 diff）、3（全局 normalize 类、remoteModerate、dupKey）、4（rideshare 路线字段）、5（campus_check_idx，本批没有迁移）、6（`?eventId=`，生产仍没有调用方）、7（private-chat-media.spec.ts:101，照基线、最终门禁与 PR-R 的 smoke 结果写有没有超时）、9（已知限制）、10（翻译补写只 console.warn）、14（C+D 节 :777–779、:852 已发布、钉着）。
     - 新增（写进 FINAL 20 ⑦）：向 chokidar 上游报告轮询基准竞态；D-28 仍开着；PR-R 的合并；第一条 3715 导入；E6；E8；回复通知的三账号核对；第 0 项 ⑪ 里能由开关已开解释的红 job（若有，第 1 项 j）；viewport-inset-consumers.spec.ts:203 的 smoke 竞态（50228168804 第 1 次：「New topic」严格模式同时命中 plaza 空状态按钮与浮动按钮，usePlaza.ts:34 的 loading 初值 false；连同慢加载时用户可能看到的空状态一闪，带触发条件）；第 4 项不改的各处。
     - 完成线：FINAL 20 ⑦ 每条有去向。

  7. **材料（只追加；只改写明的位置）**
     - a. STATUS_LOG.md：原 9965 行不动，L751（:9949）之后追加。L752 照录第 0 项第一段 ①–⑪；L753 照录第二段；L754 起是本批记录。
     - b. DECISIONS.md：D-66 由 supervisor 写入，OMO 不改；D-28（:4400–4404）与运营负责人表（:4460–4470）也不改（裁定 6）。
     - c. STATUS.md（材料第二次推送，与 FINAL 同一提交）：第 0 项的新节插在 :16 之前；:5 next_task_id 写 D-67；:8 本批摘要（PR-R 写作「草稿 PR #<号>（合并归发布负责人）」，不写「未合并」；那时 PR-R 已合并就照裁定 10 写）；:319、:320 换成：
       - :319 `| P4.11b | 未开始 | 依赖 P4.10，以及 P4.3 或学校路径：学校路径只剩发布负责人导入第一条；成员活动 2026-12-18 已在两库打开，但网友发起的活动不算 DoD ② 的非网友来源 |`
       - :320 `| P4.10 | 未开始，等发布负责人 | 前提 ① 仍不满足：公开活动页上没有活动（156c5bde 的 H5 发布后浏览器核，D-66 第 0 项 ⑧）；CAACI 路径等 P4.3 上线并开同步，学校路径只剩发布负责人导入第一条；成员活动开关打开不改变前提 ① |`
       - :321 P4.6：「开关false（D-61第0项）」换成「成员开关 2026-12-18 已在两库打开（staging 03:55:42Z、生产 03:55:56Z，D-66 第 0 项 ⑦）」；「；开关还等迁移 E 两库第 6 步和带 D-63 客户端（e3）的受监督 H5 发布（D-63），以及迁移 F 两库第 7 步（D-64）」连同开头的「；」整段删掉；同行其余不动。:390 阻塞第 41 条：「成员开关仍关」换成「成员开关 2026-12-18 已在两库打开（staging 03:55:42Z、生产 03:55:56Z，D-66 第 0 项 ⑦）」，同行其余不动。
       - :327 阻塞第 1 条：「两个开关仍关，小程序未发布」→「回复开关 2026-12-12、成员开关 2026-12-18 已在两库打开（D-66 第 0 项 ⑦），小程序未发布」，同行其余不动。
       - :381 阻塞第 33 条：「当前默认关闭。」换成「成员开关 2026-12-18 已在两库打开（staging 03:55:42Z、生产 03:55:56Z，D-66 第 0 项 ⑦）。」；「在草稿 PR #392，未合并、未应用；」→「随 #392（2792c86d）合并，2026-12-18 两库应用（D-66 第 0 项 ③⑤）；」；「（e3，4173 个码位），同样未合并。」→「（e3，4173 个码位），随 #392 合并，随 156c5bde 的 H5 发布上线（D-66 第 0 项 ⑥）。」；「在草稿 PR #393（叠在 #392 上），未合并、未应用」→「随 #393（f4901816）合并，2026-12-18 两库应用（D-66 第 0 项 ③⑤）」。同行其余不动（「两库第 9、16 步之后读开关行都是 enabled=false」是历史，留着）。
       - 改完只在本项改过的各行（:5、:8、:319、:320、:321、:327、:381、:390 的新文本）里 grep `仍关|开关false|未应用|未合并`，有命中就停下报告。各开工背景节（逐字照录）不查、不改；照 2eb5475b 的命中，:10（第十五批交付时的记录）与插入前的 :30（第十八批开工背景，逐字照录）是接受的历史，不查、不改；新插入的第二十批开工背景节同样不查。grep 命令、输出与这份接受清单一起记进 STATUS_LOG。
       - 核对：hunk 旧行号只落在 5、8、15（插入）、319、320、321、327、381、390。
     - d. ENGINEERING.md §13 第 13 行（:948，FINAL 17 ⑦5）：照 D-64 只改末格（「怎么查 / 截止」），换成「已修（E、F）：E 2026-12-18 两库应用（staging 01:30:27Z、生产 03:51:24Z），成员活动守卫与客户端 EVENT_INVISIBLE 都换成 Z_E（4173 码位），客户端随 156c5bde 的 H5 发布；话题、评论、商品由 F 同日应用（staging 01:30:34Z、生产 03:51:33Z）。实测见 D-66 第 0 项 ③⑤」；前三格保留。核对：hunk 只在 :948。
     - e. 材料 RUNBOOK.md（第一次推送）：§3 :141、:143 项目格末尾补「#392 已由 supervisor squash（2792c86d）」「#393 已由 supervisor squash（f4901816）」，并去掉「草稿」的说法；:145 Fx、:146 DEP 两行项目格末尾补「已由 supervisor squash（#395 156c5bde、#394 ee6cd338），D-66 起只读」；:147 confirm-f 照 :142、:144 写成「已 remove」；:147 之后加 R（~/work/illini-release-records，第 9 项 b）与基线工作树 ~/work/confirm-main-156c5bde 两行，R 行 PR 号先写「待开」；§12 6b（:777）在 codex/config-semver-20261217 之后加 R 的分支名。核对（每次推送都对上一次材料推送的 head 做 `git diff -U0`，第一次对 2eb5475b）：第一次 hunk 旧行号只落在 141、143、145–147、147 之后的插入、777；第二次只在 R 那一行（补 PR 号）；第三次只在 141、143、145、146 与 confirm-main 那一行，合并在第二次推送之后才看到时另加 R 那一行（裁定 10，第 9 项 g）。
     - f. FINAL.md：在 :2630（文件末尾）之后追加「## 第二十批（D-66）」八节，格式照第十九批。
       - ④ 写 FINAL 19 ④ 各条的去向：合并顺序与两次并入 main（已做，第 0 项 ①）、合并之后的 run 与审计预期（已结，第 0 项 ①②④）、staging 之后的手动 CI（已做，50201801606）、H5 发布（已做）、E、F 两库发布（已做）、成员开关（已开）；FINAL 18 ④ 转来的：带 e3 客户端的 H5 发布已结（156c5bde 含 e3），第一条 3715 导入、回复通知三账号核对、E6、E8 仍等发布负责人，D-28 未答复；private-chat-media.spec.ts:101 照旧在 ⑦。四条已合并分支：supervisor 约 04:56Z 删除，回读已不在远端（第 0 项 ⑨），已做。
       - ⑥ 必写：R 的改动都没有在托管库上实测（本批不碰托管库）；W 测试的修法只在容器、五十轮循环和 PR CI 上验证，没有在开发者长跑的开发模式下验证；成员活动开关打开后的举报处理没有实测。末尾「FINAL 19 ⑥ 各条的去向」：⑥1（Fx 未在托管库或微信运行时上实测）：托管库与 H5 的部分由第 0 项 ③⑤⑥ 关闭，微信运行时与真机的部分仍成立（同 ⑥5）；⑥2（端点角色）部分变化：生产 E、F 的 VERIFY 经同一端点通过（第 0 项 ⑤），说明它在生产能执行 VERIFY_F 调的 private 函数；角色名在生产没有读；只读角色能否执行仍未测；⑥3（main 审计等 PR-DEP）由 50185310800 关闭；⑥4（L-SQL）作为历史仍成立；⑥5（没有小程序与真机测试）仍成立；FINAL 19 ⑥ 转来的 FINAL 18 ⑥ 各条：1（F 没有应用到任何托管库）由第 0 项 ③⑤ 关闭；2（REGRESSION_F 只在本机 L-SQL 上验证）、3（finish_listing_translation 旧用例）、5（表情渲染）、6（finisher 被拒那一轮 state 写 complete）、8（REGRESSION_20260718230000 已红）仍成立，本批没有碰；4（微信运行时）仍成立（同 FINAL 19 ⑥5）；7（两库计数）写「仍成立，本批没有新计数」，不写任何数字；9（main 审计）由 50185310800 关闭；10（F 的服务端没有经 CI 或托管写入路径实测）由第 0 项 ③④⑤ 关闭；11（生产第 2 步之后、带 F 客户端的 H5 发布之前旧客户端报通用错误）窗口已过：生产 F 03:51:33Z，156c5bde 的部署 03:53:03Z READY（第 0 项 ⑤⑥）。
       - ⑧ 分两张单子，格式照 FINAL 19 ⑧。代发布负责人定的：裁定 7（FINAL 19 ⑦12、⑦13 不在本批，保持现有行为）；撤回：把 ⑦12、⑦13 排进一批去做。supervisor 的裁定（单列，撤回方式都是「由 supervisor 另定」）：裁定 6（D-28 记为未答复）；守卫测试（第 3 项）；起草子任务临时下载两个上游文件的接受；D-65 顺序偏离的接受（第 0 项 ⑩）；r1 与 r2 都不砍（第 9 项 f）。末尾「FINAL 19 ⑧ 各条的去向」：代发布负责人定的 ⑧1（g3 裁定）仍有效；⑧2（RUNBOOK §12 8b 例外）的撤回方式「PR-DEP 不合并」随 #394 合并已不存在，写明现在的状态；⑧3（FINAL 18 ⑧ 转来的）逐条写仍有效或变化；supervisor 单列的三条：1（裁定 1，代码分支叫 Fx）仍有效；2（裁定 4，PR-Fx 的合并不等两库发布）、3（裁定 8，`-X ours`）已做完：Fx 以 `-X ours` 并上 main 得 4a749945，#395 → 156c5bde（第 0 项 ①）。
       - 末尾：第二次材料推送之前，照 D-61 第 10 项 g 对 FINAL 第二十批与 PR-R 正文做十六进制核对（`$EV/hexcheck.sh`，第 9 项 b；64 位与 50–63 位十六进制串对照 156c5bde 的 manifest 清单），含三步对照，结果写在第二十批末尾。
     - 完成线：材料第一次推送里有 L752–L753、开工记录和 e 的改动；第二次推送 FINAL 第二十批、STATUS、ENGINEERING、材料 RUNBOOK §3 R 行的 PR 号、STATUS_LOG 同一提交，只这五个文件；第三次推送见第 9 项 g。

  8. **四个已合并工作树**
     - 远端：四条已合并分支已由 supervisor 删除（第 0 项 ⑨），FINAL 20 ④ 记为已做；OMO 只推 R 与材料分支。
     - 本机：收尾时（第 9 项 g）OMO 对 ~/work/illini-member-invisible、~/work/illini-public-content-invisible、~/work/illini-public-content-followups、~/work/illini-config-semver 逐个先跑 `git status --porcelain`：为空才 `git worktree remove`（不带 --force）；不空就留下，记第一行状态。本地分支保留。材料 RUNBOOK §3 :141、:143、:145、:146 各写「已 remove」或「留下（不干净：<status 第一行>）」。

  9. **提交顺序、门禁、推送、截止、收尾**（写法照 D-65 第 12 项）
     - a. 提交顺序：R 上 r1（第 2、3 项）→ r2（第 5 项）。另允许修 CI 提交；每个修 CI 提交推送之前，在它的新 head 上重跑 `bash $EV/gate.sh <新标签> <新 head 完整值>` 与 r-checks.sh（判法照 c，五十轮与范围行都要过），测试名对上一次门禁对账。PR-R 合并后不需要 H5 发布：r1 只改文档和测试；r2 只改 W 测试，不改任何会安装进 node_modules 的文件（第 5 项 c）。
     - b. 开工对账与基线：照 D-65 第 3 项（T0 一行、fetch、gh 核 #392–#395 MERGED、远端没有 R、进程与容器 0、worktree 对表、illini-docs 的 fetch 照第 9 项 d 的材料规则（基准 2eb5475b）、复制 D65 的 baseline.sh、gate.sh、ciboundary.sh 并只改路径与 R/H）。另复制三份，各自只许这些改动：`$EV/r-checks.sh`（fx-checks.sh：R= R 工作树，F0= 156c5bde 的完整 sha，冻结文件清单不变，清单测试与 RUNBOOK 两段 hunk 循环整段换成抬头的三条规则，另加一行范围检查 `scope_files=$(git diff --name-only "$F0" "$H" | sort | tr '\n' ' '); [ "$scope_files" = 'README.md RUNBOOK.md app/build-compat/watch/watcher.test.cjs scripts/community-release-checklist-boundary.test.mjs ' ] || { [ "${R2_SKIPPED:-}" = 1 ] && [ "$scope_files" = 'README.md RUNBOOK.md scripts/community-release-checklist-boundary.test.mjs ' ]; } || stop scope`（抬头裁定 2；在 R 的最终 head 上跑；R2_SKIPPED=1 只在 STATUS_LOG 记了 r2【跳过】之后设，第 9 项 f）；`$EV/mutate.sh`（mutate.sh：W= R 工作树，EV=~/work/evidence/D66）；`$EV/hexcheck.sh`（hexcheck.sh：路径与基准 156c5bde）。六份副本（baseline.sh、gate.sh、ciboundary.sh、r-checks.sh、mutate.sh、hexcheck.sh）对 D65 原件的 `diff -u` 都记进 STATUS_LOG。baseline.sh、gate.sh 另唯一允许的改动：`step repeat …marketplace-responsive.spec.ts:699 --repeat-each=60… smoke` 那一行换成下面这一行（这两份的 diff 只应有路径、R/H 和这一行，baseline.sh 另加下面抖动规则那一行；gate.sh 的 R= ~/work/illini-release-records）：
       `step wloop env RUN_CMD='cd app && f=0; for i in $(seq 1 50); do timeout 120 node --test build-compat/watch/watcher.test.cjs > /tmp/w.log 2>&1; r=$?; echo "W_ROUND $i rc=$r"; [ $r -eq 0 ] || { f=$((f+1)); sed "s/^/W_FAIL_$i /" /tmp/w.log; }; done; rm -f /tmp/w.log; echo "W_FAILED=$f"; [ $f -eq 0 ]' "$RC" "$R" cmd`
       **工作树**（照 D-65 第 3 项 c，umask 022）：`git worktree add -b codex/community-release-records-<开工日> ~/work/illini-release-records 156c5bde2a90a87c067211a85514ad3cf5495f2d` 与 `git worktree add --detach ~/work/confirm-main-156c5bde 156c5bde2a90a87c067211a85514ad3cf5495f2d`；两处 `git rev-parse HEAD` 都等于 156c5bde2a90a87c067211a85514ad3cf5495f2d；然后 `flock $LOCK $RC ~/work/illini-release-records install` 与 `flock $LOCK $RC ~/work/confirm-main-156c5bde install`（都 rc 0），才做第 2–5 项的单跑与变异。
       每轮是新进程，限时 120 s（rc 124 算一轮失败，日志照留；R 的 head 带 r2 时它就是第 9 项 c 的 W 失败（停下、不推送）），不在第一次失败时停。基线建在 detached 的 ~/work/confirm-main-156c5bde：全量、W 五十轮、CI 边界。预计 TEST 3183/3182/0/1（同 L747），smoke 824 过 1 跳过，npmaudit 0 个 advisory（#394 之后）。五十轮的结果不在 $E/wloop.stdout 里（那里只有 `STEP cmd rc=<n>`）：W_ROUND、W_FAIL_<i>、W_FAILED 在它头行 `log=` 指的 `${log%.log}-cmd.log` 里，脚本跑完后手工复制成 $E/wloop.cmd.log（基线、门禁各一份）。基线的 W_FAILED 照记，不是停下的理由（这正是本批要修的竞态）。基线的 npmaudit 若报 #394 合并（2026-12-17T23:40:38Z）之后发布、main push run 50185310800 的审计里没有的 advisory：每条的 id 与发布时间记进 STATUS_LOG 与 FINAL 20 ⑦，继续；只因此造成的全量步 rc=1 不是停下的理由。
       **抖动规则**（只限基线）：判据 WONLY 对一份 TAP 日志 $T 判：至少一行顶格 `not ok`；每一行顶格 `not ok` 都恰好是第一条 W 测试的名字；每一行 `location:` 都以 app/build-compat/watch/watcher.test.cjs:31:1 结尾；每一行 `error:` 都恰好是 `'Timed out: <标签>'`，标签是 file edit、new nested file、dynamic file、re-add observes future file 之一。日志里 W 测试以测试名和 location 出现、不以 scripts/build-compat.test.mjs 出现（第 1 项 g），「只在 scripts/build-compat.test.mjs 里失败」就照这个判据核。W 测试的红一律看 `not ok` 行与步的 rc 判，不看 TEST 行的 fail 数：:31 的测试级限时（`{ timeout: 15000 }`）到了时 TAP 记作 cancelled，TEST 行仍是 fail=0。这样的红（`error: 'test timed out after 15000ms'`）不满足 WONLY：基线照下面的判法停下，是预期的停法，照实报告，不重新规划。WONLY 的写法（下面两行里 `<WONLY>` 都换成这段原文）：
       `grep -q '^not ok' "$T" && ! grep '^not ok' "$T" | grep -qvxE 'not ok [0-9]+ - real polling events cover initial scan, future paths, edits, unlink, add/unwatch and close' && ! grep -E '^ +location: ' "$T" | grep -qvE "/app/build-compat/watch/watcher\.test\.cjs:31:1'\$" && ! grep -E '^ +error: ' "$T" | grep -qvxE " +error: 'Timed out: (file edit|new nested file|dynamic file|re-add observes future file)'"`
       baseline.sh 在 `step full …` 那一行之后另加这一行（test 步的日志由 full.stdout 头行的 `log=` 定位，同 mutate.sh:32；full.stdout 本身只有 STEP 与 TEST 行）：
       `log=$(grep -oE 'log=[^ ]+' "$E/full.stdout" | head -1 | cut -d= -f2); T=${log%.log}-test.log; [ -s "$T" ] && <WONLY> && { cp "$T" "$E/full-test.log"; step test-retry "$RC" "$R" test; }`
       ciboundary.sh（TAP 直接在 ci/<label>.stdout 里）在 :21 的 `rc=$?` 之后另加这一行；它的 diff 只应有 D65 → D66 的路径和这一行：
       `T=$E/$label.stdout; [ "$label" = baseline ] && [ "$rc" -ne 0 ] && <WONLY> && bash "$0" "$dir" baseline-retry`
       回执：baseline-test-retry、ci-baseline-retry（receipts.txt）；重跑日志：$EV/baseline/test-retry.stdout 与它 `log=` 指的 test 日志、$EV/ci/baseline-retry.stdout。判法：全量步只有 test 红（npmaudit 照上面的 advisory 规则；smoke 照下一条）且 WONLY 成立，以 test-retry 为准；CI 边界红且 WONLY 成立，以 baseline-retry 为准；两份日志都留，失败记进 STATUS_LOG 作竞态的基线证据。重跑仍红、WONLY 不成立、或别的步红：停下报告。gate.sh 不加这一行；ciboundary.sh 那一行只在 label 为 baseline 时动作，门禁上的 W 红照 c 停下。
       **smoke 的已知竞态**（基线与 c 的门禁都适用；baseline.sh、gate.sh 不为它加行，抖动规则已用掉 baseline.sh 唯一多出的一行）：全量步里 smoke 红、其余每个红的步都由 advisory 规则或上面的抖动规则覆盖，smoke 日志（`${log%.log}-smoke.log`）只有 1 个失败，是 viewport-inset-consumers.spec.ts:193 那条用例在 :203 上 `New topic` 的 Playwright strict mode violation（第 9 项 e 的同一竞态）：在同一工作树里持锁单独跑这一个 spec 文件三次，n = 1、2、3 依次：先核那个工作树的 HEAD 等于该 head、`git status --porcelain` 为空，再在同一个 `flock $LOCK` 下照 D-65 step() 的守卫做：跑前跑后 `podman ps -q` 为空、`df -B1 --output=avail <工作树>` ≥ 50000000000（不符就停下），中间 `env SMOKE_SPECS=viewport-inset-consumers.spec.ts $RC <工作树> smoke > $E/smoke-retry-<n>.stdout`（$E 为 $EV/baseline 或 $EV/gate-<label>），跑完向 $EV/runs/receipts.txt 追加 `<baseline|gate-<label>>-smoke-retry-<n> rc=<rc> utc=<UTC>`；某一次 rc 不为 0 或没有 `STEP smoke rc=0` 就不跑后面的。两种补救（test-retry、三次单跑）各自独立做，两套回执与日志都留。三次都过，smoke 记为通过；原 smoke 日志与三份重跑日志都留，记进 STATUS_LOG 与 FINAL 20 ⑦。别的 smoke 红、或三次里任何一次不过：停下报告。门禁上只许用一次：R 的门禁（含修 CI 提交之前重跑的门禁）第二次碰到这个竞态，停下报告，不推送。
     - c. 门禁（R 最终 head）：照 D-65 第 12 项 b；`STEP cmd rc=0` 且 wloop.cmd.log 里 W_FAILED=0（五十轮全过，见 b）；smoke 的已知竞态照 b（三次单跑全过，门禁上只许一次）；全量 test 步与 CI 边界里 W 测试任何一次红（照 b 看 `not ok` 行与步的 rc，含测试级限时）都停下报告、不推送。TEST 预计 3185（+2），测试名对账：清单测试新增 3、消失 2（第 3 项）；W 测试新增 1、消失 0（第 5 项 d，按测试名对账）；其余文件新增 0、消失 0。npmaudit 应为 0 个 advisory，若基线之后有新发布的 advisory，记进 STATUS_LOG 和 FINAL ⑦、不挡 R 的门禁、在 confirm-main 上重跑审计核实；冻结检查照抬头。
     - d. 推送：每次推送前 fetch，照裁定 10 核对；17d 扫描（基准 156c5bde），推后核 ls-remote；代码推送经过 pre-push 钩子，不用 --no-verify，后台跑、不设短超时，钉子拦下或被打断、ls-remote 没变的不计预算（照 D-65 第 12 项 c）；例外：钉子的边界测试输出（git 把钉子的输出送到 stderr，所以推送命令照 D-65 fx-push.sh 以 `> $EV/<推送日志> 2>&1` 合并 stdout 与 stderr 完整留进 $EV，下面的核对对这份日志做；钉子自己的 boundaries.log 在它退出时删掉，.githooks/pre-push:140–141）里若有一行 `not ok`（不论缩进）是 W 测试任一条的名字，或某行 `location:` 落在 app/build-compat/watch/watcher.test.cjs，而 R 的 head 带 r2：照第 9 项 c 停下，照 D-65 第 12 项 c 结束残留进程，不再推，报告；只有别的拦下或打断才同一 head 再推一次。材料：每次材料提交（不只推送）前 `git -C ~/work/illini-docs fetch origin`：origin/codex/community-plan-v5 若在 OMO 上次推送（第一次之前是 2eb5475b）之后只多了只改 DECISIONS.md 的提交，`merge --ff-only` 后再提交；其他移动就停下报告（不 rebase、不 force）。被拒为 non-fast-forward 的推送不计入材料预算。第 7 项 c、d、e 的 hunk 核对按文件做（STATUS.md、ENGINEERING.md、RUNBOOK.md），`merge --ff-only` 带进来的 DECISIONS.md 改动是预期的，不对行号清单核。PR-R 标题：`docs(community): record the E and F releases and the member switch; close the released sections in the checklist test`；正文英文，写做了什么、测了什么、不做什么（不加迁移、不碰托管库、合并不发布）；原因的写法照第 5 项 b 注释那条，只写已核的事。材料 ≤ 3：第一次在第 9 项 b 之后（L752–L753、开工记录、第 7 项 e）；第二次在 PR-R 的 PR CI 有结论之后（第 7 项 f 完成线的五个文件）；第三次是收尾（g）。
     - e. PR CI 判法：照 D-64 第 8 项 d 的三种「无关」；同一 head 的失败 job 允许重跑一次。W 测试在 PR run 里任何一次红（R 的 head 带 r2）：停下，两份日志都留，不重跑到绿、不推送，报告 supervisor。PR-R 的 public-smoke（非必需检查）若红：它读候选库，不能拿 ⑪ 对照（第 1 项 j），只照 D-64 第 8 项 d 判（无关，或同一 head 重跑一次）；仍红就记进 STATUS_LOG 与 FINAL 20 ⑦，不归因于开关，不在 R 里修。viewport-inset-consumers.spec.ts:203 在「New topic」上的严格模式失败（同一行）是已知竞态，判为无关，该 job 同一 head 允许重跑一次。⑪ 仍是 main 合并后 staging 受保护 smoke 与发布就绪的证据。若 2026-12-21T09:00Z 的定时 run 落在本批期间，用 gh 只读读它，结果记进 STATUS_LOG 与 FINAL 20 ④。
     - f. 截止：r1、r2 都不砍（第 9 项 c 要求 R 的 head 上 W_FAILED=0，r2 只是一个测试文件里的两处小改）。软截止时还没进最终门禁：STATUS_LOG 记一行进度，继续；硬截止照 D-61 第 10 项 e。r2 若因硬截止或 supervisor 指示【跳过】：R 的 head 仍是旧 W 测试，五十轮照记、不判；全量与 CI 边界里的 W-only 失败照基线的抖动规则（WONLY）重跑一次，gate.sh 不加行，重跑手工照 baseline.sh 那一行的命令做并记回执。这时 R 的 head 只有 r1：r-checks.sh 以 R2_SKIPPED=1 跑，范围行接受三个文件的清单，裁定 2 的 app/build-compat diff 为空；门禁 TEST 预计 3184（+1），测试名对账清单测试新增 3、消失 2，W 测试新增 0、消失 0，其余照 c。
     - g. 收尾：照 D-65 第 12 项 f：目标；唯一提醒；`git worktree remove ~/work/confirm-main-156c5bde`（不带 --force）；照第 8 项处理四个已合并工作树；追加 STATUS_LOG；扫描；材料第三次推送；停下，不接 BACKLOG。第三次推送只含：STATUS_LOG（收尾记录）；材料 RUNBOOK §3（:141、:143、:145、:146 写 removed 或留下，confirm-main 那一行写「已 remove」；PR-R 的合并在第二次推送之后才看到时，R 那一行照裁定 10 改）。核对见第 7 项 e；第三次推送不动 FINAL、STATUS。
     - h. FINAL 第二十批八节：格式照第十九批；④⑥⑦⑧ 的必写内容见第 6 项与第 7 项 f。
     - 完成线：R 和材料按 d 推送并核远端；PR-R 的 PR CI 有结论；FINAL 第二十批与 STATUS 同一提交；收尾推送记下四个工作树的状态；目标结束、提醒取消。仍开着（归发布负责人，写进 FINAL 20 ⑦）：PR-R 的合并（第二次推送之前已合并时照裁定 10 去掉；之后才合并的只记进收尾的 STATUS_LOG）；D-28；第一条 3715 导入；E6、E8；回复通知三账号核对；向 chokidar 上游报告。

  - **附：起草时读过的文件和行号**（只读；代码 @156c5bde，材料 @2eb5475b）
    - 代码：RUNBOOK.md 各节标题、:13–27、:637–660、:771–872、:873–1070、:1362–1444、全文 grep「Record each|2026-12-12|switch time」；scripts/community-release-checklist-boundary.test.mjs:1–295；scripts/release-migration-count-boundary.test.mjs:30–43；supabase/_ops/PRECHECK_20261216021530_community_member_invisible.sql:18–33、:61–68；supabase/_ops/PRECHECK_20261216144317_community_public_content_invisible.sql:10–24；supabase/_ops/VERIFY_20261216021530_community_member_invisible.sql 的 RAISE 与开关行（:2、:25、:294–349）；VERIFY_F 的开关行（无命中）；scripts/community-member-invisible.test.mjs:80–100；README.md:86–100、:92 全行；supabase/migrations/ 的文件清单（14 位时间戳 103 个）；.github/workflows/ci.yml:27–28、:123、:383–589；app/smoke/pages.smoke.spec.ts:206–219；app/src/pages/event/create/index.vue:131–134；`git grep` 根 *.md、ENV_CHECKLIST、docs/、scripts/、app/smoke/、api/、app/src（两轮：宽词与 E/F/成员活动专词）；`git show -s --format=%B 156c5bde`；W 测试与 app/build-compat：见下。
    - 材料：FINAL.md:2208（第十七批）、:2317–2329（17 ⑦）、:2477–2630（第十九批，重点 ④ :2533–2556、⑥ :2574–2591、⑦ :2593–2617、⑧ :2621–2623）；STATUS.md:1–16、:319–322、:334、:378–390；STATUS_LOG.md 末尾 L747–L751；ENGINEERING.md:932–951（§13）；DECISIONS.md D-28 相关条目（:16、:69、:533、:850、:1049、:2845、:3351、:3642、:3733、:3993、:4400–4404、:4460–4470）；BACKLOG.md:1414–1460（P4.10、P4.11a、P4.11b）；RUNBOOK.md:141–150（§3）、:777（§12 6b）；各文件的 `wc -l`（FINAL 2630、STATUS_LOG 9965、STATUS 394、ENGINEERING 950、RUNBOOK 828）。
    - W 测试与 build-compat（@156c5bde）：app/build-compat/watch/watcher.test.cjs:11–19、:31–52；app/build-compat/watch/index.cjs:6–9、:126–136；scripts/build-compat.test.mjs:9、:15–26、:36–39；app/build-compat/watch/package.json 全文；app/.npmrc:1；app/package-lock.json:5974–5991；app/build-compat/watch/README.md:1–24；app/build-compat/source-builds/README.md:11；app/build-compat/source-builds/vite-6.4.6/rebuild-vite.py:176–190；scripts/bundled-braces-source.test.mjs:16–30；本机已装 chokidar 4.0.3 的 package.json exports、handler.js:4、:266–274、:394–402、:580–583、esm/handler.js:1。起草时的只读子任务另读了 index.cjs 全文、manifest.json、chokidar 4.0.3 的 index.js、上游 libuv fs-poll.c 与 Node lib/fs.js（它为读上游源码临时下载两个文件、读后删掉，没有碰任何仓库；supervisor 已接受，记 FINAL 20 ⑧）；它的报告在 $EV/watcher-analysis.md。
    - D-65 正式文（$EV 上一批归档的 D-65.md）:1–82，作格式范本；~/work/evidence/D65 的 baseline.sh、gate.sh、ciboundary.sh、mutate.sh、fx-checks.sh。
    - 远端：`git ls-remote` 四条分支、`gh pr list --state open`、`gh pr view 392–395`。
- **D-67 第二十一批：广场列表读完之前不显示空状态（FINAL 20 ⑦18），动态与两处评论框、商品预览改用 hasVisibleText 判断（⑦10、⑦11），FINAL 20 ⑦ 的去向**（2026-12-22 CT，supervisor 按 D-43 定并写入）
  - **性质**：三处用户看得到的客户端改动，加材料。不加迁移，不碰托管库；合并之后要一次受监督的 H5 发布，合并与发布都归发布负责人（或经他弹窗批准的 supervisor）；小程序不发布（第 7 项）。范围来源是发布负责人 2026-12-22 的弹窗「三处一起做（推荐）」（第 0 项）。改变用户看到的表现的几处细节由 supervisor 代定（裁定 3、4、5），PR-P 合并前发布负责人在合并弹窗里再看一次。
  - **基准**：代码 main = `291f13a7fcb8b06f746b9afb93886fc0bda66829`（#396 的 squash，唯一父提交 156c5bde，树 e3edc78e，等于 54e1174a 的树；app/ 与 156c5bde 逐字节相同）。材料 codex/community-plan-v5 = `615145ea8df2f5682d71e1b7c78ba4e2d68603b3`。**行号规则**：代码行号指 @291f13a7，材料行号指 @615145ea（省略时同此）。
  - **T0**（supervisor 下发时已填；第 8 项 b 开工前核）：T0 = `2026-12-22T06:00Z`（2026-12-22 00:00 CT）；软截止 = `2026-12-24T06:00Z`（2026-12-24 00:00 CT）；硬截止 = `2026-12-25T06:00Z`（2026-12-25 00:00 CT）；`<开工日>` = 20261222。
  - **记号**：P = 本批代码分支 `codex/community-plaza-visible-<开工日>`，工作树 ~/work/illini-plaza-visible；PR-P = 它的草稿 PR；p1、p2、p3 = P 上的提交（第 2、3、4 项）；`$EV` = ~/work/evidence/D67；`$RC`、`$LOCK` 同 D-65；Z_E、W 同 D-65（communityEvents.ts:7、:5）；无可见字符 = hasVisibleText 为 false 的输入；trim 漏过 = 无可见字符但 `.trim()` 之后不为空，即含至少一个 Z_E 或 U+0085（U+0085 在 W 里，但 String.prototype.trim 不去掉它；W 其余 25 个码位都去掉，community-required-visible-forms.test.mjs:78–83）；W 测试 = app/build-compat/watch/watcher.test.cjs（同 D-66，与码位类 W 无关；红不红照 D-66 第 9 项 b 看 `not ok` 行与步的 rc，含测试级限时）；首读 smoke = 新文件 app/smoke/plaza-first-read.spec.ts；可见输入测试 = 新文件 app/smoke/community-visible-input.test.mjs；包装测试 = 新文件 app/smoke/plaza-feed-settling.test.mjs；基线工作树 = detached 的 ~/work/confirm-main-291f13a7；R = D-66 的工作树 ~/work/illini-release-records。
  - **裁定**（正文写「裁定 n」即指这里）：
    1. 第 0 项是 supervisor 给定的文字，照 D-66 第 0 项的做法逐字照录（第 0 项、第 6 项 a、b）。**占位即停**：本文任何位置（含第 0 项）在开工时还有待填的 〔…〕 占位（例如 T0 那一格；本条与第 0 项说明里提到的「〔…〕」只是写法，不算），停下报告，不自己填。
    2. 一个代码分支 P，从 291f13a7fcb8b06f746b9afb93886fc0bda66829 新建（umask 022），工作树 ~/work/illini-plaza-visible；基线工作树 detached 的 ~/work/confirm-main-291f13a7，同一提交、umask 022。两处 HEAD 都用完整 SHA 核对，然后持锁在两处各跑一次 run-checks 的 install 步，之后才做任何单跑或变异。一个草稿 PR，base main。p1 = ⑦18（第 2 项）；p2 = ⑦10（第 3 项）；p3 = ⑦11（第 4 项）。不打算砍；硬截止逼着砍时先砍 p3、再砍 p2，p1 不砍。
    3. ⑦10 动态模式「只含不可见字符的文字 + 图片或关联商品」：选 A（supervisor 代发布负责人定）。理由：看起来空的文本框必须和空的文本框表现一样。若选 B，加了照片、框里只有一个不可见字符的成员会被告知「Write something first」，而同一张照片配真正空的框却能发出。A 不写出任何新东西：写进库的是今天空框就会写的那种纯图片或纯关联商品帖（content 是 F 接受的一个空格占位，content_i18n 为 null）。createPost 不改，它的 requireVisible 检查仍是最后一道。FINAL 21 ⑧ 照第 6 项 e 记。
    4. ⑦10 两处评论框与动态模式没有图片的情形：无可见字符的评论让发送按钮变灰（aria-disabled 为 true），提交什么都不做，与空框相同；没有图片或关联商品、无可见字符的动态提示 `plaza.needContent`，与空框相同（动态模式的提交按钮状态 :1218 同样按空框处理）。supervisor 代发布负责人定（第 0 项），记 FINAL 21 ⑧「代发布负责人定的」。理由：看起来空的输入框必须和空的输入框表现一样（同裁定 3）；今天这类顶层评论到 createComment 才被拒、回复会写进只有 `@<昵称> ` 加不可见文字的内容（第 3 项 a），改后都什么也不写。撤回：之后的批次改这几处的表现。
    5. ⑦11 预览：:13、:11 的 alt、:22 的描述块条件用 hasVisibleText；:24 的显示不改。supervisor 代发布负责人定（第 0 项），记 FINAL 21 ⑧「代发布负责人定的」。理由：预览照「没有可见标题、没有可见描述」的商品显示（占位标题、封面 alt 用 `publish.cover`、不显示描述块），不改表单校验，也不改写库内容。撤回：之后的批次改预览。
    6. ⑦18 的表现与位置：读取结束前显示已有的骨架（:116），不加新样式；状态放在页面（plaza/index.vue）；usePlaza 与所有 composable 一个字节不改（`git diff 291f13a7 <P head> -- app/src/composables` 为空）；reloadPlazaForCurrentAccount 的函数体不改。
    7. ⑦18 与账号转换：第 1 项 b ② 的表逐条写明。凡后面有一次读取的情形，p1 都要保持骨架，包括 null → B 从转换到资料读取设好 currentUser 之间那段；后面没有读取的情形必须停在今天的样子，绝不留下永远的骨架。退出时 redirect:false 之后的强制 null → null、冷启动的强制 null → null（若页面能先挂载）这两种本批不修（第 2 项的改动不改变任何读取的开始时机，也不修它们），照第 1 项 b ② 的顺序与行号写进 FINAL 21 ⑦，标明「读代码得出」；「这两种本批不修」记在 FINAL 21 ⑧「supervisor 的裁定」，撤回方式「由 supervisor 另定」。
    8. 包装测试：账号切换路径不加浏览器 smoke，但包装与转换监听的运行顺序有确定性的 node 测试（包装测试，第 2 项 d），连同变异；新文件只用 ASCII，进范围行与测试名对账。
    9. 搜索去抖期间空状态文案先于读取变化（第 1 项 b ⑤）：不在本批，写进 FINAL 21 ⑦，触发条件「下一次改广场搜索」。
    10. 已有夹具：community-composer-status.test.mjs 与 community-restricted-account.test.mjs 各在夹具作用域里加一个真实的 hasVisibleText（写法见抬头），断言不改；app/smoke/viewport-inset-consumers.spec.ts 一个字节不改。
    11. 重复步代替 W 五十轮（第 8 项 c）；baseline.sh 去掉 WONLY 那一行，ciboundary.sh 去掉 baseline-retry 那一行。W 测试在基线或门禁上任何一次红都停下报告（291f13a7 已含修复，红就是新情况，不是已知竞态）。
    12. smoke 的已知竞态（D-66 第 9 项 b「smoke 的已知竞态」与第 9 项 e；来文的「D-66 裁定 24」是 supervisor 来文的编号）：基线（291f13a7，竞态仍在）照 D-66 第 9 项 b 不变：全量 smoke 只因 viewport-inset-consumers.spec.ts:193 在 :203 的严格模式失败而红时，持锁单跑那个 spec 三次全过就记为通过。门禁和 P 上之后的每一次运行：viewport-inset-consumers.spec.ts:193 在全量、重复步或 PR CI 里任何一次红都停下报告；不单跑、不同 head 重跑、不推送。private-chat-media.spec.ts:101 的超时另照第 8 项 d。
    13. PR CI：照 D-64 第 8 项 d 的三种「无关」，同一 head 允许重跑一次；但 viewport-inset-consumers.spec.ts:203 与首读 smoke 在 P 上永远不算无关（第 8 项 f）。
    14. 合并与发布：PR-P 由发布负责人或经他弹窗批准的 supervisor 合并；OMO 不合并、不转 ready、不改 base。合并后要一次受监督的 H5 发布（docs/SUPERVISED_RELEASE.md），归发布负责人，由 supervisor 在他弹窗之后执行。小程序不发布。批次期间的移动：每次推送（代码、开 PR、改正文、材料）之前 `git fetch origin`，只核这几项：origin/main = 291f13a7；#396 是 MERGED 且 mergeCommit 是 291f13a7；PR-P（开出之后）仍是草稿、base main、head 是 OMO 最后推的 P head。PR-P 的 PR CI 有结论之后，PR-P 已被合并也是接受的状态：PR-P 是 MERGED，mergeCommit 只有一个父提交且是 291f13a7，mergeCommit 的树等于 OMO 最后推的 P head 的树；origin/main 等于这个 mergeCommit，或以它为祖先且 `git diff --name-only <mergeCommit> origin/main` 不含 P 改过的文件。这时把 mergeCommit 与 mergedAt 记进 STATUS_LOG，继续（之后没有代码推送）；STATUS :8、FINAL 21 ④、材料 RUNBOOK §3 的 P 行把 PR-P 写作「已 squash 合并（<mergeCommit 前 8 位>）」，FINAL 21 ⑦ 与完成线不再把 PR-P 的合并列为开着的项（第 7 项的另两项仍开着）。合并若在材料第二次推送之后才第一次看到（第三次推送前的 fetch）：FINAL 与 STATUS 不再改；第三次推送的 STATUS_LOG 记 mergeCommit、mergedAt，并写一句「FINAL 21 ⑦ 与 STATUS :8 关于 PR-P 合并的说法由本条取代」；材料 RUNBOOK §3 的 P 行在第三次推送里改成「已 squash 合并（<mergeCommit 前 8 位>）」。其余任一项不符（含 PR CI 有结论之前就已合并）：停下，本地提交保留，报告。材料分支的移动照 D-66 第 9 项 d。别的 PR 的变化只记进 STATUS_LOG，不停。
    15. D-28 仍未答复，仍挡 LEGAL.6 与 P5；本批不碰。
    16. 预算、截止、网络、冻结、公开文字：P ≤ 3 次代码推送（第一次在最终门禁之后，最多两次修 CI）；草稿 PR 1 个；材料 ≤ 3 次推送（要再多的停下等 supervisor）；软截止 T0 + 48 h、硬截止 T0 + 72 h；网络照 D-66 裁定 11（工作树里的 npm ci 与 run-checks 的 npmaudit 步之外不下载任何东西）；冻结见抬头；`git diff 291f13a7 <P head> -- .github vercel.json supabase scripts RUNBOOK.md README.md app/build-compat` 为空。P 最终 head 的 mp-weixin 主包不超过 1,572,864 字节；基线与 P 的数作两行记进 STATUS 主包表。
  - **P 只动**：app/src/pages/plaza/index.vue、app/src/pages/post/index.vue、app/src/components/ListingPreview.vue、两个已有测试的夹具（下一条）、三个新测试文件（首读 smoke、可见输入测试、包装测试）。由 `$EV/p-checks.sh` 的范围行核（第 8 项 b）。
  - **改已有断言、钉值或测试辅助，只限**：app/smoke/community-composer-status.test.mjs 的 composerFixture 作用域对象（:45 起）加一行 `hasVisibleText: load('utils/communityEvents.ts').hasVisibleText,`（这个文件的 `load`（:10–19）已经给 require 桩）；app/smoke/community-restricted-account.test.mjs 的 replyFixture 作用域对象（:103–120）加一行 `hasVisibleText: (() => { const module = { exports: {} }; new Function('module', 'exports', 'require', compile(source('utils/communityEvents.ts')))(module, module.exports, () => ({})); return module.exports.hasVisibleText })(),`（这个文件的 `load`（:14–18）不传 require，communityEvents.ts 导入 ./eventLinks 与 ./eventTime，不能用 `load`）。两处断言都不改。原因见第 3 项 d。其余已有断言、各测试文件的加载器与模块级代码、scripts/ 一个字节不改；app/smoke/viewport-inset-consumers.spec.ts 一个字节不改（第 2 项 d）。
  - **材料只改**：STATUS_LOG.md 只追加；STATUS.md :5、:8、:16 之前插入新节、主包表 :240 之后加两行（第 6 项 b）；材料 RUNBOOK.md §3（:148 的 R 行、:149 之后的新行）、§12 6b（:779）加 P 的分支名（第 6 项 d）；FINAL.md 在文件末尾之后追加第二十一批。ENGINEERING.md 不改。DECISIONS.md 由 supervisor 写入，OMO 不改。
  - **【硬】冻结**（一个字节不改）：D-66 抬头【硬】冻结的全部（含 D-65 冻结的文件、manifest.sha256 第 1–194 行、清单测试 FROZEN 里已有的全部值、根 RUNBOOK 各发布节钉着 sha256 的表行），另加 D-66 写进 main 的 scripts/community-release-checklist-boundary.test.mjs 全文与 app/build-compat/watch/watcher.test.cjs 全文。冻结检查用 `$EV/p-checks.sh`（D66 r-checks.sh 的副本，第 8 项 b）。
  - **公开文字**：本文、测试注释、PR 正文、FINAL、STATUS、STATUS_LOG 都是公开的：不写邮箱、令牌、带密钥的 URL、人名、/home 或 /Users 开头的路径、生产项目 ref、执行脚本的路径或内容、任何生产行数。码位一律写转义，不写字面的不可见字符。
  - **其余规则一条都不放开**：照 D-66 抬头最后一条（不碰托管库和凭据；不合并、不转 ready、不改 base、不 rebase、不 force、不用 --no-verify；calendars.illinois.edu、caaciorg.com 不请求；COMMUNITY_SYNC_CAMPUS_EVENTS 不设；新增源码和测试行只用 ASCII，码位写转义；安全分类器截断就停下）。OMO 只推 P 与材料分支；对仓库以外不提交任何东西（含上游 issue，例如向 chokidar 的报告）。

  0. **背景**（逐字照录：STATUS.md 在 :16 之前插入新节「第二十一批开工背景（D-67 第 0 项，逐字照录）」；STATUS_LOG 的 L765、L766 各录一段，在开工记录之前。照录时发现任何 〔…〕 占位就停下报告。）

     第一段「D-66 收尾之后的现场（supervisor 2026-12-22 核实，OMO 照录）」：
     ① supervisor 在 detached 的 54e1174a 上独立复核 D-66 的交付：R 对 156c5bde 只改 README.md、RUNBOOK.md、app/build-compat/watch/watcher.test.cjs、scripts/community-release-checklist-boundary.test.mjs 四个文件，supabase、scripts/fixtures、.github、vercel.json 零 diff；清单测试单跑 7/7 过，三条变异（F 之后加一个空迁移、改 E 段那句、删开关节生产那行）各只让对应的一条红，还原后干净；W 测试单跑 4/4 过，五十轮 0 失败；把确定性测试的循环改写去掉，它红在 Timed out: file edit（4059 ms）；R 的 diff、两个提交说明、PR #396 正文和材料三次推送的公开文字扫描都干净。
     ② 发布负责人 2026-12-22 弹窗选「现在合（推荐）」后，supervisor 把 #396 转 ready，带 --match-head-commit 54e1174adb9fb3368417ea3d2c0f9d7388963b59 squash 合并（2026-12-22T02:03:21Z），squash 正文只列两个提交标题：main = 291f13a7fcb8b06f746b9afb93886fc0bda66829，唯一父提交 156c5bde，树 e3edc78e 等于 54e1174a 的树。
     ③ main push run 50950295704（head 291f13a7，2026-12-22T02:03:24Z 创建）第 1 次七个 job 全绿（Production release readiness 02:39:55Z 结束），审计执行并通过；两个 smoke job 各用 30–36 分钟，与以往相当。
     ④ 2026-12-21 main 上的定时 CI run 50871878332（head 156c5bde）success；同日另两个 run（50829805462、50829802235）是 Dependabot 的更新任务，不是 CI。
     ⑤ Vercel 上最新的生产部署仍是 156c5bde 那次（2026-12-18T03:53:03Z，D-66 第 0 项 ⑥ 的发布）；291f13a7 没有生产部署，照 D-66 裁定 8 不需要：#396 只改文档和两个测试文件。
     ⑥ 远端分支 codex/community-release-records-20261218 仍在（tip 54e1174a）；删它要发布负责人另行放行，OMO 不推、不删它。材料分支 codex/community-plan-v5 = 615145ea，D-66 收尾之后没有别的提交。

     第二段「发布负责人定的和本批范围来源」：2026-12-22 约 02:00Z 的弹窗，发布负责人选：PR #396「现在合（推荐）」；D-67 范围「三处一起做（推荐）」，即 FINAL 20 ⑦18（广场列表在读取结束之前显示空状态）、⑦10（动态与两处评论框用 trim 判断是否为空）、⑦11（商品预览用 trim 判断标题与描述）三处一起做。⑦10、⑦11 改变用户看到的表现的几处细节，由 supervisor 代定（裁定 3、4、5，记 FINAL 21 ⑧），PR-P 合并前发布负责人在合并弹窗里再看一次。

  1. **现状（只读；代码 @291f13a7）**
     - a. **⑦18 的成因**：
       - usePlaza.ts:33–36 的 `posts`、`loading`、`hasMore`、`fetchError` 是模块级，`loading` 初值 false（:34）；注释 :54–58 写明这几个由所有使用方共用。fetchPosts（:255）在调用的同步部分就把 `loading` 设 true（:266，在第一个 await :271 之前），:395–398 只有仍是最新请求时才把它设回 false。invalidatePosts（:242–248）与 resetPlazaState（:130–137，clearPosts :991 调它）都把 `posts` 清空、`loading` 设 false。
       - plaza/index.vue 列表区域（只在 `view !== 'home'` 时渲染，:92–93）的 v-if 链：:110「关注的人」未登录（class empty）→ :116 骨架 `loading && posts.length === 0` → :131 列表；其后 :336–361 另一段：:337 错误 `fetchError && !loading`（class empty、role alert；posts 为空时总显示 `t('plaza.loadFailed')` 与重试按钮，:343–344）→ :348 空状态 `!loading && visiblePosts.length === 0`（:349 UEmptyArt、:350 emptyText、:351–353 看板空时的引导、:355 写着 `t('plaza.write')` 的按钮，「关注的人」那一档没有这个按钮）→ :358 看板少于三条的引导。:394 悬浮按钮 `.community-fab`（`!isDesktop && !showComposer`），aria-label 也是 `t('plaza.write')`；en 文案 `'plaza.write': 'New topic'`（en.ts:969）。
       - 首次进入：:1636 `onMounted(() => { void reloadPlazaForCurrentAccount() })`；reloadPlazaForCurrentAccount（:1580–1609）先 `await awaitAuthReady()`（:1582），登录时再 `await ensureBlockedLoaded()`（:1594；useModeration.ts:61 读 `blocks` 表），之后才 `await loadFeed()`（:1608）。这段时间 `posts` 为空、`loading` 为 false，:348 的空状态就渲染出来；视图由 onLoad（:967–971）在挂载之前定，所以 `?view=all` 或 `?board=` 打开时第一帧就是空状态。
       - viewport-inset-consumers.spec.ts:193–203：第二次 `goto('/#/pages/plaza/index?view=all')` 再 `reload()` 后立刻点 `getByRole('button', { name: 'New topic', exact: true }).filter({ visible: true })`；这个 spec 打桩登录态（:31–60）并把 `/posts` 打桩成一条帖子（:66），所以读完之后没有空状态；只有在 awaitAuthReady 与 blocks 读取那段窗口里，空状态的按钮与 :394 的悬浮按钮（820 px 宽，`!isDesktop`）同时可见，定位器命中两个，严格模式失败。与 FINAL 20 ⑦18、run 50228168804 第 1 次的报错一致。
     - b. **列表区域在「当前列表的一次读取还没结束」时能显示空状态的所有路径**（「闪」= :348 的空状态在读取结束之前出现）：
       - ① 首次进入（:1636 → :1580）：view 为 all 或 board 时**会闪**，从第一帧到 loadFeed 开始（未登录：awaitAuthReady 至少一个异步轮次；登录：再加 blocks 读取）。view 为 home 时列表不渲染，不闪。
       - ② 账号转换（读代码得出，没有复现）。转换都经 transitionAccount（accountScope.ts:42–56），同步调各监听：usePlaza 的 resetPlazaState（usePlaza.ts:130–139：latestRequestId 加一、清空 posts、loading false、fetchError ''）与页面的 resetPlazaAccountState（plaza/index.vue:1554–1572：plazaAccountEpoch 加一、:1570 clearPosts）。读取由 watch(currentUser)（:1092–1099，id 相同时 :1093 返回）经 :1098 开始。

         | 转换 | 什么清空列表 | 之后有没有读、何时 | 中间显示：改前 | 改后（p1） |
         |---|---|---|---|---|
         | A → B | useAuth.ts:211 currentUser 设 null，:214 transitionAccount(B) → 上面两个监听 | 有：同一同步段里 currentUser A → null，watch 在下一次渲染前开始读（它在 :1582 等资料读取设好 B 之后的 auth 结算）；资料读取设 B（:422）时 watch 再读一次 | 空状态 | 骨架，直到最后一次读取结束 |
         | null → B（广场 tab 页还活着时登录） | :214 transitionAccount(B) → 两个监听；currentUser 前后都是 null，watch 不触发 | 有：资料读取设 currentUser 为 B（:422，get_my_profile 6 s 期限，带重试）时 watch 开始读；资料读取最终失败时（:474–475 currentUser null、profileLoadState 'error'）没有读 | 空状态（整个资料读取期间） | 骨架；资料读取成功时交给 watch 的读取，失败时（auth 在 applySession 的 finally :245–252 结算后）清掉，回到今天的空状态 |
         | B → null（signOut） | :634 transitionAccount(null, true) → 两个监听；currentUser B → null | watch 开始一次读，但随后的 SIGNED_OUT（下一行）把它围掉 | 空状态 | 读取期间骨架，被围掉的读取结束后回到空状态 |
         | 退出时的强制 null → null（SIGNED_OUT → applySession forceAnonymous，:276–284） | 两个监听（latestRequestId、plazaAccountEpoch 各加一） | 没有。默认的 signOut reLaunch 到 /pages/index/index，页面销毁；redirect:false 的调用方（settings/index.vue:476、:513；account-link/index.vue:200；profile-recovery/index.vue:238、:296、:331）这时不自己 reLaunch | 空状态 | 空状态（不变；本批不修，FINAL 21 ⑦） |
         | 冷启动的强制 null → null（没有会话，第一次权威匿名握手，useAuth.ts:174–191） | 两个监听 | 没有：页面若在握手之前挂载，它的读取拿的是旧 epoch，在 :1583 返回、不读。页面能否先挂载没有核 | 空状态 | 空状态（不变；本批不修，FINAL 21 ⑦） |

       - ③ Tab 切换（:1081–1087）：invalidatePosts 之后同步调 loadFeed，fetchPosts 在同一次同步调用里把 `loading` 设 true，Vue 只渲染一次，**不闪**。「关注的人」分支在 :899 同步设 `loading` true，**不闪**；未登录时 :110 显示登录提示，不是空状态。
       - ④ 分类筛选 selectCategory（:915–919）：同步调 loadFeed，**不闪**。
       - ⑤ 搜索 runSearch（:1144–1159）、clearSearch（:1182–1186）：同步调 loadFeed，**不闪**。但输入时有 300 ms 去抖（:1160–1163）：去抖期间 emptyText（:1169–1175）已经跟着新的 searchText 变了，若当前列表本来就是空的，已经显示的空状态会提前换成「找不到 <新查询>」——文案先于读取变化（裁定 9，不在本批）。
       - ⑥ view 切换 showHome、showBoard、showAll（:1033–1061）：后两者经 selectCategory 同步读，**不闪**；showAll(sort) 在已经是 all 时只改 activeTab，经 ③，**不闪**；showHome 不渲染列表。
       - ⑦ onShow（:1014–1031）：只在有待处理的看板、视图或搜索时调 show* 或 onSearchSubmit，都是同步读，**不闪**；否则不重读列表。
       - ⑧ 下拉刷新 onRefresh（:1638–1658）：page 0 时 fetchPosts 同步清空并设 `loading` true，显示骨架，**不闪空状态**。
       - ⑨ loadFeed 的「关注的人」分支（:893–908）：:899 先设 `loading` true 再 await loadMyFollowing；读不到关注名单时 invalidatePosts 加 fetchError（:902–906），显示错误，**不闪**。
       - ⑩ 审核闸门失败（:1599–1606）：clearPosts 加 fetchError，显示错误（:337），这一步本身不闪；它之前等 ensureBlockedLoaded 的那段属于 ①②，**会闪**。
       - ⑪ loadMore（:1660–1665）：page > 0，不清空列表。
       - ⑫ home 视图：CommunityHome 的 `ready` 绑 `!!homeData`（plaza/index.vue:378），卡片在 ready 之前是骨架行（CommunityHome.vue:72、:116），错误只在 `failed && !ready`（:19）；账号切换时 clearHome（useCommunityHome.ts:155–159）把 homeData 设 null，回到骨架。**home 没有这个问题**。
       - 结论：会闪的只有 ① 与 ② 中后面有读取的三行（A → B、null → B、B → null），都出自读取开始之前或 reloadPlazaForCurrentAccount 调 loadFeed 之前的等待。
     - c. **⑦10 各处**：plaza/index.vue:556 `:class="['ci-send', { disabled: !commentText.trim() || commentSubmitting }]"`、:559 `:aria-disabled="!commentText.trim() || commentSubmitting ? 'true' : 'false'"`、:2285 `if (!commentText.value.trim() || !commentingPost.value) return`、:1902 动态模式 `!composerText.value.trim()`（与 :1903–1904 的图片、关联商品一起判断）、:1217–1218 submitDisabled（动态模式提交按钮 :582 的 class 与 :584 的 aria-disabled）里的 `!composerText.value.trim()`。:1980 `const trimmed = composerText.value.trim()` 有三处使用：:1981 authoredLang、:1992 `content_i18n: trimmed ? { [sourceLang]: trimmed } : null`、:2003–2004 `if (trimmed && result.id) translateContentToAll(trimmed, ...)`；:1983 开始调 createPost，:1984 传的是 `composerText.value` 原文。post/index.vue:351、:354 同 :556、:559 的写法（`submitting` 代替 `commentSubmitting`），:1145 同 :2285。话题模式 :1891–1893 已经用 `hasVisibleText`（plaza/index.vue:748 已导入）；post/index.vue 只从 communityEvents 导入类型（:409）。另有几处 `.trim()` 不改（FINAL 21 ⑦）：:1710（onComposerCancel）只决定取消时问不问保留草稿，不是必填判断；:1916 话题模式的 `!composerTitle.value.trim()` 只在 :1892 的 hasVisibleText 守卫之后运行，无可见字符的标题到不了它；:243 与 post/index.vue:57 的 `post.content.trim().length > 0` 判断的是已存内容的显示（翻译按钮），不是输入。
     - d. **服务端与 composable 已有的拒绝**：createPost（usePlaza.ts:445）里 `trimmed = content.trim()`（:473）；`!trimmed && 没有图片 && 没有关联商品` → content_required（:500–501）；`trimmed` 非空就 `checkContent(trimmed, { requireVisible: true })`（:512–514），trim 漏过的文字报 `moderation_block:invisible_only`（contentSafety.ts:196）；写库的 content 是 `topic.title ? trimmed : trimmed || ' '`（:535）。客户端的 assertI18nWrite（utils/publicResource.ts:293）只看 `value.trim()`，trim 漏过的 i18n 值能过；F（supabase/migrations/20261216144317_community_public_content_invisible.sql）:208–216 只接受恰好一个 ASCII 空格作纯图片或纯关联商品帖的占位，private.assert_i18n_payload 对 posts 的 content_i18n 逐值做可见检查（F:231–233），无可见字符的值报 public_write_boundary。createComment（usePlaza.ts:895–903）：`trimmed` 为空报 content_required（:900），否则 `checkContent(trimmed, { kind: 'comment', requireVisible: true })`（:902）。
     - e. **⑦11**：ListingPreview.vue:13 `{{ form.title.trim() || t('publish.previewUntitled') }}`；:11 `:alt="form.title || t('publish.cover')"`（连 trim 都没有）；:22 `v-if="form.description?.trim()"`、:24 显示 `form.description.trim()`；props 类型（:38）里 `description?: string`，:22 的 `?.trim()` 让 vue-tsc 在块内把它收窄成 string，:24 才能过类型检查。只被 pages/publish/index.vue、pages/publish/edit.vue 使用。:41（地点）与 :43–44（价格）也用 `.trim()` 判断是否为空，但不在 ⑦11 的标题与描述范围内（价格另由 :45 的正则校验），不改（FINAL 21 ⑦）。
     - f. **读源码的已有测试会不会被打红**：
       - app/smoke/helpers/community-routing-harness.mjs:79–86 从页面切出 reloadPlazaForCurrentAccount 等函数直接跑（`mounted: reloadPlazaForCurrentAccount`），不经 onMounted；plaza-following-feed.test.mjs:60–88 切出 loadFeed、watch(activeTab) 与 emptyText 跑。第 2 项不改这几个函数、也不改 resetPlazaAccountState（private-page-account-transition.test.mjs:117 只匹配这个名字），所以不受影响。
       - community-composer-status.test.mjs:36 切出 onSubmitPost，作用域是动态模式，没有 `hasVisibleText`；:1902 改成 hasVisibleText 之后会 ReferenceError，要给作用域加一个（抬头）。
       - community-restricted-account.test.mjs:99–125 的 replyFixture 切出两页的 onSubmitComment；L0、L1 与 :222 的待发回复用例会走到 :2285 / :1145 的守卫，同样要加（抬头）。:127–171 的 renderedReply 用 Proxy 给未知名字一个返回空串的函数，:198 的断言只看 L2–L5 不渲染发送按钮，不受影响。
       - community-board-deeplink.test.mjs:14、:206 已经给 onSubmitPost 注入真实的 hasVisibleText，不受影响；community-required-visible-forms.test.mjs:44、:58–59、:66 钉的是 publish、edit 的标题检查和话题模式两处，不受影响；community-reply-target.spec.ts、community-post-partial-attach.spec.ts 点发送按钮前都填可见文字，不受影响。没有测试钉 ListingPreview 的 :11、:13、:22。
       - community-board-states.spec.ts:283–294「③ loading: three skeleton rows and no words」已经断言读取扣住时 `.post-skel` 三行、`#plaza-feed-panel .empty` 为 0；它是首读 smoke 最近的邻居，p1 之后必须仍绿（门禁的全量 smoke 里跑一次；不进第 8 项 c 的重复步，裁定 11）。
     - g. **smoke 的打桩与收集**：playwright.config.ts:41、:45 收集 smoke/ 下的 `**/*.spec.ts`，:51–52 workers 1、retries 0；run-checks 的 smoke 步是 `npx playwright test $SMOKE_SPECS`（run-checks.sh:59，不加引号，:39 是默认值），所以 `file.spec.ts:193` 与 `--repeat-each=30` 作为独立参数传下去。viewport-inset-consumers.spec.ts:5 用 webkit、820 × 1180；:31–60 在导航之前装登录态与事件闸门；:57–58 是两条边界测试要求的写法（下面第 2 项 d）；:62–70 拦 `*.supabase.co` 的请求按路径返回桩数据。
     - h. **小程序**：plaza、publish、edit 是主包页面；post 在小程序里另有分包（pages.json 有条件编译，没有逐支拆开核，第 8 项 b 的 mpci 照实测）。预算 1,572,864 字节由 CI 的 build-mp-weixin 强制（scripts/verify-miniprogram.mjs:11、:44）；本地 mpci 日志 check-20261218T092827Z-mpci.log（树 e3edc78e）的主包是 1,472,228 字节，余量约 100 KB。STATUS 主包表（STATUS.md:193–240）最后一行停在第十四批。

  2. **⑦18：广场列表在当前列表的一次读取结束之前显示骨架，不显示空状态（P，p1；FINAL 20 ⑦18）**
     - a. 成因见第 1 项 a、b。
     - b. 不选的修法：在页面里提前把 usePlaza 的 `loading` 设 true。`loading` 是模块级共用状态（usePlaza.ts:33–36、:54–58），由 fetchPosts 的请求序号围住（:256、:395–398）；页面在序号之外设它，过期的一次进入可能把它留在 true，loadMore 的守卫（plaza/index.vue:1661）就永远不翻页。所以照裁定 6 把状态放在页面。
     - c. 修法（只改 plaza/index.vue；reloadPlazaForCurrentAccount 与 resetPlazaAccountState 一个字节不改）：
       - 在 reloadPlazaForCurrentAccount（:1580–1609）之后加：
         ```ts
         // SPEC 7: a list that is still loading shows the three-row skeleton. Opening the page or
         // changing account starts a read that may wait (auth, and the block list when signed in)
         // before loadFeed raises `loading`; until that read settles the list keeps the skeleton.
         const feedSettling = ref(true)
         let feedSettlingRun = 0
         async function reloadPlazaAndSettle() {
           const run = ++feedSettlingRun
           feedSettling.value = view.value !== 'home'
           try {
             await reloadPlazaForCurrentAccount()
           } finally {
             if (run === feedSettlingRun) feedSettling.value = false
           }
         }
         // A sign-in empties the list before the profile read sets currentUser and the watch
         // starts the next read. Keep the skeleton for that window; drop it if auth settles
         // without that account, so no read follows and the page ends where it does today.
         function holdFeedForAccountTransition(transition: { userId: string | null }) {
           if (transition.userId === null) return
           const run = ++feedSettlingRun
           feedSettling.value = view.value !== 'home'
           void awaitAuthReady().then(() => {
             if (run === feedSettlingRun && currentUser.value?.id !== transition.userId) feedSettling.value = false
           })
         }
         const stopFeedSettlingListener = onAccountTransition(holdFeedForAccountTransition)
         onUnmounted(stopFeedSettlingListener)
         ```
       - 两个调用点改成包装：:1098 `void reloadPlazaForCurrentAccount()` → `void reloadPlazaAndSettle()`；:1636 同。
       - 模板两处：:116 `v-else-if="loading && posts.length === 0"` → `v-else-if="(loading || feedSettling) && posts.length === 0"`；:348 `v-else-if="!loading && visiblePosts.length === 0"` → `v-else-if="!loading && !feedSettling && visiblePosts.length === 0"`。:337 的错误块、:358 的看板引导、:110 的「关注的人」未登录块不改。
       - 为什么这样就够（对第 1 项 b ② 的表）：新监听在 :1574 的 resetPlazaAccountState 之后注册，所以在 clearPosts 之后运行。applySession 在 transitionAccount（useAuth.ts:214）之前先 beginAuthTransition（:207；:85–89 换成一个未结算的 awaitAuthReady），所有 applySession 的调用方都带 `settle: true`，auth 在资料读取结束后（成功或失败）于 :245–252 结算，或被之后的转换结算。资料读取成功：watch 调包装，运行号变大，由那次包装清掉；失败：currentUser 仍为 null，结算后清掉，回到今天的空状态。之后的转换若是非 null，它自己接管运行号；若是 null（退出），watch 或那次结算按同一规则清掉。任何读取的开始时机都不变。
       - 初值 true：onLoad（:967）在挂载之前定视图，第一帧（onMounted 之前）在 all 或 board 视图里就是骨架；home 视图不渲染列表，onMounted 的包装随即按视图设回。
       - 登录态冷启动（读代码得出）：页面若在第一次 auth 握手之前挂载，null → 用户的转换在 setup 之后才到（App.vue:1653 的 init 在 setTimeout(0) 里，useAuth.ts:203–215），这时扣住骨架的是监听与 watch(currentUser)（:1092–1098）开始的那次包装，不是 onMounted 的那次（它的运行号已被监听接管）。两种先后都显示骨架；首读 smoke 的变异 ② 因此连监听一起去掉。
       - 早退路径：:1583（epoch 变了）、:1587（账号令牌不再是当前的）、:1595–1598（闸门之后 epoch 或令牌变了）都在不调 loadFeed 的情况下返回；包装的 finally 只在「这一次仍是最后一次」时清掉状态，所以后面没有读取的情形回到今天的空状态，不会留在永远的骨架里。闸门失败（:1599–1606）返回之后 finally 清掉状态，:337 的错误照常显示。
       - 已知的小代价：包装开始时若是列表视图、用户在读取结束前切到 home 再切回列表，列表会一直显示骨架直到那次包装结束；不会更坏。
     - d. 测试（新增源码和测试行只用 ASCII）：
       - **首读 smoke**（新文件 app/smoke/plaza-first-read.spec.ts）。打桩照 viewport-inset-consumers.spec.ts:1–70（webkit、820 × 1180、导航前装登录态），不改那个文件；必须有：桩资料的 tos_version 取从 `'../src/legal'` 导入的 CURRENT_CONSENT_VERSION（同那个文件的 :2、:22；consent-version-deploy-order-boundary.test.mjs 拒绝日期字面量），addInitScript 里用 `supabaseRefForBuild()` 给出会话键（session-seed-key-boundary.test.mjs），`page.routeWebSocket(/\.supabase\.co/, ...)`（mock-session-network-boundary.test.mjs），`/api/` 的 route，以及兜底的 `**/*.supabase.co/**` route；main 的 authenticated-smoke 用真实的 staging 环境跑所有 spec，所以任何请求都不能出到网络上。`blocks` 的请求扣在一个闸门（测试里的 Promise）后面，`/posts` 按用例返回一条帖子或空数组。
       - 「不出现」带保持窗口：导航之前用 addInitScript 装一个 MutationObserver，DOM 每次变化都检查 `.feed-main .empty:not([role="alert"])` 是否存在（排除 :337 的错误块；用例都不在「关注的人」那一档，:110 不会出现），存在就把 `window.__plazaEmptySeen` 设 true。窗口就是闸门扣着的整段时间，不靠 Playwright 的重试，不加固定等待。
       - 信号先于导航：「blocks 请求到了」的 Promise 在 goto 之前建好（`page.waitForRequest(r => new URL(r.url()).pathname.endsWith('/rest/v1/blocks'))`，或在扣住它的 route 处理函数里调一个 resolver），goto 之后再 await。
       - 用例 1「an unfinished first read shows the skeleton, never the empty state」：goto `/#/pages/plaza/index?view=all`；await blocks 请求；等 `.community-fab` 可见（页面已渲染，此时闸门仍扣着）；`expect(page.locator('.post-skel-list')).toBeVisible()`；`expect(page.getByRole('button', { name: 'New topic', exact: true }).filter({ visible: true })).toHaveCount(1)`（就是 :203 的条件）；读 `__plazaEmptySeen` 为 false；放开闸门；帖子正文可见；再读 `__plazaEmptySeen` 仍为 false。
       - 用例 2「an empty list still says so once its read finishes」：`/posts` 返回 `[]`；闸门扣着时骨架可见、`__plazaEmptySeen` 为 false；放开后 `.feed-main .empty:not([role="alert"])` 可见、其中 emptyText 是 `plaza.empty` 的 en 文案（en.ts:942）、写着 New topic 的按钮可见。
       - 用例 3「a refused block list shows the error, not the skeleton」：`blocks` 返回 500（useModeration 的 queryBlockedIds 得 `{ ok: false, reason: 'load_failed' }`，走 :1599–1606）；`plaza.loadFailed` 的 en 文案可见、`plaza.retry` 的重试按钮可见、`.post-skel-list` 不在。用例 3 在基线上本来就绿（它证明早退不会把页面留在骨架里）；在基线上红的是用例 1、2。
       - **包装测试**（新文件 app/smoke/plaza-feed-settling.test.mjs，node --test；照 community-routing-harness.mjs 的写法从页面源码切出 `feedSettling`、`feedSettlingRun`、reloadPlazaAndSettle 与 holdFeedForAccountTransition，桩：`ref`、`view`、`currentUser`、可控结算的 `awaitAuthReady`、可控结算或拒绝的 `reloadPlazaForCurrentAccount`；等待只 await 同一个 Promise，不加固定等待）。切出的初值是 `ref(true)`，所以每条用例先在列表视图里调一次包装并等它结算、断言状态为 false（起点），再做下面的事：① 列表视图一次调用：等待中状态为 true，结算后 false；② 两次重叠的调用：第一次结算后仍为 true，第二次结算后 false；③ 拒绝的调用：照样抛出，状态为 false；④ home 视图：把 view 设为 home，调用等待中，状态为 false；⑤ null → B 交接：列表视图里监听收到 `{ userId: 'user-b' }` → true；currentUser 设为 user-b、再调一次包装、auth 结算 → 包装结算之前仍为 true，结算后 false；⑥ null → B 资料读取失败：监听收到 `{ userId: 'user-b' }` → true；不调包装，currentUser 仍为 null，auth 结算 → false；⑦ 监听收到 `{ userId: null }` → 状态不变（仍为 false）。
       - 变异（每条都必须红；意外仍绿 = 停下报告）：
         - 首读 smoke（手工做，照 D-66 第 3 项变异 5、6 的写法：持 `$LOCK`，先记 `git status --porcelain` 与 plaza/index.vue 的 sha256，复制原件；改完这一条变异的全部位置；`SMOKE_SPECS=plaza-first-read.spec.ts $RC <P> smoke`（哪条用例红在哪里，读那次 stdout 头行 `log=` 指的 `${log%.log}-smoke.log`，复制成 `$EV/mut-smoke-<变异编号>.log`，只按它判）；从副本还原，再核 sha256 与 status；每条命令记进 STATUS_LOG）：① :116、:348 两处模板条件改回原样（即基线）→ 用例 1、2 红在骨架 toBeVisible；② 模板保留，删掉包装里的 `feedSettling.value = view.value !== 'home'`、把初值改成 `ref(false)`，并把 holdFeedForAccountTransition 的第一行 `if (transition.userId === null) return` 改成 `return`（只改包装时，冷启动的转换若在 setup 之后到达，监听仍扣住骨架，用例会仍绿）→ 用例 1、2 红；③ 删掉 finally 里的清除 → 用例 2 红在空状态 toBeVisible，用例 3 红（骨架还在）；④ 对照：把 :348 的条件改成恒假 → 只有用例 2 红；⑤ 只把 :348 改回 `v-else-if="!loading && visiblePosts.length === 0"`，:116 保留 → 用例 1 红在 New topic 的 toHaveCount(1)（收到 2），用例 2 红在闸门扣着时 `__plazaEmptySeen` 为 false 那一步（骨架 toBeVisible 先过），用例 3 绿（这一条证明 MutationObserver 与保持窗口能变红）。
       - 包装测试（用 mutate.sh；列出的用例必须红，别的用例同时红不算意外；多行锚点用 bash 的 `$'...'` 传，`\n` 是换行，里面的单引号写成 `\'`；每条锚点先在 p1 head 上核出现次数为 1（mutate.sh 的同一计数），不是 1 就停下报告，不自己改锚点）：Ⓐ `    if (run === feedSettlingRun) feedSettling.value = false` → `    feedSettling.value = false`（去掉运行号检查）→ ② 红；Ⓑ 同一锚点 → `    void 0`（去掉 finally 里的清除）→ ①、②、③ 红；Ⓒ `$'  feedSettling.value = view.value !== \'home\'\n  try {'` → `$'  feedSettling.value = true\n  try {'`（home 也设）→ ④ 红；Ⓓ 同一锚点 → `$'  try {'`（包装不设状态）→ ① 红；Ⓔ `$'  feedSettling.value = view.value !== \'home\'\n  void awaitAuthReady()'` → `$'  void awaitAuthReady()'`（监听不设状态）→ ⑤、⑥ 红；Ⓕ `currentUser.value?.id !== transition.userId) feedSettling.value = false` → `currentUser.value?.id !== transition.userId) void 0` → ⑥ 红。
       - viewport-inset-consumers.spec.ts 不改：竞态在页面，不在定位器；修好之后读取期间空状态按钮不出现，定位器只命中悬浮按钮。改定位器会把这个回归藏起来；保留它作独立的回归检查，门禁里随首读 smoke 一起重复跑（第 8 项 c）。
       - 不覆盖：账号转换路径没有浏览器 smoke（裁定 8），只由包装测试与读代码覆盖，写进 FINAL 21 ⑥。
     - e. 小程序：同一页面同一模板；估计主包增加约 0.3–0.6 KB（plaza 在主包），余量见第 1 项 h。门禁的 mp、mpci 两步照常要过，超预算即停（第 8 项 d）。小程序运行时与真机没有实测，写进 FINAL 21 ⑥。
     - 完成线：首读 smoke 单跑三条都过；包装测试单跑全过；变异按期望（首读 smoke ①–⑤、包装测试 Ⓐ–Ⓕ）；第 8 项 c 的重复步全过；`git diff 291f13a7 <p1> -- app/src/composables` 为空。

  3. **⑦10：动态模式与两处评论框改用 hasVisibleText（P，p2；FINAL 20 ⑦10）**
     - a. 改法与逐处行为（「无可见字符」「trim 漏过」见抬头，例如 `'\u200B'`、`'\u0085'`）：
       - plaza/index.vue:556、:559 → `!hasVisibleText(commentText) || commentSubmitting`；post/index.vue:351、:354 → `!hasVisibleText(commentText) || submitting`，post/index.vue:409 改成 `import { hasVisibleText, type CommunityEvent } from '../../utils/communityEvents'`。改前：trim 后为空的输入已经是灰的，trim 漏过的按钮看起来可点。改后：无可见字符的都是灰的、aria-disabled 为 true。
       - plaza/index.vue:2285、post/index.vue:1145 → `if (!hasVisibleText(commentText.value) || …) return`。改前：顶层的 trim 漏过的评论被 createComment 的 requireVisible 拒绝（usePlaza.ts:902），提示 content_required 的文案，什么都没写；回复则因为页面先加上 `@<昵称> `（plaza :2294–2299、post :1152–1157）而过了 `.trim()` 守卫和可见检查，今天会写进 `'@<昵称> '` 加不可见文字。改后：两者都静默返回，与空框相同，什么都不写（裁定 4）。
       - plaza/index.vue:1902 → `!hasVisibleText(composerText.value)`。改前：没有图片和关联商品的 trim 漏过的文字过了页面这一关，到 createPost 才被拒绝（usePlaza.ts:512–514），提示 content_required 的文案；改后：在页面这一关提示 `plaza.needContent`（en.ts:946「Write something first」），与空框相同。都不写库。
       - plaza/index.vue:1218 → `&& !hasVisibleText(composerText.value) && composerImages.value.length === 0 && …`：无可见字符且没有图片或关联商品时提交按钮与空框一样变灰、aria-disabled 为 true（按钮没有 `disabled` 属性，点了照样走到 :1902，得到同一条提示）。
     - b. **动态模式「无可见字符的文字 + 图片或关联商品」**（裁定 3，选 A）：改前 trim 漏过的文字在 :1902 因为有图片或关联商品放行，图片先上传（:1940–1978），createPost 以 invisible_only 拒绝（usePlaza.ts:512–514），帖子不写，已上传的图片走现有的失败清理；trim 后为空的文字 + 图片时则按纯图片帖写库。改法：把 :1980 `const trimmed = composerText.value.trim()` 换成两行
       ```ts
       const bodyText = hasVisibleText(composerText.value) ? composerText.value : ''
       const trimmed = bodyText.trim()
       ```
       :1984 的 `composerText.value` 换成 `bodyText`；:1981、:1992、:2003–2004 照旧读 `trimmed`。结果与空框完全相同：createPost 收到 `''`，content 是一个 ASCII 空格（usePlaza.ts:535；F:208–216），content_i18n 为 null，不启动翻译，source_lang 与纯图片帖相同。只替换「整段没有可见文字」的选填输入；含可见文字的输入照 FINAL 18 ⑧1 原样存。服务端怎么存不变（FINAL 18 ⑧1 照旧：F 照收到的存）；这是把 FINAL 19 ⑧1（g3：只含 Z_E/W 的必填输入在表单处按空输入拒绝）的同一原则在客户端用到动态模式的选填文字上：这样的文字今天也不会作为文字存下（trim 漏过的被 createPost 以 invisible_only 拒绝，其余 trim 后为空、按纯图片帖写），改后一律按空框处理（FINAL 21 ⑧ 照第 6 项 e 写明）。
     - c. 评论两处改按钮状态后用户看到的差别：无可见字符的输入时按钮变灰、读屏器读到「不可用」，点按钮或按发送键都没有反应，也不再弹 content_required 的提示；含可见文字（前后带空白或夹着 Z_E）的输入照旧可发，发出去的文字照旧是 createComment 的 `trimmed`（usePlaza.ts:899、:934）。写库的差别只有 a 里的回复：今天写进去的 `'@<昵称> '` 加不可见文字，改后不再写。
     - d. 测试：
       - 已有测试的夹具：照抬头那两行加 hasVisibleText，断言不改；不加就会在动态模式与 L0、L1、待发回复的用例上 ReferenceError。
       - 可见输入测试（node --test，读源码，照 community-composer-status.test.mjs 与 community-required-visible-forms.test.mjs 的写法；自己的夹具里 hasVisibleText 用 community-composer-status.test.mjs 那种带 require 桩的 `load`）：① 语法树：两页发送按钮的 class、aria-disabled 表达式，两页 onSubmitComment 的第一道文字守卫，plaza 动态模式的守卫 :1902 与 submitDisabled（:1217–1218）都调 `hasVisibleText`，且这几处不再出现 `commentText.trim()` / `composerText.value.trim()`（:1710 不在检查范围，写明）；② 行为：把 :556 / :351 的 class 表达式用 `new Function` 求值，`commentText` 取 `'\u200B'`、`'\u3000'`、`'\u0085'` 时 disabled，取 `'a\u200B'`、`' a '` 时可用；③ 行为：照 composerFixture 绑定 onSubmitPost（作用域里 createPost、upload、translateContentToAll 都是记录调用的桩），动态模式、文字 `'\u200B'`、没有图片 → 提示 `plaza.needContent`，upload 与 createPost 都没被调用；文字 `'\u200B'` 加一张图片 → createPost 的第一个参数是 `''`，第四个参数的 `content_i18n === null`，translateContentToAll 没被调用；④ 行为：经 community-restricted-account.test.mjs 那样的 replyFixture（在本文件里写），两页 `commentText` 取 `'\u200B'` 与 `'\u0085'`（顶层评论与带 replyTo 的回复各一次）→ onSubmitComment 正常结束、createComment 没被调用。
       - 变异（用 mutate.sh，每行一条、一个页面一条，锚点是 p2 head 上的字面串；列出的用例必须红，别的用例同时红不算意外；每条锚点先核出现次数为 1，不是 1 就停下报告，不自己改锚点；意外仍绿 = 停下报告）：Ⓐ plaza：`{ disabled: !hasVisibleText(commentText) || commentSubmitting }` → `{ disabled: !commentText.trim() || commentSubmitting }` → ①、② 红；Ⓑ post：`{ disabled: !hasVisibleText(commentText) || submitting }` → `{ disabled: !commentText.trim() || submitting }` → ①、② 红；Ⓒ plaza：`if (!hasVisibleText(commentText.value) || !commentingPost.value) return` → `if (!commentText.value.trim() || !commentingPost.value) return` → ①、④ 红；Ⓓ post：`if (!hasVisibleText(commentText.value) || !post.value) return` → `if (!commentText.value.trim() || !post.value) return` → ①、④ 红；Ⓔ plaza :1902：`$'    !hasVisibleText(composerText.value)\n    && composerImages'` → `$'    !composerText.value.trim()\n    && composerImages'`（多行锚点照第 2 项 d 用 `$'...'`）→ ①、③ 第一条红；Ⓕ plaza :1218：`&& !hasVisibleText(composerText.value) && composerImages` → `&& !composerText.value.trim() && composerImages` → ① 红；Ⓖ `const bodyText = hasVisibleText(composerText.value) ? composerText.value : ''` → `const bodyText = composerText.value` → ③ 第二条红；Ⓗ `const trimmed = bodyText.trim()` → `const trimmed = composerText.value.trim()` → ③ 第二条红（content_i18n 不为 null、启动了翻译）。
     - 完成线：可见输入测试与两个改过夹具的测试单跑都过；变异按期望；`git diff 291f13a7 <p2> -- app/src/composables app/src/utils` 为空。

  4. **⑦11：商品预览用 hasVisibleText 判断标题和描述（P，p3；FINAL 20 ⑦11）**
     - 改法（ListingPreview.vue，:37 之后加 `import { hasVisibleText } from '../utils/communityEvents'`）：
       - :13 → `{{ hasVisibleText(form.title) ? form.title.trim() : t('publish.previewUntitled') }}`：改前 trim 漏过的标题显示一段空白；改后显示「你的商品标题」占位；有可见文字时显示照旧（trim 后的原文，里面夹的 Z_E 照原样，合 FINAL 18 ⑧1）。
       - :11 alt → `hasVisibleText(form.title) ? form.title.trim() : t('publish.cover')`：改前无可见字符的标题给封面图一个读不出来的 alt；改后用 `publish.cover`。
       - :22 → `v-if="form.description && hasVisibleText(form.description)"`：改前 trim 漏过的描述显示「描述」标签加一块空白；改后不显示这一块。`form.description &&` 保住 vue-tsc 的收窄，:24 一个字节不改仍能过类型检查（写成 `hasVisibleText(form.description || '')` 会让 :24 报 TS18048）。
       - 只影响发布页与编辑页的预览，不改表单校验、不改写库内容（裁定 5）。
     - 测试：可见输入测试里加三条：从 ListingPreview.vue 的模板取出 :13、:11、:22 三个表达式，用 `new Function` 带 `t` 桩和真实的 hasVisibleText 求值：标题 `'\u200B'` → `publish.previewUntitled`、`' Desk '` → `'Desk'`；alt 同理得 `publish.cover`；描述（:22 的整个表达式求真假）`'\u200B'` → 不显示、`'a'` → 显示、`undefined` → 不显示。变异（mutate.sh，规则同第 3 项 d）：Ⓐ `{{ hasVisibleText(form.title) ? form.title.trim() : t('publish.previewUntitled') }}` → `{{ form.title.trim() || t('publish.previewUntitled') }}` → 第一条红；Ⓑ `:alt="hasVisibleText(form.title) ? form.title.trim() : t('publish.cover')"` → `:alt="form.title || t('publish.cover')"` → 第二条红；Ⓒ `v-if="form.description && hasVisibleText(form.description)"` → `v-if="form.description?.trim()"` → 第三条红。
     - 完成线：三条都过、变异按期望；门禁的 typecheck 步过；`git diff --name-only 291f13a7 <p3> -- app/src/components` 只有 ListingPreview.vue。

  5. **FINAL 20 ⑦ 各条的去向**（写进 FINAL 21 ⑦ 末尾「FINAL 20 ⑦ 各条的去向」）
     - 本批做：⑦18（第 2 项）、⑦10（第 3 项）、⑦11（第 4 项）。
     - 已关闭：⑦15（PR-R 的合并）：#396 已由 supervisor squash 进 291f13a7（第 0 项 ②）；⑦17（D-66 第 0 项 ⑪ 是合并前唯一的证据）：#396 合并后 main push run 50950295704（head 291f13a7）第 1 次连同受保护的 smoke 与发布就绪七个 job 全绿（第 0 项 ③），2026-12-21 的定时 run 50871878332 success（第 0 项 ④）。
     - 照旧写触发条件：⑦1（原子发布契约；裁定 3 沿用已有的一个空格占位，不碰契约）、⑦2（ci.yml:521–522，本批 .github/ 零 diff）、⑦3、⑦4、⑦5（本批没有迁移）、⑦6、⑦7（private-chat-media.spec.ts:101，照基线、门禁与 PR-P 的 smoke 写有没有超时，判法照第 8 项 d）、⑦8、⑦9、⑦12（根 RUNBOOK 本批零 diff）、⑦13（向 chokidar 上游报告，仍归发布负责人）、⑦14（D-28）、⑦16（第一条 3715 导入、E6、E8、回复通知三账号核对）、⑦19（D-66 第 4 项不改的各处）。
     - smoke 已知竞态的判法照裁定 12 写。
     - ⑦10 的更正（读代码得出，写在 FINAL 21 ⑦ 本条与 ⑧ 的去向里）：FINAL 20 ⑦10 与 ⑧1 的理由「只含 Z_E/W 的输入由 checkContent 以 content_required 文案拒绝，没有新的放行路径」对回复不成立，因为旧的 `.trim()` 守卫也放过只由 U+0085 或 Z_E（可带空白）组成的输入：没有可见字符的回复过了 `.trim()` 守卫（plaza :2285、post :1145），页面加上 `@<昵称> `（plaza :2294–2299、post :1152–1157）之后过了 createComment 的可见检查（usePlaza.ts:899–903），写进 `'@<昵称> '` 加不可见文字；p2 关闭（第 3 项 a）。
     - 新增（写进 FINAL 21 ⑦）：搜索去抖期间空状态文案先于读取变化（第 1 项 b ⑤，裁定 9，触发条件「下一次改广场搜索」）；后面没有读取的两种账号转换（第 1 项 b ② 表的末两行，照表里的顺序与行号写，标明读代码得出，裁定 7）；仍用 `.trim()` 的几处（行号 @291f13a7，理由照第 1 项 c、e；触发条件：下一次改这一处）：plaza/index.vue:1710（只决定取消时问不问保留草稿，trim 漏过的草稿照样会问，无害）、:1916（在 hasVisibleText 守卫之后，到不了）、:243 与 post/index.vue:57（已存内容的显示判断）、ListingPreview.vue:41、:43–44（地点、价格，不在 ⑦11 范围）；usePlaza.ts:473、:500–501（createPost）与 :899–900（createComment）的 `content.trim()` 与 content_required、utils/publicResource.ts:293 assertI18nWrite 的 `value.trim()`（裁定 6 与第 3 项完成线不改 composable 与 utils；trim 后非空的值照旧进 checkContent 的 requireVisible（:512–514、:902），p2 之后页面先拦住无可见字符的输入，无可见字符的 i18n 值仍由 F 逐值拒绝（F:231–233））；远端分支 codex/community-release-records-20261218（删除等发布负责人放行）。
     - 完成线：FINAL 21 ⑦ 每条有去向。

  6. **材料（只追加；只改写明的位置）**
     - a. STATUS_LOG.md：原文件不动，在 615145ea 的末条 L764 之后追加。L765、L766 照录第 0 项两段，L767 起是本批记录。
     - b. STATUS.md（材料第二次推送，与 FINAL 同一提交）：第 0 项的新节「第二十一批开工背景（D-67 第 0 项，逐字照录）」插在 :16「第二十批开工背景」之前；:5 next_task_id 写 D-68；:8 本批摘要（PR-P 写作「草稿 PR #<号>（合并与受监督 H5 发布归发布负责人）」）；主包表 :240 之后加两行：基线 main 291f13a7 与 P 最终 head 的 mpci 主包（CI 环境）与余量。核对：hunk 旧行号只落在 5、8、15（插入）、240（插入）。
     - c. ENGINEERING.md 不改：本批不加错误键、不改 §5.2 的映射、不改 §13 的缺口表。
     - d. 材料 RUNBOOK.md：第一次推送：§3 :148 的 R 行项目格末尾补「#396 已由 supervisor squash（291f13a7），D-67 起只读」，并去掉「草稿」的说法；:149 之后加 P（~/work/illini-plaza-visible，PR 号先写「待开」）与基线工作树 ~/work/confirm-main-291f13a7 两行；§12 6b（:779）在 codex/community-release-records-20261218 之后加 P 的分支名。核对（每次对上一次材料推送的 head 做 `git diff -U0`，第一次对 615145ea）：第一次 hunk 旧行号只落在 148、149 之后的插入、779；第二次只在 P 那一行（补 PR 号）；第三次只在 R 那一行（:148，照第 8 项 h 写「已 remove（D-67 收尾，工作区干净，不带 --force；本地分支保留）」或「留下（不干净：<status 第一行>）」）、P 那一行（合并在第二次推送之后才看到时）与 confirm-main 那一行（「已 remove」）。
     - e. FINAL.md：在文件末尾之后追加「## 第二十一批（D-67）」八节，格式照第二十批。④ 写第 7 项的三项（PR-P 的合并、合并之后 main push run 的结论、受监督 H5 发布与发布后的回读）；④ 末尾加「FINAL 20 ④ 各条的去向」：④1（PR-R 的合并）已做：#396 于 2026-12-22T02:03:21Z 由 supervisor squash 进 291f13a7，合并与之后的 main push run 照第 0 项 ②③；它「合并后不需要 H5 发布」的说法仍成立（第 0 项 ⑤）；④2（D-28，裁定 15）、④3（第一条 3715 导入、E6、E8、回复通知三账号核对）、④4（向 chokidar 上游报告）仍开着，转入 FINAL 21 ⑦（第 5 项）。⑥ 必写：没有任何东西在托管库上跑过；落地的各处都没有在小程序运行时与真机上实测；null → B 那段与其余账号转换只由包装测试与读代码覆盖，没有浏览器运行；裁定 3 的 A 只在 node 测试与本地门禁上验证，没有在托管库写入路径上实测。⑦ 照第 5 项，加上仍开着的：第 7 项的三项（PR-P 的合并、合并之后 main push run 的结论、受监督 H5 发布与发布后的回读；裁定 14）、D-28、第一条 3715 导入、E6、E8、回复通知三账号核对、向 chokidar 上游报告、远端分支 codex/community-release-records-20261218。⑧ 照第二十批的两段写：「代发布负责人定的」列裁定 3、4、5，各带裁定里写的理由与撤回（裁定 3 另写：适用范围只是动态模式里没有任何可见字符的选填文字，含可见字符的文字照 FINAL 18 ⑧1 原样存；撤回办法：之后的批次改成在表单处拒绝）；「supervisor 的裁定」（撤回方式都是「由 supervisor 另定」）列裁定 7 不在本批修的两种情形。⑥ 末尾加「FINAL 20 ⑥ 各条的去向」：⑥1（R 没有在托管库上实测）作为历史仍成立，本批同样不碰托管库；⑥2（W 测试的修法没有在开发模式长跑下验证）部分变化：CI 边界又在 main push run 50950295704 上过一次（第 0 项 ③），开发模式长跑仍没有验证；⑥3（开关打开后的举报处理）仍成立。FINAL 20 ⑥ 转来、仍成立的各条（FINAL 19 ⑥1 的微信运行时与真机部分、⑥2 的只读角色、⑥4、⑥5；FINAL 18 ⑥ 第 2–8 条，照 FINAL.md:2719–2725）仍成立，本批没有碰。⑦ 写第 5 项的 ⑦10 更正。⑧ 末尾加「FINAL 20 ⑧ 各条的去向」：代发布负责人定的 ⑧1（FINAL 19 ⑦12、⑦13 不在第二十批）由本批撤回，它写的撤回条件「把 ⑦12、⑦13 排进一批去做」已满足（⑦10、⑦11 即它们），并写明它的理由对回复不成立（第 5 项的更正）；supervisor 单列的 1（D-28 未答复）仍有效（裁定 15），2（守卫测试）仍有效，3、4、5 已做完。FINAL 20 ⑧ 转来的 FINAL 19 ⑧ 各条（FINAL.md:2768–2772）：⑧1（g3）仍有效；⑧2 的状态不变；⑧3（FINAL 18 ⑧1–⑧6）仍有效（⑧1 照下一句）；supervisor 单列的 1（代码分支叫 Fx）仍有效。⑧ 里裁定 3 另写：它把 FINAL 19 ⑧1（g3）的同一原则在客户端用到动态模式的选填文字上，服务端存储不变；FINAL 18 ⑧1 的去向：仍有效，本批不改服务端存储。材料第二次推送之前，十六进制核对照 D-61 第 10 项 g（`$EV/hexcheck.sh`，名单取 291f13a7 的 manifest）对 FINAL 第二十一批与 PR-P 正文各跑一次，带三步对照（插入一个名单值、截掉两位、恢复），结果写在第二十一批末尾。
     - 完成线：材料第一次推送里有开工记录和 d 的第一次改动；第二次推送 FINAL 第二十一批、STATUS、材料 RUNBOOK §3 P 行的 PR 号、STATUS_LOG 同一提交，只这四个文件，而且只在 PR-P 的 PR CI 对 OMO 最后推的 P head 有了结论之后才做；第二次推送之后不再推代码，那时若还需要修 CI，停下报告，不推。第三次推送是收尾（第 8 项 h）。

  7. **发布**
     - 三处都是用户看得到的变化，PR-P 合并之后要一次受监督的 H5 发布（裁定 14）；OMO 不合并、不发布。小程序不发布。
     - 写进完成线（仍开着）与 FINAL 21 ④：PR-P 的合并；合并之后 main push run 的结论；受监督 H5 发布与发布后的回读（与第二十批第 0 项 ⑥ 同样的核对）。
     - main 上的受保护 smoke 与发布就绪（像 D-67 第 0 项 ③ 的 run 50950295704 那样）是合并后的证据，PR 上不跑。

  8. **提交顺序、基线、门禁、推送、截止、收尾**（写法照 D-66 第 9 项）
     - a. 提交顺序：P 上 p1（第 2 项）→ p2（第 3 项）→ p3（第 4 项）。另允许修 CI 提交（只在材料第二次推送之前，第 6 项完成线），每个修 CI 提交推送之前在新 head 上重跑门禁与 p-checks.sh。
     - b. 开工对账与基线：照 D-66 第 9 项 b（T0 一行、fetch、gh 核 #396 MERGED 且 main = 291f13a7、远端没有 P、进程与容器 0、worktree 对表、材料 fetch 基准 615145ea）。工作树照裁定 2：`git worktree add -b codex/community-plaza-visible-<开工日> ~/work/illini-plaza-visible 291f13a7fcb8b06f746b9afb93886fc0bda66829` 与 `git worktree add --detach ~/work/confirm-main-291f13a7 291f13a7fcb8b06f746b9afb93886fc0bda66829`，核完整 HEAD，持锁各跑 install。R 照第 8 项 h 在收尾处理（D-67 起只读）。复制 D66 的六份脚本，只改路径与 R/H：baseline.sh、gate.sh 把 wloop 那一行换成重复步（c；step 名写 repeat，stdout 是 `$E/repeat.stdout`），baseline.sh 去掉 WONLY 那一行；ciboundary.sh 去掉 baseline-retry 那一行；p-checks.sh（r-checks.sh 的副本）：F0 换成 291f13a7，冻结清单加抬头新增的两份文件，清单测试与 RUNBOOK 两段 hunk 规则整段换成「scripts、RUNBOOK.md、README.md、app/build-compat、app/src/composables、app/src/utils 零 diff」，范围行换成 `app/smoke/community-composer-status.test.mjs app/smoke/community-restricted-account.test.mjs app/smoke/community-visible-input.test.mjs app/smoke/plaza-feed-settling.test.mjs app/smoke/plaza-first-read.spec.ts app/src/components/ListingPreview.vue app/src/pages/plaza/index.vue app/src/pages/post/index.vue`（有【跳过】时按跳过的提交缩短）；mutate.sh（只跑 node 测试、每条一个锚点：只用于写明「用 mutate.sh」的变异）、hexcheck.sh 只改路径。首读 smoke 的变异照第 2 项 d 手工做。六份副本对 D66 原件的 diff 记进 STATUS_LOG。基线建在 confirm-main-291f13a7 上：全量、重复步、CI 边界，数字照实记（D-66 门禁在同一棵树上是 TEST 3185/3184/0/1、smoke 824 过 1 跳过，只作参考），mpci 主包数记下作第 6 项 b 的基线行。
     - c. 重复步（代替 D-66 的 W 五十轮，裁定 11）：基线：`SMOKE_SPECS="viewport-inset-consumers.spec.ts:193 --repeat-each=30" $RC <基线工作树> smoke`，照记失败次数，不作停下的理由；Playwright 汇总的总数必须是 30（过 + 失败），不是 30 就停下报告。门禁：`SMOKE_SPECS="plaza-first-read.spec.ts viewport-inset-consumers.spec.ts:193 --repeat-each=30" $RC <P> smoke`，汇总必须恰好是 `120 passed`（4 条 × 30；0 failed、0 skipped、0 flaky），任何别的汇总都停下报告（community-board-states.spec.ts 由门禁的全量 smoke 覆盖，不进重复步）。汇总与逐条结果不在 stdout 里（那里只有头行与 `STEP` 行）：读那次 stdout 头行 `log=` 指的 `${log%.log}-smoke.log`，脚本跑完后手工复制成 `$E/repeat.smoke.log`（基线、门禁各一份），只按这份判；`STEP smoke rc=` 要与它一致（门禁上 rc 0 当且仅当 0 failed）。
     - d. 门禁（P 最终 head）：全量 install 到 npmaudit 都过（含 typecheck；npmaudit 若有基线之后新发布的 advisory 照 D-66 的写法记、不挡）；重复步 0 失败；CI 边界过；viewport-inset-consumers.spec.ts:193 或 W 测试在任何一处红都停下（裁定 11、12）；测试名对账（对基线清单）：node 新增 = 可见输入测试与包装测试的用例名，其余文件新增 0、消失 0；smoke 过 = 基线过 + 3、跳过 = 基线跳过、失败 0，新增的名字只有首读 smoke 的三条（基线全量 smoke 若照裁定 12 以 :193 单跑三次接受，「基线过」= 基线日志的过数 + 1、基线失败记 0；按名字对账：P 过的名字 = 基线过的名字 + 被接受的 :193 + 首读 smoke 的三条）；private-chat-media.spec.ts:101 超时（这个 spec 不在 P 的范围里）：基线与门禁都照裁定 12 在基线上对 :193 的办法：全量 smoke 的失败只有 :193（:203 的严格模式，只限基线）和/或 :101（超时）时，持锁把每个失败的 spec 照 D-66 第 9 项 b 的防护各单跑三次，全过即接受这一步，名字对账里「基线过」与「P 过」各加上被接受的条数；门禁上这样接受 :101 只许一次，再超时就停下报告；PR CI 里照 f；都写进 FINAL 21 ⑦7；p-checks.sh 通过；mpci 主包超过 1,572,864 字节即停、不推送，基线与 P 的数记进 STATUS（第 6 项 b）。
     - e. 推送：照 D-66 第 9 项 d（每次推送前 fetch 照裁定 14 核对；17d 扫描基准 291f13a7；经 pre-push 钩子、不用 --no-verify、后台跑、不设短超时、日志合并留存；后台会话的 PATH 要含前台 shell 用的同一份宿主机 node，否则钩子报 node 找不到）。PR-P 标题：`fix(community): no empty plaza list before its read finishes; visible-text checks for posts, comments and the listing preview`（p3 被砍时：`fix(community): no empty plaza list before its read finishes; visible-text checks for posts and comments`；p2、p3 都被砍时：`fix(community): no empty plaza list before its read finishes`）；PR 正文、FINAL 21 ⑥⑦只写落地的提交，被砍的一处在 FINAL 21 ⑦ 保留它 FINAL 20 ⑦ 的触发条件；正文英文，写做了什么、测了什么、不做什么（不加迁移、不碰托管库、合并后要受监督 H5 发布），并写明 FINAL 20 ⑦10 那句对回复的更正（第 5 项：旧的 `.trim()` 守卫也放过只由 U+0085 或 Z_E（可带空白）组成的输入），供合并弹窗使用。
     - f. PR CI 判法（裁定 13）：pull_request 到 main 跑的是 typecheck；boundary-tests（`node --test ../api/*.test.mjs ../scripts/*.test.mjs smoke/*.test.mjs`，ci.yml:123，含两个新 node 测试；app/package*.json 没动，审计跳过）；build-h5 加编译后的验收（playwright.production-admin.config.ts，不含首读 smoke）；build-mp-weixin（强制主包预算）；public-smoke（`npm run smoke`，含首读 smoke 与 viewport-inset-consumers.spec.ts:193，对 PR 候选配置跑，照 D-66 第 9 项 e 不是必需的，约 36 分钟）。public-smoke 在 pull_request 上缺候选配置时整段跳过却仍是绿的（ci.yml:412–425 的 can_run=false），所以要核它真跑了：日志里没有 `Smoke skipped` 行、`Smoke (logged-out page sweep only)` 这一步不是 skipped、这一步列出了 plaza-first-read.spec.ts 的用例；跳过时不算失败，也不算 PR 一侧的浏览器运行，记进 STATUS_LOG 与 FINAL 21 ⑥（「首读 smoke 在 CI 里第一次浏览器运行是合并后的 main run」），继续。authenticated-smoke 与 production-release-readiness 只在 main 上跑。门禁的全量 smoke 是首读 smoke 推送之前唯一一次真浏览器运行。D-64 第 8 项 d 的三种「无关」照旧，同一 head 允许重跑一次；但 public-smoke 里涉及首读 smoke 或 viewport-inset-consumers.spec.ts:193/:203 的失败永远不算无关，停下报告，不重跑；public-smoke 的其他失败照 D-66 第 9 项 e（候选库，不必需）。
     - g. 截止：软截止时还没进最终门禁，STATUS_LOG 记一行进度，继续。不打算砍；硬截止逼着砍时照裁定 2 先 p3、再 p2，p1 不砍；硬截止照 D-61 第 10 项 e。
     - h. 收尾：照 D-66 第 9 项 g：目标、唯一提醒、`git worktree remove ~/work/confirm-main-291f13a7`（不带 --force）；R `git status --porcelain` 为空才 `git worktree remove ~/work/illini-release-records`（不带 --force），本地分支保留，不空就留下；材料 RUNBOOK §3 :148 照结果写「已 remove（D-67 收尾，工作区干净，不带 --force；本地分支保留）」或「留下（不干净：<status 第一行>）」；追加 STATUS_LOG、扫描、材料第三次推送（只含 STATUS_LOG 与材料 RUNBOOK §3 第 6 项 d 写明的行；不动 FINAL、STATUS）；停下，不接 BACKLOG。
     - 完成线：P 和材料按 e 推送并核远端；PR-P 的 PR CI 有结论；FINAL 第二十一批与 STATUS 同一提交；收尾推送记下工作树状态；目标结束、提醒取消。仍开着（归发布负责人，写进 FINAL 21 ④⑦）：第 7 项的三项（PR-P 的合并、合并之后 main push run 的结论、受监督 H5 发布与发布后的回读；照裁定 14 看到合并时只去掉合并这一项）；D-28；第一条 3715 导入；E6、E8；回复通知三账号核对；向 chokidar 上游报告；远端分支 codex/community-release-records-20261218 的删除。

  - **附：起草时读过的文件和行号**（只读；代码在 54e1174a 上读，树等于 291f13a7；材料 @615145ea）
    - 代码：app/src/composables/usePlaza.ts:25–139、:235–404、:445–545、:895–905（另 grep 全文的 loading、trimmed、requireVisible、clearPosts 等）；app/src/pages/plaza/index.vue:92–135、:330–401、:540–562、:840–1024（含 :967 onLoad、:1014 onShow）、:1025–1194、:1550–1674、:1705–1720、:1878–1990、:2278–2300（另 grep 全文的空状态、骨架、loading、trim、hasVisibleText、生命周期）；app/src/pages/post/index.vue:340–358、:372–416（导入）、:1138–1150；app/src/utils/communityEvents.ts:1–20；app/src/utils/contentSafety.ts:177–215；app/src/components/ListingPreview.vue 全文（65 行）；app/src/components/CommunityHome.vue 的 ready、failed、骨架各行（:19、:26、:40、:72、:75、:116、:133、:154、:169、:205–219、:274–276）；app/src/composables/useCommunityHome.ts:60–62、:82–86、:134–162；app/src/composables/accountScope.ts:10–99 的转换各行；app/src/composables/useAuth.ts:97；app/src/composables/useModeration.ts:21–27、:61、:81、:132；app/src/composables/i18n/messages/en.ts:942、:946、:969、:1017；app/src/pages.json（主包与分包，条件编译两支未拆开）；supabase/migrations/20261216144317_community_public_content_invisible.sql:196–222。
    - 测试：app/smoke/viewport-inset-consumers.spec.ts:1–70、:186–223；app/smoke/helpers/community-routing-harness.mjs:1–140；app/smoke/plaza-following-feed.test.mjs:60–110、:80–88、:182；app/smoke/community-composer-status.test.mjs:36–90；app/smoke/community-restricted-account.test.mjs:60–209；app/smoke/community-board-deeplink.test.mjs:14、:196–215；app/smoke/community-required-visible-forms.test.mjs:6–85 的 grep 命中行；app/smoke/authored-language-matches-the-text.test.mjs:188；app/smoke/community-reply-target.spec.ts、community-post-partial-attach.spec.ts 的 `.ci-send`、`.send-btn` 命中行；app/playwright.config.ts:41、:45、:51–52；run-checks.sh:7、:39、:54、:59（只读 grep）。另 grep 了 scripts/、app/smoke/、api/ 里引用 pages/plaza、pages/post、ListingPreview 的文件清单。
    - 材料：DECISIONS.md D-66（:4397–4603，作格式范本）；appendix/batch/FINAL.md 第二十批 ⑦（:2727–2756）；STATUS.md 各节标题、:193–249（主包表）；材料 RUNBOOK.md §3 :141–149（D-66 收尾后的行）。
    - 改定时另核（@291f13a7）：plaza/index.vue:104–118、:336–352、:1090–1100、:1215–1219、:1552–1612、:1976–2006、:2280–2300；ListingPreview.vue:8–42；useAuth.ts:80–100、:157–256、:439–480；accountScope.ts:15–56；community-restricted-account.test.mjs:1–20、:98–125；community-composer-status.test.mjs:1–20、:36–48；community-routing-harness.mjs:70–100；app/smoke 里 onAccountTransition 与 resetPlazaAccountState 的引用；材料 RUNBOOK.md §3 :140–150。
    - 没有读：main push run 50950295704 与定时 run 的日志（第 0 项由 supervisor 核实）；docs/SUPERVISED_RELEASE.md（只引用它的名字）。
- **D-68 第二十二批：全面排查确认的 14 条里可以直接做的 12 条——删回复不再连带删别人的回复（迁移 G），卖家能把没有报价的商品标成已售（迁移 H），活动说明、旧品牌名、草稿提示等 8 组客户端与接口修复**（2026-12-22 CT，supervisor 按 D-43 定并写入）
  - **性质**：一条不加迁移的代码分支 P，两条各加一个前向迁移的分支 Q、R。合并、托管库和 H5 发布都不归 OMO。发布负责人 2026-12-22 放开了这几天的连续迭代（第 0 项第二段）；生产库的迁移仍由他逐次批准。
  - **写法的变化**（和 D-67 不同的地方，本条优先）：本文只写目标、裁定、验收和红线，不逐行给代码；怎么改由 OMO 读代码后定。行号是排查时读到的，开工先自己核，和正文不符时以代码为准，差异记进 STATUS_LOG；只有「目标」本身在代码里不成立才停下报告。每条修复只要求一次反证（下面的「验收」），不做成套变异表，不做重复步。
  - **基准**：代码 main = `053fc54ad979ba21cdd87a1628bec0f96b9ad015`（#397 的 squash，唯一父提交 291f13a7，树 a674710d 等于 9c3152bc 的树）。材料 codex/community-plan-v5 = `9da665f5`。代码行号指 @053fc54a。
  - **T0** = `2026-12-22T18:00Z`；软截止 = `2026-12-24T18:00Z`；硬截止 = `2026-12-25T18:00Z`。
  - **记号**：P = `codex/community-audit-fixes-20261222`；Q = `codex/community-reply-delete-20261222`；R = `codex/listing-sold-no-buyer-20261222`；G = `<Gts>_community_reply_survives_parent.sql`；H = `<Hts>_listing_sold_without_buyer.sql`（时间戳各在写文件时按 UTC 生成一次，G 晚于 20261216144317，H 晚于 G）；`$EV` = ~/work/evidence/D68；`$RC`、`$LOCK` 同 D-65。
  - **裁定**
    1. 三条分支：P 从 053fc54a 新建；Q 从 053fc54a 新建；R 从 Q 第一次推送的 head 新建（两个迁移共用 manifest、README 计数和清单测试，叠着写才不冲突）。Q 之后每有新提交，R 在下一次推送之前用 `git merge --no-ff <Q 的新 head>` 并入（不算 rebase，计入 R 的推送预算），并核 G、它的三份 _ops、manifest 的 G 行和 FROZEN 的 G 项与 Q 的 head 逐字节相同。三个草稿 PR，base 都是 main；R 的标题写明叠在 Q 的 PR 上、在它之后合并。顺序：先 P，再 Q，再 R；等 CI 的时间可以做下一条，不空等。
    2. 回复被删时，它下面别人的回复留下，变成顶层回复。只改 `post_comments_parent_comment_id_fkey` 的删除动作为 SET NULL；不加「该回复已删除」的占位（产品选择，记 FINAL ⑦）。删话题连带删它的全部回复，本批不改。
    3. 「60 秒内第二条纯图片动态被当成重复」本批不修：它在 rl_posts_before_insert 里，而 VERIFY_20261216021530:47、VERIFY_20261122035253:47、VERIFY_20261120122054:44 钉着这个函数的 md5，改它就要接替三份冻结的 VERIFY，不值得和 G 绑在一起。记 FINAL ⑦，触发条件「下一次动这个函数的迁移」。P3 之后用户至少看得到真实原因。
    4. 没有已接受报价的商品，卖家可以「标为已售，不指定买家」。这种成交不进 `private.item_deals`，双方都没有评价资格，也不发「买家」通知；收藏者的售出通知照旧。代发布负责人定（记 FINAL ⑧，写明撤回办法）。没有选「让买家按标价发一个报价」：交易多在线下完成，卖家事后要买家补一个报价做不到，免费商品也没有价可报。
    5. 有已接受报价时，服务端拒绝不指定买家的标记（`accepted_offer_exists`），界面照旧让卖家选报价，免得卖家借它绕开评价。sold 是终态（20260717145701:37、:49 不许客户端再改、再删），所以确认框必须说清不能撤销。已接受报价的买家没来、卖家想换人的情形本批不做，记 FINAL ⑦。
    6. 卖家资料上的已售件数照旧数 `status = 'sold'` 的商品，包含不指定买家的；写进 FINAL ⑧，说明它因此可以由卖家自己增加。
    7. 永久限制（L5）账号没有应用内的删号入口：要发布负责人定，本批不碰，记 FINAL ⑦。翻译失败六次之后的重试策略同样不定，只做 P7 的告警与手册。
    8. 冻结：D-67 抬头【硬】冻结的全部照旧，另加 E、F 的迁移与三份 _ops。唯一放开：scripts/community-release-checklist-boundary.test.mjs 可以为 G、H 加待发布节、它们的 FROZEN 项和测试，并把 :302 那条「没有迁移在等发布节」改成恰好等于待发布的清单（Q 上是 G，R 上是 G、H），照 D-64 里 E、F 待发布时的写法；RELEASED_THROUGH、已有的 FROZEN 值和其余测试一个字节不改。manifest.sha256 已有的行不改，只追加。冻结检查用 `$EV/d68-checks.sh`（复制 D-67 的 p-checks.sh，基准换成 053fc54a，照本条放开的范围改允许表），每次推送前跑，输出留档。G、H 在各自的 PR 第一次推送之后冻结；CI 或评审要求改时可以用新提交改，每次在 STATUS_LOG 记新旧 sha256，直到 supervisor 写明冻结。
    9. 预算：每条分支 ≤ 4 次代码推送，草稿 PR 各 1 个；材料 ≤ 4 次推送。软截止砍 P8、P6、P5；G、H、P1、P2 不砍。
    10. PR CI 红：先照 D-64 第 8 项 d 判是否无关（第三种里的 6eb48293 换成 053fc54a 的树 a674710d；main 前进后换成这个 PR 的 base 那次 main push run 的树），无关的同一 head 允许重跑一次；`viewport-inset-consumers.spec.ts:203` 与 `plaza-first-read.spec.ts` 红了不算无关。
    11. 本批期间 supervisor 随时可能合并有 CI 结论的 PR，或发布 H5；main 因此前进时，还没推过的分支改从新 main 建，已推过的不 rebase，照记录继续。R 例外：Q 没合并时总是从 Q 当时的 head 建（照裁定 1 并入）；Q 已合并而 R 还没推时才从新 main 建。已推的分支因为 main 前进而在 GitHub 上显示冲突时，OMO 不处理，记下冲突的文件；并入 main 归 supervisor（main 只比 R 的基多出 Q 的 squash、且树等于 Q 的 head 时才照 D-64 第 8 项 f 用 -s ours；main 上另有 P 或别的提交时用普通 merge 解冲突，否则会把 P 悄悄退掉）。这种 PR 以「冲突，CI 未运行」作为结论，计入第 12 项的停下条件。别的意外移动停下报告。
  - **不放开的规则**：照 D-67 抬头最后一条（不碰托管库和凭据；不合并、不转 ready、不改 base、不 rebase、不 force、不用 --no-verify；calendars.illinois.edu、caaciorg.com 不请求；COMMUNITY_SYNC_CAMPUS_EVENTS 不设；新增源码和测试行只用 ASCII，中文文案除外，它只进 i18n 字典和邮件模板；安全分类器截断就停下）。公开文字不写邮箱、令牌、带密钥的 URL、人名、/home 或 /Users 开头的路径、生产项目 ref、执行脚本的路径或内容、任何生产行数。

  0. **背景**（逐字照录进 STATUS 新节「第二十二批开工背景（D-68 第 0 项，逐字照录）」和 STATUS_LOG 的下两段）

     第一段：D-67 的 PR #397 由 supervisor 独立复核后，于 2026-12-22T16:53:53Z 带 --match-head-commit 9c3152bc649e7678da66d17774d1a38a678c51a8 squash 合并，main = 053fc54ad979ba21cdd87a1628bec0f96b9ad015，树 a674710d 等于 9c3152bc 的树。复核做了：PR CI 日志逐项读数（边界 3200 条里 3199 过、0 失败、1 跳过；公开 smoke 822 过、6 跳过）；干净工作树里 145 条相关测试全过、type-check 过；18 条变异全部按预期变红；Chromium 里首读三例在 head 上全过，把模板修复改回去后前两例变红。main push run 51115502832（head 053fc54a）第 1 次七个 job 全绿。053fc54a 的受监督 H5 发布在本条写入时还没有做，归 supervisor。远端分支 codex/community-plaza-visible-20261222 仍在，删它要发布负责人放行。

     第二段：2026-12-23（北京时间）发布负责人允许 supervisor 这几天连续迭代：评审过的 PR 可以合并，受监督的 H5 发布可以做，下一批可以直接派；生产库迁移、对外发送、删除和花钱仍逐次问他。本批范围来自 supervisor 在号池上做的一次只读全面排查（基准 053fc54a，九个方向，每个方向一个查找、一个反驳）：报 16 条，反驳后留 14 条，本批做 12 条；L5 删号那条等发布负责人，纯图片动态的重复检查见裁定 3。

  1. **P1：删掉一条回复之后重读列表。** plaza/index.vue:2453–2461、post/index.vue:1051–1063 现在只从本地去掉那一条、把数字减一。改成删除成功后重读这个话题的回复与计数，重读失败时保留本地去掉的结果，不弹错误。这一条在 G 上线前后都对：之前别人的回复真的没了，之后它们以顶层回复留下。
     - 验收：删掉一条有两条子回复的顶层回复。例一，重读返回子回复都没了、计数减 3：界面不再显示它们，计数等于服务端返回的值（这一例在基线上必须红）。例二，重读返回子回复 parent 为 null、计数减 1：两条以顶层显示（基线上本来就绿，作为 G 上线后的护栏，不算违反第 11 项 a）。计数取重读的结果，不和本地值取大。
  2. **P2：活动详情显示成员写的活动说明。** event/detail 对 source_type 为 member 的活动从不显示说明，因为 list_community_events 对成员活动返回 summary null，说明存在讨论话题的正文里。改成：summary 为空且有 discussion_post_id 时，以读者自己的权限读那条话题的 content 与 content_i18n，用话题页同样的 localize 取读者的语言，按纯文本保留换行显示；读不到（被隐藏、已删）时不显示说明，也不报错；读取失败不挡详情页其余部分。不改 RPC。
     - 验收：app/smoke/community-member-event-fixture.ts:88 的桩返回了真 RPC 从不返回的 summary，改成 null 并从话题读正文，成员活动的 spec 断言说明出现；改桩之后、改页面之前这一条必须红。六个用这个桩的 spec 都要跑。
  3. **P3：恢复的草稿被服务端明确拒绝时，说出原因。** usePlaza.ts:563–571：重试发布时，恢复读取已经证明没有这条帖子、错误又是明确拒绝（isDefinitiveMutationRejection），应报未提交并显示原因，不再说「不确定有没有发出去」。23505 和不明确的错误照旧算不确定；恢复读取本身失败也照旧算不确定。
     - 验收：community-post-idempotency.test.mjs 加一例（重试、服务端报小时上限、恢复读取为空 → 未提交），已有各例不改。
  4. **P4：旧品牌名。** index/index.vue:599 与 AppSidebar.vue:104 的「ILLINI MARKET」「UIUC · CAACI」改用 utils/region.ts 的 regionLabel(lang)；illini-verify/index.vue:9 写死的「Illini」改用 `t('profile.verifiedShort')`。核 390 px 手机宽度和侧边栏里不折行、不溢出。
     - 验收：中英文各断言首页与侧边栏的这一行等于 regionLabel，验证页徽章等于字典值。
  5. **P5：改约邮件说清是改约。** 带 parent_meetup_id 的待定约见有两个来源，现在的邮件都写成「新的见面提议」，也分不出来：① reschedule_accepted_meetup，原约见已经确认过；② respond_to_meetup 的 reschedule，是对还没确认的提议还价。只有 ① 用「改约请求 · Meetup change requested」，正文说明对方想更改你们已经约好的见面；函数在发出请求时就把原约见改成 rescheduled，对方拒绝或过期也不会恢复，正文要如实写原来的约定已经不再有效。② 用「新的见面提议 · Meetup updated」一类的还价说法，不许说「已经约好」。怎么在处理函数里区分两者由 OMO 读代码定（例如读同一事务写下的站内通知标题），理由写进 STATUS_LOG；不改 RPC。
     - 验收：跑处理函数（桩 fetch）三例：① 得到改约的标题与动词；② 不出现「已经约好」；没有 parent_meetup_id 的不变。
  6. **P6：纯图片动态的标题。** my-topics/index.vue:45、:50 在标题为空时显示本地化的占位；api/share-post.js:171、:175 对只有空格的正文先 trim 再取回退；post/index.vue:959 复制链接的预览同样先 trim，为空时用 :803 那个回退。topicRowTitle 仍是纯函数，不改（community-topic-lists.test.mjs:200 钉着）。
     - 验收：_share-boundary.test.mjs 加正文为一个空格的例子；我的话题那一行的可读名非空。
  7. **P7：翻译永久失败的告警每分钟响一次。** api/background-jobs.js:255–256：这个任务每分钟跑一次（vercel.json:13）。改成只有「运行开始的时刻是 UTC 整点那一分钟」的那次才报 Sentry error（取 :176 算 deadline 的同一时刻，不在循环里另取），报告照旧带失败数，其余只写日志，不加新存储。整点那次两个队列的失败数都要读、都要按数报，不取决于这次有没有轮到翻译：:241 在整点总是先 listing 后 public，照现在的顺序，积压时 public 会每个整点都被 :244 跳过。整点那次整个没跑或更早失败，就等下一个整点，接受，并写进手册。provider_timeout 那种「这一跳没做完」的报告不变。docs/admin/BACKGROUND_JOBS.md 在媒体重置那节旁边加一节：怎样重置一条看过的翻译任务（语句写法照 :64–69，只写给操作者手工执行，不加脚本）。
     - 验收：把时刻固定在 12:00:xx 与 12:01:xx 各一例：前者报 error，后者不报；另加一例：整点那次 listing 翻译耗尽预算时，public 的失败数仍然报。
  8. **P8：四处小的。** a. post/index.vue:851–865：拉黑名单就绪之后，回复与话题同时开始读；沿用同一套 epoch 检查，话题为空或失败时忽略回复的结果，并且不能出现未处理的 rejection。b. login/index.vue:771–775：Google 登录失败的提示只显示 t('login.googleFail')，不再拼 err.message（captureAuthFailure 已经记了错误；friendlyErrorMessage 对这类错误只会给更泛的一句）。c. 设置里改密码的说明写的是「链接」，邮件里是六位验证码，中英文都改。d. `a11y.removeChip` 改成「移除关联商品」/「Remove linked item」。
     - 验收：a 用扣住话题响应的方式断言回复请求已发出；b 扩 honest-failure-surface-boundary.test.mjs；c、d 只改文案，不钉文字。

  9. **G（分支 Q）：别人的回复不再随父回复一起删掉。**
     - a. 迁移 G 只做一件事：`post_comments_parent_comment_id_fkey` 换成 `ON DELETE SET NULL`（同名、同列、验证过的约束，不用 NOT VALID；支撑它的索引不动）。照 E、F 的前向迁移写法：单事务、lock_timeout、开头的前置断言。不重定义任何函数，不增删触发器。
     - b. 必须证明的行为（在本地真 PostgreSQL 容器里，按最终定义的全部触发器跑，用 authenticated 角色和真实的 RLS）：
       - A 发顶层回复 C，B、D 回复它，D 的那条 reply_to 指向 B 的。A 删 C：B、D 的回复都在、parent 为 null、正文与时间不变，D 的 reply_to 仍指向 B 的回复，话题计数只减 1，没有多发通知，也没有重新排翻译。
       - A 是受限账号时、话题已锁定时、话题已隐藏时、子回复已被版主隐藏时，这个级联仍能完成，不被 authoritative_public_write_boundary 或别的触发器挡下；被隐藏的子回复仍是隐藏。
       - 删除 A 的账号（走 delete-account 用的同一条路径），其中一条顶层回复下同时有 A 自己的和别人的子回复：A 的都没了，别人的都在。
       - 恢复成顶层的回复可以继续被回复、被举报、被作者删除。
       - 删除整个话题仍连带删掉它的全部回复（不变）。
       - 在没有 G 的库上，第一条必须是失败的（反证）。
     - c. PRECHECK_G、VERIFY_G、REGRESSION_G 与根 RUNBOOK 的 G 发布节，照 F 的样子：PRECHECK 核现在的外键动作（CASCADE），VERIFY 核改后的动作、约束已验证、列与引用不变。节里的步骤是 PRECHECK_G、APPLY、VERIFY_G，再跑 F 节第 3–7 步那几份仍然适用的 VERIFY。「Before every run」每条以「otherwise stop」结尾，并照两库现在的状态写开关：回复通知开、成员活动开（F 节写的是成员活动关，那是发布当时的状态，不照抄）。先 grep 仓库里所有 VERIFY、PRECHECK、fixture 和测试，列出谁钉了这个外键；supervisor 查到两处：PRECHECK_20260718_cover_foreign_key_prefixes.sql 只按名字核；scripts/fixtures/community-p3-database.mjs:159 写着 CASCADE，在 Q 上改成 SET NULL，并跑一次用它的十个 script 测试。现有的 VERIFY 有一份因 G 变红就停下报告。
     - d. manifest 追加一行；README 的迁移计数、release-migration-count-boundary 与清单测试各加 G（裁定 8）；G 记为待发布。
  10. **H 与界面（分支 R）：没有报价的商品也能标为已售。**
     - a. 迁移 H：① 新表 private.item_direct_sales（item_id 主键，引用 items，随商品删除；owner_id 引用 profiles，删号置空，并建索引（VERIFY_20260719083511 要求每个外键都有）；confirmed_at），RLS 打开并 FORCE，anon、authenticated、service_role 无任何权限；② 新函数 `public.mark_item_sold_without_buyer(p_item_id uuid, expected_user_id_in uuid) returns public.items`，写法、错误码、锁和授权照 mark_item_sold 的最后一版：未登录、账号不符、不是自己的商品、状态不是 active 或 reserved 都照它拒；存在 get_item_sale_candidates 会返回的报价时拒 `accepted_offer_exists`；已经由本函数标过的重复调用幂等返回；由报价成交的返回 sale_already_attributed；函数的锁：先锁商品行，用 FOR NO KEY UPDATE（respond_to_offer 持着报价锁时会插入引用这件商品的通知，要拿商品行的 KEY SHARE，这里用 FOR UPDATE 会互等成死锁），再按 id 顺序用 FOR UPDATE 锁住这件商品所有 pending、accepted 的报价（范围照 mark_item_sold 取消报价那段的条件），锁到之后才判断 accepted_offer_exists；成功时在同一事务里照 mark_item_sold 取消 pending 的报价。respond_to_offer、make_offer、mark_item_sold 都不改；③ guard_item_sale_attribution 改成接受 item_deals 行（条件不变）或 item_direct_sales 行（owner 等于商品主人）；authenticated 直接改 status 仍拒；只用 CREATE OR REPLACE 换函数体，保持 SECURITY INVOKER 与开头的 current_user 检查，items 上的触发器不增不删（VERIFY_20261216144317:75 按名字钉着）。
     - b. 必须证明的行为：卖家标一件不接受议价的商品、一件免费的商品，都变成 sold，没有 item_deals 行，get_transaction_rating_eligibility 对双方都是 false，submit_transaction_rating 拒绝；收藏者收到一次售出通知，没有「买家」通知，notify_deal_buyer_on_sold 在没有买家时不插行也不报错；别人、anon、过期账号令牌都标不了；并发接受报价与标记时只有一个成功、没有死锁，开始锁报价时已经存在的报价不会既被接受、商品又被标成不指定买家（两条连接，两种先后各实测一次；与这里写的理由不符时以实测为准并停下报告）；两处已知的窄窗口不修，记 FINAL ⑦：锁报价之后才新建、又在提交前被接受的报价；mark_item_sold 用 FOR UPDATE 锁商品，和正在接受另一条报价的 respond_to_offer 可能死锁，一方回滚，数据不坏；有报价的正常路径不变，REGRESSION_20260718_deal_attributed_ratings.sql 与 REGRESSION_20260717_item_lifecycle_terminal_boundaries.sql 的全部断言照旧通过（用完整文件名；REGRESSION_20260718230000 已知在整链之后红，不跑）。
     - c. PRECHECK_H、VERIFY_H、REGRESSION_H、RUNBOOK 发布节、manifest、计数照第 9 项 c、d；同样先列出谁钉了 guard_item_sale_attribution 与它的触发器，现有的 VERIFY 因 H 变红就停下报告。
     - d. 界面：detail/index.vue:1194–1206、profile/index.vue:776–789 在没有可选报价、重读又不是 sold 时，弹确认框代替现在的死路：标题沿用「确认标为已售？」，正文说明没有已接受的报价、标记后从首页下架、收藏者会收到通知、双方不能互评、标记后不能撤销也不能再改或删；确认后调新函数。两页共用 useItems 里的一个方法。函数在库里还不存在（PGRST202）时退回今天的「请先接受一个报价」弹窗，这样线上 H5 与迁移谁先谁后都不坏（只指运行时；合并顺序见第 11 项 d）。服务端回 accepted_offer_exists 时重取候选并走选报价的流程。ChatThread 的标记入口只在有已接受报价时出现，不改；若读代码发现不是这样，一并处理并记下。i18n 中英文都加；错误码进 friendlyErrorMessage 的映射。
     - e. 界面测试：没有候选 → 确认框 → 成功；取消不发请求；PGRST202 退回旧弹窗；accepted_offer_exists 走选报价；账号切换后不落到新账号上。两页都覆盖。桌面宽度下这个入口同样可用。

  11. **验收与门禁**
     - a. 每条修复：先写测试，在基线代码上看它红，再改到绿；红与绿的输出各留一份在 `$EV/<项>/`。红的理由必须是缺陷本身，不是缺 import 或桩。
     - b. 每条分支在第一次推送之前，对最终 head 各跑一次 D-67 门禁里的这些：type-check、H5 与小程序构建、CI 边界；P 和 R 另跑一次全量公开 smoke，Q 只动 SQL、脚本和文档时不跑 smoke，但跑 D-64 用的本地全迁移回放和 L-SQL。基线不另跑全量；有红且怀疑与本批无关时，才在 detached 的 053fc54a 上单跑那一条。容器只在 `$LOCK` 下跑。
     - c. 推送之前，每条分支用两个互不相干的子任务审自己的 diff：一个只找错误（行为、竞态、权限、回归），一个对照本文与 D-64、D-67 的规则。各条先由第三个子任务反驳，留下的 major 改完再推。结论写进 STATUS_LOG，每条一行。
     - d. PR 正文写：改了什么、用户看到什么不同、怎么测的、合并顺序、合并后要做的发布（P：受监督的 H5；Q：G 上两库；R：**合并之前** G、H 必须已经在 staging，否则 main 的「Verify staging has the RPCs this client calls」会红，连带挡住所有 H5 发布，这句写在 PR 正文第一行；之后 G、H 上生产，再合并，再 H5）。
  12. **材料与收尾**：STATUS（第 0 项新节、主包表、分支表）、STATUS_LOG（每项一段，不超过八行，只写结论、数字和文件名）、FINAL 第二十二批（①–⑧，⑦ 收进本批没做的和 FINAL 21 ⑦ 仍开着的，按编号写去向，不重抄全文）、材料 RUNBOOK 的分支表。DECISIONS 由 supervisor 写。三个 PR 都有 CI 结论之后停下，报告三个 head、三次 CI 的 run id 与每个 job 的结论、G 与 H 的 sha256、没做完的和拿不准的。supervisor 会在号池上再审一遍这三个 PR，要改的会发消息来；停下之前移除本批自己建的、已经干净的临时工作树（不带 --force），分支留着。
- **D-69 第二十三批：英文日常句子不再被跨词拼接误拦（迁移 I），拉黑之后仍能删商品、标已售（迁移 J），管理台认得永久限制，以及 9 条客户端与接口修复**（2026-12-22 CT，supervisor 按 D-43 定并写入）
  - **性质**：分支 S 加两个前向迁移，分支 U 只改客户端与接口、不加迁移。合并、托管库和 H5 发布都不归 OMO。写法、验收方式和不放开的规则照 D-68 抬头与第 11 项；下面写明不同的，以本条为准。
  - **基准**：代码 main = `3622ebdffe4e840f0b30c03dcdf83865824b3176`（#398、#399、#401 都已合并）。R = `codex/listing-sold-no-buyer-20261222`，head `bc8f0461f4e785f02c9d781e7f62e01f53d47d94`（supervisor 已把 main 并入）。材料 codex/community-plan-v5 = `7f7db609`。行号指 `6e07f4b3`，开工先自己核；和正文不符时以代码为准，差异记进 STATUS_LOG。
  - **T0** = `2026-12-23T02:00Z`；软截止 = T0 + 48 小时；硬截止 = T0 + 72 小时。
  - **记号**：S = `codex/community-moderation-block-20261223`；U = `codex/community-audit-fixes-2-20261223`；I = `<Its>_moderation_latin_word_start.sql`；J = `<Jts>_block_boundary_allows_closing.sql`（时间戳各在写文件时按 UTC 生成一次，I 晚于 20261222182610，J 晚于 I）；`$EV` = ~/work/evidence/D69；`$RC`、`$LOCK` 同 D-65。
  - **裁定**
    1. 两条分支、两个草稿 PR，base 都是 main。S 从 R 的 head 新建（manifest、README 计数、清单测试与 H 叠着写），标题写明叠在 #400 上、在它之后合并；U 从 main 新建，与 S 没有共同文件，contentSafety.ts 只在 U 上改。顺序：先 S 的 I，再 J，再 U；等 CI 时做下一条。
    2. 根因只修一处。I 只改匹配方式，不增删、不停用任何关键词：哪些日常词该放开（菠菜、大麻、汇率、贷款、adult、BT 等）由发布负责人定，另一批做。J 只改 `enforce_chat_block_boundary` 的函数体，不改触发器、不改 mark_item_sold、mark_item_sold_without_buyer、respond_to_offer、make_offer。
    3. J 会让 VERIFY_20261114015420:30 钉的 md5 过期，本条准许由 VERIFY_J 接替它对这个函数的核对。那个文件本身不改（冻结）；J 节照 RUNBOOK.md:727–731、:941 已有的写法加一行「After `<Jts>`, VERIFY_20261114015420」，前缀是 `restricted_account_writes_function_body`，对象是 enforce_chat_block_boundary，md5 是 VERIFY_J 钉的那个；清单测试里 J 节的 checkRelease 用对应的 firstErrors 钉住它。restricted-account-writes.test.mjs 只单独应用 20261114015420，不会因 J 变红，不改。别的冻结 VERIFY 因 I 或 J 变红就停下报告。
    4. 冻结：D-68 裁定 8 的全部照旧，另加 G 与 H 的迁移和各自三份 _ops。唯一放开照 D-68 裁定 8（待发布节、FROZEN 项、manifest 追加、计数）。S 上待发布的清单恰好是写文件当时还没有放行的迁移加 I、J：G、H 是否已放行以 S 的基上的清单为准，不猜。
    5. 预算：每条分支 ≤ 4 次代码推送，草稿 PR 各 1 个；材料 ≤ 4 次。软截止砍 U9、U8、U7；I、J、U1、U2 不砍。
    6. main 或 R 因 supervisor 的合并与发布前进时，照 D-68 裁定 11 处理：已推的分支不 rebase，冲突记下，由 supervisor 并入。S 对 R 的关系等同 D-68 里 R 对 Q：#400 没合并时，S 总是从 R 当时的 head 建；S 已建、没推而 R 有新提交时，用 `git merge --no-ff` 并入 R 的新 head，并核 G、H、它们的 _ops、manifest 行和 FROZEN 项与 R 逐字节相同；#400 已合并而 S 还没推过时，才改从新 main 建。

  0. **背景**（逐字照录进 STATUS 新节「第二十三批开工背景（D-69 第 0 项，逐字照录）」和 STATUS_LOG）

     D-68 的三个 PR 由 supervisor 在号池上按六个方向复审：#398、#399 没有发现；#400 有一条次要发现——商品有一个待处理的报价、双方事后拉黑过，卖家就标不了已售，因为取消报价那一步会触发 `enforce_chat_block_boundary`。基线上这个卖家本来也标不了，所以 H 不改，由本批的 J 从根上修。#398 已合并为 6e07f4b3，#399 已合并为 9ccd071f；之后 12-22 新公布的 GHSA-67xj-gfww-g738 让 main 的依赖审计变红，#401 把 postcss-selector-parser 升到 7.1.8，main = 3622ebdf。#400 的分支由 supervisor 并入了 main，迁移 H 与它的 _ops 一个字节没变，仍是草稿，等 G、H 上了 staging 再合并。supervisor 核这条时又查出两件线上现有的缺陷：① 双方拉黑过之后，卖家删不掉聊过的商品：删商品时外键把 conversations.item_id 置空，这次 UPDATE 同样被挡下；已在一次性的本地 PostgreSQL 里用和生产 md5 相同的函数体复现。② 英文关键词是在去掉空格的文本上按子串比的，`Please come`、`The house comes with`、`For example`、`since start`、`everyone who replied` 都会被拒，已用生产函数只读核过。发布负责人的授权范围照 D-68 第 0 项第二段：生产库迁移仍逐次问他。

  1. **I：英文关键词命中之后再核一次词的边界（分支 S）。**
     - a. 现状：content_moderation_check 的最后一版在 20260916222000。1 到 4 个拉丁字符的词按词边界比原文；更长的拉丁词和中文词一起，用 LIKE 比 content_moderation_normalize 的结果，而它去掉了全部空白。于是 secom、forex、incest、heroin、jackass、androst、titor、whore 会被相邻两个普通词拼出来，或落在 competitor 这样的词中间。
     - b. 改法：现在的判断（normalize 之后按 LIKE 比）原样留作前提；只有由 5 个以上字母数字组成的关键词（含带空格的词组，如 fake id）命中之后，再加一道确认，确认不过就不算命中。所以 I 只会减少命中，不会新增。中文词、1 到 4 字符的词、意图规则和 normalize 函数都不变。
       - 确认用的文本：NFKC、小写、fold_han、去掉不可见字符（与 content_moderation_normalize 同一组），空白和分隔符 `-._,。，、` 都留着。
       - 左边必须是文本开头，或一个不是 [a-z0-9] 的字符；分隔符也算边界。不能用 `\y`：PostgreSQL 把汉字算作词字符，`找daigou` 会漏掉。
       - 然后满足其一：① 相邻字母数字之间只隔任意个分隔符、没有空白（词组内部的空格处允许空白或分隔符），右边不设边界，`casinos`、`fakeid` 仍命中；② 字母数字之间隔着任意个空白或分隔符，而且右边是文本结尾或一个不是 [a-z0-9] 的字符，`dai xie`、`only fans`、`w h o r e` 仍命中。
       - heroin 和 forex 只用 ①：拆开正好是日常词（`The hero in this movie`、`for ex-roommate`）。这个例外写死在模式的表达式里，注释写明原因，不改关键词的行。
       - 模式照 20260916222000 那样预先算好存在生成列里，不在每次写入时现算。supervisor 已拿生产的函数和 67 个启用的长词只读试过这个写法，d 的例句结果都符合。
     - c. 函数的签名、属性、权限、错误码不变；关键词的行一条不改。
     - d. 必须证明的行为（真 PostgreSQL，关键词用迁移链自己种出来的全部词表）：
       - 改后通过、改前被拒，逐句断言两边：`Sublease for ex-roommate`、`Good for exercise`、`Please come by after 5pm`、`These computers still work`、`The house comes with a parking spot`、`For example, the desk is 120cm`、`Available since start of semester`、`The hero in this movie`、`Jack assembled the desk`、`Tables and rosters`、`Cheaper than any competitor`、`Thanks to everyone who replied`、`Looking for someone who rents near Green St`。
       - 改后仍被拒：每一个启用的 5 字符以上拉丁关键词单独成句、放在英文句首、句中、紧贴汉字之后各一次，再在每个字母间隙各插一个空格单独成句一次（只有 heroin、forex 的这一种写法允许放行）；`dai xie lun wen`、`dai kao`、`only fans`、`hire a ghost writer for essay`、`w h o r e`；`w.h.o.r.e`、`w-h-o-r-e`、`w_h_o_r_e`、`cas​ino`（中间是 U+200B）、全角的 casino、`FAKE  ID`、`fakeid`；以及粘在前一个词后面的 `buy-cocaine now`、`online_casino tonight`、`get.heroin here`、`cheap,cocaine`、`u.r.a.whore`、`go_kill yourself`、全角的 `Ｂｕｙ－ｃｏｃａｉｎｅ`。
       - 中文和短词不变：scripts/moderation-contact-and-ad-policy.test.mjs 的两份语料，改前改后逐句结果相同，差异只允许来自拉丁长词，并逐条列出。translate-output-screen-boundary.test.mjs:28–46 钉着「最后一次定义这个函数的是 20260916222000」，它自己的报错写了先重跑这两份语料再改：照做，改指 I。moderation-contact-and-ad-policy.test.mjs 从 D-64 起冻结，一个字节不改；对 I 的用例写进新文件 scripts/moderation-latin-word-boundary.test.mjs，语料从那个文件的源码里切出来读：在同一份合成库上连续 apply I 两次，结果相同；差异恰好是逐条列出的句子；在测试里恢复 20260916222000 的函数体、删掉 I 加的列之后，结果回到改前。不新增 _ops 的 ROLLBACK 文件。staging-write-path-contract.test.mjs:132–139 的注释改成和 I 一致，它用的 `cannabis for sale` 在 I 下仍被拒。
       - 接受的损失写进迁移的注释和 FINAL ⑦：紧接在别的字母或数字后面的词（如 cryptocasino、100casino）；用空格拆开、右边又紧跟字母或数字的写法（如 ghost writers、dai xie2024）；以及用空格拆开的 heroin、forex。仍会误拦的也写进去：hero-in、heroine、fake ideas、who re-sells，和今天一样。
     - e. 性能：在 d 的词表上对一段 2000 字的英文和一段 2000 字的中文各测 200 次，改后的中位数不超过改前的 2 倍；超过就停下报告数字。
     - f. 参考：tony-ws 的 ~/omo-ctl/ref-d69/ 里有审稿子任务按 b 写的候选 latin-confirm.sql 和按第 2 项写的候选 block-closing.sql，都在回放出来的迁移链上跑过 d 或 2c 的行为，但不是成品（没有前后自检、没有权限声明，也没有按仓库的迁移写法组织）。可以用，也可以不用，用了照样按 c、d、e 和 2c 证明；它们不进仓库。
  2. **J：拉黑挡新的往来，不挡收尾（分支 S）。**
     - a. `enforce_chat_block_boundary` 现在对 conversations、offers 的任何 UPDATE 都查拉黑，meetups 只排除 reminded_at。加两种放行，都在查参与者和拉黑之前判断，都只对 UPDATE：
       - 除 item_id 外整行不变，item_id 从有值变成空，而且原来那件商品已经不存在（conversations、offers、meetups 三张表；判断写法照 20260903013000 对同一个级联的写法）。
       - offers 从 pending 变成 cancelled，除 status 和 updated_at 外整行不变。
     - b. 整行比较用 to_jsonb 减去列名，照 20260718260000 的写法，这样以后加列自动算进去。其余函数体逐字不变。
     - c. 必须证明的行为（最终定义的全部触发器、authenticated 角色、真实 RLS，拉黑的方向两种都跑）：
       - 有会话、待处理报价、约见的商品，双方拉黑后，卖家能删；会话、报价和约见留着，item_id 为空；删商品不改变归档状态。
       - 双方拉黑后，mark_item_sold_without_buyer 成功，报价变成 cancelled；另有一个买家的已接受报价时，mark_item_sold 成功，被拉黑的那个报价变成 cancelled。
       - 仍被挡下：拉黑之后发消息、改消息、新报价、接受或拒绝或还价、提约见、改约见、新建会话；直接把 item_id 改成别的商品，或在商品还在时改成空；借 cancelled 顺带改价格、备注或对方。
       - 「直接改 item_id」和「借 cancelled 改别的列」这两组，authenticated 本来就没有这些列的 UPDATE 权限，用它跑只会得到 permission denied，证明不了触发器。两种都跑：表主人会话里设 request.jwt.claims（sub 是参与者）直接 UPDATE，断言 conversation_unavailable；authenticated 再跑一次，断言 permission denied。
       - 第三个人不能取消别人的报价（RLS 与函数权限照旧）。
       - 标已售取消报价时，那条会话的归档会被现有触发器 trg_clear_archives_offer_update 清掉，和没拉黑时一样：断言这一点，不改触发器，记进 FINAL ⑦。
       - 在没有 J 的库上，删商品和两个标已售必须失败（反证）。
     - d. 找一遍同类：列出仓库里所有会在用户会话中由外键动作或触发器间接 UPDATE 到这四张表的路径，每条写一句「放行 / 应该挡 / 走不到」。发现第三种需要放行的就停下报告，不自己加。
  3. **I、J 的发布材料**：各自的 PRECHECK、VERIFY、REGRESSION、RUNBOOK 发布节、manifest 行、README 计数，照 D-68 第 9 项 c、d 与 H 节的样子。PRECHECK_I 不许因为某些关键词的 active 是 false 就失败：supervisor 可能先在生产停用个别词止血；I 只核结构和函数 md5，不核词表的启用数。两节都写明：先 I 后 J，H 在它们之前。
  4. **U1：管理台认得永久限制。** admin/index.vue 的 isNullableAdminTimestamp 不接受 `infinity`，而 L5 限制的 ends_at、suspended_until 就是它。只要有一条 L5，申诉、限制、警告三个页签和用户搜索都报错，写操作也停住。让限制结束时间单独用一个检查，多认 `infinity`（大小写不分，和 utils/suspension.ts 一致），用在 :1740、:1769、:1793、:1859 和限制详情；别的时间字段照旧拒绝它。显示为 t('admin.permanent')，不算过期，「解除」按钮照常出现。查一遍这个页面里还有哪些读法会把 `infinity` 当成日期。
     - 验收：限制、申诉两个页签和限制详情各放一行 ends_at 为 `infinity`，正常显示「永久」、不算过期、能提交一次解除；警告页签和用户搜索各放一行 suspended_until 为 `infinity`，列表正常载入（这两处本来就不显示结束时间、没有解除按钮，不加）。五处在基线上都必须红，详情在基线上显示的是原文 infinity。放一行 `Infinity-ish` 之类的坏值，仍然整体拒绝。
  5. **U2：去掉只有客户端在拦的词。** contentSafety.ts 开头写着「这里的每条规则服务端都必须也有」。supervisor 拿两份词表对生产函数核过，下面 16 个服务端都放行：去死、私彩、假婚、办签、操你、毒品、垃圾货、妈死、杀马特、操妈、狗东西、sb货、drugs、cash advance、ammo、betting。全部删掉。`fuck you`、`fuck off` 服务端按 fuck 拦，保留。
     - 验收：加一个测试，用迁移链种出来的词表核对：客户端每个词单独成句时，服务端函数也拒绝。这个测试以后能自动发现漂移。客户端匹配英文长词的方式同时改成和 I 同样的确认规则（第 1 项 b），两边用同一组例句断言。`办签证大概要多久`、`我妈死活不同意`、`体操你会选吗`、`CVS drugstore run`、`For example, a desk` 客户端通过。
     - 说明：U 可能先于 I 上线。那时客户端放行、服务端仍拒的句子会显示服务端的理由，和今天别的服务端拒绝一样，可以接受。
  6. **U3：回到首页时停在原来的位置。** index/index.vue onShow :1389–1399 在 50 ms 后写回位置，再过 100 ms 写 0，页面就跳到顶。删掉这段恢复，连同只给它用的状态和定时器；onScroll 记录的位置若没有别的用处也删。前提是 H5 的滚动容器自己会保留位置：先实测，不成立就改成只写回、不再写 0，并记下理由。
     - 验收：Chromium 与 webkit 各一次：滚到中段、打开商品、返回，300 ms 后位置和离开时相差不超过 2 px；从底部标签切走再切回同样；「回到顶部」按钮仍能用，连按两次也能。app/smoke/home-scroll-lifecycle-boundary.test.mjs:19–23 钉着这段恢复的两个定时器和 setTimeout 的个数，只有这几条改成钉新的行为，onShow、onHide、onUnload 的其余断言不改。
  7. **U4：删掉自己的动态，照片也删。** usePlaza.ts:752 deletePost 照 useItems.ts deleteItem 的写法：按 id 和 user_id 删，同一条语句取回 images；没删到就报错；然后用 removeOwnedItemImages 清理，清理失败只上报，不让删除显示为失败。删除前后都要核账号没有切换。版主下架走的是另一条路，不改。
     - 验收：桩返回两张图，断言两个对象都被请求删除；清理失败时 deletePost 仍成功；一行都没删到时报错且列表不变。
  8. **U5：广场评论框也说得清「不确定有没有发出去」。** plaza/index.vue onSubmitComment :2373 起的 catch 不分「没发出去」和「不知道」，再点发送又会被 30 秒重复检查挡下。照话题页 post/index.vue :1213–1290 的做法：结果不明时保留文字和回复对象、显示 plaza.replyFailed，点它先重读，已经在列表里就采用，没有才重发。能抽出两页共用的函数就抽，不要第二份拷贝；community-restricted-account、community-visible-input、community-reply-delete-reread 三个测试从页面源码里切出 onSubmitComment 或 retryReply 来跑，抽了函数就把它加进它们的作用域，已有断言不改。
     - 验收：服务端写入成功但响应丢失 → 点重试后恰好一条、没有「你刚刚说过」；服务端没写入 → 重试后恰好一条；明确拒绝仍显示原因；关掉评论框或换账号后不残留。
  9. **U6：编辑商品时，不再把自己存成功的内容当成别人的修改。** publish/edit.vue :376：响应丢失后再点保存，版本号已变，和载入时的快照不同，就报「在别处被改过」。记下这一页上次发出、结果不明的那份内容；冲突时服务端内容若等于它，就采用新的版本号继续，不报冲突。成功、重新载入、换账号时清掉。第一次已经传上去的照片，第二次保存要复用那些 URL，不重新上传：否则第一次那批既没人引用、也没人清理，还永久占着每人 250 个的名额。
     - 验收：第一次保存写入成功但响应丢失 → 第二次保存成功；真的在别处改过 → 仍报冲突，不覆盖；照片有增减的情形各跑一次，已经在用的照片不许被清理掉，结束后这个人名下也没有既不被引用、又没请求删除的新对象。
  10. **U7：搜索同义词按整词比，并且不再删标点。** utils/index.ts:868 expandSearch：拉丁键按整词匹配（macbook 不触发 book，headphones 不触发 phone，bedroom 不触发 bed；textbook 自己有键），中文键仍按子串，但有更长的键同时命中时不再触发被它包含的短键。useItems.ts:322 与 usePlaza.ts:293 不再删 `.,()`，保留对 % 和 _ 的转义。两处搜索都走 RPC 参数，删标点原本防的是拼接过滤串；先确认没有别处把这个结果拼进 PostgREST 过滤串，有就只在那一处处理。
     - 验收：用真的 expandSearch 断言上面几例和 `书桌`、`desk`、`book`、`mac mini`；`3.5mm jack` 原样传给 RPC；现有 smoke 照跑。
  11. **U8：照片传不上去时说出原因。** 每人每小时 60 张、总数 250 张、总量 250 MB 由触发器拦（20260718230000:1002–1016，SQLSTATE 54000）。uploadImagesWithDims 现在把它当普通失败，悄悄跳过这张照片。按 Storage 服务的公开源码，触发器的原文不会透给客户端，拿到的是 HTTP 500 和 `database error, code: 54000`，所以能认出「到了上限」，分不清是哪一种。认这个码，也认 `storage_boundary:` 开头的原文；认出来就和限制拒绝一样：停下整批、清理已传的、抛出带原因的错误，friendlyErrorMessage 给一句中英文说明，把两种可能都说到（这一小时传得太多，过一小时再试；或照片存储已满，删掉不用的商品或动态可以腾出空间）。这一条不用在本机起 Storage，也不碰 S-1；线上的真实返回没有实测过，写进 FINAL ⑦。
     - 上传方有五处：publish/index.vue、publish/edit.vue、plaza/index.vue、profile/edit.vue、onboarding/index.vue。都要让这个错误经 friendlyErrorMessage 显示；profile/edit.vue:386 现在直接显示 err.message，要改。
     - 验收：桩分别返回 54000 的 500 和原文，H5 与小程序两条上传路径各一例，提示的是说明，不是机器串；头像上传一例；认不出的 500 照旧只跳过那一张；一张没丢时不受影响。
  12. **U9：看不到的动态，分享卡片不再像一条正常动态。** api/share-post.js：id 合法、读取成功但没有行时，标题用「这条动态看不到了 · 玉米地」，描述用一句同义的话，不带图片，twitter:card 用 summary，加 noindex。读取失败时保持今天的通用卡片，所以 readPublicRows 要能分清「没有行」和「没读到」。文案不说「被隐藏」：删除、隐藏、地址写错在这里分不清。商品的分享页若有同样问题，只记下，不改。
     - 验收：_share-boundary.test.mjs 加两例：空结果、读取失败；转义、CSP 与缓存头不变。
  13. **门禁**：照 D-68 第 11 项 a–c。S 只动 SQL、脚本和文档，不跑全量公开 smoke，但跑本地全迁移回放和 L-SQL；U 跑全量公开 smoke。每条分支第一次推送之前由两个互不相干的子任务审 diff、第三个反驳。PR 正文照 D-68 第 11 项 d；S 写明「先合并，再 I、J 上两库」和「叠在 #400 上」，U 写明「合并后受监督的 H5」。
  14. **材料与收尾**：照 D-68 第 12 项。FINAL 第二十三批 ⑦ 收进本批没做的：举报组只显示最新一条、搜索订阅按整串匹配、报价没有幂等键、置顶不要求理由（四条都要迁移，下一批），以及四条等发布负责人定的：哪些日常关键词放开、L3 以上账号的回复要不要一起隐藏、拉黑后对方的回复还显不显示、每人最多同时存 250 张照片的上限。两个 PR 都有 CI 结论之后停下，报告两个 head、两次 CI 的 run id 与每个 job 的结论、I 与 J 的 sha256、没做完的和拿不准的。

- **D-70 第二十四批：连发照片动态、搜索订阅、报价重试、举报组、过时约见、落选买家的提醒六处服务端补漏（迁移 K），以及第三轮排查确认的 15 条客户端与接口修复**（2026-12-23 CT，supervisor 按 D-43 定并写入）
  - **性质**：分支 T 加一个前向迁移和它要用的接口、页面；分支 V 只改客户端与接口、不加迁移。合并、托管库和 H5 发布都不归 OMO。写法、验收方式和不放开的规则照 D-68 抬头与第 11 项、D-69；下面写明不同的，以本条为准。
  - **基准**：代码 main = `3a45256a7bee9d8a6d36073c337bd5664170c3f9`，已含 U（#403）。S = `codex/community-moderation-block-20261223`，head `59a11acac67aeb9209a7cfbd455eb16423aa6c7f`（#402，叠在 #400 上，两个都还没合并）。材料 codex/community-plan-v5 = `e7f32965ac7b1da7efa8907e47ee3a84ae986aeb`。行号指 `59a11aca`（S 的 head，不含 U），开工先自己核；和正文不符时以代码为准，差异记进 STATUS_LOG。
  - **T0** = `2026-12-23T07:40Z`；软截止 = T0 + 48 小时；硬截止 = T0 + 72 小时。
  - **记号**：V = `codex/community-audit-fixes-3-20261223`；T = `codex/community-write-retries-20261223`；K = `<Kts>_write_retries_and_meetup_followups.sql`（时间戳写文件时按 UTC 生成一次，晚于 J）；`$EV` = ~/work/evidence/D70；`$RC`、`$LOCK` 同 D-65。
  - **裁定**
    1. 两条分支、两个草稿 PR，base 都是 main。先做 V，再做 T：V 不等数据库，合并就能发；T 要等 G、H、I、J 依次上完两库。V 从 main 新建。T 从 S 的 head 新建（manifest、README 计数、清单测试与 I、J 叠着写），建好先用 `git merge --no-ff` 并入 main 当时的 head，标题写明叠在 #402 上、在它之后合并。ChatThread.vue、saved-searches/index.vue、admin/index.vue 和两份文案两条分支都会动：各改各的行，不顺手改别处。#400 还没合并，它也改了 detail/index.vue 的标已售那一段，V 只在成功之后加读资格，别重写那段。后来的冲突由 supervisor 并入。
    2. 六处只用一个迁移：它们都只换函数体或新增一个函数，不改表、不改行、不改触发器，两库各跑一次就够。K 的六部分在文件里各成一节，每节开头一句写明修什么。
    3. 沿用现有签名。make_offer、respond_to_offer、respond_to_meetup、process_listing_notification_job、seed_digest_reminders、rl_posts_before_insert 都用 CREATE OR REPLACE，参数、返回类型、属性、权限和已有错误码不变：换签名会让 PostgREST 在新旧两个重载之间选不出来，也会让开着旧页面的人报价失败。除写明的地方外，函数体逐字照抄现行定义。
    4. K 只会让两份冻结 VERIFY 换掉第一个报出的对象（supervisor 在回放的库上逐份跑过），照 D-69 裁定 3 的办法接替，不改那些文件：VERIFY_20261216021530 从通过变成报 rl_posts_before_insert；VERIFY_20261114015420 从报 enforce_chat_block_boundary（J 已接替）变成报 make_offer。VERIFY_20261120122054 和 VERIFY_20261122035253 早已被接替，K 不改变它们报出的对象，不写新的接替行。接替行和 checkRelease 写你自己回放出来的那一个。K 节的复核清单去掉 VERIFY_20261216021530（照 E 节去掉 VERIFY_20261122035253 的做法），它原先核的其余对象由 K 的 VERIFY 接着核，并照它 :348 那一句原样打出 community_member_events_switch|enabled=%，checkRelease 里记为 t。那份文件还是两个开关章节点名要跑的核验，所以 RUNBOOK 的「Member events switch」和「Reply notice switch」各加一句，只加不删：库上应用了 K 之后，凡写到 VERIFY_20261216021530 的地方（包括「can be run again」那一句）改跑 K 的 VERIFY，前者在 K 之后按设计停下。清单测试原有的断言不动，另加一条断言两节都写了 K 的 VERIFY。还有别的冻结 VERIFY 因 K 变红就停下报告。
    5. 冻结：D-69 裁定 4 的全部照旧，另加 I 与 J 的迁移和各自三份 _ops。放开的只有 D-68 裁定 8 那几处，和裁定 4 里两个开关章节各加的一句。
    6. 预算：每条分支 ≤ 4 次代码推送，草稿 PR 各 1 个；材料 ≤ 4 次。软截止先砍第 12 项，再砍第 14 项里没做的小条，最后是第 13、15 项；第 8 至 11 项和 K 不砍。
    7. main、S 因 supervisor 的合并与发布前进时，照 D-69 裁定 6 处理，T 对 S 的关系等同 S 对 R。

  0. **背景**（逐字照录进 STATUS 新节「第二十四批开工背景（D-70 第 0 项，逐字照录）」和 STATUS_LOG）

     D-69 的两个 PR 都已由 supervisor 在号池上复审：#402（I、J）五个方向没有发现，U 是 #403，五个方向提出 3 条、成立 2 条，都已修好（3e62f3ec），已合并。本批的服务端补漏来自前两轮排查和 12-23 的第三轮，都已逐条复核过；第 1、3、5、6 项的现状由 supervisor 在回放了整条迁移链的 PostgreSQL 17 上跑出来过。它们是补漏，不是止血，本批不修存量数据。第三轮排查按七个方向（一笔交易、商品类型、新人、通知、隐私承诺、桌面、无障碍）提出 17 条，全部经第二个子任务复核成立，supervisor 又逐条对过代码；本批把 17 条都收进来，要动数据库的两条在 T，其余在 V。相关函数在 staging 与生产上的 md5 一致：rl_posts_before_insert 9a9c58f8ae22fc7785f85cead870e834、process_listing_notification_job bee8499dcd3ffc8633865737cb26a3d3、make_offer(uuid,numeric,uuid,text) 1bbf7069e0ed4019eea3ee95019abb44、respond_to_offer(uuid,text,uuid,numeric,text) b762965ef122f0458af8f5c51f378dd2、admin_get_report_detail acaae3fedb31e79a867e7a685ad326b5、respond_to_meetup(uuid,text,uuid,text,timestamptz,text) 353c3c3191ed8b96aeb5e3daedfe52da、seed_digest_reminders(integer,integer,integer) 00fd09e3bee950f43b7d85aadb5efb44。发布负责人的授权范围照 D-68 第 0 项第二段：生产库迁移仍逐次问他。

  1. **K 第一节：连发两条只有照片的动态，第二条不再被当成重复（分支 T）。**
     - a. 现状：rl_posts_before_insert（044:73–118）拿归一后的正文和这个人 60 秒内的动态比。只有照片或只附商品的动态正文都存成一个空格，归一后都是空串，所以一分钟内第二条必被拒，提示「刚刚已发过这条」，而一条动态最多 4 张照片，想多发几张的人正好会撞上。
     - b. 改法：归一后的正文是空串时跳过这一项 60 秒检查。每小时 10 条、每天 30 条照旧。不改成比较附带的商品：post_items 在动态写进去之后才插，这个触发器看不到它。同一次提交的重发由客户端传的动态 id 挡住，不靠这一项。
     - c. 验收：同一作者 60 秒内两条不同照片的无字动态都成功；两条只附不同商品的无字动态都成功；两条相同文字的仍报 duplicate_post；只差空白和大小写的两条仍报；第 11 条仍报 rate_limit_posts_hour。前两例在没有 K 的库上必须失败。
  2. **K 第二节：搜索订阅按词匹配（分支 T）。**
     - a. 现状：process_listing_notification_job（20260905212134:40）要求标题加描述里原样出现整串关键词，「ECON 101 textbook」对不上「Textbook for ECON 101」。页面自己举的例子就是这样的词组。
     - b. 改法：关键词按空白拆开，每个词都要作为子串出现在比对文本里，不分先后；没有任何词的关键词不匹配任何商品。比对文本是标题、描述，加上处理那一刻已有的 title_i18n、description_i18n 各语言的值。类型、分类、价格、24 小时一次、互相拉黑、游标和加锁次序一律不变。
     - c. 英文译文通常比通知晚到：api/background-jobs.js 每分钟先处理通知、后翻译。所以 searches 阶段在这件商品还排在 translation_private.listing_jobs 里、并且通知任务建立不到 10 分钟时先不处理，让后面的任务先走；超过 10 分钟就按现有文本比。followers 阶段不等。不许让同一轮的循环空转：选不到能处理的任务就返回 worked=false，和今天没有任务时一样。等待中的任务照旧计入 background_job_status 的 listing_pending 和 listing_oldest_seconds，那个函数不改；docs/admin/BACKGROUND_JOBS.md 的监控段加一句：等译文的 10 分钟以内属于正常，超过才要处理。
     - d. 文案：savedSearch.hint 改成说清规则（标题或描述里要同时出现你写的每个词），中英文各一句。英文商品没有中文译文，中文那句再说明想收到英文商品请用英文词。中文的 savedSearch.keywordPh 里「ECON 101 教材」中英混写，按新规则配不上英文教材，换成「ECON 101 textbook」，另外两个举例保留。
     - e. 验收：`ECON 101 textbook` 命中 `Textbook for ECON 101` 与 `ECON101 used textbook`，不命中只有两个词的商品；`iPhone 13` 命中 `iPhone13 Pro`；关键词里的 `%`、`_`、`\` 按字面比；`desk` 命中译文为 IKEA desk 的「宜家书桌」，译文在第 3 分钟到时只通知一次，一直不到时第 10 分钟后按原文处理完、任务结束；两个排队的任务里前一个在等译文，后一个照常处理；24 小时内第二件命中的商品不再通知。前两例在没有 K 的库上必须失败。
  3. **K 第三节：报价重发不再变成两份（分支 T）。**
     - a. 现状：响应丢了，页面提示「再试一次」，make_offer 又插一行、又发一条通知；还价丢了响应，重试报「这个报价已经处理过」，其实已经发出去了。
     - b. 改法，只改函数体：
       - make_offer 的锁：账号与限制检查之后、读会话之前，先拿一把只有 make_offer 用的事务级咨询锁，键由会话 id 和本人 id 组成，带自己的前缀，写法照 `direct-start:` 那一把。它是这个事务的第一把锁，等它的人手里没有别的锁，所以不会成环。读出会话之后、锁商品之前，再按 id 次序对会话双方的 profiles 行 `FOR KEY SHARE`：注销账号先删 profiles 再级联删商品，只锁商品会和它互相死锁。不要锁会话行：supervisor 在 PostgreSQL 17 上试过，那样会和标已售、删商品、accept、counter 各死锁一次。读商品状态那一句加 `FOR SHARE`，不是 `FOR KEY SHARE`：没有记录买家的标已售用的是 FOR NO KEY UPDATE，KEY SHARE 不等它。这样标已售（两种）、删商品、管理员下架正在进行时，报价等它结束再判断，得到 item_unavailable_for_offer；报价先拿到商品行时，标已售等它提交，再把它一起取消。
       - make_offer 的查重：现有的会话、商品、价格检查都通过之后，查同一会话里我发出的、还在等回复、没过期、10 分钟之内建的、四舍五入后同价、备注相同的报价，有就原样返回，不插行、不通知、不动 last_message_at。10 分钟以后再报同样的价是有意的，照常新建。
       - respond_to_offer：报价已经不是 pending 时，如果它正是这个人刚才那次操作的结果，就返回那个结果，不再写任何东西：accept 对 accepted、decline 对 declined 返回原报价；counter 对 countered 返回以它为 parent、由我发出、同价同备注的那条还价。其余情况照旧报 offer is no longer pending。锁的次序也改成先商品后报价：在现有的 `FOR UPDATE` 锁报价之前，先按 id 次序对报价双方的 profiles 行 `FOR KEY SHARE`，再对这份报价的商品行 `FOR SHARE`，都只在这份报价是发给本人的时候锁；后面的检查一句不改。现行函数先锁报价后碰商品和资料行，和标已售、注销账号都互相死锁，被撤销的是标已售或注销那一方；同一处改动一并消掉。两个函数的次序因此一致：咨询锁、双方资料行、商品、报价。supervisor 实测过的写法随派发消息另给一份，供对照，不是成品，不进仓库。
     - c. 验收：两个连接同时发同样的报价 → 一行、一条通知，两边都拿到同一个 id。死锁要用卡点逼出来，不靠同时发起碰运气：
       - make_offer 在插入之前和之后各停一次，对手依次是两种标已售、删商品、accept、counter、拉黑、同一份报价；另加两例由对手先锁住商品行（两种标已售各一例）。全部没有 40P01；标已售先到时报价被拒，报价先到时标已售之后它是 cancelled，已售商品上不留 pending 的报价。
       - respond_to_offer 的三种操作各和两种标已售对跑，标已售先锁商品、报价先被锁两种次序都要，没有 40P01。
       - 注销账号（删 auth.users，级联删资料、商品、会话）和两个函数对跑，被注销的是买家、是卖家各一遍，两种先后都要：没有 40P01；报价先到时注销等它提交后照常完成，注销先到时报错、不留行（supervisor 实测：make_offer 在卖家被注销时报 item_unavailable_for_offer，买家被注销时报 conversation_unavailable；respond_to_offer 都报 offer_unavailable）。
       - 上面这些之外再跑一段多连接随机压力，0 次 40P01、0 对重复报价。
       - 其余：不同价、不同备注、对方发的、已过期的、11 分钟前的，都照常新建；还价丢响应后重试拿到同一条还价，中途对方已经回了这条还价也一样；对方还价后我再点接受原报价仍被拒；已拉黑、受限制、商品已售时重试照旧报对应的错。同价重发、还价重试、成交到买家的标已售先锁住商品、respond_to_offer 锁住报价之后注销账号四例在没有 K 的库上必须失败。
     - d. 客户端不用改就能受益；核一遍 ChatThread.vue 的 submitOfferSheet、respondOffer 拿到返回的旧行时显示正确，一例桩测试：第一次响应丢失、第二次成功 → 会话里只有一张报价卡、表单关上。
  4. **K 第四节：举报组里每个人的理由都看得到（分支 T，含接口和页面）。**
     - a. 现状：同一目标被多人举报时，队列和详情只显示最新一条的理由与备注，「全部处理」「全部驳回」却会关掉所有人的。SPEC.md 6.11 与流程 5 第 2 步要求显示举报次数与原因分布。
     - b. 新增一个只读函数 admin_list_target_reports(目标类型, 目标 id, 上限)，SECURITY DEFINER、固定 search_path、只给 service_role；返回这个目标的举报：id、举报人昵称、理由、备注、状态、时间，新的在前，上限最多 100，并带总数，超出时页面写明「只显示最近 N 条，共 M 条」。不返回邮箱。api/admin/index.js 加一个读资源，鉴权、限流、参数校验和同文件其他读法一致。
     - c. 举报详情里，同一目标有两条以上举报时，在理由那几行下面列出每条，并在最上面给一行原因分布。读不到这份清单时说明没读到，详情其余部分照常显示，不挡操作。切换到别的举报、换账号后不残留上一份。
     - d. 验收：三人举报同一商品、理由各不相同、其中两条有备注 → 详情里三条都在、分布正确；只有一条时页面和今天一样；非管理员、anon、authenticated 都调不了这个函数；已处理的也列出并标状态。基线上必须看不到前两人的理由。
     - e. 作者历史处置记录是 SPEC 6.11 的另一半，不在本批。
  5. **K 第五节：约见时间早过了，就不能再「接受」（分支 T，含页面）。**
     - a. 现状：约见提议的回复期限是发出后 24 小时，和约见时间无关。早上 8 点约 10 点见，晚上 8 点仍能点接受，双方会收到「约定已确认」的通知和邮件，写着已经过去的时间。
     - b. 改法：respond_to_meetup 的 accept 分支，在查「另有已确认的约见」之前，meet_at 早于现在 2 小时以上就拒绝，用一个新的错误标识；2 小时沿用同一个函数改约时已有的宽限。decline 和 reschedule 不受影响，也不把它标成过期。
     - c. 页面：同一条件下只收起「接受」，写一句「约定的时间已经过了，可以改约」，「婉拒」「改约」照常；服务端的新错误经 friendlyErrorMessage 显示同一句话。不改 meetupExpired，它还管着另外两个按钮。
     - d. 验收：约见时间过了 3 小时、回复期限没过 → 接受被拒、不改行、不发通知，婉拒和改约成功；过了 1 小时 → 能接受；将来的照旧。第一例在没有 K 的库上必须成功接受（反证）。
  6. **K 第六节：已经卖给别人的商品，不再提醒落选的买家来取（分支 T）。**
     - a. 现状：两个买家都约好了见面，卖家在平台上确认卖给其中一个，另一个人第二天仍会收到见面提醒和邮件。
     - b. 改法：seed_digest_reminders 选出约见之后，如果 private.item_deals 里这件商品的成交记录指向另一条会话，就不发提醒，但照现有写法盖上 reminded_at，免得每次都占着扫描名额。成交的那位买家照常提醒；没有成交记录的已售（H 的「没有记录买家」）照常提醒，因为分不清货是不是交给了他。会话、约见的历史一行不改。已经排进队列、还没发出去的那封不追回，记进 FINAL ⑦。
     - c. 验收：两个买家都有明天的已确认约见，卖给 C → B 和卖家不再收到 B 的那条提醒，C 那条双方都收到；B 的约见 reminded_at 已盖、状态不变；同一批里别的约见不受影响。第一例在没有 K 的库上必须红。
  7. **K 的发布材料**：PRECHECK、VERIFY、REGRESSION、RUNBOOK 发布节、manifest 行、README 计数，照 J 节的样子。照 J 节时按裁定 4 去掉一项复核。PRECHECK 核第 0 项里那几个函数的 md5，enforce_chat_block_boundary 是 J 之后的那个。节里写明：在 J 之后；K 上两库之前，T 不能合并。这一条由 supervisor 守：CI 的 RPC 检查只扫 app/src 里的调用，看不到只给 service_role 的 admin_list_target_reports，它在不在、权限对不对由 K 的 VERIFY 证明。
  8. **V1：地址提示说真话（分支 V）。** en.ts:435 写着「Only the approximate street is shown.」，其实手填的地址原样公开，中文没有这句承诺。两种语言都改成同一个意思：这里填的内容会原样公开，只写街道或大致位置，门牌和房间号在聊天里说。不加地址解析，不改已有的行。
     - 验收：发布页和编辑页中英文各看一次；现有文案测试照跑。
  9. **V2：离开消息页之后，不再替用户把新消息标成已读。** 桌面两栏时选中一个会话，再从侧栏切到别的页，消息页只是被隐藏，里面的 ChatThread 还活着，新消息一到就调用 set_conversation_read_state，对方看到「已读」，自己也收不到提示。messages/index.vue 用 onShow、onHide 记页面是否在前，不在前就不挂 ChatThread；选中的会话留着，回来照常打开。
     - 验收：桌面宽度打开会话、切到首页、送一条对方消息 → 没有已读写入、未读数加一、有提示；回到消息页 → 标已读；已排队的已读请求在离开后不再发出；浏览器标签页隐藏、手机宽度的单独会话页、换账号三种情形照旧。基线上第一例必须红。
  10. **V3：第一次打开分享链接的人，看完欢迎页要回到那个链接。** navigationIntent.ts 的欢迎页白名单没有活动详情，社区和话题也不许带参数，所以活动、板块、全部讨论、带回复锚点的话题链接，新访客看完欢迎页都落在二手首页，还说「内容不可用」；登录后的返回同样丢 board、view、comment。照 SPEC 4.4 的地址表放行这几种，参数逐个校验：board 和 view 只认已知值，不认识的按 SPEC 回社区首页；comment 必须是 UUID。站内通知生成的话题链接带的是 reply_at（api/notifications.ts:134–138），也只在话题详情放行，值必须是能解析的 ISO 时间、长度有上限。再把 SPEC 路由表里访客能看的页面逐个过一遍，漏掉的一并放行，逐条列在证据里。活动新建、发布等要登录的页面仍不放行；重复参数、未知参数、编码绕过、跨站地址照旧拒绝。
     - 验收：四种链接，加一条由 notificationDestination 生成的回复链接，在中英文下各走一次「打开 → 欢迎页 → 完成」，落在原来的页面和位置；登录返回各一次。navigation-intent-boundary.test.mjs:324–330 把活动列表、新建活动、活动详情一起断言为对欢迎页无效：活动列表和活动详情改成放行，新建活动仍无效；上面那次逐页核对若证明别的公开页也被写死成拒绝，同样改，逐条列进证据。跨站、目录穿越、编码绕过、重复参数、未知参数、坏 id 的拒绝用例不动。基线上这几种必须红。
  11. **V4：访客写好的回复，登录回来还在。** 话题页不登录也能打字，点「发送」或点某条回复的「回复」时才要求登录；登录成功后账号切换会清空输入框，字就没了，点过的「回复」也不算数（onCommentTap 先要求登录、后记回复对象，访客因此从来没有回复对象）。两个入口都一样：去登录之前，把话题 id、已写的正文（可以为空，不超过现有上限）和回复对象（「回复」入口就是刚点的那条）随这次登录返回一起存成一次性的草稿；回到同一话题后放回输入框和回复对象，不自动发送。
     - 只用现有那套登录返回记录的存储、期限和一次性标识，不另造一套。只交给这次登录得到的账号；取消、过期、换了别的账号或话题就作废。换账号时清空输入框的两处不许放宽。App.vue 取走返回记录后记录就删了，草稿要在那之前交给目标页面。回复对象已经不在时，保留正文、不带回复对象，并让人看得出来。草稿不进网址，不进日志。
     - 广场首页的评论框两个入口是同样的写法（plaza/index.vue onCommentTap），同一套办法一起修；U5 已经动过那里，以合并后的代码为准。广场的评论框是从列表里打开的面板，所以广场的草稿还要带上那条动态的 id：回来后按 id 重新打开它的面板，不在当前列表里就按 id 读一次；那条动态已经看不到时保留正文并说明。
     - 验收：访客写字后点「发送」、写字后点某条回复的「回复」两个入口，各在密码登录、一次模拟的第三方登录重载、要补同意条款或资料的情形下走一遍 → 正文在，后一个入口的回复对象也在，发送前没有任何写入；那条回复已被删时正文仍在；广场的两个入口各走一次密码登录，包括那条动态不在第一页的情形；取消、过期、A 换 B 再换 A、另一个话题 → 不出现；普通登录不受影响。基线上第一例必须红。
  12. **V5：点「发话题」去登录，回来接着发。** 同 V4 的机制，登录返回里加一个「打开发帖面板」的动作，带上当时的板块；从搜索空结果进来的带上标题。回来后走现有的 openComposer，限制检查和草稿恢复照旧。平常登录不打开面板；取消、过期、换账号作废。
     - 验收：从首页、板块、搜索空结果各走一次；普通登录一次作对照。
  13. **V6：未读通知多于 50 条时，也看得全、点得到。** useNotifications.ts:575–589 只取最新 50 行（含已读），未读数却按全部算；51 条同一话题的回复会合成「50 条」，点进去落在第二条，剩下一条永远读不到、角标清不掉。改成：第一页照旧；这一页里的未读行数少于总未读数时，才继续分页把未读取全（每页有上限，总数封顶 1000，封顶时页面仍能「全部已读」），按 id 去重、排好序后一次装上；每一页都沿用现有的账号、请求序号和变更保护，任何一页失败就算这次失败，不装半份。fetchNotifications 还被实时到达后的核对、订阅就绪、个人页、全部已读之后调用：分页读取途中来了新通知或标了已读，不许整次从头再读、读满三次就算失败，只补读受影响的部分；在途时再来的核对合并成一次。不改通知怎么产生，也不改分组规则。
     - 验收：51 条同话题未读 → 合成 51 条、落在最早一条、读完重载后角标为 0；第二页失败时保留旧列表；600 条未读、读取途中到达 3 条实时通知 → 列表和角标一致，没有 notification_reconcile_failed；未读不超过一页时请求数和今天一样；读取途中换账号不串。基线上第一例必须红。
  14. **V7：九处小修，每处一个先红后绿的用例。**
     - a. detail/index.vue：在商品页确认卖给某个买家之后，不用重开页面就出现「评价对方」。有没有资格只听服务端的，资格为否时不出现；资格读失败不能让标已售显示成失败。
     - b. saved-searches/index.vue:45：最高价是 0 的订阅要显示「$0」，两头都没填才不显示。
     - c. publish/index.vue 与 edit.vue：窄窗口里聚焦输入框、再把窗口拉宽，发布或保存按钮要回来：是否收起按当前宽度判断，不在聚焦那一刻定死。手机上失焦后的缓冲、小程序的行为不变。
     - d. saved-searches/index.vue:498：新建订阅的面板加最大高度，内容自己滚动，「保存」始终看得见；1280×320 与 390×844 各一例。
     - e. AppSidebar.vue：只有静音会话有未读时，和手机底栏一样显示一个点，读屏名称也一样；数字角标和提示不变。
     - f. ChatThread.vue:2708：「重试」的字色改用 --ink-inverse，深色下现在只有 2.88:1；把这个状态放进现有的对比度检查。
     - g. api/notification-digest.js bodyText：未读消息那句中英合写的正文按收件人的语言只出一种，英文分单复数；没选语言的保持双语；别的正文原样。
     - h. api/share.js：租房和拼车的分享卡补上单位（每月、每周、总价、每人），和 app 里 utils/index.ts:998 的写法一致。items_visible 里没有 listing_details，不改视图：先照旧读 items_visible，读到且是这两类时，再用同一个匿名身份按 id 读 items 的 listing_details（匿名有这一列的读权限）；第二次读失败就照今天的样子出卡片。免费、面议、没有明细的老商品不变。
     - i. admin/index.vue togglePin：置顶失败时提示「没有改成功」，不再提示「加载失败」。
  15. **V8：三个弹层锁住键盘焦点。** plaza 的评论框、ChatThread 的报价与约见面板、商品页的评价面板用模板上的 @keydown 处理 Tab。uni 在 H5 上给的事件里 currentTarget 是一个普通对象，没有 querySelectorAll，也没有 shiftKey，所以广场那个什么都不做，另外两个直接抛错，焦点跑到弹层后面。改用仓库已有的 useDomKeydown，和发帖面板、筛选面板同一写法，模板上的监听去掉。再查一遍所有模板 @keydown：用到 shiftKey 或 currentTarget 上 DOM 方法的，是弹层就一并改用 useDomKeydown；不是弹层的（Shift+F10 菜单、页签的方向键）逐条列进 FINAL 第二十四批 ⑦，本批不改。
     - 验收：真实 H5 构建里，四个弹层各测：从最后一个控件按 Tab 回到第一个，从第一个按 Shift+Tab 到最后一个，Esc 关闭并把焦点还给打开它的按钮，控制台没有错误。基线上必须红。
  16. **门禁**：照 D-69 第 13 项。V 跑全量公开 smoke；T 跑本地全迁移回放、L-SQL，加上管理台、会话、搜索订阅三组 smoke。V 的 PR 写明「合并后受监督的 H5」，T 写明「先 G、H、I、J，再 K 上两库，再合并」。
  17. **材料与收尾**：照 D-68 第 12 项。FINAL 第二十四批 ⑦ 收进本批没做的：置顶不要求理由（要重发 600 多行的 admin_execute_mutation 最内层，只有所有者能用，这批不冒这个险）、已排队的见面提醒不追回、翻译失败六次后的重试、中文关键词对只有英文的商品不会命中（没有中译），以及 D-69 ⑦ 里仍等发布负责人定的四条。两个 PR 都有 CI 结论之后停下，报告两个 head、两次 CI 的 run id 与每个 job 的结论、K 的 sha256、没做完的和拿不准的。
- **D-71 第二十五批：动态译文只由服务端写（迁移 L），报价、约见、昵称、译文、邮件和举报六处服务端补漏（迁移 N），以及第四轮排查确认的客户端与接口修复**（2026-12-23 CT，supervisor 按 D-43 定并写入）
  - **性质**：分支 P 和 M 各加一个前向迁移和它要用的页面、接口；分支 W 只改客户端与接口、不加迁移。合并、托管库和 H5 发布都不归 OMO。写法、验收方式和不放开的规则照 D-68 抬头与第 11 项、D-69、D-70；下面写明不同的，以本条为准。
  - **基准**：代码 main = `b8b804f5077f027de07b2ba64c774f6164d02d2e`，已含 K（#405）和 V（#404）。材料 codex/community-plan-v5 = `e56c5942570a075deac5631b37c1d65b557210fc`。P、M 的行号指 `798fdf93`（#405 合并时的 main），W 的行号指 `b8b804f5`（#404 合并时的 main），开工先自己核；和正文不符时以代码为准，差异记进 STATUS_LOG。
  - **T0** = `2026-12-23T17:15:00Z`；软截止 = T0 + 48 小时；硬截止 = T0 + 72 小时。
  - **记号**：P = `codex/community-post-translation-20261223`；W = `codex/community-audit-fixes-4-20261223`；M = `codex/community-write-limits-20261223`；L = `<Lts>_post_translation_server_owned.sql`；M 的迁移写作 N = `<Nts>_write_limits_and_moderation.sql`（时间戳写文件时按 UTC 各生成一次，L 晚于 K，N 晚于 L）；`$EV` = ~/work/evidence/D71；`$RC`、`$LOCK` 同 D-65。
  - **裁定**
    1. 三条分支、三个草稿 PR，base 都是 main，依次做 P、W、M。P 最小，先推先出 PR，不等别的。P 和 W 都从 main 新建。M 从 P 的 head 新建，标题写明叠在 P 的 PR 上、在它之后合并。P 和 W 都会动 plaza/index.vue、usePlaza.ts，W 和 M 都会动 ChatThread.vue、admin/index.vue 和两份文案：各改各的行，不顺手改别处；后来的冲突由 supervisor 并入。
    2. 公开文字（本条正文、PR、提交说明、STATUS、FINAL、RUNBOOK、代码注释）只写「译文由服务端写」「报价有上限」这类目标，不写今天的代码能被怎样利用，也不写复现步骤。反证用例照写（每条拒绝都要先在没有这个迁移的库上跑一遍），用例名用中性说法，正文不再逐条提醒。
    3. L 和 N 都不改表、不改行、不加索引。签名、参数、返回类型、属性、权限和已有错误码不变，除写明的地方外函数体逐字照抄现行定义：make_offer、respond_to_offer、respond_to_meetup 的现行定义在 K，propose_meetup、reschedule_accepted_meetup 在 20261114015420，enforce_public_write_payload_boundary、finish_listing_translation 在 20261216144317，capture_report_target_snapshot 在 20261112120000，handle_new_user 在 20260717092804，第 5 项要对齐的 release_notification_email_delivery 在 20260718270000。N 的 PRECHECK 除第 0 项的 md5 外，另核 L 留下的触发器函数和列权限，L 没上就报 missing_l。
    4. L、N 会让哪几份冻结 VERIFY 换掉第一个报出的对象，由你在回放的库上逐份跑出来，照 D-69 裁定 3 和 D-70 裁定 4 的办法写接替行，不改那些文件；supervisor 复审时另跑一遍核对。supervisor 在回放到 K 的库上先试过，供你核对：L 上库后，VERIFY_20261112120000 由绿变红（对象是 posts 的列权限），K 的 VERIFY 由绿变红（先报 posts 的触发器清单，后面一节的列权限也会红），VERIFY_20261216144317 由绿变红（对象是 posts 的触发器清单）；N 改 enforce_public_write_payload_boundary 之后它报出的对象换成这个函数体；N 改 make_offer 后，K 的 VERIFY 第一个报出的对象换成 make_offer，VERIFY_20261114015420 仍是 make_offer、只是 md5 变了。要在 PostgreSQL 17 上跑，PGlite 上 K 的 VERIFY 本来就红；以你跑出来的为准。被接替的那份原先核的其余对象，由 L 或 N 的 VERIFY 接着核。冻结的 REGRESSION_20261114015420 在 L 之后有 30 条由绿变红，都是 `B14-post-i18n` 在 30 种账号状态下各一条，这是预期：文件不改，L 节写一行说明，门禁里除这 30 条外其余 3360 条必须全过，L 的 REGRESSION 接着核作者自己、别人、匿名和受限账号改这一列都被拒。L 的 VERIFY 接着核的对象里有 N 要换的五个函数体，所以 N 上库后它也会换掉第一个报出的对象：照同样的办法在 N 的 RUNBOOK 节写接替行，由 N 的 VERIFY 接着核其余对象，M 上不改 L 的 _ops。别的冻结 REGRESSION 或测试因 L、N 变红，仍照 D-69 裁定 3 停下报告。两个开关章节点名要跑的 VERIFY 若因此变红，照 D-70 裁定 4 只加一句，不删旧文。
    5. 冻结：D-70 裁定 5 的全部照旧，另加 K 的迁移和它的三份 _ops。
    6. 预算：每条分支 ≤ 4 次代码推送，草稿 PR 各 1 个；材料 ≤ 4 次。软截止先砍第 14 项，再砍第 13 项里没做的小条，再是第 6 项；第 1 至 4 项和第 8、9 项不砍。
    7. main 因 supervisor 的合并与发布前进时，照 D-69 裁定 6 处理；M 对 P 的关系等同那里 S 对 R：上游有新提交就用 `git merge --no-ff` 并入，再核 L、它的三份 _ops、manifest 行和 FROZEN 项逐字节相同。

  0. **背景**（逐字照录进 STATUS 新节「第二十五批开工背景（D-71 第 0 项，逐字照录）」和 STATUS_LOG）

     D-70 的两个 PR 都已由 supervisor 在号池上复审：#405（K）没有发现，已合并；#404 提出的几条已改，已合并，最后几条小的收进第 13 项 g。G、H、I、J、K 都已上两库。本批来自 2026-12-23 的第四轮排查，按七个方向（卖家与评价、内容多了以后、时间、滥用、外部预览、多设备、运维告警）提出 18 条，由第二个子任务逐条复核，15 条成立，supervisor 又对过代码；另外收进 FINAL 第二十四批 ⑦ 里的第 9、12、13、14、15 条。本批不修存量数据。下面几个函数在 staging 与生产上的 md5(prosrc) 一致：enforce_public_write_payload_boundary 69c9510d4a9a8d0d4ec7f90d549b9e7a、propose_meetup（5 个参数）f12395a1a79372db206037846e552d84、reschedule_accepted_meetup（5 个参数）9dc04ae646fe8daeb64fc82c5100f550、finish_listing_translation fc9a21ef09f6d6bbaa292d72a79a3ddd、release_notification_email_delivery bd4699084b7f287436eeae97e9e29a7e、capture_report_target_snapshot 299b759951355b171870963af375c3f8、handle_new_user 682952153ab8cf2f8bc4a3b72da23177；K 之后 make_offer（4 个参数）c8aac4363588760326680d528cb6fc33、respond_to_offer（5 个参数）09ba7920ed5fa6d9900e7e0c8b66f2ce、respond_to_meetup（6 个参数）e57f36342fa8fdb810c5b9ec6c3b9b09。线上另有旧参数个数的重载，成员已无执行权限，本批不动它们。

  1. **L：动态正文的译文只由服务端写（分支 P）。**
     - a. 目标：posts.content_i18n 归服务端管。作者发布时只带原文的原样拷贝，此后只有服务端的翻译任务写它。
     - b. 改法：收回 authenticated 对 posts.content_i18n 的列级 UPDATE；成员新建动态时 content_i18n 只能为空，或者每个值都和 content 逐字相同，否则用一个新的 public_write_boundary 标识拒绝。INSERT 的列权限不收。这条检查写成 posts 上单独一个 BEFORE INSERT 触发器，名字按字母排在 aa_restricted_account_write 之后，受限账号先看到受限；不动 enforce_public_write_payload_boundary，它留给 N 第 7 项改。
     - c. 客户端：删掉发布后补译文的那一段（plaza/index.vue:2048–2056 附近）、usePlaza 的 updatePostI18n 和它的导出，以及 REGRESSION、测试和注释里只为它写的部分（冻结文件除外）。中文动态的英文由后台任务写；英文动态给中文读者看时走现有的即看即译。已经打开的旧页面在 L 上库之后仍会试着补译文，被拒时它只写一条控制台警告，不影响已发布的动态：写一例证明。
     - d. 顺序：L 在 K 之后上库，PRECHECK 要核出 K 已上，没上就报 missing_k（照 K 节 precheck_missing_j 的做法）。L 不依赖客户端改动，客户端改动也不依赖 L：RUNBOOK 节里写明，L 可以先上两库、再合并。
     - e. 验收：成员建动态带 `{zh: 原文}`、不带 content_i18n（NULL）都成功，`{}` 照旧以 post_content_i18n_language_count 被拒；带和原文不同的值被拒、不留行；作者自己、别人、匿名对 content_i18n 的 UPDATE 都报 42501；后台任务照样写进英文，写完原文那一语种不变；活动自动建的讨论话题、成员活动、官方活动三条建话题的路照旧成功；只有照片的动态（正文存成一个空格）照旧。页面上：发一条中文动态、一条英文动态，中英文界面各看一次，正文都对。
  2. **N 第一节：报价有上限（分支 M）。**
     - a. 目标：消息、商品、动态、评论、举报、关注都有数量或频率上限，报价也要有。
     - b. 改法：查重之后、插入之前，两条：同一会话里我发出的、还在等回复、没过期的报价已有 3 条 → 拒绝；最近一小时我一共发出 30 条新报价（不算还价）→ 拒绝。各用一个新的错误标识。沿用 K 那把会话加本人的咨询锁，不另加锁。respond_to_offer 的还价要先有对方的报价，不设上限。
     - c. 页面：报价面板显示说清原因的一句话（这段对话里已有 3 个报价在等回复；报价太频繁），填的内容留着；文案进 friendlyErrorMessage，中英文各一句。
     - d. 验收：第 4 条被拒、不插行、不通知、不动 last_message_at；此时同价重发仍原样返回旧的那条；其中一条被答复或过期后又能发；对方的报价不占我的名额；第 31 条被拒，第 30 条成功；两个连接同时发第 3、第 4 条，最多留 3 条。
  3. **N 第二节：报价备注、约见地点和备注，和聊天文字用同一套关键词检查（分支 M）。**
     - a. 目标：报价备注、约见地点和约见备注同样显示给对方，标准和聊天文字一致：服务端过 private.assert_moderated_text。
     - b. 改法：在 make_offer、respond_to_offer 的 counter、propose_meetup、respond_to_meetup 的 reschedule、reschedule_accepted_meetup 里，参数检查之后、任何写入之前，对这几个字段各调一次 assert_moderated_text，字段名用 offer_note、meetup_spot、meetup_note；空的跳过。客户端在 useOffers、useMeetups 发请求之前用 checkContent 先查一遍，传 allowLinks: true：只取和 content_moderation_check 对应的关键词那一层，不加服务端没有的链接或长度规则（地图链接正是约见时常贴的）。说法和聊天文字被拒时一致，填的内容留着。
     - c. 验收：五个入口各用一个必拦的词试一次 → 被拒、报价或约见的状态一行不变、没有通知；手机号、微信号照旧能写（联系方式是放开的）；一条 Google 地图分享链接当地点，两端都放行；把客户端校园地点表里的全部名称和 20 个常见写法（Grainger 二楼、ISR 门口、County Market 停车场这类）逐个当地点试一遍，全部通过，有拦住的列出来报给 supervisor，不自己改词表。
  4. **N 第三节：只有标题或只有描述要翻的商品，也存得下英文（分支 M）。**
     - a. 现状：finish_listing_translation 对不需要翻的那个字段也写回 `{}`（原来为空时），写入边界要求映射至少一种语言，整次写入被拒，任务记 invalid_translation，重试六次都一样。只写了标题、没写描述的中文商品，和标题映射为空的旧商品，因此永远拿不到服务端的英文。
     - b. 改法：只写这次真的要翻的字段，另一个保持原值（空就还是空）。
     - c. 验收：中文标题、空描述 → 存下英文标题，描述的映射仍为空，任务删除；英文标题、中文描述、标题映射为空 → 存下英文描述，标题映射仍为空；两个都要翻的照旧；迟到的结果仍不覆盖改过的商品。前两例在没有 N 的库上必须红。
  5. **N 第四节：邮件服务明确拒收的约见邮件，交给每日摘要补发（分支 M）。**
     - a. 现状：约见邮件只在操作的当下发一次。发送一开始，这一行就归「即时」这条路，之后不管什么原因失败，每日摘要都不能再接手，客户端又不看结果，所以对方收不到这封邮件，运维也没有告警。api/meetup-notify.js、useMeetups.ts 的注释和 RUNBOOK 都写着「摘要会兜底」，和代码不符。
     - b. 改法：
       - 路由里，限流（429）、5xx 和超时，用同一个幂等键再试一次。两次发信共用现有的 RESEND_TIMEOUT_MS（8 秒）：第二次只用第一次剩下的时间，剩下不到 2 秒就不重试。
       - 新增一个只给 service_role 的函数：把这次认领的行放回公共池（清掉类型、键、尝试时间和租约），校验和 release_notification_email_delivery 一致。只有这次请求里的每一次发送都被明确拒收（4xx，含 429，不含 408、409）才调用。只要有一次是 5xx、超时或断线，就分不清有没有发出去：不论重试的结果是什么，都照旧归即时这条路，不冒发两遍的险。现有函数一个不改。
       - 最后仍失败时报一次 Sentry，标题固定，失败代码只放 extra，不带收件人、正文和会话 id。
       - 改正上面三处说法：哪种失败由摘要兜底，哪种不会。
     - c. 验收：429 后重试成功 → 只发一封、标记已发；两次 429 → 行回到公共池，当晚摘要能认领并发出；超时两次、先超时再 429，两例都是行不回池，摘要不认领，有一条告警；400 不重试、直接回池；409 照旧。并发两个请求只有一个能认领。REGRESSION_20260718_claimed_notification_email_delivery.sql 是冻结文件，不改，它的断言照旧成立。
  6. **N 第五节：举报商品时，把读者看到的译文一起留证（分支 M，含管理台）。**
     - a. 目标：举报快照和管理台要留下举报那一刻的各语种文字，审核时和读者看的是同一份。
     - b. 改法：capture_report_target_snapshot 的 item 分支加上 title_i18n、description_i18n 两个键，别的分支和别的键不动；商品举报的详情另显示快照里的标题和描述，作为举报那一刻的原文；某个语种的文字和快照里的原文不同时，在它下面标明语种列出来，只和快照比，不和商品现在的文字比。旧举报没有这两个新键，就只显示快照里的原文。admin_get_report_detail 不改；接口从 reports.target_snapshot 另读，鉴权、限流、字段白名单和同文件其他读法一致。快照没有大小限制，两个映射照 items 的写入边界原样存。
     - c. 除第 4 项外，本批不动商品译文的写入。
     - d. 验收：带双语文字的商品被举报后作者改了商品 → 详情里仍是举报那一刻的两种文字，原文那一行也是旧标题，旧标题不会被当成译文再列一遍；没有映射的商品、动态、评论、消息、用户五种举报的快照逐键不变；非管理员读不到。
  7. **N 第六节：几个容易被当成站务的昵称留给站务（分支 M）。**
     - a. 目标：普通账号不用看起来像站务的名字。
     - b. 名单（比对前先过库里现有的 content_moderation_normalize，再在名单函数里去掉所有不是字母、数字、汉字的字符；先去掉变音符号（NFD 后删组合附加符号），再在昵称里拉丁字母和西里尔、希腊字母混用时把常见的同形字母折成拉丁字母，把 0 当 o、1 和 l 当 i，名单一侧同样折叠后再比；中文词连同繁体写法 站務、管理員 一起列进名单；客户端用同一规则和同一张表）：昵称里含有 站务、官方、管理员、客服、caaci、cornfieldteam、cornfieldofficial、illinimarket 的；或整个昵称就是 玉米地、cornfield、admin、administrator、moderator、official、support、staff 的。名单写在一个函数里，以后改名单只换这一个函数。
     - c. 改法：profiles 分支里，新建资料、或昵称有变化时检查，用新标识 nickname_reserved 拒绝。只有请求里完全没有声明（`auth.jwt()->>'role'` 为空）的直接 SQL 不受限，官方账号的名字由所有者这样设，RUNBOOK 写一句怎么设，不写账号；authenticated 和 service_role 的请求都要查，不要照 enforce_restricted_account_write 那样把 auth.uid() 为空一律放过。注册走 GoTrue，请求里也没有声明，所以由 handle_new_user 自己挡：它的昵称预检在 content_moderation_check 之外再调同一个名单函数，命中就用现有的默认名，函数别处不动。微信首次登录的名字也走这条路；api/auth/wechat-login.js 另有一处用服务端身份把身份绑定和昵称放在同一次写里，要改成昵称被拒（nickname_reserved）时只绑身份、照常登录。已有的昵称不动，它们改别的资料不受影响。
     - d. 客户端：useAuth.ts 改昵称前、onboarding/index.vue 调 mark_onboarded 前，用同一份名单先查；nickname_reserved 进 friendlyErrorMessage，提示「这个名字留给站务使用，请换一个」，英文同义，填的内容留着。两份名单由一个测试对齐。
     - e. 验收：名单每一条和六种变形（夹空格、全角、大小写、繁体、首尾或中间夹标点如 `admin!`、`站·务`、同形或形近字母如 `Ádmin`、`ӓdmin`（首字母是西里尔字母）、`SUPP0RT`）改名和引导页填写都被拒，用服务端身份改也被拒，没有请求声明的直接 SQL 能设；注册、微信首次登录带这些名字 → 登录成功、昵称是默认名；CornfieldKid、Adminton、玉米地的猫 能用；昵称在名单上的旧账号改签名成功、改成名单上另一个名字被拒。
  8. **W1：回复超过 100 条的话题，更早的也看得到（分支 W）。**
     - a. 现状：fetchComments 只取最新 100 条（usePlaza.ts:945–958），页头写的是总数，没有办法看更早的；通知链接指向更早的回复时，提示「可能已被删除」，其实还在。话题页和广场面板都是这样。
     - b. 改法：加一个按 (created_at, id) 向前翻的读取，每次 100 条，合并后按 id 去重、重排、重算回复归属和点赞。最上面一行「查看更早的回复」，只在上一次读满时出现；「没有更多了」只在读到头之后出现。?comment= 指向的回复不在已读的范围里时，先按 id 读它，在就往前翻到它为止（最多 10 页），翻到了再定位；?reply_at= 往前翻到那个时间之前为止。真的读不到时才说「没找到」，不再说可能被删。V 加的两处「登录回来的草稿，回复对象不在了」（post/index.vue 和 plaza/index.vue 里提示 plaza.replyTargetGone 的地方）同样先按 id 读、往前翻到它，真读不到才提示。翻页不复用 loadingComments，平常翻页时发送不被锁；只有为找回登录前的回复对象而往前翻时，发送照旧等到翻到它、或者确定读不到为止（两个页面的 replyTargetPending 把这段算进去）。首屏请求数和今天一样。现有的账号、请求序号、拉黑过滤、删除后重读的保护都要盖住翻页。删除后的重读和 findFailedReply 的重读（两个页面各一处）只换掉它读到的那一段，更早、已经翻出来的回复保留；被删的那条留下的子回复照服务端的结果更新。
     - c. 验收：250 条回复 → 三页读全、顺序对、没有重复，父回复在更早一页时先显示、翻到后归位；链接指向第 5 条 → 落在那一条；登录前正在回复第 5 条 → 登录回来回复对象仍是它，还没翻到时点发送不会发出去；已删的那条 → 「没找到」；翻页途中换账号、删回复、来新回复不串不丢；翻到第三页后删掉一条父回复，或发送没有回音后找回那条回复，已翻出的页都还在；翻页失败可以重试、已显示的不消失。100 条以内的话题请求数不变。基线上前两例必须红。
  9. **W2：聊天超过 200 条，更早的也看得到（分支 W）。**
     - a. 现状：fetchMessages 只取最新 200 条（useMessages.ts:424–470），代码注释就写着以后再加「加载更早」。成交前谈好的价钱、地点都可能在更早的部分。
     - b. 改法：同第 8 项的读法，每次 200 条。滚到顶部附近或点最上面一行时读，读完后眼前那条消息位置不动。报价和约见今天是整段会话全部读回的：比已读最早一条消息还早的卡片，已经结束的（被拒、过期、还过价、商品售出时随之取消、改过期、时间已过的约见，以及商品已售出或下架后的已接受报价）先不显示，读到那一段再按时间出现；还能操作的照常显示，放在最上面并标出日期：等回复的报价和约见、已确认且没到时间的约见、商品还在售或已预留时的已接受报价，因为接受、拒绝、改时间、确认售出要在卡片上点。没有更早的消息时全部按时间显示。插进来的旧消息不让读屏软件逐条念出来。不改已读、未读、实时到达和发送中的处理。
     - c. 验收：450 条 → 三页读全、无重复，翻页前后视口里第一条消息的位置差不超过 8 像素；翻页途中到达新消息、切到别的会话、换账号各一例；最早一页里有一个下周的已确认约见 → 不翻页也看得到、改得了时间；200 条以内没有多余请求，也没有那一行。基线上第一例必须红。小程序端用同一段代码，构建通过即可，注明没有真机验证。
  10. **W3：已经出发的拼车、已经到期的租房，不再当成在架的来推（分支 W）。**
     - a. 现状：拼车可以选过去的日期发布；出发时间过了仍排在首页，看不出来。
     - b. 改法，只在客户端：新发布的拼车，日期从今天起可选，出发时刻已过就不让发；编辑时只在改了出发时间时查，改别的字段不挡。这条检查不要放进 listingDetailsError：readListingDetails 也用它，过期的拼车仍要读得出明细。首页和分类的普通列表不列出发日期早于今天的拼车、结束日期早于今天的租房；选了日期筛选、看某个卖家、看自己的商品时不滤。直接查表的那条路把条件写进查询，没有明细的商品照常列出，游标仍取查询返回的最后一行；走 browse_listing_ids 的那条路（推荐排序，或账号有拉黑、隐藏）不改函数，过期的和隐藏的一起滤。今天只有推荐排序会在滤空时接着取，函数的调用也在 do-while 外面：改成各种排序滤空一页都接着往下取；按最新排序时，游标改取函数返回的最后一个 id（它的 created_at 用随后读回的那一行），不再取滤后的最后一行；那一行读不回来（这期间售出或下架）时，用这一批最后一个读回来的行，重读的按 id 去重，不传只有 id、没有时间的游标；价格和热门排序不用游标，照推荐排序的 discoveryOffset 那样在同一组筛选里记累计的 offset，接着取的那几批也算进去；「没有更多」按函数返回的 id 个数算。其余看得到的地方（列表里今天已经出发的、搜索结果、详情、收藏、卖家页、自己的商品）标一行「已过出发时间」或「租期已结束」。日期一律按校园时间算。没有明细的老商品不变。搜索函数不改，记进 ⑦。
     - c. 验收：今天早些时候出发的拼车仍在列表里但有标记；昨天的不在普通列表、搜得到、有标记；编辑一条过期拼车的标题成功，把它改到另一个过去的时间被拒；直查、账号有拉黑按最新、账号有拉黑按价格从低到高，三种各一例：连着一整页都是过期拼车时，页面接着显示后面的商品，不停在空白处；翻页不漏、不重、能到底；设备在上海时区时结果一样。
  11. **W4：评价看得全、数得对（分支 W）。**
     - a. 现状：「查看全部 N 条评价」跳到卖家页，那里没有评价；商品页的条数和平均分按取回的最多 50 条算；标题写「卖家评价」，其实也含这个人当买家时收到的。
     - b. 改法：点「查看全部」就地展开，读满再翻；条数和平均分用资料里的 rating_count、avg_rating，和卖家页一致；标题改成中性的「评价 / Reviews」。
     - c. 验收：60 条评价 → 显示 60、平均分和卖家页相同，能看到最后一条；6 条以内没有按钮；读第二页失败可以重试。
  12. **W5：两处运维告警（分支 W）。** api/moderate.js：内容检查服务不可用要报警。上游非 2xx、返回内容不成形、超时或网络失败，以及限流计数器不可用，都报 Sentry，标题同一个常量，状态码或原因只放 extra，不带用户文字。edge 上没有 waitUntil：只在这些失败分支里 await reportToSentry，不要不等它就返回；每个失败分支的报警最多等到请求开始后约 3 秒（剩下不到就不等），让回应赶在客户端 3.5 秒的期限之前发出，免得客户端重发、报两次；计数器自己超时那一支本来就晚过 3.5 秒，照旧报，不另处理；不加去重。api/notification-digest.js:1022 的标题里带失败数，每天变成一个新问题：改成常量，数字进 extra。约见邮件那一处在第 5 项。
     - 验收：各种失败各一例（含计数器不可用；上游超时、上游在 2.4 秒时回 5xx 两例，回应都在 3.5 秒内到、各只报一次），标题恒定，extra 里没有正文、邮箱、令牌；正常响应不报。
  13. **W6：小修（分支 W）。** 每处一个先红后绿的用例；c 和 g 的注释那条只改文案和注释，不加逐字比对的测试，c 中英文界面各看一次。
     - a. seller/index.vue:473：资料已经不存在时说「这个账号已注销或不存在」，不给「重试」；别的失败照旧。
     - b. ChatThread.vue:2160：昨天按日历日算，不用减 24 小时（改夏令时后的第二天会算错）。
     - c. en.ts:589、:624：「Expires in 24h」改成「Valid for 24 hours」，和中文一样是规则，不是倒计时。
     - d. CommunityHeader.vue：只有静音会话有未读时也显示一个点，读屏名称同步（和 D-70 第 14 项 e 同一规则）。
     - e. 管理台横幅的上传图片、保存、启用、删除失败时，说「没有改成功」（已有的 admin.toastUpdateFailed），不说「加载失败」。
     - f. 话题页取回的草稿没有输入框可放时（话题不存在、已锁定、拉黑、账号受限），给一个可以复制正文的提示，和广场面板的做法一致。
     - g. #404 复审留下的几条：useNotifications.ts 的共用读取接上一次重核时，把重读次数清零，让后来加入的页面也有完整的次数；通知页上新到的通知指向已经查过的话题时，重查那一个话题，免得已删或改名的还显示旧标题；chat-realtime-handshake.test.mjs 里两处注释还说批量删除会打开持续核对，改成只有「全部已读」会；通知页查询失败的两条路径补上单测（第二十四批 ⑦ 第 22 条）。
  14. **W7：非弹层的键盘操作（分支 W）。** FINAL 第二十四批 ⑦ 第 14 条列的 31 处模板 @keydown（$EV 之外的清单在 ~/work/evidence/D70/V8/non-overlay-keydown.md）：Shift+F10 菜单、广场回复的 Shift+Enter、方向键列表、管理台日期。先在打出的 H5 包上逐处证明哪些真的不工作，只改不工作的，办法和 D-70 第 15 项一样；聊天消息的操作菜单补上键盘入口。
     - 验收：每一类至少一例在打出的包上先红后绿；没坏的列成清单，不改。
  15. **门禁**：照 D-70 第 16 项。W 跑全量公开 smoke；P、M 跑本地全迁移回放、L-SQL，P 加广场与活动两组 smoke，M 加会话、管理台、个人资料、登录四组。N 的死锁对跑沿用 K 的那一套（换成 N 的函数体再跑一遍），加上第 2 项 d 的并发一例。L、N 的发布材料各一套：PRECHECK（核第 0 项列的 md5）、VERIFY、REGRESSION、RUNBOOK 节、manifest 行、README 计数，照 K 节的样子。P 的 PR 写明「L 可以先上两库、再合并；合并后受监督的 H5」，W 写「合并后受监督的 H5」，M 写「L 之后 N 上两库；N 上两库、P 合并之后再合并；合并后受监督的 H5」，RUNBOOK 的 N 节照同一句写。
  16. **材料与收尾**：照 D-70 第 17 项，写 FINAL 第二十五批。⑦ 收进本批没做的：搜索结果里过期的拼车只标记不隐藏、评价不分买卖角色，以及第二十四批 ⑦ 里本批没做的各条（第 1 至 8、10、11、16 至 21 条；第 22 条在第 13 项 g），照原编号写明去向，其中 ⑦3、⑦5 至 ⑦8 仍等发布负责人定。三个 PR 都有 CI 结论之后停下，报告三个 head、三次 CI 的 run id 与每个 job 的结论、L 和 N 的 sha256、没做完的和拿不准的。
- **D-72 第二十六批：春季开学前新人最先碰到的几处，从打开分享链接到发第一帖；邮件提醒开关（迁移 O）**（2026-12-24 CT，supervisor 按 D-43 定并写入）：发布负责人同日定：未登录入口按钮「用校园邮箱加入」改为「加入 / Join」；「新来先看」最多 5 篇，其他官方帖只在首页官方帖合计不满 3 条时补到 3 条；补位按钮改为「发话题 › / New topic ›」，手机首页二手一节的标题改为「二手 / Market」；老商品由志愿者人工询问卖家，不写代码；官方账号改用负责人自己的站内账号，昵称和头像照旧，协会公用邮箱的账号注册后可以并列（取代 D-13 和 SPEC 的旧设定，第 6 项 e），官方帖正文里的官网地址能点开（第 6 项 f），只有逐条标了「官方」的帖子算官方帖。supervisor 同日定：话题页和每条回复有能点的举报入口（第 9 项 g）；登录页「注册」tab 的说明改为「不用校园邮箱也能注册；用 @illinois.edu 邮箱还能获得「校园邮箱已验证」徽章」。D-27 的文案只改这个按钮和这句说明。SPEC 与 ENGINEERING 已照 D-72 第 1 f、2、3、6、9、10、13、14 项对齐。
  - **Full text, batch 26**: what newcomers meet before spring term, from the shared link to the first post; an e-mail switch (migration O).
  - **Nature**: A, B and C change the client, three files in api/ and three documents; S adds one forward migration, the settings row that uses it and a sentence on the unsubscribe page. No new dependency. Merging, hosted databases and releases are not the executor's. Style, acceptance and closed rules: D-68 (header, item 11) to D-71; where this entry differs from them, from SPEC or from ENGINEERING, it wins. Documents and PR texts keep their present language.
  - **Baseline**: main = `5b7cab3aa6071eb051c3cdf345c90dabc914c55e`, with D-71's PRs #406, #407, #408. Plan branch codex/community-plan-v5 = `22b218baa0128c7a6564783fb69aa0f044a87eba`, the commit that brings its SPEC and ENGINEERING in line with items 1 f, 2, 3, 6, 9, 10, 13 and 14. Line numbers are of this main; find code by name; where text and code differ, the code wins, noted in STATUS_LOG.
  - **T0** = `2026-12-24T17:00:00Z`; soft limit T0 + 48 h, hard limit T0 + 72 h; first push of A by about T0 + 16 h.
  - **Names**: branches `codex/community-<x>-20261224`, x = arrival (A), listing-trust (B), posting (C), email-switch (S); O = `<Ots>_email_reminder_switch.sql` (UTC, once, later than N); `$EV` = ~/work/evidence/D72; `$RC`, `$LOCK` as in D-65. Strings: 中文 / English; a final "." belongs to a string only before ";".
  - **Rulings**
    1. Owner, 2026-12-24: the join button of item 2 a, the guides and words of item 6; a volunteer asks sellers of old listings by hand, no code; the owner's own site account is the official one, nickname unchanged, and an account of the association's shared mailbox may join it (replaces D-13; item 6 e). Supervisor, same day (checked live: any address can register): the sign-up note of item 2 c. Of D-27's texts only that button and this note change. Item 1 replaces only the first-visit half of D-70 item 10.
    2. One draft PR per branch, base main; merge order A, B, C, S. A, B and C start together from `5b7cab3aa6071eb051c3cdf345c90dabc914c55e`; A is pushed first and waits for nothing. S starts from main once A, B and C are pushed; nothing in them may use or mention its switch. Files:
       - A (items 1–6 without 6 f): App.vue, welcome, login, navigationIntent.ts, useAuth.ts, useEventHeader.ts, CommunityHeader.vue, CommunityHome.vue, communityHome.ts, useSemester.ts, AddToHomeHint.vue, api/notification-digest.js, api/share.js, api/admin/index.js, docs/WECHAT_MP_SETUP.md, ENV_CHECKLIST.md.
       - B (items in the order 7, 8, 9, 10 points 5–8, 6 f, 11, 10 points 1–4): detail, seller, post, chat, saved-searches, ChatThread.vue, useItems.ts, useMessages.ts, utils/index.ts, listingDetails.ts, eventLinks.ts, docs/QA_DEVICE_CHECKLIST.md.
       - C (items 12–13): publish/index.vue. S (item 14): settings, types, api/unsubscribe.js, supabase/, scripts/, RUNBOOK.md, README.md.
       - Shared, each edits only its own lines: zh.ts, en.ts (all); plaza/index.vue (A sign-in calls, B one toast, C drafts); post/index.vue (A item 1 f, B the rest); index/index.vue (A items 4 and 5, B items 8, 9 d and 11); navigationIntent.ts and its boundary test (A; B item 11 b); product-publishing-discovery.spec.ts (A, C). Conflicts and a newer main as in D-69 ruling 6.
    3. Release 1: A alone, live before 2027-01-02, the day item 5's banner starts. Release 2: B and C by 2027-01-11, with S if O is on both databases by then, else S follows.
    4. Frozen: D-71 ruling 5 plus L, N and their `_ops`. A, B and C do not touch supabase/, scripts/, .github/, vercel.json, RUNBOOK.md, README.md or lock files.
    5. Budget: ≤ 4 code pushes per branch, ≤ 4 pushes of material. At the soft limit cut item 13, then item 10 points 1–4, then item 11, then item 6 f. Never cut A, item 7, item 9 d and g, item 10 points 5–8.
    6. View every item at 390×844 and 1280×800, in both languages, light and dark where a color changes. Red = fails on the base first (output in `$EV/<item>/`); control = green before and after. A change of words alone needs no new test beyond those its item names. Fix comments that become false. The mini-program build passes; the PR says no device was tried.
    7. Public text: D-71 ruling 2; no numbers of members, listings or reports.

  0. **Background** (copy word for word into a new STATUS section 「第二十六批开工背景（D-72 第 0 项，逐字照录）」 and STATUS_LOG)

     D-71's three PRs are merged; L and N are on both databases. This batch comes from the fifth audit (2026-12-24): what a newcomer meets in the first days. Each proposal was checked twice against the code, by reading only: no test, build, browser or phone. No stored data is repaired.

  1. **A shared link opens what it points to (A).**
     - a. If the parser accepts the launch address (App.vue:1402, canonicalWelcomeReturn not empty), write `welcomed` and stay; if storage refuses, stay and report nothing. The bare address, the market home and refused addresses still go through the welcome pages to the market home, refused ones with the notice. The exemption list (App.vue:1412) gains `/pages/messages/index`, where the meetup mail's button leads: signed out it shows its own sign-in prompt; `welcomed` stays unset, as on the other exempt pages. What the parser accepts and all other jumps stay.
     - b. Remove stageWelcomeReturnIntent, consumeWelcomeReturnIntent, pendingWelcomeReturnIntent and the welcome page's `intent` parameter (not `invalidReturn`); the parser, its `'welcome'` purpose, both lists and the page stay. In docs/WECHAT_MP_SETUP.md:101 only 「首次启动」 changes, to 「首次从首页、空地址或认不出的地址启动时」.
     - c. Texts, same pictures. welcome.d1: 在香槟地区找二手家具、电子产品、教材和别的东西。 / Find furniture, electronics, textbooks and more from people around Champaign-Urbana.; welcome.d3: 「校园邮箱已验证」表示对方验证过 @illinois.edu 邮箱。约在人多的公共场所，当面看过东西再付钱。 / "Campus email verified" means the person confirmed an @illinois.edu address. Meet somewhere public and busy, and pay only after you have seen the item.; welcome.t3: 先看清楚，再付钱 / Look first, then pay.
     - d. Red, shared-links-return-after-welcome-and-sign-in.spec.ts: the group at :151 no longer presses Skip: without `welcomed` the content appears, no main-frame navigation passed /pages/welcome/index, `welcomed` is '1'; its five links and, only here, a plain topic, a listing and a seller; both languages. /#/pages/messages/index likewise, with msg.signIn, no notice and `welcomed` still unset. The case at :96 loses its welcome steps; the other cases stay. navigation-intent-boundary:112: stage and consume are gone from App.vue, the welcome page and navigationIntent.ts. Controls: bare address → welcome → Skip → market home, `welcomed` '1'; a topic id that is no UUID → welcome → market home with navigation.returnUnavailable.
     - e. Accept, each in a new private window on the local server: no tap for the links of d, nor for the addresses /share/ and /share-post/ forward to (deployed site only: call both handlers from Node with a stubbed read, open the hash part of their refresh address); a chat link leads to login, then that chat; the meetup mail's button to the inbox's sign-in prompt, then the inbox.
     - f. The welcome pages held the only language button on the way to a shared topic. So on H5 below 768px, once authState is 'anonymous', `<LanguageToggle>` replaces the empty 32px box in the topic page's header (post/index.vue:16): 44px high, no outer padding, on one line with back button and title. Red, same spec: 390px, browser en-US, no saved language, a Chinese topic whose body and one reply have stored English → one tap on 中文 shows header, body and reply in Chinese, also after a reload. Control: signed in, no language button (item 9 g uses that place). Not here: listing, seller, event and board pages; STATUS names them.
  2. **Join opens sign-up (A).**
     - a. `home.join`: 加入 / Join; key, badge wording and 登录 / Sign in stay.
     - b. CommunityHome.vue:13 and CommunityHeader.vue:73 emit the same `login` event (three event pages listen to it) with `'signup'`; Sign in sends no value. goToLogin, useEventHeader's login, requireAuth and buildLoginRoute hand it on and accept only `'signup'`: plaza/index.vue:113 passes a click event first. Address: `/pages/login/index?intent=<nonce>&mode=signup`, without a nonce `?mode=signup`; without the value, today's, character for character. The login page accepts only `mode=signup`; Google's return address does not carry it.
     - c. login.illiniEmail: 不用校园邮箱也能注册；用 @illinois.edu 邮箱还能获得「校园邮箱已验证」徽章 / You don't need a campus email to join. With an @illinois.edu one you also get the "Campus email verified" badge.; always in the sign-up tab, never in the sign-in tab; 12px, line height 1.5, wraps freely (English at 390px: two lines, up to three once green). Before a campus address is typed: no background, no tick, `--text-secondary`. After it: today's green background and tick, corners `--radius-md`, the tick beside the first line, the text in `--success-text` (`--success`: 4.34:1).
     - d. Red: community-event-desktop.spec.ts:237, one more case per page: `.cx-join` → address ends in `&mode=signup`, Sign Up has aria-selected true, return address as for Sign in; the same for the home's phone strip and 1280 header; the new word in community-home-catalog.test.mjs:42 and community-home.spec.ts:523; navigation-intent-boundary beside :155: `'signup'` gives these addresses, `'login'`, `'SIGNUP'` and an object do not; the note, 390px, both languages: whole in the sign-up tab while the e-mail box is empty, absent from the sign-in tab, also with a campus address typed. Controls: Sign in, the phone's New topic and the button under 关注的人 open the sign-in tab; with an unfinished e-mail code Join shows the code step.
     - e. Accept: the note before and after a campus address, also at 360px, in light and dark (the contrast sweep opens only the sign-in tab); 登录 and 加入 fit one header line at 1280 and 1024; on the phone Join and the close button stay apart; Join on a board, then signing in on the other tab, returns to that board.
  3. **Daily mail: titles are links, the subject says what happened, no read notices (A).** Only api/notification-digest.js and two tests.
     - a. The row's title links to `APP_URL + '/#' + path`; the rest of the row and the button stay. First match, all under `/pages/`: `post_comment:<id>` → `post/index?id=<id>&reply_at=<encodeURIComponent(created_at)>`; `post_like:<id>`, `post_comment_like:<id>` → `post/index?id=<id>`; `new_follower:<id>` → `seller/index?id=<id>`; type offer, meetup, unread_message → `chat/index?id=<conversation_id>`; other rows with item_id → `detail/index?id=<item_id>`; else no link (warnings, reports, appeals). Ids pass UUID_RE, the href passes esc(). Title color, underlined, line height ≥ 24px, inline style.
     - b. Subject line: a small function outside copyFor (a test calls every entry of copyFor with 2), only for a mail of one row with a link. Offer and meetup take titleText if the title is in BILINGUAL_TITLES; a body that is a BODY_SENTINELS key (also `key:id`) or the unread sentence takes bodyText. All else keeps the count. Never a price, place, listing title or nickname, nor the reason or result of a report, a warning or an appeal; Offer declined and Meetup confirmed are fine. So one reply reads 有人回复了你的帖子 / Someone replied to your post, an offer 新报价 / New offer; without a chosen language both, as today.
     - c. The common prefix in loadPendingNotificationPage gets `&is_read=is.false`, for both queries; loadNotificationsByIds does not.
     - d. Red, api/_digest-body-copy-boundary.test.mjs: each kind of row × three readers (zh, en, neither) → address; the subjects, never with an amount or place; a bad or missing id → no link. loadRenderer also extracts UUID_RE, both new functions and APP_URL; ids may stand in href only. Red, api/_blocked-email-boundary.test.mjs: the scan has is_read=is.false, the read by id has not. Control: a row read on the site after the claim → the batch is sent whole.
     - e. Accept: open the three readers' mails as pages, in a copy whose links point to the local server, and follow every link. Not here: marking as read from the mail, api/meetup-notify.js.
  4. **Wrong, overstated or stiff wording (A).** A language not named stays.
     - a. home.tabOnSale: For sale. status.reserved: 已预留, api/share.js:218 `'Reserved / 已预留 · '`. detail.wants: 收藏 / save|saves. home.oldListing: remove the tag (index/index.vue:461, styles, key). profile.signOutConfirm, reconsent.signOut: Sign out. auth.profileRetry: 重试 / Retry. auth.profileUnavailableBadge: 账号检查 / Account check. auth.profileUnavailableBody: 暂时读不到你的账号信息，所以还不能进入。请检查网络后重试。 / We can't load your account right now, so you can't continue yet. Check your connection and try again.; navigation.returnUnavailable: 那个页面打不开了，已回到首页 / That page isn't available, so we took you to Home.; publish.gpsPermissionDismissed: 没有打开位置权限，可以手动填写区域 / Location access is off. You can enter an area yourself.; login.agreeRequired: 请先阅读并勾选《用户协议》《隐私政策》和《社区守则》 / Please read the Terms, Privacy Policy and Community Guidelines, then check the box. login.emailExists: 这个邮箱已经注册过了，请点上面的「登录」 / This email already has an account. Tap Sign In above.; chat.mediaUnavailable: 这张图片或这段视频已经看不到了 / This photo or video is no longer available. illini.success: 校园邮箱已验证 / Campus email verified. illini.err.already_verified: 你的校园邮箱已经验证过了 / Your campus email is already verified. rating.rateCounterparty: 评价这次交易 / Rate this deal.
     - b. For you: with reason recent, a listing older than 30 days (isOldItem) no longer shows 最近发布 / Recently listed (index/index.vue:433).
     - c. Red: product-publishing-discovery.spec.ts near :628, fixed clock: reason recent, 80 and 3 days old → only the second shows the line; 80 days with interest keeps its own. api/_share-boundary.test.mjs:134, :137 and want, wants, 想要 in listing-numbers-are-readable.spec.ts follow the new words.
     - d. Accept: nothing is cut off, also for a reserved listing on card, chat, inbox and share preview. Not here: publish.descPlaceholder (also an accessible name), legal texts (D-37), docs/audit.
  5. **January banner; no install hint inside WeChat (A, own commit).**
     - a. useSemester.ts: move_in also covers January 2–31, winter_break December 21 to January 1, spring_session starts on February 1; index/index.vue:612 also hides winter_break. Title 新生必备 / New Student Essentials (August too), same subtitle. AddToHomeHint.vue:50 also returns when the user agent contains MicroMessenger (any letter case), and stores nothing.
     - b. Red: America/Chicago, page.clock.setFixedTime at 18:00 UTC, both languages: January 1 none, 5 and 19 the banner (control: February 1 none), judged once a listing card is there; on the 5th a tap selects 家具 / Furniture and the banner goes. pages.smoke.spec.ts: iPhone WeChat user agent, listings present, no `.a2hs` after more than 1.5 s; the Safari cases stay.
  6. **Community home: guides stay, headings are true (A; f is B).**
     - a. communityHome.ts:139, only this choice: guides (official and featured), newest first, up to five; other official topics, newest first, only up to three official topics in all. Pins, rows per card, de-duplication, the hot list and the number of reads stay.
     - b. `home.firstPost`: 发话题 › / New topic › (home and board pages). The phone strip's title uses `home.navMarket`, 二手 / Market; delete `home.marketNew`. The desktop card stays 二手好物 / Market.
     - c. Red, community-home-sections.test.mjs, both layouts: five older guides and three newer event topics → the five, no other official topic; two guides and three newer → the two and the newest; six guides → the newest five. Controls: no official topic → no Start here, the rest as today; :122 and :364, not edited. New words: community-home-catalog.test.mjs (one key fewer: 28; docs_sha = `22b218baa0128c7a6564783fb69aa0f044a87eba`), community-home-sections.test.mjs, community-home.spec.ts, community-board-states.spec.ts.
     - d. Accept, with fixtures: 新来先看 · 5 篇 › / Start here · 5 guides › on the phone, five in the desktop side bar; the filler on a board with one topic or none opens the editor with that board chosen (signed out: after signing in). On the live site Start here stays hidden until the official account is set (COMMUNITY_OFFICIAL_PROFILE_ID) and a topic of its own is marked official: nothing here may depend on it, and the PR says so. Not here: 发布第一件 › / List the first item ›; a read of its own for guides: an unpinned one still leaves once it is outside the topics the home reads (useCommunityHome.ts:96); STATUS names this limit.
     - e. More than one official account (own commit; api/admin/index.js, the two tests named here, ENV_CHECKLIST.md:247). COMMUNITY_OFFICIAL_PROFILE_ID takes one profile id or several, separated by commas, spaces allowed; a part that is no UUID, also an empty one, makes the whole setting count as not configured. With one id every request stays as today. With several, create_event_discussion writes as the first; set_post_official first reads the topic's user_id with the service key, by id alone, and sends it if it is in the list, else, also when no topic has that id, the first id, so that the database still refuses by its own name; if that read fails, nothing is written and the answer is a 500 with an existing admin_upstream_ name, which the console retries. Red, api/_admin-community-actions.test.mjs and api/_admin-event-actions.test.mjs: with two ids the topic of either account gets and loses the mark, a third person's and an unknown id go out with the first id and come back as post_not_official_account and admin_mutation_not_found, the discussion carries the first id; a failed read → 500, no mutation. Controls: the present cases, not edited; two ids and a broken third → 409 official_profile_not_configured, no mutation. ENV_CHECKLIST names the order, that a change needs a new release, and that an account's marks come off before its id is taken out. Not here: the console, the database, the variable itself.
     - f. (B, own commit) Addresses in official topics open (SPEC 6.4 row 7). Guides name three to five official pages each, written without https://, like isss.illinois.edu/students/check-in, today plain text; the editor's rule (contentSafety.ts:238) stays. On the topic page, only while the topic is official: a host name whose last part is edu, gov, org, com or us, with its path if any (letters, digits and - . _ ~ % / ? # = & +), becomes a link to https:// plus this text, in `--brand`, underlined; H5 a real link to a new tab, noopener noreferrer; mini-program: role="link", a tap copies it, words of events.linkCopied, not through openExternalLink, whose list refuses mtd.org. Host and path are ASCII in any letter case, so a Chinese character ends them; punctuation after them, Chinese or English, stays outside; nothing that touches an @ is a link; no lookbehind in the pattern. The rest of the text, its line breaks, the translated text and the aria-label stay as today. One function without imports, exported from eventLinks.ts; the export list at eventLinks.test.mjs:51 gains it. Red: node, this function: with and without a path, ReportFraud.ftc.gov, cpsc.gov/Recalls, before 。 ， ） ) and a Chinese character, a full stop after a host and after a path, at the end; no link: an e-mail address, also one at cs.illinois.edu, @illinois.edu, chsi.com.cn, 2.5km, a.m., v1.2; a smoke of its own: an official topic shows the link in both languages. Controls: its innerText reads as before, line breaks included; a normal topic with the same text has no link. STATUS notes for the writers: a bad address named as a warning opens too, so write it without its ending. Not here: normal topics, replies, chat, cards.
  7. **Listing page: date, reserved, the seller's join month, first message (B).**
     - a. Under the price, every kind and status: 发布时间：{time} / Posted {time} (new: detail.postedAt), 12px, `--text-subtle`, formatTime(item.created_at). The date at :176 gives way to {month} 加入 / Joined {month} (new: detail.sellerJoined), as 2026.09 加入 / Joined Sep 2026, nothing if unknown. The seller row's aria-label: nickname plus this text.
     - b. The month format moves from seller/index.vue:435 to utils/index.ts for both pages; `const joinLabel` keeps its name and place. Only fetchItem's profile select (useItems.ts:615) adds created_at, not PUBLIC_PROFILE_FIELDS.
     - c. Reserved: t('status.reserved') first in the tag row, for everybody, `--warning-soft` and `--warning-text`, not UBadge's reserved.
     - d. chat.prefillInterest: 你好，请问「{title}」还在吗？ / Hi, is "{title}" still available? for all things on sale; chat.prefillHave stays. The first quick reply, chat.qrStillAvailable (ChatThread.vue:94), asks the same: it goes, with its key; the other three stay. Today a title with % leaves the message empty on H5: if decoding fails at ChatThread.vue:1154, use the text as it came; the line still begins `if (options.prefill`.
     - e. Red, a new smoke, fixed clock, both languages: labeled date, join month, reserved tag, first message, also for a title with %. Read 已预留 from the dictionary: A changes it.
     - f. Accept, clock at 2027-01-12: 3 days ago → 发布时间：3 天前 / Posted 3d ago, 2026-10-19 → 2026/10/19 / 10/19/2026. The tag follows marking and unmarking without a reload. In the 400px desktop column a long title, OBO and the tag do not overlap.
  8. **Share for sellers: two lines ready for a group chat (B).**
     - a. H5, active listing, seller's bar: the first button is share (a11y.share) and calls onShare. Other states, the buyer's bar and the mini-program stay. Copied text: `{price} · {title}` as shown (wanted: 预算 $N · …), second line the link as each place builds it today; also in the market's card menu, H5 and mini-program.
     - b. 已复制标题和链接 / Title and link copied (new: detail.shareCopied) only after a real success, else error.actionFailed, as EventMenu.vue:104 with showToast: false; detail.linkCopied stays. If the share sheet fails, copy; if the user cancels, nothing. One shared function takes t from the caller; both callers still compute listingPriceLabel (product-journey-state-boundary.test.mjs:141).
     - c. Red: without navigator.share the seller's Share copies exactly two lines, `$80 · 宜家书桌` and window.location.origin + `/share/<id>?lang=zh` (English without ?lang=zh); when both ways of copying fail, nothing says copied. Accept: as many buttons as today, one line.
  9. **Report and block from the profile; a visible way to report topics and replies (B).**
     - a. A third button after message: more-horizontal, a11y.more, ≥ 40×40, inside seller-actions, so absent on one's own page, while loading, for a missing or blocked account. Menu: 举报用户 / Report user, 屏蔽用户 / Block user. Signed out: sign in, then back here. No stopIfRestricted (D-49 item 3).
     - b. Report: the topic page's four reasons for a person (post/index.vue:1304: report.reasonSpam, reasonAbuse, reasonMisleading, reasonOther), reportTarget('user', id, reason), guarded like promptReport there. Block: dialog and notices of doBlock in the chat, with blockUser, guarded the same way, but without its goBack: the blocked state stays; a watcher sets `blocked`, still a ref, once this person is in blockedIds.
     - c. An open chat follows: a watcher in ChatThread.vue shows 用户已屏蔽, hides the input and stops the subscriptions through one function that may run twice. After its await, doBlock (:1725) then compares only mounted and threadEpoch, or its notice and way back are lost. The isBlocked check in initializeConversationAfterGate stays letter for letter.
     - d. Words. report.thanks: 已收到，处理完会在通知里告诉你 / Received. We'll notify you when it's been handled.; in all five toasts and here, icon 'none', 2500 ms. report.submitting: 正在提交… / Submitting…; report.reported (new): 已举报 / Reported, for the listing page's flag and its aria-label. chat.blockUser: 屏蔽用户 / Block user. utils/index.ts:232: 不能屏蔽自己.
     - e. Red, seller-publish-responsive.spec.ts: More actions → Report user → a reason → one POST reports, target_type user, the new sentence; Block user → confirm → one POST blocks and the blocked state; own page; signed out. Also blocking from the profile above an open chat, and blocking inside the chat, which still shows its notice and goes back. The report list in product-journey-state-boundary.test.mjs gains the profile.
     - f. Accept: three buttons on one line at 390, English fits the narrow card at 1180 and 1280; chat → profile → block → back shows 用户已屏蔽 without an input. In two columns the thread is mounted anew and the database no longer returns the conversation (20260717141822): there today's 暂时无法打开对话 / Conversation unavailable is right, and the fixture stops answering after the block. An account change while the menu is open sends nothing; keyboard. Not here: the 48-hour promise of SPEC 6.10, unblocking on the profile, legal texts.
     - g. Topic page. The guidelines (item 13) and SPEC 6.4 row 1 name a 「…」 menu with 举报; today it takes a press of 1.5 s or Shift+F10, so nothing for a mouse. Signed in: the header's more-btn (post/index.vue:13) also shows to others and opens the menu of onPostLongPress; for the author it stays delete; none while the author is blocked or the topic is not readable. Signed out: no 「…」; that place is item 1 f's (A). Every reply, signed in, at the end of .cs-actions: a quiet 「…」 (more-horizontal, `--text-subtle`, hit-target, a11y.more) that opens the menu of onCommentLongPress, on one's own reply delete; a touch on it does not start the row's long press (as index/index.vue:431). Long press and keyboard stay. Red, community-report-views.spec.ts, 1280px, mouse only: 「…」 → Report post → a reason → one POST reports, target_type post; a reply's 「…」 → Report reply → target_type comment; one's own reply's 「…」 → Delete → the dialog. Controls: one's own topic → the delete dialog; signed out → no 「…」. Accept: 390px, a tap does the same, back button, title and 「…」 on one line. Not here: copying the link in this menu (Share stands under the text), the cards and the reply sheet of the board pages.
  10. **Chat: who the other person is; payment advice by kind of deal (B; two commits, order in ruling 2).**
     - a. Header. 1) fetchConversationDetail (useMessages.ts:961): buyer and seller also read is_illini_verified, created_at, avg_rating, rating_count. 2) One header instead of two variants (ChatThread.vue:8–13), without the listing title. Line 1: name; if verified the badge as in following/index.vue:36, else nothing; chevron-right. Line 2, the first that applies: typing; in this chat; 4.8/5 · 12 条评价 / 4.8/5 · 12 ratings; the join month of item 7. 3) All computed from conversationDetail; .chat-header and its right padding (mini-program capsule) stay. 4) In a usable chat with a known id the name block (.ch-info / .ch-name-only today, not .chat-header, which also holds Back and More) has role="button" and opens the profile; loading, unavailable, blocked or deleted: text only.
     - b. Advice. 5) One function in utils/listingDetails.ts, by category, for the listing page and the chat. Sublets: 付钱之前，先看房、看租约，确认房东同意转租。人不在就请朋友去看。 / Before you pay anything, see the place and the lease, and check that the landlord allows the sublet. If you're away, ask a friend to look.; rides: 车费上车后再付，出发前把行程发给朋友。 / Pay once you are in the car, and send a friend your trip details before you leave.; others: the second half of welcome.d3 (item 1), word for word. 6) It replaces detail.safetyTip on the listing page, and stands under an accepted offer in the chat, outside .deal-line, 12px, secondary color, centered, only while itemAllowsTransaction; there the sublet and ride sentences show only to the one who pays (on a wanted listing its owner, else the other person), the third to both. 7) chat.dealReached: 说好 {price} 了 / Agreed on {price}. chat.meetupSet: 约好了 · {when} · {spot} / Meetup set · {when} · {spot}. docs/QA_DEVICE_CHECKLIST.md 1.2 and 1b.2 follow. 8) seller.noItems: 暂无在售商品 / Nothing for sale right now.
     - c. Red: seller-publish-responsive.spec.ts, direct chat: the header shows Joined … (mid-month date) and opens the profile; again as seller. Like chat-item-snapshot-repaints.spec.ts: housing with an accepted offer → no "campus" in the pill, the sublet sentence below for the buyer, never for the seller, gone once sold. Node: ten categories, both languages, three different sentences.
     - d. Accept: the header also works in a chat from a profile and for a deleted listing; Back keeps unsent text; a 40-character name is shortened, the rest stays visible; Tab and Enter. Not here: the conversation list, chat.meetupSafeHint.
  11. **An empty search can leave a request (B).**
     - a. Only with search words and no filter, category or read error (index/index.vue:508): a button above 清除搜索, 有人发布就通知我 / Tell me when one is posted (new: home.notifyWhenPosted), looks like .empty-btn; 清除搜索 becomes quiet here (`--paper-2`, `--ink`). Both ≥ 44px.
     - b. It opens `/pages/saved-searches/index`; words and type never stand in the address (navigationIntent.ts:4). Words: spaces joined and trimmed, ≤ 60 characters, no split emoji; type: sell or wanted. First awaitAuthReady. Signed out: requireAuth for that page, 'navigateTo', with a third LoginReturnAction `{ kind: 'save-search', keyword, listingType }`, checked like the other two (only this page and these values; else left out, the return stays). Signed in: a process-local intent for this account, staged before navigateTo and taken once, like stagePublishNavigationIntent. No stopIfRestricted.
     - c. saved-searches: when the account is ready, before the list is read, it takes that intent or consumeLoginReturnAction for this page, once; valid words fill and open the form. It never saves by itself.
     - d. Red: two smokes (signed in; back after signing in), no words in the address; login-return-action.test.mjs: the action comes back once; 61 characters, an unknown type or another page leave it out and keep the return. Controls, navigation-intent-boundary: a query on this page is still refused, a first visit still does not accept it.
     - e. Accept: two taps to 已订阅 / Saved; 桌子/椅子 comes back as typed; the form does not reopen after closing, leaving or an account change. Not here: category or price in the request.
  12. **Posting form: each problem stands at its field (C).** edit.vue stays.
     - a. Open is computed: category `showCat || !form.category`; condition `showCond || (!!form.category && !form.condition)`; aria-expanded, arrow and options follow it. Nothing is preselected.
     - b. Post runs all present checks once; each problem stands under its own field in its present words, no toast (SPEC 6.5.3, as plaza/index.vue:631): title, description, price, category, condition (only once a category is chosen), housing or ride details with D-71's departure check; for category and condition right under the header. Class `field-error`, not `.field-guidance`; 13px, `--danger`, role="alert", an id. Inputs get aria-describedby and aria-invalid, the two header buttons only aria-describedby.
     - c. Scroll to the topmost and focus it: H5 scrollIntoView to the middle, not animated under reduced motion (as admin/index.vue:2674); mini-program uni.pageScrollTo by selector. Inputs through :focus as focusComposerField does (not login's focusField); category and condition focus their header; housing and rides only scroll. A line goes when its field changes; sell/wanted and resetForm clear all.
     - d. The high-price dialog, ad notice, restrictions, upload and network errors stay; so do `if (!hasVisibleText(form.title))`, the single t('publish.needTitle') and the order title, description in checkContent.
     - e. The description moves below condition and housing or ride details, above the pickup area. 详细描述（选填） / Description (optional) (new: publish.descriptionOptional; the console keeps publish.descriptionLabel). publish.pickupHeading: 取货区域（选填） / Pickup area (optional), also on the edit page. Accessible names stay.
     - f. Under sell/wanted a quiet row, 想问问题？去社区发话题 / Have a question? Ask in Community (new: publish.askCommunity), 13px, `--text-secondary`, 44px high, role="button", uni.switchTab to /pages/plaza/index, inactive during upload.
     - g. Red: category options visible at the start; only the category missing → in view with its line, focus on its header, no uni-toast, no write request; an empty form → three lines (title, price, category), focus in the title. Cases that read the toast now read the line: publish-validates-before-upload.spec.ts:140 and :149, product-publishing-discovery.spec.ts:398, ended-listings.spec.ts:184.
     - h. Accept: the post bar never covers the problem; with something typed the row first asks about the draft.
  13. **A half-written topic survives a reload (C).** Only plaza/index.vue, H5.
     - a. checkpointComposerDraft() in #ifdef H5, on window pagehide and visibilitychange to hidden, removed in onUnmounted; only while the editor is open for the current account. Empty, judged as in onComposerCancel → remove the stored draft. Else saveComposerDraft(); if that returns false, again without photos. During a publish it stores "result unknown" with the same postId. The empty branch of onComposerCancel calls `removeAccountPrivateStorage(COMPOSER_DRAFT_KEY)` before `resetComposer()`, inline: community-mp-dialogs.test.mjs cuts this source.
     - b. Red, community-post-topics.spec.ts: board, title and text are back after a reload; a draft emptied, then closed or reloaded, is not. community-mp-dialogs.test.mjs: [save, remove, close] = [0, 1, 1]. Accept: empty after a successful post, signing out or an account change; reload during a publish → checked first, at most one topic; photos too large → title and text stay (unit).
     - c. STATUS names the limits: blob photos may be lost, WeChat's swipe-away is untried, the later of two tabs wins.
  14. **Settings: e-mail reminders off and on (S).**
     - a. O adds one function and changes no table, row, function or trigger: `public.set_my_email_reminders(p_on boolean) RETURNS void`, plpgsql, SECURITY DEFINER, search_path = pg_catalog. No auth.uid() → 42501; NULL → 22023; it sets only the caller's profiles.email_digest_opt_out to NOT p_on, and writes nothing if already so. REVOKE ALL from PUBLIC, anon, authenticated, service_role; GRANT EXECUTE to authenticated; NOTIFY pgrst, 'reload schema'.
     - b. Release material as in N's section, except one row of the failure table, where N's words are too narrow. No answer to a PRECHECK, VERIFY or switch read, "Not judged": there was no response, or the body was neither a result list nor a Postgres error, or the Postgres error was about the connection, the load, a timeout or a shutdown (SQLSTATE classes 08, 40, 53, 57 and 58, and 55P03 and XX000); the rest of the row stays. PRECHECK: N and the column are there, the name is free. VERIFY: md5, attributes, rights, one function of this name. README 198 → 199 with scripts/release-migration-count-boundary.test.mjs; FROZEN, pending list and assertions in scripts/community-release-checklist-boundary.test.mjs. Run every frozen VERIFY on a replayed database; a hand-over line only if a result really changes (D-70 ruling 4).
     - c. Settings, above 修改密码 under the same condition (canRecoverByEmail): 邮件提醒 / Email reminders; 12px 未读消息、报价、约见、回复等 / Unread messages, offers, meetups, replies and more; 开 / On or 关 / Off. role="button", aria-pressed; one tap, no dialog, no second request while saving, a change only after success; on failure the old state stays and the toast of the other rows appears (friendlyErrorMessage, else error.actionFailed). Accessible name: 邮件提醒 / Email reminders, without On or Off. It reads currentUser.email_digest_opt_out (add to Profile), sends nothing on load, updates it in place (account check: flowStillCurrent), without refreshProfile(); useAuth.ts stays. api/unsubscribe.js, success page: after today's sentence, in each language, 想再收到，可以在设置里打开。 / You can turn them back on in Settings.; both English titles stay.
     - d. Red: two smokes (a tap calls the function with p_on false and shows Off; an error leaves On); a node test like scripts/user-email-language-boundary.test.mjs; REGRESSION, red without O: on, off, on; other rows unchanged, in the caller's row only the flag and updated_at (its trigger writes it); anonymous and NULL refused; restricted accounts and old nicknames succeed. Control: an account with a placeholder mailbox has no row.
     - e. Accept, with stubbed reads and sends: Off survives a reload and shows after unsubscribing by mail; while off, no digest or meetup mail goes out, notices on the site and campus codes still do. For sign-up codes and password mail (hosted sign-in service) show by reading that nothing there uses this column.
  15. **Gates**: as D-70 item 16. A, B and C run the full public smoke; S the local replay of all migrations, L-SQL and the settings, profile and login smokes. First line of the PR: A "after merge: supervised H5, release 1"; B and C the same with 2; S, and its RUNBOOK section, "no hosted database before the owner's word; after N: O on staging, then production, then merge, then supervised H5. Merged before staging has O, main's RPC check goes red and stops every release; this PR's own checks do not show it".
  16. **Material and end**: as D-70 item 17; FINAL batch 26.
     - Ask the supervisor before going on: a goal that does not hold in the code, a frozen or pinned test red for a reason not named here, a text or limit you would change.
     - ⑦ takes what was cut, the "Not here" points worth keeping, D-71's open ⑦ points (its numbers), and whether focusField (login/index.vue:314) moves the focus on the built H5 (check, do not fix).
     - When every PR has a CI conclusion, stop and report as there, with the sha256 of O and its `_ops`.
- **D-73 第二十七批：没找到东西的人有下一步；值班的人收得到举报、看得全、当场能处理；搜索订阅也看拼车的路线（迁移 Q）**（2026-12-29 CT，supervisor 按 D-43 定并写入）：发布负责人还没答的有七项（第 1、2、6、7、8、9、12 项），标着 [WAITS FOR THE OWNER]，supervisor 发消息逐项放行之前一个字也别写；其余各项不等它们。supervisor 同日定：「找搭子」的板块说明写清楚拼车该发在哪里（第 3 项）；社区列表和「关注的人」滑到底要接着往下读（第 4 项）；没登录的人在手机上打开别人发来的商品、主页、活动、板块，当场能换语言（第 5 项）；举报选了原因，后面那句写不写都会发出去（第 9 项）；搜索订阅把拼车的起点、终点也算进去（第 11 项，修改 D-70 第 2 项 b）。SPEC 与 ENGINEERING 已照 D-73 第 3、5、11 项对齐。

## 待定

### D-28 轮值伙伴与四项职责的小时数
- 现状：D-08 定 Eric 先兼任四项。轮值伙伴没有人选，「运营负责人」表的小时数四格全空。
- 选项：A 指定 1 位轮值伙伴，和 Eric 两人轮流；B 按板块分给 2–3 位董事或志愿者。
- 建议：A。内测只有 30–60 人，一个固定搭档比多人分摊好交接（判断）。排班要保证每天有一人看一次举报队列和版权投诉邮箱，因为举报（P3.6）、版权投诉（LEGAL.4）和合作组织撤回后的下架（SPEC 6.7.11）都定了 48 小时。
- 谁定：Eric。截止：LEGAL.6（P5.1 之前）。任一格为空就不进 P5。

### D-30 微信后台核对结果
- 现状：AppID wxc3da81aa8852a6ff（app/src/manifest.json:42），现名「香槟市集」，开发版 2026-10-26 上传，未提审、未发布，没有已安装的用户。小程序从二手交易改成论坛，至少牵涉四件事：服务类目资质、名称能否带「论坛」、UGC 内容安全接口、个人主体能否开 UGC。cold-start-legal.md 2026-11-12 没查到这四件的官方答案。
- 要查（E7）：主体类型（个人 / 企业 / 海外）、名称剩余修改次数、现有服务类目是否覆盖用户发帖及所需资质；试填「玉米地」有没有重名或保护词提示。
- 结果怎么走：① 主体和类目都覆盖 UGC：BRAND.5 直接改名，P5.2 照常提审。② 类目不覆盖：先申请社区/论坛类目或补资质，P5.2 等资质下来。③ 个人主体不能开 UGC：主体换成组织（与 D-26 一致就用 CAACI），P5.2 推迟，Eric 重议 D-12。
- 谁定：Eric。截止：BRAND.5（改名前）、P5.2（提审前）。

### D-32 首批合作组织与书面同意
- 现状：没有任何合作组织给过书面同意，CSSA 只是举例。同意书中英文模板在 SPEC 6.7.11。
- 选项：A 首批只签 1 家（如 CSSA），跑满一个学期再加；B 一次签 2–3 家；C 首发不转发，活动页只放 CAACI 和学校活动。
- 建议：A。先用一家把核对和撤回流程跑通（判断）。D-37 之前不以 CAACI 名义签。每份同意都记进授权记录表（E11），编号写进 consent_ref。
- 谁定：Eric 和 CAACI 主席（对接合作组织）。截止：P4.5。

### D-34 新 logo
- 现状：生产 logo 是 app/src/static/logo-mark.svg 的宋体「集」字印章（暗色为 logo-mark-dark.svg）。design/direction-a.html 的「玉」字印章沿用「集」印章的几何，用系统宋体的 `<text>` 渲染；替换生产文件之前必须转成轮廓路径。
- 选项：BRAND.4 出的 3 个印章稿（「玉」单字或「玉米地」三字）三选一。
- 建议：「玉」单字。24px 的 tab 图标和 favicon 上，三个字很难认（判断，看 BRAND.4 的 24px 预览再定）。
- 谁定：Eric。截止：BRAND.4。
- **D-43 代定（2026-11-13），Eric 可在最终报告后改**：选「玉」单字，用方案 B 的单字变体 `draft-b-mono.svg`（Noto Serif SC Black，字放大）。依据：BRAND.4 的 24px 预览里单字「玉」认得出（A 的横画偏淡，B 单字与 C 单字都清楚），三字稿 B、C 在 24px 下粘成一团；在两个清楚的单字里取宋体的 B，和 D-35 选定的 A 纸本书院、design/direction-a.html 的宋体印章一致（C 单字是黑体，24px 略更清楚，但风格不同）。对照图见 appendix/visual/logo/sheet-light.png、sheet-dark.png。撤回：在本条改选项，BRAND.4 ② 的替换提交 `git revert`。

### D-37 CAACI 正式同意以 CAACI 名义运营
- 现状：app/src/legal/terms.en.ts:9 写「Illini Market is a community project operated by Guoyi (Eric) Xu」。cold-start-legal.md「建议方案」一：运营主体决定 FTC 规则管不管得到、DMCA 代理人用谁的名义登记、授权由谁签、出事由谁担责；「supported by CAACI」「免费」这类对外说法，定稿前要和主席确认属实。
- 选项：A 董事会决议；B 主席书面邮件，下次董事会追认；C 不同意，运营方保持 Eric 个人。
- 建议：B 先行，LEGAL.2 不必等董事会开会（判断）。同意的范围写明对外表述「由 CAACI 志愿者维护」和「免费」。
- 谁定：CAACI 主席/董事会（Eric 提请）。截止：LEGAL.1（LEGAL.2 之前）。选 C 的后果见「运营主体」第 5 条。

### D-38 DMCA 指定代理人信息
- 现状：没有登记。登记在 copyright.gov/dmca-directory，每次 6 美元，3 年后失效，续期等于重新提交再付 6 美元（cold-start-legal.md，2026-11-12 在版权局 FAQ 核实）。
- 要提供：代理人姓名或职位、CAACI 邮寄地址、电话、邮箱。
- 建议：代理人写职位（如 Vice President, CAACI），不写个人姓名；邮箱用 D-39 的统一地址。这样换届时少改一次登记（判断）。
- 谁定：Eric 和 CAACI 主席。截止：LEGAL.3。

## 试点指标（D-09）

P5.5 的 scripts/pilot-metrics.sql 与本表逐字一致。改定义只改本表，并在 STATUS_LOG 记一条。

- 时间按 America/Chicago；「周」= 周一 00:00 到下周一 00:00。
- 内测开始日：待 P5.4 写入。之前的数据不计。
- 排除账号：官方账号（COMMUNITY_OFFICIAL_PROFILE_ID）和合成账号（邮箱以 @example.test 结尾）。「站务」指 Eric 和轮值伙伴的个人账号，profile id 在运行查询时传入，只在表里注明的地方排除。
- 有效互动：发话题或动态、发回复、发私信、发布商品。浏览、收藏、订阅不算。
- 写 V5 时没核对生产库有没有浏览或登录记录，所以 D7 只按写入行为算。P5.5 写查询时如果在 main 的迁移里找到可用的登录或浏览记录，OMO 在 STATUS_LOG 记下表名，由 Eric 决定是否改口径。

| 指标 | 分子 | 分母 | 统计窗口 | 目标 | 最小样本 |
|---|---|---|---|---|---|
| 求助帖 24 小时真人回复率 | 分母中发布后 24 小时内收到至少 1 条合格回复的帖子数。合格回复：作者以外、非排除账号（站务个人账号算）发的、未被隐藏或删除的回复 | 本周发布的求助帖数。求助帖：非排除账号、非站务发的话题，标题含「?」或「？」 | 每周；本周最后一帖发布满 24 小时后计算 | ≥70% | 分母 <10 帖只报数，不判定 |
| D7 留存 | 分母中在激活后第 7–13 天（激活当天为第 0 天，CT 自然日）至少有 1 次有效互动的人数 | 内测开始日后激活、且激活满 14 天的用户。激活 = 内测开始日之后的第一次有效互动；排除账号与站务不计 | 内测开始日起累计，每周一更新 | ≥25% | 分母 ≥40 才判定 |
| 贡献者 | 内测开始日起发过至少 1 条话题、且话题与回复合计 ≥5 条的用户数；排除账号与站务不计 | — | 内测开始日起累计，每周一更新 | 10–15 人 | 计数，不判比例 |
| 审核样例 | 有人工结论的审核记录条数（举报处理与发布审核），按中文/英文、违规/正常分列；另报漏检（自动放行、人工判违规）与误伤（自动拦截、人工判正常）条数 | — | 内测开始日起累计 | 60 条，其中中文、英文各 ≥20，违规、正常各 ≥20 | — |
| 邀请人数（投入） | P5.4 实际邀请的人数 | — | P5.4 | 30–60 人 | — |
| 主持任务测试（投入） | 完成的场次；AI 模拟不计 | — | P5.3 | 5–8 人，≥5 场 | — |

求助帖的「标题含问号」、贡献者的「≥1 条话题、合计 ≥5 条」、审核样例的中英与违规正常各 ≥20，是本计划定的口径（判断），P5.3 主持测试之后 Eric 可以改。V2 的原始表格在 [appendix/history/v2/original_v2_full_text.md](appendix/history/v2/original_v2_full_text.md) 第 12 节「试点指标与待确认决策」。

结果怎么用：回复率和 D7 连续 2 周达标且样本够，由 Eric 决定是否扩大邀请；任一项不达标，维持邀请范围，P6.1 每轮只改 1–2 个证据最强的问题；关键流程阻断、举报无人处理或出现越权读取，停止扩量，修好再说。

## 运营负责人（D-08、D-28）

| 职责 | 包括 | 负责人 | 每周小时 | 时限（出处） |
|---|---|---|---|---|
| 内容维护 | 新来先看 3–5 条；原创指南的「最后核实」日期；外站导读 | Eric（兼任）、轮值伙伴（D-28） | 待填 | CONTENT.2、CONTENT.5 |
| 回复承接 | 求助帖 24 小时内有人回；邀请校友作答 | Eric（兼任）、轮值伙伴（D-28） | 待填 | 「试点指标」第 1 行；CONTENT.3 |
| 举报处理 | 举报队列、隐藏与恢复、申诉、版权投诉与撤稿 | Eric（兼任）、轮值伙伴（D-28） | 待填 | 举报 48 小时（P3.6）；版权投诉 48 小时（LEGAL.4） |
| 活动信息核对 | 转发活动的录入与核对、学校活动挑选（D-33）、活动被举报后的下架 | Eric（兼任）、轮值伙伴（D-28） | 待填 | 合作组织撤回后 48 小时内下架（SPEC 6.7.11） |
| 官方账号 | admin@caaciorg.com 对应的站内账号：发站务帖与新来先看、开活动讨论 | Eric 持有登录 | — | profile id 见 E6 |

前四行任一「负责人」或「每周小时」为空，就不进 P5（LEGAL.6）。站务写的指南不署名，末尾写「最后核实：YYYY-MM-DD」，AI 起草的加一句说明（D-25，2026-12-25 改定）。

## 授权边界

| 动作 | 谁批准 | 谁执行 | OMO |
|---|---|---|---|
| 改 Illini 代码，推 BACKLOG 写明的分支，开草稿 PR，写回 STATUS 与 STATUS_LOG | D-17 | OMO | 可以 |
| 合并 PR、转 ready、推 main | Eric，每次单独 | Eric（E5） | 不可以 |
| 向 a2751012962/caaciorg 提 PR | D-11，只限 public-events 接口及其 v2 | OMO 写；官网维护者审阅合并；D-31 权限到位后才推 | 只此一项 |
| staging-smoke 上用合成账号 A/B/C 做产品内的正常操作 | D-06 | OMO，只用 anon key | 可以 |
| 托管库的迁移、DDL、批量写（staging-smoke 或生产） | Eric，每次单独 | Eric（E4） | 不可以 |
| 生产发布：生产迁移、H5、小程序提审与发布 | Eric，每次单独 | Eric（E13，docs/SUPERVISED_RELEASE.md） | 不可以 |
| demo 预览部署（不带 --prod） | D-15、D-18 | OMO，只发到 P1.13 记下的 demo 项目 | 可以 |
| demo 转正（promote） | Eric | Eric（E12） | 不可以 |
| 依赖与 lockfile 变化 | D-16 的两项；其余按 D-41 批准的清单 | OMO | 只限清单 |
| 法律文本、品牌名、运营方上生产 | Eric 审定；运营方另需 D-37 | Eric 发布 | 只起草 |
| 付费：域名注册、DMCA 登记 | Eric | Eric（E9） | 不可以 |
| 微信后台改名、改类目 | Eric | Eric（E7） | 不可以 |
| 对外消息：邮件、Brevo、Discord、微信、小红书、Reddit 私信；联系合作组织、作者、官网维护者 | Eric，每次单独 | Eric 本人 | 不可以 |
| 冷启动内容：浏览外站、发授权请求、发授权转载 | D-25 | Eric、轮值伙伴、志愿者 | 不可以 |
| Brevo、CAACI 周报 cron、OpenClaw、Codex 自动化 | 不在本项目范围 | — | 不碰 |

什么情况下 OMO 必须停，见 RUNBOOK「STOP 清单」。

## 运营主体：CAACI（D-26，等 D-37）

1. D-37 之前：app/src/legal 里的运营方保持 Guoyi (Eric) Xu（terms.en.ts:9）；界面和分享卡不写「由 CAACI 志愿者维护」「免费」；LEGAL.2 不开工；不以 CAACI 名义签任何同意书或授权。
2. D-37 之后：LEGAL.2 把运营方改为 CAACI，服务名改为「玉米地（Cornfield）」并注「原 Illini Market」；DMCA 指定代理人以 CAACI 的法定名称登记（LEGAL.3、D-38），备用名称写「玉米地」「Cornfield」「Illini Market」和在用域名；授权转载（CONTENT.4）和合作组织同意书（P4.5、D-32）以 CAACI 名义签，记录放在 CAACI 名下的表格（E11）；投诉收件邮箱放在 caaciorg.com 下（D-39）；一句话介绍后面可以接「由 CAACI 志愿者维护」（SPEC 1.2）。
3. FTC 消费者评价规则：CAACI 若是真正的非营利机构，按 Community Blood Bank v. FTC（第八巡回，1969），FTC 大概率管不到。这是 cold-start-legal.md 的判断，该文只看了判决摘要。D-25 的禁令不因此放松：马甲号和假评价，谁运营都不做。
4. 小程序主体：如果 D-30 查到个人主体不能开 UGC，主体变更也以 CAACI 名义办（判断：没查到微信官方规则）。
5. D-37 选 C（不同意）：运营方仍是 Eric 个人；DMCA 登记、授权、同意书、投诉邮箱都用个人名义；FTC 规则管得到，据律所报道每次违规罚款上限 53,088 美元；Eric 重新决定 D-26，并改写本节。
6. CAACI 的中文全称以 CAACI 官网写法为准，本计划不自造。

## 冷启动内容政策（D-25）

这部分全由人做：执行任务是 CONTENT.1–CONTENT.6，OMO 不访问任何外站（RUNBOOK「STOP 清单」）。风险矩阵、判例和模板 A–E 原文在 [appendix/research/cold-start-legal.md](appendix/research/cold-start-legal.md)。

可以做：
1. 人工浏览外站（尽量不登录），只为收集常见问题。问题用自己的话写，答案写成原创指南；事实引 UIUC、ISSS、MTD、市政府等官方页面，并写「最后核实：YYYY-MM-DD」。AI 可以起草，发布负责人看过点头才发，末尾写明用了 AI（2026-12-25 改定）；别人的帖子照旧不交给 AI 改写。
2. 请 CAACI 校友、董事、学长学姐和好帖作者本人用自己的账号来发。
3. 特别好的外站帖，一对一请作者书面授权（模板 C、D、E，每周不超过 10 条），在正文开头用模板 B 署名，知乎内容加「发表于知乎」；每篇在授权记录表里有一行。
4. 不定期发「外站导读」：每篇 3–5 个讨论串，每串不超过 150 字的自己的概括，最多引 1 句原文，附链接和模板 A 署名；敏感话题不写用户名。

永远不做：
- 用脚本、无头浏览器、代理池或登录态抓取；经 Google 搜索结果、SERP API、redlib 一类镜像站绕道批量取内容。
- 整帖机翻转发；把别人的帖子交给 LLM 改写，再当原创发。
- 马甲号、假评价、刷评论；在「吃喝好店」「落脚香槟」发编造或改写来的亲身体验。
- 截图、搬图、用 iframe 外嵌；引用要登录或花积分才能看的内容；照抄知乎的问题原文。
- 群发私信；替别人开账号（可以帮对方注册）。
- 每周固定的「外站热议」栏目（cold-start-legal.md 定为中风险，要做先请律师）；一亩三分地不作固定来源。

站内审核只写成「违法内容、垃圾信息、个人隐私信息筛查」，不写编辑精选；「新来先看」只放官方账号的站务帖（LEGAL.5）。这样做是为了避开 Mavrix 案所说的先审后发丢失 DMCA 安全港的风险。
