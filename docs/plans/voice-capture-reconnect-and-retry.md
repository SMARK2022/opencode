# Canonical Implementation Plan: 默认麦克风续录与原音频重试

> Status: verified
>
> Revision: R4
>
> Approved revision: R4
>
> Audit mode: full-scope
>
> Requirement source: 当前会话语音需求及 GOAL generation 1（§1）
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-17

唯一实施依据。原始需求实施前固定 HEAD：b8eeb4eaad3ac87e63dceea0be89aba30f5292cd。以下始终描述该基线至目标的完整差异。

## 1. Verbatim Requirement

> 当天这个逻辑需要你去看一下。有的时候用户可能是使用耳机去进行这个输入的，然后他有的时候可能把耳机合进去了，然后他又开始说话。但是在这个过程中，他在这中间他不报错，一说完用户已经按对应的 Alt 加 V 去结束这个录音，他就直接写了一个报错。所以这个逻辑就很奇怪。按照我的理解，我们当前采集的应该是音频，就是系统输入。它不应该说采到一半，啊还能采，然后最后又报错。这个到底你看这个情况到底怎么回事，read only。必要的话你也可以看一下WSL以及当前Windows系统下的一个响应，结合这些底层的API去看一下相应的情况。我的一个向的需求就是说，尽量避免这种不必要的报错。就是用户既然都已经说了，说了很长时间了，你说到最后给用户报个错，那不是很奇怪吗？那按理来讲，他录音的时候，按理来讲，他录到一半，假设说用户即便真的把耳机放进去了，那我们本身 Windows 上应该去调用的是默认输入，而不应该调用具体的设备吧。然后这样的话，他不就到时候能够根据系统的切换自动去切换吗？当然如果有的时候这个调系统麻烦的话，那你也可以让它去自动去进行一个切换吧。还是说怎么样呢？你看一下。

> 不是这样的，不是这样的，不是在短暂时间内我关闭。对，你说这个地方确实有问题，所以这个地方应该怎么调整？需要修改哪个文件，还是哪几个文件？然后同时要注意一点，当前这个录音机制确实很麻烦，很烦人。就是用户有的时候说完之后，OK，他去请求，请求如果请求三次失败，他就直接去 drop 掉了。按照我的理解，它不是本身应该有一些什么复用机制还是怎么怎么样。你看你看，就我觉得当前这个直接 drop 掉就会很烦人。

> 但交互上这个显示的会有点麻烦，就是你显示的是，这个东西会显示得感觉过长。短一点也可以，但是重试和放弃应该怎么去弄呢。是，诶，我想到一个东西，我们是不是有一个 ask 卡片，或者说那个 question 卡片，那卡片能直接去复用吗？当然，如果那个东西如果过度麻烦的话，你也可以看一下到底应该去怎么样去调整。

> OK，那确实可以。就是重试过程中恢复原来的显示，对这个逻辑我觉得是没有问题的。然后你看一下这个东西，再结合我们之前如上的那个，就耳机断开这一块应该做的调整。你没有说清楚，耳机就是，或者说这个麦克风断连什么这些东西，应该自动重连，这些逻辑应该怎么去做调整。

> 保留已有录音，持续尝试重连。我觉得这块不应该做这样，这样本身是一个降级的状态，而且用户他也不知道这个麦克风有问题。所以这个时候应当你看一看能不能去直接去结束一下，结束并且去进行一下录制。就是所有麦克风均不可用的情况下就结束录制，并且去进行一下那转录。我不建议你说再加一个什么 reconnecting，这东西不太好。哦，也行也行也行，我允许，你算了，没事，当我什么都没说，我允许你 reconnecting这个逻辑。然后需要调整的就这么几个，就是关于这个 voice 这几个内容。然后同时在这个转录失败的时候这个重试，而且这个重试按理来讲，就比如说重试一次，重试一次，它应该是个循环逻辑，就是重复的时候，就是它重试的时候，应该把这个对应的这个内容去再跳到开头，而且没有任何影响地跳到开头。这样的话，用户甚至可以无限次重试。当然无限次这个东西你不需要去进行断言。我希望你整体的逻辑实现的不要过度修改，保持整体的修改风格精巧、干净即可。然后同时旧的一些可能存在的一些过时，或者说旧的一些逻辑，那你可以进行精准的一个替换，或者说精准的一个移除，同时降低你不必要的一个 hunk 数的修改，或者说接口的一个过度调整。

> 你想录录，没人管你，我又没说话，而且又不会涉嫌造成它存在我电脑上。

> 另一个终端把等待超过24小时的录音当作残留删除，没有问题的，请注意，没有问题的。

> 本身超过二十四小时的录音就可以去清理。

> 不要去过分引入用户没有提及的一些这种边界情况。

来源：用户在首轮审计后追加。接受超过 24 小时被其他终端清理，原文件名、扫描和过期规则不变。

终态：verified-implementation-and-commit。最初只读调查已由上述 GOAL 授权在方案批准后实施、验证、审计、定向提交。用户末句允许真实录音短测；不留真实声音，不向外提交。

R1 录制期间跟随默认输入并自动恢复，接受 Reconnecting，撤回无设备时自动停止的建议。R2 按停保留已有内容，回到正常转写。R3 失败后用户可反复从同一份 WAV 开头提交。R4 三入口按会话确认的短行 Retry / Discard，重试原样显示转写中。R5 仅修改必要 voice 路径及其验证，保持原成功、取消、清理和交互契约。

## 2. Explicit Non-Goals

不改设备选择策略、原生依赖、编译入口、认证/后端重试、上传协议、快捷键配置或权限/问答业务。不存跨会话历史；不重放已取消的录音，不合成断流期间声音。首次就无法启动仍及时报错。

## 3. Repository Context

|来源|约束|
|---|---|
|根 AGENTS.md、CONTEXT.md、docs/adr/README.md、ADR 0001|仅 TUI 本地输入，未进入会话历史；ADR 为 triage，无语音规则。包内测试与 bun typecheck，不改生成代码。docs、packages/tui 无更近指令。|
|.opencode/policy/first-principles-engineering.md、templates/canonical-plan.md|单路径、全量相对固定基线、分片行为测试与两次独立门禁。|
|packages/tui/package.json、bunfig.toml|Solid preload，Bun Worker；prompt-voice-input 有包导出，保留调用兼容。|

## 4. Files and Evidence Read

后文文件均相对 packages/tui，除标出完整路径者。行号为基线。

|证据|用途|分类|
|---|---|---|
|src/prompt-voice-recorder-worker.ts:34-76 (W)，src/prompt-voice-recorder.ts:16-150,237-250,306-341 (R)|读帧、单 owner、等待、WAV、错误、24h crash cleanup|observed|
|src/prompt-voice-input.ts:9-178 (C)|上传 bytes、120s、代次、生命周期、格式化|observed|
|src/component/prompt/index.tsx:385-410,1068-1089,1122,1772，src/ui/dialog-prompt.tsx:42-125,188，src/routes/session/question.tsx:42-91,194-246,501,556|三处录音入口、提交保护、失焦/退出、单行显示|reachable|
|src/keymap.tsx、config/keybind.ts:161,374、config/index.tsx:111、ui/dialog.tsx:105,150、routes/session/permission.tsx:528-713、component/dialog-retry-action.tsx、routes/session/index.tsx:1980|目标与优先级；权限选择样式可用，整卡含业务或替换弹窗|observed|
|packages/{cli,opencode}/script/build.ts，src/prompt-voice-assets.ts，@picovoice/pvrecorder-node 1.2.9 src/pv_recorder{,_status_t}.ts，Picovoice/pvrecorder@1f443437 project/src/pv_recorder.c:59,100,182,221 和 include/pv_recorder.h:36|两套编译独立 Worker；默认 -1。read 3/7，设备初始化/启动失败可映射 4/8；参数、内存错误分开|contracted|
|packages/core/src/voice.ts:76,216，packages/server/src/handlers/tui.ts，packages/opencode/src/server/routes/instance/httpapi/handlers/tui.ts，packages/opencode/test/server/tui-control-voice.test.ts:355,909|每次完整请求，后端独立副本 finally 清理，调用 API 兼容|reachable|
|§15 五个测试文件，test/keymap.test.tsx、test/fixture/tui-sdk.ts|原生隔离、取消、成功、超时、提交和渲染验证接口|observed|
|§18 临时脚本、Windows 默认设备短测|复现及机制实验|observed|
|.husky/commit-msg，script/guard/{gate,check,shape,syntax,size}.ts，实际 hook 日志|提交禁止同步等待、过深/复杂分支、过长新增行、空 catch、测试 sleep、lint 违规|observed|
|src/context/sync.tsx:886-893,1533，src/app.tsx keyed Session，Question:161,392|问题首项和 tab 可在挂载期变化|reachable|

## 5. Current Behavior

三个本地输入框 → 已配 toggle（默认 Alt+V/macOS F8）→ C.startRecorder → R → W 独占同步 init/start/read → R 按序累计 512 样本的 16kHz mono PCM → toggle stop 等原子位/terminal → WAV → C.submitVoice → 当前 SDK → daemon → 回填。退出/取消由 generation 隔离；daemon 同轮最多三段路径，无法保有 TUI 文件。

## 6. Supported Input Domain and Reachability

|输入|生产者|上游保证|路径|owner|分类|
|---|---|---|---|---|---|
|已启动后 read 3/7；重开阶段临时无设备|注入默认输入失效，native status number|仅成功提供可接收帧；无自动恢复成功保证|W → R → C|W|observed|
|暂停中停止、取消、再断、停止与读取同时返回|用户/卸载，SharedArrayBuffer|启动后有句柄；同步读只能返回后观察 stop|C → R → W|各自生命周期|reachable|
|首次 init/start 失败，其他致命读错，写失败|native、磁盘|无可提交文件|W/R → C|W/R|contracted|
|失败/超时、之后成功或再失败，静音空响应|SDK HTTP、AbortSignal、已解析字符串|每次文件从头读取；网络失败不改本地文件|submitVoice → C|C|observed|
|按键、点击、退出、重入|三处 textarea 与真实 keymap|Question 有编辑模式，Dialog 本身已是弹窗|局部视图 → C|UI/C|reachable|
|问题请求/答案标签变更|同步列表/用户选择|editing 可保持 true|Question → C|Question|reachable|
|超过 24h 的录音|其他 TUI 首次录音|可按原规则清理|R cleanup|R|contracted|

## 7. Required Invariants

|ID|行为|证据|原测试|
|---|---|---|---|
|I1|同轮自动重新打开当前默认设备，等待可见、时钟排除缺口，首帧才恢复|R1|native reads、compact，仅正常路径|
|I2|续录有序；停止优先；有帧提交、无音频不发空文件；主动取消不提交|R1/2/5|atomic stop、WAV、delayed stop|
|I3|每个句柄按取得阶段单独释放；真实故障不伪造成功|R5|failure cleanup、terminalError 8|
|I4|成功写完的 WAV 在请求失败后仍可从头提交；每轮独立取消和预算，最终只交付本轮有效文字|R3/5|timeout、host config、silence、late cleanup，旧失败删除预期须替换|
|I5|单行可操作、无串键；放弃/退出清理，Esc 收起不丢；三入口一致|R4/5|三处渲染与提交测试，缺失败态|
|I6|保留录音不得跨问题提交|I4/I5、问题切换|原无待选状态|

## 8. First Divergence and Root Cause

|ID|第一处偏离及传播|owner|证明|
|---|---|---|---|
|I1-3|硬件失效来自外部。W:55 把所有 read 错误变成终态，且先于 stop 检查；R:54 仅存错误，C 仍计时；R:100 抛错跳过 WAV|W 设备生命周期，R 接收，C 状态|§18 两次 RED：已收 32 帧，仍 recording，停止零提交|
|I4-5|C:120-131 混合停止与转写错误，无条件 abort 删除已完成的文件，回 idle；下一键录新音|C 文件所有权|§18 502 一次即 saved=false；基线测试显式断言删除|
|I6|原来失败即删；引入待重试后仅靠 editing=false 无法区分已换问题|Question|§6|

## 9. Responsibility and Seam

|关注点|owner|接口承诺|归属|其他模块为何不做|
|---|---|---|---|---|
|单轮多次设备打开|W|started 一次，中间重连通知和 frame，终态一次|唯一 native owner|UI 无 native handle|
|接收顺序、保存|R|stop 固化 WAV；abort 删除|持有 frames/control|W 不拥有文件|
|等待、重试与释放|C|toggle/abort、状态、用户 retry|持有代次与提交权|server 副本请求后清除|
|选择与收起|共享 VoiceRetry 及各 footer|只操作当前输入|局部焦点与渲染|C 不依赖 Solid|

## 10. Single Approved Primary-Path Design

1. W 保留同一 Worker 和 require，每轮设备尝试均 init(-1)/start/read，内部 try/finally 区分只 delete 与 stop+delete，沿用清理不覆盖主错。初次启动失败原错；started 只发一次。每次原生调用后及时检查 stop，尤其 read 返回后先判停止，停止后不重开、不发尾帧。read 3/7 发布一次 reconnecting；断流后遇到设备不可用的 init/start 4/8 继续，同类设备中断仍等待；其他错误原路径失败。立即重开一次，其后 250/500/1000/2000ms 封顶持续尝试，用已有 stop 位 Atomics.waitAsync，R store 后 notify；仅首个恢复帧重置退避，静音帧照收。无健康轮询、无并行采集。
2. R 收到 reconnecting 与之后第一帧通知 C（startRecorder 增加可选重连回调，保留零参调用）。C 在本代 starting/recording/reconnecting 记录切换，启动临界通知不能丢；停止/取消后忽略迟到通知。等待显示 Reconnecting... 和原停止键；恢复用已接收的时长校正 startedAt，沿用时钟和 Rec。停止始终走原 terminal 和单 WAV；等待时只提交已收帧，无帧报告无音频。写完释放 frames 避免等待时双持；保留失败/取消清理和 crash 过期策略。
3. C 把成功 stop 与提交分开，首轮与显式 retry() 唯一同一路径：每次新 AbortController + 120s 信号，进入 transcribing，submitVoice 重新从第一个字节读同一路径并走完整 daemon 请求。仅仍属本代且提交失败（含超时）保留原句柄，清除本次请求引用，原错误提示及 retry 状态；重试失败再次进入同一选择，无次数/递归/自动发送。成功（含空文）清理；保存失败和插入异常按原错误清理。retry 只在待选有效，重复触发不并发。停止/上传中取消不抢删，由原异步调用对原句柄清理；本代检查保护后继。录音/重连/待选时 abort 直接清理，取消转写不进入失败态。保持现有卸载、退出编辑、启动迟到清理。
4. 独立小型 VoiceRetry 复用权限行配色与交互，局部选中默认 Retry；不复用包含权限命令、服务端回复或 dialog.replace 的整卡。三个入口在本来的状态行显示 Failed / Retry / Discard，优先为操作让宽，非失败沿用原显示。仅当前目标生效的高优先级 useBindings（高于 Dialog priority 1），左右切换、回车确认、鼠标直接点，Discard 调 abort。Esc 收起为带用户快捷键的选项提示，toggle 重新展开，保留原文件与提交保护；收起不继续占用选择键。重试立即回 Transcribing...；每次失败重新默认 Retry。无新配置/服务端 Question 请求。结合原 target、禁用、显示与编辑条件，防止焦点外消费或串到提交/退出。
5. 原地扩展 Question 退出编辑的 on 依赖到请求 sessionID、id、答案 tab；仅这些值实际变化（同身份刷新继续）视作原语音输入目标销毁，沿用 abort，避免包括首轮失败迟到在内的旧内容进入新目标重试。无需新代次机制，不改答案数据、其他问答行为或全局路由。

6. 满足 guard：W 拆分一次打开与释放、同步读取、调度；异步等待结束且未停止才发起下一次，单条延续，不积累嵌套 Promise 链。C 按保存、请求和收尾职责拆分过深决策。清理异常保持 best-effort 不覆盖原错误，停止/释放共用简短无音频无路径告警，C 可借既有错误通道报告清理失败。UI 复用目标可用条件和快捷键的局部访问器，失败选择行用原输入焦点，折叠时按现有绑定恢复；正常提示与选择互斥，避免重复条件。测试以真实 render 和有界条件等待替换新增固定 sleep，统一返回约定，不解绑定方法。均不改可见成功行为、上传路径与文件清理规则。

## 11. Secondary and Replacement Path Inventory

|路径|时态|分类|成功|占比估计|处理|
|---|---|---|---|---|---|
|默认设备同轮重新打开及停止现有帧|拟|primary-contract branch|显式停止才保存|约 1/2|R1/2|
|显式再提交同一 WAV、选择与取消|拟|primary-contract branch|实收结果才交付|约 1/2|R3/4|
|compiled/source、既有 daemon 选择及取消|已有|existing compatibility|原行为|新增 0|保留|
|捕获后伪成功、换库、自动重发或第二份缓存|拒绝|forbidden fallback|无|0|不做|

新替代成功路径 0。清理异常只告警（diagnostic，无成功值，预计两处/约 40 决策，约 5%）。

## 12. Workaround Deletion and Replacement

|旧逻辑|原因|替换|位置|
|---|---|---|---|
|可恢复读错一律终止|假定一轮一个设备|同轮重开|W|
|所有失败 finally 都删|清理隐私录音|仅待重试保留，其他路径仍清理|C 与不再适用的旧预期/注释|

## 13. Forward Traceability

|需求|路径|文件|验证|
|---|---|---|---|
|R1/I1/I3|read → 重开 → 首帧|W/R/C|T1/2、原失败清理、probe resume|
|R2/I2|stop/abort → 终态 → WAV|W/R/C|T1/2、probe wait、真实竞态回归|
|R3/I4|提交 → retry → 同一路径|C/R|T3、probe submit、120s|
|R4/I5|键鼠 → 选择 → 提交/释放|VoiceRetry、三入口、C|T4-6|
|R5/I2-5|generation、清理、原键位与成功|以上|包回归、类型与 diff|
|R3/4/I6|目标退出|Question|T6 目标切换|

## 14. Reverse Traceability

|概念|ID|证据|为何原逻辑不足|
|---|---|---|---|
|单 Worker 设备循环、状态码分流、可唤醒有界退避|I1-3|native status 3/7 及重开失败|一次性资源在第一次失败就销毁，普通 sleep 阻塞 stop|
|阶段消息、回调与时长校正|I1|终态之前只有 frame|无等待反馈，墙钟含断流|
|无帧错误、清空已编码 PCM|I2/4|首次 read 可失败，录音句柄将跨失败持有|空 WAV 没有音频，保留原帧无益|
|请求与文件分开、retry 和收起/展开|I4/5|502 与 Esc|原 finally 无所有权区分，idle 不能恢复|
|三处共享局部选择行、按键优先级|I5|三种 textarea、Dialog priority 1、Question ESC|原 formatter 仅文本，整卡带外部行为|
|问题身份与 tab 变化清理|I6|§4、§6|仅 editing 退出无法覆盖目标变化|
|设备尝试/读帧拆分、异步退避、提交收尾拆分、共享可用条件、清理告警|I1-5/R5|§18 提交失败|同步 wait、空 catch 和重复/深分支被实际门禁拒绝|

## 15. File-Level Change Plan

|文件|动作|职责|估计净行|
|---|---|---|---|
|src/prompt-voice-recorder-worker.ts|改|设备循环和资源|+25|
|src/prompt-voice-recorder.ts|改|事件、stop、PCM|+17|
|src/prompt-voice-input.ts|改|恢复状态、同一提交入口、选择/清理|+40|
|src/component/voice-retry.tsx|增|单行选择与目标键鼠|+55|
|src/component/prompt/index.tsx、src/ui/dialog-prompt.tsx、src/routes/session/question.tsx|改|嵌入原栏|各 +6|
|test/prompt/prompt-voice-recorder.test.ts、test/prompt/prompt-voice-input.test.ts|改|T1-3|约 +125|
|test/cli/cmd/tui/prompt-submit-transport.test.tsx、test/cli/tui/dialog-prompt.test.tsx、test/routes/session/question.test.tsx|改|T4-6|约 +115|
|本文|增|唯一计划与证据|约 230|

## 16. TDD Behavior Slices

沿用户已确认的设备、提交、三个输入入口行为；每片先 RED 再实现。用已有外部 native、HTTP 与渲染夹具，不新增源码匹配或内部调用计数。新增断言只检出基线缺陷；原取消、清理、超时等断言按新保留时点调整，仍检查最终清理。

|序|RED 行为/接口|基线失败|最小 GREEN|保护|
|---|---|---|---|---|
|T1|真实 Worker 注入前后不同 PCM、断流、失败重开，停止竞争与等待终止|只出 error|W 循环|首段/新帧与 stop 分界|
|T2|R/C 对外事件、WAV 与时钟，等待中停止含无帧|无等待状态/不能保存|R 回调、C 暂停恢复、停止|不吞致命错误、取消不上传|
|T3|C + submitVoice 请求失败两次后完整提交及显式放弃、超时|文件已删除|同一提交入口，失败保留|新预算、退避无关、迟到请求隔离|
|T4|窄 Prompt 键盘重试、再失败选择放弃|无选择|共享行和主入口|不提交草稿，回原转写态|
|T5|DialogPrompt 失败后 Esc/恢复与选择|无选择|弹窗入口|保留草稿，不关外层|
|T6|Question 编辑中点选或按键重试、同身份刷新后可重试、真正变更请求/答案目标释放|无选择|问答入口|不误答/拒绝，键鼠均覆盖|

## 17. Comments

中文仅解释 native 状态码与 stop 先后、必要时文件清理归属。清除改动处不再成立的旧注释，不写历史。

## 18. Verification

以下命令在 packages/tui；实际授权的麦克风仅内存采样。Windows Bun 1.4.4。隔离探针 D:/Temp/opencode/voice-20261217-{probe.ts,mic.cjs} 用真实 Worker、controller、临时 WAV 与 submitVoice，仅注入 native、HTTP，事件门等待首个重连/终态，捕获首尾样本与提交字节，清理自己的临时目录。

|命令|目录|预期或已观察|
|---|---|---|
|bun --no-install D:/Temp/opencode/voice-20261217-probe.ts；另以 $env:STATUS='7' 运行|同上|基线两次 exit 1：32 帧后 read=3/7 都 started→error，UI 仍 recording，按停无提交；502 后 saved=false。目标 resume 123→456、wait 123→123、submit 两次 502 后完整相同字节成功，释放文件|
|bun --no-install -e 内存探针（init(512,-1,250)→start→8 read→stop→delete，重复）|同上|实际默认设备两轮各 8 帧、stop=0，帧清零；未模拟物理蓝牙拔插|
|bun --no-install -e Worker Atomics.wait/store/notify；createTestRenderer + focused textarea priority 2 与 priority 1/全局层|同上|唤醒 ok 1；依次 retry:return,left,right,escape，卸载后 submit:return。按键使用 ANSI 箭头/pressArrow，非普通 LEFT 字符|
|bun test test/prompt/prompt-voice-recorder.test.ts test/cli/cmd/tui/prompt-submit-transport.test.tsx test/cli/tui/dialog-prompt.test.tsx test/routes/session/question.test.tsx --only-failures --timeout 30000|同上|基线 39 pass；各片先跑对应文件 -t 场景名|
|bun test test/prompt/prompt-voice-recorder.test.ts test/prompt/prompt-voice-input.test.ts test/cli/cmd/tui/prompt-submit-transport.test.tsx test/cli/tui/dialog-prompt.test.tsx test/routes/session/question.test.tsx test/keymap.test.tsx --only-failures --timeout 30000|同上|含真实 120s、原编译/键盘回归|
|bun typecheck；bun run test|同上|基线 typecheck 通过；实施后验证类型与包回归|
|git diff --check；git status --short|仓库根|检查改动与提交隔离|
|bun script/guard/check.ts . --files <§15 十二个 ts/tsx 路径逗号分隔>，正常 git commit --only|根|第一次提交被 hook 拒绝：added-line-length、cc/depth、consistent-return、unbound-method、swallow、sync-blocking、test-sleep，共 23 项。保留正常门禁并修复。|
|bun --no-install -e Worker 异步等待实验|packages/tui|Bun 1.4.4 waitAsync 在 notify 后 ok，独立 150ms timed-out，立即和延迟连续三次正常唤回。|

## 19. Diff Budget

|指标|估计|原因|
|---|---|---|
|增/改/删|2/11/0|共享行、本文；6 生产、5 测试|
|生产|净约 +155 至 +215|两段生命周期、三入口及满足 guard 的分工|
|测试|净 +240|真实行为|
|生成|0|无协议变化|

## 20. Real Risks and Open Decisions

终态只能在原生同步调用返回后观察停止；notify 只唤醒退避。不同代请求清理须隔离。保留限当前编辑生命周期且受原 24h 规则约束（用户明确接受），非永久存储。

### Open Decisions Requiring the User

无。以最后允许重连为准。

### Follow-up

|问题|证据|基线|轮次|
|---|---|---|---|
|物理蓝牙切换时长|需真人控制设备|无真实断连回放|计划|
|既有首次录音阶段切换问题后的非语音表单状态|QuestionPrompt|不独立调整表单或答案；仅统一语音 owner 失效|plan 1|

### Rejected Speculation

不以安静判定失联；无设备主动轮询、独立重发后端、跨进程队列或新权限需求。

## 21. Audit Contract

独立审计按 policy 每轮从固定基线核对原需求、全部差异与直接行为，复审遵循 Re-audit Rounds；所有阻断需有证据，遗漏、越界、替代路径、质量或回归不满足即 BLOCK。计划上限 6，实施 3；仅准确版本 No blocking findings + APPROVE 可放行。

## 22. Revision Delta and Plan Audit Record

|版本|变更章节|处理|增删|
|---|---|---|---|
|R2|§4,6-8,10,13-16,18,20|B-01 问题目标失效沿用 abort；B-02 活跃进程过期保护；N-01 注明注入|I6，原两文件，无新业务状态|
|R3|§1,4,6-8,10,13-16,18,20|按用户追加撤销未送审 R2 对 B-02 的处理，保留 B-01|删除 PID、文件命名、扫描保护及其验证，I6 仅限问题身份|
|R4|§4,10,11,14,16,18,19|提交钩子阻止 R3：拆分、非阻塞等待、收尾告警，修正 UI 与测试写法；纳入已验证 B-01 同身份刷新|保留原 13 文件全部职责，无新接口或业务状态；复用原 T1-T6 验证，追加真实 guard。|

|轮|版本|全范围|阻断|非阻断|结论|引用|
|---|---|---|---|---|---|---|

|1|R1|yes|B-01、B-02|N-01、Follow-up 见原文|BLOCK|ses_d7f7e7516ffeI75611Or240mV5|

### plan 1 (R1, ses_d7f7e7516ffeI75611Or240mV5)

## Blocking findings

### B-01 待重试录音可能跨 Question 回填到另一个问题

- Violated invariant: I4、I5。待重试录音应归属原来的输入目标，退出该目标时释放。
- Evidence class: reachable
- Producer and execution path: Question A 的自定义回答转录失败，保留 WAV。此时用户切换问题标签，或另一个客户端回答了 A，当前列表首项变为 B。`QuestionPrompt` 仍可保持挂载和 `editing=true`，原 controller 的代次没有变化。此时选择 Retry 会重新上传 A 的录音，并将结果插入 B 的输入框。
- Source evidence: `packages/tui/src/routes/session/question.tsx:54-91,161-164,392-395,500-523`；`packages/tui/src/routes/session/index.tsx:1980-1983`；`packages/tui/src/context/sync.tsx:886-893,1533-1536`。`packages/tui/test/cli/cmd/tui/sync.test.tsx:516-539` 已证明同一页面可以同时持有多个待回答请求。
- Canonical-plan evidence: §7 I4/I5、§10 第 3、4 项、§16 T6。方案沿用卸载和 `editing=false` 清理，未覆盖输入目标变化但组件继续挂载的路径。
- Responsibility owner: `QuestionPrompt` 的语音输入生命周期。
- Concrete behavioral consequence: 已失败的录音可以在另一个问题下重新上传并回填，用户可能将原问题的口述内容作为另一问题的答案提交。
- Pre-R1 baseline behavior on the same path: 转录失败后立即删除 WAV 并回到 idle，不存在失败录音跨目标重新提交的路径。既有录音进行中切换目标的问题不属于本项阻断范围。
- Round basis (later rounds): 首轮审计。
- Minimal correction direction: 将待重试录音限定在原 Question 请求及回答目标的生命周期内，复用现有取消与释放路径，并将目标切换纳入 T6 的行为验证。

### B-02 现有残留清理会删除仍在等待重试的唯一录音

- Violated invariant: I4。用户仍处于待重试状态时，原录音必须能够重新提交。
- Evidence class: reachable
- Producer and execution path: TUI A 转录失败后保留原 WAV，持续等待或反复重试；读取文件不会刷新其修改时间。超过 24 小时后，同一用户的 TUI B 首次开始录音，扫描共享临时目录并删除符合文件名前缀和时间条件的 WAV。A 仍显示 Retry，下一次提交读取该文件时失败。
- Source evidence: `packages/core/src/global.ts:10-15,17-31`；`packages/tui/src/prompt-voice-recorder.ts:31-44,237-254`；`packages/tui/src/prompt-voice-input.ts:9-20`；`packages/tui/test/prompt/prompt-voice-recorder.test.ts:160-181`。
- Canonical-plan evidence: §7 I4、§10 第 2、3 项、§20。方案明确保留现有过期清理策略，同时将同一 WAV 作为待重试期间唯一的数据来源。
- Responsibility owner: `prompt-voice-recorder.ts` 的临时录音所有权与残留回收边界。
- Concrete behavioral consequence: 另一个正常启动录音的 TUI 可以删除用户尚未放弃的录音；即使网络已经恢复，重试也无法恢复原始内容。
- Pre-R1 baseline behavior on the same path: 失败后立即删除，原有清理策略仅需覆盖短期使用和崩溃残留。R1 新增了无等待时限的活跃文件所有权，使旧回收条件可以命中正常使用中的录音。
- Round basis (later rounds): 首轮审计。
- Minimal correction direction: 让重试所依赖的唯一音频与残留回收的所有权一致，保证活跃录音不会被误收；保留崩溃残留清理，并验证经过过期扫描后仍能从头提交原音频。

## Non-blocking findings

- **N-01**：§6 将设备断流列为 `observed`，建议区分注入状态码的实际复现与真实物理断连。§18 已明确实验范围，属于记录精度修正。

## Follow-up

- 真实蓝牙耳机入盒、Windows 切换默认输入的恢复延迟仍需物理设备配合验证。现有隔离探针能够验证应用对原生状态码的处理，无法测量具体驱动的恢复时间。
- 原有 Question 在录音或首次转录尚未结束时切换输入目标的行为，超出 B-01 所限定的新增失败重试路径，不要求借本次改动扩展修复。

## Rejected speculation

- 静音帧不足以证明麦克风断连，不要求新增静音检测、设备列表轮询或第二套采集后端。
- 不要求固定次数的自动重发、跨进程恢复队列或永久录音存储。
- 不要求复用完整 Question/Permission 卡片。其业务提交和弹窗生命周期与本地语音重试不一致。

## Requirement and traceability coverage

已按固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd` 完成 R1 全范围方案审计。

| 需求 | 结论 |
|---|---|
| 默认输入断连后自动恢复 | 覆盖。原生 `-1` 设备选择及 read 3/7、重新初始化 4/8 的分流有源码依据。 |
| 保留断流前后音频，停止与取消保持原语义 | 覆盖。Worker、主线程帧序与 WAV 的职责划分正确。 |
| 转录失败后重复提交同一音频 | 主路径覆盖，活跃文件回收存在 B-02。 |
| 短行 Retry/Discard，重试恢复 Transcribing | 三处入口均已规划，Question 输入目标变化存在 B-01。 |
| 修改克制、兼容原行为 | 设备循环、共享选择行、独立请求预算及取消机制均有直接依据。 |

T1–T6 均对应基线缺失能力或实际缺陷。现有 `voice-20261217-probe.ts` 与 `voice-20261217-mic.cjs` 的实际内容覆盖断流、等待停止和同字节重复提交；上述两项所有权问题尚未进入验证路径。

## Primary-path and fallback verdict

采集与提交的第一处错误定位正确：Worker 将可恢复读错终止，controller 在提交失败后无条件删除 WAV。方案直接修改两个责任模块，保留唯一采集与提交路径。显式 Retry 属于用户要求的重新执行，不构成备用成功路径。

两项阻断均应在现有所有权边界解决，无需引入另一套采集、转录或恢复机制。

## Release verdict

**BLOCK — R1，full-scope plan audit。**

阻断项：**B-01、B-02**。当前 revision 不允许实施。修订同一 canonical plan 后，需要按完整原始需求重新审计。

|2|R3|yes|No blocking findings|N-01（已修正）、Follow-up 见原文|APPROVE|ses_d7f787f02ffepSHJiwQHRw0au3|

### plan 2 (R3, ses_d7f787f02ffepSHJiwQHRw0au3)

## Blocking findings

No blocking findings.

## Non-blocking findings

- **N-01（已修正）**：R3 §6、§18 已区分注入原生错误码的断流复现与真实 Windows 默认麦克风短测，实验结论与验证范围一致。
- 本轮没有新增非阻断项。

## Follow-up

- 真实蓝牙耳机入盒后，Windows 切换默认输入设备的恢复延迟仍需物理设备配合验证。当前隔离实验覆盖应用收到原生断流状态后的行为。
- Question 原有的非语音表单状态切换问题维持原范围，独立于本次语音生命周期调整。

## Rejected speculation

- 用户明确接受超过 24 小时的录音由其他终端清理。无需引入 PID、活跃文件保护、新文件命名或额外扫描机制。
- 静音帧不足以判定设备断连，无需增加静音检测、设备轮询或第二套采集实现。
- 无需引入跨进程重试队列、永久存储或新的后端自动重试策略。

## Requirement and traceability coverage

已按固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd` 完成 R3 全范围方案复审。

| 需求 | 审计结论 |
|---|---|
| 默认麦克风断连自动恢复 | 覆盖。现有 Worker 使用默认设备 `-1`，原生 read 3/7 与重开阶段 4/8 的处理有源码依据。T1、T2 覆盖断流与恢复。 |
| 保留已录音频，停止时正常转录 | 覆盖。Worker 保持帧序和停止边界，Recorder 保持单份 WAV，等待阶段允许停止或取消。 |
| 转录失败后重复提交原录音 | 覆盖。每轮重新读取同一 WAV，独立请求预算和取消信号。T3 覆盖连续失败、完整重新提交及最终释放。 |
| 简短 Retry / Discard 交互 | 覆盖。三个真实输入入口均有行为验证，重试恢复原转写显示，保留提交保护。 |
| 控制改动范围 | 覆盖。复用现有 Worker、controller、SDK、快捷键和清理机制，无新增后端协议或依赖。 |

**上一轮阻断项复核：**

- **B-01：已解决。** `packages/tui/src/routes/session/question.tsx:83-91,161-164,392-395` 和 `packages/tui/src/context/sync.tsx:886-893,1533-1536` 证明输入目标可以在组件保持挂载时变化。R3 §10 第 5 项将请求身份及答案标签纳入既有取消边界，T6 覆盖失败后的目标切换。该调整直接复用现有代次与释放机制，撤回会重新产生跨问题重试路径。
- **B-02：根据用户明确更新的需求撤销。** `packages/tui/src/prompt-voice-recorder.ts:237-254` 现有 24 小时清理规则符合用户授权。R3 已撤回未送审 R2 引入的额外保护设计及相应验证，保留基线策略即可。

已核对 T1–T6 与实际测试夹具，以及隔离探针 `voice-20261217-probe.ts`、`voice-20261217-mic.cjs`。各行为切片均能暴露固定基线中的原始缺陷或缺失能力。

## Primary-path and fallback verdict

采集错误的第一处分歧位于 `packages/tui/src/prompt-voice-recorder-worker.ts:55-58`，提交失败后丢失录音的第一处分歧位于 `packages/tui/src/prompt-voice-input.ts:120-131`。R3 均直接修复对应责任模块。

设备重开沿用同一原生采集实现，用户重试沿用同一完整提交入口。没有新增备用成功路径、伪造成功结果或重复后端策略。新增诊断旁路占比为 0%。

## Release verdict

**APPROVE — R3，full-scope plan audit。**

本次放行仅适用于 `docs/plans/voice-capture-reconnect-and-retry.md` 的准确 R3 版本。两项原阻断均已解除，可记录批准并进入实施阶段。

|3|R4|yes|No blocking findings|Follow-up 见原文|APPROVE|ses_d7f787f02ffepSHJiwQHRw0au3|

### plan 3 (R4, ses_d7f787f02ffepSHJiwQHRw0au3)

## Blocking findings

No blocking findings.

## Non-blocking findings

本轮无新增非阻断项。

## Follow-up

真实蓝牙耳机入盒后的 Windows 默认设备切换延迟仍待物理设备验证。现有实验覆盖默认设备实际采集、原生断流状态注入及恢复路径。

## Rejected speculation

- 用户明确接受超过 24 小时的录音清理，保留现有过期规则。
- 不增加静音检测、设备轮询、备用采集实现或跨进程重试队列。
- 提交门禁的修正无需扩展后端协议、用户配置或 Question 非语音业务。

## Requirement and traceability coverage

已按固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd` 完成 R4 全范围方案复审，核对原始需求、七个生产文件、五个测试文件、既有实现差异及 R4 Revision Delta。其间新增的 HEAD 提交未改变本任务涉及的生产和测试接口。

| 需求 | 审计结论 |
|---|---|
| 默认麦克风断连自动恢复 | 覆盖。保留默认设备 `-1`、read 3/7 和重开阶段 4/8 的处理，等待改用可唤醒的异步退避。 |
| 保留断流前后音频 | 覆盖。沿用单 Worker、按序 PCM、原子停止边界与单份 WAV，等待中仍可正常停止。 |
| 转录失败后重复从头提交 | 覆盖。保留同一 WAV，每次独立请求预算与取消信号，成功或放弃后清理。 |
| 简短 Retry / Discard 交互 | 覆盖。三个输入入口复用局部选择行，保留焦点、快捷键、提交保护与原转写显示。 |
| 输入目标隔离 | 覆盖。同身份刷新继续保留录音，实际更换请求或答案目标时释放。 |
| 修改克制与仓库质量门禁 | 覆盖。R4 拆分已有复杂决策，不增加业务状态、外部接口或依赖。 |

**R4 增量复核：**

- `.husky/commit-msg:3`、`script/guard/gate.ts:443-452`、`script/guard/syntax.ts:417-442,488-505` 和 `script/guard/shape.ts:47-90` 证实同步等待、空异常处理、测试固定等待及复杂度限制均有实际仓库依据。R4 对应调整具有明确必要性。
- `packages/tui/tsconfig.json:7`、`node_modules/typescript/lib/lib.es2024.sharedmemory.d.ts:30` 及方案 §18 的异步等待实验支持 `Atomics.waitAsync` 路线。原停止位与 `Atomics.notify` 继续承担停止边界。
- `packages/tui/src/routes/session/question.tsx:82-89` 与 `node_modules/solid-js/dist/solid.js:457-474` 支持按实际身份值判断变化。T6 同身份刷新后重新提交及真正换题释放的两条路径，均依赖固定基线缺失的录音保留能力。
- T1–T6 继续针对固定基线的缺陷与缺失能力。替换新增固定等待、调整返回约定及绑定方式，不需要削弱原行为断言。

R3 的实施验证与审计记录已明确标记为历史证据。R4 实施后仍须重新执行方案 §18 的验证及正常提交门禁。

## Primary-path and fallback verdict

采集与提交的第一处错误仍分别由 Worker 和 Controller 修复。异步退避只改变等待方式；设备打开、录音读取和完整提交均维持唯一权威路径。

清理告警属于诊断路径，必须保持原错误优先，不产生成功结果。方案预计约占新增决策面的 5%，符合预算。其实际占比及行为留待实现审计核实。

R4 的职责拆分符合仓库复杂度和提交门禁要求。撤回该增量会重新引入已确认的门禁冲突，无需增加其他恢复机制。

## Release verdict

**APPROVE — R4，full-scope plan audit，3/6。**

本次放行仅适用于 `docs/plans/voice-capture-reconnect-and-retry.md` 的准确 R4 版本。可原样记录批准，进入 R4 实施与验证阶段；R3 的实现批准不自动延续至新差异。

## 23. Implementation Evidence

### Actual Files and Diff

以下首次验证与实施复审为提交门禁拒绝前的 R3 记录，当前版本须重新验证和放行。

固定基线 §15 全清单：7 个生产文件含新增 VoiceRetry (+221/-106)，5 个测试 (+264/-13)，另加本文。原流程处替换，保留原数据格式、编译入口及 24h 策略。git diff 自检确认 R 文件尾随换行为补丁工具附带，未格式化外围逻辑。其它会话的 Session、codemode、文档等变更不属于本任务。

### Red-Green Test Evidence

packages/tui 内顺序执行，失败输出与更正：

|片|命令（同一条先失败再通过）|证据|
|---|---|---|
|T1|bun test test/prompt/prompt-voice-recorder.test.ts -t "read interruption\|late read error" --only-failures --timeout 30000|缺 202、stop 变 error，3 red → 3 pass；录音器 15 pass|
|T2|bun test test/prompt/prompt-voice-recorder.test.ts -t "keeps accepted audio" --only-failures --timeout 30000|等待仍 Recording 00:30，3 red → 3 pass；录音器 18 pass|
|T3|bun test test/prompt/prompt-voice-input.test.ts -t "retries from the beginning\|keeps the failed recording\|host config reaches" --only-failures --timeout 30000|502 删除、回 idle、提前 abort，3 red → 6 pass|
|T4|bun test test/cli/cmd/tui/prompt-submit-transport.test.tsx -t "offers one row" --only-failures --timeout 30000|原只有 spinner；补夹具 kv.json，仍缺 Discard；完成释放需等 Saving 消失，1 pass，主入口全 17 pass|
|T5|bun test test/cli/tui/dialog-prompt.test.tsx -t "keeps the draft while voice" --only-failures --timeout 30000|原显示 enter submit 和 spinner；收起、改键重开、回填 1 pass，弹窗全 9 pass|
|T6|bun test test/routes/session/question.test.tsx -t "keeps voice retry local" --only-failures --timeout 30000|两个入口动作缺 Retry；交互后实际鼠标重试通过，切换场景调整为直接输入新答案而非连续 ESC+数字，验证新请求和原文件删除，2 pass，问答全 5 pass|

### Verification Commands and Results

packages/tui：

- bun test test/prompt/prompt-voice-recorder.test.ts test/prompt/prompt-voice-input.test.ts test/cli/cmd/tui/prompt-submit-transport.test.tsx test/cli/tui/dialog-prompt.test.tsx test/routes/session/question.test.tsx test/keymap.test.tsx --only-failures --timeout 30000：84 pass，350 断言，130.78s。包含两路真实 120 秒超时保留到主动清理、Windows 编译上传、控制器、键位和渲染。
- bun run test：95 文件 780 pass / 2 skip / 0 fail，4093 断言，8 snapshots，180.90s；有 KV fixture ENOENT 输出，exit 0。
- bun typecheck：通过；中途并发修改的 session-message-render.test.tsx:104 出现 TS2769，非本任务文件，未改动，后两次通过。根目录 git diff --check（目标跟踪文件）通过。
- bun --no-install -e 创建两轮生产 Worker，默认设备 512/250，各收到 12 帧并清零，发布 stop 与 notify，均 stopped。全程语音只在内存，无外部上传。

### Original Feedback-Loop Result

§18 同一探针，T2 两个录音场景已绿、提交仍红；T3 后 default 3 和 STATUS=7 两次均 exit 0。resume 先 reconnecting，恢复后 123→456；wait 在 reconnecting 停止 123→123。submit 首错 saved=true，三次正文完全一致，状态 transcribing→retry→transcribing→retry→transcribing→idle，最终只插入 ok 一次且文件已删。

### Actual Secondary and Replacement Path Inventory

唯一采集实现仍是默认设备的 W，切换期间等待和停止按已有帧处理；唯一转写实现仍经 submitVoice，手动 Retry 重进整轮。释放、失败态及三入口选择均属主契约。§11 后端与编译兼容路径未动。新增备用成功和诊断旁路均 0。

### Remaining Unverified Items

未实测物理蓝牙入盒切换耗时；以真实本机采集和故障注入分别验证。不调用线上语音服务，后端未改。

### Implementation rework 1

B-01 在原 T6 生命周期内修正。实际 Solid on 对相同身份新对象也重跑；改为值变化时取消，同一 request 重投保持。原 T6 改用动态 request，失败后刷新原身份再点 Retry（基线无 Retry）；真正换题则清理，确认新题能正常输入提交。仅改 routes/session/question.tsx 和对应测试，最终生产 +222/-106，测试 +271/-18。

packages/tui 原 T6 命令：动态刷新复现 Missing recovered，修后两例通过；bun test test/routes/session/question.test.tsx test/cli/tui/dialog-prompt.test.tsx test/cli/cmd/tui/prompt-submit-transport.test.tsx test/keymap.test.tsx --only-failures --timeout 30000：33 通过；原 probe 三场景通过。bun typecheck 通过，bun run test 全量 780 通过、2 跳过、0 失败，4099 断言、8 snapshots，196.09s。根目录两文件 git diff --check 通过。

### Guard rework and final verification

提交失败未创建 commit。R4 在同一范围按 §10、18 替换同步等待和过深分支，按真实焦点、状态和局部输入条件交互。最终相对固定基线：7 个生产文件 +295/-121，5 个测试 +274/-19，另加本文。两个清理告警点均无业务成功值，无日志正文或音频；原收尾错误优先。新增诊断面约 2/40，备用成功路径 0。无后端、配置、清理策略变化。

- 仓库根 bun script/guard/check.ts . --files packages/tui/src/prompt-voice-recorder-worker.ts,packages/tui/src/prompt-voice-recorder.ts,packages/tui/src/prompt-voice-input.ts,packages/tui/src/component/voice-retry.tsx,packages/tui/src/component/prompt/index.tsx,packages/tui/src/ui/dialog-prompt.tsx,packages/tui/src/routes/session/question.tsx,packages/tui/test/prompt/prompt-voice-recorder.test.ts,packages/tui/test/prompt/prompt-voice-input.test.ts,packages/tui/test/cli/cmd/tui/prompt-submit-transport.test.tsx,packages/tui/test/cli/tui/dialog-prompt.test.tsx,packages/tui/test/routes/session/question.test.tsx：原提交钩子 23 项失败后按原范围修正；局部预检还报 submit 复杂度和目标返回值，拆出错误提示、明确空目标后 12 文件 0 错 0 提示。git diff HEAD --check -- 目标路径通过。
- packages/tui 重跑原 T1-3 命令（录音器全 18 通过，提交相关 6 通过）。UI 条件等待修正：回填与异步删除之间仍处于忙态，按已有提交保护等到 voice 提示再确认。§23 返工 1 的四文件命令 33 通过，bun typecheck 通过。bun run test 95 文件、780 通过、2 跳过、0 失败，4099 断言，8 snapshots，179.69s，含原六文件与真实 120 秒场景。
- §18 原始反馈脚本 3 和 7 均 exit 0，断连后首尾 123/456，等待时停止 123/123，502 后三份相同正文最终成功并清理。真实麦克风内存短测重跑，生产 Worker 两轮各 12 帧 stopped。未实测物理耳机入盒延迟或线上转写。

## 24. Implementation Audit Record

|轮|版本|全范围|阻断|非阻断|结论|引用|
|---|---|---|---|---|---|---|
|1|R3|yes|B-01|Follow-up 见原文|BLOCK|ses_d7f674c7affezxm27mWU7yVAeF|

### implementation 1 (R3, ses_d7f674c7affezxm27mWU7yVAeF)

## Blocking findings

### B-01 Question 列表刷新会误删当前问题的录音

- **Violated invariant:** I4、I5、I6。录音归属应由实际输入目标决定；同一问题、同一回答标签下，用户未放弃的录音应保留。
- **Evidence class:** reachable
- **Producer and execution path:** 用户在 Question 自定义回答中录音或等待重试。此时 daemon 重新连接，触发 `refreshQuestions()`；或者同一列表中的其他问题收到新增、回答事件。`sync.question.list()` 返回新数组，`questions()` 重新计算，即使首项仍是原来的问题，`props.request` 的动态访问也会触发当前 `on(...)` 的依赖更新。Solid 的 `on` 在依赖重新执行后直接调用回调，不比较访问器返回的各个身份值。当前回调无条件调用 `voiceInput.abort()`。
- **Source evidence:** `packages/tui/src/routes/session/index.tsx:345,470-475,528-530,1994-1997`；`packages/tui/src/context/sync.tsx:886-892,1358-1386,1533-1536`；`packages/tui/src/routes/session/question.tsx:82-88`；`node_modules/solid-js/dist/solid.js:457-474`；`node_modules/babel-plugin-jsx-dom-expressions/index.js:3815-3822`。实际清理路径位于 `packages/tui/src/prompt-voice-input.ts:109-122` 和 `packages/tui/src/prompt-voice-recorder.ts:133-137`。
- **Canonical-plan evidence:** R3 §7 I4–I6、§10 第 3、5 项、§16 T6。批准的是输入目标发生变化时释放旧录音。
- **Responsibility owner:** `QuestionPrompt` 的语音输入生命周期。
- **Concrete behavioral consequence:** 用户仍在回答原问题，录音却可能突然停止；已经等待重试的 WAV 也可能在网络恢复、列表刷新时被删除，导致用户无法重新提交原音频。
- **Pre-R1 baseline behavior on the same path:** 基线 `question.tsx:82-90` 只监听 `store.editing`，列表刷新且编辑状态保持不变时不会取消正在录制或转写的音频。失败后待重试的路径属于本次新增能力，当前实现又使该文件在目标未改变时提前释放。
- **Round basis (later rounds):** 首轮 implementation audit。
- **Minimal correction direction:** 在 `QuestionPrompt` 的现有取消边界上按实际身份值变化触发释放，并让 T6 通过动态请求来源验证同身份刷新后仍可重试、真正换题后才清理。

## Non-blocking findings

无新增非阻断项。

## Follow-up

真实蓝牙耳机入盒后，Windows 驱动切换默认输入的具体恢复时间仍需物理设备验证。现有探针覆盖了原生状态码断流、恢复和等待期间停止的应用行为。

## Rejected speculation

- 用户明确接受超过 24 小时的录音被其他终端清理，保留现有过期机制。
- 不要求增加静音检测、设备轮询、第二套录音后端或跨进程重试队列。
- 不要求扩展 Question 的非语音表单状态管理。

## Requirement and traceability coverage

已对照固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`、准确 R3 方案以及全部 13 个任务文件核对实际差异。7 个生产文件、5 个测试文件的工作树内容与送审 diff 对应。

| 需求 | 审计结论 |
|---|---|
| 默认麦克风断连后自动恢复 | Worker 沿用默认设备 `-1`，原生 read 3/7 与重开阶段 4/8 的分流有源码依据，T1、T2 覆盖主要行为。 |
| 保留断流前后音频、停止时正常转录 | 有序 PCM、可唤醒退避、停止边界、无帧拒绝及单 WAV 保存路径符合 R3。 |
| 转录失败后反复从头提交 | Controller 复用同一 WAV，每轮使用独立请求和超时信号；T3 覆盖重复失败、完整正文和最终释放。Question 存在 B-01。 |
| 简短 Retry / Discard 交互 | 三处入口及共享选择行均已实现，T4–T6 覆盖键盘、鼠标、收起展开和重试显示。 |
| 输入目标隔离 | 实际变更请求时已调用取消路径，但同身份刷新也会触发，存在 B-01。 |
| 修改范围与兼容 | 保留原生依赖、编译入口、上传协议、快捷键配置及 24 小时清理规则。 |

`packages/tui/test/routes/session/question.test.tsx:70-83,116-159` 当前使用固定 `info` 引用并直接修改 `info.id`，能检查真正换题，却不能检出生产环境中动态请求来源刷新造成的误取消。

已检查原始隔离探针及测试实现。按独立审计的只读执行限制，本轮未重新执行 Bun 测试或麦克风实验。

## Primary-path and fallback verdict

录音和转录失败的第一处偏离均在正确的责任模块修复。Worker 重新打开默认设备，显式 Retry 重新进入原 `submitVoice` 路径，未引入替代成功路径或伪造成功结果。

B-01 应在现有 Question 生命周期边界内修正，无需扩展录音器、controller 或服务器接口。

## Code quality verdict

设备资源释放、请求代次隔离、WAV 所有权和局部交互的整体结构符合批准方向。Question 新增的响应式依赖扩大了取消条件，使普通列表刷新产生数据丢失后果，当前实现未通过行为回归门禁。

## Release verdict

**BLOCK — R3，full-scope implementation audit，1/3。**

阻断项：**B-01**。当前实际 diff 不允许标记 `verified` 或提交。完成修正和行为验证后，需要按完整原始需求及全部实际差异重新审计。

|2|R3|yes|No blocking findings|Follow-up 见原文|APPROVE|ses_d7f674c7affezxm27mWU7yVAeF|

### implementation 2 (R3, ses_d7f674c7affezxm27mWU7yVAeF)

## Blocking findings

No blocking findings.

## Non-blocking findings

本轮无新增非阻断项。

## Follow-up

真实蓝牙耳机入盒后，Windows 切换默认输入设备的恢复延迟仍待物理设备验证。现有验证覆盖默认麦克风实际采集和原生断流状态注入。

## Rejected speculation

- 保留用户明确接受的 24 小时录音清理规则。
- 不要求新增静音检测、设备轮询、备用采集后端或跨进程重试队列。
- 不扩展 Question 的非语音表单状态管理。

## Requirement and traceability coverage

已对照固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`、批准版本 R3 和当前工作树，重新核对全部 13 个任务文件及其直接行为路径。期间新增的提交未修改本任务文件。

**上一轮 B-01：已解决。**

`packages/tui/src/routes/session/question.tsx:82-89` 现在比较前后两次的 sessionID、请求 ID、回答标签和编辑状态，仅在实际值发生变化时取消语音。结合 `node_modules/solid-js/dist/solid.js:457-474` 的 `on` 实现，同身份对象刷新可以保留录音，真实目标切换仍能释放旧录音。

`packages/tui/test/routes/session/question.test.tsx:41-55,83,116-161` 改用动态请求来源，分别验证同身份刷新后仍能重试并提交识别结果，以及换题后删除原录音并正常提交新答案。两条路径均依赖基线缺失的失败重试能力，符合回归测试要求。

| 需求 | 复审结论 |
|---|---|
| 默认麦克风断连后自动恢复 | 通过。沿用默认设备、同一 Worker 和可唤醒退避，覆盖断流及恢复。 |
| 保留已有音频，停止时正常转录 | 通过。停止边界、有序 PCM、单 WAV 保存、无帧拒绝及取消清理符合 R3。 |
| 转录失败后反复从头提交 | 通过。同一 WAV 每轮重新读取，独立请求预算及取消信号，成功或放弃后释放。 |
| 简短 Retry / Discard 交互 | 通过。三个入口复用局部选择行，支持键鼠操作、收起展开及恢复原转写显示。 |
| 输入目标隔离 | 通过。同身份刷新保留，真实目标变化清理。 |
| 修改范围与兼容性 | 通过。保留原生依赖、编译入口、上传协议、快捷键配置及过期策略。 |

已核对 T1–T6 测试实现、原始隔离探针及 canonical plan §23 的验证记录。返工记录包含聚焦回归 33 项通过、包测试 780 项通过及 2 项跳过、类型检查通过。本轮独立执行的目标文件 `git diff --check` 通过；按只读审计权限，未重新执行 Bun 测试或麦克风实验。

## Primary-path and fallback verdict

采集恢复仍由 Worker 负责，录音保存仍由 Recorder 负责，失败保留与显式重试仍由 Controller 负责。返工仅修正 Question 输入目标的判断条件，未增加新的状态机制、替代成功路径或诊断旁路。

原先可恢复读错直接终止、转录失败无条件删除录音的逻辑均已精准替换。

## Code quality verdict

通过。实际生产差异为 7 个文件 `+222/-106`，测试差异为 5 个文件 `+271/-18`，与返工记录一致。变更保持原有模块职责、资源清理和代次隔离，未发现超出批准范围的生产概念、接口扩张、测试弱化或无关重构。

## Release verdict

**APPROVE — R3，full-scope implementation audit，2/3。**

上一轮阻断项 B-01 已解除。本次放行仅适用于本轮核对的 R3 实际实现差异，可原样记录审计结论并进入 `verified` 状态。

|3|R4|yes|No blocking findings|Follow-up 见原文|APPROVE|ses_d7f674c7affezxm27mWU7yVAeF|

### implementation 3 (R4, ses_d7f674c7affezxm27mWU7yVAeF)

## Blocking findings

No blocking findings.

## Non-blocking findings

本轮无新增非阻断项。

## Follow-up

真实蓝牙耳机入盒后的 Windows 默认设备切换延迟仍待物理设备验证。现有验证覆盖默认麦克风实际采集、原生断流状态注入和恢复路径。

## Rejected speculation

- 保留用户明确接受的 24 小时录音清理规则。
- 不要求增加静音检测、设备轮询、备用采集实现或跨进程重试队列。
- 不扩展 Question 的非语音表单状态管理或后端转录策略。

## Requirement and traceability coverage

已按固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`、批准版本 R4 和当前工作树，重新核对全部 13 个任务文件、实际差异及直接行为路径。期间新增的 HEAD 提交未修改本任务文件。

| 需求 | 复审结论 |
|---|---|
| 默认麦克风断连自动恢复 | 通过。沿用默认设备 `-1`，保留断流状态分流、立即重开和可唤醒的异步退避。 |
| 保留断流前后音频 | 通过。单 Worker、按序 PCM、原子停止边界和单份 WAV 保持一致，等待期间允许停止。 |
| 转录失败后重复从头提交 | 通过。同一 WAV 每轮完整读取，独立请求预算及取消信号，成功或放弃后释放。 |
| 简短 Retry / Discard 交互 | 通过。三个入口复用局部选择行，保留键鼠操作、收起展开、提交保护及原转写显示。 |
| 输入目标隔离 | 通过。同身份刷新保留录音，实际更换请求或回答目标时清理。 |
| 修改范围与兼容性 | 通过。保留原生依赖、编译入口、上传协议、快捷键配置及过期策略。 |

**R4 增量复核：**

- `packages/tui/src/prompt-voice-recorder-worker.ts:34-108` 将设备打开、同步读取、清理和异步调度分开。`Atomics.waitAsync` 沿用原停止位，下一次尝试只在等待结束后发起，未形成并行采集或持续累积的 Promise 链。
- `packages/tui/src/prompt-voice-input.ts:66-148` 拆分请求、错误报告和最终释放，保留文件所有权、请求代次及失败分类。
- `packages/tui/src/routes/session/question.tsx:83-96` 保留按实际身份值变化取消的判断，上一轮 B-01 维持已解决。
- 三处交互测试改用有界条件等待，保留原行为断言。Question 测试等待语音重新空闲后提交，符合现有提交保护。
- `.husky/commit-msg:3`、`script/guard/gate.ts:443-452`、`script/guard/syntax.ts:417-442,488-505` 和 `script/guard/shape.ts:47-96` 证实 R4 的职责拆分、异步等待和异常处理调整具有仓库门禁依据。

已核对 T1–T6 测试实现、原始隔离探针及 canonical plan §23 的 R4 验证记录。记录包含 12 文件 guard 预检零错误、类型检查通过、包测试 780 项通过及 2 项跳过、原始断流和重复提交探针通过。本轮独立执行的目标路径 `git diff --check` 通过；按只读审计权限，未重新执行 Bun 测试或麦克风实验。

## Primary-path and fallback verdict

录音恢复仍由 Worker 负责，保存仍由 Recorder 负责，失败保留与显式重试仍由 Controller 负责。R4 仅调整这些职责内部的组织和等待方式。

两个清理告警点位于 `packages/tui/src/prompt-voice-recorder-worker.ts:102-108` 和 `packages/tui/src/prompt-voice-input.ts:66-75`，不产生业务成功值、不覆盖主要错误，诊断占比低于 10% 上限。

新增备用成功路径为零。原先可恢复读错直接终止、转录失败无条件删除录音的逻辑均已替换。

## Code quality verdict

通过。实际生产差异为 7 个文件 `+295/-121`，测试差异为 5 个文件 `+274/-19`，与 R4 验证记录一致。未发现超出批准范围的生产概念、接口扩张、测试弱化或无关重构。

R4 的增量对应已确认的提交门禁冲突。撤回这些调整会重新引入原有门禁问题。

## Release verdict

**APPROVE — R4，full-scope implementation audit，3/3。**

本次放行仅适用于本轮核对的 R4 工作树实际差异。可原样记录审计结论并设置 `Status: verified`，随后按用户授权执行定向提交及正常提交钩子。当前 index 中的计划和共享选择组件仍为较早版本，提交应纳入本轮批准的工作树内容。
