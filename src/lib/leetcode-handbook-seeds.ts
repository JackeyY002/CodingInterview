import type { HandbookSeed } from "./handbook-seeds";

/** Independently authored interviewer guidance for the linked LeetCode tasks.
 * These demonstrations are coaching material, never candidate evidence. */
export const leetcodeHandbookSeeds: Record<string, HandbookSeed> = {
  "lc-1": {
    focus: "唯一解、不同索引和顺序无关的返回约定；解释查找与更新的先后。",
    clarifications: [
      [
        "Should I return positions or values?",
        "Return two zero-based indices of distinct elements; either order is accepted.",
      ],
      [
        "Can there be no answer, or several answers?",
        "The input guarantees exactly one valid pair.",
      ],
    ],
    baseline: [
      "枚举不同索引对",
      "枚举 i < j，找到和等于 target 的唯一一对。",
      "O(n²)",
      "O(1)，不计输出",
    ],
    targetName: "哈希表查找补数",
    reasoning: [
      "I'll look for the complement among values I have already seen.",
      "Why does checking previously seen elements prevent reusing an index?",
    ],
    misconception: [
      "If target is twice nums[i], I can return i twice.",
      "What does the distinct-element requirement mean for those two indices?",
    ],
    codingProbe:
      "What information is available before you record the current element?",
    tests: [
      "两个相同值：位置不同，不能复用一个元素。",
      "负数和零：补数查找不依赖正数。",
      "反向返回索引也应通过；输入保证唯一解。",
    ],
    followUpNotes: [
      "先澄清返回一个还是全部解，以及按索引还是值去重；不把延伸规则加回主问题。",
      "双指针可以使用排序性；若先排序，保留原始索引并计入排序成本。",
    ],
  },
  "lc-242": {
    focus: "字符重排保留的是出现次数；利用明确的小写英文约束。",
    clarifications: [
      [
        "Do repeated letters matter?",
        "Yes. Every letter must occur the same number of times in both strings.",
      ],
      [
        "Should I handle uppercase letters or spaces?",
        "For the main problem, both strings contain only lowercase English letters.",
      ],
    ],
    baseline: [
      "排序比较",
      "将两个字符串转成字符数组，分别排序后比较。",
      "O(n log n + m log m)",
      "O(n + m)，保存字符数组",
    ],
    targetName: "字符频次差",
    reasoning: [
      "I would balance the counts from the two strings.",
      "Why does a zero balance for every character prove they are rearrangements?",
    ],
    misconception: [
      "If both strings have the same set of letters, they are anagrams.",
      "What information about repeated letters does a set preserve?",
    ],
    codingProbe: "What does each count represent after processing a prefix?",
    tests: [
      "相同字符集合但次数不同。",
      "长度不同与单字符输入。",
      "全重复字符及完全相同的字符串。",
    ],
    followUpNotes: [
      "先确定 Unicode 码点、规范化和大小写语义；Java char 不是完整 Unicode 码点。",
      "排序串或频次向量作为规范键，说明时间和空间。",
    ],
  },
  "lc-35": {
    focus: "返回已有位置或插入位置，包含末尾 n；主问题明确要求对数时间。",
    clarifications: [
      [
        "What if target is larger than every element?",
        "Return nums.length, the insertion position after the last element.",
      ],
      [
        "Can the sorted array contain duplicates?",
        "No. Its values are distinct, and the array is nonempty.",
      ],
    ],
    baseline: [
      "顺序定位",
      "找到首个不小于 target 的位置，否则返回 n；结果正确，但 O(n) 不满足题面 O(log n) 要求。",
      "O(n)",
      "O(1)",
    ],
    targetName: "二分插入位置",
    reasoning: [
      "I use a half-open interval to narrow the insertion position.",
      "What does each boundary rule out when target is absent?",
    ],
    misconception: [
      "If target isn't present, I return minus one.",
      "What output does the problem request for an absent target?",
    ],
    codingProbe:
      "How does every boundary update shrink the remaining interval?",
    tests: [
      "目标已存在，尤其首尾元素。",
      "目标在两个相邻元素之间。",
      "插入首位、末尾与单元素数组。",
    ],
    followUpNotes: [
      "重复值需先约定插入在相等元素前还是后，比较条件随之变化。",
      "明确循环不变量和终止时边界相等，避免仅展示运行结果。",
    ],
  },
  "lc-206": {
    focus: "改变链接时不丢失未处理后缀；区分节点复用和调用栈空间。",
    clarifications: [
      [
        "Can the list be empty?",
        "Yes. An empty input list should produce an empty list.",
      ],
      [
        "Do I return the new head?",
        "Yes. Return the head of the reversed linked list.",
      ],
    ],
    baseline: [
      "递归反转",
      "递归反转后缀，再把当前节点接到后缀末端并切断旧链接。",
      "O(n)",
      "O(n)，调用栈",
    ],
    targetName: "迭代修改链接",
    reasoning: [
      "I'll keep a reversed prefix and the unprocessed suffix.",
      "How do you preserve access to the suffix before changing a link?",
    ],
    misconception: [
      "Recursion uses constant space because each call has few variables.",
      "How many call frames can exist at the same time?",
    ],
    codingProbe:
      "Which reference still reaches the unprocessed nodes after this assignment?",
    tests: [
      "空链表和单节点。",
      "两个节点检查旧头的 next 是否清空。",
      "重复值和多节点，避免形成环或丢节点。",
    ],
    followUpNotes: [
      "递归需计入 O(n) 调用栈；接受正确递归方案，讨论深链表风险。",
      "局部反转要保留边界前驱与后继，再把新首尾连接回原链。",
    ],
  },
  "lc-104": {
    focus: "深度按节点数计算；接受 DFS 或 BFS，空间随树形状变化。",
    clarifications: [
      [
        "What depth should an empty tree have?",
        "Zero; a tree containing just the root has depth one.",
      ],
      ["Is the tree balanced?", "No balance assumption is given."],
    ],
    baseline: [
      "递归 DFS",
      "空节点为零，非空节点返回左右子树较大深度加一。",
      "O(n)",
      "O(h)，h 为树高",
    ],
    targetName: "按层 BFS",
    reasoning: [
      "I process all nodes from one level before advancing the depth.",
      "How do you distinguish the current level from newly enqueued children?",
    ],
    misconception: [
      "Every binary tree has logarithmic depth.",
      "What would the depth be if every node had only one child?",
    ],
    codingProbe: "Which nodes are counted as belonging to the same level?",
    tests: [
      "空树与根节点。",
      "单侧深链，区分节点数和边数。",
      "宽树与不平衡树，比较队列和递归栈。",
    ],
    followUpNotes: [
      "DFS 空间依赖高度，BFS 依赖最大宽度；不能都默认 O(log n)。",
      "显式栈保存节点与深度；避免系统递归深度限制。",
    ],
  },
  "lc-209": {
    focus: "正数使窗口收缩具有单调性；用总指针移动次数分析复杂度。",
    clarifications: [
      [
        "Must the subarray be contiguous?",
        "Yes. Return the minimum length of a contiguous subarray with sum at least target.",
      ],
      [
        "What if no subarray qualifies?",
        "Return zero. All array values and target are positive.",
      ],
    ],
    baseline: [
      "枚举起点并累加",
      "对每个起点向右累加到首次满足条件，记录最短长度。",
      "O(n²)",
      "O(1)",
    ],
    targetName: "正数滑动窗口",
    reasoning: [
      "Both of my window boundaries only move forward.",
      "How many times can each boundary advance over the entire run?",
    ],
    misconception: [
      "The nested while loop makes this quadratic even though neither pointer goes backward.",
      "Could you count total pointer advances instead of multiplying loop bounds?",
    ],
    codingProbe:
      "When do you record a valid window relative to removing its left element?",
    tests: [
      "单元素达到目标与完全无解。",
      "恰好等于目标及连续多次收缩。",
      "必须使用整个数组才能满足目标。",
    ],
    followUpNotes: [
      "允许负数会破坏单调性；可讨论前缀和与单调队列，先解释原逻辑为何失效。",
      "正数前缀和严格递增，可以为每个起点二分终点，O(n log n)。",
    ],
  },
  "lc-3": {
    focus: "连续子串、重复字符与窗口左界；输入不限于字母和数字。",
    clarifications: [
      [
        "Can spaces and punctuation appear?",
        "Yes. The input can contain English letters, digits, symbols, and spaces; comparisons are case-sensitive.",
      ],
      [
        "Is this a substring or a subsequence?",
        "A contiguous substring. Return its length; the empty string returns zero.",
      ],
    ],
    baseline: [
      "逐起点扩展",
      "每个起点独立记录字符，遇到重复停止；可讨论有限字符集对界的影响，但不能假定只有 36 种字符。",
      "O(n · min(n, |Σ|))，通用上界 O(n²)",
      "O(min(n, |Σ|))",
    ],
    targetName: "记录最近位置的滑动窗口",
    reasoning: [
      "I track the last position of each character and advance the left boundary.",
      "What happens when the previous occurrence lies outside your current window?",
    ],
    misconception: [
      "Only lowercase letters and digits are allowed, so there are 36 symbols.",
      "How do spaces, punctuation, and uppercase letters fit the stated input contract?",
    ],
    codingProbe: "Can this update ever move the left boundary backward?",
    tests: [
      "空串与全重复字符。",
      "重复位置在当前窗口左边时不能回退左界。",
      "空格、标点和不同大小写字符。",
    ],
    followUpNotes: [
      "放宽为至多 k 种字符时需维护窗口频次及不同字符数，不能仅检查最近重复位置。",
      "流式处理保存当前状态；讨论字符集大小和不能重新读取历史的影响。",
    ],
  },
  "lc-15": {
    focus: "三个不同索引、按数值三元组去重、输出顺序不限。",
    clarifications: [
      [
        "Do I return indices or values?",
        "Return unique triplets of values summing to zero, each using three distinct indices.",
      ],
      [
        "Does the output order matter?",
        "No. Neither the order of triplets nor the order of values inside a triplet matters.",
      ],
    ],
    baseline: [
      "枚举三索引并去重",
      "枚举 i < j < k，对满足条件的三元组排序后放入集合。",
      "O(n³)",
      "O(k)，k 为不同答案数",
    ],
    targetName: "排序与双指针",
    reasoning: [
      "After sorting, I fix one value and move two pointers for the remaining pair.",
      "Why can your pointer move discard candidates without missing a solution?",
    ],
    misconception: [
      "Different index triples should always create separate output entries.",
      "What does uniqueness mean for the returned value triplets?",
    ],
    codingProbe:
      "How do you avoid repeating the same value triplet after finding a match?",
    tests: [
      "同一三元组有多个索引组合。",
      "三个或更多零，只输出一个零三元组。",
      "无解、正负混合和数值边界。",
    ],
    followUpNotes: [
      "若返回索引三元组，不同索引组合不能按数值合并；重新讨论去重语义和输出规模。",
      "四数之和可固定两个值再双指针，讨论 O(n³) 和更大求和范围。",
    ],
  },
  "lc-56": {
    focus: "闭区间重叠，接触端点也合并；包含关系不能缩短覆盖范围。",
    clarifications: [
      [
        "Do intervals that share an endpoint merge?",
        "Yes. These are closed intervals, so sharing an endpoint counts as overlap.",
      ],
      [
        "Are intervals already sorted?",
        "No. Input order is arbitrary; output interval order is not significant.",
      ],
    ],
    baseline: [
      "反复寻找并合并重叠项",
      "维护互不重叠结果；插入一个区间时扫描并吸收所有重叠项。",
      "O(n²)",
      "O(n)，包括输出",
    ],
    targetName: "排序后扫描",
    reasoning: [
      "I sort by start and keep the interval currently being merged.",
      "Why can a gap let you finalize that interval?",
    ],
    misconception: [
      "On any overlap, I replace the current end with the next end.",
      "What happens if the next interval is contained in the current one?",
    ],
    codingProbe:
      "What range does the current merged interval cover after this update?",
    tests: [
      "包含关系与完全重复区间。",
      "共享端点及零长度区间。",
      "乱序输入和多个互不相交结果。",
    ],
    followUpNotes: [
      "已按起点排序可跳过排序，扫描为 O(n)。",
      "已有区间有序且互不相交时，依次处理新区间前、重叠段和新区间后，线性完成。",
    ],
  },
  "lc-739": {
    focus: "下一次严格更高温度的位置差；相同温度不能作为答案。",
    clarifications: [
      [
        "Does the same temperature count as warmer?",
        "No. The later temperature must be strictly higher.",
      ],
      [
        "What if there is no warmer day later?",
        "Return zero for that position.",
      ],
    ],
    baseline: [
      "逐日向后搜索",
      "为每一天找到第一个严格更高的后续温度。",
      "O(n²)",
      "O(1)，不计输出",
    ],
    targetName: "未解决索引的单调栈",
    reasoning: [
      "My stack contains indices whose answer has not been found yet.",
      "Why is the current day the first warmer day for an index you remove?",
    ],
    misconception: [
      "I can pop when today's temperature equals the saved temperature.",
      "Does equal temperature satisfy the requested relationship?",
    ],
    codingProbe:
      "Does the stored information let you compute the number of days waited?",
    tests: [
      "相同温度不提前结束等待。",
      "严格递减时全部无解。",
      "一天解决多个此前位置，以及最终一天。",
    ],
    followUpNotes: [
      "每个索引入栈出栈各一次，总 O(n)，不能由嵌套循环直接推出平方级。",
      "固定温度范围可记录每个温度最近出现的位置，从右向左查询更高温度。",
    ],
  },
  "lc-33": {
    focus: "不同值的旋转有序数组；证明每次排除一半，满足 O(log n)。",
    clarifications: [
      ["Can values repeat?", "No. The array contains distinct values."],
      [
        "What if the target is absent?",
        "Return minus one; otherwise return its index in the given array.",
      ],
    ],
    baseline: [
      "线性查找",
      "逐个比较可得到正确索引，但 O(n) 不满足本题 O(log n) 要求。",
      "O(n)",
      "O(1)",
    ],
    targetName: "识别有序半区的二分",
    reasoning: [
      "At least one half of my current search interval is sorted.",
      "How does that fact let you decide which half can contain the target?",
    ],
    misconception: [
      "Rotation means no part of the array can be used as sorted.",
      "What can you say about the two halves around the middle element?",
    ],
    codingProbe:
      "How do the equality cases at each boundary affect the retained interval?",
    tests: [
      "未旋转、旋转点邻近首尾。",
      "目标缺失与单元素。",
      "目标恰好位于首尾或旋转点。",
    ],
    followUpNotes: [
      "允许重复时比较可能不能区分有序半区，最坏退化为线性。",
      "先找旋转点再二分也是可接受的对数时间方案。",
    ],
  },
  "lc-875": {
    focus: "一小时只能处理一堆，逐堆向上取整；二分最小可行速度。",
    clarifications: [
      [
        "Can leftover time in an hour be used on another pile?",
        "No. In one hour Koko chooses one pile and eats up to k bananas from it.",
      ],
      [
        "Is there always enough time at some speed?",
        "Yes. h is at least the number of piles, and k must be a positive integer.",
      ],
    ],
    baseline: [
      "从小到大尝试速度",
      "逐个正整数速度计算每堆所需小时数，首个不超过 h 的速度即答案；大数约束下成本过高。",
      "O(n · M)，M 为最大堆大小",
      "O(1)",
    ],
    targetName: "可行性二分",
    reasoning: [
      "Increasing the speed cannot increase the hours needed.",
      "How does that monotonic property identify the boundary you need?",
    ],
    misconception: [
      "Rounding total bananas divided by h gives the answer directly.",
      "Does combining all piles account for the one-pile-per-hour rule?",
    ],
    codingProbe: "What numeric range can the sum of the per-pile hours reach?",
    tests: [
      "h 等于堆数，需要处理最大堆。",
      "每堆分别取整与总数取整结果不同。",
      "大堆与多堆累计小时数超过 int。",
    ],
    followUpNotes: [
      "总香蕉数除以 h 忽略逐堆取整，只是下界；不能直接作为最小速度答案。",
      "若一小时可跨堆共享，总工作量约束替代逐堆取整，先确认新的处理规则。",
    ],
  },
  "lc-19": {
    focus: "倒数位置与删除头节点；n 在主问题中保证合法。",
    clarifications: [
      [
        "Can n be outside the list length?",
        "No. The list is nonempty and n is between one and its length.",
      ],
      ["What if the only node is removed?", "Return an empty list."],
    ],
    baseline: [
      "两趟遍历",
      "先计数，再定位被删除节点的前驱并接过该节点。",
      "O(n)，两趟",
      "O(1)",
    ],
    targetName: "间隔指针与哑节点",
    reasoning: [
      "I keep a fixed gap between two pointers.",
      "Where will the trailing pointer be when the leading pointer reaches the end?",
    ],
    misconception: [
      "My code works for a middle node, so deleting the head needs no further thought.",
      "Which reference represents the list head after deleting its first node?",
    ],
    codingProbe:
      "Which node is the predecessor when the removed node was the original head?",
    tests: [
      "删除唯一节点。",
      "删除头部和尾部。",
      "重复值验证按位置删除，n 保持合法。",
    ],
    followUpNotes: [
      "流式单趟利用固定间距；两趟仍是 O(n)，不要误判其复杂度。",
      "若扩展到非法 n，需约定报错还是保持原链，不能凭空套用到主问题。",
    ],
  },
  "lc-437": {
    focus: "任意起点的向下路径、负值、分支隔离，以及 long 累计和。",
    clarifications: [
      [
        "Must a path start at the root or end at a leaf?",
        "Neither is required. A nonempty path can start and stop anywhere, but follows parent-to-child edges downward.",
      ],
      [
        "Can node values be negative?",
        "Yes. Node values can be positive, zero, or negative.",
      ],
    ],
    baseline: [
      "枚举起点 DFS",
      "从每个节点开始向下累加，统计所有达到目标的非空路径。",
      "最坏 O(n²)",
      "O(h)，递归栈",
    ],
    targetName: "当前路径的前缀和频次",
    reasoning: [
      "I count prefix sums only along the current ancestor path.",
      "What state must be restored before visiting a sibling branch?",
    ],
    misconception: [
      "Once a path sum exceeds target, I can stop exploring it.",
      "How could a later negative value affect that sum?",
    ],
    codingProbe:
      "Can the cumulative path sum exceed Java int even when targetSum is small?",
    tests: [
      "路径不经过根，也不止于叶。",
      "负数与零可产生多个合法路径。",
      "兄弟分支不可拼接；大数累计避免 int 溢出。",
    ],
    followUpNotes: [
      "逐节点启动 DFS 的最坏时间为 O(n²)，是正确基线；前缀和方法期望 O(n)。",
      "离开分支要撤销前缀频次，避免把兄弟节点拼成非法路径；零频次可移除。",
    ],
  },
  "lc-207": {
    focus: "返回是否能完成全部课程；不要求输出排序或字典序。",
    clarifications: [
      [
        "Do I need to return a course ordering?",
        "No. Return a boolean indicating whether all courses can be completed.",
      ],
      [
        "What does a pair [a, b] mean?",
        "Course b must be completed before course a. The prerequisite pairs are unique.",
      ],
    ],
    baseline: [
      "三色 DFS 检测环",
      "区分未访问、当前递归路径和已完成节点，发现返回当前路径的边即有环。",
      "O(V + E)",
      "O(V + E)，含邻接表",
    ],
    targetName: "入度消除检测环",
    reasoning: [
      "I repeatedly remove courses whose remaining indegree is zero.",
      "Why would processing fewer than all courses imply a cycle remains?",
    ],
    misconception: [
      "I must return the lexicographically smallest valid ordering.",
      "What return type and result does this problem actually request?",
    ],
    codingProbe:
      "Have all disconnected components contributed to the completion count?",
    tests: [
      "无依赖和多个互不连通部分。",
      "自环及较长环。",
      "部分课程可完成但另一个部分有环。",
    ],
    followUpNotes: [
      "输出任一有效顺序是延伸题；只有明确新增要求才需字典序最小。",
      "DFS 记录当前路径和父节点，可在回边处重建环；入度消除后的剩余节点不等同单个环。",
    ],
  },
  "lc-200": {
    focus: "char[][] 输入，四方向陆地连通；访问标记避免重复计数。",
    clarifications: [
      [
        "Does diagonal contact connect two islands?",
        "No. Only horizontal and vertical adjacency connects land.",
      ],
      [
        "What values are in the grid?",
        "Characters '1' for land and '0' for water; the grid is rectangular and nonempty.",
      ],
    ],
    baseline: [
      "并查集",
      "为陆地建立节点并合并相邻陆地，统计剩余分量。",
      "O(mn · α(mn))",
      "O(mn)",
    ],
    targetName: "网格 BFS",
    reasoning: [
      "When I find unvisited land, I traverse its entire component.",
      "Why does that traversal correspond to exactly one island?",
    ],
    misconception: [
      "Touching at a corner should let my traversal cross to that land.",
      "Which adjacency directions are allowed by the problem?",
    ],
    codingProbe:
      "When is a neighbor marked so it cannot be enqueued repeatedly?",
    tests: [
      "单格陆地与单格水。",
      "对角接触仍是两座岛。",
      "全陆地、全水和多个分离区域。",
    ],
    followUpNotes: [
      "不修改输入时单独 visited，空间仍 O(mn)，区分允许与不允许修改的约定。",
      "改为八方向相邻会合并部分原分量；更新邻居枚举，并用对角陆地验证。",
    ],
  },
  "lc-322": {
    focus: "每种面额可重复使用；最少硬币数与不可达状态，任意面额不保证贪心。",
    clarifications: [
      [
        "Can I use a denomination more than once?",
        "Yes. Each denomination has an unlimited supply.",
      ],
      [
        "What should I return for zero or an unreachable amount?",
        "Return zero for amount zero, and minus one when the amount cannot be formed.",
      ],
    ],
    baseline: [
      "金额图 BFS",
      "从金额零出发，每加一枚硬币是一条边，首次达到目标的层数为最少枚数。",
      "O(amount · c)，c 为面额数",
      "O(amount)",
    ],
    targetName: "金额动态规划",
    reasoning: [
      "My state stores the minimum coins needed for each smaller amount.",
      "How does choosing the final coin relate an optimal answer to a smaller state?",
    ],
    misconception: [
      "Taking the largest affordable coin always minimizes the count.",
      "What property of the denominations would justify that greedy choice?",
    ],
    codingProbe:
      "How is an unreachable predecessor distinguished from a valid count?",
    tests: [
      "金额为零。",
      "无法凑出金额与硬币比目标大。",
      "贪心失败的面额组合与单面额重复使用。",
    ],
    followUpNotes: [
      "记录前驱硬币可重建一个方案；不要求返回所有最优组合。",
      "有限数量版本改变状态转移，不能直接复用无限枚数的遍历语义。",
    ],
  },
  "lc-198": {
    focus: "相邻房屋不能同时选择；基于前缀的选与不选，而非全局奇偶。",
    clarifications: [
      [
        "Can adjacent houses both be chosen?",
        "No. Any two chosen houses must not be adjacent.",
      ],
      [
        "Are the houses arranged in a circle?",
        "No. This problem uses a line of houses, with nonnegative amounts.",
      ],
    ],
    baseline: [
      "前缀 DP 数组",
      "每个前缀比较跳过末项与选择末项并加两项之前的最优值。",
      "O(n)",
      "O(n)",
    ],
    targetName: "两个滚动状态",
    reasoning: [
      "For each house I compare skipping it with taking it after the best earlier nonadjacent prefix.",
      "Why do those two choices cover every valid optimum for the prefix?",
    ],
    misconception: [
      "I only need to compare the sum of even positions with the sum of odd positions.",
      "Must a valid optimal selection keep the same parity across the whole street?",
    ],
    codingProbe:
      "Do both new-state expressions still use the previous iteration's values?",
    tests: [
      "一个房屋、两个房屋和全零。",
      "最优选择混合索引奇偶。",
      "重复金额与首尾房屋同时选择。",
    ],
    followUpNotes: [
      "环形时首尾不能同时取，比较去掉首项和去掉尾项的两条线，处理单节点。",
      "重建选房索引需要决策或 DP 历史；输出方案与只算金额的空间不同。",
    ],
  },
  "lc-300": {
    focus: "严格递增子序列而非连续子串；认可 O(n²)，O(n log n) 是后续优化。",
    clarifications: [
      [
        "Does equal count as increasing?",
        "No. Each chosen value must be strictly larger than the previous one.",
      ],
      [
        "Must the chosen elements be adjacent?",
        "No. You may skip elements, but must preserve their original order.",
      ],
    ],
    baseline: [
      "以每个位置结尾的 DP",
      "枚举前面更小的值来延长子序列；这是主问题可接受的方案。",
      "O(n²)",
      "O(n)",
    ],
    targetName: "最小结尾值与二分",
    reasoning: [
      "For each length, I keep the smallest possible ending value.",
      "Why is a smaller ending value at least as useful for a future extension?",
    ],
    misconception: [
      "The tails array itself must be one subsequence from the input.",
      "Do entries replaced at different times necessarily come from increasing input indices?",
    ],
    codingProbe:
      "How does your search handle a value equal to an existing ending value?",
    tests: [
      "全相等时长度是一。",
      "严格递减和严格递增。",
      "需要跳过元素、负数及重复值。",
    ],
    followUpNotes: [
      "重建序列要保存前驱和位置；最小尾值数组本身不保证是合法序列。",
      "非递减版本允许相等延长，二分改找严格大于的位置。",
    ],
  },
  "lc-11": {
    focus: "面积只由两个端点和距离决定；利用较短端的支配关系，而非柱状图矩形。",
    clarifications: [
      [
        "Do the lines between my two chosen endpoints reduce the water height?",
        "No. The chosen pair alone defines the container; its limiting height is the shorter endpoint.",
      ],
      [
        "Can I tilt the container?",
        "No. Choose two vertical lines, with width equal to their index distance.",
      ],
    ],
    baseline: [
      "枚举所有端点对",
      "对每一对 i < j 计算 (j-i) 乘两个端点高度较小值；正确基线，但大规模下需优化。",
      "O(n²)",
      "O(1)",
    ],
    targetName: "双端指针",
    reasoning: [
      "I start at both ends and move the shorter line inward.",
      "Why can keeping the shorter endpoint with a narrower width never improve this pair?",
    ],
    misconception: [
      "I use the minimum of every height between the endpoints.",
      "Which lines define the container in this problem?",
    ],
    codingProbe:
      "Is the width a count of elements or the distance between the two positions?",
    tests: [
      "两个端点及零高度。",
      "很低的中间线不限制容器高度。",
      "相等端点、单调高度和最优对位于边界。",
    ],
    followUpNotes: [
      "相等时任意一端可舍弃；保留该高度而缩小宽度不能更优。",
      "更新最大面积时保存两个索引；多解时先约定任选即可。",
    ],
  },
};
