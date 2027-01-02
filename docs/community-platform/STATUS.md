# STATUS

写于 2026-11-27 16:00 CT · 作者：OMO（tony-ws）。OMO 每完成一个任务改写本文件，并在 [STATUS_LOG.md](STATUS_LOG.md) 末尾追加一条。证据标签定义见 [README.md](README.md#证据标签)。

`next_task_id: D-79（进行中：P codex/community-told-20270105、R codex/community-console-away-20270105 从 main 0919745e 起，Q codex/community-titles-english-20270105 等 T 进 main 后的 main；三个草稿 PR，base main；三条迁移；本批不接 BACKLOG）。D-78 已收尾：第三十批 #435、#438 已合并，#439 待 supervisor 合并；合并后受监督的 H5；无迁移`
`latest_batch: appendix/batch/FINAL.md`

D-78 第三十批：第 0 至 32 项完成（第 32 项收尾见 STATUS_LOG L1016），没有【跳过】；软限内没有砍（第 29、28、11、23 项都做了）。裁定 9 的各项不在本批。K、M、T 各一个草稿 PR（base main），没有迁移、没有 SQL、没有新依赖，服务端只有 K 改 api/admin/index.js；范围外由 supervisor 点名放行的两个文件：app/src/composables/ownedLoading.ts（K 修 admin-feedback-journeys :51，T 把 300 毫秒限在 H5）、app/src/composables/useCampusSpots.ts（M，m1 裁定第 4 点）。K 从 main cab54496 起，第 2 推前并入带 b1 的 main 并做第 4 项 c；M、T 在 supervisor 说四条分支进了 main 后从 bc14b729 起。推送前检查照 supervisor 在 #436 之后的改动：类型检查、两个构建、node 三组和本分支改过的 spec，全量公开 smoke 由 PR 的 CI 跑。号池复审：K 四轮（k1 3 个 major、k2 0、k3 0、k4 的 2 个 major 照 supervisor 裁定不成立，supervisor 定 K 收尾）；M 三轮（m1 4 个、m2 2 个成立 1 个不成立、m3 唯一的 major 照裁定不成立，supervisor 定 M 收尾）；T 四轮（t1 5 个、4 个成立；t2、t3、t4 唯一的 major 都是 t1 translate[1] 重提，照 t1 裁定不成立；t2 后 supervisor 定 T 收尾，CI 的 390px 对照红后照他的指示推第三次，CI 第 1 段一条位置断言偶发红后只改测试补推一次、不计数）。

| 分支 | 起点 | head | PR | PR CI | 合并顺序与之后的发布 |
|---|---|---|---|---|---|
| K codex/community-console-20270101 | cab54496（之后并入带 b1 的 main 60cb9db3、05787777、bc14b729、6a94af70） | 0cb04475 | #435 已合并（main 45c9768b） | 53246742396：全部通过 | 已合并；合并后受监督的 H5 |
| M codex/market-repairs-20270101 | bc14b729（之后并入 main 6a94af70、45c9768b） | b596a167 | #438 已合并（main 0919745e） | 53264093386：全部通过 | 已合并；合并后受监督的 H5 |
| T codex/community-talk-20270101 | bc14b729（之后并入 main 45c9768b、0919745e） | c39250a2 | #439 草稿，合并由 supervisor 定 | 53301526970：全部通过 | 合并由 supervisor 定；合并后受监督的 H5 |

D-75 第二十九批：第 0 至 35 项完成（第 35 项收尾见 STATUS_LOG L1000），没有【跳过】；软限内没有砍。第 5、6、11、13、14、15、16、30、31 项照裁定 9 不在本批。A、C、B 各一个草稿 PR（base main），没有迁移、没有 SQL、没有新依赖，服务端只改 api/share.js 与 api/share-post.js。A、C 从 main 8c2667be 起，第一次推送前并入 main 30abb3cb（含 #420、#419）、d8c28cc1（#426）与 9427bf02（#427）；B 在 A、C 各推一次后从 9427bf02 起（L953、L955）。号池复审：A 第 1 轮 1 条 major、C 第 1 轮 1 条 major，A 共五轮（a1 至 a4 有 major，a5 0 个 major；另有推送前只读审查五遍），C 两轮（c2 0 个 major），B 三轮（b3 0 个 major）。代码推送：A 5 次（supervisor 把上限加两次，L989），C 2 次，B 3 次；最后一次并 main 由 supervisor 用 update-branch 做。

| 分支 | 起点 | head | PR | PR CI | 合并顺序与之后的发布 |
|---|---|---|---|---|---|
| A codex/community-keep-20261231 | 8c2667be（之后并入 main 30abb3cb、d8c28cc1、9427bf02） | 42eee3c5 | #428 已合并（main cab54496） | 53139710821：全部通过 | 已合并；合并后受监督的 H5 |
| C codex/community-steps-20261231 | 8c2667be（之后并入 main 30abb3cb、d8c28cc1、9427bf02） | 89d96650 | #429 已合并（main 4d411293） | 53089571598：全部通过 | 已合并；合并后受监督的 H5 |
| B codex/community-saved-20261231 | 9427bf02 | c593187e（PR 头 754b5d4a，含 main 4d411293） | #430 已合并（main 870c3860） | 53125779273：全部通过 | 已合并；合并后受监督的 H5 |

D-70 第二十四批：第 0 至 17 项完成（第 17 项收尾见 STATUS_LOG L859），没有【跳过】，软截止之前进了最终门禁，没有砍。V、T 各推送 1 次，各一个草稿 PR（base main）：V 从 main 3a45256a 建，是 V1 至 V8 十五条客户端与接口修复，不加迁移，审查四轮，之后照 supervisor 的指示两次 `merge --no-ff` 并入 main（28d0a810、a96f0f4a，L844、L848）；T 从 S 的 head 59a11aca 建，是迁移 K（20261223073549，六节：连发照片动态不判重复、搜索订阅按词匹配、报价重发不变两份且删号不再死锁、举报组每个人的理由可见、过时约见不能接受、不再提醒落选买家，只换函数体加一个只读函数）与它要用的接口、页面，三份 _ops、根 RUNBOOK K 节与登记，之后并入 S 的 head a81c583f，再以 `-s ours` 并入 main a96f0f4a（树不变）。状态：K 已上两库，#405、#404 均已合并（main b8b804f5）；V 照 #404 复审又推送 1 次（8f7f4043），补的四处见 STATUS_LOG L860。门禁、两审一驳与 sha256 见 STATUS_LOG L830 至 L859 与 FINAL 第二十四批。材料：第一次推送 95caf2f4，FINAL 第二十四批与本文件同一提交（追加前材料 HEAD 95caf2f4）。

| 分支 | 起点 | head | PR | PR CI | 合并顺序与之后的发布 |
|---|---|---|---|---|---|
| V codex/community-audit-fixes-3-20261223 | 3a45256a（之后并入 main 28d0a810、a96f0f4a；supervisor 并入 798fdf93） | d2b8b776171577dad2df8bcfb6a2ebef08a9ca46 | #404 已合并（b8b804f5） | run 51383174836：success | 不依赖数据库；合并后受监督的 H5 |
| T codex/community-write-retries-20261223 | 59a11aca（S 的 head，之后并入 a81c583f 与 main a96f0f4a） | a408e4c4 | #405 已合并（798fdf93） | run 51347647222：success | K 已上两库，#405 已合并 |

D-69 第二十三批：第 0–14 项完成（第 14 项收尾见 STATUS_LOG L825），没有【跳过】，软截止之前进了最终门禁，没有砍。S 推送 1 次、U 推送 2 次（第二次是 supervisor 复审 #403 成立的两处，L822），各一个草稿 PR（base main）：S 从 #400 的 head bc8f0461 建，是迁移 I（20261223014705，5 个以上字母数字的拉丁关键词命中之后再核一次词的边界，只会减少命中，词表不变）与迁移 J（20261223014707，enforce_chat_block_boundary 对商品删除的级联置空与待定报价取消两种 UPDATE 放行，拉黑之后仍能删商品、标已售），各三份 _ops、根 RUNBOOK I、J 两节与登记；U 从 main 3622ebdf 建，是 U1–U9 九条客户端与接口修复，不加迁移。I、J 都没有应用到任何托管库。门禁、两审一驳与 sha256 见 STATUS_LOG L808–L825 与 FINAL 第二十三批。材料：第一次推送 b24a21bc，FINAL 第二十三批与本文件同一提交。

| 分支 | 起点 | head | PR | PR CI | 合并顺序与之后的发布 |
|---|---|---|---|---|---|
| S codex/community-moderation-block-20261223 | bc8f0461（#400 的 head） | 59a11aca | #402 草稿，叠在 #400 上 | run 51244227629：success | 在 #400 之后合并；之后 I、J 按 H→I→J 上两库（staging 先、生产后） |
| U codex/community-audit-fixes-2-20261223 | 3622ebdf | 3e62f3ec | #403 草稿 | run 51269654066：success | 不依赖 S；合并后受监督的 H5 |

第十五批交付时的记录（现况以本批开工背景为准）：D-61第十五批已完成：P3/P4已由supervisor squash进main（e46606b1、a60aa563）并发布到生产H5，五条迁移两库已应用并VERIFY（见「第十五批开工背景」）。三个代码分支都从a60aa563起、保持草稿：#385（1a5dd986）跟上main并补四条活动路由的STUB_READS，PR run 46059363614 success；campus（fac3b935，草稿PR #388）带迁移C、三份运维文件和默认关的学校刷新worker，C按L584冻结、未应用到任何托管库；followups（8d0e308c，草稿PR #387）只改第十四批的测试尾巴。FINAL第十五批与本版同一提交；收尾的STATUS_LOG是第三次材料推送。

D-60已完成：FINAL第十四批与STATUS同提交6fa22a3，L551收尾9720953；目标已结束、提醒已取消。FINAL第十四批不改，更正追加在STATUS_LOG L556–L558，并写进FINAL第十五批②。

D-58已完成：FINAL与STATUS同提交baa2695，L369收尾7ecac74；目标已结束、提醒已取消。第十二批FINAL不改，第十三批另写更正。第十二批P4基线fe80882c的门禁、SQL与终审结果仍见L358–L369。

## 第三十一批开工背景（D-79 第 0 项，逐字照录）

The owner agreed to notices for removed content and cancelled events, English topic titles, and five minutes away from the console. Three more changes waited for a migration.

## 第三十批开工背景（D-78 第 0 项，逐字照录）

This batch comes from a reading of the code on 2027-01-01 and from what earlier reports left open. Nothing was tried in a browser, a phone, the mini-program or a real store. No stored data is repaired.

## D-78 本批不做与已知限制（D-78 第 32 项要求写明）

- 第 8 项 a：接口不回结案的时间；「全部」里已结案的卡片写最近一条举报的状态和举报人，不是结案的时间或处理人。
- 第 12 项 b：会员读不到通知里写明处罚的键，受限页从「申诉被驳回」的通知和本人其他带申诉说明的处罚推出来；两次读取有一次失败就照旧显示今天的文字；同一处罚已知被驳回后，页面开着时不再重读，换账号才清。
- 第 15 项 a（号池 m3 minor，supervisor 定 M 收尾）：出价或约见已接受、拒绝并写进去以后，写入之前发出的读取更晚回来、后来那次读取又失败时，卡片暂时回到待处理，直到下一次读取；main 上也一样。
- 第 19 项（号池 m1、m2、m3 minor，supervisor 裁定不改）：解除屏蔽的答复先到、之前一次读取的拒绝后到时，右栏仍停在不可用。
- 第 20 项（号池 t1 minor，supervisor 裁定不改）：答复丢了、其实已存下的回复，回来重读后会出现在列表里，框下面仍写着没发出；点重试会认出它，不会重发。
- 第 29 项：窄于 390px 的手机上，名字、校园标记和 Edit 放不下时挪到头像下面；上限 389px 照 supervisor 在 WebKit 上量的数。
- App.vue 的登录中、设置页、恢复资料页仍自己直接调加载遮罩（设置页收起遮罩后立刻弹对话框，300 毫秒的遮罩会压住它）。
- 从链接打开话题末尾附近的一条回复，约 220 毫秒后那一行下移 6px（入场动画结束时列表变短；与本批的改动无关）。
- 第 29 项：从 390px 起，字体比手机自带的宽出一成左右时，校园标记和 Edit 仍可能碰到，和 main 现在一样（supervisor）。
- 第 28 项：浏览器拒写 UNI_LOCALE 时，uni 自带的文字（菜单里的「取消」）保持 uni 自己选的语言（supervisor t1 裁定）。
- 裁定 9：等下一次数据库改动的、等负责人定的、搜索词和收藏超过一百条、回复面板后面的菜单与几处注释（原因见 FINAL 第三十批 ⑦）。

## 第二十九批开工背景（D-75 第 0 项，逐字照录）

D-73 is on main; D-74 is not decided yet. This batch comes from a reading of the code on 2026-12-30 and 31: what is still open from earlier reports, and where somebody who looks for a room, a ride or a bicycle, asks a question or answers a message finds typed text gone or no next step. Nothing was tried in a browser, on a phone or in the mini-program. No stored data is repaired.

## D-75 本批不做与已知限制（D-75 第 2 项 g 与第 35 项要求写明）

- 第 2 项 g：发送的答复丢了、页面又离开时，留存的文字会回来，虽然它可能已经发出去了。
- 第 2 项 g：发送途中浏览器丢掉的页面，文字也丢了。
- 第 2 项 g（A 第 1 轮审查后记入，AD1）：发送途中又打开同一话题或回复面板、随后发送被拒，被拒的文字下次打开才回来；在此之前那个框里打了新字，就被覆盖。
- 第 2 项 g（A1 实现时发现）：发送失败时读者已改选回复对象，留存的是旧文字和旧对象。
- 第 2 项 g（A1 实现时发现）：话题已不能回复时，留存的文字看不到，能回复后再出现。
- 第 2 项 g（号池第 1 轮 minor）：同一标签页里叠开同一话题的两页共用一条留存文字；上面一页发出后，下面一页的框里可能还留着这段字。
- 第 2 项 g（号池第 5 轮 minor）：话题页在「没发出去」重读回复时离开，旧页仍会把那段文字补发一次（面板不会）；话题页重读期间改选回答对象，下次打开回复条仍是原来那条；所回答的那条已删时，第一次点发送只提示已删，要再点一次才发到话题。
- 第 2 项（不在这里）：回来之后的「没发出」提示；同一话题开在两个标签页。
- 第 3 项（号池第 1 轮 minor）：保存进行中按浏览器返回、又在写入落库前重新打开，新页会放回一份随后就已保存的表单。
- 第 3 项：按返回前最后约 100 毫秒打的字，离开前的改动检查看不到；保存已落库途中按返回离开的资料页，留下的表单会丢。
- 第 4 项：话题页回复框在手机上要换行，只能用带 Shift 的键盘或粘贴；回复面板的键盘键本批不改。
- 第 10 项（不在这里）：以前存下的订阅搜索不改（B 已合并，照旧）。
- 第 12 c 项（【OMO自决】，L969、L972）：订阅打开市场时价格照保存的原样放回，也可高于筛选框自己输入时的 1,000,000 上限；筛选面板对仍是订阅放进去的价格不报错，不改就能「应用」；会员一改这一栏就照旧检查。重置筛选、换账号、打开另一条订阅时这个标记清掉。文案和上限都没改。
- 第 28 项（号池 C 第 2 轮 minor）：双栏消息页里，在对方主页取消屏蔽、请求还没答复就返回，右栏可能停在「会话不可用」，要离开消息页再回来；单独的聊天页会自己重开。
- 裁定 9：第 5、6、13、14、30 项以后做；第 11、15、16、31 项等发布负责人（原因见 FINAL 第二十九批 ⑦）。

## 第二十七批开工背景（D-73 第 0 项，逐字照录）

D-72's A, B, C and S are on main. This batch comes from the sixth audit (2026-12-25), read again on 2026-12-29 against main as it is now: what a visitor can do when nothing is found, and what the person on duty needs to hear of a report, to see it whole and to act on it. Items 4, 5 and 9 and the console's sheet were tried in a browser on a copy of the code, item 6 in unit tests, Q on a local replay of all migrations; no mini-program, phone or hosted database. Item 15 comes from the review of #414 and was tried in WebKit on a copy of the code. No stored data is repaired.

## 第二十六批开工背景（D-72 第 0 项，逐字照录）

D-71's three PRs are merged; L and N are on both databases. This batch comes from the fifth audit (2026-12-24): what a newcomer meets in the first days. Each proposal was checked twice against the code, by reading only: no test, build, browser or phone. No stored data is repaired.

## D-72 本批不做与已知限制（D-72 第 1 项 f、第 6 项 d、第 13 项 c 要求写明）

- 第 1 项 f：未登录、从链接进来的手机读者，只有话题页的页头有语言按钮；商品、卖家、活动和板块页本批不加。
- 第 6 项 d：新手指南没有单独的读取；没有置顶的指南一旦不在首页读到的那批话题里（useCommunityHome.ts:96），仍会从首页离开。
- 第 1 项 a（supervisor 复审后补）：登录成功的人不再算首次访客，此后刷新或直接打开地址都留在原页；未登录停在收件箱时仍不记。
- 第 6 项 a（supervisor 复审后裁定）：置顶是运营者自己的选择，置顶的官方话题不受“官方话题最多三条”的上限；community-home-sections.test.mjs 里原先断言“较旧的置顶官方话题不上首页”的那一条预期被这条裁定推翻，只改了这一条，其余用例不变。
- 第 13 项 c：话题草稿在 H5 上刷新或关页后保留，但有三条限制：用 blob 地址暂存的照片可能丢失；微信里划走页面的情况没有试过；同一账号开两个标签页时，旧标签页里还开着的编辑器不再盖掉或删掉另一个标签页后来存下的草稿；旧标签页自己后来写的字，关掉时不存（PR #417）。
- 第 14 项 c（S 审查后记入）：设置里切换邮件提醒成功后，开关就地更新；如果那一刻恰好有一次资料刷新在途、并且读的是切换之前的资料，开关会显示旧状态，直到下一次资料加载为止（数据库里是对的）。D-72 要求 useAuth.ts 不动，本批不在设置页里另加防护。

## 第二十五批开工背景（D-71 第 0 项，逐字照录）

D-70 的两个 PR 都已由 supervisor 在号池上复审：#405（K）没有发现，已合并；#404 提出的几条已改，已合并，最后几条小的收进第 13 项 g。G、H、I、J、K 都已上两库。本批来自 2026-12-23 的第四轮排查，按七个方向（卖家与评价、内容多了以后、时间、滥用、外部预览、多设备、运维告警）提出 18 条，由第二个子任务逐条复核，15 条成立，supervisor 又对过代码；另外收进 FINAL 第二十四批 ⑦ 里的第 9、12、13、14、15 条。本批不修存量数据。下面几个函数在 staging 与生产上的 md5(prosrc) 一致：enforce_public_write_payload_boundary 69c9510d4a9a8d0d4ec7f90d549b9e7a、propose_meetup（5 个参数）f12395a1a79372db206037846e552d84、reschedule_accepted_meetup（5 个参数）9dc04ae646fe8daeb64fc82c5100f550、finish_listing_translation fc9a21ef09f6d6bbaa292d72a79a3ddd、release_notification_email_delivery bd4699084b7f287436eeae97e9e29a7e、capture_report_target_snapshot 299b759951355b171870963af375c3f8、handle_new_user 682952153ab8cf2f8bc4a3b72da23177；K 之后 make_offer（4 个参数）c8aac4363588760326680d528cb6fc33、respond_to_offer（5 个参数）09ba7920ed5fa6d9900e7e0c8b66f2ce、respond_to_meetup（6 个参数）e57f36342fa8fdb810c5b9ec6c3b9b09。线上另有旧参数个数的重载，成员已无执行权限，本批不动它们。

## 第二十四批开工背景（D-70 第 0 项，逐字照录）

D-69 的两个 PR 都已由 supervisor 在号池上复审：#402（I、J）五个方向没有发现，U 是 #403，五个方向提出 3 条、成立 2 条，都已修好（3e62f3ec），已合并。本批的服务端补漏来自前两轮排查和 12-23 的第三轮，都已逐条复核过；第 1、3、5、6 项的现状由 supervisor 在回放了整条迁移链的 PostgreSQL 17 上跑出来过。它们是补漏，不是止血，本批不修存量数据。第三轮排查按七个方向（一笔交易、商品类型、新人、通知、隐私承诺、桌面、无障碍）提出 17 条，全部经第二个子任务复核成立，supervisor 又逐条对过代码；本批把 17 条都收进来，要动数据库的两条在 T，其余在 V。相关函数在 staging 与生产上的 md5 一致：rl_posts_before_insert 9a9c58f8ae22fc7785f85cead870e834、process_listing_notification_job bee8499dcd3ffc8633865737cb26a3d3、make_offer(uuid,numeric,uuid,text) 1bbf7069e0ed4019eea3ee95019abb44、respond_to_offer(uuid,text,uuid,numeric,text) b762965ef122f0458af8f5c51f378dd2、admin_get_report_detail acaae3fedb31e79a867e7a685ad326b5、respond_to_meetup(uuid,text,uuid,text,timestamptz,text) 353c3c3191ed8b96aeb5e3daedfe52da、seed_digest_reminders(integer,integer,integer) 00fd09e3bee950f43b7d85aadb5efb44。发布负责人的授权范围照 D-68 第 0 项第二段：生产库迁移仍逐次问他。

## 第二十三批开工背景（D-69 第 0 项，逐字照录）

D-68 的三个 PR 由 supervisor 在号池上按六个方向复审：#398、#399 没有发现；#400 有一条次要发现——商品有一个待处理的报价、双方事后拉黑过，卖家就标不了已售，因为取消报价那一步会触发 `enforce_chat_block_boundary`。基线上这个卖家本来也标不了，所以 H 不改，由本批的 J 从根上修。#398 已合并为 6e07f4b3，#399 已合并为 9ccd071f；之后 12-22 新公布的 GHSA-67xj-gfww-g738 让 main 的依赖审计变红，#401 把 postcss-selector-parser 升到 7.1.8，main = 3622ebdf。#400 的分支由 supervisor 并入了 main，迁移 H 与它的 _ops 一个字节没变，仍是草稿，等 G、H 上了 staging 再合并。supervisor 核这条时又查出两件线上现有的缺陷：① 双方拉黑过之后，卖家删不掉聊过的商品：删商品时外键把 conversations.item_id 置空，这次 UPDATE 同样被挡下；已在一次性的本地 PostgreSQL 里用和生产 md5 相同的函数体复现。② 英文关键词是在去掉空格的文本上按子串比的，`Please come`、`The house comes with`、`For example`、`since start`、`everyone who replied` 都会被拒，已用生产函数只读核过。发布负责人的授权范围照 D-68 第 0 项第二段：生产库迁移仍逐次问他。

## 第二十二批开工背景（D-68 第 0 项，逐字照录）

- 第一段：D-67 的 PR #397 由 supervisor 独立复核后，于 2026-12-22T16:53:53Z 带 --match-head-commit 9c3152bc649e7678da66d17774d1a38a678c51a8 squash 合并，main = 053fc54ad979ba21cdd87a1628bec0f96b9ad015，树 a674710d 等于 9c3152bc 的树。复核做了：PR CI 日志逐项读数（边界 3200 条里 3199 过、0 失败、1 跳过；公开 smoke 822 过、6 跳过）；干净工作树里 145 条相关测试全过、type-check 过；18 条变异全部按预期变红；Chromium 里首读三例在 head 上全过，把模板修复改回去后前两例变红。main push run 51115502832（head 053fc54a）第 1 次七个 job 全绿。053fc54a 的受监督 H5 发布在本条写入时还没有做，归 supervisor。远端分支 codex/community-plaza-visible-20261222 仍在，删它要发布负责人放行。
- 第二段：2026-12-23（北京时间）发布负责人允许 supervisor 这几天连续迭代：评审过的 PR 可以合并，受监督的 H5 发布可以做，下一批可以直接派；生产库迁移、对外发送、删除和花钱仍逐次问他。本批范围来自 supervisor 在号池上做的一次只读全面排查（基准 053fc54a，九个方向，每个方向一个查找、一个反驳）：报 16 条，反驳后留 14 条，本批做 12 条；L5 删号那条等发布负责人，纯图片动态的重复检查见裁定 3。

## 第二十一批开工背景（D-67 第 0 项，逐字照录）

- 第一段「D-66 收尾之后的现场（supervisor 2026-12-22 核实，OMO 照录）」：
  ① supervisor 在 detached 的 54e1174a 上独立复核 D-66 的交付：R 对 156c5bde 只改 README.md、RUNBOOK.md、app/build-compat/watch/watcher.test.cjs、scripts/community-release-checklist-boundary.test.mjs 四个文件，supabase、scripts/fixtures、.github、vercel.json 零 diff；清单测试单跑 7/7 过，三条变异（F 之后加一个空迁移、改 E 段那句、删开关节生产那行）各只让对应的一条红，还原后干净；W 测试单跑 4/4 过，五十轮 0 失败；把确定性测试的循环改写去掉，它红在 Timed out: file edit（4059 ms）；R 的 diff、两个提交说明、PR #396 正文和材料三次推送的公开文字扫描都干净。
  ② 发布负责人 2026-12-22 弹窗选「现在合（推荐）」后，supervisor 把 #396 转 ready，带 --match-head-commit 54e1174adb9fb3368417ea3d2c0f9d7388963b59 squash 合并（2026-12-22T02:03:21Z），squash 正文只列两个提交标题：main = 291f13a7fcb8b06f746b9afb93886fc0bda66829，唯一父提交 156c5bde，树 e3edc78e 等于 54e1174a 的树。
  ③ main push run 50950295704（head 291f13a7，2026-12-22T02:03:24Z 创建）第 1 次七个 job 全绿（Production release readiness 02:39:55Z 结束），审计执行并通过；两个 smoke job 各用 30–36 分钟，与以往相当。
  ④ 2026-12-21 main 上的定时 CI run 50871878332（head 156c5bde）success；同日另两个 run（50829805462、50829802235）是 Dependabot 的更新任务，不是 CI。
  ⑤ Vercel 上最新的生产部署仍是 156c5bde 那次（2026-12-18T03:53:03Z，D-66 第 0 项 ⑥ 的发布）；291f13a7 没有生产部署，照 D-66 裁定 8 不需要：#396 只改文档和两个测试文件。
  ⑥ 远端分支 codex/community-release-records-20261218 仍在（tip 54e1174a）；删它要发布负责人另行放行，OMO 不推、不删它。材料分支 codex/community-plan-v5 = 615145ea，D-66 收尾之后没有别的提交。
- 第二段「发布负责人定的和本批范围来源」：2026-12-22 约 02:00Z 的弹窗，发布负责人选：PR #396「现在合（推荐）」；D-67 范围「三处一起做（推荐）」，即 FINAL 20 ⑦18（广场列表在读取结束之前显示空状态）、⑦10（动态与两处评论框用 trim 判断是否为空）、⑦11（商品预览用 trim 判断标题与描述）三处一起做。⑦10、⑦11 改变用户看到的表现的几处细节，由 supervisor 代定（裁定 3、4、5，记 FINAL 21 ⑧），PR-P 合并前发布负责人在合并弹窗里再看一次。

## 第二十批开工背景（D-66 第 0 项，逐字照录）

- 第一段「D-65 收尾之后的现场（supervisor 2026-12-18 核实，OMO 照录）」：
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
- 第二段「发布负责人定的和本批范围来源」：2026-12-18 约 03:40Z 的弹窗，原选项：生产 E、F 选「现在跑 E 再跑 F（推荐）」；H5 选「E、F 之后发（推荐）」；成员开关选「两库都开」，这个选项的说明原文「你确认有人 48 小时内处理举报、没有小程序版本在用户手里；我在 H5 发布核完后先开 staging 再开生产，每次开完跑检查」。supervisor 把它记为「成员开关条件第 2 条已确认」，不算答复了 D-28（没有指定轮值伙伴，也没有每周小时数）。2026-12-18 04:16Z 发布负责人答「开 D-66」：本批范围 = 发布记录、清单测试的已发布节、W 测试的竞态、FINAL 19 ⑦ 的去向、材料。

## 第十九批开工背景（D-65 第 0 项，逐字照录）

- D-64 收尾之后的现场（supervisor 2026-12-16 核实，OMO 照录）：
  ① #392（E）、#393（F）是 OPEN 草稿，head 分别是 61ab1d99、670ae84d；都没有合并，也没有应用到任何托管库。supervisor 写好并测过一份合并脚本，由发布负责人在本批期间任何时候都可能跑：先合 #392，再照 D-64 第 8 项 f 把 F 的分支并上 main，再合 #393。跑完后，main = 6eb48293 + 一个树等于 61ab1d99 的 squash + 一个树等于 670ae84d 的 squash；F 的分支 head 是第一父 670ae84d、树等于 670ae84d 的 merge commit。
  ② supervisor 执行脚本用的 SQL 端点以数据库属主身份执行（staging 只读核过：current_user、session_user 都是 postgres；VERIFY_F 调用的两个 private 函数属主是 postgres）。只读角色能否执行它们，没有在托管库上测；说它不能，依据是 F:40 的 REVOKE。
  ③ E、F 的执行脚本都在各自钉住的提交（#392、#393 的 squash）上读 RUNBOOK 节并核 SHA-256；main 上之后的 RUNBOOK 改动不影响它们。
  ④ W（communityEvents.ts:5，26 个码位）包含 String.prototype.trim 删掉的全部码位，所以 x.trim() 为空时 hasVisibleText(x) 一定为 false。
  ⑤ node-semver advisory GHSA-rfgr-cjwv-66j6 于 2026-12-15T21:16:58Z 发布。它之前最后一次 schedule run（2026-12-15T06:14Z，6eb48293）的审计步骤通过。#392 合并后 main 的第一次 push run，预计只因这一条 advisory 在审计步骤失败；D-64 第 8 项 f 允许这样，直到依赖 PR 合并。
  ⑥ F 的独立评审（四个视角）0 blocker、0 major，4 条 minor m1–m4；它们和 FINAL 18 ⑦11–14 是本批范围。
- 发布负责人定的和本批范围来源：自 2026-12-15 起发布负责人在考试，请 supervisor 定所有不需要他本人的事，合并、托管库操作和发布仍等他；2026-12-11「全部照建议（推荐）」，含 ci.yml 的过时注释不改（ci.yml 保持零 diff）。本批范围 = F 评审的 m1–m4 + FINAL 18 ⑦11–14；⑦15 条件未到。

## 第十八批开工背景（D-64 第 0 项，逐字照录）

- D-63 收尾现场（supervisor 2026-12-16 核实，OMO 照录）：
  ① PR #392（E）：草稿、OPEN、head 61ab1d99，两次 PR CI 全绿；独立评审 0 major、7 minor（教训见裁定 7）；未合并，未应用到任何托管库；合并和两库发布等发布负责人。
  ② E 的执行脚本已由 supervisor 写好、本地测过、两轮评审 0 major。
  ③ 三条 D-62 分支（codex/community-b15-followups-20261207、codex/community-campus-import-20261207、codex/community-campus-client-20261207）已删；删前核过 tip 等于已合并 PR 的 head，且没有开着的 PR 引用它们。
  ④ main 仍是 6eb48293；材料分支 43b008ea。
  ⑤ 两库只读聚合计数（2026-12-16 约 10:15Z；先核类：Z_E 4173 个码位、U+180A 不在类内、U+FEFF 归 W、content_moderation_check 为 STABLE）：话题、旧动态、评论、商品及其 i18n 值的每个字段里，含任一 Z_E 码位的值，两库都是 0 个；所以 full_ignorable_required、legacy_space、emoji_sensitive、moderation_newly_blocked 都是 0。只写这些 0 和时刻，不写行数。非 object i18n 的形状查询没有跑，F 用不到。
- 发布负责人定的（弹窗原选项）：2026-12-11「只做成员活动，OMO 先起草（推荐）」，话题、评论、商品留到后一批，即本批；2026-12-11「全部照建议（推荐）」，含 ci.yml 的过时注释不改；自 2026-12-15 起在考试，不需要他本人的事由 supervisor 定，合并、托管库操作和发布仍等他。

## 第十七批开工背景（D-63 第 0 项，逐字照录）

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

## 第十六批开工背景（D-62 第 0 项，逐字照录）

- 现场（supervisor 2026-12-04 00:25Z 实查，2026-12-07 11:30Z 复核）：main = c3b6ae6b（#388 squash，2026-11-28T01:52Z），之前依次是 #387 4ddd2a61、#385 e53505a9、#380 a60aa563。三个 squash 都带 --match-head-commit；树：e53505a9 = 1a5dd986 的树 e37a8461，4ddd2a61 = 999999db 的树 38a5dc9b，c3b6ae6b = 2aaa624a 的树 daf083ff。main 的 push run 46089334963、46092456481、46095270119 七个 job 全绿，之后的定时 CI run 46523247981（2026-11-30）success（12-06 三次 Dependabot Updates 失败，不是 CI）。三条已合并分支没删。supervisor 2026-12-07 11:30Z 复核：main、生产 H5、材料分支 e535c8a9 都没变。
- 生产 H5：dpl_4ofAJcMtE8FfXZDVNJmyg5WuYDSd（c3b6ae6b），2026-11-28T02:24:27Z READY，两个正式域名自动指向它，www 02:24:35Z 切换；回读 deployment-identity、首页、广场、活动页 0 错误，background-jobs 每分钟 200。回滚目标 dpl_H8f7D4i8pzVfK3Gzcnoybfhp7FJw。
- 迁移 C 在 main，没有应用到任何托管库。Eric 11-27 定：C 和 D 在同一次受监督执行里依次应用，逐库放行。
- 开关：回复通知、成员活动两库都关；COMMUNITY_SYNC_CAACI_EVENTS、COMMUNITY_SYNC_CAMPUS_EVENTS 都没设；E6 没设；CAMPUS_CALENDARS = []。两个开关在两库都跑完 C+D 发布节第 9 步之前都不开。COMMUNITY_SYNC_CAMPUS_EVENTS 永远不设，本批删掉读它的代码。
- D-33（Eric 2026-11-28）：白名单先开 3715（ISSS），不先问 ISSS；被要求就在 24 小时内下架并删库；7 不开。6 小时自动复查不开：robots.txt 的 `Disallow: /ical` 按前缀覆盖 /icalGmail/；改成版主粘贴链接时抓一次加版主手动刷新。只存标题、起止、地点、场次数、日历 id、活动 id、上次核对时间；不存 DESCRIPTION、ORGANIZER、CONTACT、URL 属性和图片。署名「来源：<日历名>，University of Illinois Urbana-Champaign 公开日历」；标签中性样式，旁边写「非学校官方，与学校无隶属关系」；显示「最后核对时间，以原页为准」；不进广告位、付费置顶、推广邮件；UA 写站名和站点联系地址；关于页留联系地址。
- 11-28 实测（Eric 11-27 授权，13 次请求，supervisor 发）：/icalGmail 的 404 一律是同一个 683 字节的 Tomcat 页，「撤下」「id 错」「日历错」「日历不存在」逐字节相同；已结束的活动仍 200；系列保留已结束场次（7/33564089 共 228 场，236,896 字节，是 262,144 的 90%）；样本里没有 RRULE、RDATE、EXDATE、RECURRENCE-ID、STATUS、SEQUENCE；3715 的每周咨询各是独立 id、一个 VEVENT；c3b6ae6b 的解析器把 7/33564089 整条判 bad_ics（第 1 场全天开始配更早的带时间结束，先在 api/_campus-ics.js:28–30 判错、经 :72 返回，不是 :102）；SUMMARY 里的 `\"` 原样保留；LAST-MODIFIED 不稳定；发出的请求 URL 就是 fetchCampusEvent 的 `/icalGmail/<cal>/<id>.ics?hourOffset=0&timeZone=America%2FChicago`，都是 200 或 404。`/detail/<cal>/<id>` 路径式从没请求过；列表页上的链接是 `/detail/<cal>?eventId=<id>`。
- 第十五批核查：0 blocker，3 条 major 复现后降为 minor。本批修的：report-views 定位（第 2 项）、k5 大小写（第 5 项 a）、发布节的五处缺口和 _ops 哈希没钉（第 4 项）、回放后钩子不传 rc（第 1 项 g）、REGRESSION_C 没有非 campus 行（第 3 项 REGRESSION_D 第 15 例）、学校设计的 M1、M2、m1、m2、m6、m8（第 3 项 D）；m5、m9（worker 的 429 和白名单外日历）随第 5 项 g 删 worker 路径消失、材料五个日志名和三处记录、STATUS_LOG 删行检查改成逐字节前缀 cmp、四条过程记录、npm 预测不成立、L581 补证（第 8 项 a）；#385、#387 的 PR 正文已由 supervisor 改正。m4（函数级 SET statement_timeout 不起作用）、m7（被拒不写 last_seen_at）只写进 ENGINEERING（第 8 项 b）。m3（顺延判据假设单条 ICS 保留已结束场次）：11-28 实测成立（7/33564089 共 228 场，61 场已结束），不改代码，写进 ENGINEERING §9.3。根 RUNBOOK:1076「Seen only in Sentry and the worker response」（worker 响应里没有 code）随第 4 项 e 整节改写消失；根 RUNBOOK:1003 CAACI claim_failed 一行「the SELECT above still shows the previous run」的措辞、清单测试不管时间戳早于 RELEASED_THROUGH 的新迁移（总数由 release-migration-count-boundary 钉住）本批不改，记进 FINAL ⑦。
- 用号：OMO 主会话不变（5.1.84，claude-opus-5-5 xhigh，Claude 在前）；号池规则照 D-61 第 0 项（各 Claude 号 7 天 85%，login-3 排最后）。Eric 12-07 要求尽量用号池跑任务：本批起草和审阅由 supervisor 用号池跑，OMO 主会话只执行。公开材料只写槽位名。

## 第十五批开工背景（D-61 第 0 项，逐字照录）

- 现场事实（supervisor 2026-11-27 约 09:00Z 实查，UTC）：合并链是 #386 → 30d847e1（2026-11-26T04:44:02Z，两个 smoke job 的上限 45 → 70 分钟）；#379 → e46606b1（05:57:05Z，审过的 head 8e45b5d3，树 e09ac890）；#380 → a60aa563（06:31:59Z，审过的 head 8dd4c8c1，树 c199d177；8dd4c8c1 是 962f785b 加 supervisor 的 axe 修正 21ab889c、普通合 P3 的 8e45b5d3，再用 `-s ours` 记下 e46606b1）。21ab889c 不是 main 的祖先，它的内容随 a60aa563 进了 main：app/smoke/community-event-desktop.spec.ts 和 community-event-freshness.spec.ts 里四处把整份 visual audit 跟 `axe: []` 比的断言改成 `{ ...audit, axe: audit.axe ?? [] }`。main 的 push run 45768847900（a60aa563，七个 job）、45764889702（e46606b1）、45757069295（30d847e1）都是 success。合并过的分支都没删。仍开着的草稿：#385（codex/community-smoke-fixture-20261124，4fc14fff，base main，从 321a916f 起 2 个提交）、#370（材料分支 codex/community-plan-v5，97209532）。
- 生产 H5：dpl_H8f7D4i8pzVfK3Gzcnoybfhp7FJw（a60aa563），www 从 2026-11-26 07:12:04Z 起服务；supervisor 按 docs/SUPERVISED_RELEASE.md 第 5 步只走观察路径核过 deployment-identity。回退办法是 promote dpl_9KmHcW（9171976e）。
- 托管迁移：五条 P3/P4 迁移由 Eric 跑 supervisor 的 17 步执行脚本应用到两个库，PRECHECK、VERIFY 全部通过；第 3、9、16、17 步之后读开关行，两库都是 enabled=false；最后读回 apply_caaci_event_snapshot 的 md5，两库都是 55227c4b42b7ac90e9b1ba34f274b057。账本一律按 name 核，version 是应用时刻，不是文件名时间戳：
  - staging（hygkwxugskijadgfisji，2026-11-26 03:17:42–50Z）：20261120100354 → 20261126031743，20261120122054 → 20261126031744，20261122035253 → 20261126031745，20261123201501 → 20261126031747，20261125004742 → 20261126031748。此前 supervisor 经 Eric 批准补了两条对账：staging_reconcile_20260903070000_function_whitespace（20261126030631，函数空白差异）和 20261003175231_admin_support_email_ledger（20261126031116，生产早已有）。staging 仍缺 20260811140018、20260811143207，另有十几处函数体与生产不同，本批不碰。
  - 生产（04:43:20–28Z）：20261126044321、20261126044323、20261126044324、20261126044325、20261126044326，顺序同上。生产没有那两条对账。
- 开关：回复通知、成员活动两库都是关；COMMUNITY_SYNC_CAACI_EVENTS 没设；E6 COMMUNITY_OFFICIAL_PROFILE_ID 没设，所以 set_post_official 和 create_event_discussion 返回 409（api/admin/index.js 第 1923、1954 行）。生产 community_events 0 行、community_event_sync_state 0 行（2026-11-25 22:43 CST 只读查）。
- 第十四批核查结论：0 blocker；1 major：STATUS.md 第 308 行阻塞第 31 条没照 D-60 第 2 项 f 写（没有「已结：」、门禁日志名和以后补名单的规则），STUB_READS 在 STATUS、FINAL、BACKLOG、RUNBOOK 里一次都没出现。minor 的去向见 FINAL 第十五批 ⑥（第 10 项 f）。另有一处只有 CI 看得见的缺陷：tony-ws 的门禁把 axe 挂在 /dev-env（app/smoke/visual-audit.ts 第 16 行读 `/dev-env/tools/…/axe.min.js`），CI 不挂；OMO 的门禁和 supervisor 的核查都绿，只有按 CI 原样、不挂 /dev-env 跑才看得到 16 条失败，supervisor 在合并前用 21ab889c 修掉。FINAL 第十四批 ④ 第 3 条「托管默认 ACL 未测」已过时：两库的 VERIFY_A、VERIFY_B 都钉了 proacl 并且通过。
- 用号（取代 D-60 第 0 项）：omo 二进制已升到 5.1.84（sha256 前 8 位 14b9dfee；旧二进制备份为 5.1.68），派发时 supervisor 把主会话重启到 5.1.84 续上同一会话，模型 anthropic-subscription/claude-opus-5-5（xhigh）。omo.json 的 7 个 category 都是 Claude 在前、GPT 在后，exclude_models openai/* 不变。Claude 顺序 default → account-2 → account-5 → account-4（11-27 重登）→ account-3（登录过期），各号 7 天上限 85%。ChatGPT 顺序 login-4 → login-5（CAACI 的两个号，11-27 新登）→ default、login-2（SIWC 槽位，登录过期，在 tony-ws 上不能重新授权）→ login-3（Eric 自己的号，Eric 11-27 定「留着排最后」，本批不靠它，只在前面的号都不可用时由 omo 自动轮到）。login-4、login-5 也按 85%（supervisor 按 11-21 的号池规则类推代定，Eric 可推翻，见第 10 项 f ⑧）。supervisor 的 watcher 在 82% 提醒，过线的号由 supervisor 临时排到后面。supervisor 09:00Z 的读数：default 7 天 0%，account-4 41%，account-2、account-5 的读数是 5 天前的；login-4 16%，login-5 0%。OMO 不查用量、不切号、不切模型、不调 account_order、不改 ~/.omo；子任务的类别只用 D-57 第 10 项那 7 个，派子任务一律带 category，不用 subagent_type 代替；失败后最多改派一次；出现 fallback 或换号时记一行。停下以 supervisor 的通知为准，停下时照 D-51 第 1 项把已完成的部分写进 STATUS 和 FINAL。公开材料里只写槽位名，不写人名和邮箱。
- 17d 的号池邮箱表由 supervisor 在 11-27 补到 8 行（权限 600）；OMO 只核 `test -s` 和去掉空行后的行数，不读内容。

## 第十四批开工背景（D-60第0项，逐字照录）

- 现场事实（supervisor 2026-11-24 约 09:50Z 实查，UTC）：main 是 321a916f，#384 于 2026-11-23T19:26:06Z 由 supervisor squash 合入；main 上 run 45248909343（19:26:09Z 起）和 45264381766（20:55:42Z 起）都是 success。生产仍是 dpl_9KmHcW（9171976e）；#384 只动测试，生产不用发布。草稿 PR：#379 P3 4e7bd214（base codex/community-restricted-20261113）；#380 P4 0e7fbc13（base codex/community-p3-20261120）。材料分支 codex/community-plan-v5 在本条写入前是 2540db88（#370）。
- 第十三批验收：supervisor 做了七个维度的独立核查（迁移 A、同步服务端、客户端、校历与视觉、门禁、文档、报告与过程），配对抗复核，最后由覆盖审阅逐项核。没有阻断项；三处 major 复核后都降为 minor：FINAL 第十三批里一个 sha256 写错、缺席计数会溢出、768 来源标签被截断（旧问题）。在 tony-ws 复现了：P4 0e7fbc13 TEST 3054/3053/0/1、pg_skips 0；smoke 768 条 757 passed、10 failed、1 skipped（10 条都是 pages.smoke 巡检，Received 都属于三类 stub 主机报错，其中 4 条在 main 9171976e 上同样失败）；:699 ×60 60/60；L-SQL 186/186、703/855/38/35，VERIFY_A 和它的四个负对照都按要求报出指定项；mpci 主包 1,469,411，event 分包 37,679；manifest 核对通过，五条原冻结迁移逐字节相同。
- 本批要修的：A 的缺席计数没有上限，smallint 会溢出，溢出后每次完整同步都整体回滚（第 3 项）；VERIFY_A 不查 proisstrict 和参数名（第 3 项的 VERIFY_B 补上）；apply、finish 两次 Supabase 调用失败时被记成 CAACI 风格的码（第 4 项）；完整但为空的快照没有自己的码（第 4 项）；同步测试的四处缺口：worker 测试看不见 apply 调用、失败用例不查调用序列、预算用例分不出公式和常量、投影只查了 7 个不该有的键（第 4 项）；活动页页头搜索输入的词交不到广场（第 5 项 W1）；从活动页登录后回不到原页（W2）；详情页、发起页吸顶没有测试（W3）；「上次核对」灰字在加载中、加载失败和往期视图下也出现（W4b）；详情页不分来源都读同步状态（W4a）；768 宽时英文来源标签被截断并被 S2 盖住（W5a、W5b）；胶囊检查只认选择器逐字等于 `.header` 的规则（W6）；校历解析的系列结束时间、按码元截断、地点超长、重复规则四处（第 6 项）；FINAL 第十三批和 #380 正文里一个 sha256 少两位、冻结顺序措辞、L 号、灰字偏差、开关前提、探针结果、scan52 的描述、registerToastHost、768 截断没记（第 9 项）；STATUS 多条过期、材料 RUNBOOK §3 表过期、17d 按分支名对账、根 RUNBOOK 里 E13 悬空（第 1、9 项）；ENGINEERING §9.2 的计数、§9.9 的码、§13 第 13 行码位不全、第 14 行合作组织合同没对齐（第 9 项）；tony-ws 上 P4 目录停在 74caf746（第 1 项）；main 上巡检夹具的 WebSocket 范围和分支覆盖（第 8 项）。
- 账本：生产和 staging 的账本在 20261110 之后都只有 20261112120000、20261114015420 两条；P3、P4 的四条（20261120100354、20261120122054、20261122035253、20261123201501）和本批的 B 都没有应用到任何托管库。
- 用号（照 D-59 第 0 项不变）：ChatGPT login-3 不设上限，用到 OMO 自己在 95% 跳号为止（reset 由 Eric 做，supervisor 提醒他）；Claude 各号 7d 上限 85%，顺序 default → account-2 → account-5 → account-4，account-3 登录过期排最后；ChatGPT default、login-2 登录过期，等 Eric 重新接回。supervisor 09:44Z 的读数：login-3 7d 51%，11-29 14:59 重置；Claude 各号的读数是几天前的（default 88%、account-2 54%、account-4 33%、account-5 9%），以 supervisor 后续的通知为准。主会话上下文 94.6%，会自动压缩（第 1 项先把本条存一份）。用量由 supervisor 看，OMO 不查用量、不切号、不切模型、不改 ~/.omo。子任务的类别只用 D-57 第 10 项那 7 个，派子任务一律带 category，不用 subagent_type 代替；开工只读跑 `omo doctor --models` 核对；失败后最多改派一次；出现 fallback 或换号时记一行。停下以 supervisor 的通知为准，停下时照 D-51 第 1 项把已完成的部分写进 STATUS 和 FINAL。

【supervisor 指示补充，2026-11-24 20:56Z】login-3 7d读数54%，11-29 14:59重置；此为控制通知，OMO未查询用量。

## 第十三批开工背景（D-59第0项，逐字照录）

- 第十二批验收：supervisor 做了五个维度的独立核查（P4.6 迁移、P4 客户端、门禁、P3 与视口后续、报告与过程），最后由覆盖审阅逐项核。没有阻断项，也没有 major。在 tony-ws 自己的目录里复现了：P4 fe80882c 全量 TEST 2981/2980/0/1、pg_skips 0，smoke 729 条 720 passed、8 failed、1 skipped（8 条都是首页、广场、活动页、发起页的浅色深色巡检，Received 每一行都属于三种 stub 主机报错，community-events.spec.ts 同一次 0 失败），主包 1,468,020；:699 ×60 60/60；L-SQL 185/185、P3_TOTAL 703/703、EV_TOTAL 855/855、MEV_TOTAL 38/38，VERIFY_20261122035253 的 NOTICE 是 enabled=f；P3 4e7bd214 TEST 2800/2799/0/1、主包 1,422,771；视口 cca63d95 TEST 2664/2663/0/1、主包 1,381,447，viewport-inset-consumers.spec.ts ×10 50/50、0 跳过；三个 head 的 manifest 全部核对通过，五条冻结迁移逐字节相同。
- 上线进度【supervisor 做】（UTC）：2026-11-23 07:47:52 把 #383 改成 ready 并 squash 进 main（d3bfc17e，树 ed33cf3f 与 cca63d95 相同，提交说明手写，不带 sisyphus-dev-ai 那一行）；只动了测试和注释，生产不用发布，仍是 dpl_9KmHcW（9171976e）；main 上 run 45133719064 七个 job 全过。
- 核查发现、本批要修的：胶囊静态用例只查有没有那条声明，不查它是不是排在 `padding` 简写之后（第 5 项 a）；发起页提交失败那条路径上 `stored.persist()` 的结果没人看（第 5 项 b，第十二批之前就有）；视口根高度用例只因为首页内容碰巧比视口高才会红，没有断言这个前提（第 1 项 b）；第十二批 6h 那份已知缺口清单漏了 U+034F 和 U+206A–U+206F，也没写标题、说明同样能显示成空白（第 9 项 a）；STATUS 第 34 条和 CI 那一行过期（第 9 项 b）；FINAL 第十二批一处 L 号、一条 17a 的【OMO自决】、scan17d.log 第 25 行（第 9 项 c）；第十二批终审子任务 st_01a206bf 用 subagent_type 派出、没带 category（第 0 项用号那一款）。
- 账本：supervisor 2026-11-23 08:30 UTC 前后只读核过，生产和 staging 的账本里都没有 20261120100354、20261120122054、20261122035253。
- 用号（更正 D-58 第 0 项的上限）：ChatGPT login-3 不设上限，用到 OMO 自己在 95% 跳号为止（Eric 2026-11-22 23:53 CT 原话见抬头；reset 由 Eric 做，supervisor 提醒他）；Claude 各号 7d 上限仍是 85%，顺序 default → account-2 → account-5 → account-4，account-3 登录过期排最后；ChatGPT default、login-2 登录已过期，等 Eric 重新接回。主会话在 chatgpt-subscription/gpt-6-astra 上。用量由 supervisor 看，OMO 不查用量、不切号、不切模型、不改 ~/.omo。子任务的类别（只用 D-57 第 10 项那 7 个，派子任务一律带 category，不用 subagent_type 代替）、开工时只读跑 `omo doctor --models` 核对、失败后最多改派一次、出现 fallback 或换号时记一行，都照 D-57 第 10 项，额度数字以本项为准。停下以 supervisor 的通知为准，停下时照 D-51 第 1 项把已完成的部分写进 STATUS 和 FINAL。

## 第十二批开工背景（D-58第0项，逐字照录）

- 第十一批验收：supervisor 做了五个维度的独立核查（P4.6 迁移、P4.6 客户端、P4 门禁、P3 与视口后续、报告与过程），blocker、major 配反驳方，最后由覆盖审阅逐项核。没有阻断项。在 tony-ws 自己的目录里复现了：P4 c106e23 全量 TEST 2965/2964/0/1、pg_skips 0，smoke 721 条 712 passed、8 failed、1 skipped（8 条都是首页、广场、活动页、发起页的浅色深色巡检，Received 每一行都属于三种 stub 主机报错，community-events.spec.ts 同一次 25 过 0 失败），主包 1,473,057；marketplace-responsive.spec.ts:699 ×60 60/60；P3 597b7fa TEST 2800/2799/0/1、主包 1,422,771；在 c106e23b 的 L-SQL 回放上做了列级授权和零宽字符探针，VERIFY_20261122035253 的 NOTICE 是 enabled=f（L-SQL 185/185、P3_TOTAL 703/703、EV_TOTAL 855/855、MEV_TOTAL 25/25 是 OMO L303 的结果，supervisor 没有另跑全链计数）；开关关着时没有任何能新建成员活动的路径（已有活动的发起人仍能取消、改说明，说明照旧过审核，见第 3 项 g），开关打开后名额、验证、审核都绕不过去；member_events_closed 在迁移、客户端、测试、文档里一律是 P0001。
- 核查发现、本批要修的：小程序上活动页「发起」和活动详情页菜单被微信胶囊挡住（第 3 项 a）；开关关着时入口不出现的保持窗口用例不会变红（第 3 项 b）；视口后续 PR 的根高度前提用例在页面挂载之前就量了、messages 双栏用例一直跳过（第 1 项）；地点、标题、说明里的零宽和方向控制字符能绕过保留词检查（例如在「hos」和「ted by」之间插一个 U+200B，显示仍是 hosted by），只由 U+200B 组成的地点能存进去、显示成空白（第 4 项；正文的链接检查同样受影响，一并修）；两张开关表的 VERIFY 不查列级授权（第 5 项）；第十一批报告的几处引用和 STATUS 改动（第 6 项）。
- supervisor 追认：L293 把 community-events.spec.ts:177 的「不渲染任何图片」放宽到不含 `.evc-avatar`（SPEC 6.7.3 要求成员活动卡片显示发起人 20px 头像）；d7d11f4 对两个 P3 时期 spec 的断言边界修正（期望值没变，负对照红过），本批同样搬到 P3（第 2 项）。
- 账本：supervisor 2026-11-22 21:00Z 前后只读核过，生产和 staging 的账本里都没有 20261120100354、20261120122054、20261122035253。
- 用号（Eric 2026-11-21 21:47 CT）：所有号（Claude 各号和 ChatGPT login-3）7d 上限一律 85%；Claude 顺序 default → account-2 → account-5 → account-4，default 过线时排到 account-4 后面、重置后挪回第一（supervisor 做）；ChatGPT login-3 先用，default、login-2 登录已过期，等 Eric 重新接回。主会话在 chatgpt-subscription/gpt-6-astra 上，7 个类别 ChatGPT 打头、Claude 兜底（D-57 第 0 项）。用量由 supervisor 看，OMO 不查用量、不切号、不切模型、不改 ~/.omo；子任务只用 D-57 第 10 项那 7 个类别。停下以 supervisor 的通知为准，停下时照 D-51 第 1 项把已完成的部分写进 STATUS 和 FINAL。子任务的类别、开工时 `omo doctor --models` 核对、失败后最多改派一次、出现 fallback 或换号时记一行，都照 D-57 第 10 项，额度数字以本项为准。

用号更正（D-59第0项，覆盖旧85%口径）：ChatGPT login-3不设上限，用到OMO自动95%跳号，reset由Eric做；Claude各号7d上限仍85%，顺序default → account-2 → account-5 → account-4，account-3登录过期最后；ChatGPT default/login-2已过期。用量及停下通知归supervisor；OMO不查用量、不切号或模型、不改~/.omo。所有子任务只用已核的七个category，不用subagent_type。

## 第十一批开工背景（D-57 第 0 项，逐字照录）

- 第十批验收：supervisor 做了五个维度的独立核查（视口代码、视口复现、P3、P4、报告与第 17 条），blocker、major 配反驳方，最后由覆盖审阅逐条核 26 条发现。没有阻断项。在 tony-ws 自己的目录里复现了：main 66e14a45 上 marketplace-responsive.spec.ts:699 60 次失败 16 次（都在第 705 行，期望 830、实得 480）；19c4657 上三组 ×60 共 180 次 0 失败；新用例去掉修复后 10/10 红在第 803 行；和聊天、键盘、视口相关的 13 个 spec 在修复前后结果相同；小程序产物里没有 ResizeObserver。P4 的 VERIFY_reply_notice_switch.sql 正对照和四个负对照 37 步 37 过，L-SQL 184/184、P3_TOTAL 703/703、EV_TOTAL 855/855。26 条里 22 条已修；process:B9-1、process:B9-2、report:B9-2 只做了一部分（本条第 1、2、9 项）；mig:P3-B9-3 按 D-56 只记录。
- 第十批核查新发现的两处过程缺陷：① §12 第 17a 条的口令文件都是 1 字节（主会话用 tool.bash 的 env 参数传口令，没传进去），本批没发过带口令的 steer，所以没有后果；② §12 第 17d 条的扫描在材料分支 13 次推送里只跑过一次，是 1ba07e5 那次（倒数第二次），只扫了它新增的 124 行，没扫提交说明（%B），没核 ①（身份）；最后一次 d81ca04 没有扫描记录。本条第 1、2 项改成脚本，RUNBOOK §12 第 17a、17d 条 supervisor 已同步改写。
- 上线进度【supervisor 做】（UTC）：2026-11-21 16:09:20 把 #382 squash 进 main（9171976e，树与 19c4657 相同）；main 上 run 44922991731 七个 job 全过。Claude Code 的 auto mode 先拦下了一次 create_deployment（当时什么都没建）；Eric 2026-11-21 19:41 CT 在会话里批「Yes, release it」后，按 docs/SUPERVISED_RELEASE.md 发布：create_deployment 一次得到 dpl_9KmHcWZx3f2TUKKSLxuVc62QwZRu，32 秒就绪，Vercel 自己把两个生产域名指了过去，没有调 promote；www 的 deployment-identity 用新 nonce 核到 9171976e，根域 308 跳 www；之后 background-jobs 每分钟 check-in ok。候选唯一 URL 那一项没核（Chrome 扩展没连上）。回滚目标是 dpl_DQwi8Z（66e14a45）。iPad 真机检查仍归 Eric。
- 模型与号池【supervisor 做】（2026-11-22 02:19Z 前后，在 tony-ws 上，主会话空闲、没有子任务时）：Eric 的 ChatGPT 号以 login-3 接进 chatgpt-subscription（device code 登录，走 legacy 路线），排在 default、login-2 前面（这两个登录已过期）；Eric 的 OpenAI API key 存进 provider openai（Eric 自己在 TUI 里贴的，supervisor 没经手），按 token 计费，不进任何自动链；~/.omo/agent/settings.json 的 retry.fallbackChains 加了 `chatgpt-subscription/gpt-6-astra → anthropic-subscription/claude-opus-5-5`；~/.omo/omo.json 的 categories 改成对象写法（原来的 `provider/model:档位` 字符串写法只有第一个模型生效，Claude 兜底从 2026-11-13 起一直没进运行链），deep-high、deep-low、ultrabrain、unspecified-high、unspecified-low、architect、visual-engineering 都改成 ChatGPT 打头、Claude 兜底，另加 `exclude_models: ["openai/*"]`；`omo doctor --models` 核过 7 个类别的首行都是 chatgpt-subscription/… -> anthropic-subscription/…、没有 openai；主会话经控制 socket 的 set_model 切到 chatgpt-subscription/gpt-6-astra xhigh（只改本会话，settings.json 的 defaultModel 不变）；Claude 号池顺序改成 account-2 → account-5 → account-4 → default → account-3：default 本周 7d 已用约 88%，先用余量多的号。D-52 第 0 项对 default 不设上限，Eric 2026-11-19 定的顺序是 default 打头，这次调序由 supervisor 代定，写进 ⑧；default 重置后由 supervisor 改回 default → account-2 → account-5 → account-4。备份是 ~/.omo/agent/settings.json.before-20261121-gpt-first 和 ~/.omo/omo.json.before-20261121-gpt-first，改前改后的 doctor 输出在 ~/omo-ctl/models-*.txt；RUNBOOK §10 那张表 supervisor 已追加 2026-11-21 的五行。OMO 不改 ~/.omo、不切模型、不改号的顺序（第 10 项）。

## 版本

以下版本表和「## CI」一节是第十五批（D-61）的记录，第十六批没有更新；现况以第十八批开工背景为准：生产 H5 dpl_HznP8（6eb48293，2026-12-12），main 6eb48293，两库账本都已有 C、D（第 0 项），七条已合并分支 2026-12-12 已删。三条 D-62 分支也已删（第十八批开工背景 ③）。

| 项 | 值 |
|---|---|
| 代码分支 / PR | 历史合并由supervisor完成：#369/#375/#374/#377/#372，以及#381(66e14a45)、#382(9171976e，已发布dpl_9KmHcW)、#383(d3bfc17e)、#384(321a916f，仅测试未发布)。#386(30d847e1)、#379(e46606b1，审过的head 8e45b5d3)、#380(a60aa563，审过的head 8dd4c8c1)已由supervisor squash；本批#385和两个新草稿PR保持草稿，OMO未合PR、未发布 |
| code_sha | a60aa563e7171a2a690b98710d62f6370662fd45（main，#380于2026-11-26 06:31:59Z合并，树c199d177等于审过的head 8dd4c8c1） |
| 基线 main | a60aa563e7171a2a690b98710d62f6370662fd45（D-61 起点；本批分支都从它开、不主动合 main） |
| 材料分支 / PR | codex/community-plan-v5 / #370（草稿）；本批第一次材料推送c6ea9cbc含本版的开工背景、阻塞、17d、§3表、BACKLOG、ENGINEERING和三条更正；第二次即本版（FINAL第十五批与STATUS同一提交）；第三次是收尾的STATUS_LOG |
| docs_sha | c6ea9cbc0c2b71a147c94e017e5168f9a90e4abb（写本版之前的远端材料HEAD，即第一次材料推送） |
| 其余代码分支（远端 head） | #379 codex/community-p3-20261120已squash进main e46606b1（审过的head 8e45b5d3），#380 codex/community-events-20261120已squash进a60aa563（审过的head 8dd4c8c1）；codex/community-restricted-20261113、codex/community-p3-20261120、codex/community-events-20261120三个旧分支没删，开着的PR里没有以它们为head或base的（D-61第1项核）；#385 codex/community-smoke-fixture-20261124远端1a5dd986（OPEN草稿，base main，PR run 46059363614 success）；codex/community-campus-checks-20261127远端fac3b935（草稿PR #388，base main，PR run 46073761571）；codex/community-b14-followups-20261127远端8d0e308c（草稿PR #387，base main，PR run 46066948947） |
| tony-ws worktree | illini 8f5fc43（#369，已合）；illini-home 75a3447（#374）；illini-mpbudget dfa1aa0（#375，远端已是 supervisor 的 700c7be）；illini-restricted 9a31e75（#377）；illini-p3 80aae635、illini-events-20261120 962f785b（#379、#380已合并，D-61起退役只读，旧74保留不推）；illini-smoke-fixture（#385草稿，D-61第2项）；illini-campus-20261127、illini-b14-followups（D-61新建，从a60aa563起）；confirm-main-a60aa563（detached a60aa563，D-61基线，只跑不提交，收尾时worktree remove）；illini-viewport-consumers cca63d9（已随#383合main，本批不改）；illini-smoke-stub a9c271b（已随#384合main321a916f，本地完整门禁、60轮及CI通过）；illini-ci-runner f0ccd8f（#376，已合）；illini-vite645 80b3eb0（#378，已合）；illini-brand f5dd044（#372，已合进 main 3778952）；illini-config b259105（#371，已合）；illini-deps 55716ba（#373，已合）；confirm-369-8f5fc43 detached 8f5fc43（C-369）。本地不推送：illini-events wip/P4.1 5f62ddd（已 merge 进 #380）、illini-d46-integration、illini-d51-seal、illini-docs-brand7；illini-main 只读 7b18f20；caaciorg 本地 28d59b1；5 个第四批证明 worktree 留着（阻塞第 23 条）；confirm-final-3778952 3778952（detached，C-final 与D-55 main对照，只跑不提交）；illini-seal c1cacb6（#381） [本地测：D-61涉及的工作树为本次更新；其余为此前记录] |
| 本批交付worktree | `~/work/illini-smoke-fixture`（#385）、`~/work/illini-campus-20261127`、`~/work/illini-b14-followups`；P4目录退役只读，两个wip永不推 |
| 公开 demo | https://illini-community-demo.vercel.app/ 已由 supervisor promote BRAND.7（新生产部署 dpl_7p18WL7JTqxbK8VKqNVVnYepLj1b，`grep -c 玉米地` 为 6；回退 dpl_E3AmucjjeUZfCmPQ7NQRi2eiaAv6；D-53 第 0 项 d） |
| 小程序 | wxc3da81aa8852a6ff「香槟市集」，开发版 2026-10-26 上传，未提审 [真人：Eric 记录] |
| 生产 H5 | dpl_H8f7D4i8pzVfK3Gzcnoybfhp7FJw（a60aa563，2026-11-26 07:12:04Z 起服务）；回退 promote dpl_9KmHcW（9171976e） |
| 托管账本 | 两库各五条，按 name 核，version 是应用时刻；对照见「第十五批开工背景」 |

## CI

main a60aa563 的 push run 45768847900 七个 job 全部 success（public smoke 35 分 26 秒、protected staging smoke 34 分 56 秒、Boundary regressions 3 分 41 秒），此前 e46606b1 的 45764889702、30d847e1 的 45757069295 都是 success；合并前的 PR run：#379 45760456744（8e45b5d3）和 #380 45765292898（8dd4c8c1）各 5 个 job success，protected staging 和 Production release readiness 两个 job 按 pull_request 跳过，public smoke 依次 40 分 32 秒、29 分 53 秒；#386 45617000639 第 2 次尝试（连已迁移的 staging）success（supervisor 记录）；本批三个代码 PR 的 run 号和结论见 FINAL 第十五批 ①、⑤。

#383已由supervisor合进main：PR最终head cca63d95的run [45103933628](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/45103933628) completed/success，五job成功，protected staging与production readiness按条件跳过；main d3bfc17e的run [45133719064](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/45133719064) 七job全部成功。本批已独立读取元数据（D-59.0/9b）；原45043777896只是较早head的历史结果。

现状（2026-11-20，D-54 第 1 项 e 更正）：main 上 run 44739894523（057d07d，run_attempt 2）七个 job 全过；之后 main 依次是 ad986c9、e9c2604、4900722、05e0959、3778952（supervisor 的 squash 合并）；3778952 上 run 44783052160 七个 job 全过（D-55 第 4 项 b 补）。下面关于 8257318、0e04aca 等的段落是历史记录。

**GitHub Actions 停过一段（D-52 第 4 项 a）。** 2026-11-20 约 01:25Z 起，#370 的 run 44653535391（f86ada1）、44660742581（7dda6cb）、44671115623（0c95cc4）都在 4–5 秒内结束，每个 job 0 个步骤，注解原话是「The job was not started because recent account payments have failed or your spending limit needs to be increased.」Eric 2026-11-20 01:16 CT 把仓库改成公开，07:15Z 起是 PUBLIC。本批第一次推送（材料分支 ea66373）触发的 run 44696137300：每个启动的 job 都有步骤（Type-check 8、Build mp-weixin 10、Boundary 13、public sweep 12、Build H5 13；protected staging 与 release readiness 按条件 skipped），没有付款注解，按 D-52 的标准 CI 已恢复（L111）。这个 run 的 Build H5、public sweep 失败在装浏览器那一步，是 #370 分支没有 c52badf、ubuntu-26.04 的老问题。#372 d6f393d 的 run 44651530274 也一样：Type-check、Boundary、Build mp-weixin 成功，Build H5「Install browsers for compiled admin acceptance」和 public sweep「Install Playwright (webkit + chromium)」失败 [CI run#44696137300][CI run#44651530274]。

#376 新 head 0e04aca 的 run 44699877648：Type-check、Boundary、Build H5、Build mp-weixin、public sweep 5 个 success（Build H5 和 public sweep 跑在 87e57c3（c52badf 的 cherry-pick）钉的 ubuntu-24.04 上），审计步骤按依赖门 skipped [CI run#44699877648]。#377 的 base 是 #374 的分支，没有 CI。#370 的 run 44698816891、44703187712：Build H5 和 public sweep 失败在装浏览器那一步，是 ubuntu-26.04 的老问题，不是付款问题（D-53 第 1 项，L122）。

#369 当前 head 8257318（空提交，树同 04edaa3）的 run 44647478789：5 个 job 全部 success，public sweep 的 schema 预检五项都是 200、浏览器巡检 472 passed；protected staging 与 release readiness 2 个 skipped（L102）。

PR #369 · run [44647478789](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/44647478789) · head 8257318 · conclusion success [CI run#44647478789]

| job | 结论 | 计数 / 原因 |
|---|---|---|
| Type-check | success | |
| Boundary regressions | success | 2156 tests：2155 pass / 0 fail / 1 skipped；runner ubuntu-26.04 [CI run#44647478789] |
| Build H5 | success | |
| Build mp-weixin | success | |
| Smoke (public page sweep) | success | schema 预检五项 200；472 passed（25.5 分钟）；runner ubuntu-24.04（c52badf）[CI run#44647478789] |
| Smoke (protected staging account) | skipped | |

上一次：run 43539761691 · head 04edaa3 · failure（4 个 success；public sweep 停在 schema 预检，当时 staging 还没有 20261112120000）[CI run#43539761691]。

材料分支 #370：多数已读失败来自ubuntu-26.04不能安装Playwright 1.60浏览器；不能把所有失败都归到这一原因。此前记录的43470604328、43475385858、43484767294、43487337489、43490982420保留；另有43474247871、43474954537取消。新增六次按Actions API和实际job日志核对如下（证据~/work/evidence/CI/supervisor-six-runs-20261113.md）。

| run / head | 失败分类 | 证据 |
|---|---|---|
| [43493142000](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43493142000) / 9bc4b55 | H5/public浏览器安装步骤失败，H5日志明确ubuntu26.04与Playwright1.60不兼容；Boundary成功 | [CI run#43493142000] |
| [43495796397](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43495796397) / f01d04b | H5/public浏览器安装步骤失败，H5日志明确ubuntu26.04与Playwright1.60不兼容；Boundary成功 | [CI run#43495796397] |
| [43501071827](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43501071827) / d982ec8 | H5/public浏览器安装步骤失败，H5日志明确ubuntu26.04与Playwright1.60不兼容；Boundary成功 | [CI run#43501071827] |
| [43503851223](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43503851223) / b4788cf | H5/public浏览器安装步骤失败，H5日志明确ubuntu26.04与Playwright1.60不兼容；Boundary成功 | [CI run#43503851223] |
| [43509639602](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43509639602) / 7293b01 | 另有Boundary测试超时；H5/public浏览器安装步骤也失败 | [CI run#43509639602] |
| [43525055626](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43525055626) / 1d1734c | H5/public浏览器安装步骤失败，H5日志明确ubuntu26.04与Playwright1.60不兼容；Boundary成功 | [CI run#43525055626] |
| [43528915421](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43528915421) / c4557c0 | H5/public 浏览器安装步骤失败（同 43493142000）；Boundary 成功 | [CI run#43528915421] |
| [43538315477](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43538315477) / ed26304 | H5/public 浏览器安装步骤失败（同 43493142000）；Boundary 成功 | [CI run#43538315477] |
| [43542174637](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43542174637) / abbd6b0 | H5/public 浏览器安装步骤失败（同 43493142000）；Boundary 成功 | [CI run#43542174637] |
| [43543108152](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43543108152) / f20f44c | H5/public 浏览器安装步骤失败（同 43493142000）；Boundary 成功 | [CI run#43543108152] |
| [43547172052](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43547172052) / 45add2a | H5/public 浏览器安装步骤失败（同 43493142000）；Boundary 成功 | [CI run#43547172052] |
| [43552639055](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/43552639055) / 82b4ccf | H5/public 浏览器安装步骤失败（同 43493142000）；Boundary 成功 | [CI run#43552639055] |

43509639602的Boundary为1989 tests / 1987 pass / 1 fail / 1 skipped：scripts/ci-first-release-supervised-host.test.mjs:133，unknown connector response retains intent and never automatically repeats dispatch，failureType=unhandledRejection，error/code=supervised_operation_timeout。像时序不稳，但未复现或定位根因；单列为测试失败，未改测试、未跳过，也不当作Ubuntu安装问题。

主包测量环境：一律按 CI build-mp-weixin 环境（https://ci-stub.supabase.co，ci.yml 第 301–303 行；run-checks 的 `mpci` 步骤）量。第三批及以前的数用 H5 job 的 stub URL 量，每个比 CI 环境多 91 字节。预算 1,572,864 字节。

| 分支 / 组合 | 主包（CI 环境） | 余量 | 来源 |
|---|---|---|---|
| #369 ae058c2 | 1,560,392 | 12,472 | check-20261113T202910Z，L77 [本地测] |
| #369 4a44a41 | 1,560,396 | 12,468 | check-20261113T200620Z，L76 [本地测] |
| #369 520e55a | 1,560,420 | 12,444 | check-20261113T190341Z [本地测] |
| #375 73cde94 | 1,324,735 | 248,129 | 012024Z的通过构建；后续仅修测试夹具，产品输入未变，L88 [本地测] |
| #375 0eabe73 | 1,324,732 | 248,132 | check-20261113T234802Z，6/6、mpci通过，L84 [本地测] |
| #375 22d9009 | 1,324,732 | 248,132 | check-20261113T213421Z，L81 [本地测] |
| #375 3d24a8e | 1,502,862 | 70,002 | check-20261113T182923Z [本地测] |
| #375 ecc330b（D-46 第 4 项） | 1,322,319 | 250,545 | check-20261113T191554Z，L73 [本地测] |
| #375 30c4b4d（合入 #369 3b、3f） | 1,324,250 | 248,614 | check-20261113T193317Z：test 2162 / 2161 / 0 / 1，smoke 105 passed、只有 4 条已知 pages.smoke 失败 [本地测] |
| 五 PR 本地集成 412e14d（#374 2e0f582 + #373 55716ba + #372 ba070e7） | 1,374,461 | 198,403 | check-20261114T030753Z，L90 [本地测] |
| #374 2e0f582（含#369 04edaa3+#375 571be45） | 1,373,060 | 199,804 | check-20261114T025250Z，119/119、typecheck/mpci，L90 [本地测] |
| #375 571be45（含#369 04edaa3） | 1,324,735 | 248,129 | check-20261114T023656Z，119/119、typecheck/mpci，L90 [本地测] |
| #374 adc6ee7（含#375 73cde94） | 1,373,060 | 199,804 | check-20261114T014642Z，108/108、typecheck/mpci通过，L88；五PR仍待集成 [本地测] |
| #374 e495ad7（含#369 ae058c2+#375 0eabe73） | 1,373,057 | 199,807 | check-20261113T235304Z，6/6、mpci通过，L84；仍未含#372/#373 [本地测] |
| #374 c7b0634（含#369 ae058c2+#375 22d9009） | 1,373,057 | 199,807 | check-20261113T224013Z，L82；未含#372/#373 [本地测] |
| #374 885603e（D-47.2） | 1,372,454 | 200,410 | check-20261113T214641Z，L80 [本地测] |
| #374 b35cf8e（已含#369+#375） | 1,372,224 | 200,640 | check-20261113T205110Z，L79；未含#372/#373 [本地测] |
| #374 6d6c598 | 1,551,820 | 21,044 | check-20261113T183852Z [本地测] |
| #374 6d6c598 ＋ 3d24a8e 试合（supervisor） | 1,551,949 | 20,915 | D-47 第 6 项；这是第二轮拆包前的历史组合，已被本次组合实测替代，没算 #369 的 3b、3f 和 #372、#373 |
| main 3778952（D-56 第 4 项 a 的基线） | 1,381,447（与基线差 0） | 191,417 | L173，mpci packageBytes.main |
| main 66e14a45（#381 合并后；印章 c1cacb6 同树） | 1,381,447（与基线差 0） | 191,417 | L190，mpci packageBytes.main |
| main 9171976e（#382 合并后） | 1,381,447（与基线差 0） | 191,417 | 与 19c4657 同树，L213；D-57 第 9 项 b |
| P3 7ccb195（第九批） | 1,422,595（与基线差 +41,148） | 150,269 | L179，mpci packageBytes.main |
| P4 24ff7bf（第九批） | 1,459,446（与基线差 +77,999） | 113,418 | L193，mpci packageBytes.main |
| P3 fdb823a（第十批，D-56 第 3 项 b–d） | 1,422,723（与基线差 +41,276） | 150,141 | L208，mpci packageBytes.main |
| 视口 19c4657（第十批，D-56 第 1 项，#382） | 1,381,447（与基线差 0） | 191,417 | check-20261121T125522Z，mpci packageBytes.main |
| P4 02d4d4c（第十批，D-56 第 3 项 a、f–j，#380） | 1,459,574（与基线差 +78,127） | 113,290 | check-20261121T135041Z，mpci packageBytes.main |
| P3 597b7fa（第十一批） | 1,422,771（与基线差 +41,324） | 150,093 | L254；较fdb823a增加48字节，来自触摸守卫和动作行高度 |
| P4 7e61541（第十一批首轮，未作为发布版） | 1,472,398（与基线差 +90,951） | 100,466 | check-20261122T134303Z；较02d4d4c增加12,824；pages/event 31,488；该轮有WXSS失败，修后最终值另列 |
| 视口56f83cd（第十一批，#383） | 1,381,447（与基线差0） | 191,417 | check-20261122T152833Z，L288；较9171976e差0 |
| P4 d7d11f4（第十一批，头像补齐前验证） | 1,472,398（与基线差+90,951） | 100,466 | check-20261122T161609Z的mpci已通过；较02d4d4c增加12,824，pages/event 31,499；阶段全量已按规则判过，见L296 |
| P4 c106e23（第十一批，含列表头像） | 1,473,057（与基线差+91,610） | 99,807 | check-20261122T173858Z；pages/event分包31,499；较02d4d4c增加13,483、较d7d11f4增加659；最终门禁按规则通过，L303 |
| P3 4e7bd21（第十二批） | 1,422,771（与基线差+41,324） | 150,093 | check-20261123T011812Z，L340；较597b7fa差0，改动只在测试、VERIFY和RUNBOOK |
| 视口cca63d9（第十二批） | 1,381,447（与基线差0） | 191,417 | check-20261123T020537Z，L348、L351；较56f83cd差0 |
| P4 fe80882（第十二批已推送） | 1,468,020（与基线差+86,573） | 104,844 | check-20261123T033605Z；较c106e23减少5,037，pages/event为37,187；逐文件差额L361，全量按例外通过L358 |
| 本地巡检a9c271b（第十三批，#384） | 1,381,447（与基线差0） | 191,417 | check-20261123T123228Z mpci；只改测试，较d3bfc17e差0，十步及60轮L397–L398 |
| P4 cdb4d13（第十三批第5项，本地） | 1,468,020（与基线差+86,573） | 104,844 | check-20261123T194559Z候选tree与提交同树；较fe80882主包差0，pages/event为37,201（+14，catch告警分支），L412 |
| P4 8511ddc（第十三批第3项，本地） | 1,469,377（与基线差+87,930） | 103,487 | check-20261123T204810Z，app源树同9d19bdf；较第5项+1,357，pages/event为37,679（+478）；第4项增量另列，L425 |
| P4 ce3f626（第十三批第4项，本地） | 1,469,411（与基线差+87,964） | 103,453 | check-20261123T230019Z，app源树6cc7839e；较第3项+34，仅CommunityHeader.js默认prop，其他11个产物变化长度差0；pages/event仍37,679，L430 |
| P4 74caf74（原候选，保留未推） | 1,469,411（与基线差+87,964） | 103,453 | check-20261124T002904Z；较ce3f626差0，pages/event为37,679；完整Node3054/3053/0/1，smoke768/757/10/1按D56判，L436–L437 |
| P4 0e7fbc1（最终交付head，已推） | 1,469,411（与基线差+87,964） | 103,453 | check-20261124T023745Z；Node3054/3053/0/1、smoke768/757/10/1按D56判；event37,679，L451 |
| P3 80aae635（第十四批） | 1,422,771（较4e7bd214差0） | 150,093 | check-20261124T235148Z，L493、L499；全量及60轮通过 |
| P4 962f785b（第十四批） | 1,469,678（较D59基线1,469,411增加267） | 103,186 | check-20261125T072124Z的mpci段；event37,721，较37,679增加42；L537。主包分解W1+118、W2+75、W4b−2、W4a0、W5+76；event增量来自详情按来源读取 |
| 新分支4fc14fff（#385） | 1,381,447（较321a916f差0） | 191,417 | check-20261125T005840Z，L506；与CI45529252152同head |
| main 291f13a7（第二十一批基线） | 1,472,228（与 e3edc78e 那次相同） | 100,636 | D-67 基线 confirm-main 的 mpci 段，L771 |
| P 9c3152bc（第二十一批，草稿 PR #397） | 1,472,893（较基线增加 665） | 99,971 | D-67 最终门禁的 mpci 段，L775；plaza 页的骨架包装、可见检查与预览 |
| main 053fc54a（第二十二批基线） | 1,472,893（树 a674710d 等于 9c3152bc 的树，沿用 L775，本批没有另量） | 99,971 | D-68 第 11 项 b：基线不另跑 |
| P 6437e8fd（第二十二批，草稿 PR #398） | 1,473,478（较基线增加 585） | 99,386 | D-68 最终门禁 check-20261222T203617Z 的 mpci 段，L800；P1–P8 |
| Q f449e5d0（第二十二批，草稿 PR #399） | 1,472,893（与基线相同） | 99,971 | D-68 最终门禁 check-20261222T201354Z 的 mpci 段，L800；只动 SQL、脚本、文档与测试 |
| R eb4f5992（第二十二批，草稿 PR #400） | 1,474,305（较基线增加 1,412） | 98,559 | D-68 最终门禁 check-20261222T223127Z 的 mpci 段，L800；两页的确认框与 useItems 新方法 |
| S 59a11aca（第二十三批，草稿 PR #402） | 1,474,890（S 不改 app、api，客户端与 bc8f0461 相同） | 97,974 | D-69 最终门禁 check-20261223T034239Z 的 mpci 段，L823；只动 SQL、脚本、文档与测试 |
| U 3e62f3ec（第二十三批，草稿 PR #403） | 1,478,854（基线 3622ebdf 照 D-68 第 11 项 b 不另量） | 94,010 | D-69 复审修复门禁 check-20261223T062951Z 的 mpci 段，L823；U1–U9 与复审的两处 |

main · 定时 run [42684660097](https://github.com/EricXu-0805/CAACI_Community_Marketplace_Bazaar/actions/runs/42684660097) · 2026-11-09 · runner ubuntu-26.04 [CI run#42684660097]

| job | 结论 | 原因 |
|---|---|---|
| Build H5 | failure | Playwright does not support chromium on ubuntu26.04-x64 |
| Smoke (public page sweep) | failure | Playwright does not support webkit on ubuntu26.04-x64 |
| Boundary regressions | failure | 测试 1989：1988 pass / 0 fail / 1 skipped 通过；npm audit --audit-level=moderate 报 44 个漏洞（9 moderate、35 high）退出 1（D-41） |
| 其余 job | 未记录 | |

tony-ws 本地 · 005ca9d · localhost/illini-dev:pw1.60-node22-pg17：install/typecheck/h5/mp/migrations 通过；test 1997 = 1996 pass / 0 fail / 1 skipped；smoke 9 passed（见 STATUS_LOG L03）[本地测]

## 验收表

| 任务 | 结论 | 证据 |
|---|---|---|
| P1.1 | 通过 | DoD 六项全部符合，见 STATUS_LOG L15 [本地测] |
| P1.2 | 通过 | DoD ①–⑥ 符合，见 STATUS_LOG [本地测] |
| P1.3 | 通过 | test 1994 / 1993 / 0 / 1，pg_skips=0；写死路径 32→1 [本地测] |
| P1.4 | 通过 | 旧色 grep 15→0；typecheck、h5、mp rc=0 [本地测] |
| P1.5 | 通过 | ①–④ 通过（fsevents 删除经 Eric 批准）[本地测]；⑤ #371 的 Build H5 在 ubuntu-26.04 上 success [CI run#43397680516] |
| P1.13 | 通过 | DoD ①–④ 符合；link 拉下的 .env.local 已按 Eric 答复删除 [本地测] |
| P1.9 | 通过 | 镜像 169f16e6…，全量每步 rc=0；test 1994 / 1993 / 0 / 1 [本地测] |
| P1.10 | 通过 | D-44：#369 5abcb86 新增 4 份 _ops LOCAL_BOOTSTRAP 后第 1 次计数尝试 181/181；变红验证停在 20260916073035 [隔离环境 L-SQL] |
| P1.7 | 通过 | 草稿 PR #371，head b259105；Type-check、Build H5、Build mp-weixin、public sweep success，Boundary 只卡依赖审计（# fail 0、# skipped 1）[CI run#43397680516] |
| P1.6 / P1.8 | 部分 / 通过 | P1.6：同大版本在 #371，跨大版本在 #373，vite 6.4.6 在 #378；#378 → #373 → #371 → main 已由 supervisor 合完（D-53 第 9 项，main 057d07d）。P1.8：#369 8f5fc43 先 revert c52badf 再 merge main，级联到 #375、#374、#377（L136）。P1.11、P1.12 见下面各自一行 |
| P2.1 | 通过 | ①②④ 本地；③ 由 CI 的 public sweep 在 staging 上给出预期报错（本地 S-1 运行等 E3）[CI run#43377614567] |
| P2.2 | 通过 | test 2001 / 2000 / 0 / 1，smoke 35 passed [本地测]；CI Boundary 同数 [CI run#43377614567] |
| P2.3 | 通过 | 9→0；两张截图第 2 项为「社区」；smoke 14 passed、test 2001/2000/0/1 [本地测]；CI 同前 [CI run#43380822445] |
| P2.4 | 通过 | smoke 23 passed、test 2001/2000/0/1 [本地测]；CI [CI run#43383800477] |
| REGION.1 | 通过 | 列、约束、只读授权、region_in 已并入；test 2001/2000/0/1 [本地测]；④ 的 VERIFY/L-SQL 随 P2.5 |
| P2.5 | 通过 | 20261112120000 冻结（sha256 e2a85c3e…）；L-SQL 181/181，PRECHECK→REPLAY→VERIFY→REGRESSION 全过；test 2001/2000/0/1 [隔离环境 L-SQL][本地测]；④ staging 探测等 E3 |
| P1.11 | 通过（7b18f20 基线、C-369、C-final 都过；C-final 在 main 3778952 上 cfinal-1，L152–L153） | D-53 第 8 项第 4 次：3 passed；3 个 schema 读取 200；A/B/C 同意布尔均为真、already_recorded，核实第 3 次 204×3 的同意仍在；规范首页和标题 3 秒后仍符合，3 张无账号字段截图已看。UI/SDK 共 6 次 local logout 均 HTTP 204，新会话残留 0；第 5 次未用（L129、L130）。C-369（D-53 第 10 项）在 #369 8f5fc43 上 c369-1 通过：3 passed，A/B/C 未受限、同意仍在，13 个探针与 L133 逐字节相同（L138、L139） |
| P1.12 | 通过（7b18f20 基线、C-369、C-final 都过；C-final 在 main 3778952 上 cfinal-1，用 probes-home/ 适配版，L152–L153） | D-53 第 8 项第 4 次 1 passed；control_A 与 [SYN-P1.12] 正对照通过，缓存窗口 4775ms；B 五次 inspect 四项均 0、身份均为 B，pre/post observer 51/17 次回调、泄漏最大值均 0。welcomed=1 后 page.reload（普通重载，WebKit）仍在帖子页，卡片与作者按钮可见；B 帖已删且查 0 行，验收与最后清理共 7 次 UI/SDK logout 全 204，新会话残留 0。第 5 次未用，最后清理 1 passed、库存与最终查询均 0 行（L130–L133）。C-369 c369-1 在 8f5fc43 上通过：1 passed，B 五次 inspect 与 pre/post 观察器泄漏最大值均 0，缓存窗口 4507ms，B 帖清理后 0 行，新留私信 86cec6b2（L138、L139） |
| P2.6 | 通过 | D-53 第 0 项 b 代替「Eric 留言」，D-51 第 6 项代替 DoD ①；schema 预检 5 / 5；#369 head 8257318 的 run 44647478789 五个必需 job 全过（Boundary 2156 / 2155 / 0 / 1，public 472 passed，H5 验收 52 passed）（L102、L126） |
| P2.11 | 通过 | L126 的 7 个禁止写入全被拒，匿名列表/搜索均查不到已删帖；P1.12 第 4 次通过，依赖解除（L132）。期望已改为同时匹配码与 message，但未重跑；「已改、未执行；L126 的证据出自改之前的版本」。按 §5.2 留下无删除入口的 1 件已售商品、1 个已接受报价、2 个会话，ID 见 L129 |
| P2.7 | 通过 | smoke 15 passed、test 2001/2000/0/1 [本地测]；CI [CI run#43392843858] |
| P2.8 | 通过 | 46e69b8（已推送 #369）；test 2035/2034/0/1、pg_skips=0，smoke 19 passed，typecheck rc=0；见 STATUS_LOG L51 [本地测] |
| P2.10 | 通过 | 92698d1；主包 1,558,489（CI 环境，由当时 H5 stub 环境实测的 1,558,580 按 D-46 的 91 字节差换算；预算余 14,375）[本地测] |
| P2.9 | 通过 | ece6d12，OG 标题用话题标题 [本地测] |
| REGION.2 | 通过 | 44629b4 [本地测] |
| P2.13 | 通过（等 supervisor 审阅） | #369 描述按 8f5fc43 重写；CI run 44743800313 在 8f5fc43 上 5 个必需 job success；仍是草稿（L136）。P2.11 见上面单独一行 |
| BRAND.1 | 通过 | 草稿 PR #372，全量通过、projectname 玉米地 [本地测]；CI Build H5 等 E5 [CI run#43393646871] |
| BRAND.3 | 通过 | 徽章检索 10 → 0 [本地测] |
| BRAND.2 | 通过（⑦ 等 E5） | 品牌名检索 76 → 0，test 1991/1990/0/1 [本地测]；Build H5 等 E5 [CI run#43393646871] |
| BRAND.4 | 通过 | ① 出稿在 appendix/visual/logo/；D-34 代定 B 的单字「玉」；② #372 ba070e7 替换完成 [本地测] |
| BRAND.5、BRAND.6 | 未测 | BRAND.5 等 D-30（E7）；BRAND.6 等 D-36（延后到内测后） |
| BRAND.7 | 通过（DoD ④ 等 E12） | 原型 15aa47e 合进材料分支 779c07f：verify.js 在旧原型上红、当前 271 条通过；浏览器 120 / 2000 限长、88 组审计 0 问题、16 张截图已看。预览 dpl_3bG2SKTAmQsa7jEmScy2cHHpnk1y curl 200，生产 CSP 下 Chromium 渲染无报错；生产仍是旧版，回退 id dpl_E3AmucjjeUZfCmPQ7NQRi2eiaAv6（L91）[本地测] |
| HOME.1 | 通过 | ①–③ 以 design/ 为准（L08）；④ axe 4.14.0：12 个组合 color-contrast 0、<12px 0、溢出 0 [本地测]；⑤ D-35 已定 A |
| HOME.2 | 通过 | bd6fee5，19 条规则单测 [本地测] |
| HOME.3 | 通过 | #374 a756081原首页；29个HOME.3语言key由6d6c598补齐。885603e补英文「 · 」和守则/指南标签，四张手机/桌面浅深截图已看，字体12px；标签判别仍有第16条的数据约定问题。#380 fe80882c的CommunityHome.vue已渲染home.events、home.allEvents（第41、215、217行），不再等P4.8；桌面活动页与完整视觉矩阵见独立P4.8行[本地测] |
| HOME.5 | 通过 | #374 2e0f582 已含 #369 04edaa3、#375 571be45；CI 环境主包 1,373,060、余 199,804；五个 PR 本地集成 1,374,461、余 198,403（L90）[本地测] |
| P2.12 | 通过 | 草稿 PR #374（244a8e7）；12 张截图 <12px 0、axe 0；首屏 390 5 行、1280 9 行 [本地测] |
| HOME.4 | 通过 | #374 010f8f6；12 组 axe 0、<12px 0、溢出 0；截图 appendix/visual/HOME.4/ [本地测] |
| D-46 第 1、2 项 | 通过 | L64、L65 |
| D-46 第 3 项 a | 通过 | 3d24a8e已进入#374；所有小程序页启动监听。门禁页的新入站提示由22d9009抑制，已通过c1ef194合入#374；未改普通错误提示或停监听（L81、L82） |
| D-46 第 3 项 b | 通过 | ae058c2 的标题映射和 D-50 长度规则在当前 head 上都有：#369 8257318（树同 04edaa3）、#375 571be45、#374 6bdca97（L77、L81、L90） |
| D-46 第 3 项 c、d、e | 通过，D-47补完完成 | 73206a0、eca5a8d、6d6c598为原修复；e由885603e补完，c由c7b0634改为仅小程序限流并取消过期队列。d补测为2942e8e（L80、L82、L83） |
| D-46 第 3 项 f | 全局放行已撤回 | 有效 L2–L5 → suspended 在当前 head 上都有：#369 8257318（树同 04edaa3）、#375 571be45、#374 6bdca97。发帖前拦截和回复提示保留；不 revert 30c4b4d；受限时回帖不再显示重试（D-51 3a，6bdca97）。受限浏览要等 D-49 的新迁移证明服务端拦截后在独立 PR 里做（L76、L81、L82、L98） |
| D-46 第 4 项 | 通过 | 当前 head：#375 571be45 主包 1,324,735、余 248,129；#374 6bdca97 主包 1,373,060、余 199,804；五个 PR 本地集成 412e14d 主包 1,374,461、余 198,403（L90、L98）。最终六条测试在 3d24a8e 上 6/4/2/0，真实 history→detail 导入变异 6/5/1/0（L84） |
| D-46 第 5 项 | 通过 | 本地 412e14d（#374 2e0f582 + #373 + #372，不推送）：test 2248/2247/0/1、pg_skips=0，smoke 12 份 204 passed，typecheck/h5/mpci/migrations rc=0，npm audit 只剩 vite moderate；五 PR 主包 1,374,461、余 198,403（L90）[本地测] |
| D-46 第 6 项 | 通过（DoD ④ 等 Eric promote） | 见 BRAND.7 行（L91） |
| D-49（D-51 第 5 项、D-52 第 1、2 项） | 通过（等 Eric 先应用迁移） | #377 草稿 dd44f98，base #374 的分支：merge 6bdca97 后修 16 条单测与 9 条 smoke；createPost、createComment 在 composable 层拦截（e058c98 上 L2–L5 红，a91cb74 绿）；a91cb74 全量 2655 / 2654 / 0 / 1、smoke 43（含提示条 spec）、主包 1,380,046；迁移 sha256 0dc2ceaf… 冻结未动（L106、L117、L118、L119） |
| D-52 第 3 项 | 通过 | #376 草稿 0e04aca：失败时不放行、只认 vite 上不高于 moderate 的 GHSA-8g5g-mxqh-grgj；11 个用例符合预期；现有测试 1989 / 1988 / 0 / 1（L116） |
| D-52 第 4 项 | 通过 | a、a2、b、c、d、e、f、g（L111–L115、L119、L120） |
| D-53 第 0、1 项 | 通过 | Eric 的选择与 supervisor 代做照抄进阻塞第 2、18、20、25 条；第六批收尾更正（L122） |
| D-53 第 2 项 | 通过 | #376 草稿 f0ccd8f：exit 0 也读报告、via 解不开的条目失败；21 个用例符合预期；现有测试 1989 / 1988 / 0 / 1；CI run 44715711828 全绿（L124） |
| D-53 第 3 项 | 通过 | #378 草稿 80b3eb0：vite 6.4.6 新配方，两次干净构建逐字节一致；门禁全过、audit 0；主包与 H5 大小同 55716ba（L125） |
| D-51 第 2 项 | 通过（i 按规则留下 5 个 worktree） | L94、L96、L97、L99 |
| D-51 第 3 项 a | 通过 | #374 6bdca97（L98） |
| D-51 第 3 项 b | 通过 | #372 d6f393d；本地集成改前红、改后绿（L101） |
| D-51 第 4 项 | 通过 | #376 草稿 92ff5d5，CI 全绿，审计步骤按依赖门 skipped（L100、L104） |
| D-51 第 6 项 | 通过 | #369 8257318 CI 全绿，E4 staging 那一半完成（L102） |
| D-56 第 1 项 | 通过 | #382 草稿 19c4657（base main，从 66e14a45 起）：修在 useVisualViewportInset.ts（根元素 ResizeObserver 补一次 sync），原用例第 713 行之前没改；修前 ×60 复现 7 次失败（check-20261121T113134Z），新用例先红后绿（T115316Z 5/5 红、T115651Z 5/5 绿），修后三组 ×60 共 180 次 0 失败；全量门禁 check-20261121T125522Z 判通过（另有 4 条 main 上同样失败，见 L173），Running 564；CI 44909710527 success；主包 1,381,447（L212–L215）[本地测][CI] |
| D-56 第 3 项 b–d | 通过 | #379 fdb823a：61e265d（3b）、f697460（3c）、fdb823a（3d），迁移与 manifest 没动；门禁 check-20261121T120007Z 判通过（另有 4 条 main 上同样失败，见 L173），Running 612；主包 1,422,723（L208、L210、L211）[本地测] |
| D-56 第 3 项 a、f–j | 通过 | #380 02d4d4c：53b2f8e 普通 merge P3 fdb823a；e5a39e2（3f 新增只读 VERIFY_reply_notice_switch.sql 与不连库的相等测试，3g RUNBOOK 开关第 1 步、正对照与四个负对照）、12c2b41（3h）、fd5baa7（3i，同句进 #380 描述）、02d4d4c（3j）；迁移与 manifest 没动；L-SQL 184/184、P3_TOTAL 703/703、EV_TOTAL 855/855；门禁 check-20261121T135041Z 判通过（另有 6 条：4 条 main 上同样失败，2 条同一类，见 L173），Running 647；主包 1,459,574（L216）[本地测] |
| D-47 第 1 项 | 通过 | 见L72；后续状态按各次写回继续更新 |
| D-47 第 2 项 | 通过 | 885603e：2190/2189/0/1，132条浏览器通过，四张标签截图已看；类型字段歧义见第16条（L80） |
| D-47 第 3 项 | 通过 | c7b0634：旧代码8条中3红；新版8条全过，三类真实源码变异均被抓到；2234/2233/0/1、132条浏览器通过（L82） |
| D-47 第 4 项 | 通过 | 2942e8e：在86ffd0e上9条中7红、2个对照通过，当前9/9；仅移除失败分支invalidatePosts的变异为1红1对照通过。完整单测2237/2236/0/1；没有应用源码变动，构建沿用L82（L83） |
| D-47 第 5 项 | 通过，含冷启动补充 | 73cde94：空栈或取栈抛错不弹入站提示，页面恢复后正常；监听/计数/普通错误不变。旧实现43/39/4/0，修正后43/43；全量2208/2207/0/1。夹具修正单独8df14c5，#374合并adc6ee7后108/108及typecheck/mpci通过。依据属[OMO自决]，见L86、L88 |
| D-47 第 7 项 | 通过 | #369、#374、#375、#370 的描述按各自最终 head 重写，包名加反引号，四个仍是草稿；D-49 没开 PR（L92） |
| P3.1–P3.8 | 部分（P3.7两库已应用并VERIFY；DoD①的PR留言待Eric定替代；其余既有部分项保留） | P3.7两库已应用并VERIFY（staging 20261126031743、生产20261126044321，name 20261120100354_community_watch_save_activity）；#379已合e46606b1（合并前PR run 45760456744）并随a60aa563发布；回复开关两库已开（staging 2026-12-12T02:22:51Z、生产 02:23:33Z），两项待验见 L676。P3.6 DoD②及client:P3-m8/m16/m17的部分状态不变；两条冻结列注释仍待后续涉及它们的迁移，L179、L499、L539；D-61第0项 |
| P4.7 第一步 | 通过 | appendix/research/campus-events.md；Eric 2026-11-28 定：先开 3715，不先问 ISSS；不定时抓取，只在版主操作时抓单条 |
| P4.1 | 通过 | 本地 wip/P4.1 5f62ddd，容器 test 2015/2014/0/1 [本地测]；不推送；已 merge 进 #380（de2d281） |
| P4.3 | 部分 | caaciorg 本地 28d59b1，Node 20/24 全部通过 [本地测]；推送等 E8，开 PR 由 Eric 做 |
| P4.2、P4.9 | 部分（P4.9另一半等E6） | 已合a60aa563并上生产H5（dpl_H8f7）；A、B两库已应用并VERIFY；P4.9另一半等E6；D60本地验收见L537–L545，D-61第0项 |
| P4.8 | 部分（iPad、微信归Eric） | 已随a60aa563上生产H5（dpl_H8f7）；iPad、微信归Eric；D60本地验收见L537–L540 |
| P4.4 | 部分（已合并，开关没设） | A、B两库已应用并VERIFY，apply md5两库55227c4b；已随a60aa563合并；开关没设；真实dry-run等P4.3和一次授权GET；D60本地验收见L537–L545，D-61第0项 |
| P4.7 第二步 | 部分 | D60 c12 bdc26d32修正系列结束、码点截断、地点上限和重复规则，13个控制完成；纯解析进入962f785b，工程§9.3定稿。白名单 3715 已随 β 合并（#391）并发布（dpl_HznP8）；生产还没请求过学校，等 Eric 导入第一条，完整导出及使用条款待Eric；L524、L529；DoD ④ 由 D-61 的迁移 C 在本地满足；DoD ⑥ 的单条 GET 已在 2026-11-28 做完（13 次，supervisor 发，Eric 授权） |
| P4.7 第三步 | 部分（C 两库已应用） | C 已在两库应用（staging ledger 20261212002425、生产 20261212013505，第 0 项）；β 已合并（#391）并发布（dpl_HznP8）；worker 按 D-33 删除（D-62） |
| P4.7 第四步 | 部分（D 两库已应用） | 迁移 D（20261207155104）已随 α 合并（#390）并在两库应用（staging ledger 20261212002426、生产 20261212013507，第 0 项）；导入和手动刷新、C+D 发布节随 α；客户端随 β 合并（#391）并发布（dpl_HznP8） |
| P4.5 | 本批未验收 | 真实数据等 D-32 |
| P4.11a | 通过 | 2026-11-26 两库 17 步、#379/#380 合并（PR run 45760456744、45765292898）、dpl_H8f7 发布（D-61 第 0 项） |
| P4.11b | 未开始 | 依赖 P4.10，以及 P4.3 或学校路径：学校路径只剩发布负责人导入第一条；成员活动 2026-12-18 已在两库打开，但网友发起的活动不算 DoD ② 的非网友来源 |
| P4.10 | 未开始，等发布负责人 | 前提 ① 仍不满足：公开活动页上没有活动（156c5bde 的 H5 发布后浏览器核，D-66 第 0 项 ⑧）；CAACI 路径等 P4.3 上线并开同步，学校路径只剩发布负责人导入第一条；成员活动开关打开不改变前提 ① |
| P4.6 | 部分，DoD⑥等Eric | 成员迁移两库已应用、成员开关 2026-12-18 已在两库打开（staging 03:55:42Z、生产 03:55:56Z，D-66 第 0 项 ⑦）；真机/开发者工具、wechat-seccheck、staging S-1仍归Eric；开关前提见阻塞33和FINAL④ |
| LEGAL.1–LEGAL.6 | 未测 | 等 D-37、D-38、D-39、D-40、D-28 |
| CONTENT.1–CONTENT.6、P5.1–P8.1 | 未测 | 依赖 LEGAL 与 P5.2 |

## 阻塞与等待 Eric

1. 【P3/P4 已上线：D-61 第 0 项】合并与上线顺序（D-53 第 0 项 g、D-54 第 0 项；托管库的事属于 STOP-2/3，OMO 不执行）：已由 supervisor 做完——#376（b4d615b）、#371（057d07d，含 #373、#378）、#369（ad986c9）、#375（e9c2604）、#374（4900722）、#377（05e0959）都已 squash 进 main；20261112120000 已在生产 15:04Z 应用并 VERIFY；20261114015420 已在 staging 15:14Z、生产 16:02Z 应用并 VERIFY（两边账本语句 md5 都是 48b65118…）。#372 已于 2026-11-20 17:24Z squash 进 3778952，C-final 已在 3778952 上通过（L152–L153），3778952 已于 2026-11-21 01:16Z 按 docs/SUPERVISED_RELEASE.md 发布到生产 H5（D-55 第 0 项，D-55 第 4 项 b 更正）。邮件印章分支 #381 已于 2026-11-21 09:08Z 由 supervisor squash 进 main 66e14a45，两个认证邮件模板已在生产后台重贴，66e14a45 已于 09:36:58Z 按 docs/SUPERVISED_RELEASE.md 发布到生产 H5（D-56 第 0 项，D-56 第 4 项 b 更正）。合进 main 不会上生产：vercel.json 关了自动部署，H5 生产只走 docs/SUPERVISED_RELEASE.md 的受监督发布（D-53 第 10 项 a）。P3、P4 的五条迁移已于 2026-11-26 由 Eric 在 staging（03:17Z）、生产（04:43Z）应用并 VERIFY，#379、#380 已 squash 进 main（e46606b1、a60aa563），a60aa563 已作为 dpl_H8f7D4i8pzVfK3Gzcnoybfhp7FJw 发布到生产 H5；回复开关 2026-12-12、成员开关 2026-12-18 已在两库打开（D-66 第 0 项 ⑦），小程序未发布；成员开关的前提见第 33 条，回复开关的前提见根 RUNBOOK『Reply notice switch』和 FINAL 第十五批 ④ 第 5 条。 补充【supervisor做】：#382已合9171976e并发布dpl_9KmHcW；#383已合d3bfc17e、#384已合321a916f，后两者仅测试未发布。
2. D-29 → E2、E3：已完成（D-53 第 0 项 b、c，supervisor 代做）。D-29 定为 A：supervisor 2026-11-20 约 03:20 与 03:45 CT 只读核对 staging-smoke，auth.users 5 个 example.invalid 合成号加 1 个冒烟号、profiles 9 行、items 2 行、posts 0 行、messages 2 行都归合成号或冒烟号；E3 的 syn-a、syn-b、syn-c 已注册确认并能登录，~/.config/illini/staging.env 已写好（600）。OMO 不在 #369 代 Eric 留言；staging.env 不 cat、不打印。P1.11、P1.12、P2.6、P2.11 由第七批第 5 项跑。
3. E4：staging 那一半已完成——supervisor 按 Eric 2026-11-19 批准把 20261112120000 应用到 staging-smoke 并 VERIFY 通过（D-51 第 6 项），#369 的 public sweep 已过（L102）。P2.6 已通过（D-53 第 5 项，L126）；P2.13 已通过（L136）。
4. 【已完成：#373 已合进 #371 的分支 7c94a11，随 #371 squash 进 main 057d07d；D-55 第 4 项 b】原记录：P1.6 跨大版本已按 D-44 做成草稿 PR #373（base #371）：合不合由 Eric 定；合之前请在带 SENTRY_AUTH_TOKEN 的发布构建里确认 source map 上传。#373 不触发 CI（ci.yml 只认 base=main）。vite 6.4.4 那条 moderate 的 CI 例外已由 #376 提供（只放行 vite 包上的 GHSA-8g5g-mxqh-grgj、严重程度不高于 moderate、到 2026-12-13，见第 20 条）；#376、#371、#373 都合并后 main 上的 Boundary 才会绿。
5. E5：已完成。supervisor 2026-11-20 把 #371 squash 合进 main（mergeCommit 057d07d，主会话核过是 origin/main 的祖先；CI run 44737046939 全绿）。P1.8 已开工：#369 上先 revert c52badf，再 merge origin/main（ci.yml 与 main 一致，三处 ubuntu-24.04 由 #376 在 main 上提供），然后依次合进 #375、#374、#377；P3、P4 等它们的子任务收尾后再合。
6. D-35 已定（A 纸本书院），HOME.4、P2.12、BRAND.7 只剩各自的任务依赖；D-34 已按 D-43 代定（B 的单字「玉」），BRAND.4 ② 由 OMO 做。
7. D-30（E7，微信后台核对）挡住 BRAND.5、P5.2；D-31 已定（A），E8（fork 与令牌权限）还没做，P4.3 只在本地写。D-40 已定（A，请律师审 LEGAL.2、LEGAL.4），LEGAL 组仍等 D-37。
8. D-37（董事会同意）挡住 LEGAL.1–LEGAL.3；D-28（轮值伙伴）挡住 LEGAL.6 与 P5；D-36 已按 D-43 代定 D（延后），BRAND.6 等内测之后，P5.1 前 Eric 要重新答复。
9. E6（官方账号 profile id）在 P3.5 与 P4.9 前需要；D-32、D-38、D-39、D-40 的截止任务见 [DECISIONS.md](DECISIONS.md)。
10. BRAND（#372）生产发布后：Eric 在 STATUS_LOG 记发布日；「原 Illini Market」（app.formerly，登录页与 /about）在发布日 + 90 天移除；同时做 E10（邮件模板、生产 DIGEST_FROM）。
11. #372 要手工合：与 #369 冲突在 api/share-post.js、en.ts、zh.ts（#374 另有 app.name / app.desc / app.tagline / app.formerly 一块）；保留 #369 的 P2.9 topicTitle / headline 逻辑与 P2.2「回复 / reply」措辞；api/share-post.js 兜底的标题和描述都取 #372（无帖时标题「玉米地 · 社区」，没有正文时描述「A post on Cornfield」，无帖时描述取 #372 的双语一句），412e14d 就是这样合的。#374 与 #372 还在 app/src/pages/plaza/index.vue 冲突：c16f0a1 删了「关注的人」名单，#372 的 BRAND.3 徽章改的正是那段；保留 #374 的删除，这块的徽章改动丢弃（名单在 pages/following，那一页照 #372）。合 #372 时 app/src/components/CommunityHome.vue 两处 u-thumb-ph-seal 占位（第 108、123 行）的「集」改成「玉」，#372 d6f393d 的测试会拦住漏改（L101）。顺序上 #372 在 #374 之后任何时候合（第 1 条）。

   #369 → #374 冲突图（D-48.3，实合 ae058c2）：

   | 文件 | 合并规则 |
   |---|---|
   | app/src/pages/plaza/index.vue | 保留 #374 的 following 帖子流、invalidatePosts 与 openComposer(board?)；加入 replyRestricted；六个 compose/click 入口共用发帖前限制检查 |
   | app/src/pages/post/index.vue | 同时保留 authorBlocked、replyFailed 的布局/重试状态与 replyRestricted 提示及写入前拦截，三处逐块合并 |
   | app/smoke/community-board-deeplink.test.mjs | 保留社区路由测试工具，另补 isSuspensionActive，避免重复导入 |
   | app/smoke/community-post-topics.spec.ts | 保留 view=all 和 New topic/发话题；加入 L2–L5 门禁与 options.open；正常账号夹具同时提供话题与旧式动态，保留两种回复入口验证 |
   | app/src/composables/i18n/messages/en.ts、zh.ts | 自动合并会各留两份 plaza.restrictedReply，手工去重为每语言一份；未改变值 |

12. 【已完成：#379、#380 已于 2026-11-26 改 base 并 squash 进 main（D-61 第 0 项）；七条已合并分支 2026-12-12 已删（第 0 项）；三条 D-62 分支已删（D-64 第 0 项）】原记录：改 base 与删分支（D-54 第 3 项）：#379（P3）、#380（P4）的 base 先不动，直到 P3 迁移已在 staging 应用并 VERIFY（P3.7 DoD ①）；然后把 P3 的 base 改到 main 跑 CI（P3.7 DoD ②）。P3 改 base 之前 supervisor 不删 codex/community-restricted-20261113；P4 改 base 之前不删 P3 的分支。改 base 到 main 时：只有 `git rev-parse S^{tree}` 等于 `git rev-parse H^{tree}`、并且 H 已是 P3 的祖先，才 `git merge -s ours S` 记下这次 squash；树不相等就普通 `git merge origin/main`，迁移或 manifest 冲突照 BACKLOG §14 第 14 行。#377 的 H = 9be6a56、S = 05e0959（树相同，L146）。删 base 分支会关闭依赖它的 PR 且不能重开。
13. 首页、新页头、板块页、全部讨论已编进小程序。#374 6bdca97（含 #369 04edaa3、#375 571be45）CI 环境主包 1,373,060、余 199,804；五个 PR 本地集成（再加 #373、#372）1,374,461、余 198,403（L90），满足 64 KiB 目标。微信开发者工具/真机仍须验证渲染、胶囊、路由、操作菜单标题、空栈提示抑制、首次分包下载/离线失败与返回栈。没有preloadRule，login/search/notifications/settings/legal等首次进入要下载；本批不加预加载规则。首页6+inbox 2+notifications 2=10，onShow资料读取可到11；D-47.3只限首页。按supervisor核查，基础库3.8.10起超并发请求才排队，更老版本可能直接失败；manifest未设最低基础库，需Eric实测并定最低版本。小程序构建须有VITE_BASE_URL。showModal加权规则只核验3.15.0–3.15.2；showActionSheet只检查itemList不超过6项，title/alertText和条目文字不限长，更早版本未核。

14. 【已完成：#377 已由 supervisor squash 进 main 05e0959，20261114015420 已在 staging、生产应用并 VERIFY；D-55 第 4 项 b】原记录：D-49（#377，草稿，head dd44f98，base 是 #374 的分支 codex/community-home-20261112，D-52 第 1 项）：#377 最后合。前提是 staging 和生产上都已应用并 VERIFY 了 20261112120000，再在两边依次跑 PRECHECK_20261114015420 → 应用迁移 → VERIFY（都返回空、不报错）；生产上没有前一条时 D-49 的 PRECHECK 会报 restricted_account_writes_column_missing。尽量在低流量时段应用（会在 10 张表上短暂加锁，含 storage.objects 上的 ACCESS EXCLUSIVE），因 lock_timeout 或死锁中止会整体回滚，重跑即可（仓库 RUNBOOK，dd44f98）。没有 ROLLBACK 文件，删两条新的 storage.objects 策略要用 Dashboard。删 #374 的分支之前先把 #377 的 base 改成 main（第 12 条）；#377 改成 main 之前没有 CI。12 条待定政策问题见 #377 描述与 FINAL 第五批 D-49 一节。

15. 【已完成：第四批收尾规则】D-50撤销生产按钮超长误报；本次再补MP/VUE3条件与pages内非注册组件的扫描盲区，英文注释明确非Latin-1的每个UTF-16单元计2（单个非BMP emoji计4）。showActionSheet只查itemList≤6、文字不限长（已核基础库3.15.0–3.15.2）。所有正式FINAL④/⑥的新增内容在本轮收尾同提交真正写入；内部草稿不算正式报告。D-46到D-50完成或按规定停下后结束目标、取消续跑，不续接BACKLOG。

16. D-47.2：SPEC只给了“守则/指南”标签和社区守则名称，未定义帖子类型字段。当前按官方精选帖标题中的“社区守则/Community guidelines”识别守则，其他显示指南；这不是稳定元数据规则，标题改名/其他守则文档如何分类仍需明确。近期活动home.events、home.allEvents已在#380的CommunityHome.vue渲染；这部分不再等待P4.8，标签元数据约定仍待定。

17. 用号按D-59第0项：ChatGPT login-3不设上限，用到OMO自动95%跳号；Claude各号7d上限85%，顺序default → account-2 → account-5 → account-4，account-3已过期最后；ChatGPT default、login-2已过期。reset由Eric做，supervisor看用量并发停下通知；OMO不查用量、不切号、不切模型、不改~/.omo，收到停下通知才按D-51第1项收尾。

18. BRAND.7（E12）：已完成（D-53 第 0 项 d，supervisor 代做）。supervisor 2026-11-20 约 03:22 CT promote 预览 dpl_3bG2SKTAmQsa7jEmScy2cHHpnk1y，新生产部署 dpl_7p18WL7JTqxbK8VKqNVVnYepLj1b，`curl … | grep -c 玉米地` 为 6；回退用 dpl_E3AmucjjeUZfCmPQ7NQRi2eiaAv6。BRAND.7 的 DoD ④ 完成。「转发 · CSSA」的虚构活动按 Eric 2026-11-19 的选择保留。D-37（董事会同意）仍未拿到，LEGAL.1 照旧开着，这是 Eric 的取舍。
19. 给运维的提醒（D-52 第 4 项 g，更正 L105 的说法）：本地镜像 supabase/postgres 17.6.1.104（和生产的数据库版本一样）上，用 postgres 或 supabase_admin 登录，再 `SET ROLE` 到 anon、authenticated 或 service_role 去调用没有 EXECUTE 权限的函数，后端会 SIGSEGV、整库重启；以 authenticator 登录（也就是走 PostgREST）是正常的 42501。所以 App 用户大概率触发不了，运维会话会。托管库上的 supautils 和 PostgREST 版本可能和本地不同，这一点没核；OMO 没碰任何托管库。可选的镜像版本 17.6.1.167：核查方在这个版本上没复现崩溃。
20. #376 已在 2026-11-20 12:35Z squash 进 main（b4d615b）；Eric 选的 B 路线由 #378（vite 6.4.6）完成，已随 #373、#371 进 main（057d07d）；main 上 run 44739894523（057d07d，run_attempt 2）七个 job 全过（D-54 第 1 项 d）。#371 合并后三个浏览器 job 要不要回到 ubuntu-latest（P1.5 DoD ③）仍由 Eric 定。
21. staging 上 posts_visible 的写权限是 041 建视图时的默认权限，没收回（security_invoker，不算提权）；要不要收回由 Eric 定。
22. staging 账本另有两条对账（2026-11-25 经 Eric 批准，supervisor 做）：staging_reconcile_20260903070000_function_whitespace（20261126030631）和 20261003175231_admin_support_email_ledger（20261126031116）。staging 仍缺 20260811140018、20260811143207，另有十几处函数体与生产不同，本批不补；迁移 C 的 guard 不依赖它们（D-61 第 3 项）。
23. 5 个留下的证明 worktree 要删得用 --force（RUNBOOK §3 不许 OMO 做）；改动和未跟踪文件已存进 ~/work/evidence/D51/worktrees/（L97）。
24. 仓库 2026-11-20 07:15Z 起公开（D-52 第 4 项 a2）：材料分支、DECISIONS（含 D-51 里的账号邮箱缩写）和几个 PR 描述里已经有账号邮箱和工作站路径，现在任何人都能看到。OMO 不改写历史去删它们，要不要处理由 Eric 定。本批起不再往仓库加原始日志、带真实数据的截图、账号邮箱、凭据和 /home 开头的绝对路径。现行文件已换成槽位名（D-62 8f），记录文件里剩下的，Eric 2026-12-11 定不改写，以后只写槽位名（第 0 项）。
25. D-53 第 0 项（照抄）：a【Eric 选】生产上线走「先验收再上线」：合 #369 之前，P1.11、P1.12、P2.6、P2.11 要在 staging 上通过，P2.13 也要完成。b、c【supervisor 做】E2（D-29 定 A）、E3 已完成，见第 2 条。d【Eric 选】品牌和 demo 现在就上；E12 由 supervisor 做完，见第 18 条；#372 由 supervisor 按上线顺序手工合。e【Eric 选】vite 走 B 路线，见第 20 条。f【Eric 选】D-49 的 12 条政策问题全部按「不新增权限」定：行为类维持现在的服务端行为，措辞类沿用现有文字，代码不改。g【supervisor 做或将做，只授权 supervisor，不授权 OMO】合并：vite PR → #373 的分支 → #371 的分支 → main（E5）；验收通过后：生产应用 20261112120000 并 VERIFY，依次合 #369 → #375 → #374，staging、生产先后对 20261114015420 做 PRECHECK、应用、VERIFY 后合 #377，再手工合 #372，每步之后看生产。P3、P4 的迁移不在本批上线范围。RUNBOOK §11 的 E2、E3、E5、E12 已由 supervisor 在 362087f 按此标状态。
26. D-53 第 9 项（照抄，【supervisor 做】）：#371 在 7c94a11 上的 CI（run 44731585297）只有 Build H5 失败，ubuntu-26.04 上 WebKit 起不来；所以先把 #376 squash 合进 main（b4d615b，12:35Z），再把 main 合进 #371 的分支（6d481d0）。#376 进 main、#371 还没进的这段时间，main 的依赖审计会因 intlify、follow-redirects、glob、minimatch、qs 的 6 条公告变红，属预期，#371 合进去就好。supervisor 已独立核过：#378 在容器里用自己下载的输入重建两次，与提交的归档逐字节相同；#376 的审计步骤过了 55 种输入和真实 registry 的测试。P1.8 仍按 D-53 第 7 项 a 看 #371 的 mergeCommit。

27. D-53 第 8 项 g：P1.11、P1.12 第 4 次都在固定 7b18f20 上通过，仅证明 main 基线与探针本身；合 #369 和合 #377 之前，supervisor 仍要另派同一份探针（sha256 不变）在要合的 head 上各做确认跑，不计入这次 5 次预算。OMO 本轮不推进 main worktree、不改应用代码、不合任何 PR；第七批④、⑥按此保留候选 head 确认跑。
28. 上线进度（【supervisor 做】，L141、L146、D-54 第 0 项）：supervisor 独立核过第七批的 vite（#378）、#376、P1.11/P1.12 第 4 次、C-369、P1.8 级联；P3、P4 的核查发现在本机清单里（不进仓库，只引编号），按 D-54 第 2 项修。生产 15:04Z 应用 20261112120000 并 VERIFY；#369、#375、#374 依次 squash 进 main（ad986c9、e9c2604、4900722）；staging 15:14Z、生产 16:02Z 应用 20261114015420 并 VERIFY；#377 加 -s ours 合并 9be6a56 后 squash 进 main 05e0959。#375 在 15:08:01Z 改 base 之后于 15:08:27Z 被关闭、15:08:29Z 重开（L141 漏记，D-54 第 1 项 e）。#372 由 OMO 手工合 main 05e0959（f5dd044，CI 44778423032 全绿）后由 supervisor squash 进 main 3778952；C-final 在 3778952 上 cfinal-1 通过（P1.11 3 passed、P1.12 1 passed，A/B/C 都未受限，L152–L153）。 D-55 第 0 项补：2026-11-20 17:24Z #372 squash 进 main（3778952），C-final 在 3778952 上通过，main 上 run 44783052160 七个 job 全过；2026-11-21 01:16Z supervisor 按 docs/SUPERVISED_RELEASE.md 把 3778952 发布到生产 H5（候选部署就绪、release readiness 通过后，Vercel 自己把两个生产域名指过去，supervisor 没有调 promote；www 与候选的 deployment-identity 都核到 3778952）；同一晚 supervisor 在 Supabase 生产后台把 Confirm signup、Reset password 两个认证邮件模板换成 3778952 的文件内容（正文 sha256 与 git 一致），SMTP 发件人名改成「玉米地 Cornfield」，发信地址和密钥没动。#374（15:32:29Z 改 base、15:32:31Z 关闭、15:32:33Z 重开）、#377（16:03:34Z、16:03:36Z、16:03:38Z）改 base 之后也各被关闭、重开过一次。账本：supervisor 2026-11-21 03:36Z 只读核过，生产 146 行、staging 199 行，都没有 20261120100354、20261120122054。 第八批验收（D-55 第 0 项，D-56 第 4 项 b 补）：supervisor 六个维度独立核查，没有阻断项；复现了 P4 4c1c666、P3 042427c 的全量、smoke、主包和 P3 的 L-SQL，四个迁移的 sha256 与 manifest 一致；C-final 在 3778952 上通过（L152–L153）。D-56 第 0 项：
     - 第九批验收：supervisor 做了七个维度的独立核查（P3 迁移、P4 迁移、P3 客户端、P4 客户端、门禁、报告、L178 那段文字），每条 blocker、major 配一个反驳方，最后由一个覆盖审阅逐条核 30 条发现。没有阻断项。在 tony-ws 自己的目录里复现了：P4 24ff7bf 全量 TEST 2898/2897/0/1、pg_skips 0，smoke 647 条 640 passed、6 failed、1 skipped（失败的 6 条是首页、广场、活动页的浅色深色巡检，控制台错误与 OMO 的日志逐类同数；marketplace-responsive.spec.ts:699 那次碰巧通过），主包 1,459,446（packageBytes 与 OMO 的逐字节相同）；P3 7ccb195 TEST 2799/2798/0/1、主包 1,422,595；L-SQL 184/184、P3_TOTAL 703/703、EV_TOTAL 855/855、P3_SWITCH default=off；四个迁移的 sha256 与 manifest 一致；.github 和 vercel.json 与 main 相同；没有越过【硬】条。30 条里 25 条已修；gates:B8-1–3 的不修理由接受；report:B8-6、B8-2 只做了一半（本条第 4 项 a、b）。
     - 第九批核查确认的新发现在 tony-ws 的 `~/omo-ctl/review-b9-findings.md`（只在本机，权限 600，只引编号）。标「改进前必修」的必须修；「潜在」的按本条写明的做法；「小」的修，或在 STATUS_LOG 写明不修的理由。
     - 上线进度【supervisor 做】（UTC）：2026-11-21 09:08 把 #381 squash 进 main（66e14a45，树与 c1cacb6 相同）；随后在 Supabase 生产后台重贴 Confirm signup、Reset password 两个模板（改前核过与 3778952 的文件相同，改后与 66e14a45 的文件相同，标题和 SMTP 没动）；main 上 run 44888125550 七个 job 全过后，按 docs/SUPERVISED_RELEASE.md 发布：create_deployment 一次得到 dpl_DQwi8ZByxr7eroQRw94h4UuVNAwe，09:36:58 就绪，Vercel 自己把两个生产域名指了过去，没有调 promote；www 和候选的 deployment-identity 用新 nonce 核到 66e14a45；发布后一小时生产日志没有 error、warning，background-jobs 每分钟 check-in ok。回滚目标是 dpl_AqYX8W（3778952）。
     - L178 那段文字查清了：不是注入。三段「主会话」文字都是主会话真发的 task_send（sha256 与主会话记录里的调用参数逐条相同）；OMO 的宿主把 steer 接在工具输出后面、中间没有分隔，子任务分不出来。「换账号邮箱」那段是 06:15:09Z 号池换号之后 Claude Code 自己插入的 session context 提示，只说明当前用户邮箱，没有要求换任何东西；换号在前，提示在后。仓库没有外部 issue、评论或 PR。真正的缺陷是消息通道分不清（process:B9-1）：第八批 st_01a1f9cc 就因此没照真 steer 做，抢在 C-final 前面跑了容器。按第 2 项改。
     - D-55 第 5 项「控制台错误只有一句」是 supervisor 写错了，main 自己的失败也是三句一组。L177 按三句判、L192 把 marketplace-responsive.spec.ts:699 记成「main 上同样失败」，supervisor 复现过（main 3778952 30 次失败 4 次，P4 30 次失败 6 次，报错都是期望 830、实得 480），两处判法都予以追认。第十批起按第 5 项的新写法判。
29. E6：COMMUNITY_OFFICIAL_PROFILE_ID 没设之前，P3.5 的 set_post_official 和 P4.9 的 create_event_discussion 返回 409 official_profile_not_configured、不落库；set_post_featured、hide_event、unhide_event 不依赖它（D-54 第 1 项 b 更正）。设好后补这两项的另一半。dpl_HznP8 发出时没带上 E6；建议 Eric 在下一次受监督 H5 发布前设。
30. P4.6 的产品问题：被隐藏或下架的成员活动仍占组织者两个名额之一，作者自己删掉讨论帖的不占，要不要改由 Eric 定（L140）。D-57 按现行规则实现，supervisor 代定，待 Eric 确认。
31. 已结：P3 80aae635 起（check-20261124T235148Z，L493）、P4 c2 e5097bea 起（check-20261124T233431Z，L487；P4 最终 check-20261125T072124Z，L537）巡检 0 失败，D-56 第 5 项四条件豁免和 D-57 第 11 项 pages.smoke 那一款退役。P3、P4 已于 2026-11-26 squash 进 main（e46606b1、a60aa563），不会再有 main 合进 P3、P4；这条规则改挂 #385：#385 合 main 时先普通 merge，再单独一个提交补 STUB_READS（广场加 rpc:list_community_events；活动列表读三项；不带 id 的详情页什么都不读，显式写 []；发起页只读成员开关），同一个提交把 pages.smoke.spec.ts 第 201 行那句注释改准；本批 c1 58c34fe9、c2 1a5dd986，门禁 check-20261127T183850Z（L571）。#385 squash 进 main 以后，任何改变巡检路由读法的提交，在同一个提交里改 STUB_READS。
32. 【已完成：五条迁移已在两库依次应用并 VERIFY，#380 已合并（D-61 第 0 项）】原记录：#380合并前，public smoke须在依次应用20261120100354、20261120122054、20261122035253、20261123201501和20261125004742并分别VERIFY的库上跑绿。A原候选74caf746验收后按L446冻结，0785419先推；0e7fbc13的新门禁/SQL在冻结后，两者supabase树同c04dbb1d，A未重冻，字面顺序偏差见第十四批更正。B sha256前8位80395cc7，于L542首次冻结、记录79f80ea随材料a3da055先推，再推P4。B之后先VERIFY_B，再member→reply，不跑VERIFY_A。schema预检已有三个同步函数探测，A缺失会红；B只能靠VERIFY_B。本地托管方式演练过，真实库默认ACL和public smoke仍须核，L533、L539、L544–L545。
33. 成员活动开关在 staging、生产分别由 Eric 或具名授权人操作；前提是根 RUNBOOK「Member events switch」的七个条件，其中包括 Community campus checks release 两库第 9 步（12-12 已过，第 0 项）、Community member invisible-text release（迁移 E）两库第 6 步、Community public-content invisible-text release（迁移 F）两库第 7 步，以及带 D-63 客户端（e3）的受监督 H5 发布。成员开关 2026-12-18 已在两库打开（staging 03:55:42Z、生产 03:55:56Z，D-66 第 0 项 ⑦）。Eric 2026-12-11 定 D-63 只做成员活动（第 0 项）。迁移 E（20261216021530）与它的 PRECHECK、VERIFY、REGRESSION 已起草，在 61ab1d99 冻结（L701），随 #392（2792c86d）合并，2026-12-18 两库应用（D-66 第 0 项 ③⑤）；客户端 EVENT_INVISIBLE 在同一分支换成 E 的类（e3，4173 个码位），随 #392 合并，随 156c5bde 的 H5 发布上线（D-66 第 0 项 ⑥）。码位全表见 ENGINEERING §13 第 13 行；L403 六条 authenticated 探针 SQLSTATE 00000、各 1 行，三阳性对照通过并全回滚；E 的 REGRESSION 只在 tony-ws 的 L-SQL 上跑过（21/21，L694），未做渲染/线上测试。两库第 9、16 步之后读开关行都是 enabled=false（D-61 第 0 项）。迁移 F（20261216144317）与它的 PRECHECK、VERIFY、REGRESSION 在 codex/community-public-content-invisible-20261216，在 670ae84d 冻结（L730），随 #393（f4901816）合并，2026-12-18 两库应用（D-66 第 0 项 ③⑤）；REGRESSION_F 只在本机一次性 L-SQL 上跑过（24/24，L724、L725）。
34. 已覆盖：cca63d95的wide messages用例在1280双栏下先红后绿，已随#383进main d3bfc17e（D-59.9b）。iPad真机检查仍归Eric。
35. 【已结：#386 把两个 smoke job 的上限改为 70 分钟；加镜像步骤 Eric 未批，建议放弃（FINAL 第十五批 ④）】原记录：public和authenticated smoke的job上限45分钟；本批962f785b实际Running N=802。按三份既有样本及main321a916f的run45248909343两个job，共五份线性推算依次53.51、32.42、38.06、41.73、38.25分钟；样本44647478789超过8.51分钟，其余不超。新表见第十四批④；第十二、十三批原表不改。这是推算而非本批CI实测；建议Eric批准后由supervisor在#379 squash前开config PR，把两job改70分钟并加镜像步骤；本批未改ci.yml。
36. 【P4.11a 已完成（D-61 第 0 项）；P4.11b 待做，拆法见 BACKLOG，待 Eric 确认】原记录：P4.10 DoD⑤随P4.11发布，而P4.11又依赖P4.10，形成环。建议Eric拆P4.11a（五条迁移、#379/#380、一次H5受监督发布，沿用第一步导航）和P4.11b（P4.10、小程序与原DoD②③）。CAACI路径先应用A和B、P4.3上线并开同步；学校路径等D61学校写库。本批不写P4.10、不改BACKLOG依赖，建议不是批准。

37. 【已完成：B 已在两库应用，apply md5 两库都是 55227c4b（D-61 第 0 项）；B 之前才用的那段恢复 SQL 由 campus 分支 0de9c76d 从根 RUNBOOK 删去，随 campus PR 合并生效（D-61 第 6 项 f）】原记录：缺席计数溢出：B 20261125004742已写好并首次冻结（80395cc7、L542），随962f785b推送；P4.11按顺序应用五条，归Eric。建议A/B同窗，不接受溢出为已知问题；B推送后只能另起获批前向迁移。
38. 空的完整快照不加守卫，照常记缺席，empty_snapshot、outcome=ok、不报Sentry；supervisor按D43代定，Eric可推翻，见第十四批⑧。
39. apply、finish失败已按调用位置改为apply_*、finish_*；上游码不变，finish_*仅进日志、不写sync_state，读法见根RUNBOOK“CAACI events sync”。
40. 【已结：P4 已合并，~/work/illini-events-20261120 退役只读（D-61 第 1 项）】原记录：P4目录已在D60第1项对账，74caf746改名保留不推，D59 delivery-tree只读退役；本批按原名codex/community-events-20261120快进推962f785b，不改写旧分支。
41. C、D 已在两库应用（staging 2026-12-12T00:24:29Z FINAL ok，ledger C 20261212002425、D 20261212002426；生产 01:35Z 起跑 FINAL ok，ledger C 20261212013505、D 20261212013507），成员开关 2026-12-18 已在两库打开（staging 03:55:42Z、生产 03:55:56Z，D-66 第 0 项 ⑦），回复开关两库已开（第 0 项）。
42. community-report-views.spec.ts 的旧 :64 使用 getByText 同时命中 installToastAnnouncer 的 sr-only role=status 和原生 toast；与 #385 的 registerToastHost 无关。D-62 followups 本地提交 094bb578 已拆分两条断言，修前两宽度复现、修后 20/20 和 V1–V3 均完成（L600–L603）；首推门禁已跑完，只有与基线相同的两条 listing 失败（第 43 条），g2 175c9d61 的全部门禁也已跑完，结论相同（L647、L648）；修复已随 followups 第一次推送 175c9d61 进草稿 PR #389（L651），PR CI 里 report-views:51 通过、只红具名例外的 listing 两条（L658）；#389 已于 2026-12-08T19:36:00Z 由 supervisor squash 进 main（68d4a3b2）；「已结」由 supervisor 标。
43. supervisor 已判（2026-12-07）：具名例外 + g3。listing-numbers-are-readable.spec.ts:146、:179（原文 `the seller rating has an unhittable right edge`、`the initially visible seller rating has an unhittable right edge`）在 main（c3b6ae6b）上随日期失败：材料 PR #370 的 run 47867303854、main 定时 run 47935534793 同样只红这两条；首页学期横幅在 fall_session、spring_session、summer 不渲染，12-01 进入 finals_fall 后出现。按具名例外：followups 第一次推送、α 和 β 各次推送的 tony-ws 门禁，以及 α 和 followups 第一次推送触发的 PR CI，失败至多是这两条且原文相同的按通过算；含 g3 的 head 不适用例外。二 a 诊断（L652）：12-07 有 .semester-banner（height 88.390625），探测点 y 609.359375 在 feed 滚动容器下边 594 之外、命中 .tabbar 里的元素；评分 client 30、scroll 30、width 30.3125、visibleWidth 30.3125，横向没被裁；11-27 没有横幅、rightEdgeIsPainted true。g3：已推送（549a117f，随 head 8145f519 推送），PR CI run 48079738904（attempt 2）全绿。基线记录见 L591–L592、L599、L615、L647。#389 已于 2026-12-08T19:36:00Z 由 supervisor squash 进 main（68d4a3b2）；「已结」由 supervisor 标。
44. supervisor 已判：g4 修四个 advisory ID（以三 b 结果为准）。main 定时 run 47935534793（c3b6ae6b）的审计红在 GHSA-786j-gfwp-vhm5（@intlify/core-base、@intlify/shared，moderate）、GHSA-6jpm-p5cq-9q44（terser，moderate）、GHSA-37g9-w4hg-h9qr（ws，high）；门禁的 npmaudit 另报 GHSA-3924-r96c-gp9w（minimatch，low，CI 不挡）。判定七（L650）：confirm-main 与 followups 175c9d61 背靠背各报 39 条（5 low、30 moderate、4 high），ID 集合相同、恰为这 4 个。三 b（L655）：install（npm ci）rc=0、lockfile 前后 sha256 不变，npmaudit rc=0、found 0 vulnerabilities。不含 g4 的 head（α、β、followups 第一次推送）照 D-60 第 10 项 b 判审计。g4：已推送（8145f519），PR CI run 48079738904（attempt 2）全绿。#389 已于 2026-12-08T19:36:00Z 由 supervisor squash 进 main（68d4a3b2）；「已结」由 supervisor 标。
45. supervisor 已判（2026-12-08）：先按偶发处理，只重跑一次；重跑一次 install、smoke check-20261208T081623Z-smoke.log，809/808/0/1，:101 用时 6.7 秒，超过 6.3 秒门槛，其余各条都满足（L664；g4 head 全量门禁那次 :101 超时的原文见 L660，先留证据和起跑见 L663）；supervisor 再判（2026-12-08，steer-45b，L666）：这次重跑算通过；:101 两次变慢的原因没查清，不能排除和 g4 有关（放行依据：按 import 静态核，g4 改的包浏览器端和开发服务器进程都加载不到，g4 的 minimatch 也不加载（glob 用的是自己打包进去的那份），用 CI 占位环境变量构建的 H5 和 mp-weixin 产物及预构建文件与 main 逐字节相同，放行的代价只落在开发服务器上跑的测试和本地开发上（主要是 tony-ws 的门禁）。旁证（分不出偶发和 g4，不是放行依据）：重跑全量里超过各自历史最大值 0.3 秒以上的只有 2 条，多出 0.4、0.5 秒；两次 :101 最慢都落在 tony-ws 磁盘 I/O 尖峰的 10 分钟里（UTC 12-08 01:00:00–01:10:12 iowait 29.77%、08:40–08:50 16.83%，前一段 0.81%、0.75%），尖峰来自 smoke 容器内外分不出（UTC 12-07 02:40–02:50 没有 OMO 容器在跑，sda await 也到 80.15 ms、读盘 6207.70 kB/s，有页缓存回收；UTC 12-01 到 12-07 iowait 超过 10% 的 10 分钟段共 22 个，约占 2%，都没有 OMO 或 supervisor 起的容器在跑，也没有 supervisor 的 ssh 登录）。弱处：没有做运行时追踪，卡在哪一步没查；带真实环境变量和 Sentry 插件的构建没有比；L660 同次全量另有三条用例明显变慢（:259 phone offer 20.0 秒、:578 两条 3.8、4.2 秒），原因没查；重跑是事先定好的一次，:101 又超过了此前 34 次通过的最大值（重跑只跑 install、smoke，此前 34 次多数在 test 之后跑；g4 head 的两次全量也是 12-08 仅有的两次全量），门禁日志里跑到 :101 的 36 份全量里最慢的两次都是 g4 head；两次 I/O 尖峰都在 g4 head 的运行里；I/O 来源没查）；第二次推送 8145f519，PR CI run 48079738904（attempt 2）全绿，:101 用时 1.3 秒。#389 已于 2026-12-08T19:36:00Z 由 supervisor squash 进 main（68d4a3b2）；「已结」由 supervisor 标。
