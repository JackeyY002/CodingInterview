# CodingInterview · Roundtable

本机运行的 SDE 算法模拟面试平台：**英文实时语音、Java 21 编程、严格模拟、中文复盘**。

## 启动

需要 Node.js **22.13 或更新版本**、npm、Docker Desktop，以及可访问所配置模型的 OpenAI API 账户。

```sh
npm install
cp .env.example .env.local
docker pull eclipse-temurin:21-jdk
```

在 `.env.local` 中填写 `OPENAI_API_KEY`，启动 Docker Desktop，然后运行：

```sh
npm run dev
```

打开 [http://127.0.0.1:3000](http://127.0.0.1:3000)。服务默认只监听本机地址。修改环境变量后需要重启服务。

生产构建也可在本机运行：

```sh
npm run build
npm start
```

未配置 API Key 时，题库、代码编辑、Java 执行和历史记录仍可使用。语音连接会明确显示待配置；复盘保留真实测试结果，尚未评估的维度标为“未充分观察”。不会使用预设对话冒充实时面试。

## 面试流程

默认 45 分钟：开场 3 分钟、题目澄清 5 分钟、方案讨论 7 分钟、实现 18 分钟、测试 7 分钟、延伸收尾 5 分钟。阶段可以提前推进，程序计时不会倒退；模型不能自行结束面试。

- 浏览器 WebRTC 双向语音，语义断句、随时打断、静音和英文字幕。
- 程序决定何时响应；代码同步本身不触发发言。思考停顿和持续打字不会触发频繁催促。
- 只有明确求助时才释放一级提示，最多三级，提示请求可重试且不会重复消耗级别。
- Monaco Java 编辑器，本地静态资源，无 CDN 依赖；严格模式关闭代码建议与 AI 补全。
- 样例与自定义 JSON 测试。自定义用例可省略 `expected`，此时只展示实际输出，不假定通过。
- 每次运行绑定不可变代码版本；后续修改会明确提示结果来自旧版本。
- 隐藏测试、题目标签、参考解法和评分在结束后开放。
- 对话记录、代码版本、运行结果、提示记录和 API 用量均可回看。

## 保存与恢复

SQLite 默认保存在 `data/interviews.sqlite`。数据库、环境变量、依赖和运行缓存不进入 Git。

代码在编辑暂停后保存；写入失败时浏览器保留草稿。不同页面修改同一版本时，会要求选择保留哪个版本，避免自动覆盖。语音事件使用带 ID 的浏览器持久队列，恢复连接后重试并去重。断线时暂停面试；没有心跳的连接最多累计 15 秒后暂停。

默认**不保存原始录音**。模型生成的面试官字幕不一定与已播放音频完全一致，被打断的发言会标注。候选人的转录失败会记录为证据缺口，不据此猜测其表现。

历史记录可以删除；删除会级联清理该场面试的快照、事件、运行记录和报告。保留的浏览器草稿也会由删除操作清理。

## 把反馈带入下一场

在结束后的复盘中，可以选择一条建议并创建同题目标练习，也可以手动填写一个目标。目标会冻结当时的标题、动作、来源会话、复盘时间、手册版本和证据 ID，随新场保存到现有 SQLite 会话 JSON 中。刷新、重启和从历史继续时仍可看到目标；普通新练习不会自动继承它。重复的创建请求使用同一请求编号时只创建一场，复盘更新后旧页面的建议选择会要求先刷新。

目标练习结束后可以对照来源场和本场各自的对话时间、代码版本、快照和运行记录。后续重生成来源复盘不会改写已选目标。删除来源面试会清理新场中复制的来源反馈和证据链接，并标为不可比较；新场自己的对话、代码、运行和自评继续保留。不会按练习次数、自评或一次测试通过自动标记“已掌握”。未观察到的表现也不会被当成已确诊弱点。

复盘先提供可保存的“自评 / 纠错记录”，参考解法与含解法的面试手册默认折叠，按需展开。自评和手动目标明确标为用户填写；它们及上场训练目标都不会传给新场评分模型作为表现证据。没有完整 AI 报告时，已有目标、自评和自己的证据仍可使用。

## Java 沙箱

每次运行使用独立的 `eclipse-temurin:21-jdk` 容器，结束后删除：

- 无网络；非 root 用户；只读根文件系统；移除 Linux capabilities。
- 仅以只读方式挂载本次 Java 文件和测试输入，不挂载项目、主机凭据或 Docker socket。
- 1 CPU、512 MiB 内存、96 进程限制、128 MiB 临时目录。
- 编译最长 15 秒，单用例最长 3 秒；外层监督总时限并终止异常容器。
- 候选人 stdout 限制为每用例 8 KiB，总输出也有限额。
- 实际区分通过、结果不符、编译错误、运行异常、超时、输出超限和环境不可用。

容器需要预先拉取；应用运行代码时不会自动联网下载镜像。首次检查未就绪时，点击首页的环境重新检测。

## LeetCode 精选题库

20 道 LeetCode 经典面试题：5 道简单、15 道中等，选自官方 [Top Interview 150](https://leetcode.com/studyplan/top-interview-150/) 和 [LeetCode 75](https://leetcode.com/studyplan/leetcode-75/)。覆盖数组／哈希、双指针／滑动窗口、栈、二分、链表、树／图和动态规划。每题保留原题名称、题号、链接与标准 Java 方法签名。选择依据是官方面试题单，不代表某家公司近期出题频率或面试命中保证。

题库位于 `src/lib/leetcode-problems.ts`，公开原题约定核对日期为 2026-12-27。应用展示独立撰写的英文题意摘要，完整题面通过原题链接查看；160 个本地样例／隐藏检查、Java 参考实现、三级提示、面试手册和中文讲解由本项目维护，不冒称 LeetCode 官方判题数据。

简单题：#1 Two Sum、#242 Valid Anagram、#35 Search Insert Position、#206 Reverse Linked List、#104 Maximum Depth of Binary Tree。

中等题：#209 Minimum Size Subarray Sum、#3 Longest Substring Without Repeating Characters、#15 3Sum、#56 Merge Intervals、#739 Daily Temperatures、#33 Search in Rotated Sorted Array、#875 Koko Eating Bananas、#19 Remove Nth Node From End of List、#437 Path Sum III、#207 Course Schedule、#200 Number of Islands、#322 Coin Change、#198 House Robber、#300 Longest Increasing Subsequence、#11 Container With Most Water。

运行器使用题目自带的可信调用表达式调用 `Solution` 方法；自定义测试只提供数据，不能改写调用表达式。Two Sum 接受任意索引顺序，3Sum 接受三元组内外的任意顺序但拒绝重复结果，Merge Intervals 接受区间顺序变化但不交换端点。原始运行输出保持不变，便于复盘定位。

`src/lib/legacy-problems.ts` 和旧手册只用于读取历史面试，保留当时的题意、代码版本与评分依据，不再进入新建面试的题库。历史复盘的重练入口转到对应 LeetCode 题。

预置辅助类型：

```java
class ListNode { int val; ListNode next; /* 无参、单值、值+next 构造器 */ }
class TreeNode { int val; TreeNode left, right; /* 无参、单值、完整构造器 */ }
```

链表使用数组表示；二叉树使用层序数组（`null` 表示空节点）。空链表返回值规范化为 `[]`。#200 的 `char[][]` 使用嵌套单字符字符串数组，例如 `[["1","0"],["0","1"]]`。

## 复盘与证据

每道题现在有独立的面试手册：题意澄清、至少两种可讨论方案、六阶段追问条件、边界测试、六维评分锚点和延伸追问。共 60 组题目专属示范对话，以及 12 组通用面试行为示例。内容为编写的练习素材，尚未声称经过真人面试官认证。

语音面试只接收当前阶段所需的非解法指导，并明确示例不是真实对话证据。完整手册和题目专属示范对话在结束后的复盘页面开放；活动面试的公开题目接口不返回它们。

复盘通过独立的 Responses API 调用生成结构化中文报告，覆盖澄清、思路、复杂度、Java 实现、测试和英文表达。传入候选人转录、提示、近期代码快照和真实运行结果，并检查返回的证据 ID 与英文原话是否存在。

没有证据的维度强制标为“未充分观察”；不可验证的证据引用会使报告保留为部分复盘，允许重试。英文改写必须逐字匹配候选人的转录。测试通过不等于复杂度、沟通或所有输入上的正确性已被证明。反馈用于练习，不预测实际录取。

证据校验还区分来源：澄清、口头推理、复杂度分析和英文表达需要候选人转录；自动隐藏测试不能证明测试设计能力；最终实现不能仅凭旧代码版本的通过记录评分。模型判定有误而被校验修正的情况，会在质量评测中单独记录。

API 用量按提供方返回的 usage 事件记录，语音、转录和复盘分开保存并去重。界面显示 token 用量，不伪造美元费用。响应延迟以说话结束到音频开始播放衡量，工具等待另行记录；2 秒中位数是目标，需要真实麦克风、网络及账户实测。

## 配置

`.env.example` 列出可覆盖项：

- `OPENAI_API_KEY`：仅服务端使用，绝不能改为 `NEXT_PUBLIC_` 变量。
- `OPENAI_REALTIME_MODEL`：默认 `gpt-realtime-2.1`。
- `OPENAI_TRANSCRIPTION_MODEL`：默认 `gpt-transcribe`。
- `OPENAI_REVIEW_MODEL`：默认 `gpt-6.3-astra`。
- `JAVA_RUNNER_IMAGE`：默认 `eclipse-temurin:21-jdk`。
- `INTERVIEW_DB_PATH`：可选的本地数据库绝对路径。

仅做离线界面验证时，可在启动进程设置 `INTERVIEW_DISABLE_AI=1`。此开关让语音/复盘凭据入口直接返回未配置，不读取密钥文件；默认不设置时行为不变。配合独立的 `INTERVIEW_DB_PATH` 使用，避免触碰个人面试记录。该开关不影响本地 Java 执行，也不表示实际模型或语音已通过验收。

默认模型名称来自当前官方文档；账户必须有访问权限。语音与文本评估使用付费 API，费用属于配置的 API 账户。

项目 `.env.local` 中非空的 `OPENAI_API_KEY` 优先于启动终端继承的同名变量，避免旧凭据覆盖你的配置。环境检测显示“已配置”只表示发现了凭据；连接或评估时仍会实际验证，401 会明确提示更新密钥。

浏览器只能获得短期 Realtime 凭证；长期密钥不会返回到前端。API 验证本机 Host 和同源请求，拒绝跨站修改。此版本设计用于个人本机使用；公网部署需要另外实现账号和访问控制。

## 验证

```sh
npm run typecheck
npm test
npm run test:java
npm run build
```

`npm test` 验证会话计时、15 秒断线租约、45 分钟结束、不可变快照、冲突保护、提示权限、重复请求、同源保护、隐藏题解权限、语音请求结构和复盘证据验证。

`npm run test:java` 需要正在运行的 Docker。它在 Java 21 容器内执行所有 20 个参考解法与 160 个用例，并验证 3 组允许的答案顺序、编译失败、异常、死循环、超量输出、错误答案和隔离边界。

真实语音质量的人工验收：连接麦克风完成面试；测试说话中打断、思考停顿、编辑时保持安静、分级求助、断网重连、结束后引用原话的中文复盘。无 API Key 或麦克风的自动测试不能证明这些体验或延迟目标已达标。

## 关键实现

面试质量评测：`npm run eval:all` 默认不调用 API，检查 40 个面试场景及 8 个复盘场景的数据完整性。加 `--live` 才调用实际模型并记录结果、用量和待人工审核的报告。文本执行器可观察有上限的提示工具返回与续答；自动规则和 mock 检查通过不等于真人面试质量达标。命令、保留集和人工评审流程见 [evals/README.md](evals/README.md)。

额度不足与短时限流现在分别提示。`insufficient_quota` / `credit_balance_exhausted` 表示密钥所属 API 账户没有可用额度；调整月度预算上限不等于增加可用余额。此时 Java 练习、保存和真实测试结果仍可使用，AI 复盘保留为部分报告。

- `src/components`：首页、面试工作台、Monaco 编辑器、复盘和历史交互。
- `src/hooks/use-voice.ts`：WebRTC、人工可控的轮次、字幕、工具调用、持久事件队列。
- `src/app/api/[...path]/route.ts`：本地会话、快照、运行、提示、语音和报告接口。
- `src/lib/db.ts`：SQLite 与会话时钟、不可变快照、事件去重。
- `src/lib/runner.ts` / `java-harness.ts`：受限制的 Java 编译执行及 JSON 测试框架。
- `src/lib/interviewer.ts` / `review.ts`：严格面试规则、模型接入、证据校验。

官方接入资料：[Realtime WebRTC](https://developers.openai.com/api/docs/guides/voice-webrtc?voice-api=realtime)、[语义 VAD](https://developers.openai.com/api/docs/guides/realtime-vad)、[结构化输出](https://developers.openai.com/api/docs/guides/structured-outputs)、[Docker 资源限制](https://docs.docker.com/engine/containers/resource_constraints/)。
