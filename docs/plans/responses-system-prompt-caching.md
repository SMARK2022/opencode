# Canonical Implementation Plan: Responses 固定规则缓存

> Status: verified
>
> Revision: R2
>
> Approved revision: R2
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户原文与预算澄清，见第 1 节
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-25
>
> Fixed baseline: `eef5142e3ba643a7d64d3a3be2636a0fc8e81fa4`
>
> Target: verified-implementation-and-commit

本文件是 `docs/guides/workflow.md` 要求的唯一方案。此前研究阶段的同名草稿已经撤回，本轮按用户新授权重新立项；不继承旧草稿的审批。

## 1. Verbatim Requirement

> OK，没有问题。那请你按照我们Document里面有个Guide，里面有个Workflow，然后按照这个流程，然后去对这你所生成的7个生产代码文件进行调整。然后增删的行数上限为160，不，说错了，为240行。手写代码修改文件数上限为8个，或者说9个吧。然后增删增删行数限定在400，420行以内。然后同时你不应该新增代码文件。然后录制JSON，这是什么意思？什么叫录制请求JSON？听不懂。你可以先给我说一下这个请求JSON什么意思？

预算澄清问题原文：
> 我按你最后的修正理解为：生产代码增删不超过240行，总增删不超过420行，不新增代码文件。“最多9个手写代码文件”是否包含测试代码？此前定位到7个生产文件，现有测试中也有多处旧格式断言需要同步修改。

用户选择：
> 9个只算生产文件

该选项说明：测试文件另计；生产、测试和录制数据总增删仍不超过420行。Workflow 方案及审计记录是流程文档，另列统计，不算生产/测试/录制代码预算。
原始功能要求沿用本会话已经确认的上游方向：业务固定规则保留 system，发送时进入 developer 前缀，覆盖之前列出的普通聊天、Agent 生成、权限审查及新核心聊天/压缩/审查入口。
已向用户解释：录制JSON是已有的接口测试样本，保存请求和对应模型返回；回放时用保存的返回模拟接口。本次只更新请求格式，响应和usage不变，不把它当作新的线上缓存测量。

交付终态更正，用户原文：
> 所以当前已经弄完了吗？你的任务不是verify the implementation and commit吗？

目标更正为 verified-implementation-and-commit；R2设计、预算和已审计代码差异保持不变，补齐提交步骤。

## 2. Explicit Non-Goals

不删除规则文字；不升级 SDK；不新增代码文件、配置开关、转换模块、数据库迁移或 fallback。
不改变认证、账号隔离、地址、会话亲和头、取消、工具权限、流式生成选择、压缩历史与收尾算法。
不将所有同名 instructions 字段全局改写；不修改 DeepSeek/Kimi 的 Chat Completions 格式或 forceReasoning。
仅保留OAuth历史上固定规则不会被 `systemMessageMode: "remove"` 删除的行为；API Key 的该选项行为不变，明确指定 `"system"` 的行为不变。
不把离线请求格式、旧录制 usage 或数据库统计宣称为本账号的新在线缓存实测。

## 3. Repository Context

遵循根 `AGENTS.md`、`packages/opencode/AGENTS.md`、其 `test/AGENTS.md`、`src/session/llm/AGENTS.md`、`packages/llm/AGENTS.md`。
`CONTEXT.md` 将固定 System Context 与历史分立，协议拥有 wire 编码；相关 ADR 无相反决定。
按 `workflow.md`、first-principles policy、canonical template 执行 plan audit、TDD、implementation audit。
工作树中现有 TUI、Kettu 文件及 `.bun-cache` 不属于本任务，不回退、不提交。

## 4. Files and Evidence Read

| Evidence | Relevance | Class |
| --- | --- | --- |
| `packages/opencode/src/session/llm/request.ts:26-155` | OAuth 把固定 system 搬到 instructions，并省去 system 消息 | observed |
| `packages/opencode/src/session/llm.ts:105-130,255-325,390-415` | 默认 SDK、可选 native 共享 Prepared；请求观察回调 | observed |
| `packages/opencode/src/agent/agent.ts:480-548` | 独立生成器同样搬运，OAuth 仍需 streamObject | observed |
| `packages/opencode/src/permission/reviewer/service.ts:130-156,550-690,1288-1297` | 独立搬运、凭据读取、计量和 graph 依赖 | observed |
| `packages/core/src/session/runner/llm.ts:375-420,830-870` | 普通 turn、手动压缩两处搬运 | observed |
| `packages/core/src/permission/reviewer.ts:110-160` | 原生审查的 OAuth 搬运与计量 | observed |
| `packages/llm/src/protocols/openai-responses.ts:79-84,150-160,401-405,547-591,1130-1182` | 公共初始 role、显式选项与 HTTP/WS 编码 | observed |
| `packages/opencode/src/session/llm/native-request.ts:108-133,195-218` | 普通 system 汇入 request.system；persistent 更新保留位置 | observed |
| `packages/opencode/src/session/llm/native-runtime.ts:50-100`、`provider/alias.ts:45-47` | auth helper 仍被 runtime gate 使用，不能误删 | observed |
| `packages/core/src/session/runner/model.ts:145-175`、`util/token.ts:140-190`、`session/compaction.ts:265-277,385-400` | 显式配置、角色计量、压缩预算 | observed |
| `packages/llm/src/route/client.ts:28-55,344-379`、`route/transport/http.ts:89-146` | prepare 在 raw overlay 前；最终 wire 才能验证完整透传 | observed |
| 第15/18节现有测试与录制；`test/fake/provider.ts`、`test/lib/llm-server.ts` | 测试 seam、结构化输出夹具和旧字段断言 | observed |
| 上游 2.3.2/2.6.7、官方缓存规范 | 请求形状与成本依据 | contracted |

上游来源：
- https://github.com/anomalyco/opencode/blob/v1.19.6/packages/opencode/src/session/llm/request.ts#L55-L110 （同版 SDK，仍有旧写法）
- https://github.com/anomalyco/opencode/blob/v2.6.7/packages/ai/src/protocols/open-responses.ts#L859-L868 （固定 system 编码 developer，无 GPT 版本分支）
- https://github.com/anomalyco/opencode/pull/64542 、https://github.com/anomalyco/opencode/pull/64544
- https://developers.openai.com/api/docs/guides/prompt-caching

## 5. Current Behavior

宿主固定规则经六个 OAuth 组装点进入顶层 instructions，SDK/原生随后透传；GPT-6.2/6.3 在该位置重复按未缓存输入计量。
普通 SDK system 消息已经能转换为 developer；原生初始 request.system 当前固定编码成 input 中的 system。
显式 model/variant/plugin instructions 和 raw overlay 是独立参数；现有 OAuth 搬运会覆盖其中部分配置。
上游保留 system 到协议入口才编码，不能用 fetch 中反向转换所有 instructions 来替代生产者修复。

## 6. Supported Input Domain and Reachability

| Input | Producer / guarantee | Path / owner | Class |
| --- | --- | --- | --- |
| 固定规则、工具指引、项目规则 | 既有 system transform/requestSystem | 六组装点，宿主拥有内容 | reachable |
| OpenAI 与别名 OAuth / API Key | 已选凭据和模型，SDK 负责认证 | 默认 SDK、现有 native gate | reachable |
| 普通/手动/自动摘要 | 现有准备结果和末尾 user 摘要要求 | 两套 compaction | reachable |
| 显式 instructions | model/variant/plugin/raw body | 既有 options 和 transport | contracted |
| 审查证据 | user prompt 中的命令、历史、重试文本 | reviewer，不提升为可信规则 | contracted |
| 非 Responses / workflow | 既有协议和 workflow system 字段 | 各自原发送实现 | reachable |
| 第三方 Responses 角色选择 | SDK 的现有 model/forceReasoning/systemMessageMode | 本轮不改该判断；原生 Responses 按上游协议编码 | observed |
| OAuth 的 remove 选项 | model/variant 或 chat.params hook，可合法到达SDK | 迁移前规则由instructions保护；迁移后须在现有准备边界保留 | reachable |

## 7. Required Invariants

| ID | Invariant | Test |
| --- | --- | --- |
| I1 | 固定规则文字、顺序和出现次数保留，程序不再自动写顶层 instructions | execute、Agent、Core provider |
| I2 | SDK 复用 system 消息转换；原生初始规则编码 developer，HTTP/WS 同步 | S1、Responses route |
| I3 | 认证、别名、地址、账号头、hook 顺序、流式选择和权限保持 | provider credential 矩阵、reviewer/codex |
| I4 | 审查证据仍在 user；已有显式 instructions 按配置合并/覆盖规则发送，不能全局搬走 | reviewer、native options、final wire |
| I5 | 计量不重复/漏算；压缩仍用同一规则、工具、历史和原摘要收尾 | permission、compaction |
| I6 | ≤9生产文件、生产增删≤240、生产+测试+录制增删≤420、无新增代码文件 | git numstat 和路径分类 |
| I7 | OAuth固定规则和审查策略不能因既有 `"remove"` 选项消失；API Key仍按原规则处理 | SDK最终请求回归 |

## 8. First Divergence and Root Cause

I1 的首次偏离在六个宿主 OAuth 搬运点，而不是供应商网络层。
规则错误放置是 origin，SDK/原生透传是 propagation，未缓存计量是 manifestation。
I2 的原生初始 role 归协议 owner 调整；不声称旧 role=system 本身已经实测漏缓存。
此前在同一固定 HEAD 已实际执行 S1：真实 `LLMRequestPrep.prepare -> ProviderTransform.providerOptions -> SDK doStream -> 离线 fetch`。
独立 marker 为 `Stable system prompt.`，断言它仅出现一次、首条为 developer、无自动 instructions；API Key 绿，OAuth 红，失败列表仅 `[oauth]`。
输入使用 `gpt-6.3-astra`、空工具、同一 session cache key；所有 fetch 截获，没有真实凭据/模型调用。
完整可复验命令见下文；正式回归 seam 采用现有 execute 的公开 prepare 结果与实际 SDK 编码，以及 reviewer/Core 的最终 HTTP 请求。
S2 已实际运行：内存候选将原生首项改 developer，通过现有 `route.body.schema` 和 HTTP/WS `prepareTransport`，同时保留独立 instructions。
供应商成本证据取自官方说明及 #64542 的在线 A/B：6.2 原 instructions 多轮缓存0，developer 后续命中约9.4k；6.1和更早的实测型号也接受 developer。

### S1 完整命令

PowerShell，工作目录 `packages/opencode`：

```powershell
$code = @'
process.env.OPENCODE_DB=':memory:';
process.env.OPENCODE_TEST_HOME='D:/Temp/opencode';
const { Effect }=await import('effect');
const { LLMRequestPrep }=await import('./src/session/llm/request');
const { ProviderTransform }=await import('./src/provider/transform');
const { createOpenAI }=await import('@ai-sdk/openai');
const assert=(await import('node:assert/strict')).default;
const failures=[];
for (const authType of ['api','oauth']) {
 const id='gpt-6.3-astra';
 const model={id,providerID:'openai',name:id,api:{id,url:'https://offline.invalid/v1',npm:'@ai-sdk/openai'},capabilities:{temperature:false,reasoning:true,attachment:false,toolcall:true,input:{text:true,audio:false,image:false,video:false,pdf:false},output:{text:true,audio:false,image:false,video:false,pdf:false},interleaved:false},cost:{input:0,output:0,cache:{read:0,write:0}},limit:{context:128000,output:4096},status:'active',options:{},headers:{}};
 const prepared=await Effect.runPromise(LLMRequestPrep.prepare({user:{id:'msg_probe',sessionID:'ses_probe',role:'user',time:{created:0},agent:'probe',model:{providerID:'openai',modelID:id}},sessionID:'ses_probe',model,agent:{name:'probe',mode:'primary',prompt:'Stable system prompt.',options:{},permission:[]},system:[],messages:[{role:'user',content:'Hello.'}],tools:{},provider:{id:'openai',options:{}},auth:authType==='oauth'?{type:'oauth',access:'offline',refresh:'offline',expires:Date.now()+60000}:{type:'api',key:'offline'},plugin:{trigger:(_name,_input,output)=>Effect.succeed(output)},flags:{outputTokenMax:4096,client:'test'},isWorkflow:false}));
 const bodies=[];const stop=new Error('captured offline');
 const sdk=createOpenAI({apiKey:'offline',baseURL:'https://offline.invalid/v1',fetch:async(_url,init)=>{bodies.push(JSON.parse(init.body));throw stop;}});
 const prompt=prepared.messages.map(m=>m.role==='system'?m:{role:m.role,content:[{type:'text',text:m.content}]});
 assert.equal(await sdk.responses(id).doStream({prompt,providerOptions:ProviderTransform.providerOptions(model,prepared.params.options)}).catch(e=>e),stop);
 const body=bodies[0];
 const valid=body.instructions===undefined && body.input[0]?.role==='developer' && String(body.input[0]?.content).includes('Stable system prompt.') && JSON.stringify(body).split('Stable system prompt.').length===2;
 console.log(JSON.stringify({authType,valid,roles:body.input.map(m=>m.role),has_instructions:body.instructions!==undefined,prompt_cache_key:body.prompt_cache_key}));
 if(!valid) failures.push(authType);
}
assert.deepEqual(failures,[],'Host-owned system must lead input and must not become top-level instructions');
'@
bun -e $code
```

### S2 完整命令

同一工作目录；仅修改内存中的候选body：

```powershell
$code = @'
import { Effect, Schema } from 'effect';
import { LLM } from '@opencode-ai/llm';
import { LLMClient } from '@opencode-ai/llm/route';
import { configure } from '@opencode-ai/llm/providers/openai';
import assert from 'node:assert/strict';
const openai=configure({apiKey:'offline-placeholder'});
for(const transport of ['responses','responsesWebSocket']) {
 const model=openai[transport]('gpt-6.3-astra');
 const request=LLM.request({model,system:'Stable system prompt.',prompt:'Hello.',providerOptions:{openai:{instructions:'Per-request guidance.'}}});
 const prepared=await Effect.runPromise(LLMClient.prepare(request));
 const candidate={...prepared.body,input:prepared.body.input.map((item,index)=>index===0?{...item,role:'developer'}:item)};
 const decoded=Schema.decodeUnknownSync(model.route.body.schema)(candidate);
 const encoded=await Effect.runPromise(model.route.prepareTransport(decoded,request));
 assert.equal(decoded.input[0].role,'developer');
 assert.equal(decoded.input[0].content,'Stable system prompt.');
 assert.equal(decoded.instructions,'Per-request guidance.');
 console.log(JSON.stringify({transport,baseline_role:prepared.body.input[0].role,candidate_role:decoded.input[0].role,explicit_instructions:decoded.instructions,schema_valid:true,transport_prepared:!!encoded}));
}
'@
bun -e $code
```

### S3 remove 回归与保护验证

同一工作目录已运行以下命令，输出依次为规则保留、规则丢失、规则保留。验证了R1回归和R2最小编码保护，不声称已实施生产改动。

```powershell
$code = @'
import { createOpenAI } from '@ai-sdk/openai';
import assert from 'node:assert/strict';
const text='Trusted fixed rules.';
const cases=[
 {name:'baseline-oauth',system:false,mode:'remove',instructions:text,kept:true},
 {name:'candidate-without-protection',system:true,mode:'remove',kept:false},
 {name:'candidate-protected',system:true,mode:'developer',kept:true}
];
for(const item of cases) {
 const bodies=[];const stop=new Error('captured offline');
 const sdk=createOpenAI({apiKey:'offline',fetch:async(_url,init)=>{bodies.push(JSON.parse(init.body));throw stop;}});
 const prompt=[...(item.system?[{role:'system',content:text}]:[]),{role:'user',content:[{type:'text',text:'Question.'}]}];
 assert.equal(await sdk.responses('gpt-6.3-astra').doStream({prompt,providerOptions:{openai:{systemMessageMode:item.mode,...(item.instructions?{instructions:item.instructions}:{})}}}).catch(e=>e),stop);
 const kept=JSON.stringify(bodies[0]).includes(text);
 assert.equal(kept,item.kept);
 console.log(JSON.stringify({case:item.name,rules_kept:kept,roles:bodies[0].input.map(m=>m.role)}));
}
'@
bun -e $code
```

## 9. Responsibility and Seam

| Concern | Owner | Interface / why |
| --- | --- | --- |
| 固定规则与证据分离 | 宿主组装者 | 在产生错误状态处删除 OAuth 搬运 |
| SDK wire | 已有 SDK | 不复制其 serializer，不升级依赖 |
| 原生 Responses wire | lowerMessages 初始项 | 同一处覆盖现有 HTTP/WS 与共享 Responses 路由 |
| 显式配置 / overlay | 原 option/transport | 不扫描同名字段，不增加猜测 |
| 用量 | 既有 Token/reviewer | 仅同步已有调用参数/分桶，不新增估算器 |

## 10. Single Approved Primary-Path Design

固定规则在业务层始终留在现有 system 通道；SDK 或原生 Responses 各按现有接口编码为前置 developer。
1. `request.ts` 删除 instructions 赋值和 OAuth 消息省略，保留 workflow 例外与现有 PrepareInput 形状。保留OAuth资格判定，在 chat.params 返回后，仅对 OAuth 的 `params.options.systemMessageMode === "remove"` 改成 `"developer"`，确保固定规则不会首次被SDK删除；其他值及API Key保持不变。
2. `agent.ts` 保留 system 消息，只删除 instructions 注入；OAuth 判定仍控制 streamObject/store:false。
3. V1 reviewer 删除规则提取和 system 过滤，保留Auth/config读取与OAuth判定；chat.params返回后执行同一条仅OAuth的remove规范化。规则归system计量，user证据和插件顺序保持。该判断在hook之后，覆盖模型、variant及hook提供的合法选项。
4. Core 正常 turn、手动摘要、reviewer 统一传 systemParts/system，删除自动 instructions；reviewer 不再额外将相同规则标为 instructions。
5. 原生 Responses 仅将初始 request.system 的 role 改 developer，文本、空内容处理、其他消息和 persistent updates 保持。
6. 显式 instructions 的选项/overlay 能力保留。取消 OAuth 自动覆盖后，这些配置与固定 system 可共存，这是明确的行为变化；现有 provider 用例保留 VARIANT_RAW_POLICY 并验证可信规则在前缀。
7. `llm.ts` 只修正请求观察处关于 OAuth/system 的旧说明；不改 runtime gate 或认证调用。

不新增新共享层。原生/SDK 是既有两个 Adapter，不构成新的备用成功路径。

## 11. Secondary and Replacement Path Inventory

| Path | Class | Disposition |
| --- | --- | --- |
| OAuth 固定规则搬运 | existing compatibility | 删除 |
| SDK/native、workflow、现有不支持时的 runtime 选择 | primary branch / shipped compatibility | 保持，不扩张 |
| 显式 instructions 和 raw overlay | contracted pass-through | 保持 |
| 全局反向转换、动态探测格式失败后重发 | forbidden fallback | 不引入 |

新增 alternate success path 为0，新增生产诊断面为0%。

## 12. Workaround Deletion

删除六处固定规则搬运、reviewer 的对应分桶以及 fixture 的“instructions 必填”假设。
保留 native auth gate 仍使用的 `isOpenaiOauthByModelNpm`、Agent 仍需要的 OAuth streaming 判定。
主prepare和reviewer仍使用既有OAuth资格判定保护迁移后的固定规则；不删除其Auth依赖。
保留工具/证据隔离和现有参数拒绝处理；不放宽错误处理以让测试通过。

## 13. Forward Traceability

| Requirement | File / path | Verification |
| --- | --- | --- |
| I1/I2 普通聊天 | request.ts | execute 红绿 + S1 实际 SDK wire |
| I1/I3 生成 | agent.ts | Agent.Service.generate 离线 SDK 响应和正文 |
| I1/I3/I4/I5 审查 | 两个 reviewer | 原审查服务、Core credential/final wire、计量 |
| I1/I3/I5 新核心/压缩 | runner/llm.ts | config/provider 普通turn与手动摘要、compaction |
| I2 原生编码 | openai-responses.ts | HTTP/WS、现有 route 测试和录制 |
| I4 配置 | 原 options/transport 不改 | provider 矩阵和 native 既有用例 |
| I6 预算 | 实际任务路径 | git numstat；流程文档另列 |
| I7 规则不因remove消失 | request.ts、V1 reviewer最终选项 | execute中模型选项+真实SDK捕获；reviewer中hook+最终HTTP正文 |

## 14. Reverse Traceability

删除搬运对应 I1/I3；已有原生编码修改对应 I2；已有 reviewer 统计参数修改对应 I5。
仅OAuth的remove规范化对应I7；这是迁移后新可达的规则丢失回归，由现有发送准备边界负责，不是第二条发送或重试路径。
新增生产概念、开关、模块、状态和兼容分支均为0；没有需求映射者不实施。

## 15. File-Level Change Plan

| Files | Change |
| --- | --- |
| `packages/opencode/src/session/llm/request.ts` | 删除固定规则 OAuth 搬运，hook后保护remove选项，约15-25行增删 |
| `packages/opencode/src/session/llm.ts` | 仅修正旧说明，约2行 |
| `packages/opencode/src/agent/agent.ts` | system 保留、streaming 保留，约15-25行 |
| `packages/opencode/src/permission/reviewer/service.ts` | 删除搬运、保留OAuth判定供remove保护，同步统计，约35-55行 |
| `packages/core/src/session/runner/llm.ts` | 两个入口，约10-20行 |
| `packages/core/src/permission/reviewer.ts` | 请求及统计，约8-15行 |
| `packages/llm/src/protocols/openai-responses.ts` | 初始 role 一处，约2-4行 |
| 现有 `opencode/test/session/execute.test.ts`、`test/permission/reviewer-service.test.ts` | 更新旧字段断言；OAuth/API Key 均保留 system；fixture 强制检查前置规则而非旧字段 |
| 现有 `opencode/test/agent/agent.test.ts` | 一项公开 generate 回归，复用 Provider/Auth fixtures 与真实 SDK，约50-75行 |
| 现有 `core/test/config/provider.test.ts`、`test/permission.test.ts` | 保持所有认证/账号/证据/扩展字段断言，迁移固定规则和计量检查 |
| 现有 `llm/test/provider/openai-responses.test.ts` | 更新初始角色，覆盖HTTP/WS与显式 instructions 共存 |
| 已定位9份录制 | 仅14次请求的规则位置/初始角色变化，预计28行增删；响应和 usage 不改 |

录制范围：`packages/llm/test/fixtures/recordings/openai-responses-cache/reports-cached-tokens-on-identical-second-call.json`；
`openai-responses/{gpt-5-5-drives-a-tool-loop,gpt-5-5-streams-tool-call,gpt-5-5-streams-text,openai-responses-gpt-5-5-image-tool-result,openai-responses-gpt-5-5-reasoning,openai-responses-gpt-5-5-reasoning-continuation}.json`；
`packages/opencode/test/fixtures/recordings/session/{native-zen-tool-loop,native-openai-oauth-tool-loop}.json`。
实际失败若证明另一个既有请求受同一编码影响，先核算预算并更新本方案再扩大；不批量重录、不伪造新 usage。

## 16. TDD Behavior Slices

逐片：先改现有行为断言或加入一个公开服务用例，执行红灯；随后只改对应已批准生产行为并执行绿灯。
1. execute 验证固定工具/项目/用户规则仅一次、两种认证均在 system、无自动 instructions；旧OAuth为空而红。
   在同一测试中给OAuth模型配置remove并捕获真实SDK最终请求，确保规则仍在前缀；API Key的remove不被改写。
2. Agent.generate 的OAuth公开服务测试断言SDK请求含固定规则前缀，保留流式结构化结果；旧代码只有instructions而红。
3. V1 reviewer 规则前缀、user证据、hook、统计；fixture 接受并要求新前缀，继续拒绝原有不支持参数；旧代码缺前缀而红。
   hook提供remove仍不能抹去可信策略；该断言在无保护的候选方案上会失败。
4. Core provider 的既有真实凭据矩阵、普通/手动压缩和 reviewer，以及 permission 计量；旧OAuth覆盖配置/省前缀而红。
5. 原生初始 developer 的 HTTP/WS 及回放；旧初始 system 断言红，chronological/Astra用例不改。
所有其他既有测试保持；没有测试专用生产接口、源码文本断言或新代码文件。

## 17. Comments

删除已失效的“Codex instructions 必填”说明；只保留可信规则/证据分离和前缀缓存这类非显然约束，不添加任务历史或重复赋值说明。

## 18. Verification

已完成：S1 默认 SDK 红/绿对照；S2 HTTP/WS候选schema+编码通过；旧行为基线 `llm/test/provider/openai-responses.test.ts` 64 pass、`core/test/config/provider.test.ts` 8 pass；V1 reviewer 两项旧契约测试通过。
实现必须执行：
- `packages/opencode`：`bun test test/session/execute.test.ts test/agent/agent.test.ts test/permission/reviewer-service.test.ts test/session/llm.test.ts test/session/llm-native.test.ts test/session/llm-native-recorded.test.ts test/provider/transform.test.ts test/plugin/codex.test.ts test/plugin/openai-ws.test.ts test/session/compaction.test.ts --timeout 30000 --only-failures`
- `packages/core`：`bun test test/config/provider.test.ts test/permission.test.ts test/session-runner-model.test.ts test/session-runner.test.ts test/session-compaction.test.ts --timeout 30000 --only-failures`
- `packages/llm`：`bun test --timeout 30000 --only-failures`
- 三包分别 `bun typecheck`；重跑 S1 真实 prepare+SDK 捕获，检查新请求均通过。
- 对本任务路径分别 `git diff --numstat`，核实 I6；JSON请求变更要逐项核实响应/usage完全不变。
不调用真实模型；真实缓存比例另行报告未测。全量检查若有基线失败，用相同路径在基线证实，不能直接归为“无关”。

## 19. Diff Budget

| Item | Limit / target |
| --- | --- |
| 生产文件 | 预计7，上限9 |
| 生产增删 | 目标约120，上限240 |
| 生产+测试+录制增删 | 目标约350-400，硬上限420 |
| 新生产/测试代码文件、依赖、迁移、生成代码 | 0 |
| 录制数据 | 9文件、14次请求的必要变化，响应不变 |
| 流程文档 | 仅本 canonical plan 与审计记录，单列行数 |

增删均按git新增+删除计，替换一行计2；不得通过压缩不相关代码或削弱测试来压预算。

## 20. Real Risks and Open Decisions

取消OAuth覆盖后，已有显式 model/variant instructions 与固定前缀共存；保持选项合并、认证和user证据，不删除配置。
Core压缩预检查将开始计入留在system的固定规则；沿用原公式，验证计量一次和历史不变。
prepare在raw overlay前，故保留现有最终HTTP请求矩阵；不能仅看prepare就声称配置正确。
没有待用户决定的预算问题；已确认9文件仅算生产，测试/录制共用420行预算。

### Follow-up

第三方非GPT Responses 的现有 SDK forceReasoning/systemMessageMode 推断不在本次改变，不能把 Chat 的system结论推广到任意端点；不比基线更改该SDK路径。
本账号/第三方真实缓存收益未在线测。OpenAI协议role修改按2.6.7共享发送规则实施，接口不支持该协议的适配问题另立任务，不添加探测/重试。

### Rejected Speculation

不为未知供应商引入模型名黑名单、自动格式探测、instructions反向兜底或新配置开关。
本地摘要使用普通生成，不移植上游原生 `/responses/compact` 的developer回显处理。

## 21. Audit Contract

按workflow独立全范围审查原始需求、全部入口、预算、既有认证/权限/参数/压缩行为；以真实源码为证据，不信builder总结。
blocking须有具体违约或回归路径及最小无fallback修正；不以个人偏好扩张范围；后续轮次遵循policy。

## 22. Revision Delta and Plan Audit Record

R1初版；审批记录待独立审查，不以聊天认可替代。
| Round | Revision | Full scope | Blocking | Non-blocking | Verdict | Invocation |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01、B-02 | N-01 | BLOCK — R1 尚不可实施。 | ses_d56bd3d21ffetp4wzzqWeGtO4y |
| 2 | R2 | yes | No blocking findings. | 无新增非阻断问题。 | APPROVE — 仅批准 canonical plan R2。 | ses_d56bd3d21ffetp4wzzqWeGtO4y |

Revision Delta：§2/6/7/10/12-16加入I7及现有准备边界的OAuth remove保护，保留其认证依赖；§8归档S1/S2完整命令；§1补充录制JSON定义。没有新增文件、公共配置、发送通道或fallback。
审计原文记录：
- **B-01 OAuth 固定规则迁回 system 后，可被现有合法选项全部删除**
- **B-02 原始反馈实验依赖未归档脚本，复验步骤不可执行**
- **N-01：请求 JSON 的解释缺少方案记录。**
- Follow-up：保留本账号及第三方端点真实缓存收益的在线验证事项。
- Rejected speculation：未知供应商可能拒绝developer；Codex必须始终携带顶层instructions；API Key路径原本就受remove影响不要求顺带修复。
- **BLOCK — R1 尚不可实施。**

第二轮原文：
> No blocking findings.
>
> 无新增非阻断问题。上轮 N-01 已解决：§1 补充了录制 JSON 的定义，并说明本次只调整请求格式，保留响应和 usage。
>
> **APPROVE — 仅批准 canonical plan R2。**
>
> 可记录 R2 的批准状态并进入实施阶段。本轮完成静态全范围复核，未执行测试或实验命令；实现完成仍须通过方案列出的验证和独立实现审计。

## 23. Implementation Evidence

实际实施 R2，无设计偏离。生产改动正好是第15节的7个文件；测试为该节列出的6个现有 TypeScript 文件；录制为该节的9个现有JSON文件。没有新增代码文件、依赖、生成代码或公共接口。

### Red / Green

| Slice | Red | Green |
| --- | --- | --- |
| 普通聊天 / execute | 项目规则在OAuth消息中缺失，`Expected to contain: "Project instruction." Received: ""` | execute与Azure选项定向检查2 pass、186 assertions；真实SDK捕获验证OAuth remove不丢规则、API Key remove行为保持 |
| Agent.generate | 真实SDK正文仍有自动instructions且无developer前缀 | `bun test test/agent/agent.test.ts --timeout 30000 --only-failures`，49 pass，公开generate保留stream和结构化结果 |
| V1 reviewer | 新前缀/计量/hook断言3项失败 | `bun test test/permission/reviewer-service.test.ts --timeout 30000 --only-failures`，36 pass、182 assertions |
| Core runner / compaction / reviewer | OAuth自动覆盖显式VARIANT_RAW_POLICY，固定规则未在前缀，分桶仍属instructions | `bun test test/config/provider.test.ts test/permission.test.ts --timeout 30000 --only-failures`，26 pass、1485 assertions |
| 原生HTTP / WS | 首项仍是system，3 fail | `bun test test/provider/openai-responses.test.ts --timeout 30000 --only-failures`，65 pass；独立instructions保留 |

逐片失败后才修改对应生产路径。Core第一次绿灯检查暴露 `Expected persisted reviewer breakdown`：第三参数省略不会生成inputBreakdown；保留 `Token.estimateRequest(body, samples, [])` 后26项通过，未改计量公式。
LLM全量首次为331 pass / 1 fail：缓存录制两次请求相同，补丁缺少唯一上下文，文件未更新；补充各自响应作为定位上下文，仅改请求角色后332 pass。没有修改parallel_tool_calls或放宽匹配器。

### Verification

第18节三个完整测试命令已原样执行，结果如下。

| Working directory | Check | Result |
| --- | --- | --- |
| `packages/opencode` | 第18节10文件回归命令 | 994 pass、2 skip、0 fail、3524 assertions，189.01s |
| `packages/core` | 第18节5文件回归命令 | 150 pass、0 fail、2805 assertions，54.63s |
| `packages/llm` | `bun test --timeout 30000 --only-failures` | 332 pass、30 skip、0 fail、1111 assertions，5.68s |
| `packages/opencode` | `bun typecheck` | exit 0 |
| `packages/core` | `bun typecheck` | exit 0 |
| `packages/llm` | `bun typecheck` | exit 0 |
| repository root | `git diff --check` | exit 0 |
| `packages/opencode` | 第8节S1完整PowerShell命令原样复跑 | API Key和OAuth均valid=true，roles=[developer,user]，has_instructions=false，cache key=ses_probe；marker恰好一次 |

原始未缩减反馈loop已从基线仅OAuth失败变为两种认证均通过。原生HTTP/WS的现有公开prepare和transport检查也通过；没有通过内存替代算法获得正式测试绿灯。

### Actual Diff

`git diff --numstat -- packages/core packages/llm packages/opencode`：

| Group | Files | Added | Deleted | Sum |
| --- | --- | --- | --- | --- |
| 生产 | 7 | 25 | 51 | 76 |
| 测试TypeScript | 6 | 115 | 46 | 161 |
| 录制JSON | 9 | 13 | 13 | 26 |
| 代码与录制合计 | 22 | 153 | 110 | 263 |

生产7≤9、76≤240，总263≤420。替换按新增+删除计，没有通过压缩无关代码降低预算。流程文档仅本文件，作为独立Markdown产物统计，不计代码预算。无关TUI/package、Kettu文件和缓存保持。

9份录制含14次请求，其中reasoning-continuation的第2次本来没有初始system，因此保持不变；实际更新13次。以下只读命令已执行成功，逐个对比git增删行，要求所有改动均为请求body，且JSON语义只改变指定规则位置/角色；其他行、响应、headers和usage保持不变。

```powershell
$code = @'
import assert from "node:assert/strict";
const result=Bun.spawnSync(["git","diff","--unified=0","--","packages/llm/test/fixtures/recordings","packages/opencode/test/fixtures/recordings"]);
assert.equal(result.exitCode,0);
const files=result.stdout.toString().split("diff --git ").slice(1).map(section=>{
 const name=section.split("\n")[0].split(" b/")[1];
 const changed=section.split("\n").filter(line=>/^[+-](?![+-])/.test(line));
 assert.equal(changed.length%2,0);
 for(const line of changed) assert.match(line,/^[+-] {8}"body": /);
 const old=changed.filter(line=>line[0]==="-").map(line=>JSON.parse(JSON.parse(line.slice(16))));
 const next=changed.filter(line=>line[0]==="+").map(line=>JSON.parse(JSON.parse(line.slice(16))));
 assert.equal(old.length,next.length);
 old.forEach((body,index)=>{
  if(name.endsWith("/native-openai-oauth-tool-loop.json")) {
   assert.equal(typeof body.instructions,"string");
   const {instructions,...rest}=body;
   assert.deepEqual(next[index],{...rest,input:[{role:"developer",content:instructions},...body.input]});
   return;
  }
  assert.equal(body.input[0].role,"system");
  assert.deepEqual(next[index],{...body,input:[{...body.input[0],role:"developer"},...body.input.slice(1)]});
 });
 return {name,requests:old.length};
});
assert.equal(files.length,9);
assert.equal(files.reduce((n,f)=>n+f.requests,0),13);
console.log(JSON.stringify({recordings:files.length,changedRequests:13,onlyRequestBodiesChanged:true,responseAndUsageUnchanged:true}));
'@
bun -e $code
```

### Paths and Unverified Items

六处OAuth固定规则搬运及其专属分桶已删除；只修改原生初始role，不动chronological/Astra更新。SDK/native与workflow分支保持，明确配置instructions和raw overlay透传保持，新增fallback与生产诊断面均为0。
OAuth remove规范化仅在既有主prepare和V1 reviewer的chat.params后执行，保留已有OAuth规则不会被该选项丢弃的行为；API Key和显式system选项不改。
Agent streaming/store:false、凭据/URL/账号隔离、亲和头、审查user证据、重试/取消、压缩历史与收尾均由上述回归覆盖。
未运行真实供应商模型或测量新在线缓存命中率；录制usage是已有数据。第三方非GPT Responses的既有SDK模型识别留在Follow-up，不改其基线行为。

## 24. Implementation Audit Record

Audited revision: R2。Full scope: yes。Invocation: `ses_d56943b91ffeqo8U6pjH4SKoSX`。
三轮复用同一审计会话；第一轮源码审查通过但执行验证待完成，第二轮执行验证后放行，第三轮复审提交门禁触发的测试返回形式返工。

| Round | Revision | Full scope | Blocking findings | Release verdict |
| --- | --- | --- | --- | --- |
| 1 | R2 | yes | No blocking findings. | BLOCK — 验证门禁尚未完成。 |
| 2 | R2 | yes | No blocking findings. | APPROVE — 批准 canonical plan R2 对应的当前实现差异。 |
| 3 | R2 | yes | No blocking findings. | APPROVE — 放行 R2 第3轮返工后的当前实现差异。 |

### Round 1 Finding and Verdict Verbatim

> No blocking findings.
>
> 静态审查未发现实现偏离 R2、超出预算或削弱既有保护的问题。**执行验证门禁尚待确认**：方案第23节记载的完整测试、类型检查和 S1 结果，本轮尚未全部直接核验；验证命令的执行授权已提出。
>
> **BLOCK — 验证门禁尚未完成。**
>
> 当前源码与范围审查通过。请确认允许执行方案第18节的三包测试、三包 `bun typecheck` 和 S1 离线捕获，以完成 R2 当前差异的放行判断。方案中的通过次数暂保留为待核验记录。

依据用户原实施授权继续已批准的离线验证，未修改工具权限或配置。以下为审计员完成验证后的完整最终报告原文。

### Round 2 Verbatim

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻断问题。上轮待核验的测试、类型检查和 S1 离线捕获均已执行通过。

## Follow-up

保留 R2 已列出的后续事项：

- 本账号及第三方端点的实际缓存命中率、成本收益。
- 第三方非 GPT Responses 的既有 SDK 角色推断行为。

本轮完成离线验证；线上缓存收益仍未实测。

## Rejected speculation

以下事项继续排除出阻断范围：

- 未知供应商可能拒绝 `developer`。
- Codex 必须始终携带顶层 `instructions`。
- API Key 既有的 `systemMessageMode: "remove"` 行为需要顺带修复。

当前调用链和差异未证明这些事项造成了本次回归。

## Requirement and traceability coverage

审计覆盖原始完整需求、canonical plan **R2**、全部22个任务相关差异文件，以及直接相关的生产者和消费者。执行验证前后的差异指纹一致。

| 要求／不变量 | 核验结果 |
|---|---|
| I1 固定规则保留、删除自动搬运 | 六个宿主组装点保持原规则内容，经现有 system 通道发送；聊天、Agent 生成和两套审查测试通过。 |
| I2 SDK／原生编码 | SDK 最终请求与原生 HTTP／WS 覆盖通过；原生仅改变初始规则角色。见 `packages/llm/src/protocols/openai-responses.ts:401-410`。 |
| I3 认证与既有执行行为 | 凭据、别名、URL、账号头、流式选择、权限及取消相关回归通过。 |
| I4 可信规则与证据隔离、显式配置保留 | 最终 HTTP 正文矩阵验证通过。见 `packages/core/test/config/provider.test.ts:258-281`。 |
| I5 计量与压缩 | 两套审查计量、普通 turn、手动压缩及压缩回归通过；沿用现有估算器和摘要流程。 |
| I6 文件及行数预算 | 7个生产文件、生产增删70行、生产＋测试＋录制增删249行，均在上限内；任务未新增代码文件。 |
| I7 OAuth remove 保护 | 普通聊天的模型选项与审查 hook 场景通过；API Key 原行为保持。见 `packages/opencode/src/session/llm/request.ts:137-150`、`packages/opencode/src/permission/reviewer/service.ts:627-654`。 |

预算独立核算如下：

| 类别 | 文件数 | 新增＋删除 |
|---|---:|---:|
| 生产代码 | 7 | 70 |
| TypeScript 测试 | 6 | 153 |
| 录制 JSON | 9 | 26 |
| **合计** | **22** | **249** |

九份录制中的13次请求修改已逐项比对，仅改变批准的规则位置或初始角色；响应、headers 和 usage 保持原样。

**本轮实际执行结果：**

| 检查 | 结果 |
|---|---|
| opencode 第18节10文件回归 | 994 pass、2 skip、0 fail；3524 assertions |
| core 第18节5文件回归 | 150 pass、0 fail；2805 assertions |
| llm 全量测试 | 332 pass、30 skip、0 fail；1111 assertions |
| 三包分别 `bun typecheck` | 全部 exit 0 |
| S1 真实 prepare → SDK → 离线捕获 | API Key、OAuth 均 `valid=true`；角色为 `[developer,user]`；无自动 `instructions`；固定 marker 恰好一次 |
| 任务范围 `git diff --check` | 通过 |

## Primary-path and fallback verdict

**通过。** 实现修复宿主组装处的首次偏离，复用 SDK 和原生协议的现有编码路径。OAuth remove 规范化位于现有准备边界、hook 之后。

新增备用成功路径为0，新增生产诊断面为0%；既有 runtime 选择和错误处理保持原范围。

## Code quality verdict

**通过。** 全部任务差异能映射到 R2；生产改动集中于原有责任模块，未新增公共接口、依赖、配置开关或测试专用生产逻辑。回归断言对基线旧行为具有敏感性，淘汰的规则搬运及专属计量逻辑已删除，测试和类型检查全部通过。

## Release verdict

**APPROVE — 批准 canonical plan R2 对应的当前实现差异。**

固定基线为 `eef5142e3ba643a7d64d3a3be2636a0fc8e81fa4`；验证前后任务差异指纹均为 `2969ba3403ee4185067a7217328cdac3cb2da3aa`。本结论仅适用于该差异；上轮执行验证待完成的放行阻塞已解除。
```

Kettu意外退出后重新核对工作区，`git diff --no-ext-diff --binary -- packages/core packages/llm packages/opencode | git hash-object --stdin` 仍输出上述审计指纹，预算与路径不变；当时状态更新为verified。

### Commit Gate Rework

用户要求仅修复本次修改引入的违规或测试失败。提交前回合门禁报告 `packages/core/test/permission.test.ts:852` 的 `typescript-eslint(consistent-return)`，1 > 允许0。
在同一已修改计量测试末尾补一行 `return yield* Effect.void`，统一正常结束与原有失败分支的返回形式；断言、失败路径及生产代码均不变。此为R2测试返工，无设计偏离，重新请求全范围实现审查。

| Working directory | Check | Result |
| --- | --- | --- |
| repository root | `bun script/guard/gate.ts stop --files "packages/core/src/permission/reviewer.ts,packages/core/src/session/runner/llm.ts,packages/core/test/config/provider.test.ts,packages/core/test/permission.test.ts,packages/llm/src/protocols/openai-responses.ts,packages/llm/test/provider/openai-responses.test.ts,packages/llm/test/fixtures/recordings/openai-responses-cache/reports-cached-tokens-on-identical-second-call.json,packages/llm/test/fixtures/recordings/openai-responses/gpt-5-5-drives-a-tool-loop.json,packages/llm/test/fixtures/recordings/openai-responses/gpt-5-5-streams-text.json,packages/llm/test/fixtures/recordings/openai-responses/gpt-5-5-streams-tool-call.json,packages/llm/test/fixtures/recordings/openai-responses/openai-responses-gpt-5-5-image-tool-result.json,packages/llm/test/fixtures/recordings/openai-responses/openai-responses-gpt-5-5-reasoning-continuation.json,packages/llm/test/fixtures/recordings/openai-responses/openai-responses-gpt-5-5-reasoning.json,packages/opencode/src/agent/agent.ts,packages/opencode/src/permission/reviewer/service.ts,packages/opencode/src/session/llm.ts,packages/opencode/src/session/llm/request.ts,packages/opencode/test/agent/agent.test.ts,packages/opencode/test/permission/reviewer-service.test.ts,packages/opencode/test/session/execute.test.ts,packages/opencode/test/fixtures/recordings/session/native-openai-oauth-tool-loop.json,packages/opencode/test/fixtures/recordings/session/native-zen-tool-loop.json"` | exit 0；静态选择22文件，13个代码文件规则检查通过；选中的TUI 11文件128 pass |
| `packages/core` | `bun test test/permission.test.ts --timeout 30000 --only-failures` | 18 pass、0 fail、351 assertions |
| `packages/core` | `bun typecheck` | exit 0 |
| repository root | `git diff --check` | exit 0 |

原回合门禁中的Core、LLM、opencode全量由其既有策略转交preflight，未将其标为本次重新执行；之前完整回归及审计执行结果保留。最终生产增删70行、测试154行、录制26行，总250行。返工后任务差异指纹为 `56b964f57d0d30cb9935926c523bb4da3e408e3b`。第3轮实现审查已放行，以下为审计员完整最终报告原文。

### Round 3 Verbatim

````text
## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻断问题。首次完整门禁触及5分钟执行上限；相同命令将上限延至10分钟后通过，未修改门禁配置或检查范围。

## Follow-up

保留 R2 的既有后续事项：

- 本账号及第三方端点的实际缓存命中率和成本收益。
- 第三方非 GPT Responses 的既有 SDK 角色推断行为。

## Rejected speculation

未知供应商可能拒绝 `developer`、Codex 必须携带顶层 `instructions`、API Key 的既有 remove 行为需要顺带修复，均继续排除出本次阻断范围。

## Requirement and traceability coverage

本轮重新核对了原始完整需求、R2、全部22个任务文件的差异及相关调用链，审计范围保持完整。

**相对上轮的代码增量**仅为 `packages/core/test/permission.test.ts:890` 的：

```ts
return yield* Effect.void
```

该语句位于两种认证场景的循环之后，统一正常结束的返回形式；所有计量断言、失败分支和生产行为保持不变。修正直接满足 consistent-return 门禁，没有增加生产概念或扩张设计。

| 不变量 | 核验结果 |
|---|---|
| I1／I2 固定规则保留及发送编码 | 六个宿主入口继续使用 system，SDK 与原生协议承担编码；初始 developer 与 chronological update 的边界保持。 |
| I3 认证、权限及执行行为 | 凭据、别名、地址、账号头、流式选择、取消和权限路径保持上轮已验证行为。 |
| I4 证据隔离与显式配置 | user 证据、独立 instructions、最终 HTTP 正文及配置覆盖路径保持。 |
| I5 计量与压缩 | 本轮 Core 回归重新通过；计量测试继续覆盖 OAuth 和非 OAuth 两种场景。 |
| I6 预算 | 7个生产文件、生产增删70行；测试154行、录制26行，总250行；未新增代码文件。 |
| I7 OAuth remove 保护 | 两个既有准备边界的 hook 后保护保持，API Key 行为保持。 |

**本轮执行验证：**

| 检查 | 结果 |
|---|---|
| 22文件完整 stop 门禁 | 通过；静态规则检查通过，TUI 选中11文件、128 pass |
| Core 第18节5文件回归 | 150 pass、0 fail、2805 assertions |
| Core `bun typecheck` | exit 0 |
| 九份录制逐项语义检查 | 13次请求仅改变批准的规则位置／角色；响应、headers、usage 不变 |
| 任务范围 `git diff --check` | 通过 |

门禁按既有策略将 core、llm、opencode 的全量测试交给 preflight。本轮复用上轮直接执行且仍适用的 opencode 994 pass、llm 332 pass、其余两包类型检查及 S1 捕获结果；这些对应路径的代码差异保持不变。

## Primary-path and fallback verdict

**通过。** R2 的主路径修复保持完整，六处搬运及专属计量逻辑已删除。本轮返工仅统一测试返回形式，新增备用成功路径和生产诊断面均为0%。

## Code quality verdict

**通过。** consistent-return 门禁已解除；修正位于原测试内部，没有提前结束循环、跳过断言、削弱失败检查或引入无关修改。当前差异满足文件数、行数、类型检查和适用门禁要求。

## Release verdict

**APPROVE — 放行 R2 第3轮返工后的当前实现差异。**

固定基线为 `eef5142e3ba643a7d64d3a3be2636a0fc8e81fa4`；验证前后任务差异指纹均为：

```text
56b964f57d0d30cb9935926c523bb4da3e408e3b
```

实现审计已放行。canonical plan 记录的交付终态还包含提交，后续由主流程执行并记录提交结果。
````

### Commit Formatting Evidence

实际commit-msg门禁另检出3处added-line-length。只展开本次修改的Agent映射、OAuth remove赋值和Agent测试响应构造，没有改表达式、断言或控制流。
用TypeScript AST逐节点比较格式前后源码的kind与全部叶子文本，忽略排版及可选尾逗号，三文件均完全一致；其余19个任务文件保持第3轮审计内容。

| File | 第3轮已批准blob | 格式后blob |
| --- | --- | --- |
| `packages/opencode/src/agent/agent.ts` | `e653ce2ac73d7d6a602b81252a57c7d0eb9c4ad8` | `a4c0f3e5d1b32cc00cd0ee385cba952dec669db2` |
| `packages/opencode/src/session/llm/request.ts` | `7b01e65b974d65fed57051ec1eae2d2a8375797c` | `9c7211d110533b5ccdc46de9afe883d566e72945` |
| `packages/opencode/test/agent/agent.test.ts` | `69e94a6c42e57327745d92d507cdbece2cece7db` | `f700dc143d2004c62fcffaa1c643261b5362a7e7` |

`bun test test/agent/agent.test.ts test/session/execute.test.ts --test-name-pattern 'OAuth agent generation preserves|execute catalog preserves final system' --timeout 30000 --only-failures` 在packages/opencode执行，2 pass、187 assertions。
直接调用既有 `stagedSize(process.cwd(), "fix(opencode): 修复 Responses 固定规则的缓存位置", {})` 得到hits=[]、notes=[]；`git diff --cached --check`通过。
格式后生产增删76行、测试161行、录制26行，总263行。暂存区任务差异指纹为 `15324cdb2f9f9def3737acaeec3ea5e15f02db85`。
用户授权将阻碍提交的既有TUI导出改动stash并在提交后恢复；从工作区临时移除的改动只有packages/tui/package.json，引用为 `07c90cbd23a1b0061b9c790ebfe5e55102e3a581`。该stash同时保存了当时暂存的plan快照，恢复时只定向恢复TUI文件，保留当前审计记录。未提交的Kettu脚本依赖该导出，故stash期间packages/opencode的bun typecheck报TS2307；交付前恢复原导出并重跑该检查，不修改这些无关脚本。

### Round 3 Formatting Addendum Verbatim

同一Invocation，完整原始范围，第3轮非材料性排版记录补充：

````text
## Blocking findings

No blocking findings.

## Non-blocking findings

三处修改均为**非材料性排版调整**，第3轮实现审计结论继续适用，无需修改 R2 的设计 revision。

一项记录措辞可修正：stash 对象还保存了当时的 plan 快照；“只 stash TUI”宜限定为从工作区临时移除的改动，恢复时保留当前审计记录。

## Follow-up

当前工作区的 `bun typecheck` 实际返回 exit 2，唯一错误为：

```text
script/kettu-server.ts(3,37): TS2307
Cannot find module '@opencode-ai/tui/util/parse-goal-slash'
```

已核对该未提交脚本的导入，以及 stash 中对应的 TUI export。当前 TUI package 与 HEAD 一致；该错误来自临时移除的既有导出，当前任务差异没有新增或加重此路径。**恢复导出并重跑类型检查仍是交付步骤。**

线上缓存收益等既有 Follow-up 保持。

## Rejected speculation

沿用第3轮已记录的分类；本次排版未引入新的边界、兼容路径或备用成功路径。

## Requirement and traceability coverage

原始完整需求、I1–I7 和全部22个任务文件仍在覆盖范围。独立核验结果如下：

| 核验项 | 结果 |
|---|---|
| 三个格式前后 blob | TypeScript AST 节点 kind 与全部叶子文本逐项相同 |
| 其余19个文件 | 将三处格式后内容回代为原批准 blob，完整差异指纹精确还原为 `56b964f57d0d30cb9935926c523bb4da3e408e3b` |
| Agent／聊天定向回归 | 2 pass、0 fail、187 assertions |
| 既有 `stagedSize` 检查 | `hits=[]`、`notes=[]`，added-line-length 门禁解除 |
| 暂存区 `git diff --check` | 通过 |
| 文件与预算 | 7个生产文件；生产76行、测试161行、录制26行，总263行，均在上限内 |

因此，规则内容、控制流、断言、权限、计量、压缩及发送路径保持第3轮已批准行为。

## Primary-path and fallback verdict

**通过。** 排版未改变既有主路径，新增备用成功路径和生产诊断面均为0%。

## Code quality verdict

**通过本次排版核验。** 三处新增行长度问题已解除，未修改表达式、断言或控制流。当前工作区的 TS2307 按上述独立原因保留为待完成复验，不能记录为本轮类型检查通过。

## Release verdict

**APPROVE — 第3轮实现放行结论适用于当前 R2 暂存差异。**

最终指纹已直接核验：

```text
15324cdb2f9f9def3737acaeec3ea5e15f02db85
```

该指纹对应：

```text
git diff --cached --no-ext-diff --binary HEAD -- packages/core packages/llm packages/opencode
```

整体交付仍须完成提交、恢复临时移除的 TUI 导出，并复验原工作区类型检查。
````
