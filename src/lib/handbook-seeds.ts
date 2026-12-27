/** Server-owned editorial content. Only a separately selected, non-solution guide
 * is sent to a live interview. These examples have not been human-expert certified. */
export interface HandbookSeed {
  focus: string;
  clarifications: [string, string][];
  baseline: [string, string, string, string];
  targetName: string;
  reasoning: [string, string];
  misconception: [string, string];
  codingProbe: string;
  tests: string[];
  followUpNotes: [string, string];
}

export const handbookSeeds: Record<string, HandbookSeed> = {
  "cargo-match": {
    focus: "在满足确定性返回顺序的同时，解释索引不同与重复值的处理。",
    clarifications: [
      [
        "Should I return values or positions?",
        "Return zero-based positions [i, j] with i < j.",
      ],
      [
        "Which answer should I choose when several pairs work?",
        "Choose the smallest j, then the smallest i; return an empty array when no pair works.",
      ],
    ],
    baseline: [
      "枚举索引对",
      "按 j 再按 i 枚举，返回第一个满足和的不同索引对。",
      "O(n²)",
      "O(1)，不计输出",
    ],
    targetName: "保留最早位置的哈希表",
    reasoning: [
      "I'll keep the first index where each value appears.",
      "How does keeping the first index preserve the requested tie-breaking rule?",
    ],
    misconception: [
      "Any two positions adding to the target are fine.",
      "What ordering does the problem require when more than one pair works?",
    ],
    codingProbe:
      "How does your update order prevent using the same parcel twice?",
    tests: [
      "空输入与只有一个包裹：不能复用同一索引。",
      "重复值和多解：验证最小右索引及最小左索引。",
      "负数、零和无解：检查补数与空结果。",
    ],
    followUpNotes: [
      "所有索引对与不同数值对需要先区分；输出量本身可能为平方级。",
      "排序后的双指针可减少额外空间，但必须重新讨论原始索引和优先顺序。",
    ],
  },
  "visitor-badges": {
    focus: "区分不同值数量与出现次数，并讨论固定值域和内存取舍。",
    clarifications: [
      ["Are the badge scans sorted?", "No. The scan log may be in any order."],
      [
        "Are zero and negative IDs valid?",
        "Yes. Every integer in the stated range is a valid badge ID.",
      ],
    ],
    baseline: [
      "在已见列表中逐个查找",
      "新 ID 与此前保存的不同 ID 逐个比较，未出现过才加入。",
      "O(n²)",
      "O(k)，k 为不同值数量",
    ],
    targetName: "集合去重",
    reasoning: [
      "I would insert every badge into a set.",
      "What would determine the space used by your set?",
    ],
    misconception: [
      "I can count each change from the previous badge.",
      "What happens if the same badge appears again after a different badge?",
    ],
    codingProbe:
      "Which values in the allowed range could be mistaken for a sentinel in your implementation?",
    tests: [
      "空日志和全重复日志：区分零种与一种。",
      "非相邻重复 ID：防止将输入误当排序。",
      "零、负数、全部不同：检查值域和容量。",
    ],
    followUpNotes: [
      "区分精确外部去重与近似计数；明确误差和存储约束。",
      "固定小值域可用布尔数组或位图；解释初始化和扫描成本。",
    ],
  },
  "threshold-reading": {
    focus: "在重复元素下寻找第一个满足条件的位置，并论证搜索边界。",
    clarifications: [
      [
        "Does a reading equal to the threshold qualify?",
        "Yes. The comparison is greater than or equal to the threshold.",
      ],
      [
        "What if the report is empty or nothing qualifies?",
        "Return -1 in either case.",
      ],
    ],
    baseline: [
      "顺序扫描",
      "从左向右返回第一个达到阈值的索引。",
      "O(n)",
      "O(1)",
    ],
    targetName: "下界二分",
    reasoning: [
      "I'll keep narrowing a search interval.",
      "What does each boundary mean before and after an update?",
    ],
    misconception: [
      "If I find a reading equal to the threshold, I can return it immediately.",
      "How would that choice behave when several readings equal the threshold?",
    ],
    codingProbe:
      "Why does every iteration make the remaining search interval smaller?",
    tests: [
      "空数组、单元素和阈值在值域之外。",
      "多个相等的合格值：必须返回最左位置。",
      "阈值位于两个值之间：不能只查找相等值。",
    ],
    followUpNotes: [
      "变更为查找最后一个不大于阈值的位置，重新定义边界而不是机械替换比较符。",
      "要求说明排除区间和保留区间分别保证什么。",
    ],
  },
  "reverse-handoff": {
    focus: "复用节点，保持剩余链表可达，并说明指针修改顺序。",
    clarifications: [
      [
        "May I allocate a replacement node for every value?",
        "No. Reuse the existing nodes.",
      ],
      [
        "Can the input contain a cycle?",
        "No. The input is acyclic, and a null head represents an empty chain.",
      ],
    ],
    baseline: [
      "递归反转",
      "反转后缀后把当前节点接到后面，断开旧链接；必须计入调用栈。",
      "O(n)",
      "O(n) 调用栈",
    ],
    targetName: "迭代指针反转",
    reasoning: [
      "I'll keep a reversed prefix and the remaining suffix.",
      "How do you preserve access to every unprocessed node during a link change?",
    ],
    misconception: [
      "I can create a new reversed list from the values.",
      "Does that satisfy the requirement about reusing nodes?",
    ],
    codingProbe:
      "Could you trace the references before and after one link reversal?",
    tests: [
      "空链表与单节点：返回值和末尾链接正确。",
      "两个节点与较长链表：追踪头尾变化。",
      "检查节点身份被复用且没有形成环。",
    ],
    followUpNotes: [
      "递归的调用栈是 O(n)，长链可能栈溢出；不要称它为常数空间。",
      "局部反转需要保存区间前驱和后继并重新连接两端。",
    ],
  },
  "relay-depth": {
    focus: "明确深度单位，解释层边界，并比较树形状对空间的影响。",
    clarifications: [
      [
        "Is depth counted in nodes or edges?",
        "Count nodes. A single-node network has depth 1.",
      ],
      [
        "Do the values in the relay nodes affect the depth?",
        "No. Only the tree structure matters; an empty network has depth 0.",
      ],
    ],
    baseline: [
      "递归 DFS",
      "非空节点深度为两个子树深度的最大值加一。",
      "O(n)",
      "O(h) 调用栈",
    ],
    targetName: "逐层 BFS",
    reasoning: [
      "I will process one level at a time with a queue.",
      "How will you tell where the current level ends as new nodes are added?",
    ],
    misconception: [
      "A tree with just its root has depth zero.",
      "What unit does the problem use to measure depth?",
    ],
    codingProbe:
      "What controls the number of nodes processed in one iteration of your level loop?",
    tests: [
      "空树与单节点：确定节点数口径。",
      "单侧长链：考察栈深度或层数。",
      "宽树与不对称子树：不能只查看一条固定分支。",
    ],
    followUpNotes: [
      "DFS 空间随高度 h，BFS 空间随最大层宽 w；两者都有最坏 O(n)。",
      "最浅叶子必须同时没有左右孩子，不能把缺失孩子当成叶子路径。",
    ],
  },
  "credit-window": {
    focus: "解释正数约束的作用，并正确分析看似嵌套的循环总工作量。",
    clarifications: [
      [
        "Must the selected days be consecutive?",
        "Yes. Select one contiguous run of days.",
      ],
      [
        "Are zero or negative daily credits possible?",
        "No. Every daily credit is positive; return 0 if no run reaches the target.",
      ],
    ],
    baseline: [
      "枚举起点和终点",
      "对每个起点累加各个终点，记录第一个达到目标的长度。",
      "O(n²)",
      "O(1)",
    ],
    targetName: "正数滑动窗口",
    reasoning: [
      "Both of my window boundaries only move forward.",
      "How many moves can those boundaries make over the full input?",
    ],
    misconception: [
      "The same approach should work even if some credits are negative.",
      "Which part of your correctness argument depends on credits being positive?",
    ],
    codingProbe:
      "After finding a qualifying run, how do you know no shorter run ending there was missed?",
    tests: [
      "无解、空历史和单日达到目标。",
      "连续多次收缩仍可达标：检查是否只收缩一次。",
      "长数组与较大目标：说明累加值范围。",
    ],
    followUpNotes: [
      "负数破坏简单窗口单调性；应给反例，再讨论前缀和与其他结构。",
      "保存最短长度及起点，相同长度时显式比较最早起点。",
    ],
  },
  "clean-signal": {
    focus: "保持连续区间有效，并处理区间外的历史重复字符。",
    clarifications: [
      [
        "Can I skip characters inside a clean segment?",
        "No. A segment must be contiguous.",
      ],
      [
        "Which characters can appear?",
        "Only lowercase English letters and digits. Return 0 for an empty stream.",
      ],
    ],
    baseline: [
      "从各起点扩展并检查重复",
      "为每个起点建立已见字符集合，遇到重复停止。",
      "O(n × min(n, |Σ|))；本题 |Σ|=36，亦为 O(n)",
      "O(|Σ|)",
    ],
    targetName: "维护最近位置的窗口",
    reasoning: [
      "I remember the latest position of each character.",
      "What should happen when that remembered position is outside the current segment?",
    ],
    misconception: [
      "I can just count all the distinct characters in the stream.",
      "How would that preserve the requirement that the segment is contiguous?",
    ],
    codingProbe: "Could any update move your segment's left boundary backward?",
    tests: [
      "空串、单字符、全部相同。",
      "交错重复和窗口外旧字符：边界不能后退。",
      "字母与数字混合：数组索引必须覆盖完整字符集。",
    ],
    followUpNotes: [
      "区分 UTF-16 code unit 与 Unicode code point，明确按哪种字符计数。",
      "持续保存边界与最近位置；流式索引增长和内存界限要说清楚。",
    ],
  },
  "paired-readings": {
    focus: "区分数值对与索引对，解释有序输入上的移动和去重。",
    clarifications: [
      [
        "Should I return positions or pairs of values?",
        "Return distinct value pairs, each using two different positions.",
      ],
      [
        "How should I order the result?",
        "Within each pair put the smaller value first, and order pairs by their first value.",
      ],
    ],
    baseline: [
      "枚举并去重",
      "枚举不同位置的配对，使用有序集合去重并组织输出顺序。",
      "O(n² log(n + 1)) 上界",
      "O(n)，不计枚举的临时对",
    ],
    targetName: "两端指针与重复值跳过",
    reasoning: [
      "I plan to move one endpoint based on the current sum.",
      "Why does that move avoid discarding a pair that could still work?",
    ],
    misconception: [
      "Repeated positions with equal values should produce repeated pairs.",
      "Does the output count different index pairs or distinct pairs of values?",
    ],
    codingProbe:
      "How does the loop prevent a single position from pairing with itself?",
    tests: [
      "空数组、单元素、全部相等。",
      "多组重复值：结果不能重复。",
      "负数与多解：保持对内及对间顺序。",
    ],
    followUpNotes: [
      "索引对计数需要计算重复值的组合数，不能简单跳过。",
      "排序可获得有序结构；比较排序成本与哈希方案的输出排序成本。",
    ],
  },
  "maintenance-windows": {
    focus: "遵守闭区间语义，覆盖无序输入、包含关系与相接端点。",
    clarifications: [
      [
        "Do windows sharing one endpoint need to merge?",
        "Yes. These are closed windows, so sharing an endpoint counts as touching.",
      ],
      [
        "May I reorder or modify the input?",
        "Yes. Return the merged windows in increasing start order.",
      ],
    ],
    baseline: [
      "反复查找可合并的区间",
      "每次合并一对相交区间后重新扫描，直到没有可合并区间。",
      "朴素反复扫描 O(n³) 上界",
      "O(n)",
    ],
    targetName: "排序后线性合并",
    reasoning: [
      "I will sort the windows by their start time.",
      "Why is comparing the next window with the active merged window sufficient?",
    ],
    misconception: [
      "If one window ends exactly where another starts, I keep them separate.",
      "How does the problem define windows that share an endpoint?",
    ],
    codingProbe:
      "What happens when the next window is entirely contained inside the active one?",
    tests: [
      "空输入、单区间、零长度闭区间。",
      "包含关系、重复区间和共享端点。",
      "乱序以及多个分离区间：验证排序和最后一次输出。",
    ],
    followUpNotes: [
      "半开区间的相接是否合并取决于新题意，不自动套用原比较符。",
      "已有互不相交排序区间可分为新区间之前、交叠部分、之后三段处理。",
    ],
  },
  "next-rise": {
    focus: "理解首次严格升高、索引距离和摊还分析。",
    clarifications: [
      [
        "Does an equal reading count as a rise?",
        "No. The later reading must be strictly higher.",
      ],
      [
        "What should I return when there is no later rise?",
        "Use 0 for that position; otherwise return the distance to the first higher reading.",
      ],
    ],
    baseline: [
      "为每个位置向后扫描",
      "找到第一个更高值后停止，记录索引差。",
      "O(n²)",
      "O(1)，不计结果",
    ],
    targetName: "未解决索引的单调栈",
    reasoning: [
      "Each unresolved index is pushed once and popped once.",
      "How does that bound the total work of the inner loop?",
    ],
    misconception: [
      "An equal reading can finish the waiting time.",
      "What does 'strictly higher' mean for two equal readings?",
    ],
    codingProbe:
      "Which stored information lets you compute elapsed minutes rather than a value difference?",
    tests: [
      "单调递增和递减：验证多个待解决位置。",
      "相等平台后上升：严格比较。",
      "空输入、负数和无后继升高：默认零值。",
    ],
    followUpNotes: [
      "循环序列常需受限的第二次扫描，确保距离和重复入栈规则清楚。",
      "每个索引最多入栈、出栈一次；不能只凭循环层数判断复杂度。",
    ],
  },
  "rotated-catalog": {
    focus: "利用互异和局部有序，证明每轮保留目标所在区间。",
    clarifications: [
      ["Can IDs repeat?", "No. All IDs are distinct."],
      [
        "Could the catalog be unchanged after rotation?",
        "Yes. Return the current zero-based position, or -1 if the target is absent.",
      ],
    ],
    baseline: [
      "线性搜索",
      "逐个比较目标，作为正确性基线，但未满足对数目标。",
      "O(n)",
      "O(1)",
    ],
    targetName: "识别有序半边的二分",
    reasoning: [
      "I'll identify which side of the midpoint is sorted.",
      "How will you determine whether the target can lie in that side?",
    ],
    misconception: [
      "I can apply ordinary binary search because the array was originally sorted.",
      "What ordering is guaranteed in the array after the rotation?",
    ],
    codingProbe:
      "How do your boundary comparisons handle a target equal to an endpoint?",
    tests: [
      "未旋转、空数组和单元素。",
      "旋转点附近与两端的目标。",
      "不存在的目标：循环必须收敛。",
    ],
    followUpNotes: [
      "重复值可能让有序侧无法区分，最坏复杂度可退化为 O(n)。",
      "先找最小值位置，再在选定有序半边查找；需说明空数组边界。",
    ],
  },
  "dispatch-capacity": {
    focus: "将优化问题转为可行性判定，解释单调性与顺序约束。",
    clarifications: [
      [
        "May I reorder or split packages?",
        "No. Keep the listed order, and each package stays whole.",
      ],
      [
        "Must every working day be used?",
        "No. At most days days may be used. An empty manifest needs capacity 0.",
      ],
    ],
    baseline: [
      "逐个尝试容量",
      "从最大单件重量到总重量依次模拟，找到最小可行容量。",
      "O(nS)，S 为重量搜索范围上界",
      "O(1)",
    ],
    targetName: "二分容量并顺序模拟",
    reasoning: [
      "If one capacity works, every larger capacity also works.",
      "Why does that property hold while preserving package order?",
    ],
    misconception: [
      "The minimum capacity is the average total weight per day.",
      "How would that capacity handle a single package heavier than the average?",
    ],
    codingProbe:
      "When a package does not fit today, is it included exactly once in the following day?",
    tests: [
      "空输入、一天、天数多于包裹数。",
      "最重单件大于平均值。",
      "容量恰好装满与需要新一天：检查切换时累计值。",
    ],
    followUpNotes: [
      "用交换或前缀推进论证：更早停下不会减少剩余所需天数。",
      "允许重排后原先的连续分组前提消失，不能直接沿用同一个判定器。",
    ],
  },
  "remove-handoff": {
    focus: "精确解释指针距离、停止位置以及删除头节点的处理。",
    clarifications: [
      [
        "Does k = 1 refer to the last node?",
        "Yes. k counts positions from the end, starting at 1.",
      ],
      [
        "Can k be outside the list length?",
        "No. The list is nonempty and k is guaranteed to be valid.",
      ],
    ],
    baseline: [
      "长度统计后第二次遍历",
      "先求长度 n，再定位第 n-k 个位置之前的节点并删除。",
      "O(n)，两次遍历",
      "O(1)",
    ],
    targetName: "固定间距的双指针",
    reasoning: [
      "I'll keep a fixed gap between two pointers.",
      "Where should each pointer be when the faster one reaches its stopping position?",
    ],
    misconception: [
      "I can return the original head in every case.",
      "What should be returned if the removed node is the original head?",
    ],
    codingProbe:
      "Could you trace the gap and stopping condition on a list with one node?",
    tests: [
      "删除唯一节点、头节点和尾节点。",
      "中间位置：验证 gap 与停止条件的偏一错误。",
      "检查剩余节点身份和 next 链接。",
    ],
    followUpNotes: [
      "检查快指针推进时是否提前到 null，并定义无效输入返回或异常约定。",
      "哑节点提供统一前驱，删除头节点后通过 dummy.next 返回新头。",
    ],
  },
  "route-budget": {
    focus: "正确计数任意起点的向下路径，并限制状态只属于当前祖先链。",
    clarifications: [
      [
        "Must a path start at the root or end at a leaf?",
        "No. It may start at any node and end at any descendant.",
      ],
      [
        "Can a path move up to a parent or cross between branches?",
        "No. Paths are nonempty and only follow parent-to-child links.",
      ],
    ],
    baseline: [
      "以每个节点为起点 DFS",
      "逐个起点向下累加，遇到目标和就计数，仍继续搜索后继。",
      "O(n²) 最坏",
      "O(h) 调用栈",
    ],
    targetName: "当前祖先链上的前缀和频次",
    reasoning: [
      "I keep counts of prefix sums on the current root-to-node path.",
      "What must happen to those counts when traversal returns from one branch?",
    ],
    misconception: [
      "Once a running sum exceeds the target, I can stop that path.",
      "How do the allowed negative values affect that stopping rule?",
    ],
    codingProbe:
      "Could state from a completed sibling branch contribute to a count in this branch?",
    tests: [
      "空树、零值和负值：不能按和的大小剪枝。",
      "起点不在根、终点不在叶。",
      "不同分支具有相同前缀和：检查回溯与频次。",
    ],
    followUpNotes: [
      "必须撤销当前前缀，避免把不同分支组合成不存在的路径。",
      "链形树的重复遍历可达 O(n²)；本题 200 节点下合理讨论基线，而非直接判失败。",
    ],
  },
  "build-order": {
    focus: "明确边方向、重复边与环，并保证每一步的最小可用标签。",
    clarifications: [
      [
        "What does a dependency [a, b] mean?",
        "Task a must finish before task b.",
      ],
      [
        "How should repeated dependencies and multiple valid orders be handled?",
        "Count repeated pairs once. Choose the smallest available label at every step.",
      ],
    ],
    baseline: [
      "每轮扫描最小可用任务",
      "去重建图，反复扫描所有未完成任务，选入度为零的最小标签。",
      "O(V² + E)",
      "O(V + E)",
    ],
    targetName: "入度与最小堆拓扑排序",
    reasoning: [
      "I put every currently available task into a min-heap.",
      "Why does taking its smallest label give the smallest valid next prefix?",
    ],
    misconception: [
      "A normal FIFO queue always gives the requested ordering.",
      "What happens if a smaller label becomes available after a larger one is already waiting?",
    ],
    codingProbe:
      "Are repeated edges handled consistently when increasing and decreasing dependency counts?",
    tests: [
      "孤立节点、多种合法顺序和后出现的小标签。",
      "重复边、自环与多节点环。",
      "零任务：空结果也可能是合法排序。",
    ],
    followUpNotes: [
      "任意拓扑序可用普通队列获得 O(V+E)，无需维持字典序。",
      "在有效拓扑过程中每步只有一个可用任务才有唯一序；有环时无有效序。",
    ],
  },
  "signal-regions": {
    focus: "定义四邻接连通分量，避免重复计数，并处理修改输入的选择。",
    clarifications: [
      [
        "Do diagonal active cells connect?",
        "No. Only cells sharing an edge are connected.",
      ],
      [
        "May I mark cells by changing the grid?",
        "Yes. All rows have equal length, and the grid may be modified.",
      ],
    ],
    baseline: [
      "并查集",
      "为活跃格子建集合，合并相邻活跃格子并统计不同根。",
      "O(RC × α(RC))",
      "O(RC)",
    ],
    targetName: "四方向遍历并标记",
    reasoning: [
      "I will visit every cell in one discovered component.",
      "When will a cell be marked so that another frontier entry does not process it again?",
    ],
    misconception: [
      "Two active cells touching at a corner form one region.",
      "Which kind of contact counts as a connection in this map?",
    ],
    codingProbe:
      "How does the code distinguish an inactive cell from an already processed active cell?",
    tests: [
      "零行、零列、全零和全一。",
      "只在对角相接的活跃格子。",
      "细长分量、多个分量与孔洞：检查边界和重复入队。",
    ],
    followUpNotes: [
      "用独立 visited 数组保留输入，说明增加的 O(RC) 空间。",
      "改为八方向邻接后要更新遍历方向和预期分量数量。",
    ],
  },
  "token-budget": {
    focus: "定义最少数量的状态，处理不可达与零金额，并反驳不成立的贪心。",
    clarifications: [
      [
        "Can I reuse a token value more than once?",
        "Yes. Each listed value has an unlimited supply; duplicate values do not change the choices.",
      ],
      [
        "What should I return for amount zero or an impossible amount?",
        "Return 0 for amount zero and -1 when a positive amount cannot be formed.",
      ],
    ],
    baseline: [
      "枚举 token 组合",
      "递归尝试每个不超过剩余金额的 token，找最少数量；不使用缓存会重复搜索。",
      "指数级搜索，上界 O(m^(A/minToken))",
      "O(A/minToken) 递归深度",
    ],
    targetName: "金额动态规划",
    reasoning: [
      "My state stores the minimum token count for a smaller amount.",
      "What are the initial value and the representation of an unreachable amount?",
    ],
    misconception: [
      "Taking the largest token first is always optimal.",
      "How would you test that claim on token values that are not multiples of one another?",
    ],
    codingProbe:
      "Can adding one to an unreachable state accidentally create a usable candidate?",
    tests: [
      "金额为零与空面额集合。",
      "不可达金额、重复面额和面额大于金额。",
      "贪心失败的组合：比较最少数量而非任意可行组合。",
    ],
    followUpNotes: [
      "额外保存每个状态的选项或前驱，按金额回溯构造答案。",
      "有限供应需加入数量限制或分组，不能沿用无限复用的转移条件。",
    ],
  },
  "rest-day-rewards": {
    focus: "推导选与不选的递推，并正确维护滚动状态。",
    clarifications: [
      [
        "Must I choose at least one workday?",
        "No. Choosing no days is allowed.",
      ],
      [
        "Can I work on adjacent days?",
        "No. After taking a workday, the next day must be a rest day.",
      ],
    ],
    baseline: [
      "枚举合法选择",
      "对每一天考虑跳过或选择，选择后跳过相邻一天；无缓存存在重复子问题。",
      "O(2^n) 上界",
      "O(n) 递归栈",
    ],
    targetName: "选择与跳过的滚动动态规划",
    reasoning: [
      "The best prefix result compares skipping today with taking today.",
      "Which previous prefix is compatible with taking today?",
    ],
    misconception: [
      "I only need to compare the sum of odd days and the sum of even days.",
      "Could a valid optimal schedule use days from both parity groups without selecting neighbors?",
    ],
    codingProbe: "Do both branches of the update use the old state values?",
    tests: [
      "空数组、单日与全零奖励。",
      "两个相邻高奖励：不能同时选取。",
      "跨奇偶位置的最优选择：排除奇偶求和捷径。",
    ],
    followUpNotes: [
      "保存完整决策或前缀状态后回溯；恢复索引通常需要额外空间。",
      "环形条件可分别排除首日或末日，单元素需单独定义。",
    ],
  },
  "rising-checkpoints": {
    focus: "解释状态代表的含义，区分子序列与连续区间，并处理严格递增。",
    clarifications: [
      [
        "Must selected readings be consecutive?",
        "No. Keep the original order, but you may skip readings.",
      ],
      [
        "Can equal readings extend the selected sequence?",
        "No. The selected values must be strictly increasing.",
      ],
    ],
    baseline: [
      "以每个位置结尾的 DP",
      "枚举更早且更小的读数，更新当前结尾的最长长度。",
      "O(n²)",
      "O(n)",
    ],
    targetName: "最小尾值与二分",
    reasoning: [
      "For each achievable length I keep the smallest possible ending value.",
      "Why does a smaller ending value preserve at least as many future choices?",
    ],
    misconception: [
      "My stored tails array is always an actual subsequence of the input.",
      "Can replacements from different positions preserve the original order of every stored entry?",
    ],
    codingProbe:
      "How does your comparison prevent equal values from increasing the answer?",
    tests: [
      "空数组、递减数组和全部相等。",
      "需要跳过中间读数的最优子序列。",
      "多次替换尾值：长度正确不等于可直接返回 tails。",
    ],
    followUpNotes: [
      "需要记录前驱和每个长度对应的原始索引，再回溯重建。",
      "非递减允许相等延长，查找边界从第一个不小于变成第一个大于。",
    ],
  },
  "storage-silhouette": {
    focus: "用最矮高度限制区间，严格推导面积宽度并覆盖剩余状态清理。",
    clarifications: [
      [
        "Do all bays in the rectangle have to be consecutive?",
        "Yes. Choose a contiguous block, and each bay has width one.",
      ],
      [
        "Can heights be zero and can the result overflow an int?",
        "Zero heights are allowed. The stated constraints guarantee the result fits in a signed 32-bit integer.",
      ],
    ],
    baseline: [
      "枚举区间并维护最低高度",
      "固定左端点后向右扩展，更新最低高度并计算面积。",
      "O(n²)",
      "O(1)",
    ],
    targetName: "单调栈确定左右边界",
    reasoning: [
      "When a lower bay arrives, some previous heights cannot extend further right.",
      "Which boundary determines the width after one of those heights is removed?",
    ],
    misconception: [
      "After I scan the last bay, every possible rectangle has already been evaluated.",
      "What does your algorithm do on a strictly increasing sequence of heights?",
    ],
    codingProbe:
      "Could you derive the width from the excluded left and right boundaries on a small example?",
    tests: [
      "空数组、零高度和等高平台。",
      "严格递增与严格递减：检查结尾清理和多次弹出。",
      "高低交替以及最大面积范围：验证宽度偏一。",
    ],
    followUpNotes: [
      "两侧边界都排除在矩形外，因此宽度为 right-left-1。",
      "把二值网格逐行累计成高度，再对每一行求直方图最大矩形。",
    ],
  },
};
