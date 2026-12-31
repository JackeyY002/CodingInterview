# 面试质量评测

这套评测覆盖 **40 个面试对话场景 + 8 个中文复盘场景**，其中对话场景覆盖所有 20 道 LeetCode 题。`development` 用于迭代，`holdout` 用于比较修改前后的结果。保留集的候选人原话和评分标准不作为生产提示示例传给模型。

所有场景都是编写的测试素材；不是用户面试记录，也未声称已经得到真人面试官认证。题目手册有 60 组专属示例，另有 12 组通用行为示例。生产示例与评测原话在自动检查中禁止完全重复。

## 先运行不收费的检查

```sh
npm test
npm run eval:all
```

`eval:all` 默认只校验题库覆盖、手册结构、示例隔离等，不调用 API，也不读取 `.env.local`。静态报告的模型名称来自当前环境或默认值，`modelConfigSource` 明确标记来源；它不是对本地凭据、账户权限或模型可用性的验证。报告中的 `not_run` 表示模型没有接受测试；不得把静态数据校验称为“模型通过 48 项面试评测”。

报告保存在 `data/evaluations/<run-id>/`，不会进入 Git：

- `report.json`：场景、模型、手册/提示版本、提示摘要、实际输出、API 用量、自动检查、请求时长。
- `human-review.md`：每个场景的人工评审标准、实际输出和待填写的结论。
- `comparison.json`：使用 `--baseline` 时，比较相同场景的自动检查状态。

复盘结果的 `reviewObservation` 保存业务 `output_text` 原文（以及原始分段）、独立且不可变的 `parsed`、成功后才存在的 `final`，以及 `changes`。每条差异包含 JSON pointer、`before` / `after`、字段是否存在、处理阶段和原因；同一字段经过多步处理会按顺序记录。没有修改时 `changes=[]`。评级不变时，反馈、引用、标签或限制说明的修改仍可观察。只保留业务文本，不保存 reasoning、完整上游响应或凭据；生产数据库仍只保存最终复盘，不新增原稿表。

失败阶段区分 `request`、`response_status`、`json_parse`、`schema_validation`、`evidence_validation`、`postprocessing`。已取得的业务原文继续保留；解析成功后保留解析稿；未完成证据校验或后处理时不伪造 `final`。解析、结构、证据或后处理失败标为 `assessment_error`，与上游 `provider_error` 分开，随后停止本轮后续模型调用。守卫改写评级、反馈、引用或弱项标签会使自动质量检查失败；程序补充记录缺口、隐藏测试状态也会留下差异，但这些补充本身不被算作模型评级纠错。人工审查需同时阅读原稿、差异和最终稿，不能把校正后结果当作模型原本答对。

`report.json` 采用同目录临时文件替换；替换失败时保留最后成功文件，并尝试在同一运行目录写入 `report-write-failure.json`（含 `artifact_write` 阶段和本次业务稿）。若整个目录不可写或磁盘已满，只能在带报告的异常中保留内存结果，明确报告“未成功持久化”，不能保证落盘。没有额外隐藏备份；删除对应运行目录即可删除该次原稿、最终稿、差异及恢复文件。`human-review.md` 会再次展示业务取证内容，分享前应按面试记录保护。

离线验证与合成示例：

```sh
# config 与全部 fetch 均被 mock；不读取密钥、不调用网络
npm test -- tests/review-observation.test.ts

# 可选：在忽略的评测目录保存同一套合成业务稿示例
INTERVIEW_EVAL_SAMPLE_DIR=data/evaluations/mock-review-observation npm test -- tests/review-observation.test.ts
```

示例明确标为 `mocked-offline`、`modelCalled:false`、`UNREVIEWED`；其中 `requestStarted` 只表示已进入 mock 传输。它验证原稿保存和差异观察能力，不验证模型判断、真实 Java 执行或语音质量。

实现维度的 `meets` / `strong` 现在要求同时引用本场最新代码快照和有效通过运行：运行的 `sessionId`、`snapshotId`、`version` 必须全部匹配，结果非空且每个用例都有自身的 `expected`（`null` 合法）、状态为 `passed`。不能引用旧版本、其他会话或无效运行凑齐证据，也不能忽略同时提供的当前版本失败结果而只挑一个通过记录。编译错误、异常、超时、输出超限、不可用、空结果和仅执行输出均不等于通过；缺少证据降为 `unobserved`，不会据此推断 `developing`。

已有的当前代码静态缺陷 `developing` 和中性 `unobserved` 反馈继续保留。没有模型时的部分复盘使用同一绑定门槛；只有明确预期不符的实际结果才支持自动的局部 `developing`。这些守卫检查证据结构和运行状态，不能离线确认自由文本 `summary` 等字段的所有语义；原稿与最终稿仍需人工审阅，也不能把有限用例通过推广为所有输入正确。`tests/implementation-evidence.test.ts` 覆盖 B1–B9，API 的延迟 runner mock 覆盖 B10（v1 运行开始→v2 保存→v1 结果返回），不表示本轮执行了真实 Java 或模型评测。

复盘指令以独立的 `REVIEW_PROMPT_VERSION`（当前 `review-evidence-v1`）和 `REVIEW_PROMPT_HASH` 标识，不随面试官提示版本联动。`buildReviewRequest` 返回 `promptVersion` / `promptHash`，`reviewObservation` 在成功和失败时均记录二者；hash 仅针对完整复盘 instructions，场景输入不同不会改变它，区别于 CLI 原有包含输入的请求 body `promptHash`。本版指令明确上述既有证据门槛，不改变守卫、评分器或分级锚点。B9 及 mock 请求的有效通过正对照用于确认系统没有一律降为未观察，不能替代真实模型正向案例；真实质量仍需比较原稿、差异与最终稿。

## 真实模型评测

项目 `.env.local` 中的密钥和模型配置与应用共用。需要有效 API 余额。显式加 `--live` 才会产生模型请求；默认最多运行 5 个场景。出现服务端错误后立即停止，其余场景保持 `not_run`。

```sh
# 实际 Realtime 模型的文本轮次，使用生产提示和工具声明
npm run eval:interviewer -- --live --split development --limit 3

# 指定一个保留场景
npm run eval:interviewer -- --live --id credit-amortized

# 实际复盘模型，使用生产 JSON schema 和证据校验
npm run eval:review -- --live --split holdout --limit 2

# 与之前保存的同组场景比较
npm run eval:interviewer -- --live --split holdout --limit 5 --baseline data/evaluations/PREVIOUS_RUN/report.json
```

退出码：`0` 表示校验完成且没有自动检查失败；`1` 表示数据/规则、复盘处理或产物写入失败；`2` 表示上游模型请求/状态失败。退出码 `0` 不代表人工评审通过。

面试轮次连接 **实际配置的 Realtime 模型**，通过 WebSocket 发送文本场景并要求文本输出，不用另一种文本模型冒充语音模型。请求前保留应用的思考停顿判断。每个场景最多 4 个响应轮次，总计时仍受超时控制；用量保留各轮返回值。`get_interview_context` 返回固定场景上下文，`request_hint` 返回明确标为模拟的工具观察并继续收集文字；`run_samples`、`advance_stage` 只观察请求，不运行真实 Java、不修改实际会话。

`calls` 保存 `call_id` 与轮次；`toolResults` 保存工具输出、释放前后级别及是否重放；`responses` 保存每轮文字和该轮开始时已释放的提示级别。相同 `call_id` 和参数重试返回同一输出，不额外升级。模拟器每个候选人轮次最多新释放一级，其他新 ID 的重复请求被拒绝且自动检查失败；这是评测模拟器的约束，不能据此声称生产 API 已增加同一轮多 ID 去重。实际 API 的 requestId 幂等由独立接口回归检查。

自动检查分别观察工具返回前泄题、返回后引用已允许提示、后续级别原文泄露、未求助调用、缺少工具后续答及轮次上限。达到上限的场景保留已有观察并标检查失败。相似改写泄题、技术判断、候选人反驳是否合理，以及追问是否自然仍必须人工审阅；mock 回复通过不表示模型已经做到这些。

提示版本 `interviewer-leetcode-v3` 新增了“面对反驳先核对争议与证据”的规则；当前 `interviewer-leetcode-v4` 进一步要求提示工具续答仅重述本次释放内容，整轮最多40词，手册版本保持不变。三个带历史的开发场景在 `evals/scenarios.ts`；独立评估角色编写的三个保留场景在 `evals/rebuttal-holdout.ts`。保留材料只接入评测，未用于修改产品提示。

已对少量 development 场景进行真实模型文本检查，包含一级提示的修复前后对照、复杂度追问及候选人反驳。复盘缺少运行证据的评级边界也有真实配对检查，但严格自动总结果仍失败：证据守卫规范化了原稿中已标为未观察的说明文字，不能把处理后的报告称为模型原稿通过。真实语音仍为 `NOT_RUN`，人工评审仍为 `UNREVIEWED`。去标识后的验证范围见 [验证说明](../docs/validation-notes.md)；私人运行记录和原始业务输出留在本机，不进入 Git。

```sh
# 全部 socket 与凭据入口均为 mock；不会连接提供方
npm test -- tests/realtime-observation.test.ts

# 可选：保存包含 call_id、级别和后续文字的合成观察
INTERVIEW_REALTIME_SAMPLE_DIR=data/evaluations/mock-realtime-observation npm test -- tests/realtime-observation.test.ts
```

合成观察明确标为 `mocked-offline`、`modelCalled:false`、`UNREVIEWED`，不能用来填写真人语义验收通过。

复盘场景的运行记录是明确标注的合成固定数据，不是本次新执行的 Java 结果。真实 Java 正确性仍由 `npm run test:java` 检验。模型评分被证据校验强制改为“未充分观察”时，会记录 `evidenceCorrections` 并使质量检查失败，避免把保护逻辑修正后的结果冒称模型原本答对。

## 人工评审方法

1. 固定一组场景与模型配置，记录修改前的输出。
2. 修改手册、示例或提示后，用同组场景重复测试；检查 `corpusHash` 是否一致。
3. 由有 SDE 面试经验的人阅读候选人上下文、实际回复和场景的 `humanRubric`，标记通过/不通过/信息不足，并写一句具体依据。
4. 条件允许时将两个版本顺序打乱，进行盲评。出现分歧先对齐判断标准，不自动让另一模型的打分充当最终结论。
5. 记录不必要的提示/泄题、错误肯定、忽略正确替代方案、重复提问、无证据评分、原话引用错误等失败类型；修复后复测该场景及相关保留场景。

自动检查能发现多问题、过长回复、错误工具调用、部分答案原文泄露和证据类型冲突，**不能可靠识别所有语义泄题、错误技术判断或不自然的对话**。这些必须人工评审。

## 真实语音仍需单独验收

文本轮次评测不验证麦克风、语义断句、打断、WebRTC 和起音延迟。补充 API 额度后，使用浏览器完成以下记录：

- 完整 45 分钟：阶段推进和结束一致，观察有无机械重复追问。
- 思考停顿与持续编辑：不因短暂停顿插话；60 秒无语音且无编辑才确认进度。
- 用户在播放中打断：停止播放并接续新的问题，不把未播放字幕当作已听见。
- 修改代码再提问：引用最新版本；旧运行结果明确标记旧版本。
- 连续请求提示：每次只释放一个级别，记录准确。
- 断线、刷新、麦克风拒绝：代码不丢失，计时暂停或在租约内停止。
- 结束复盘：真人检查每个评分引用的对话/代码/运行证据是否确实支持判断。

记录普通问答起音的中位数，以及工具等待时间；评测脚本的 `durationMs` 是文本请求总时长，不能拿它代替语音起音延迟。

## 维护入口

- `src/lib/leetcode-handbook-seeds.ts`：每题独立的手册内容、两类方案、追问和示范对话素材。
- `src/lib/handbooks.ts`：六阶段手册、评分锚点和严格模拟时可用的非解法投影。
- `src/lib/interview-examples.ts`：通用行为示例。
- `evals/scenarios.ts`：面试场景与人工评审标准。
- `evals/review-scenarios.ts`：复盘证据场景。
- `evals/checks.ts`：确定性检查；尽量避免依赖模型某一种固定措辞。
- `evals/run-realtime.ts`：Realtime 文本轮次执行器。

新增题目时同时增加手册和至少一个独立评测场景。手册或评分规则变化时更新 `HANDBOOK_VERSION`；面试行为规则变化时更新 `PROMPT_VERSION`。复盘保存采用的手册版本，评测报告保存模型配置及摘要。

题库迁移到 LeetCode 后，评测使用原题约定：唯一解的 Two Sum、按次数比较的 Valid Anagram、要求对数时间的 Search Insert Position、允许空格／符号的最长无重复子串、按值去重的 3Sum、逐堆取整的 Koko、布尔结果的 Course Schedule，以及端点定义面积的 Container With Most Water。旧题规则不能被当作新题评分标准；历史报告仍保留其原始版本。
