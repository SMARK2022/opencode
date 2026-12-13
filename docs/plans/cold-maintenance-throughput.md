# Canonical Implementation Plan: Cold maintenance throughput and progress

> Status: verified
>
> Revision: R6
>
> Approved revision: R6
>
> Audit mode: full-scope
>
> Requirement source: Session GOAL generation 7, §1
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-14

This file is the sole implementation specification for this task. Chat
summaries, superseded revisions, and builder rationale outside this file are
not implementation authority.

## 1. Verbatim Requirement

下面请你结合如上的这些一些情况，你去检查一下，看一下当前代码是不是存在一些过分的，或者读取一些本身不该读取，或者说这种过度串行化呀，或者说过度读取导致的这种 wall time 过长等等一些问题。你去看一看有没有这种东西。read only看一看，要不要去进行调整。如果调整的话怎样调整。按照我的理解，当前应该是很多逻辑有一些时候它实现得过于奇怪了。按照我的理解，它整体修改，生产代码的修改甚至都不会超过240行，就能解决这些各种各样的一些疑难杂症，解决一些不必要的一些读取，并且对一些重要的一些关键的这种逻辑内容进行一些必要的一些串行化、并行化等等一些操作，来实现这种加速。你可以看到当前的逻辑其实很缓慢很缓慢。按照我的理解，它应该能够更加优秀地吃满整个CPU的一个并行化，然后同时相应地这个又能够减少一定的不必要的这种 I/O。

OK，下面需要你去进行相应的完整的意向，仍然是完整完成相应的任务。然后这个是你可以写在一个新的 plan 里面，然后我只是把同样的一个 GOAL 给你打开了

同时我希望我能够，就是我希望一些不必要的流程能够大幅度地去避免。就比如说对全表，或者说全数据库进行不必要的一些便利。因为它有的时候在展示的信息可能只是要展示一个空间，那就没必要去展示有多少个这个东西啊，巴拉巴拉一些东西。然后同时它这个进度条当前显示得也极其奇怪。像是那个最终的回收阶段，他们最终的存档留档阶段，它就没有被包含在那个进度条的逻辑里面，然后等等一些逻辑就极其不清晰，用户反复看到说还有多少，还有多少，然后就看到你说没有，就是一会儿又没有这个 ETA 了等等这些东西，这就很麻烦。

最终，你应该进行Commit Commit，每次Commit之后都进行一次Push尝试。请注意，如果你这个Push之前的Preflight已经通过了，那就不要再Push，不要再Push第二遍，把这个东西合入主线。如果没有被Push过，那就进行一次Push触发Preflight，不要运行其他命令，就运行一次Git Push去触发Preflight。如果Preflight通过就没有问题，视为任务结束。如果Preflight出现了红色测试，如果不是你引入的，你可以去重新运行。你应当撤回对应的Commit进行调整修改，再重新Commit。请注意，不得追加Commit，不应当浪费大量时间在各类全量实验上。

我觉得现在修改的一个设计面儿涉及到P0、P1全部都要去调整修改。然后P2的话你可以适当的去也去结合着修改着你那个你所生成的那个第一个P2。

修改逻辑是错误的。你当前的修改，我要求你的修改的生产代码的新增行数，新增行的平均行长度，必须小于等于旧的行长度的平均行长的1.1倍。请注意包含空行。你当前只是在把大量的逻辑压缩到同一行内，而没有真正实质性地对代码进行调整，进行优化，进行简化。当前的实现是有问题的，请你撤回。同时测试代码也是一样的逻辑。同时我给你出的240行的修改指的是生产以及测试的总体行数，或者这样吧，就是总体生产与测试的总修改行数限制为320行以内。

平均航程按照每一个文件进行计算。

算了，我调整一下，我对你的约束限制在三百六十行以内。

$$
新增行平均长度 \leq 1.15 \times \max
\begin{cases}
本次删除行平均长度\\
修改前整个文件平均行长\\
项目同类型文件平均行长
\end{cases}
$$

Fixed pre-R1 HEAD: `244ba1345912306251ba8109349cb5430f123d17`.

独立维护性能任务，后续实施指令取代最初的只读调研限制。任务范围采用用户引用的优先级表：P0 候选索引查询、空间读取、有界并行；P1 按 ID 复查、资格短路、跳过 Event 空任务、完整统计按块解码；P2 首项复用序列化；另含明确要求的进度和 ETA。

## 2. Explicit Non-Goals

不改归档格式、压缩等级、公共 HTTP/SDK、索引或迁移、算法可逆性、搜索、显式 VACUUM/截断规则。保留每批成功发布时的 PRAGMA optimize（旧方案 `unified-session-cold-archive.md:451` 记录读路径依赖）；不改 Workflow、Guard、test-ci，不启动业务 OpenCode/Daemon，不读用户数据库，不做全库实验。

## 3. Repository Context

| 来源 | 约束 |
| --- | --- |
| CONTEXT.md，docs/adr/README.md、0001 | 原有 Session 生命周期；唯一 ADR 关于分诊，不改变维护契约。 |
| 根、packages/opencode、其 test 的 AGENTS.md | 类型和测试在包内跑，Drizzle、显式 fixture 和 Effect；不改协议生成。 |
| docs/guides/workflow.md，.opencode/policy/first-principles-engineering.md，.opencode/templates/canonical-plan.md | 精确版本、行为门禁、审计及提交；仅主代理编辑。 |

## 4. Files and Evidence Read

下文 S/M/C 分别为 packages/core/src/storage/cold-store.ts、cold-maintain.ts、packages/opencode/src/cli/cmd/db.ts。

| 证据 | 相关性 | 类别 |
| --- | --- | --- |
| S:127–310,344–421,986–1106,1658–1705,2138–2183,2711,2780,2875–3220 | 资格、按字段分组、计数、物理选批、块发布、统计 | observed |
| M:43–216,241–365,493–721；同目录 cold-codec.ts:276,1308–1355,1409–1493,1630 | 控制请求、游标与任务，Zstd 与既有池 | observed |
| core/src/session/{sql,compaction-boundary}.ts、event.ts、event/sql.ts、database/{database,sqlite.bun}.ts | 唯一键、索引、类型映射，连接注册、按序发布 | contracted |
| C:135–165,262–365,482–516,565–688,724–751,806–820,874–906，opencode/src/cli/{maintenance,tui/worker,tui/server-lock}.ts | 终端/JSON、分派、租约、预约与原子 checkpoint | reachable |
| core/test/{session-projector,event}.test.ts，opencode/test/{cli/db-maintenance,storage/cold,storage/cold-v3}.test.ts | 同时间戳内容替换、回放中断、旧进度、警告、损坏和共享 | contracted |
| 用户实机记录，D:/Temp/opencode/cold-throughput-g7.ts，script/guard/preflight.ts | 118m54s、阶段丢失、红信号和单次预检 | observed |

## 5. Current Behavior

CLI → 本地 runOffline 或 /maintenance → parse/prepare → maintenance Worker → maintain → database reservation → S；SQL 完成释放预约，池编码及文件 checkpoint 独立，进度通过回调或轮询送还 C。字段→payload FIFO→逐批 Event→逐批 Part；M:690 两个归档 total=0 导致脉冲，C:302 只有两种标签。结束后 C:645/674/893 为页面读取完整 status，含 packKeyStats 和 eligibleOwnerCount。显式 db status 还应报告共享/孤立和资格。

## 6. Supported Input Domain and Reachability

| 输入 | 生产者 | 保证 | 可达路径 | Owner | 类别 |
| --- | --- | --- | --- | --- | --- |
| 全库或单 Session，年龄 0 或正数，批 1..5000 | CLI/控制 | 现有校验，子会话独立年龄 | prepare/commit | S | contracted |
| 已归档、类型间隙、末尾大记录、重启 | Event 顺序/Zstd 框架/旧任务 | 唯一 ID、持久 seq、cursor | resume → M | S/M | reachable |
| 中途修改或取消/失败 | 前台用户、signal、Worker | lease、短事务 | SQL 在各预约内 | M | reachable |
| 跨 Hash 共享、冷热同 key、部分退休 | fork、解冻 | block_ref 仅有计数；loc/link 确定存活 | status | S | observed |
| TTY、JSON、在线、离线、旧快照 | CLI、维护控制 | 旧 status 包裹；progress 可缺 | C | C/M | contracted |

## 7. Required Invariants

| ID | 不变量 | 依据 | 已有测试 |
| --- | --- | --- | --- |
| I1 | 回收判断只看页；显式统计正确且引用块只展开一次 | C:135–151/482，S:3069 | db-maintenance、cold |
| I2 | 已到期跳过不影响结论的历史加载，保留原资格和损坏处理 | S:240/300 | cold-v3、session-projector |
| I3 | 一次发现，ID 范围提交复查完整内容与父归属，保留分组全有或全无 | S:2964 | session-projector:96 |
| I4 | 空 Event 不产生逐会话空提交；保持过滤、高水位及续跑 | S:2946 | event:93 |
| I5 | 独立批并行，只有顺序提交的前缀能更新可恢复状态，终止释放 | M:525/614 | event:107、cold-v3 |
| I6 | 四阶段可辨别；分母、速率和剩余时间同阶段；只在完成显示最终 100% | M:690，C:283 | db-maintenance:298/680 |

## 8. First Divergence and Root Cause

| ID | 起因 → 传播 → 表现 | Owner | 证据 |
| --- | --- | --- | --- |
| I1 | 复用大报告 → Hash 批跨块重复 → 提示卡住 | C+S | 下列 space、decodes |
| I2 | 先加载边界和全会话时间再算 aged → 批内重复 → 内存读取 | S | times |
| I3 | 关联父表并重复选窗口 → Bloom 重建，写锁内再选 → 单核读取；分组快照被丢弃又 stringify | S | discovery、S:2928/2973 |
| I4 | 按 Session 而非有目标事件的 Session 发现 → 空事务、文件写 | S/M | empty |
| I5 | 每轮只发一批就等全部 → 单组只占一个 Worker | M | M:691–698、探针 |
| I6 | 归档阶段清零且 UI 无标签 → 百分比变滚动、ETA 消失 | M/C | known |

packages/core，OPENCODE_DB=:memory:，bun D:/Temp/opencode/cold-throughput-g7.ts：Bun 1.4.4 SQLite 3.53.4，用真实 maintain、Drizzle、编解码和归档 DDL，最小合成表/index，16000 Message，24000 Part，128 个无匹配事件 Session，跳到 archive-event。红 exit 1：1999ms、12008/s（含池冷启）、638 SQL、26 次发现含 Session Bloom、128 空会话快照、有效 Part 分母 0。2001 Hash、一个跨批引用块：空间路径现用 status 30 SQL/解压 2，完整报告解压 2；aged 夹具 time_created 相关 SQL 2。仅用户实机出现双 Bloom，内存吞吐不可外推。
同命令加 --probe：两组并发实际编码 644497/646040 bytes；相关标量按主键查双亲，id> 查 2000 个、指定 ID 查 1 个，无 Bloom；存在性选会话返回空，Count 和 PK 范围覆盖成立。只加 EXISTS 仍解 13 块，改由 distinct block_ref.b 驱动 CROSS JOIN 后仅 1 次且两键各 1。

## 9. Responsibility and Seam

| 任务 | 归属 | 承诺 | 原因 | 排除 |
| --- | --- | --- | --- | --- |
| SQL/进度单位 | S | 小投影和同谓词复查 | 掌握数据分布与事务 | CLI 不拼 SQL |
| 控制与调度 | M | 请求解析和顺序恢复 | 拥有池与任务 | codec 不管理游标 |
| 展示 | C | 信息和现有提示 | TTY 与机器分流 | 存储不渲染 |

## 10. Single Approved Primary-Path Design

I1. 提取 pages(db) 复用原 3 PRAGMA 和 activeBytes 计算，完整报告也调用它。C 的两个组合路径和独立交互 vacuum 调用它；后者在线时沿用 /maintenance 下 operation=status，增加内部可选 pagesOnly:true，经 M 解析和 immediate 分流，返回同 type 的页投影；C 用页类型消费，旧 daemon 仍可返回完整 status 超集。db status、JSON 单独 vacuum、无可回收空间、警告、确认、daemon election 和租约保持。显式 status 的 Part distinct 由一次 SQLite GROUP BY 完成：传全体 payload 哈希给现有 Archive.parts({hashes})，利用已有 memberList 单 JSON 参数、block_ref 子查询去重 b、块驱动 CROSS JOIN，复用物理/归档 UNION、loc/link、外层哈希过滤和 distinct 二进制 key，合并 message/native 原统计。只有受 SQLite 变量上限影响的另外两种物理统计保留批次，归档统计仅在首批执行一次，不重建另一份归档关系或把所有 key 搬入 JS。保留原损坏诊断及无引用块排除。

I2. eligibility 在 session 存在后先算原根/子闲置条件（子取两种消息的最新时间）；aged 在普通和原生判断均充分，直接返回明确状态；非 aged 沿用原边界/审核集合/时间语义。无跨事务缓存。

I3. 从 physicalParts 经 ID 顺序和原类型/Session 范围选批。Message、Session 判定用主键关联标量 SELECT 1 LIMIT 1，保持 session 归属、role、完成时间、原 archiveAge 和 Tool 过滤；同谓词在 immediate 事务仅对已选 ID 重读全行，不按窗口重新发现，不降低快照比较。archiveChunks 分组时保留序列化快照供整组比较，避免持锁重复 stringify 原行；不传多余快照给 Worker，仍传 kind、rows。保留既有格式、分组、索引发布和 optimize。

I4/I6. 在 S 复用 Event 范围条件和 (aggregate_id,type,seq) 索引，选择仍有目标物理事件的 Session（EXISTS，超过已归档 max(last_seq)，限 through）。续跑当前会话仍用固定 after/through，后续按 sid；读到上界或本次未碰行数/字节上限且吃完候选时推进下一会话。空读无需编码或 immediate，必要的 cursor/阶段切换仍记录。Event 分母按进入阶段/恢复时剩余目标事件索引计数（会话范围、年龄、已归档和当前 through），分子提交后处理的目标行数。Part 全库以未扫描的物理 ID 为单位：一次 Count/恢复后 PK 范围计总，按实际尾 ID 在读取事务中统计不相交覆盖索引范围推进，末批计到结尾；单 Session 只在本 Session 范围计符合条件数一次，按提交的处理数推进。计数不加载全表正文，不成为选批或终止条件。会话并发变化只影响估计；阶段重算时清零，旧快照照常解析。

I5. M 内从 task.cursor 分离局部预取 cursor，同阶段串行预约 prepare，最多 4 批，原每批 8MiB 估算窗口；队列非空且下批首行估算超限时只查元数据，先排空再单独处理超大行。提交完 Event 再启动 Part。预取只向既有 encoder 发独立组；立即观察 Promise 结算，FIFO 领取结果，错误沿原失败路径并关闭池；不并行 SQLite。abort/失租在边界检查，未提交预取不更新任务，提交后才记 cursor、累计计数、分阶段 done/total 和 checkpoint。未完成任务保留可恢复前缀，终态及文件协议不变。

I6. C 标示 1/4 扫描、2/4 压包、3/4 Event、4/4 Part。保留旧无 progress 的脉冲兼容。已知阶段首帧/采样不足显示阶段 ETA 估算中，随后用本阶段实际增量估算，切换重置计时和速率，移除固定领先百分比；阶段收尾显示明确收尾状态。100% 只在完成；VACUUM 为可选的独立原子回收，沿用单独开始和完成，不伪造内部百分比。

I3/I4/I5 字节窗口：在同一维护尝试内暂存最多 batchSize 的候选元数据尾部（id、bytes，Event 含 seq），不持有未选正文，不把缓冲序列化进任务。按预算切前缀，剩余继续消费；超大首条且已有在途则缓冲待排空。持久位置用实际消费的最后候选 ID/seq，不能用整个预取尾部；无剩余候选才允许跨会话或结束。尾部在不同读事务间只作为提示，若删除不能截断后续；已变化的 Part 可用本批 ID/长度限制读取避免变大行放大预算，继续在提交时按完整内容和归属复查。窗口估算沿用原 data 字节 + stats 长度 + 256，单大行独占。游标不跨未处理元数据。

I6 发布：owner 初始化或 resume 时先把实际起始阶段写入 running checkpoint；切换 payload、archive-event、archive-part 在上一个边界就发布新阶段零起点（包括空阶段），计数完成后在首批编码前发布可用总量。已有已提交游标和累计计数不预支。未知总量显示阶段和 ETA 计算中；最终逻辑 100% 结束后单独展示授权回收开始、完成。 仅 compress 初始化进度；非压缩任务（尤其 expand）第一次 running checkpoint 必须保留传入快照。expand resume 沿 taskRequest → maintain → runtime.checkpoint，经 opencode/src/cli/maintenance.ts 持久化，C status --task 可见。初始错误源为无条件删除字段，修复在 M 的首次阶段发布处，不改持久化读者。

字节分页规则：每页记住原始查询是否短页，或保守地只在已消费 seq 到达 through 或随后权威查询为空时才跨会话。绝不用缓存剩余行数判定结束。缓存跨读事务时按选中前缀的 ID、原 seq、sid、目标类型、after/through 和大小在同一 deferred 读内限制正文回读；Part 相应重查资格与大小。可用候选小型 JSON 行集 (id,bytes,seq) 关联实际行，大小相等才接收。若发现缓存窗口已变化（包含删除、重放、尺寸改变），丢弃陈旧元数据，从未推进的 cursor 在同一事务重新选窗；只有当前有效快照能入批，错误直接失败。Event through 不因重新发现变化。--wide 另以 batchSize=2 横跨字节/行数两种边界，必须取全 0..4，检查候选恰好 5 与多 Worker；另做删除后同 ID 异聚合回放的隔离验证，仅作临时探针。

I7. 来源为本会话撤回后的三条指令，最后的 360 替代 320 及更早的分项预算。每个被修改的生产、测试文件独立比较；固定基线为 §1 的 244ba13459，使用 Git 默认 -U0 中新增的所有行（仅去掉 diff 首个 +，排除头部），除以新增行数，与对应基线整文件平均行长对比。按 Unicode 码点计数，含缩进和空行，去掉 LF/CRLF，不把文件末尾行结束符另计为空行。使用未舍入值校验 10×新增字符×基线行数 ≤ 11×基线字符×新增行数。总量为这五个源码和测试文件 git diff --numstat 增删之和，不含本 Markdown。禁止凑空行、压句、移入新文件规避、撤掉行为或弱化断言。

§1 末尾用户最新公式单独验算；不依赖放宽条件，逐文件同时满足上述原先更严格的 1.1 × 修改前整文件均长，含所有空行和缩进。新增均长 ≤ 1.1 × 旧均长必然 ≤ 1.15 × max(删除行、旧整文件、项目同类文件均长)。另按实际旧均长和删除均长报告公式下界，避免扫描其他仓库文件。以未舍入值检验。历史证据不替代本次审计。

I7 首次偏离：仅限制总行数，导致过多算法内嵌在长表达式；撤回候选 67ce9390ba 的 317 行达标但五文件均长全红。直接针对各职责消除重复：S 复用 hashes 关系、分组快照留在批次（不随输入传 Worker），选窗与重读共用一个预算和权威过滤。保留 Selection 元数据失效重取，避免后续游标被删除或跨会话重放污染；只缓存一页 ID/bytes/seq，超大候选和抢占由同一估计决定。M 用有界编码结果队列，按 FIFO 取得实际值或传播原错误，去除手写延时抛错的双层函数；沿用阶段计数和持久 checkpoint，零窗口不预约提交，已到 Event through 直接换下一会话、Part 耗尽结算剩余热行。C 集中页面读取、采用阶段标签和收尾判定，避免一行内混写多个分支。旧无 progress 脉冲没有 ETA。测试复用投影器归档场景和隔离 CLI 的坏 Tool，去掉重复造库和重复发布事件。

## 11. Secondary and Replacement Path Inventory

| 路径 | 时态 | 分类 | 成功 | 新次级比例 | 处理 |
| --- | --- | --- | --- | --- | --- |
| 本地/daemon、完整/页统计、TTY/JSON、限定/全库、超大行、恢复 | 现有及扩展 | primary-contract | 是 | 0 | 保留一条职责路径 |
| 旧任务无 progress，旧控制端完整报告 | 现有 | compatibility | 是 | 0 | 保留 |
| 取消、失败 | 现有 | pass-through | 否 | 0 | 原样传递 |
| 异常改用全量扫描或重试成功 | 拒绝 | forbidden fallback | 否 | 0 | 不添加 |

新增替代成功及诊断路径均 0%。

## 12. Workaround Deletion and Replacement

| 重复 | 原因 | 替代 | 删除处 |
| --- | --- | --- | --- |
| 空间完整统计，Hash 批解归档 | 复用整份报告及通用关系 | 页投影、块驱动 SQL | C/S |
| aged 建图、重复选窗和原行编码 | 资格、并发保护 | 短路、已知 ID 与分组快照 | S |
| 空事件、单批屏障和归档零分母 | 旧顺序恢复 | 有任务才选、局部预取、按阶段估算 | S/M/C |

## 13. Forward Traceability

| 要求 | 路径 | 文件 | 行为验证 |
| --- | --- | --- | --- |
| 空间与 P1 完整统计 I1 | 回收/显式报告 | S M C | T1 + 诊断夹具 |
| P1 资格 I2 | prepare/commit/status | S | T2 |
| P0 读取、P1 复查、P2 序列化 I3 | physical→commit | S | T3 |
| P1 Event I4、P0 并行 I5 | cursor→FIFO | S M | T4 |
| 进度 I6 | task→TTY | S M C | T4/T5 |
| 范围与交付 | diff→Guard | `15 | `18/19 |

I7 正向：本节全部生产与测试路径 → §19 逐文件实算 + T1–T5。反向：共享 SQL、编码结果队列、标签表和复用 fixture 分别对应 I1/I3/I5/I6，原来重复的投影、闭包和数据准备导致 §19 量化的密度问题。

## 14. Reverse Traceability

| 概念 | ID | 证据 | 原能力不足 |
| --- | --- | --- | --- |
| pages、status 投影选择 | I1 | space | 在线必须经预约；完整报告多读 |
| 块驱动 DISTINCT | I1 | decodes | 引用数量无法给出跨块不同 key 数 |
| aged 提前返回 | I2 | times | 按批缓存仍构造无用数据 |
| 关联主键谓词、ID 复查、快照 | I3 | 双选与 stringify | 重新发现候选不等于校验指定记录 |
| Event 存在判定和尾批推进 | I4 | empty | 高水位可能只余过滤事件 |
| 有界 FIFO、预取位置、超大行准入 | I5 | 单批屏障 | 现有 payload 队列按 Hash，归档按 seq 或 ID，复用池与排序原则 |
| 阶段计数、标签、速率重置 | I6 | known | 累计 owner 包含多个阶段 |

## 15. File-Level Change Plan

| 文件 | 操作 | 职责 | 预计增删合计 |
| --- | --- | --- | --- |
| S | 修改 | §10 存储操作 | 约 188 |
| M | 修改 | 投影、FIFO、进度 | 约 91 |
| C | 修改 | 页消费者和 TTY | 约 50 |
| packages/core/test/session-projector.test.ts | 不改 | 复用既有同组复查、恢复和 fork 测试 | 0 |
| packages/opencode/test/cli/db-maintenance.test.ts | 修改 | 分阶段交互、实际空间消费者 | 约 32 |
| docs/plans/cold-maintenance-throughput.md | 新增 | 唯一方案 | <2000 |

## 16. TDD Behavior Slices

| 顺序 | 红信号与 seam | 基线原因 | 最小绿 | 回归 |
| --- | --- | --- | --- | --- |
| T1 | parse→maintain 请求 pagesOnly，跨批统计夹具 | 丢字段，读归档两次 | I1 | 完整 status、原警告/授权 |
| T2 | `8 夹具 prepareFreezeBatch 读历史 | aged 晚判断 | I2 | 原资格测试 |
| T3 | `8 选窗执行计划、双发现 | commit 再选、原记录重复 stringify | I3 | 同时间戳修改/父状态 |
| T4 | maintain 多批 Event/Part 进度、停顿后修改后批快照、恢复 | 0 分母、空 checkpoint、旧串行没有预备后批 | I4–6 | 回放/取消/续跑/失败 |
| T5 | db-maintenance 交互阶段标签与 ETA | 归档无标签 | C | 旧进度和 100% |

性能工作量仅在临时诊断采样，不提交内部调用次数、SQL 文本或耗时断言。只保留用户可观察且基线为红的断言。

T1/T5 合为一个真实 CLI 场景：在同一隔离库调用 seedMalformedToolInput 和 seedColdParts(4)，只补后者的完成 assistant 父消息与 4 条匹配 Event。限定 ses_cli_progress、batchSize=1，--vacuum --yes；分别取 3/4 Archiving events、4/4 Archiving parts 各自帧内的数字 ETA（禁止把后一阶段的 ETA 当成前一阶段的证据）、Finalizing stage、末尾 100% 无 ETA；再压一次已完成会话看空任务、独立 vacuum 和组合 JSON 均不因无关坏行失败。保留原显式 status 报损坏和授权/坏输入测试。仅该 CLI 测试文件新增；复用原 projector、event、cold 和 Worker 测试，不改其断言。

T4 在 D:/Temp/opencode/cold-throughput-g7.ts 用真实维护器、现有 12 个 Part 批次观察多批，编码后首个提交 checkpoint 修改第二批一个 Part 内容（同时间戳），验第二组跳过和保留变更；另建小内存 Event 4 条按 batchSize=1 产生多批，记录 Event、Part 初始进度及正总量、顺序提交。已有 fork 测试保留同组原子性。payload 启动及 pagesOnly 经同一临时维护器的公开 parse/prepare/maintain 验证。六种展示回放取当前 C 源码而非保留旧渲染逻辑。

NB-08：跨哈希实际 rawBytes 必须为两包各 100 加所有归档 raw_bytes；NB-09：提交 Part 复核重用本批候选 ID 和长度，仍验证父级及完整快照，避免前台改大的行在事务内突破窗口。验证命令：packages/core 下同 §8 脚本增加 --frames、--growth；packages/opencode 下 bun test --timeout 30000 ./test/cli/db-maintenance.test.ts -t 'archives with stage ETA'，再跑 §18；原始长任务仅在内存夹具重现。

T3/T4 在 §8 脚本 --wide 记录维护器经 node:worker_threads 的单组发送到响应的并发窗口、候选行数、提交顺序和过大行独占；不进入生产。5/5/5/9/1 MiB Event 基线为 15 次候选、1 在途、5 Worker 轮换，seq 0..4。目标 5 次候选，至少两个独立 Worker 同时在途、超大行不重叠且解码顺序一致；默认脚本同查 2..4 并发，单 Session 限定计数只在该范围。

## 17. Comments

仅解释必要的预取与持久位置差异、索引度量或清除过期注释；中文。

## 18. Verification

| 命令 | 目录 | 结果标准 |
| --- | --- | --- |
| bun D:/Temp/opencode/cold-throughput-g7.ts（OPENCODE_DB=:memory:） | packages/core | `8 信号转绿；实测吞吐、读放大与并行窗口，4k/s 为夹具参考，不承诺实库倍数 |
| bun test --timeout 30000 ./test/session-projector.test.ts ./test/event.test.ts | packages/core | 含窄 -t 验证和 Event/Session 业务回归 |
| bun test --timeout 30000 ./test/storage/cold.test.ts ./test/storage/cold-v3.test.ts | packages/opencode | 资格、引用、恢复；只用隔离测试库 |
| bun test --timeout 30000 ./test/cli/db-maintenance.test.ts | packages/opencode | 全部可运行 CLI，其中 Windows 原 PTY skip 保留；预检覆盖 Linux |
| bun D:/Temp/opencode/cold-throughput-g7.ts --wide | packages/core | §16 大事件诊断 |
| bun typecheck | 分别 packages/core 与 packages/opencode | 类型 |
| bun script/guard/gate.ts stop --files docs/plans/cold-maintenance-throughput.md,packages/core/src/storage/cold-store.ts,packages/core/src/storage/cold-maintain.ts,packages/opencode/src/cli/cmd/db.ts,packages/core/test/session-projector.test.ts,packages/opencode/test/cli/db-maintenance.test.ts | root | 原规则与选测 |
| OPENCODE_DB=:memory: 下 bun D:/Temp/opencode/cold-throughput-g7.ts --expand | packages/core | 展开中断后首帧保留 owner 1/2；当前回归为 null。只做临时验证，不保留仅对中间版变红的断言。 |
| git diff --check、git diff --numstat、git commit --only、git push origin <sha>:refs/heads/preflight/<sha12> | root | 只在 verified 后提交，保留无关 index，单次 push，核 Preflight 成功停止，不二推 |

## 19. Diff Budget

| 文件 | 旧字符/行 | 撤回候选新增均长 | 1.1 倍上限约 | 预计新增/删除 |
| --- | --- | --- | --- | --- |
| S | 153606/3342 | 88.49 | 50.56 | 133/55 |
| M | 30624/721 | 66.72 | 46.72 | 72/19 |
| C | 42948/972 | 105.36 | 48.60 | 36/14 |
| session-projector.test.ts | 122825/1831 | 79.24 | 73.79 | 0/0 |
| db-maintenance.test.ts | 37516/797 | 56.06 | 51.78 | 32/0 |

估计合计 360（各项独立估计，复用旧行后按 Git 实际计）；修改三个生产、一个测试和一个方案。基线按已撤回候选逐 hunk 逆变换核验；独立复算均长。§8 小夹具仍用于功能；撤回候选诊断 124 SQL、跨批 1 次、--wide --edge 5 次读、无碰撞，作为需保持的工作量。

## 20. Real Risks and Open Decisions

并发变化由提交复核与估算分离解决；预取占用有界；完整统计的精确 distinct 仍消耗 SQLite 临时空间。

### Open Decisions Requiring the User

无。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| optimize 频率 | S:2996 | 成功发布后保留统计 | 初始 |

### Rejected Speculation

不假定每个库有同一 Bloom 计划，不把全核占满当验收，不更换压缩器或增加持久缓存。

## 21. Audit Contract

The independent auditor must:

- Read this exact file and the original requirement.
- Reconstruct behavior from repository evidence.
- Treat builder summaries as untrusted.
- Audit the complete original scope on every round, applying the policy's
  Re-audit Rounds rule from the second round onward.
- Plan audit: return `BLOCK` if the plan omits any design or work detail required
  to get from the pre-R1 baseline to the target, or provides only a partial summary.
- Implementation audit: review the full task diff against the same baseline.
  If any previously implemented detail goes beyond the approved plan, return
  `BLOCK` and require its removal.
- Require evidence for every blocking finding.
- Check both under-design and over-design.
- Check root-cause repair, fallback, ownership, tests, and code quality.

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Delta |
| --- | --- | --- | --- |
| R2 | 10,16,18 | B-01 缓存未选元数据、B-02 首帧、B-03 CLI 真实数据、B-04 并发探针 | I1/I3–6 细化，无新增文件 |
| R3 | 10,16 | B-05、B-06 明确分页耗尽证明和元数据失效 | I3/I4/I5，临时探针 |
| R4 | 1,10,13,15,16,19 | 用户撤回已通过的 67ce9390ba；新规格下以原始基线重新验收 | I7 逐文件均长、合计 360 行；S/M/C 精简，测试复用；R3 特批只对历史版本有效 |

| R5 | 10,15,16,18,19 | B-07 真实归档 ETA，NB-07–09 多批、准确统计、写时窗口 | 复用 CLI 夹具和未修改的核心测试 |
| R6 | 1,10,18,19 | B-08 恢复并继续满足 R5 原始 1.1 门禁，另验证新公式，不依赖放宽。B-09 仅初始化 compress。 | 原文件范围；I6 首帧保持，I7 双重验收，改进现有 SQL 复用与阶段判定，NB-12 强化真实 Part 收尾帧。 |

### Plan 4 / R4 / full / ses_d8f9df873ffeeYwJM1ejBIfRlE

## Blocking findings

### B-07 精简后的 CLI 验收无法验证归档阶段的实际 ETA

- **Violated invariant:** I6，Event、Part 两个归档阶段必须展示与本阶段实际进度对应的 ETA；I7 禁止通过削弱行为验证满足代码规模限制。
- **Evidence class:** observed
- **Producer and execution path:** `compress` 产生维护任务，`maintain` 发布各阶段进度，CLI 的 `compressionProgress` 根据当前阶段已完成量的增量计算 ETA。R4 将展示验证合并到损坏 Tool 的 CLI 场景，该场景只建立一个包含坏数据的 Session，压缩时限定另一个 Session。两个归档阶段都没有实际工作量。
- **Source evidence:** 固定基线 `packages/opencode/test/cli/db-maintenance.test.ts:98–121,135–152,298–335`；`packages/opencode/src/cli/cmd/db.ts:281–315`；撤回候选 `67ce9390ba` 的 `packages/opencode/test/cli/db-maintenance.test.ts:297–316`；`D:/Temp/opencode/throughput-render-g7.ts:2–100`。
- **Canonical-plan evidence:** `docs/plans/cold-maintenance-throughput.md:127,135–137,201–206,218–222`，§10 I6/I7、§16 T5、§18。
- **Responsibility owner:** `db.ts` 的进度展示，以及 `db-maintenance.test.ts` 的实际 CLI 行为验收。
- **Concrete behavioral consequence:** 即使实现只显示 `3/4`、`4/4` 标签和 `ETA calculating`，两个阶段始终没有可用的剩余时间，R4 所述精简夹具仍可能通过。现有临时回放脚本内嵌了一份旧版 `compressionProgress`，实际输入只有无进度、Part `0/0` 和 Part `2/2`，没有 Event、跨阶段切换或正分母中间帧，无法补足这个缺口。
- **Pre-R1 baseline behavior on the same path:** 旧归档阶段总量为零，进入脉冲展示；原有 PTY 测试只要求整个输出曾出现一次 `ETA ~`，扫描阶段即可满足。撤回候选额外播种了真实多批 Event 和符合条件的 Part，能够分别检出这两个归档阶段缺少 ETA 的问题。
- **Round basis:** introduced by delta。R4 精简测试方案时删除了 R3 明确规定的真实多批归档展示验收。
- **Minimal correction direction:** 复用已有的多行 `seedColdParts` 场景补齐合格父消息和目标 Event，在真实 CLI 输出中分别验证两个归档阶段的有效 ETA，保留空任务、收尾和完成帧验证。

## Non-blocking findings

### NB-07：复用 fork 测试时应明确多批条件

固定基线 `packages/core/test/session-projector.test.ts:68–102` 的维护辅助函数使用 `batchSize: 10`，首次压缩只有五条目标 Event、两个 Part。沿用该设置时，每个归档阶段都只有一批，无法执行 §16 T4 所述的后批快照修改验证。

R4 已经明确要求多批和停顿后修改，因此保留为执行细节澄清。复用这个场景时应保证实际产生多个批次，同时保留原来同组两个 Part 的原子提交验证。

### NB-08：完整统计的跨批验证应同时检查统计值

`D:/Temp/opencode/cold-throughput-g7.ts:110–131` 已构造 2001 个 Hash 和一个跨批引用块，能观察解压次数，但实际退出条件没有校验 `report.rawBytes`。

根据固定基线 `packages/core/src/storage/cold-store.ts:3073–3084,3112–3116`，遗漏某个 Hash 的定位键统计时，对应逻辑字节会被跳过；当前夹具的共享量仍可能是零，引用计数也可能正常。

建议在现有临时诊断中同时核对两个跨批 Hash 的逻辑字节贡献，无需增加生产代码或建立另一套测试数据库。

### NB-09：提交复查应沿用字节预算

R4 §10 已要求选窗与重读共用预算。实施时应确保该要求覆盖 `immediate` 事务内的 Part 重读，而不仅覆盖跨事务缓存消费。

`packages/core/src/session/projector.ts:544–568` 和 `packages/core/src/storage/cold-storage.ts:215–235` 表明，前台可以替换已有 Part 的正文。固定基线 `cold-store.ts:2898–2919,2966` 的提交复查仍会经过字节窗口。按 ID 精简复查时应保留这个约束，避免大幅增长的正文扩大持锁读取量。

## Follow-up

- **PRAGMA optimize 频率。** 保持原有分类。`packages/core/src/storage/cold-store.ts:2996` 和 `docs/plans/unified-session-cold-archive.md:451` 支持保留成功发布后的统计更新。
- **限定 Session 的资格计数成本。** 单 Session 模式仍需计算资格谓词，实际收益应通过已有隔离诊断确认，不扩展为新的索引或迁移任务。

## Rejected speculation

- 不要求更换 Worker 池、压缩器或归档格式。
- 不要求增加永久缓存、数据库迁移或额外的兼容成功路径。
- 不将所有 CPU 核心持续满载或固定吞吐倍数设为验收条件。
- 不要求 SQLite VACUUM 提供无法可靠取得的内部百分比。
- 不因预计只剩两行预算就认定方案必然超限。实际规模及平均行长由实施后的真实 diff 判定。

## Requirement and traceability coverage

已核对 R4 全文、原始需求、仓库工程政策、适用 AGENTS 和 ADR、固定基线、撤回候选的版本历史、生产调用链、测试和临时诊断脚本。

固定基线为 `244ba1345912306251ba8109349cb5430f123d17`，与当前 HEAD 一致。

### 功能覆盖

| 要求 | 审计结果 |
|---|---|
| P0 候选索引查询 | 主键关联、物理表选批与字节窗口具有明确归属 |
| P0 空间读取 | 三个 CLI 消费者、在线页投影和显式完整报告均已映射 |
| P0 有界并行 | 复用现有编码池，串行数据库预约、最多四批预取、FIFO 发布及超大行独占 |
| P1 按 ID 复查 | 保留完整快照比较、父归属和整组提交约束 |
| P1 资格短路 | 保留根会话、子会话以及两代消息的资格语义 |
| P1 跳过空 Event | 存在性筛选、固定高水位、缓存失效及分页耗尽规则已覆盖 |
| P1 完整统计按块解码 | 复用原有关系与定位索引的方向合理，见 NB-08 |
| P2 序列化复用 | 分组时保留快照，提交时只序列化当前记录 |
| 四阶段进度与 ETA | 生产设计覆盖，真实展示验收存在 B-07 |
| 代码规模与逐文件均长 | I7 计算口径正确，实际 R4 差异待实施验收 |
| Commit / Push | 保留单次推送触发 Preflight、通过即停止、禁止追加修复提交的要求 |

### I7 独立预算核验

已按固定基线逐文件重建原始内容，并独立核对撤回候选的新增行、删除行及新增平均行长。计算包含空行和缩进。

| 文件 | 基线字符 / 行数 | 新增均长上限 | 撤回候选新增均长 | 结果 |
|---|---:|---:|---:|---|
| `cold-store.ts` | 153606 / 3342 | 50.56 | 88.49 | 超限 |
| `cold-maintain.ts` | 30624 / 721 | 46.72 | 66.72 | 超限 |
| `db.ts` | 42948 / 972 | 48.60 | 105.36 | 超限 |
| `session-projector.test.ts` | 122825 / 1831 | 73.79 | 79.24 | 超限 |
| `db-maintenance.test.ts` | 37516 / 797 | 51.78 | 56.06 | 超限 |

撤回候选实际增删合计 **317 行**，五个文件全部违反新增平均行长要求。R4 §19 记录的数据与独立核验一致。

R4 预计增删合计 **358 行**，符合 360 行的计划预算。最终验收仍须逐文件使用未舍入数值比较，并确认没有通过压句、填充空行或削弱行为断言满足预算。

本轮为只读计划审计。性能脚本与测试源码已检查，未独立运行实验或测试。

## Primary-path and fallback verdict

存储层、维护调度层和 CLI 的职责划分成立。

- 页投影与完整统计对应不同的请求需求。
- 候选缓存失效后，在同一数据库和同一资格规则下重新发现候选，属于原有权威读取路径。
- 编码并行和数据库顺序提交保持独立，持久游标只跟随已提交操作推进。
- 旧任务和旧 daemon 的兼容处理具有实际消费者。

未发现 R4 引入新的备用成功算法、吞错成功或绕过回收授权的设计。

R4 的精简方向合理。解决 B-07 可以继续复用现有夹具，无需恢复撤回候选的全部测试代码，也无需扩大生产架构。

## Release verdict

**BLOCK — R4，第四次全范围计划审计。**

阻断项为 **B-07**。当前保持 `Implementation allowed: no`。

修订同一份 canonical plan，补齐真实多批归档 ETA 的行为验收，记录 Revision Delta 后重新进行全范围计划审计。

### Plan 1 / R1 / full / ses_d90405897ffe4eXFRveFfzcSPl

## Blocking findings

### B-01 字节窗口截断后仍会反复读取后续候选

- **Violated invariant:** I3、I5，减少重复发现和不必要的 I/O。
- **Evidence class:** reachable
- **Producer and execution path:** `PartUpdated` 可以携带大段 Reasoning 正文，持久化为 Event 后，`prepareArchive` 先读取 `batchSize` 个候选的字节大小，再由 `archiveWindow` 截取 8 MiB 窗口，下一批从实际入选的最后一行继续。
- **Source evidence:** `packages/schema/src/v1/session.ts:138–147,683–690`；`packages/core/src/event.ts:342–354`；`packages/core/src/storage/cold-store.ts:2898–2919,2953–2960`。
- **Canonical-plan evidence:** §10 I3、I4/I6、I5（115–119 行）；§16 T3/T4。
- **Responsibility owner:** `cold-store.ts` 的归档候选读取与字节窗口。
- **Concrete behavioral consequence:** 假设同一 Session 有 8 条约 5 MiB 的目标 Event，批量上限大于 8，实际每批只能容纳一条。现有查询将依次计算 8、7、6……1 条候选的大小，共检查 36 条次。R1 的 FIFO 和按 ID 提交复查仍会保留这部分重复工作。现有诊断夹具每批约 645 KB，无法触发这个问题。
- **Pre-R1 baseline behavior on the same path:** 同样存在上述重复读取；该行为直接属于用户要求修复的过度读取，且 R1 已将大记录纳入支持域。
- **Minimal correction direction:** 让归档候选读取在字节预算处停止或复用已经发现的候选，并用超过字节窗口的多行夹具验证读取工作量和归档完整性。

### B-02 阶段进度的发布时间未落实，首批耗时仍可能显示为上一阶段

- **Violated invariant:** I6，四阶段可辨别，进度与 ETA 对应当前阶段。
- **Evidence class:** reachable
- **Producer and execution path:** `maintain` 更新游标，进入下一阶段读取、编码和提交；离线 CLI 通过持久化后的 checkpoint 接收状态，在线 CLI 通过轮询持久任务接收状态。
- **Source evidence:** `packages/core/src/storage/cold-maintain.ts:525–540,605–623,644–649,683–701`；`packages/opencode/src/cli/maintenance.ts:74–80`；`packages/opencode/src/cli/cmd/db.ts:281–307,404–423`。
- **Canonical-plan evidence:** §10 I4/I6、I5、I6（117–121 行）；§16 T4/T5；§18。
- **Responsibility owner:** `cold-maintain.ts` 的阶段状态发布，`db.ts` 的展示。
- **Concrete behavioral consequence:** R1 定义了阶段分母和渲染方式，但没有规定首次耗时扫描、预取和编码开始前如何发布新阶段。进入 Part 阶段后，如果扫描大量物理行才取得首批，或全部不符合资格，终端可能在整个扫描期间仍显示 Event 收尾。已有 PTY 夹具的 Message 数据为 `{}`，且没有目标 Event，无法验证两个归档阶段的实际 ETA。
- **Pre-R1 baseline behavior on the same path:** `task.progress` 在归档读取前赋值，但直到提交后才传给 checkpoint；上一阶段的展示会持续到下一次通知。
- **Minimal correction direction:** 明确阶段切换时发布新阶段的初始进度，保持已提交计数和恢复游标的语义，并用真实多批 Event、Part 夹具验证首帧、阶段切换、ETA 和最终完成帧。

### B-03 空间读取的验收绕过了实际 CLI 调用点

- **Violated invariant:** I1，以及工程政策中原始用户场景必须具备行为敏感验证的要求。
- **Evidence class:** contracted
- **Producer and execution path:** 非交互组合压缩、交互压缩完成后的空间判断、独立交互 VACUUM，分别从 CLI 调用完整 `status` 或请求 daemon 返回完整报告。
- **Source evidence:** `packages/opencode/src/cli/cmd/db.ts:634–658,662–686,891–903`；`packages/core/src/storage/cold-store.ts:1658–1705,3025–3118`；`packages/opencode/test/cli/db-maintenance.test.ts:135–152,481–515,780–795`；`D:/Temp/opencode/cold-throughput-g7.ts:63–71,80`。
- **Canonical-plan evidence:** §10 I1；§13；§16 T1；§18。
- **Responsibility owner:** `db.ts` 的三个空间消费者及对应 CLI 验证。
- **Concrete behavioral consequence:** T1 直接测试 `pagesOnly` 请求，临时脚本直接调用 `M.pages`。即使三个 CLI 调用点仍然执行完整统计，这些验证也可以通过。仓库已有可复用的损坏 Tool fixture，完整 `status` 会因该记录失败，而仅查询 SQLite 页面无需读取它，能够直接区分两条行为路径。
- **Pre-R1 baseline behavior on the same path:** 空间提示和回收准备会进入完整资格统计，受无关业务记录影响；显式 `db status` 报告损坏是已有合同。
- **Minimal correction direction:** 在实际 CLI 空间消费者上加入能区分完整统计与页投影的红绿验证，同时保留显式 `db status` 的损坏诊断。

### B-04 当前并行实验不能验证维护调度器真正并行编码

- **Violated invariant:** I5，独立归档批次并行计算、按序提交。
- **Evidence class:** observed
- **Producer and execution path:** `maintain` 调用 `prepareArchive`，随后提交编码任务给已有 Worker 池；每批只有一个分组时，当前调度器仍逐批等待。
- **Source evidence:** `packages/core/src/storage/cold-maintain.ts:686–701`；`packages/core/src/storage/cold-codec.ts:1409,1429–1492`；`D:/Temp/opencode/cold-throughput-g7.ts:28–35,41–58,80`。
- **Canonical-plan evidence:** §8 实验记录；§10 I5；§16 T4；§18 第一项。
- **Responsibility owner:** `cold-maintain.ts` 的归档调度及临时性能验证。
- **Concrete behavioral consequence:** `--probe` 手动向编码器提交两个请求，只能验证已有 Worker 池支持并发。`maxAhead` 记录的是候选 SQL 次数，脚本的失败条件也没有检查实际编码重叠。仅预读后续批次、仍逐批等待编码的实现，可以满足快照修改测试及现有脚本的大部分验收条件，却遗漏用户要求的 CPU 并行加速。
- **Pre-R1 baseline behavior on the same path:** 编码池已经支持并发；归档调度器在单组批次之间仍有等待屏障。
- **Minimal correction direction:** 在真实 `maintain` 路径上用临时诊断验证多个独立单组批次确实同时处于编码阶段，并同时核验 FIFO 提交与超大行独占，避免新增生产观测接口或固定耗时断言。

## Non-blocking findings

**NB-01：单 Session 的进度计数仍需关注读取成本。**
`cold-store.ts:2898–2908` 的资格判定涉及 JSON 和父记录，`session/sql.ts:277–281` 的 Session 索引只覆盖 `session_id`。R1 对限定 Session 额外执行一次完整资格计数，可能重复相当一部分候选判断。建议在现有临时探针中同时记录限定和全库两种范围的读取工作量。当前证据尚不足以判定该取舍必然造成性能回退。

**NB-02：物理回收与逻辑完成的展示边界应写入验收。**
`db.ts:501–516,674–686` 中 VACUUM 是独立、需要授权的原子操作，保留独立执行合理。建议明确四阶段的 100% 指逻辑压缩完成；授权回收后持续明确显示物理回收状态，不伪造 SQLite 内部百分比。保留 `db-maintenance.test.ts:395–420` 的确认和展示顺序。

**NB-03：验证命令覆盖范围需要修正。**
§18 的 CLI 命令只选择 `reports committed compression progress`，该测试在 Windows 被跳过（`db-maintenance.test.ts:186`）。新增空间路径测试和阶段测试应列出对应的实际执行命令，并明确可执行平台。现有文件中的零空间、低空间警告、失败收尾及在线观察用例也应纳入针对性回归。

## Follow-up

- **PRAGMA optimize 频率。** `cold-store.ts:2996` 在成功发布后更新数据库统计。`docs/plans/unified-session-cold-archive.md:451` 记录了读路径对统计信息的依赖。保留现有行为，后续仅在独立测量证明收益时再调整。

## Rejected speculation

- 不要求增加索引、数据库迁移、新 Worker 池或持久缓存。
- 不将所有 CPU 核心持续满载或某个固定吞吐倍数设为硬性验收条件。
- 不因不同 SQLite 版本可能选择不同查询计划，就推定关联主键查询必然失效。
- 不要求为旧 daemon 增加失败后再次查询完整报告的备用路径。
- 不要求 SQLite VACUUM 提供无法可靠取得的内部百分比。

## Requirement and traceability coverage

已核对固定基线 `244ba1345912306251ba8109349cb5430f123d17`、R1 全文、适用仓库规则、领域模型、ADR，以及存储、编码、调度、控制面、CLI 和相关测试。

| 要求 | 审计结果 |
|---|---|
| P0 候选索引查询 | 主键关联方向合理；字节窗口重复读取仍未解决，见 B-01 |
| P0 空间读取 | 页投影的职责划分合理；实际 CLI 验收缺失，见 B-03 |
| P0 有界并行 | 复用现有池、FIFO 写入合理；真实调度并行验证缺失，见 B-04 |
| P1 按 ID 复查 | 保留完整快照、父归属和整组跳过，设计可行 |
| P1 资格短路 | `aged` 能独立决定资格；保留子会话时间语义和数据提取校验，设计可行 |
| P1 跳过空 Event | `EXISTS`、高水位、固定 `through` 与恢复方向合理 |
| P1 完整统计按块展开 | 块驱动、存活成员过滤、跨冷热 DISTINCT 方向合理 |
| P2 首项序列化复用 | 复用分组时的快照，保留提交时当前内容比较，设计可行 |
| 进度与 ETA | 分阶段单位合理；阶段首次发布和真实归档展示验证不完整，见 B-02 |
| 生产代码规模 | 预计增删合计 190–240 行，实际预算由实施 diff 核验 |
| Commit / Push | 原始要求已完整引用；保留单次正常 Push 触发 Preflight、通过即停止、禁止追加修复提交的约束 |

本轮为只读计划审计。实验脚本已直接检查，计划所列性能数字未独立复跑。

## Primary-path and fallback verdict

R1 的主要职责划分成立：存储层负责查询、资格和提交复核，维护层负责并行调度和持久进度，CLI 负责展示和回收授权。

页投影与显式完整统计对应不同的请求语义；旧进度记录及旧 daemon 返回完整报告均有现存消费者。未发现计划引入新的备用成功路径、吞错成功或跨层权限绕过。

当前阻断集中在读取窗口、阶段发布和行为验证，不需要扩大架构或引入新的恢复机制。

## Release verdict

**BLOCK — R1，首次全范围计划审计。**

B-01、B-02、B-03、B-04 均需解决。R1 保持 `Implementation allowed: no`。修订同一份 canonical plan，递增版本并记录 Revision Delta，随后按仓库规则重新进行全范围审计。

### Plan 2 / R2 / full / ses_d90405897ffe4eXFRveFfzcSPl

## Blocking findings

### B-05 缓存尾部耗尽与当前 Session 扫描完成缺少明确区分

- **Violated invariant:** I4、I5，完整归档目标 Event，游标不得跨过尚未处理的候选。
- **Evidence class:** reachable
- **Producer and execution path:** CLI 允许 `batchSize=2`。假设当前 Session 有三条目标 Event，`seq=0,1,2`，前两条各约 5 MiB。首次候选查询达到两行上限，8 MiB 窗口只能消费第一条，第二条进入 R2 新增的元数据缓存。下一次消费缓存时只剩一条，未达到行数和字节上限，但数据库中仍有 `seq=2`。
- **Source evidence:** `packages/core/src/storage/cold-maintain.ts:158–166`；`packages/core/src/storage/cold-store.ts:2914–2919,2946–2960`；`packages/core/test/event.test.ts:93–128`。
- **Canonical-plan evidence:** `docs/plans/cold-maintenance-throughput.md:117,123,194`，§10 I4/I6、字节窗口与 §16 T3/T4。
- **Responsibility owner:** `cold-store.ts` 的 Event 候选分页与游标推进。
- **Concrete behavioral consequence:** R2 允许在“本次未碰行数/字节上限且吃完候选时”推进下一会话，但新增的缓存消费可能只吃完此前查询的尾部。若据此结束 Session，`seq=2` 将留在物理表中，本次维护却报告成功。当前 `--wide` 使用 `batchSize=2000` 和五条 Event，所有候选都在同一查询页内，无法区分这两种情况。
- **Pre-R1 baseline behavior on the same path:** 每轮重新从实际消费的 `after` 查询，第二轮仍能发现后续 Event，不会因为缓存耗尽而提前跨会话。
- **Round basis:** introduced by delta。
- **Minimal correction direction:** 明确只有原始候选查询已证明耗尽，或实际到达 `through`，才允许结束 Session；补充同时跨越行数与字节窗口的验证。

### B-06 跨事务复用 Event 候选后，按 ID 回读缺少原范围约束

- **Violated invariant:** I4、I5，限定 Session、目标 Event 类型、固定高水位和超大行准入必须在实际读取时保持有效。
- **Evidence class:** reachable
- **Producer and execution path:** 前台删除 Session 时调用 `events.remove`，清除对应事件及归档；同步回放接口接收包含 Event ID、aggregateID、seq 和正文的事件。Core 校验当前聚合归属、序列连续性及现存 ID 冲突，删除后原 ID 可以重新进入数据库。R2 将原先同一事务内使用的候选 ID 延长到后续读事务。
- **Source evidence:** `packages/opencode/src/session/session.ts:624–641`；`packages/opencode/src/server/routes/instance/httpapi/groups/sync.ts:12–22`；`packages/opencode/src/server/routes/instance/httpapi/handlers/sync.ts:28–45`；`packages/core/src/event.ts:225–240,268–321,459–480,532–540`；`packages/core/test/event.test.ts:129–137`；`packages/core/src/storage/cold-store.ts:2953–2973`。
- **Canonical-plan evidence:** `docs/plans/cold-maintenance-throughput.md:117,119,123`，§10 I4/I6、I5 和新增字节窗口。
- **Responsibility owner:** `cold-store.ts` 的跨事务 Event 候选消费。
- **Concrete behavioral consequence:** 现有 Event 正文回读只按 ID，提交复查只按 ID、Session 年龄和新取得的完整快照。缓存期间若原事件删除，同一 ID 随有效回放进入其他聚合或不同序列，沿用现有回读即可将新事件作为原候选归档。提交阶段的快照比较也会通过，因为比较基准是在重新读取之后建立的。R2 明确处理了 Part 变大和候选删除，却未落实 Event 缓存消费时的身份及范围复核。
- **Pre-R1 baseline behavior on the same path:** 元数据选取和正文读取同属一个 deferred 事务；跨事务变化发生在完整快照建立之后，由提交复查识别。
- **Round basis:** introduced by delta。
- **Minimal correction direction:** 消费缓存 Event 时，在取得正文的同一读事务内验证原聚合、序列、类型范围及字节准入，保持缓存仅作为候选提示的语义。

## Non-blocking findings

**NB-04：临时探针的接受条件可以更精确。**
`D:/Temp/opencode/cold-throughput-g7.ts:44,64–71` 中，`scanned > 5` 也会接受计数器未匹配到查询而返回零的情况；`workers` 当前只打印。§16 已明确要求五次候选、至少两个独立 Worker，建议让诊断结果直接反映这两个验收条件。

**NB-05：维护 Worker 的预约回归应纳入验证。**
`packages/opencode/test/cli/tui/maintenance-worker.test.ts:108–171` 对空压缩过程的预约次数、首次 durable running、租约及全部释放有明确断言。R2 新增阶段计数并删除空提交，可能改变预约分布。建议将该文件加入针对性回归，保留预约和释放合同，避免仅为维持次数而引入空操作。

## Follow-up

- **PRAGMA optimize 频率：** 保持上轮分类，依据 `cold-store.ts:2996` 和 `docs/plans/unified-session-cold-archive.md:451`，本次继续保留。
- **单 Session 进度计数成本：** 保持上轮 NB-01 的关注事项。R2 已限定计数范围，现有临时脚本主要覆盖全库模式，尚未独立确认限定 Session 的实际读取成本。

## Rejected speculation

- 不要求新增索引、迁移或持久化元数据缓存。
- 不要求修改现有 Worker 池容量或压缩等级。
- 不将固定吞吐倍数或全核持续满载作为硬性验收门槛。
- 不要求为旧 daemon 增加失败后重新请求完整报告的兼容路径。
- 不要求 VACUUM 提供虚构的内部百分比。

## Requirement and traceability coverage

已重新核对 R2 全文、原始需求、固定基线 `244ba1345912306251ba8109349cb5430f123d17`、生产调用链、现有测试及更新后的临时诊断脚本。

### 上轮阻断项复核

| R1 Finding | R2 处理 | 复核结果 |
|---|---|---|
| B-01 字节窗口重复读取 | 有界缓存未消费候选元数据 | 原重复读取问题已有修复路径；新增缓存引出 B-05、B-06 |
| B-02 阶段首次发布 | 阶段切换先发布零起点，首批编码前发布总量 | 已解决 |
| B-03 CLI 空间读取验收 | 实际 CLI 使用无关损坏 Tool 区分页投影与完整统计 | 已解决 |
| B-04 真实编码并行验收 | 在真实 `maintain` 路径观察 Worker 请求与响应 | 已解决 |

### 全范围复核

| 要求 | R2 结论 |
|---|---|
| P0 候选索引查询 | 主键关联和按 ID 复查路径合理 |
| P0 空间读取 | 三个实际消费者及显式统计已分别映射 |
| P0 有界并行 | 沿用现有池、FIFO 提交、超大行独占，方向合理 |
| P1 资格短路 | 保留根、子会话及原生消息资格语义 |
| P1 Event 空任务与续跑 | 存在性筛选合理；缓存分页和跨事务身份复核仍有缺口 |
| P1 完整统计按块解码 | 块驱动 DISTINCT 和存活成员过滤方向合理 |
| P2 序列化复用 | 保留原快照比较，避免重复序列化 |
| 四阶段进度与 ETA | 已补充初始发布、未知总量、阶段速率重置、真实 PTY 验收及逻辑完成边界 |
| 生产代码规模 | 仍以 240 行增删为计划预算，实施阶段核验实际 diff |
| Commit / Push | 保留单次正常 Push 触发 Preflight、通过即停止、禁止追加修复提交的约束 |

R2 新增的阶段发布和诊断工作均有对应需求。候选尾部缓存直接针对已确认的重复读取，保留该方向有依据；解决新发现的两个问题只需要收紧现有分页和候选消费规则，无需扩大架构。

本轮直接检查了更新后的临时诊断脚本，未独立执行实验。

## Primary-path and fallback verdict

空间投影、完整统计、资格判断、归档编码与进度展示仍各有明确责任归属。旧任务和旧 daemon 兼容均对应现有消费者，未引入新的备用成功路径。

新增缓存应当只保存读取提示。归档范围、候选有效性及扫描结束判断仍须由存储层的权威读取路径决定。

## Release verdict

**BLOCK — R2，第二次全范围计划审计。**

R1 的四项原始阻断均已有对应处理。当前剩余 **B-05、B-06**，均由 R2 新增的跨事务候选缓存引入。保持 `Implementation allowed: no`，修订后重新进行全范围审计。

### Plan 3 / R3 / full / ses_d90405897ffe4eXFRveFfzcSPl

## Blocking findings

No blocking findings.

## Non-blocking findings

**NB-06：大记录诊断的基线数字需要区分批量设置。**

`docs/plans/cold-maintenance-throughput.md:127,196` 保留了原先 15 次候选读取的实验记录，而当前 `D:/Temp/opencode/cold-throughput-g7.ts:64–71` 已将 `batchSize` 调整为 2。按基线 `cold-store.ts:2914–2919,2953–2956` 的窗口逻辑推算，新夹具的候选读取次数为 `2+2+2+2+1=9`。实施时应分别记录两种设置的结果。目标仍为恰好 5 次候选读取。

**NB-05：保留上轮维护 Worker 预约回归建议。**

`packages/opencode/test/cli/tui/maintenance-worker.test.ts:108–171` 验证首次持久化、数据库预约及释放。实施阶段建议将该文件纳入针对性回归，尤其关注空压缩任务的预约次数。

## Follow-up

- `PRAGMA optimize` 频率继续保持原有行为，依据 `cold-store.ts:2996` 与 `docs/plans/unified-session-cold-archive.md:451`。
- 单 Session 资格计数的实际读取成本留待实施阶段的隔离诊断确认。

## Rejected speculation

- 不增加数据库索引、迁移、持久缓存或新的 Worker 池。
- 不将 CPU 全核持续满载、固定吞吐倍数作为强制验收条件。
- 不为旧 daemon 增加失败后重新请求完整统计的备用路径。
- 不要求 SQLite VACUUM 提供无法可靠取得的内部百分比。

## Requirement and traceability coverage

已重新核对 R3 全文、原始需求、固定基线 `244ba1345912306251ba8109349cb5430f123d17`、相关生产调用链、测试与临时诊断脚本。

### 历次阻断项复核

| Finding | R3 处理 | 结论 |
|---|---|---|
| B-01 字节窗口重复读取 | 有界缓存未消费的候选元数据，按实际消费位置推进 | 已解决 |
| B-02 阶段首次发布 | 阶段切换发布零起点，首批编码前发布总量 | 已解决 |
| B-03 CLI 空间读取验收 | 真实 CLI 通过无关损坏 Tool 区分页投影与完整统计 | 已解决 |
| B-04 编码并行验收 | 真实 `maintain` 路径观察 Worker 在途请求、超大行独占和提交顺序 | 已解决 |
| B-05 缓存耗尽与扫描完成混淆 | 使用原始查询耗尽证明、固定高水位或权威空查询判断结束 | 已解决 |
| B-06 跨事务 Event 候选身份变化 | 同一读事务复核原聚合、序列、类型范围、高水位和大小 | 已解决 |

R3 新增的分页与缓存失效规则直接对应 B-05、B-06。`cold-store.ts:2946–2961` 原本依赖同一事务保证候选与正文一致；跨事务复用元数据后，R3 在实际取回正文的位置恢复该约束，保留了必要的范围验证。

当前大记录探针也已使用 `batchSize=2`，并要求候选恰好五次、至少两个 Worker、至少两个在途请求、超大行无重叠以及完整的 `seq=0..4`，对应上轮 NB-04。

### 全范围复核

| 要求 | 审计结论 |
|---|---|
| P0 候选索引查询 | 主键关联、物理表选批与读取窗口均有明确责任归属 |
| P0 空间读取 | 三个空间消费者与显式完整报告分别覆盖 |
| P0 有界并行 | 复用现有编码池，SQLite 串行预约，FIFO 提交 |
| P1 按 ID 复查 | 保留父归属、完整内容与整组提交约束 |
| P1 资格短路 | 保留根会话、子会话及原生消息资格语义 |
| P1 Event 空任务 | 保留范围过滤、高水位、分页和恢复约束 |
| P1 完整统计 | 块驱动展开、存活成员过滤、跨冷热 DISTINCT |
| P2 序列化复用 | 复用原快照，保留当前内容比较 |
| 进度与 ETA | 四阶段、初始发布、阶段速率重置、末尾一次完成和独立物理回收均有映射 |
| 生产代码规模 | 维持 240 行增删预算，由实际 diff 核验 |
| Commit / Push | 保留单次正常 Push 触发 Preflight、通过后停止、禁止追加修复提交的约束 |

删除后同 ID 异聚合回放的隔离验证已纳入 R3 §10，实施阶段仍需执行并记录结果。本轮为计划审计，未独立运行实验。

## Primary-path and fallback verdict

**通过。**

R3 保持单一权威执行路径：

- 存储层负责资格、候选发现、正文复核及事务提交。
- 维护层负责有界并发、顺序发布、恢复游标与阶段进度。
- CLI 负责展示、空间判断与物理回收授权。

缓存失效时，在同一事务内从尚未推进的游标重新选取当前有效候选，沿用相同数据源和资格规则，属于正常的候选失效处理。实际查询或编码错误仍直接失败。

此次修订无需新增持久状态、兼容分支或备用成功算法。

## Release verdict

**APPROVE — R3，第三次全范围计划审计。**

批准范围仅限 `docs/plans/cold-maintenance-throughput.md` 的当前 R3。六项历史阻断均已解决，剩余非阻断事项不妨碍进入实施阶段。实际代码、性能结果、回归测试及交付仍须经过实施验证与独立实施审计。

### Plan 5 / R5 / full / ses_d8f9df873ffeeYwJM1ejBIfRlE

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-10：分项预算合计为 361 行，计划总计写成了 360 行

`docs/plans/cold-maintenance-throughput.md:187–191,235–241` 的分项估计如下：

| 文件 | 预计增删合计 |
|---|---:|
| `cold-store.ts` | 188 |
| `cold-maintain.ts` | 91 |
| `db.ts` | 50 |
| `session-projector.test.ts` | 0 |
| `db-maintenance.test.ts` | 32 |
| **合计** | **361** |

这是估算记录的偏差。R5 已明确以实际 Git diff 验收，实施时至少需要从上述估算中再节省一行，且不得通过压句、填充空行或弱化断言满足预算。

### NB-11：新增诊断模式仍需在实施阶段落实

R5 §16 已规定 `--frames`、`--growth` 的行为和验收目标。当前 `D:/Temp/opencode/cold-throughput-g7.ts` 尚未包含这两个模式，`throughput-render-g7.ts` 也仍保留旧渲染函数副本。

这些属于待实施的验证工作。实施审计应核对更新后的脚本、实际运行结果，以及回放所使用的当前生产渲染逻辑。

## Follow-up

- **PRAGMA optimize 频率。** 继续保留既有行为，依据 `packages/core/src/storage/cold-store.ts:2996` 和 `docs/plans/unified-session-cold-archive.md:451`。
- **限定 Session 的资格计数成本。** 保留隔离诊断，观察实际读取量；本轮不扩展为索引或迁移任务。

## Rejected speculation

- 不增加新的 Worker 池、数据库索引、持久缓存或压缩器。
- 不以全核持续满载或固定吞吐倍数作为强制验收条件。
- 不为旧 daemon 增加失败后重新请求完整统计的备用路径。
- 不要求 SQLite VACUUM 提供内部百分比。
- 不根据预计行数直接判定尚未实施的 R5 必然违反硬性预算。

## Requirement and traceability coverage

已重新核对完整 R5、原始需求、固定基线 `244ba1345912306251ba8109349cb5430f123d17`、相关生产代码、测试、临时诊断脚本及仓库工程政策。

### 上轮发现复核

| Finding | R5 修订内容 | 结论 |
|---|---|---|
| B-07 | 使用真实多批 Event 和 Part，分别验证阶段内数字 ETA、收尾和完成帧 | 已解决 |
| NB-07 | 多批并发验证移至真实维护器诊断，保留原 fork 测试的同组原子性断言 | 已纳入 |
| NB-08 | 明确核对跨批两个 Hash 对实际 `rawBytes` 的贡献 | 已纳入 |
| NB-09 | 提交复查明确复用候选 ID 与长度，同时保留父级和完整快照比较 | 已纳入 |

**B-07 的解除具有实际源码依据。**

固定基线 `packages/opencode/test/cli/db-maintenance.test.ts:98–121,135–152` 中，两个现有夹具分别使用 `ses_cli_progress` 和 `ses_ti_repair`，可在同一隔离库中共存。R5 第 206 行明确补齐前者的完成父消息和四条目标 Event，并将批量设为 1。

这能同时产生两个归档阶段的中间进度，并通过无关坏 Tool 区分页面投影与完整统计。`db-maintenance.test.ts:65–69` 提供保留帧边界的原始 PTY 输出，支持逐帧验证，避免将后一阶段的 ETA 误认成前一阶段的结果。

该修订直接恢复了原始用户场景的验证能力，无需恢复撤回候选的全部测试代码或增加生产观测接口。

### 全范围复核

| 要求 | 审计结论 |
|---|---|
| P0 候选索引查询 | 物理表选批、关联主键查询、候选窗口复用均有明确执行路径 |
| P0 空间读取 | 三个实际 CLI 消费者、在线请求及显式完整报告均有对应验证 |
| P0 有界并行 | 复用现有编码池，串行数据库预约、四批上限、FIFO 发布和超大行独占 |
| P1 按 ID 复查 | 完整内容、候选大小、父归属和整组原子提交均有约束 |
| P1 资格短路 | 保留根会话、子会话、普通消息及原生消息的资格规则 |
| P1 Event 空任务 | 保留过滤、高水位、分页耗尽证明、缓存失效与恢复语义 |
| P1 完整统计 | 块驱动解码、存活成员过滤和冷热 DISTINCT，增加实际统计值验收 |
| P2 序列化复用 | 分组快照复用，避免提交时重复序列化原始记录 |
| 四阶段进度与 ETA | 首帧、有效分母、阶段内 ETA、收尾、最终完成及独立物理回收均有映射 |
| 代码规模与均长 | I7 计算方法正确，实际差异仍须经过硬性验收 |
| Commit / Push | 保留单次正常 Push 触发 Preflight、通过即停止、禁止追加修复提交的约束 |

### 代码质量与预算

重新核验了固定基线和撤回候选的逐文件统计：

| 文件 | 新增均长上限约 | 撤回候选新增均长 |
|---|---:|---:|
| `cold-store.ts` | 50.56 | 88.49 |
| `cold-maintain.ts` | 46.72 | 66.72 |
| `db.ts` | 48.60 | 105.36 |
| `session-projector.test.ts` | 73.79 | 79.24 |
| `db-maintenance.test.ts` | 51.78 | 56.06 |

当前工作树的五个任务相关源码和测试文件仍与撤回候选一致。R5 已明确新的目标范围，包含三个生产文件和一个测试文件，`session-projector.test.ts` 最终应与固定基线一致。

实施验收必须同时满足：

- 生产和测试增删合计 **≤360 行**。
- 每个修改文件新增行的平均长度 **≤对应基线整文件平均长度的 1.1 倍**，包含空行，使用未舍入值。
- 保留行为验证和既有断言，实质性消除重复逻辑。

本轮为只读计划审计，未执行生产修改、测试、性能实验或提交推送。

## Primary-path and fallback verdict

**通过。**

R5 保持单一权威执行路径：

- 存储层负责资格判断、候选发现、正文复核及事务提交。
- 维护层负责有界编码、顺序发布、恢复游标和持久进度。
- CLI 负责阶段展示、页面判断与物理回收授权。

候选失效后重新发现沿用相同数据源和资格规则。提交时复用长度限制直接保护既有字节窗口，不引入第二套业务判断。

未发现新增的备用成功算法、吞错成功、租约削弱或未经授权的物理回收路径。

## Release verdict

**APPROVE — R5，第五次全范围计划审计。**

批准范围仅限 `docs/plans/cold-maintenance-throughput.md` 当前 R5。历史计划阻断项 B-01 至 B-07 均已解决。

记录本轮正式结论后，可以进入 R5 实施阶段。实际代码、360 行预算、逐文件平均行长、行为测试及性能诊断仍须经过独立实施审计。

### Plan 6 / R6 / full / ses_d8f9df873ffeeYwJM1ejBIfRlE

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-10：分项预算仍存在一行估算偏差

`docs/plans/cold-maintenance-throughput.md:198–202,247–253` 的分项估计合计为 361 行，计划总计写为 360 行。

实际工作树当前为新增 268 行、删除 92 行，合计 360 行。后续修复必须在这一预算内完成，并重新核验逐文件平均行长。

### NB-12：归档收尾断言仍需在实施阶段落实

R6 的 Revision Delta 已明确强化真实 Part 收尾帧验证。当前 `packages/opencode/test/cli/db-maintenance.test.ts:318` 仍使用整个输出的 `toContain("Finalizing stage")`。

实施时应核对收尾状态确实属于 Part 阶段，避免其他阶段的收尾提示满足断言。无需另建测试夹具。

## Follow-up

- **PRAGMA optimize 频率：** 保持既有行为，依据 `packages/core/src/storage/cold-store.ts:3068` 附近的归档发布逻辑及 `docs/plans/unified-session-cold-archive.md:451`。
- **限定 Session 的资格计数：** 保留现有隔离诊断，实际数据库上的读取成本留待独立测量。

## Rejected speculation

- 不要求新增 Worker 池、数据库索引、持久缓存或兼容算法。
- 不要求全核持续满载或固定吞吐倍数。
- 不要求 SQLite VACUUM 提供内部百分比。
- 不要求为单独的均长验收扫描整个项目。R6 同时保留原始严格约束，已有数学下界足以判断新增公式是否满足。
- 不把尚未完成的 R6 实施修复直接判定为 R6 方案缺陷。

## Requirement and traceability coverage

已重新核对 R6 全文、原始需求、固定基线 `244ba1345912306251ba8109349cb5430f123d17`、四个任务相关代码文件的完整差异、生产调用链、测试、临时诊断及历次审计记录。

### 上轮实施阻断项复核

| Finding | R6 修订 | 方案审计结论 |
|---|---|---|
| B-08 | 恢复原获批的逐文件 1.1 倍硬性约束，同时核验新增公式 | 已解决方案层面的验收条件冲突 |
| B-09 | 仅压缩操作初始化阶段进度，其他操作首次 running checkpoint 保留传入快照 | 已明确修复位置、行为和验证方法 |

**B-08：双重验收成立。**

R6 第 144–146 行明确规定，同时满足原先更严格的约束：

\[
L_{\mathrm{added}}\leq 1.1L_{\mathrm{old}}
\]

由平均行长非负可知：

\[
1.1L_{\mathrm{old}}
\leq
1.15\max(L_{\mathrm{deleted}},L_{\mathrm{old}},L_{\mathrm{peer}})
\]

因此双重验收不依赖放宽原始条件，也不需要读取其他项目文件来决定是否通过。

**B-09：修复路径成立。**

独立核对了以下调用链：

- `packages/opencode/src/cli/cmd/db.ts:707–726`：恢复持久任务。
- `packages/opencode/src/cli/maintenance.ts:64–80`：传入原任务并持久化 checkpoint。
- `packages/core/src/storage/cold-maintain.ts:531–551`：当前无条件删除进度的位置。
- `packages/opencode/src/cli/cmd/db.ts:799–812`：任务状态的实际消费者。

R6 将修复限定在维护调度器的初始化位置，保留既有持久化和读取协议。`D:/Temp/opencode/cold-throughput-g7.ts:82–87` 新增的 `--expand` 诊断能够区分首次 checkpoint 是否保留原有 `1/2` 进度。

该诊断作为中间版本回归检查使用，符合 R6 的测试范围。

### 全范围复核

| 要求 | 审计结论 |
|---|---|
| P0 候选索引查询 | 物理表选批、关联主键查询、候选元数据复用均有明确路径 |
| P0 空间读取 | 三个 CLI 消费者及在线页投影均有覆盖 |
| P0 有界并行 | 保留四批上限、独立编码、FIFO 提交和超大行独占 |
| P1 按 ID 复查 | 保留 ID、长度、父归属、完整内容与整组原子提交规则 |
| P1 资格短路 | 保留根会话、子会话及两代消息的资格语义 |
| P1 Event 空任务 | 保留过滤、高水位、缓存失效、分页耗尽和恢复逻辑 |
| P1 完整统计 | 保留块驱动解码、存活成员过滤与跨冷热 DISTINCT |
| P2 序列化复用 | 分组快照复用，避免重复序列化原始记录 |
| 四阶段进度与 ETA | 覆盖首帧、实际 ETA、阶段收尾、最终完成及非压缩恢复 |
| 代码规模 | 生产与测试总增删不超过 360 行 |
| 逐文件均长 | I7 双重验收具有明确计算口径 |
| Commit / Push | 保留单次正常推送触发 Preflight、通过即停止、禁止追加修复提交的要求 |

### 当前代码与 R6 目标的差距

独立复算结果如下。新增平均行长包含缩进和空行，实际判断使用未舍入值。

| 文件 | 当前增删 | 当前新增均长 | R6 严格上限 | 当前结果 |
|---|---:|---:|---:|---|
| `cold-store.ts` | 134 / 59 | 51.478 | 50.559 | 待修复 |
| `cold-maintain.ts` | 69 / 19 | 47.478 | 46.722 | 待修复 |
| `db.ts` | 33 / 14 | 46.515 | 48.604 | 通过 |
| `db-maintenance.test.ts` | 32 / 0 | 49.156 | 51.779 | 通过 |
| **合计** | **268 / 92** | | **360 行** | **总量达标** |

当前工作树仍为上一轮实施候选。R6 已将上述均长超限和 `expand` 首帧回归明确纳入修复范围，实际通过情况留待实施审计核验。

本轮为只读计划审计，已直接检查新增诊断脚本及源码，未独立执行测试或性能实验。

## Primary-path and fallback verdict

**通过。**

R6 保留原有权威职责划分：

- 存储层负责资格、候选、字节窗口和事务复核。
- 维护层负责有界并行、顺序发布、恢复状态和阶段进度。
- CLI 负责阶段展示、页面读取与物理回收授权。

本轮新增修订收窄了进度初始化的作用范围，并恢复严格的代码规模约束。未引入新的生产模块、备用成功路径、持久状态或兼容分支。

## Release verdict

**APPROVE — R6，第六次全范围计划审计。**

批准范围仅限 `docs/plans/cold-maintenance-throughput.md` 当前 R6。

R6 已解决 B-08、B-09 在方案层面的阻断。记录正式批准结论后，可以进入实施修复阶段。

**当前实施仍未放行。** 后续必须核验两个生产文件的平均行长、360 行总预算、`expand` 恢复首帧及完整行为回归，并通过独立实施审计后才能提交和推送。

## 23. Implementation Evidence

### R6 Implementation Evidence

Fixed pre-R1 244ba1345912306251ba8109349cb5430f123d17; actual Git -U0 and --numstat, changed TS only +266/-94 = 360, production 330, test 30. One plan. No new modules, no gate changes.

| File | + / - | 新均长 | 原整份均长 | 删除均长 | 用户新上限下界 | 旧 1.1 上限 |
| --- | --- | --- | --- | --- | --- | --- |
| cold-store.ts | 133 / 59 | 50.549 | 45.962 | 69.322 | 79.72 | 50.5585 |
| cold-maintain.ts | 71 / 21 | 46.69 | 42.474 | 61.048 | 70.205 | 46.7218 |
| db.ts | 32 / 14 | 47.313 | 44.185 | 89.214 | 102.596 | 48.6037 |
| db-maintenance.test.ts | 30 / 0 | 51.533 | 47.072 | - | 54.132 | 51.7787 |

B-08: git show 与逐 hunk 回推一致。按 §10 I7 对每文件用未舍入码点数比较，含缩进及 5/0/3/1 个新增空行。四项严格上限剩余字符向下取整 1/2/41/7，均非负。新公式额外的同类均长不可能降低上限。C 移除重复 rate 重置，S 复用同一候选 SQL 约束组装和提交时的尺寸/身份，M 顺序消费，不添加回退。B-09: --expand 在上版首帧 null，改后为已提交 owner 1/2，只有 compress 在首次 checkpoint 重置。NB-12：明确检查 4/4 的 Finalizing stage。复用真实 CLI 夹具，保持数字 ETA 和终态验证。

- 基线红绿和旧版结果见下方记录。R6 的 4 行空事件负载在并发测试时 ConPTY 仅捕获起始及结束，3/4 ETA 断言失败。改用 32 条带 data 的事件，断言及超时不变。packages/opencode: bun test --timeout 30000 ./test/storage/cold.test.ts ./test/storage/cold-v3.test.ts ./test/cli/db-maintenance.test.ts ./test/cli/tui/maintenance-worker.test.ts → 89 pass/6 原平台 skip/622 expects；packages/core: bun test --timeout 30000 ./test/session-projector.test.ts ./test/event.test.ts → 68 pass/457 expects。各包 bun typecheck 均通过。根 git diff --check 和 bun script/guard/gate.ts stop --files docs/plans/cold-maintenance-throughput.md,packages/core/src/storage/cold-store.ts,packages/core/src/storage/cold-maintain.ts,packages/opencode/src/cli/cmd/db.ts,packages/opencode/test/cli/db-maintenance.test.ts 通过，123 TUI。 当前窄筛选命令：bun test --timeout 30000 ./test/cli/db-maintenance.test.ts -t 'archives and reclaims by session'；历史版本的旧筛选名只对应其原始记录。
- packages/core OPENCODE_DB=:memory: 下 bun D:/Temp/opencode/cold-throughput-g7.ts 依次验证默认、--payload、--expand、--frames、--event-frames、--wide --edge、--stale、--edges、--mixed、--growth、--session、--wide --default、--wide，13 种均 exit 0。默认 24,000 Part、13 次发现、124 SQL、4 批并行、0 空 Session、12 批有效进度；空间 3/0，完整报告 1 次解码且总原始字节含两包；跨事务同时间变更和膨胀跳过 2,000 并保留改动，4 个事件进度 0..4、超大行不碰撞。packages/opencode 下 bun D:/Temp/opencode/throughput-render-g7.ts 用当前 renderer，6 个旧/新快照均通过。
- 遵循 §11 单一路径；无新增备用成功、诊断或接口绕行。沿用 §20 的 optimize 及限定范围资格统计观察，不以夹具承诺实库时长。真实业务库、生产 daemon 和非本机平台未跑。

### Implementation 1 / R5 / full / ses_d8f9df873ffeeYwJM1ejBIfRlE

## Blocking findings

### B-08 已批准的 R5 验收公式被直接替换，两个生产文件超过原批准上限

- **Violated invariant:** I7，逐文件新增平均行长不得超过修改前对应文件平均行长的 1.1 倍，包含空行；实施必须符合获批的精确计划版本。
- **Evidence class:** observed
- **Producer and execution path:** 固定基线 `244ba13459` → 四个实际修改文件的 Git `-U0` 差异 → 逐文件新增字符数与新增行数统计 → I7 验收。
- **Source evidence:** `packages/core/src/storage/cold-store.ts:2891–3045`、`packages/core/src/storage/cold-maintain.ts:531–747`；`.opencode/policy/first-principles-engineering.md:379–385,533–534`。
- **Canonical-plan evidence:** 已审计 R5 的 §10 I7；当前 `docs/plans/cold-maintenance-throughput.md:39–46,144,795–797,827–836`。
- **Responsibility owner:** 生产代码修改规模及 canonical plan 的版本管理。
- **Concrete behavioral consequence:** 原获批 R5 使用 `1.1 × 修改前文件均长`。当前计划保留 R5 版本号，将 I7 改为 `1.15 × max(删除均长, 修改前文件均长, 同类文件均长)`。这一变化直接改变了两个生产文件的验收结果。当前独立审计可确认的原始需求与已批准版本均采用前一公式，后续转交的放宽公式缺少可独立核验的用户授权来源。
- **Pre-R1 baseline behavior on the same path:** `cold-store.ts` 基线平均行长为 45.962，原上限为 50.559；`cold-maintain.ts` 基线平均行长为 42.474，原上限为 46.722。
- **Round basis:** R5 实施相对获批计划的实质性变化。
- **Minimal correction direction:** 恢复获批的 I7 并满足原上限，或者取得可独立核验的新增公式授权，按实质性验收条件变更处理计划版本和审批。

### B-09 无条件清除进度改变了 `expand` 恢复时的持久任务行为

- **Violated invariant:** I6 的阶段初始化只应修复压缩进度；保留其他维护操作的持久任务与恢复行为。
- **Evidence class:** reachable
- **Producer and execution path:** `db expand` 执行多个批次并记录 owner 进度，中断后经 `db resume` 或 daemon 自动恢复，`maintain` 克隆持久任务，执行 `delete task.progress`，随后持久化首个 running checkpoint。
- **Source evidence:** `packages/core/src/storage/cold-maintain.ts:531–551,576–580,652–671`；`packages/opencode/src/cli/maintenance.ts:68–80`；`packages/opencode/src/cli/cmd/db.ts:707–726,770–782,799–812`；`packages/opencode/src/cli/tui/server-lock.ts:305–310`。
- **Canonical-plan evidence:** §10 I6，第 136、140 行；§15；历史实施审计对 `expand` 初始化副作用的处理记录，第 959、1059 行。
- **Responsibility owner:** `cold-maintain.ts` 的任务恢复与首次 checkpoint 初始化。
- **Concrete behavioral consequence:** 已经具有有效 `progress` 的中断 `expand` 任务，在恢复时首先写入缺少进度字段的 running 记录。此时通过 `db status --task` 读取 JSON，可以观察到进度消失，直到后续批次再次发布。新增的阶段初始化逻辑仅为 `compress` 重建进度，因此其他操作不会在首次 checkpoint 获得对应恢复。
- **Pre-R1 baseline behavior on the same path:** 首次 running checkpoint 保留已有 `progress`，之后才按剩余 owner 范围重新计算进度。
- **Round basis:** 当前实施新增的非压缩操作行为变化。
- **Minimal correction direction:** 将旧进度清除限定在需要重新初始化四阶段进度的压缩操作内，保留其他维护操作原有的首次恢复快照。

## Non-blocking findings

### NB-12：阶段收尾断言仍可提高敏感性

`packages/opencode/test/cli/db-maintenance.test.ts:315–322` 已分别验证两个归档阶段的数字 ETA，并检查最终完成帧没有残留 ETA。

其中 `expect(output).toContain("Finalizing stage")` 可以由任意阶段满足。实际展示代码使用统一的收尾判断，当前没有发现归档阶段缺失该行为。建议后续将这一断言限定在归档阶段对应的输出范围内。

## Follow-up

- **PRAGMA optimize 频率：** 保持获批方案中的既有行为，不扩大本次修改范围。
- **限定 Session 的资格计数：** 仍存在一次符合资格的范围计数。真实数据库上的收益和成本需要独立测量。

## Rejected speculation

- 候选缓存失效时重新执行原范围查询，沿用同一数据源和过滤规则，未发现备用成功算法。
- `Promise.allSettled` 在 FIFO 消费时重新抛出原始拒绝原因，未发现编码失败被转换为成功。
- 不要求增加 Worker 池、数据库迁移或新的持久缓存。
- 不将固定吞吐倍数或 CPU 全核持续满载作为硬性验收条件。
- 不要求 SQLite VACUUM 提供不可可靠取得的内部百分比。

## Requirement and traceability coverage

已独立核对固定基线、获批 R5、当前 canonical plan、四个实际修改文件的全部 **63 个 diff hunk**，以及对应生产调用链、测试及更新后的临时诊断脚本。

`packages/core/test/session-projector.test.ts` 已恢复到固定基线。其他无关工作区及暂存区变更不属于本次实施范围。

### 功能覆盖

| 要求 | 实施审计结果 |
|---|---|
| P0 候选索引查询 | 已采用物理表选批及父记录主键关联 |
| P0 空间读取 | 已提取三项 PRAGMA 页投影，覆盖三个 CLI 消费者及在线请求 |
| P0 有界并行 | 已落实四批上限、编码并行、FIFO 提交和超大行独占 |
| P1 按 ID 复查 | 已核验 ID、候选长度、父归属、当前完整内容及整组提交条件 |
| P1 资格短路 | 已提前判断 aged，保留非 aged 的原有资格路径 |
| P1 Event 空任务 | 已增加存在性筛选、固定高水位与分页耗尽处理 |
| P1 完整统计 | 已复用全 Hash 作用域与块驱动解码，保留定位关系和 DISTINCT |
| P2 序列化复用 | 已复用分组时的快照，未将快照映射传入 Worker |
| 四阶段进度与 ETA | 压缩主路径已落实；其他维护操作恢复存在 B-09 |
| 总修改行数 | 360 行，达标 |
| 逐文件新增均长 | 获批公式下两个生产文件超限，见 B-08 |
| Commit / Push | 尚未达到放行条件 |

### 独立差异统计

统计使用实际 Git 差异，包含空行及缩进，按 Unicode 码点计算，比较时使用未舍入值。

| 文件 | 新增 | 删除 | 新增均长 | 原批准 1.1 上限 | 转交公式下限 | 原批准结果 |
|---|---:|---:|---:|---:|---:|---|
| `cold-store.ts` | 134 | 59 | 51.478 | 50.559 | 79.720 | 超限 |
| `cold-maintain.ts` | 69 | 19 | 47.478 | 46.722 | 74.326 | 超限 |
| `db.ts` | 33 | 14 | 46.515 | 48.604 | 102.596 | 通过 |
| `db-maintenance.test.ts` | 32 | 0 | 49.156 | 51.779 | 54.132 | 通过 |
| **合计** | **268** | **92** | | | | **360 行** |

按本轮转交的 `1.15 × max(...)` 公式计算，四个文件均通过。仅使用删除行均长和基线均长即可证明这一结果，无须额外扫描项目同类型文件。B-08 的争议集中在验收公式变更的授权与获批版本一致性。

### 验证证据

- 实际 `git diff --check` 通过。
- 新增 CLI 测试确实建立了独立的坏 Tool、四个可归档 Part 和四条目标 Event，批量为 1，能够区分两个归档阶段的数字 ETA。
- 临时诊断已增加 `--frames`、`--growth`、`--event-frames`、`--payload`，并补充跨批逻辑字节和页面投影检查。
- 六种快照回放使用的渲染函数与当前 `db.ts` 对应源码一致。
- 计划 §23 记录了包级测试、类型检查及 Gate 通过的结果。本轮进行了源码和只读 Git 核验，未独立重跑这些命令。

## Primary-path and fallback verdict

**压缩主路径通过技术检查。**

候选发现、缓存消费、完整快照复核、编码调度和 SQLite 顺序提交均具有明确的责任归属。

页面投影与完整报告分别满足不同查询需求。旧任务及旧 daemon 的兼容路径具有现存消费者。未发现新增的备用成功算法、静默吞错或物理回收授权绕过。

B-09 所述非压缩恢复行为需要收回到获批范围。

## Code quality verdict

**未通过。**

本次实现已经实质性减少重复资格加载、候选窗口发现、提交阶段序列化和空间查询开销。与撤回候选相比，新增行平均长度明显下降，生产代码也具有明确的简化措施。

剩余问题是获批验收条件发生变化，以及首次恢复 checkpoint 对 `expand` 产生了额外影响。两项均可以在现有责任边界内处理，无需增加新的架构或兼容机制。

## Release verdict

**BLOCK — R5，第一次全范围实施审计。**

阻断项为 **B-08、B-09**。

当前不应标记为 `verified`，也不应进入 Commit / Push 阶段。完成上述修正及授权核验后，重新进行全范围实施审计。

### R5 Implementation Evidence

基线 244ba1345912306251ba8109349cb5430f123d17。R3 提交 67ce9390ba4f2f2cc04da892e5ce512fce1ef275 仅在本地，原预检已经自动删除临时分支。本次已按要求 soft 撤回，只取消五个原任务源码和计划文件的暂存；无关路径保持。R5 唯一方案外的 Git 增删合计 360，生产 328、测试 32。原 session-projector.test.ts 恢复基线。§1 最后公式在计划批准后放宽，实测不需要项目均长即可判定。

| 路径 | + / - | 旧均长 | 删除均长 | 新增均长 | 1.15 × 已知最大值的下界 |
| --- | --- | --- | --- | --- | --- |
| cold-store.ts | 134 / 59 | 45.962 | 69.322 | 51.478 | 79.72 |
| cold-maintain.ts | 69 / 19 | 42.474 | 64.632 | 47.478 | 74.326 |
| db.ts | 33 / 14 | 44.185 | 89.214 | 46.515 | 102.596 |
| db-maintenance.test.ts | 32 / 0 | 47.072 | - | 49.156 | 54.132 |

从 git show <base>:<path> 与 git diff -U0 <base> -- <path> 独立提取，两个实现交叉复核。按 Unicode 码点计，去一个差异符号，含缩进与空行（各新增 5/0/3/1 个空行），去 CRLF，不对临界值舍入。项目同类均长无论取何值都只能抬高上限。没有拆文件、改配置或为行数填空。

- T1/T5 在 packages/opencode 运行 bun test --timeout 30000 ./test/cli/db-maintenance.test.ts -t 'archives with stage ETA'：基线 exit 1，预期 0 实得 1，修复后 1 pass / 9 expects。限定压缩无关坏 Tool 的库，四个真实事件和部件，多批数字 ETA、收尾、空任务、授权 JSON 组合及 standalone vacuum。C 统一 readPages、阶段标签和收尾判定。D:/Temp/opencode/throughput-render-g7.ts 重新嵌入当前 C 的标签和 renderer，六种快照均通过，旧记录不伪造 ETA。
- T1–4：packages/core，OPENCODE_DB=:memory:，bun D:/Temp/opencode/cold-throughput-g7.ts。回到基线时 26 次发现、一个在途、Session Bloom、页投影意外返回全报告；最终 exit 0，24,000 行，13 次发现、双亲均主键 SEARCH、无 Bloom、124 SQL、0 空 Session、4 在途、12 批正分母，单独观测 1361ms/17629 行每秒。3 个页面 SQL、0 解压；完整统计只解一次，rawBytes 精确等于归档字节加 200，引用偏差 0；aged 无额外历史 time_created 查询。S 使用原关系和单次全哈希作用域，选窗与提交核验 ID/尺寸，分组时保存的比较字符串不复制给 Worker。M 去掉编码结果闭包，通过 allSettled 观察拒绝并在顺序消费时抛回。
- 同脚本 --session、--event-frames、--frames、--growth、--wide、--wide --default、--wide --edge、--edges、--mixed、--stale、--payload 均 exit 0。事件 0/1/2/3/4，Part 同时间戳变化及膨胀均保留改动、跳过原组 2000。五个大事件恰好五次发现，峰值三批、无超大并发、顺序 0..4。延迟会话删除、混合尾页 2/2、异会话 ID 重放通过。payload 临时表缺 summary_stats 和 session_message.data，补全临时夹具后启动帧 0/1 再到 1/1。空切换批次缺快照的类型问题已更正。
- packages/core: bun test --timeout 30000 ./test/session-projector.test.ts ./test/event.test.ts → 68 pass/457 expects；packages/opencode: bun test --timeout 30000 ./test/storage/cold.test.ts ./test/storage/cold-v3.test.ts ./test/cli/db-maintenance.test.ts ./test/cli/tui/maintenance-worker.test.ts → 89 pass、6 既有平台 skip、622 expects。两包 bun typecheck，根 git diff --check 均 0。根 bun script/guard/gate.ts stop --files docs/plans/cold-maintenance-throughput.md,packages/core/src/storage/cold-store.ts,packages/core/src/storage/cold-maintain.ts,packages/opencode/src/cli/cmd/db.ts,packages/opencode/test/cli/db-maintenance.test.ts → 规则通过，TUI 123 通过，Linux 全量及性能留给正式预检。
- §11 既有在线/离线和快照兼容保留；新增替代和诊断成功路径 0。§20 既有 follow-up 不扩修；未跑真实生产全库、真实 daemon、其他平台或实机长测。

以下旧证据和审计原文仅归档，R4 使用独立验收记录。

### Actual Files and Diff

R3 against 244ba1345912306251ba8109349cb5430f123d17: S +80/-67 (page projection and block-first keys, age, window/eligibility, snapshots and counts); M +47/-19 (control, phase notifications and bounded pipeline); C +14/-13 (three consumers and ETA). Production +141/-99 = 240. packages/core/test/session-projector.test.ts +41; packages/opencode/test/cli/db-maintenance.test.ts +35/-1. One new plan. No migration, gate, dependency or other edits.

### Red-Green Test Evidence

- T1: §18 projector -t 'reports page allocation' initially returned extra fields; CLI -t 'reclaims pages without' failed Stored tool input is invalid on the scoped compound operation. Same tests then passed, including both human commands. Probe space SQL/decodes 30/2 → 3/0; full report 2 → 1, mismatches 0; moved aggregation outside the hash loop.
- T2/T3: §8 aged history probes 2 → 0; 26 → 13 candidate discovery queries including end; no Bloom in final plan. Full content snapshot and parent predicates remain.
- T4/T5: projector -t 'publishes archive work' received [] at positive totals on baseline; CLI -t 'shows stage ETA' missing 3/4, 4/4. Both green. Phase transitions start with ETA calculating, owner and both archive denominators published before encoding, payload total before first encoding. Completion stays separate from physical reclaim.

### Verification Commands and Results

- packages/core: bun test --timeout 30000 ./test/session-projector.test.ts ./test/event.test.ts: 70 pass, 462 expects. packages/opencode: bun test --timeout 30000 ./test/storage/cold.test.ts ./test/storage/cold-v3.test.ts ./test/cli/db-maintenance.test.ts ./test/cli/tui/maintenance-worker.test.ts: 90 pass, 6 existing platform skips, 619 expects. Includes unchanged maintenance-worker.test.ts (all four passed; initial empty path 16 holds corrected to 14 by eliminating two empty publish reservations). Existing CLI repair diagnostic and rollback scenarios retained.
- bun typecheck in each package and git diff --check exit 0. Standalone oxlint on whole files reported legacy file-wide debt, not a clean file-wide run. Repository changed-code Gate command §18 (Git usr/bin + C.UTF-8 on Windows): initial syntax/complexity, wait-in-loop, error observer and lint problems fixed; restored Effect.repeat, encoding settles to a deferred result or rethrow consumed in FIFO order. Withdrawn extra payload hook had a type and rule failure. One local Gate harness timeout during TUI; unchanged Gate with sufficient runner time passed rules and 123 TUI; full core/opencode delegated by Gate to Preflight.

### Original Feedback-Loop Result

§8 final isolated exit 0: 24,000 processed, 124 SQL, 4 concurrent sends, 12 different workers, 0 empty Session checkpoints, 12 positive progress batches, 24000 done. 1645ms / 14593 rows/s final; earlier concurrent measurements ranged down to 4000/s; CPU load matters. --session 112 SQL, same counters. --wide baseline batch 2000/2: 15/9 candidates; final --wide --default and --wide both 5, peak 3, 5 workers, oversized collision false, seq 0..4; --stale moves ID into another aggregate, returns only evt3. No whole-user-DB projection.

### Rework after implementation round 1

R3 full scope. M separates payload discovery from processing for a committed zero-done/positive total (projector -t 'publishes archive work' failed on absent frame then passed), limits owner notifications to compression, propagates exceptions at the FIFO head. Empty ownership windows settle Part progress to total, preserving processed counts. S returns estimated exclusive admission and remembers aggregate through even when the first large row must wait; M retains that cursor. Exhaustion at through advances immediately, invalidated deferred candidates follow the original scoped query. CLI test comments relocated.

Same memory harness in packages/core: --edges (delete final deferred Session) baseline of rework TypeError on empty queue, now successful with one checkpoint for first Session, 1/1 retained hot row; --wide --edge near threshold collision true → false, 5 candidate reads, peak 3, seq 0..4; --mixed 1/2 → 2/2 with one processed. --session, --wide, --wide --default, --stale also green. These diagnostics target rework and are not assertions added to the repository. After resolving excess nesting via stage dispatch, full §18 Gate passed all 123, both package typechecks and suites above exit 0, git diff --check clean. Single-Session count still evaluates scoped predicates; real fleet timing outside scope.

### Rework after implementation round 2

C:273,304 maps completed to no timing suffix, a running finished phase to Finalizing stage, otherwise to measured ETA or explicit estimation. T5 -t 'shows stage ETA' first red on missing Finalizing stage; ConPTY may coalesce several frames, so measure the last 4/4 frame before the summary. Normal and empty tasks reach a labelled 100% with no residual ETA. No production changes to S/M since the round-2 evidence. packages/opencode bun test --timeout 30000 ./test/cli/db-maintenance.test.ts: 14 pass, 6 platform skips, 70 expects. bun typecheck there and git diff --check exit 0; same root Gate all rules and 123 TUI green.

### Rework after implementation round 3 (pending independent acceptance)

C:273,304,314 uses the same timing decision for pulse and determinate frames. No progress means no stage ETA; completed always suppresses ETA. packages/opencode: bun D:/Temp/opencode/throughput-render-g7.ts executes the verbatim compressionProgress body from C with a terminal capture and six snapshots. Missing progress produced ETA in running and completed frames (exit 1), now neither has ETA. Zero-total running reports estimation, running at total says Finalizing stage, and zero/positive completed frames omit ETA (exit 0). Diagnostic only because the extra legacy label was introduced after baseline. CLI suite 14 pass/6 platform skips/70 expects; app bun typecheck, root git diff --check and Gate (rules and 123 TUI) all passed. Production remains +141/-99. Legacy daemon itself was not started. Additional implementation review requires explicit authorization beyond the 3-round limit.

### Actual Secondary and Replacement Path Inventory

§11 unchanged; 0 new alternative successes or diagnostic branches. Removed hash-sliced Part expansion and hashes scope, repeat discovery at commit, dropped snapshots, per-session idle commits, single-batch barrier, misleading fixed progress lead and full-report reclaim reads.

### Remaining Unverified Items

Real corpus/real daemon timing and other platforms not measured locally. Phase ETA estimates only remaining in-stage work. PRAGMA optimize retained per §20; remote preflight follows the verified commit.

## 24. Implementation Audit Record

### Implementation 2 / R6 / full / ses_d8f9df873ffeeYwJM1ejBIfRlE

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-13：计划中的单测筛选名称需要同步

`docs/plans/cold-maintenance-throughput.md:221` 仍使用 `-t 'archives with stage ETA'`，实际测试名称已改为 `packages/opencode/test/cli/db-maintenance.test.ts:297` 的 `archives and reclaims by session`。

实际测试已经强化 Part 收尾帧断言，并将夹具扩大至 32 条带正文的事件，以覆盖终端采样情况。§23 已记录此次调整，完整测试文件的执行命令仍然覆盖该用例。属于验证记录修正。

### NB-14：首次读取 Event 候选时仍有一次可省略的元数据序列化

`packages/core/src/storage/cold-store.ts:2938–2943,3019–3024` 在每次非空选窗时构造 `match`，首次读取 Event 时实际采用 ID 条件，随后只取 `rows` 和 `exclusive`，因此该次 `JSON.stringify(page)` 的结果没有被消费。

这部分只涉及候选元数据，不影响正文读取次数、归档正确性或当前并发上限。尚未证明其具有显著耗时，不作为本轮阻断项。

## Follow-up

- **PRAGMA optimize 频率。** 保留成功发布后的现有统计更新，依据 `packages/core/src/storage/cold-store.ts:3067` 和 `docs/plans/unified-session-cold-archive.md:451`。
- **限定 Session 资格计数。** 当前仍按限定范围计算符合条件的记录数量，真实数据库上的成本留待独立测量。

## Rejected speculation

- 不要求增加新的 Worker 池、数据库索引、持久缓存或兼容成功路径。
- 不将全部 CPU 核心持续满载或固定吞吐倍数作为验收条件。
- 不要求 SQLite VACUUM 提供无法可靠获取的内部百分比。
- 不要求额外扫描全项目文件计算同类型文件均长。现有严格均长检查已经足以证明两项公式同时成立。

## Requirement and traceability coverage

已重新核对获批 R6、固定基线 `244ba1345912306251ba8109349cb5430f123d17`、实际工作树、四个代码文件的全部 **63 个 diff hunk**，以及相关生产调用链、测试和临时诊断脚本。

### 上轮阻断项复核

| Finding | 实际修复 | 结论 |
|---|---|---|
| B-08：新增均长超过原批准上限 | 四个文件均满足原始 1.1 倍约束，同时满足新增公式 | 已解决 |
| B-09：恢复时无条件清除 `expand` 进度 | 首次 checkpoint 的阶段初始化已限定为 `compress` | 已解决 |
| NB-12：Part 收尾断言不够精确 | 实际测试明确匹配 `4/4 Archiving parts` 对应的 `Finalizing stage` | 已解决 |

B-09 的修复位于 `packages/core/src/storage/cold-maintain.ts:531–550`。首次 checkpoint 仅在压缩操作下重置阶段进度，其他操作保留传入的持久快照。`--expand` 临时诊断覆盖了中断任务已有 owner `1/2` 进度的场景。

### 独立预算核验

使用实际 Git `-U0` 差异和固定基线重新计算，包含空行及缩进，按 Unicode 码点统计，使用未舍入值判断。

| 文件 | 新增 | 删除 | 新增均长 | 严格 1.1 上限 | 新公式上限下界 | 结果 |
|---|---:|---:|---:|---:|---:|---|
| `cold-store.ts` | 133 | 59 | 50.5489 | 50.5585 | 79.7203 | 通过 |
| `cold-maintain.ts` | 71 | 21 | 46.6901 | 46.7218 | 70.2048 | 通过 |
| `db.ts` | 32 | 14 | 47.3125 | 48.6037 | 102.5964 | 通过 |
| `db-maintenance.test.ts` | 30 | 0 | 51.5333 | 51.7787 | 54.1322 | 通过 |
| **合计** | **266** | **94** | | | | **通过** |

- 生产代码增删合计：**330 行**。
- 测试代码增删合计：**30 行**。
- 总修改量：**360 行**，恰好达到上限。
- `session-projector.test.ts` 与固定基线一致。
- 四个修改文件均通过双重均长验收。

### 全范围功能复核

| 要求 | 实施审计结论 |
|---|---|
| P0 候选索引查询 | 已采用物理表选批、父记录主键关联及候选尾部复用 |
| P0 空间读取 | 三个 CLI 消费者改用页投影，显式完整统计保留 |
| P0 有界并行 | 四批 FIFO、独立编码、SQLite 顺序预约和超大行独占均已落实 |
| P1 按 ID 复查 | 已复用候选 ID、长度限制，并保留父归属、完整快照及整组原子提交 |
| P1 资格短路 | aged 提前返回，非 aged 保留原有边界和审核判断 |
| P1 Event 空任务 | 已筛除无目标会话，保留固定高水位、分页和恢复语义 |
| P1 完整统计 | 已按完整 Hash 范围进行一次 Part 聚合，保留存活成员及 DISTINCT |
| P2 序列化复用 | 已保存分组快照，避免提交阶段重复序列化原始记录 |
| 四阶段进度与 ETA | 首帧、实际 ETA、阶段收尾、最终完成帧和旧快照兼容均已覆盖 |
| 非压缩任务恢复 | 首次运行快照保留原有进度 |
| 修改规模 | 总行数及逐文件双重均长均通过 |

### 验证证据

独立执行的 `git diff --check` 通过。已直接核对新增测试、诊断脚本和当前渲染函数，六种快照回放使用的渲染源码与本次实际实现一致。

Canonical plan §23 记录的验证结果：

| 验证项 | 记录结果 |
|---|---|
| Core Session / Event | 68 pass，457 expects |
| Storage / CLI / Maintenance Worker | 89 pass，6 个既有平台跳过，622 expects |
| 两个包的 `bun typecheck` | 通过 |
| Guard Gate | 规则通过，123 个 TUI 测试通过 |
| 13 种内存诊断 | 全部通过 |
| 六种进度快照回放 | 全部通过 |

本轮独立完成了代码、差异、预算和诊断覆盖核验，未重新执行上述 Bun 测试及性能实验。真实业务数据库、生产 daemon 和其他平台的表现仍未独立测量。

## Primary-path and fallback verdict

**通过。**

存储资格判断、候选窗口、事务复查、编码调度和 CLI 展示均保持明确的职责边界。

候选失效后从尚未推进的游标重新选择，沿用原数据库和资格规则。`Promise.allSettled` 在顺序消费时重新抛出编码错误，未提交批次不会提前推进持久状态。

未发现新增备用成功算法、吞错成功、租约削弱、归档格式变化或物理回收授权绕过。

## Code quality verdict

**通过。**

本次修改实质性地消除了重复候选发现、无用资格加载、重复归档解码及完整空间报告读取。已有 Worker 池和存储关系得到复用，未增加生产模块、依赖或配置开关。

与撤回候选相比，四个修改文件的新增平均行长均已下降至严格上限以内。未发现通过新增空白填充、隐藏额外文件或削弱原有断言规避预算的情况。

## Release verdict

**APPROVE — R6，第二次全范围实施审计。**

批准范围仅限本次核验的 R6 与实际差异，四个文件的 Git 内容标识分别为：

- `cold-store.ts`：`c204c1be2e`
- `cold-maintain.ts`：`db99c6aa96`
- `db.ts`：`4e220dc4ac`
- `db-maintenance.test.ts`：`a4dee055b5`

B-08、B-09 均已解决。剩余非阻断事项不影响本次放行。

可以记录正式实施审计结论并进入 `verified` 阶段，随后按原始交付约束，仅提交本任务的五个文件，保留无关工作区及暂存内容，单次推送触发 Preflight，通过后停止。

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
|  |  | yes |  |  |  |  |

### Implementation 1 / R3 / full / ses_d90405897ffe4eXFRveFfzcSPl

## Blocking findings

### B-01 延迟处理超大 Event 时，Session 消失会导致维护任务异常失败

- **Violated invariant:** I4、I5，跨事务候选失效不得破坏游标推进和任务终止。
- **Evidence class:** reachable
- **Producer and execution path:** 全库压缩连续处理 Session A、B。A 仍有批次在途，B 的首条 Event 超过 8 MiB，`archiveWindow` 暂存该候选并返回空行。此时前台删除 B，或者更新其活动时间使其失去归档资格。队列排空后，下一次查询找不到符合条件的 Session。
- **Source evidence:** `packages/core/src/storage/cold-store.ts:2904–2911,2962–2977`；`packages/core/src/storage/cold-maintain.ts:701–720`；`packages/opencode/src/session/session.ts:624–641`；`packages/core/src/session/projector.ts:437–441,576–588`。
- **Canonical-plan evidence:** R3 §10，第 119、123、127 行。
- **Responsibility owner:** `prepareArchive` 与 `maintain.fill` 之间的候选生命周期。
- **Concrete behavioral consequence:** 找不到 Session 时，`prepareArchive` 在消费或清除 `pending` 前直接返回阶段切换结果。`fill` 因 `pending.length > 0` 将其误判为必须排空队列，此时 `batches` 已为空。下一轮在 `cold-maintain.ts:720` 对空数组结果解构，触发异常，任务进入 `failed`。同一处还丢失了首次发现超大候选时捕获的 Session 和固定 `through`。
- **Pre-R1 baseline behavior on the same path:** 候选发现与正文读取在同一事务内完成，无跨 Session 遗留的待处理候选；删除后由现有复查及空结果推进处理。
- **Minimal correction direction:** 将延迟候选绑定到实际发现的 Session 和高水位，区分候选等待、候选失效与阶段结束，并验证删除最后一个待处理 Session 后任务正常结束。

### B-02 超大行准入和独占判断使用了不同的字节口径

- **Violated invariant:** I5，超过原 8 MiB 估算窗口的单行必须独占队列。
- **Evidence class:** reachable
- **Producer and execution path:** 可变长度的 `PartUpdated` 正文进入 Event 表，存储层以正文长度加 256 字节判断超限；调度器随后根据重新序列化的分组大小决定是否继续预取。
- **Source evidence:** `packages/schema/src/v1/session.ts:138–147,683–690`；`packages/core/src/storage/cold-store.ts:2888–2889,2907–2910,2927–2934`；`packages/core/src/storage/cold-maintain.ts:37,701–706`。
- **Canonical-plan evidence:** R3 §10，第 119、123 行；§16，第 196 行。
- **Responsibility owner:** 存储层的窗口准入与维护层的队列排空。
- **Concrete behavioral consequence:** 正文长度为 8,388,408 字节时，候选估算为 8,388,664 字节，超过 8 MiB。按普通长度 ID 和 Event 元组计算，分组大小可以只有 8,388,552 字节，低于同一阈值。该行会先等待前序队列排空，却允许后续批次立即并行进入，破坏单行独占。现有 9 MiB 探针避开了两种口径产生分歧的区间。
- **Pre-R1 baseline behavior on the same path:** 归档逐批等待，超大批次不会与后续批次同时在途。
- **Minimal correction direction:** 让调度器沿用存储层已经作出的超大行准入决定，并覆盖估算超限但实际分组略低于阈值的边界。

### B-03 Payload 阶段仍未在首次编码前发布可用总量

- **Violated invariant:** I6，各阶段计数完成后、首批编码前发布分母。
- **Evidence class:** contracted
- **Producer and execution path:** 进入 payload 阶段后，`checkpoint` 先发布零总量；`repackCandidates` 已取得完整候选数组，随后直接准备并编码最多四批，直到第一批提交后才发布 `payloadTotal`。
- **Source evidence:** `packages/core/src/storage/cold-maintain.ts:526–534,584–630,691`；`packages/opencode/src/cli/cmd/db.ts:285–310`；`packages/opencode/test/storage/cold-v3.test.ts:767–771`。
- **Canonical-plan evidence:** R3 §10，第 125 行；§23，第 561、566 行。
- **Responsibility owner:** `cold-maintain.ts` 的 payload 阶段初始化与 checkpoint。
- **Concrete behavioral consequence:** 首批压包耗时较长时，终端仍显示不确定进度，即使总量已经可用。只有一个批次时，用户可能直接从估算中跳到阶段收尾。§23 也明确记录了实际实现是在首批处理后发布，与批准的 R3 存在实质差异。现有测试只约束空游标的 `done` 为零，无法发现分母迟发。
- **Pre-R1 baseline behavior on the same path:** 同样在首次提交后才发布有效 payload 分母。
- **Minimal correction direction:** 在取得 payload 候选总量后、启动首批编码前发布零完成量的有效分母，并通过维护任务快照验证发布时间。

### B-04 全库 Part 进度漏算最后一段不符合归档资格的物理行

- **Violated invariant:** I6，全库 Part 的分母与已扫描量必须使用一致的物理 ID 覆盖范围，末批计到结尾。
- **Evidence class:** reachable
- **Producer and execution path:** `archiveTotal` 统计全部剩余物理 Part；`scannedParts` 只在返回合格行时统计至最后一个合格 ID；末次空查询返回零。
- **Source evidence:** `packages/core/src/storage/cold-store.ts:2940–2942,2950–2960`；`packages/core/src/storage/cold-maintain.ts:726–740`；`packages/opencode/src/cli/cmd/db.ts:287–299,342–348`；`packages/opencode/test/storage/cold-v3.test.ts:620–667`。
- **Canonical-plan evidence:** R3 §10，第 117 行；§16，第 189、194 行。
- **Responsibility owner:** `cold-store.ts` 的物理扫描进度计算。
- **Concrete behavioral consequence:** 假设物理表按 ID 排列有三行，第一行是合格 Reasoning，后两行是必须保留的 Text。总量为 3，首批扫描量为 1，末次检查确认后两行均不符合资格，却增加零。最终持久任务的 `progress` 仍为 `1/3`，CLI 再强制绘制 100%。若全部物理行均不符合资格，完成快照甚至可以保持 `0/N`。新增测试使用限定 Session 和全部合格的 Part，无法发现该问题。
- **Pre-R1 baseline behavior on the same path:** Part 阶段没有有效分母；当前实现新增了可确定进度，同时引入错误的末段计量。
- **Minimal correction direction:** 在权威末次扫描确认耗尽时完成剩余物理范围的进度结算，保留实际处理计数的语义，并验证混合资格及全部不合格两种全库输入。

### B-05 已到达 Event 高水位后仍逐 Session 执行空查询和持久化

- **Violated invariant:** I4，避免不必要的空 Event 工作，达到高水位后推进至下一 Session。
- **Evidence class:** reachable
- **Producer and execution path:** 某 Session 最后一个目标事件恰好位于 `event_sequence.seq`。实际读取已经得到 `after === through`，下一轮仍以该会话的旧 `through` 查询，产生空批次并进入 FIFO。
- **Source evidence:** `packages/core/src/storage/cold-store.ts:2970–2977`；`packages/core/src/storage/cold-maintain.ts:701–706,720–733`；`packages/opencode/src/cli/maintenance.ts:78–80`；`packages/opencode/src/cli/tui/server-lock.ts:305–310`。
- **Canonical-plan evidence:** R3 §10，第 117、127 行；§12，第 146 行。
- **Responsibility owner:** `prepareArchive` 的 Event 游标推进。
- **Concrete behavioral consequence:** 即使 Session 只有一个目标事件，读取完成后仍会执行一次条件为 `seq > through AND seq <= through` 的必空查询，并额外写一次任务文件。当前实现已经消除了空写事务，但大量含目标事件的 Session 仍各自多承担一次 SQL 预约和原子 checkpoint。现有默认探针只放置无匹配事件的 Session，无法发现这条路径。
- **Pre-R1 baseline behavior on the same path:** 同样产生这次空查询和 checkpoint，并额外执行空写事务。这部分工作属于用户明确要求减少的读取和串行 I/O。
- **Minimal correction direction:** 已消费到固定高水位时直接记录下一会话游标，保留尾部仍有过滤间隙、尚未证明耗尽时必要的权威查询。

## Non-blocking findings

**NB-01：新增的 owner checkpoint 也影响 `expand`。**

`cold-maintain.ts:542–575` 无条件清除原进度，并对压缩和展开同时增加初始化后的 checkpoint。`db.ts:757–767` 的展开命令没有使用本次改造的四阶段终端渲染。建议在修正阶段发布时，将新增的显示通知限定在实际需要的操作，减少额外文件写入。

**NB-02：测试前置注释的位置需要整理。**

`db-maintenance.test.ts:297,494` 的原有注释现在分别位于新插入的测试之前，特别是第 494 行描述的 NOISE 与 pageCount 断言实际仍在第 506 行开始的原测试中。属于注释位置修正。

## Follow-up

- `PRAGMA optimize` 继续保持批准方案的原始行为，未扩大调整范围。
- 单 Session 资格计数仍可能重复部分 JSON 和父记录判定，保留此前的独立测量事项。
- 实库吞吐、真实 daemon 下的并发负载和其他平台的结果尚待后续验证。

## Rejected speculation

- 不要求增加索引、数据库迁移、新 Worker 池或持久缓存。
- 暂存元数据失效后在同一事务重新选取当前候选，符合 R3 第 127 行的明确授权；递归在清空 `pending` 后进入非缓存分支，未发现无限重试路径。
- `Promise.allSettled` 结果在 FIFO 消费时逐项传播拒绝，单凭使用该 API 不构成吞错。
- 不将全核持续满载或固定吞吐提升倍数设为发布条件。
- 保留独立的物理回收授权与完成提示，不要求虚构 SQLite 内部进度。

## Requirement and traceability coverage

已核对批准版本 R3、固定基线 `244ba1345912306251ba8109349cb5430f123d17`、当前工作树及五个代码文件的全部 **59 个 diff hunk**，同时检查了未跟踪的 canonical plan 和对应生产消费者、测试及临时诊断脚本。

| 要求 | 实施审计结果 |
|---|---|
| P0 候选索引查询 | 主键关联、物理候选选取已落实 |
| P0 空间读取 | 三个实际 CLI 消费者切换至页投影，显式统计保留 |
| P0 有界并行 | 四批 FIFO 已实现；延迟候选与独占口径存在 B-01、B-02 |
| P1 按 ID 复查 | 保留完整快照、父归属和整组跳过 |
| P1 资格短路 | 根会话和子会话使用原时间语义，已实现 |
| P1 Event 空任务 | 无目标 Session 已过滤；高水位尾部仍存在 B-05 |
| P1 完整统计 | 已移除分 Hash 批次的 Part 重复展开，保留冷热 DISTINCT |
| P2 序列化复用 | 分组时保存快照，提交时复用，Worker 不接收快照字段 |
| 四阶段进度与 ETA | 标签、速率重置、估算提示、最终完成帧已实现；B-03、B-04 未满足 |
| R3 分页与回放复核 | 缓存正文回读复核 ID、seq、范围和大小；跨 Session 延迟状态仍有缺口 |
| Commit / Push | 尚未达到实施放行条件 |

### 实际改动规模

| 文件 | 新增 | 删除 | 合计 |
|---|---:|---:|---:|
| `cold-store.ts` | 82 | 66 | 148 |
| `cold-maintain.ts` | 44 | 9 | 53 |
| `db.ts` | 15 | 18 | 33 |
| **生产代码** | **141** | **93** | **234** |
| 两个测试文件 | 64 | 0 | 64 |

生产代码实际增删 234 行，符合 R3 的 240 行预算。

### 验证证据

- 独立执行的 `git diff --check` 返回 0，工作树 HEAD 与固定基线一致。
- 直接检查了 `D:/Temp/opencode/cold-throughput-g7.ts` 的普通、限定 Session、宽记录和陈旧候选诊断路径。
- R3 §23 记录了 Core 70 项通过、OpenCode 90 项通过、6 项既有平台跳过，以及 typecheck 和变更代码 Gate 结果。本轮未独立运行这些非 Git 命令，不能将记录中的通过结果视为对上述遗漏场景的验证。
- 新增 CLI 测试能够识别完整统计误用及归档阶段标签缺失。新增 Core 测试能够识别预取快照失效，但只覆盖单 Session 和合格 Part，未覆盖本轮发现的跨 Session 排空与全库末段问题。

## Primary-path and fallback verdict

存储、调度和展示的责任划分总体符合 R3。

页投影与完整统计分别服务不同请求；陈旧候选重新发现沿用原数据库和同一资格规则；没有发现新增的备用成功算法、异常吞掉后伪造成功、削弱租约或绕过显式 VACUUM 授权。

当前主要缺陷集中在**预取队列的状态转换、字节预算的一致性，以及持久进度发布**，均可在已有责任模块内修正。

## Code quality verdict

**未通过。**

本次生产改动没有新增依赖、迁移、测试专用生产接口、`any` 或类型抑制，既有测试断言也未被删除或放宽。

但 `cold-maintain.ts:703–720` 允许空队列进入消费分支，且存储层与调度层分别采用不同的超大行判定依据。进度分母发布和末段结算也偏离批准合同。上述问题具有具体行为后果，静态检查通过无法替代修复。

## Release verdict

**BLOCK — R3，第一次全范围实施审计。**

存在 5 项阻断，其中 B-01 会导致可达的维护任务异常失败。当前实现不得标记为 `verified`，也尚未进入 Commit / Push 阶段。修正后需对相同基线下的完整实际 diff 重新进行独立实施审计。

### Implementation 2 / R3 / full / ses_d90405897ffe4eXFRveFfzcSPl

## Blocking findings

### B-06 本轮修改移除了阶段收尾状态，任务完成后仍可能显示 ETA 计算中

- **Violated invariant:** I6，阶段收尾必须有明确状态，完成后的终端展示必须与任务状态一致。
- **Evidence class:** reachable
- **Producer and execution path:** `maintain` 在 Part 扫描耗尽时将 `progress.done` 结算为 `progress.total`，随后发布 `completed`。离线 CLI 和在线轮询最终均调用 `compressionProgress.finish()`，将进度设为 100% 并再次调用 `paint()`。
- **Source evidence:** `packages/core/src/storage/cold-maintain.ts:710–733`；`packages/opencode/src/cli/cmd/db.ts:285–312,318–350,407–425,597–609`；`packages/opencode/test/cli/db-maintenance.test.ts:297–309,549–552,625–631`。
- **Canonical-plan evidence:** R3 §10，第 121、125 行；§16 T5，第 194 行。
- **Responsibility owner:** `packages/opencode/src/cli/cmd/db.ts` 的 `compressionProgress`。
- **Concrete behavioral consequence:** 当前 ETA 只有实际增量大于零和计算中两个分支。阶段已经达到总量时会显示 `ETA ~0.0s`，缺少 R3 要求的收尾状态。对于没有物理 Part 的数据库，最终 `done=0,total=0`，`finish()` 进入完成分支绘制 100%，同时输出 `Stage ETA calculating`。在线客户端首次观察到的快照恰好是完成状态时，也会产生相同结果。新增 PTY 测试只匹配两个归档阶段出现过 `ETA ~`，无法发现这个矛盾的完成帧。
- **Pre-R1 baseline behavior on the same path:** 无有效采样时 ETA 为空。第一轮实施版本已区分阶段收尾，并在完成时清除 ETA；本轮重写删除了这两项行为。
- **Round basis:** introduced by delta。
- **Minimal correction direction:** 在现有渲染路径中恢复完成、阶段收尾与估算中的状态区分，验证空任务和正常多批任务的最终帧均不再显示剩余时间估算。

## Non-blocking findings

上一轮 **NB-01** 的额外 `expand` 初始化 checkpoint 已限定为仅压缩操作，见 `cold-maintain.ts:569–573`。

上一轮 **NB-02** 的测试注释已经重新定位。未发现需要新增的非阻断事项。

## Follow-up

- 保留原有 `PRAGMA optimize` 发布行为，后续依据独立测量决定是否调整频率。
- 单 Session 资格计数仍会执行限定范围的资格谓词，继续保留此前的性能观察事项。
- 实库和真实 daemon 的端到端耗时未在本轮独立验证。

## Rejected speculation

- 暂存候选失效后在原读事务内重新选择，符合 R3 已批准的规则。清空 `pending` 后进入非缓存分支，未发现无限递归。
- 编码 Promise 的拒绝分支返回延迟抛错函数，FIFO 消费时执行该函数并传播原错误，未发现吞错成功路径。
- `through` 保守耗尽规则允许在尾部存在过滤间隙时查询确认，不要求额外增加分页状态。
- 不要求新增索引、迁移、Worker 池或固定 CPU 利用率门槛。

## Requirement and traceability coverage

本轮重新核对了批准版本 R3、固定基线 `244ba1345912306251ba8109349cb5430f123d17`、当前工作树及五个代码文件的全部 **67 个 diff hunk**，并检查了对应生产者、消费者、测试和更新后的临时诊断脚本。

### 上轮阻断项复核

| Finding | 当前实现 | 结论 |
|---|---|---|
| B-01 延迟超大 Event 的 Session 消失 | 保留实际发现的 `sid/through`，延迟窗口继续使用对应游标；失效后重新选取 | 已解决 |
| B-02 独占判断口径不一致 | `archiveWindow` 使用候选估算返回 `exclusive`，调度器直接消费该结果 | 已解决 |
| B-03 Payload 分母迟发 | 独立发现候选并发布 `done=0` 的有效分母，后续循环开始编码 | 已解决 |
| B-04 Part 尾部漏计 | 权威扫描耗尽后将阶段完成量结算至总量，保留实际处理计数 | 已解决 |
| B-05 高水位后空查询 | 消费到 `aggregate.through` 后直接将游标转为下一会话状态 | 已解决 |

上述五项修正均位于批准的 R3 责任范围内。无需撤销这些修正，也无需新增架构。

### 全范围复核

| 要求 | 结论 |
|---|---|
| P0 候选索引查询 | 已落实物理表选批和主键关联 |
| P0 空间读取 | 三个空间消费者使用页投影，显式完整统计保持 |
| P0 有界并行 | 四批 FIFO、超大行独占、顺序提交及错误传播已落实 |
| P1 按 ID 复查 | 完整内容、父归属及分组原子性保留 |
| P1 资格短路 | 保留根会话、子会话与原生消息的原有资格语义 |
| P1 Event 空任务 | 已过滤无目标会话，并消除已知高水位后的空批 |
| P1 完整统计 | 已移除分 Hash 重复展开，保留冷热 DISTINCT |
| P2 序列化复用 | 分组时保存快照，提交时复用 |
| 四阶段进度与 ETA | 分母发布时间及末段结算已修正；本轮新增 B-06 |
| 提交与推送 | 尚未达到实施放行条件 |

### 实际改动规模

| 文件 | 新增 | 删除 | 合计 |
|---|---:|---:|---:|
| `cold-store.ts` | 80 | 67 | 147 |
| `cold-maintain.ts` | 47 | 19 | 66 |
| `db.ts` | 13 | 14 | 27 |
| **生产代码** | **140** | **100** | **240** |
| 两个测试文件 | 69 | 1 | 70 |

当前生产代码恰好达到 R3 的 240 行增删预算。

### 验证证据

- 独立执行的 `git diff --check` 返回 0，当前 HEAD 与固定基线一致。
- 已直接检查 `cold-throughput-g7.ts` 新增的 `--edges`、`--wide --edge`、`--mixed`，以及原有的 `--session`、`--wide`、`--stale` 诊断逻辑。
- R3 §23 记录了 Core 70 项通过、OpenCode 90 项通过、6 项既有平台跳过，以及两包 typecheck 和 Gate 结果。本轮未独立重跑非 Git 命令。
- 新增 Core 测试已验证正分母、零完成量的 payload 快照。现有 CLI 测试仍缺少对完成帧 ETA 语义的约束。

## Primary-path and fallback verdict

存储层、维护调度器及 CLI 的责任划分符合 R3。超大行准入统一采用存储层估算结果，待处理事件复用固定高水位，缓存失效重新进入原始查询路径。

未发现新增的替代成功算法、异常吞掉后伪造成功、绕过租约或削弱物理回收授权的行为。

## Code quality verdict

**未通过。**

当前生产改动没有新增依赖、迁移、测试专用生产接口或类型抑制。第一轮发现的队列和估算口径问题均已修正。

剩余问题集中在终端展示。本轮对 ETA 分支的精简删除了已批准的收尾语义，产生可直接观察的错误完成帧。现有预算要求应通过简化已有展示逻辑满足，不能以省行数为由丢弃已确认行为。

## Release verdict

**BLOCK — R3，第二次全范围实施审计。**

上一轮五项阻断均已解决。当前仅剩 **B-06**，由本轮 CLI 修改引入。修正后还需对相同基线下的完整实际 diff 进行第三次实施审计。当前不得标记为 `verified` 或进入 Commit / Push 阶段。

### Implementation 3 / R3 / full / ses_d90405897ffe4eXFRveFfzcSPl

## Blocking findings

### B-06 旧版无 `progress` 快照的完成帧仍显示 ETA 计算中

- **Violated invariant:** I6，任务完成后的终端展示必须与实际状态一致，同时保留旧快照的脉冲兼容。
- **Evidence class:** reachable
- **Producer and execution path:** 旧版 daemon 可以返回不含 `progress` 的已完成任务。当前 CLI 通过 `ensureSettled` 获取任务，`parseMaintenanceTask` 接受缺失的 `progress`，随后 `compressionProgress.finish()` 调用 `paint()` 绘制最终帧。由于缺少 `progress`，该帧进入脉冲分支，绕过本轮新增的 `timing()`。
- **Source evidence:** `packages/opencode/src/cli/cmd/db.ts:273,284–287,311–315,346–353,424–428,441–446`；`packages/core/src/storage/cold-maintain.ts:329–340,361–363`；`packages/opencode/test/cli/db-maintenance.test.ts:560,585–600,631–651,709–712`。历史版本 `467bf9ff02~1` 的 `packages/core/src/storage/cold-storage.ts:182–189,4751–4752` 确认存在该任务生产者。
- **Canonical-plan evidence:** R3 §6 第 74 行、§10 第 121、125 行、§11 第 134 行；§24 上轮 B-06。
- **Responsibility owner:** `packages/opencode/src/cli/cmd/db.ts` 的 `compressionProgress.paint()`。
- **Concrete behavioral consequence:** 本轮已经修复携带 `progress` 的正常任务和空任务，但 `db.ts:314` 仍无条件输出 `Stage ETA calculating`。旧版在线任务完成后，用户仍会先看到 ETA 计算中，紧接着看到 `Compression completed`。现有在线 `pulse` 测试明确构造了该输入，却只断言保留 owners 和不显示百分比，未检查完成帧的 ETA。
- **Pre-R1 baseline behavior on the same path:** 基线 `db.ts:313` 的脉冲分支只显示 owners、速率和已用时间，完成帧不会显示 ETA 计算中。当前代码在该兼容路径增加了错误提示。
- **Round basis:** unresolved prior，同时属于相对基线的可达展示回退。
- **Minimal correction direction:** 在脉冲分支保留旧快照的原始展示，仅对确有阶段信息的运行任务显示 ETA 估算提示，并在现有在线 `pulse` 用例中验证完成帧不含 ETA。

## Non-blocking findings

无新增非阻断发现。前两轮记录的额外 `expand` checkpoint 和测试注释位置已经处理。

## Follow-up

- `PRAGMA optimize` 维持批准方案中的原有行为。
- 单 Session 资格计数保留限定范围的谓词评估，实际读取成本继续作为独立测量事项。
- 实库、真实 daemon 负载及其他平台的端到端性能仍未独立验证。

## Rejected speculation

- 不要求为旧版任务补造阶段、总量或百分比。
- 不要求新增数据库索引、迁移、持久缓存或 Worker 池。
- 陈旧候选重新发现遵循 R3 已批准的同事务、同谓词路径。
- FIFO 编码结果的延迟抛错保留了错误传播语义，未发现额外成功路径。

## Requirement and traceability coverage

已核对批准版本 R3、固定基线 `244ba1345912306251ba8109349cb5430f123d17`、当前工作树、五个代码文件的全部 **68 个 diff hunk**，以及相关生产者、消费者、测试和临时诊断脚本。

### 历次阻断项复核

| Finding | 第三轮结论 |
|---|---|
| B-01 延迟超大 Event 的 Session 消失 | 已解决，固定聚合游标与失效处理保持有效 |
| B-02 独占字节口径不一致 | 已解决，存储层统一返回 `exclusive` |
| B-03 Payload 分母迟发 | 已解决，首次编码前发布有效分母 |
| B-04 Part 尾部漏计 | 已解决，扫描耗尽后结算至阶段总量 |
| B-05 Event 高水位后的空工作 | 已解决，到达上界直接推进会话 |
| B-06 完成帧残留 ETA | 正常和空任务已解决；旧版无 `progress` 路径仍有残留 |

本轮相对第二轮的实际变更集中在 CLI 展示及其 PTY 测试。存储层、维护调度器及 Core 测试的文件内容标识与第二轮一致。新增的 `timing()` 已正确处理有阶段快照的完成与收尾状态；新增测试也覆盖了正常多批任务及空任务的最终 100% 展示。

### 全范围复核

| 要求 | 结论 |
|---|---|
| P0 候选索引查询 | 已落实 |
| P0 空间读取 | 已落实，三处消费者使用页投影 |
| P0 有界并行 | 已落实，四批 FIFO 和超大行独占 |
| P1 按 ID 复查 | 已落实，完整快照与父归属复核保留 |
| P1 资格短路 | 已落实 |
| P1 Event 空任务 | 已落实 |
| P1 完整统计按块解码 | 已落实 |
| P2 序列化复用 | 已落实 |
| 四阶段进度与 ETA | 主路径已落实，兼容路径存在 B-06 |
| Commit / Push | 尚未达到实施放行条件 |

### 实际改动规模

| 文件 | 新增 | 删除 | 合计 |
|---|---:|---:|---:|
| `cold-store.ts` | 80 | 67 | 147 |
| `cold-maintain.ts` | 47 | 19 | 66 |
| `db.ts` | 14 | 13 | 27 |
| **生产代码** | **141** | **99** | **240** |
| 两个测试文件 | 76 | 1 | 77 |

生产代码恰好达到批准的 240 行增删预算。

### 验证证据

- 独立执行的 `git diff --check` 返回 0，当前 HEAD 与固定基线一致。
- 直接检查了宽记录、临界大小、跨 Session 删除、混合资格、陈旧候选和实际 Worker 并发诊断逻辑。
- R3 §23 记录了本轮 CLI 测试 14 项通过、6 项平台跳过、70 个断言，以及 typecheck 和 Gate 通过。本轮未独立重跑非 Git 命令。
- 直接核对了旧版任务生产者和现有在线 PTY 兼容夹具，确认 B-06 的剩余路径具有明确输入和消费者。

## Primary-path and fallback verdict

存储层和调度器的主要修复路径符合 R3。页投影、完整统计、候选失效重新发现、编码并行及顺序提交均保持各自的权威语义。

未发现新的备用成功算法、错误吞没、租约削弱或物理回收授权绕过。剩余问题仅涉及已有兼容路径的终端展示。

## Code quality verdict

**未通过。**

本轮新增的 ETA 收尾逻辑在确定性进度路径有效，但与脉冲分支分别决定提示文本，使已完成状态仍能输出估算提示。最小修正应留在现有渲染函数内，无需新增状态、配置或存储接口。

## Release verdict

**BLOCK — R3，第三次全范围实施审计。**

第一轮五项阻断均已解决，第二轮 B-06 的主要场景也已修复。当前唯一剩余阻断为旧版无 `progress` 快照完成后仍显示 ETA 计算中。

**Open decision：** 已达到仓库规定的三次实施审计上限。B-06 保留为阻断事项，不得标记 `verified` 或进入 Commit / Push 阶段。继续修正并开展第四次独立实施审计需要用户明确授权增加审计轮次。

用户确认（追加一次实施复审）："三轮实施审计已用完。最后发现的旧版进度提示问题已修复，六种快照回放和 Gate 都通过了。是否授权 R3 追加一次全范围实施复审，通过后按原约定提交并单次推送触发 Preflight？" = "授权追加一轮 (Recommended)"

### Implementation 4 / R3 / full / ses_d90405897ffe4eXFRveFfzcSPl

## Blocking findings

No blocking findings.

当前代码中的 B-06 已修复。**正式放行仍有一项审计授权需要核实**，详见 Release verdict。

## Non-blocking findings

无新增非阻断发现。

## Follow-up

- 保留既有 `PRAGMA optimize` 行为。
- 单 Session 资格计数的实际读取成本继续作为独立性能观察事项。
- 实库端到端耗时、真实 daemon 负载及其他平台性能未独立验证。

## Rejected speculation

- 无需为旧版任务补造阶段、百分比或剩余时间。
- 无需增加持久缓存、数据库索引、迁移或新的 Worker 池。
- 现有候选失效处理与 FIFO 错误传播未引入备用成功路径。

## Requirement and traceability coverage

已核对固定基线 `244ba1345912306251ba8109349cb5430f123d17` 和当前工作树的完整差异。相对第三轮，五个代码文件中仅 `db.ts` 发生变化，涉及三处 ETA 渲染逻辑。

| 历史阻断 | 当前技术结论 |
|---|---|
| B-01 延迟超大 Event 的 Session 消失 | 已解决 |
| B-02 独占字节口径不一致 | 已解决 |
| B-03 Payload 分母迟发 | 已解决 |
| B-04 Part 尾部漏计 | 已解决 |
| B-05 Event 高水位后的空工作 | 已解决 |
| B-06 完成帧残留 ETA，包括旧版快照 | 已解决 |

`packages/opencode/src/cli/cmd/db.ts:273,306,314` 现在让确定性进度和脉冲进度共同使用 `timing()`。按实际代码核对六种快照：

| 快照 | 运行中 | 已完成 |
|---|---|---|
| 无 `progress` | 保留脉冲，无 ETA | 无 ETA |
| 总量为零 | ETA 估算中 | 无 ETA |
| 正总量且已达到总量 | Finalizing stage | 无 ETA |

旧版在线任务经 `db.ts:424–428` 返回完成快照时，也会进入同一套判断。第三轮发现的残留提示已经消除。

临时诊断脚本 `throughput-render-g7.ts:2–99` 中的渲染函数与当前生产函数逐行一致，六种快照均有对应检查。未独立执行非 Git 命令。

### 实际改动规模

| 文件 | 新增 | 删除 | 合计 |
|---|---:|---:|---:|
| `cold-store.ts` | 80 | 67 | 147 |
| `cold-maintain.ts` | 47 | 19 | 66 |
| `db.ts` | 14 | 13 | 27 |
| **生产代码** | **141** | **99** | **240** |
| 两个测试文件 | 76 | 1 | 77 |

生产代码符合预算，独立执行的 `git diff --check` 返回 0。

## Primary-path and fallback verdict

通过技术检查。空间投影、资格判断、候选窗口、顺序提交、编码并行与页面回收授权保持批准的 R3 路径。此次 ETA 修正复用统一判断，没有新增兼容算法或错误吞没。

## Code quality verdict

通过源码检查。当前技术差异未发现新增的越界生产行为、测试弱化或未解决的历史行为缺陷。R3 §23 记录了对应测试、类型检查和 Gate 结果，远端 Preflight 仍未验证。

## Release verdict

**BLOCK — 仅限审计轮次授权门禁，代码层面已无阻断发现。**

`.opencode/policy/first-principles-engineering.md:591–599` 规定实施审计最多三轮。`docs/plans/cold-maintenance-throughput.md:958` 确实记录了追加一轮的确认文字，但该记录来自同一份由实施方维护的计划，当前独立审计环境无法核实其原始用户授权。跨项目查询用户日志的操作因超出只读代码审计范围而被拒绝。

请提供可独立核验的原始授权记录，或由最终用户直接确认追加这一轮实施审计。在该门禁核实前，不能签发正式 `APPROVE` 或进入提交推送阶段。

### Implementation 4 authorization reconsideration / R3 / ses_d90405897ffe4eXFRveFfzcSPl

## Blocking findings

No blocking findings.

本次复议确认，R3 的六项技术阻断均已解决。

## Non-blocking findings

无新增发现。

## Follow-up

保留原有 `PRAGMA optimize` 频率和限定 Session 计数成本的后续观察事项。

## Rejected speculation

不要求重复用户确认，不要求查询其他会话、跨项目日志或业务数据库，也不要求增加新的身份验证机制。

## Requirement and traceability coverage

已重新核对以下证据：

- 当前 R3 计划与上一轮审计版本完全一致。
- 五个代码文件的全部 68 个 diff hunk 与上一轮完全一致。
- `git diff --check` 返回 0。
- `docs/plans/cold-maintenance-throughput.md:958` 记录的授权文字与本次转交的文字一致。
- `packages/opencode/src/tool/question.ts:25–41` 证实转交文字符合 `question` 工具的输出格式。

授权复议不增加审计轮次。但格式一致只能确认文本符合工具输出格式，无法独立确认这段转交内容确实来自最终用户的实际工具交互。

## Primary-path and fallback verdict

维持技术通过结论。未发现新增替代成功路径、职责越界或错误吞没。

## Code quality verdict

维持源码通过结论。生产代码增删合计 240 行，最后的 ETA 修复符合 R3。

## Release verdict

**BLOCK — 同轮复议最终结论，仅保留审计授权门禁。**

依据 `.opencode/policy/first-principles-engineering.md:67,438,591–599`，实施方转交的会话文本不能独立构成突破审计轮次上限的授权证据。`docs/guides/workflow.md:60–67` 允许同轮复议，但未改变这一证据规则。

技术阻断已经全部解除。当前剩余限制是独立审计环境无法核验追加轮次的授权来源，不涉及进一步生产代码修改。

### R3 用户直接放行（本次特批）

原始交互："审计员已完成第四轮全范围审查，结论为 No blocking findings，但无法在子会话独立核验主会话的授权，复议后仍未签发 APPROVE。是否由你直接裁定本次 R3 的最终放行，允许以技术结论替代缺失的 APPROVE？" = "用户直接放行"。

选项说明：保留原始 BLOCK，另记用户特批 verified；只提交本次 6 个文件，推送一次触发 Preflight，通过即停止。

本次 verified 的依据为上述用户裁定及第四轮技术结论。独立审计的轮次授权异议保留原文，没有签发正式 APPROVE。
