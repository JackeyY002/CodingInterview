import type { Problem, PublicProblem } from "./types";

// Original interview exercises. Expected outputs are independently computed
// using brute-force/reference Python checks; reference Java is verified by the
// sandbox verification script. Private teaching material stays on the server.
export const problems: Problem[] = [
  {
    id: "cargo-match",
    title: "Cargo Match",
    difficulty: "easy",
    topics: ["数组", "哈希表"],
    description: [
      "A dispatch desk has a row of parcels. Parcel i has the signed load adjustment loads[i]. Find two different parcels whose adjustments add to target.",
      "Return their zero-based indices [i, j], where i < j. If several answers exist, choose the smallest j, then the smallest i. Return an empty array if there is no match.",
    ],
    constraints: [
      "0 <= loads.length <= 10,000",
      "-1,000,000 <= loads[i], target <= 1,000,000",
      "The input order must be preserved.",
    ],
    methodSignature: "public int[] matchCargo(int[] loads, int target)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int[] matchCargo(int[] loads, int target) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "A matching dispatch",
        input: {
          loads: [6, 4, 9, 1],
          target: 10,
        },
        expected: [0, 1],
      },
      {
        name: "No available partner",
        input: {
          loads: [3, 8, 12],
          target: 4,
        },
        expected: [],
      },
    ],
    hiddenTests: [
      {
        name: "Empty row",
        input: {
          loads: [],
          target: 0,
        },
        expected: [],
      },
      {
        name: "One parcel",
        input: {
          loads: [5],
          target: 10,
        },
        expected: [],
      },
      {
        name: "Duplicate adjustments",
        input: {
          loads: [4, 4, 4],
          target: 8,
        },
        expected: [0, 1],
      },
      {
        name: "Signed loads",
        input: {
          loads: [-5, 2, 7, 0],
          target: 2,
        },
        expected: [0, 2],
      },
      {
        name: "Earliest index rule",
        input: {
          loads: [1, 1, 4, 4],
          target: 5,
        },
        expected: [0, 2],
      },
      {
        name: "Zero pair",
        input: {
          loads: [0, 0],
          target: 0,
        },
        expected: [0, 1],
      },
    ],
    invocation:
      's.matchCargo(ints(in.get("loads")), integer(in.get("target")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int[] matchCargo(int[] loads, int target) {\n        Map<Integer, Integer> first = new HashMap<>();\n        for (int j = 0; j < loads.length; j++) {\n            Integer i = first.get(target - loads[j]);\n            if (i != null) return new int[]{i, j};\n            first.putIfAbsent(loads[j], j);\n        }\n        return new int[0];\n    }\n}\n",
    hints: [
      "For a chosen parcel, what adjustment would its partner need?",
      "Keep track of adjustments you have already passed.",
      "Scan from left to right. Look up the complement before inserting the current adjustment, and retain the first index of each value.",
    ],
    followUps: [
      "What would change if all matching pairs were required?",
      "How would your approach change if the input were already sorted?",
    ],
    commonMistakes: [
      "先插入当前元素，导致同一个索引被使用两次。",
      "覆盖重复值的最早索引，破坏约定的选择顺序。",
    ],
    explanation:
      "从左向右扫描，以哈希表保存每个已见数值的最早位置。检查补数后再插入当前数值，因此索引不同。第一次找到的结果具有最小右索引，保留最早位置保证左索引也最小。",
    complexity: {
      time: "O(n)",
      space: "O(n)",
    },
    rubric: [
      "解释为什么先查询再插入。",
      "正确处理重复值、负数和无解。",
      "说明返回结果的确定性顺序。",
    ],
  },
  {
    id: "visitor-badges",
    title: "Visitor Badges",
    difficulty: "easy",
    topics: ["数组", "哈希表"],
    description: [
      "A scanner records an integer badge ID each time someone enters a workshop. The same badge may appear more than once.",
      "Return how many different badge IDs appear in the scan log. The log does not need to be sorted.",
    ],
    constraints: [
      "0 <= badges.length <= 20,000",
      "-1,000,000 <= badges[i] <= 1,000,000",
    ],
    methodSignature: "public int distinctBadges(int[] badges)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int distinctBadges(int[] badges) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Repeated visits",
        input: {
          badges: [12, 7, 12, 3, 7],
        },
        expected: 3,
      },
      {
        name: "One repeated badge",
        input: {
          badges: [9, 9, 9],
        },
        expected: 1,
      },
    ],
    hiddenTests: [
      {
        name: "Empty log",
        input: {
          badges: [],
        },
        expected: 0,
      },
      {
        name: "Single scan",
        input: {
          badges: [0],
        },
        expected: 1,
      },
      {
        name: "Signed IDs",
        input: {
          badges: [-2, 0, -2, 5],
        },
        expected: 3,
      },
      {
        name: "All different",
        input: {
          badges: [8, 3, 11, 1],
        },
        expected: 4,
      },
      {
        name: "Separated repeats",
        input: {
          badges: [1, 2, 3, 1, 2, 3],
        },
        expected: 3,
      },
    ],
    invocation: 's.distinctBadges(ints(in.get("badges")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int distinctBadges(int[] badges) {\n        Set<Integer> seen = new HashSet<>();\n        for (int badge : badges) seen.add(badge);\n        return seen.size();\n    }\n}\n",
    hints: [
      "What information about a badge matters after its first appearance?",
      "Use a structure that stores each value at most once.",
      "Insert every badge ID into a set and return the set size.",
    ],
    followUps: [
      "What if the log cannot fit in memory?",
      "If all IDs lie between 0 and 999, can you use a different representation?",
    ],
    commonMistakes: [
      "只数相邻变化，误以为输入已经排序。",
      "把负数或 0 当作无效 ID。",
    ],
    explanation:
      "将所有 ID 加入集合，集合会自动去重。最后集合的大小就是出现过的不同 ID 数量。",
    complexity: {
      time: "期望 O(n)",
      space: "O(k)，k 为不同 ID 数量",
    },
    rubric: [
      "能够区分出现次数与不同值数量。",
      "讨论集合开销与小值域替代方案。",
    ],
  },
  {
    id: "threshold-reading",
    title: "Threshold Reading",
    difficulty: "easy",
    topics: ["数组", "二分查找"],
    description: [
      "A calibration report lists readings in nondecreasing order. Find the earliest position whose reading is at least threshold.",
      "Return its zero-based index, or -1 if every reading is smaller. Duplicate readings are allowed.",
    ],
    constraints: [
      "0 <= readings.length <= 100,000",
      "-1,000,000 <= readings[i], threshold <= 1,000,000",
      "readings is sorted in nondecreasing order.",
    ],
    methodSignature: "public int firstAtLeast(int[] readings, int threshold)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int firstAtLeast(int[] readings, int threshold) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Repeated threshold",
        input: {
          readings: [2, 5, 5, 9, 14],
          threshold: 5,
        },
        expected: 1,
      },
      {
        name: "Between readings",
        input: {
          readings: [1, 4, 10],
          threshold: 6,
        },
        expected: 2,
      },
    ],
    hiddenTests: [
      {
        name: "Empty report",
        input: {
          readings: [],
          threshold: 1,
        },
        expected: -1,
      },
      {
        name: "Before first",
        input: {
          readings: [4, 7],
          threshold: -2,
        },
        expected: 0,
      },
      {
        name: "Beyond last",
        input: {
          readings: [1, 3, 8],
          threshold: 9,
        },
        expected: -1,
      },
      {
        name: "Single hit",
        input: {
          readings: [6],
          threshold: 6,
        },
        expected: 0,
      },
      {
        name: "All duplicates",
        input: {
          readings: [3, 3, 3],
          threshold: 3,
        },
        expected: 0,
      },
      {
        name: "Negative values",
        input: {
          readings: [-9, -4, -4, 0],
          threshold: -4,
        },
        expected: 1,
      },
    ],
    invocation:
      's.firstAtLeast(ints(in.get("readings")), integer(in.get("threshold")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int firstAtLeast(int[] readings, int threshold) {\n        int lo = 0, hi = readings.length;\n        while (lo < hi) {\n            int mid = lo + (hi - lo) / 2;\n            if (readings[mid] >= threshold) hi = mid;\n            else lo = mid + 1;\n        }\n        return lo == readings.length ? -1 : lo;\n    }\n}\n",
    hints: [
      "Use the sorted order to discard part of the search space.",
      "Finding any qualifying value is not sufficient when duplicates exist.",
      "Maintain a half-open interval. Move the upper boundary to mid when the reading qualifies, otherwise move the lower boundary to mid + 1.",
    ],
    followUps: [
      "How would you return the last reading at most a given threshold?",
      "State the invariant maintained by your search boundaries.",
    ],
    commonMistakes: [
      "找到相等元素后立即返回，没有继续寻找最早索引。",
      "空数组或所有元素都不满足时访问越界。",
    ],
    explanation:
      "二分查找第一个满足条件的位置。使用左闭右开区间 [lo, hi)，如果中点满足条件则保留左侧，否则舍弃中点及左侧。收敛到数组长度意味着不存在满足条件的位置。",
    complexity: {
      time: "O(log n)",
      space: "O(1)",
    },
    rubric: ["能够说明二分区间不变量。", "正确处理重复值以及首尾边界。"],
  },
  {
    id: "reverse-handoff",
    title: "Reverse Handoff",
    difficulty: "easy",
    topics: ["链表"],
    description: [
      "A handoff chain is represented by a singly linked list. Reverse the direction of the chain and return the new head.",
      "Reuse the existing nodes. The input and output are shown as arrays for testing; an empty array represents a null head.",
    ],
    constraints: [
      "0 <= number of nodes <= 10,000",
      "-1,000,000 <= node.val <= 1,000,000",
      "The input list contains no cycle.",
    ],
    methodSignature: "public ListNode reverseHandoff(ListNode head)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public ListNode reverseHandoff(ListNode head) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Four handoffs",
        input: {
          head: [8, 3, 6, 2],
        },
        expected: [2, 6, 3, 8],
      },
      {
        name: "One handoff",
        input: {
          head: [11],
        },
        expected: [11],
      },
    ],
    hiddenTests: [
      {
        name: "Empty chain",
        input: {
          head: [],
        },
        expected: [],
      },
      {
        name: "Two nodes",
        input: {
          head: [1, 2],
        },
        expected: [2, 1],
      },
      {
        name: "Repeated values",
        input: {
          head: [4, 4, 4],
        },
        expected: [4, 4, 4],
      },
      {
        name: "Signed values",
        input: {
          head: [-3, 0, 7],
        },
        expected: [7, 0, -3],
      },
      {
        name: "Longer chain",
        input: {
          head: [1, 2, 3, 4, 5, 6],
        },
        expected: [6, 5, 4, 3, 2, 1],
      },
    ],
    invocation: 's.reverseHandoff(linked(in.get("head")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public ListNode reverseHandoff(ListNode head) {\n        ListNode previous = null, current = head;\n        while (current != null) {\n            ListNode next = current.next;\n            current.next = previous;\n            previous = current;\n            current = next;\n        }\n        return previous;\n    }\n}\n",
    hints: [
      "When changing a link, how will you retain access to the remaining chain?",
      "Track the reversed prefix and the first node not yet processed.",
      "Save current.next before redirecting it to the previous node; then advance both pointers.",
    ],
    followUps: [
      "Can you describe a recursive solution and its memory cost?",
      "How would you reverse only a selected contiguous section?",
    ],
    commonMistakes: [
      "更改 next 后丢失剩余链表。",
      "返回原来的头节点而不是新的头节点。",
    ],
    explanation:
      "使用 previous、current 和临时 next 指针。每次把 current 接到已经反转的前缀，再继续处理原来的后继节点。循环结束后 previous 是新的头节点。",
    complexity: {
      time: "O(n)",
      space: "O(1)",
    },
    rubric: ["完整解释每次指针更新的顺序。", "处理空链表与单节点链表。"],
  },
  {
    id: "relay-depth",
    title: "Relay Depth",
    difficulty: "easy",
    topics: ["二叉树", "广度优先搜索"],
    description: [
      "A relay network is a binary tree. Its depth is the number of nodes on its longest route from the root to a leaf.",
      "Return the depth. A missing network has depth 0. Trees use level-order arrays, with null marking a missing child.",
    ],
    constraints: [
      "0 <= number of nodes <= 2,000",
      "-10,000 <= node.val <= 10,000",
      "Values do not affect the depth.",
    ],
    methodSignature: "public int relayDepth(TreeNode root)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int relayDepth(TreeNode root) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Uneven network",
        input: {
          root: [6, 2, 9, null, 4, 8, 11, null, 5],
        },
        expected: 4,
      },
      {
        name: "Single relay",
        input: {
          root: [7],
        },
        expected: 1,
      },
    ],
    hiddenTests: [
      {
        name: "Missing network",
        input: {
          root: [],
        },
        expected: 0,
      },
      {
        name: "Left chain",
        input: {
          root: [1, 2, null, 3, null, 4],
        },
        expected: 4,
      },
      {
        name: "Right chain",
        input: {
          root: [1, null, 2, null, 3],
        },
        expected: 3,
      },
      {
        name: "Complete levels",
        input: {
          root: [1, 2, 3, 4, 5, 6, 7],
        },
        expected: 3,
      },
      {
        name: "Two relays",
        input: {
          root: [0, null, 0],
        },
        expected: 2,
      },
    ],
    invocation: 's.relayDepth(tree(in.get("root")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int relayDepth(TreeNode root) {\n        if (root == null) return 0;\n        Queue<TreeNode> queue = new ArrayDeque<>();\n        queue.add(root);\n        int depth = 0;\n        while (!queue.isEmpty()) {\n            int count = queue.size();\n            for (int i = 0; i < count; i++) {\n                TreeNode node = queue.remove();\n                if (node.left != null) queue.add(node.left);\n                if (node.right != null) queue.add(node.right);\n            }\n            depth++;\n        }\n        return depth;\n    }\n}\n",
    hints: [
      "What should the answer be for an empty network and a single relay?",
      "You can process one complete level at a time.",
      "Keep a queue. Capture its current size before processing a level, then increase the depth once after that batch.",
    ],
    followUps: [
      "Compare breadth-first and depth-first memory use.",
      "How would you return the shallowest leaf depth instead?",
    ],
    commonMistakes: [
      "把边数与节点数混淆。",
      "遍历同一层时使用变化中的 queue.size()。",
    ],
    explanation:
      "采用层序遍历。每次固定当前队列长度，恰好处理一层节点；处理完一层后深度加一。空树直接返回 0。",
    complexity: {
      time: "O(n)",
      space: "O(w)，w 为最大层宽",
    },
    rubric: ["明确深度按节点计数。", "能够解释层序遍历的层边界。"],
  },
  {
    id: "credit-window",
    title: "Credit Window",
    difficulty: "medium",
    topics: ["滑动窗口", "数组"],
    description: [
      "A service earns a positive number of credits each day. Find the shortest consecutive run of days whose total credits reach or exceed target.",
      "Return the number of days in that run, or 0 if the entire history is insufficient.",
    ],
    constraints: [
      "0 <= credits.length <= 100,000",
      "1 <= credits[i] <= 10,000",
      "1 <= target <= 1,000,000,000",
    ],
    methodSignature:
      "public int shortestCreditWindow(int[] credits, int target)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int shortestCreditWindow(int[] credits, int target) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "A compact run",
        input: {
          credits: [3, 1, 6, 2, 4],
          target: 8,
        },
        expected: 2,
      },
      {
        name: "Insufficient credits",
        input: {
          credits: [2, 3, 1],
          target: 9,
        },
        expected: 0,
      },
    ],
    hiddenTests: [
      {
        name: "Empty history",
        input: {
          credits: [],
          target: 1,
        },
        expected: 0,
      },
      {
        name: "One sufficient day",
        input: {
          credits: [9],
          target: 8,
        },
        expected: 1,
      },
      {
        name: "Full history needed",
        input: {
          credits: [2, 2, 2],
          target: 6,
        },
        expected: 3,
      },
      {
        name: "Shrink several times",
        input: {
          credits: [1, 1, 1, 10],
          target: 10,
        },
        expected: 1,
      },
      {
        name: "Equal contributions",
        input: {
          credits: [4, 4, 4, 4],
          target: 8,
        },
        expected: 2,
      },
      {
        name: "Large target",
        input: {
          credits: [10000, 10000],
          target: 1000000000,
        },
        expected: 0,
      },
    ],
    invocation:
      's.shortestCreditWindow(ints(in.get("credits")), integer(in.get("target")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int shortestCreditWindow(int[] credits, int target) {\n        int left = 0, best = credits.length + 1;\n        long sum = 0;\n        for (int right = 0; right < credits.length; right++) {\n            sum += credits[right];\n            while (sum >= target) {\n                best = Math.min(best, right - left + 1);\n                sum -= credits[left++];\n            }\n        }\n        return best == credits.length + 1 ? 0 : best;\n    }\n}\n",
    hints: [
      "How does the sum change when you extend or shorten a run?",
      "Positive credits make the sum monotonic when either boundary moves.",
      "Expand the right boundary. While the sum is sufficient, record the length and shrink from the left.",
    ],
    followUps: [
      "Would this algorithm still work with negative credits?",
      "How would you return the earliest run if several shortest runs exist?",
    ],
    commonMistakes: [
      "只收缩一次，错过更短的可行窗口。",
      "忽略正数约束对正确性的作用。",
    ],
    explanation:
      "右指针扩展窗口并累计总和；当窗口达到目标时，反复从左侧收缩，并记录所有可行窗口中的最小长度。由于每个元素最多进出窗口一次，总时间为线性。",
    complexity: {
      time: "O(n)",
      space: "O(1)",
    },
    rubric: [
      "利用正数条件建立窗口单调性。",
      "解释为什么内层循环不会导致平方复杂度。",
    ],
  },
  {
    id: "clean-signal",
    title: "Clean Signal",
    difficulty: "medium",
    topics: ["滑动窗口", "字符串", "哈希表"],
    description: [
      "A device emits a string of lowercase letters and digits. A clean segment is a contiguous segment containing no repeated character.",
      "Return the length of the longest clean segment. The empty stream has length 0.",
    ],
    constraints: [
      "0 <= stream.length <= 100,000",
      "Each character is a lowercase English letter or a digit.",
    ],
    methodSignature: "public int longestCleanSignal(String stream)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int longestCleanSignal(String stream) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Repeated signal",
        input: {
          stream: "ab3ca4",
        },
        expected: 5,
      },
      {
        name: "One character kind",
        input: {
          stream: "zzzz",
        },
        expected: 1,
      },
    ],
    hiddenTests: [
      {
        name: "Empty stream",
        input: {
          stream: "",
        },
        expected: 0,
      },
      {
        name: "Single symbol",
        input: {
          stream: "7",
        },
        expected: 1,
      },
      {
        name: "All unique",
        input: {
          stream: "abc123",
        },
        expected: 6,
      },
      {
        name: "Old duplicate outside window",
        input: {
          stream: "abba",
        },
        expected: 2,
      },
      {
        name: "Overlapping repeats",
        input: {
          stream: "dvdf",
        },
        expected: 3,
      },
      {
        name: "Repeated digit",
        input: {
          stream: "a1b1c2",
        },
        expected: 4,
      },
    ],
    invocation: 's.longestCleanSignal(text(in.get("stream")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int longestCleanSignal(String stream) {\n        int[] last = new int[128];\n        Arrays.fill(last, -1);\n        int left = 0, best = 0;\n        for (int right = 0; right < stream.length(); right++) {\n            char ch = stream.charAt(right);\n            left = Math.max(left, last[ch] + 1);\n            last[ch] = right;\n            best = Math.max(best, right - left + 1);\n        }\n        return best;\n    }\n}\n",
    hints: [
      "What invalidates a clean segment when a new character arrives?",
      "Remember where each character most recently appeared.",
      "Move the left boundary past the last occurrence of the new character, but never move it backward.",
    ],
    followUps: [
      "What changes if the stream contains Unicode code points?",
      "Can the algorithm work incrementally on a live stream?",
    ],
    commonMistakes: [
      "遇到窗口外的旧字符时把左边界移回去。",
      "把子序列当成连续子串。",
    ],
    explanation:
      "记录字符最后出现的位置。遇到重复字符时，把左边界推进到其最后位置之后，同时取最大值防止边界后退。每一步更新最长有效窗口。",
    complexity: {
      time: "O(n)",
      space: "O(1)，字符集固定",
    },
    rubric: ["区分连续片段与子序列。", "正确处理窗口外的历史重复字符。"],
  },
  {
    id: "paired-readings",
    title: "Paired Readings",
    difficulty: "medium",
    topics: ["双指针", "数组"],
    description: [
      "A sensor archive stores readings in nondecreasing order. Return every distinct pair of values whose sum equals target.",
      "Each pair must use two different positions. Within a pair, put the smaller value first; order the resulting pairs by their first value. Repeated values must not create duplicate pairs.",
    ],
    constraints: [
      "0 <= readings.length <= 100,000",
      "-1,000,000 <= readings[i], target <= 1,000,000",
      "readings is sorted in nondecreasing order.",
    ],
    methodSignature:
      "public List<List<Integer>> pairedReadings(int[] readings, int target)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public List<List<Integer>> pairedReadings(int[] readings, int target) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Several pairs",
        input: {
          readings: [-4, -1, 0, 3, 4, 7],
          target: 3,
        },
        expected: [
          [-4, 7],
          [-1, 4],
          [0, 3],
        ],
      },
      {
        name: "Repeated values",
        input: {
          readings: [2, 2, 2, 3, 3, 4],
          target: 6,
        },
        expected: [
          [2, 4],
          [3, 3],
        ],
      },
    ],
    hiddenTests: [
      {
        name: "Empty archive",
        input: {
          readings: [],
          target: 0,
        },
        expected: [],
      },
      {
        name: "No self-pair",
        input: {
          readings: [5],
          target: 10,
        },
        expected: [],
      },
      {
        name: "Equal pair",
        input: {
          readings: [5, 5, 5],
          target: 10,
        },
        expected: [[5, 5]],
      },
      {
        name: "No match",
        input: {
          readings: [1, 2, 4],
          target: 9,
        },
        expected: [],
      },
      {
        name: "Zero pair",
        input: {
          readings: [-2, 0, 0, 2],
          target: 0,
        },
        expected: [
          [-2, 2],
          [0, 0],
        ],
      },
      {
        name: "Negative target",
        input: {
          readings: [-5, -4, -3, -2, -1],
          target: -6,
        },
        expected: [
          [-5, -1],
          [-4, -2],
        ],
      },
    ],
    invocation:
      's.pairedReadings(ints(in.get("readings")), integer(in.get("target")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public List<List<Integer>> pairedReadings(int[] readings, int target) {\n        List<List<Integer>> result = new ArrayList<>();\n        int left = 0, right = readings.length - 1;\n        while (left < right) {\n            int sum = readings[left] + readings[right];\n            if (sum < target) left++;\n            else if (sum > target) right--;\n            else {\n                int a = readings[left], b = readings[right];\n                result.add(Arrays.asList(a, b));\n                while (left < right && readings[left] == a) left++;\n                while (left < right && readings[right] == b) right--;\n            }\n        }\n        return result;\n    }\n}\n",
    hints: [
      "How can the sorted order tell you which endpoint to move?",
      "Start from the smallest and largest readings.",
      "After finding a pair, move both endpoints past all repeats of their current values.",
    ],
    followUps: [
      "How would you count index pairs instead of unique value pairs?",
      "What would you do if the archive were not sorted?",
    ],
    commonMistakes: [
      "允许左右指针相等，重复使用同一位置。",
      "只跳过一侧的重复值或重复输出同一数值对。",
    ],
    explanation:
      "双指针从两端靠拢。和太小时增加左值，和太大时减少右值；相等时记录一对，并跳过两边所有重复值。左值单调增加，因此结果自然满足顺序要求。",
    complexity: {
      time: "O(n)",
      space: "O(1)，不计结果",
    },
    rubric: ["解释端点移动不会漏解。", "区分索引对与不同数值对。"],
  },
  {
    id: "maintenance-windows",
    title: "Maintenance Windows",
    difficulty: "medium",
    topics: ["数组", "排序", "区间"],
    description: [
      "A team submits closed maintenance windows [start, end]. Combine any overlapping or touching windows so that each affected time is covered by exactly one returned window.",
      "Return the merged windows in increasing start order. You may reorder or modify the input.",
    ],
    constraints: [
      "0 <= windows.length <= 10,000",
      "Each window contains exactly two integers.",
      "-1,000,000 <= start <= end <= 1,000,000",
      "Closed windows that share an endpoint must be merged.",
    ],
    methodSignature: "public int[][] mergeWindows(int[][] windows)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int[][] mergeWindows(int[][] windows) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Overlapping requests",
        input: {
          windows: [
            [8, 11],
            [1, 4],
            [3, 6],
            [13, 15],
          ],
        },
        expected: [
          [1, 6],
          [8, 11],
          [13, 15],
        ],
      },
      {
        name: "Touching requests",
        input: {
          windows: [
            [2, 5],
            [5, 9],
          ],
        },
        expected: [[2, 9]],
      },
    ],
    hiddenTests: [
      {
        name: "No windows",
        input: {
          windows: [],
        },
        expected: [],
      },
      {
        name: "Point window",
        input: {
          windows: [[4, 4]],
        },
        expected: [[4, 4]],
      },
      {
        name: "Contained window",
        input: {
          windows: [
            [1, 10],
            [2, 3],
            [4, 8],
          ],
        },
        expected: [[1, 10]],
      },
      {
        name: "Duplicate windows",
        input: {
          windows: [
            [2, 6],
            [2, 6],
          ],
        },
        expected: [[2, 6]],
      },
      {
        name: "Separated points",
        input: {
          windows: [
            [1, 1],
            [3, 3],
            [5, 5],
          ],
        },
        expected: [
          [1, 1],
          [3, 3],
          [5, 5],
        ],
      },
      {
        name: "Negative times",
        input: {
          windows: [
            [-6, -2],
            [-3, 1],
            [4, 5],
          ],
        },
        expected: [
          [-6, 1],
          [4, 5],
        ],
      },
    ],
    invocation: 's.mergeWindows(matrix(in.get("windows")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int[][] mergeWindows(int[][] windows) {\n        if (windows.length == 0) return new int[0][];\n        Arrays.sort(windows, Comparator.comparingInt(a -> a[0]));\n        List<int[]> result = new ArrayList<>();\n        int start = windows[0][0], end = windows[0][1];\n        for (int i = 1; i < windows.length; i++) {\n            if (windows[i][0] <= end) end = Math.max(end, windows[i][1]);\n            else {\n                result.add(new int[]{start, end});\n                start = windows[i][0]; end = windows[i][1];\n            }\n        }\n        result.add(new int[]{start, end});\n        return result.toArray(new int[0][]);\n    }\n}\n",
    hints: [
      "Could sorting make overlap checks local?",
      "Compare each new interval with the last merged interval.",
      "Sort by start time. Extend the active end when the next start is at most that end; otherwise finish the active interval.",
    ],
    followUps: [
      "How would half-open intervals change the touching rule?",
      "Can you insert one new interval into an already merged archive in linear time?",
    ],
    commonMistakes: [
      "用当前区间终点直接覆盖更大的旧终点。",
      "把共享端点的闭区间当作不相交。",
    ],
    explanation:
      "先按照起点排序，再维护一个正在合并的区间。若下一个起点不大于当前终点，就扩展终点；否则输出当前区间并开始新的区间。",
    complexity: {
      time: "O(n log n)",
      space: "O(n)，包括排序与输出",
    },
    rubric: ["明确闭区间端点语义。", "正确处理包含关系和无序输入。"],
  },
  {
    id: "next-rise",
    title: "Next Rise",
    difficulty: "medium",
    topics: ["单调栈", "数组"],
    description: [
      "A monitor samples a signal once per minute. For every sample, determine how many minutes pass before the first strictly higher sample.",
      "Return an array of waiting times. Use 0 when no later sample is strictly higher; equal values do not qualify.",
    ],
    constraints: [
      "0 <= levels.length <= 100,000",
      "-1,000,000 <= levels[i] <= 1,000,000",
    ],
    methodSignature: "public int[] nextRise(int[] levels)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int[] nextRise(int[] levels) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Changing signal",
        input: {
          levels: [4, 6, 5, 8, 7],
        },
        expected: [1, 2, 1, 0, 0],
      },
      {
        name: "Plateau before rise",
        input: {
          levels: [3, 3, 5],
        },
        expected: [2, 1, 0],
      },
    ],
    hiddenTests: [
      {
        name: "No samples",
        input: {
          levels: [],
        },
        expected: [],
      },
      {
        name: "Single sample",
        input: {
          levels: [10],
        },
        expected: [0],
      },
      {
        name: "Always falling",
        input: {
          levels: [9, 7, 4, 1],
        },
        expected: [0, 0, 0, 0],
      },
      {
        name: "Always rising",
        input: {
          levels: [1, 2, 3, 4],
        },
        expected: [1, 1, 1, 0],
      },
      {
        name: "All equal",
        input: {
          levels: [6, 6, 6],
        },
        expected: [0, 0, 0],
      },
      {
        name: "Signed signal",
        input: {
          levels: [-3, -5, -2, -2, 0],
        },
        expected: [2, 1, 2, 1, 0],
      },
    ],
    invocation: 's.nextRise(ints(in.get("levels")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int[] nextRise(int[] levels) {\n        int[] answer = new int[levels.length];\n        Deque<Integer> waiting = new ArrayDeque<>();\n        for (int i = 0; i < levels.length; i++) {\n            while (!waiting.isEmpty() && levels[i] > levels[waiting.peek()]) {\n                int previous = waiting.pop();\n                answer[previous] = i - previous;\n            }\n            waiting.push(i);\n        }\n        return answer;\n    }\n}\n",
    hints: [
      "Which earlier samples are still waiting for a rise?",
      "A new high sample can resolve several pending samples at once.",
      "Keep unresolved indices in a monotonic stack. Pop only while the new value is strictly greater and store each index distance.",
    ],
    followUps: [
      "What changes if the samples repeat circularly?",
      "Why is the nested while loop still linear overall?",
    ],
    commonMistakes: [
      "把相等值也当作升高。",
      "栈中只保存数值，丢失计算等待时间需要的索引。",
    ],
    explanation:
      "栈保存还没有遇到更高值的索引，栈中的值从底到顶单调不增。新样本可以解决所有比它小的栈顶样本。每个索引最多入栈、出栈一次。",
    complexity: {
      time: "O(n)",
      space: "O(n)",
    },
    rubric: ["正确选择严格比较条件。", "解释摊还线性复杂度。"],
  },
  {
    id: "rotated-catalog",
    title: "Rotated Catalog",
    difficulty: "medium",
    topics: ["二分查找", "数组"],
    description: [
      "A catalog originally held distinct integer IDs in increasing order. Someone moved a prefix to the end, possibly leaving the catalog unchanged.",
      "Find target in the resulting array and return its zero-based position, or -1 if it is absent. Aim for logarithmic search time.",
    ],
    constraints: [
      "0 <= catalog.length <= 100,000",
      "All catalog values are distinct.",
      "-1,000,000 <= catalog[i], target <= 1,000,000",
      "catalog is a rotation of a strictly increasing array.",
    ],
    methodSignature: "public int findCatalogId(int[] catalog, int target)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int findCatalogId(int[] catalog, int target) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Across the rotation",
        input: {
          catalog: [14, 19, 23, 2, 6, 10],
          target: 6,
        },
        expected: 4,
      },
      {
        name: "Absent ID",
        input: {
          catalog: [8, 12, 3, 5],
          target: 7,
        },
        expected: -1,
      },
    ],
    hiddenTests: [
      {
        name: "Empty catalog",
        input: {
          catalog: [],
          target: 1,
        },
        expected: -1,
      },
      {
        name: "One match",
        input: {
          catalog: [4],
          target: 4,
        },
        expected: 0,
      },
      {
        name: "One miss",
        input: {
          catalog: [4],
          target: 3,
        },
        expected: -1,
      },
      {
        name: "No rotation",
        input: {
          catalog: [1, 3, 5, 7],
          target: 7,
        },
        expected: 3,
      },
      {
        name: "Two IDs",
        input: {
          catalog: [5, 2],
          target: 2,
        },
        expected: 1,
      },
      {
        name: "First position",
        input: {
          catalog: [9, 12, 1, 4, 7],
          target: 9,
        },
        expected: 0,
      },
      {
        name: "Last position",
        input: {
          catalog: [9, 12, 1, 4, 7],
          target: 7,
        },
        expected: 4,
      },
    ],
    invocation:
      's.findCatalogId(ints(in.get("catalog")), integer(in.get("target")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int findCatalogId(int[] catalog, int target) {\n        int lo = 0, hi = catalog.length - 1;\n        while (lo <= hi) {\n            int mid = lo + (hi - lo) / 2;\n            if (catalog[mid] == target) return mid;\n            if (catalog[lo] <= catalog[mid]) {\n                if (catalog[lo] <= target && target < catalog[mid]) hi = mid - 1;\n                else lo = mid + 1;\n            } else {\n                if (catalog[mid] < target && target <= catalog[hi]) lo = mid + 1;\n                else hi = mid - 1;\n            }\n        }\n        return -1;\n    }\n}\n",
    hints: [
      "At least one side of the midpoint still has sorted order.",
      "Determine which half is sorted before deciding where the target can lie.",
      "Compare the left endpoint with the midpoint, then use endpoint bounds to keep only the half that could contain target.",
    ],
    followUps: [
      "What happens to the worst-case complexity if duplicates are allowed?",
      "How could you find the rotation point first?",
    ],
    commonMistakes: [
      "默认数组整体有序。",
      "边界比较遗漏等号，导致首尾值查找失败。",
    ],
    explanation:
      "每轮二分至少有一半是有序的。先判断有序半边，再依据目标是否位于它的值域内决定保留哪一半。因为元素互异，每轮都能舍弃约一半区间。",
    complexity: {
      time: "O(log n)",
      space: "O(1)",
    },
    rubric: ["说明为什么总有一侧有序。", "覆盖旋转点、首尾值和未旋转数组。"],
  },
  {
    id: "dispatch-capacity",
    title: "Dispatch Capacity",
    difficulty: "medium",
    topics: ["二分查找", "贪心", "数组"],
    description: [
      "Packages must be dispatched in their listed order over at most days working days. Each day takes a consecutive group, and the total weight of that group cannot exceed a fixed capacity.",
      "Return the smallest capacity that can dispatch every package. Packages cannot be split. Unused days are allowed; an empty manifest requires capacity 0.",
    ],
    constraints: [
      "0 <= weights.length <= 10,000",
      "1 <= weights[i] <= 10,000",
      "1 <= days <= 10,000",
    ],
    methodSignature: "public int minimumCapacity(int[] weights, int days)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int minimumCapacity(int[] weights, int days) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Two dispatch days",
        input: {
          weights: [3, 5, 2, 6, 4],
          days: 2,
        },
        expected: 10,
      },
      {
        name: "More days than packages",
        input: {
          weights: [7, 2, 5],
          days: 5,
        },
        expected: 7,
      },
    ],
    hiddenTests: [
      {
        name: "Empty manifest",
        input: {
          weights: [],
          days: 2,
        },
        expected: 0,
      },
      {
        name: "One day",
        input: {
          weights: [2, 3, 4],
          days: 1,
        },
        expected: 9,
      },
      {
        name: "One package",
        input: {
          weights: [8],
          days: 3,
        },
        expected: 8,
      },
      {
        name: "Even loads",
        input: {
          weights: [4, 4, 4, 4],
          days: 2,
        },
        expected: 8,
      },
      {
        name: "Heavy middle",
        input: {
          weights: [1, 9, 1, 1],
          days: 3,
        },
        expected: 9,
      },
      {
        name: "Order matters",
        input: {
          weights: [6, 2, 4, 5, 3],
          days: 3,
        },
        expected: 8,
      },
    ],
    invocation:
      's.minimumCapacity(ints(in.get("weights")), integer(in.get("days")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int minimumCapacity(int[] weights, int days) {\n        if (weights.length == 0) return 0;\n        int lo = 0, hi = 0;\n        for (int weight : weights) { lo = Math.max(lo, weight); hi += weight; }\n        while (lo < hi) {\n            int capacity = lo + (hi - lo) / 2;\n            int used = 1, load = 0;\n            for (int weight : weights) {\n                if (load + weight > capacity) { used++; load = 0; }\n                load += weight;\n            }\n            if (used <= days) hi = capacity;\n            else lo = capacity + 1;\n        }\n        return lo;\n    }\n}\n",
    hints: [
      "What are obvious lower and upper bounds on capacity?",
      "For one proposed capacity, simulate the dispatch in order.",
      "Feasibility is monotonic: once a capacity works, larger capacities work too. Binary-search the first feasible capacity.",
    ],
    followUps: [
      "Why does filling each day greedily minimize the number of days?",
      "How would allowing arbitrary reordering change the problem?",
    ],
    commonMistakes: [
      "用平均重量作为下界而忽略最重单件。",
      "把恰好 days 天误当作必须条件。",
    ],
    explanation:
      "容量下界为最大单件重量，上界为总重量。对候选容量，按顺序贪心装满每一天，计算所需天数。可行性随容量增大单调变化，因此可以二分最小可行值。",
    complexity: {
      time: "O(n log S)，S 为总重量",
      space: "O(1)",
    },
    rubric: ["证明可行性判断与二分单调性。", "保持包裹顺序并处理空输入。"],
  },
  {
    id: "remove-handoff",
    title: "Remove Handoff",
    difficulty: "medium",
    topics: ["链表", "双指针"],
    description: [
      "A singly linked handoff chain contains at least one node. Remove the node that is k positions from the end, where k = 1 means the last node.",
      "Return the new head and reuse the remaining nodes. The chain is shown as an array in the examples. Aim to traverse it once.",
    ],
    constraints: [
      "1 <= number of nodes <= 10,000",
      "1 <= k <= number of nodes",
      "-1,000,000 <= node.val <= 1,000,000",
      "The input chain contains no cycle.",
    ],
    methodSignature: "public ListNode removeFromEnd(ListNode head, int k)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public ListNode removeFromEnd(ListNode head, int k) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Remove an interior handoff",
        input: {
          head: [7, 2, 9, 4, 6],
          k: 3,
        },
        expected: [7, 2, 4, 6],
      },
      {
        name: "Remove the head",
        input: {
          head: [8, 5, 1],
          k: 3,
        },
        expected: [5, 1],
      },
    ],
    hiddenTests: [
      {
        name: "Only node",
        input: {
          head: [2],
          k: 1,
        },
        expected: [],
      },
      {
        name: "Tail node",
        input: {
          head: [1, 2, 3],
          k: 1,
        },
        expected: [1, 2],
      },
      {
        name: "Two nodes remove first",
        input: {
          head: [4, 5],
          k: 2,
        },
        expected: [5],
      },
      {
        name: "Two nodes remove last",
        input: {
          head: [4, 5],
          k: 1,
        },
        expected: [4],
      },
      {
        name: "Repeated values",
        input: {
          head: [3, 3, 3, 3],
          k: 2,
        },
        expected: [3, 3, 3],
      },
      {
        name: "Signed nodes",
        input: {
          head: [-1, 0, 2],
          k: 2,
        },
        expected: [-1, 2],
      },
    ],
    invocation: 's.removeFromEnd(linked(in.get("head")), integer(in.get("k")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public ListNode removeFromEnd(ListNode head, int k) {\n        ListNode dummy = new ListNode(0, head);\n        ListNode fast = dummy, slow = dummy;\n        for (int i = 0; i < k; i++) fast = fast.next;\n        while (fast.next != null) { fast = fast.next; slow = slow.next; }\n        slow.next = slow.next.next;\n        return dummy.next;\n    }\n}\n",
    hints: [
      "Can two pointers maintain a fixed distance?",
      "A dummy node can make removing the head look like any other removal.",
      "Advance a fast pointer k nodes from the dummy. Move both pointers until fast reaches the last node; slow then precedes the node to remove.",
    ],
    followUps: [
      "How would you detect an invalid k without a separate full pass?",
      "Why is a dummy node useful when the first node is removed?",
    ],
    commonMistakes: ["双指针间距偏一。", "删除头节点后仍返回旧 head。"],
    explanation:
      "设置哑节点并保持快慢指针相距 k 个节点。快指针到达末节点时，慢指针刚好位于待删除节点之前，修改一次 next 即可。哑节点统一了删除头节点的情况。",
    complexity: {
      time: "O(n)",
      space: "O(1)",
    },
    rubric: ["准确解释指针间距与停止条件。", "覆盖删除头、尾和唯一节点。"],
  },
  {
    id: "route-budget",
    title: "Route Budget",
    difficulty: "medium",
    topics: ["二叉树", "前缀和", "哈希表"],
    description: [
      "Each node in a binary tree carries a signed budget adjustment. Count downward, nonempty paths whose values sum to target.",
      "A path may begin at any node and end at any descendant, but it must follow parent-to-child links without changing direction. Different node paths count separately, even when their values are equal.",
    ],
    constraints: [
      "0 <= number of nodes <= 200",
      "-1,000 <= node.val <= 1,000",
      "-200,000 <= target <= 200,000",
      "Trees use level-order arrays with null for missing children.",
    ],
    methodSignature: "public int countBudgetPaths(TreeNode root, int target)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int countBudgetPaths(TreeNode root, int target) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Paths with different starts",
        input: {
          root: [4, 2, 7, 1, 3, null, -2],
          target: 7,
        },
        expected: 2,
      },
      {
        name: "Two equal routes",
        input: {
          root: [1, 1, 1],
          target: 2,
        },
        expected: 2,
      },
    ],
    hiddenTests: [
      {
        name: "Empty tree",
        input: {
          root: [],
          target: 0,
        },
        expected: 0,
      },
      {
        name: "Zero node",
        input: {
          root: [0],
          target: 0,
        },
        expected: 1,
      },
      {
        name: "Zero branching",
        input: {
          root: [0, 0, 0],
          target: 0,
        },
        expected: 5,
      },
      {
        name: "Signed route",
        input: {
          root: [2, -1, 3, 1, null],
          target: 2,
        },
        expected: 2,
      },
      {
        name: "Repeated prefix",
        input: {
          root: [1, null, 1, null, 1],
          target: 2,
        },
        expected: 2,
      },
      {
        name: "Cross-branch isolation",
        input: {
          root: [5, -3, 2, null, 3],
          target: 5,
        },
        expected: 2,
      },
    ],
    invocation:
      's.countBudgetPaths(tree(in.get("root")), integer(in.get("target")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int countBudgetPaths(TreeNode root, int target) {\n        Map<Long, Integer> prefix = new HashMap<>();\n        prefix.put(0L, 1);\n        return count(root, 0L, target, prefix);\n    }\n    private int count(TreeNode node, long sum, int target, Map<Long, Integer> prefix) {\n        if (node == null) return 0;\n        sum += node.val;\n        int result = prefix.getOrDefault(sum - target, 0);\n        prefix.put(sum, prefix.getOrDefault(sum, 0) + 1);\n        result += count(node.left, sum, target, prefix);\n        result += count(node.right, sum, target, prefix);\n        int remaining = prefix.get(sum) - 1;\n        if (remaining == 0) prefix.remove(sum); else prefix.put(sum, remaining);\n        return result;\n    }\n}\n",
    hints: [
      "Paths can start below the root; a root-to-leaf-only search misses them.",
      "Think about the difference between two prefix sums along the current root-to-node route.",
      "Maintain counts of prefix sums on the active path. At sum S, count previous prefixes S - target, and remove the current prefix when backtracking.",
    ],
    followUps: [
      "Why must the prefix count be undone on return from recursion?",
      "What is the worst-case complexity of starting a traversal at every node?",
    ],
    commonMistakes: [
      "不回退前缀和计数，把不同分支错误连接。",
      "只统计根出发或叶子结束的路径。",
    ],
    explanation:
      "遍历时维护当前根到节点的前缀和及其出现次数。若当前和为 S，之前出现的 S-target 前缀都对应一条符合目标的非空路径。返回上层前删除当前前缀，避免跨分支统计。",
    complexity: {
      time: "期望 O(n)",
      space: "O(h)，h 为树高",
    },
    rubric: ["解释前缀差与路径和的对应关系。", "正确处理负数、零和分支回溯。"],
  },
  {
    id: "build-order",
    title: "Build Order",
    difficulty: "medium",
    topics: ["图", "拓扑排序", "堆"],
    description: [
      "A build has tasks labeled 0 through tasks - 1. Each dependency [a, b] means task a must finish before task b.",
      "Return a valid task ordering. Whenever several tasks are available, choose the smallest label, producing the lexicographically smallest valid ordering. Return an empty array if the dependencies contain a cycle. Repeated dependency pairs count only once.",
    ],
    constraints: [
      "0 <= tasks <= 1,000",
      "0 <= dependencies.length <= 5,000",
      "Every dependency contains two valid task labels.",
      "Self-dependencies and repeated pairs are possible.",
    ],
    methodSignature: "public int[] buildOrder(int tasks, int[][] dependencies)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int[] buildOrder(int tasks, int[][] dependencies) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Several ready tasks",
        input: {
          tasks: 5,
          dependencies: [
            [0, 3],
            [1, 3],
            [3, 4],
          ],
        },
        expected: [0, 1, 2, 3, 4],
      },
      {
        name: "Cyclic build",
        input: {
          tasks: 3,
          dependencies: [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
        },
        expected: [],
      },
    ],
    hiddenTests: [
      {
        name: "No tasks",
        input: {
          tasks: 0,
          dependencies: [],
        },
        expected: [],
      },
      {
        name: "Independent tasks",
        input: {
          tasks: 4,
          dependencies: [],
        },
        expected: [0, 1, 2, 3],
      },
      {
        name: "Reverse chain",
        input: {
          tasks: 4,
          dependencies: [
            [3, 2],
            [2, 1],
            [1, 0],
          ],
        },
        expected: [3, 2, 1, 0],
      },
      {
        name: "Repeated prerequisite",
        input: {
          tasks: 3,
          dependencies: [
            [0, 1],
            [0, 1],
            [1, 2],
          ],
        },
        expected: [0, 1, 2],
      },
      {
        name: "Self dependency",
        input: {
          tasks: 2,
          dependencies: [[1, 1]],
        },
        expected: [],
      },
      {
        name: "New smaller choice",
        input: {
          tasks: 4,
          dependencies: [[2, 0]],
        },
        expected: [1, 2, 0, 3],
      },
      {
        name: "Disconnected cycle",
        input: {
          tasks: 4,
          dependencies: [
            [1, 2],
            [2, 1],
          ],
        },
        expected: [],
      },
    ],
    invocation:
      's.buildOrder(integer(in.get("tasks")), matrix(in.get("dependencies")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int[] buildOrder(int tasks, int[][] dependencies) {\n        List<Set<Integer>> next = new ArrayList<>();\n        for (int i = 0; i < tasks; i++) next.add(new HashSet<>());\n        int[] indegree = new int[tasks];\n        for (int[] edge : dependencies) {\n            if (next.get(edge[0]).add(edge[1])) indegree[edge[1]]++;\n        }\n        PriorityQueue<Integer> ready = new PriorityQueue<>();\n        for (int i = 0; i < tasks; i++) if (indegree[i] == 0) ready.add(i);\n        int[] result = new int[tasks];\n        int count = 0;\n        while (!ready.isEmpty()) {\n            int current = ready.remove();\n            result[count++] = current;\n            for (int child : next.get(current)) if (--indegree[child] == 0) ready.add(child);\n        }\n        return count == tasks ? result : new int[0];\n    }\n}\n",
    hints: [
      "Which tasks can run before any other task finishes?",
      "Track each task's remaining prerequisites and release dependents as tasks complete.",
      "Use indegrees and a min-heap of zero-indegree tasks. If you cannot output every task, a cycle remains.",
    ],
    followUps: [
      "How would you return any valid ordering in linear time?",
      "How could you determine whether the valid ordering is unique?",
    ],
    commonMistakes: [
      "依赖方向反了。",
      "只按初始任务排序，未对后续释放的任务保持最小优先。",
      "重复边导致入度重复计算。",
    ],
    explanation:
      "以去重后的邻接集合建立图与入度。将所有零入度节点放入小根堆，每次取最小标签输出，并更新后继入度。输出数量不足意味着存在环。",
    complexity: {
      time: "O((V + E) log V)",
      space: "O(V + E)",
    },
    rubric: ["明确依赖边方向并检测环。", "通过堆满足确定性最小顺序。"],
  },
  {
    id: "signal-regions",
    title: "Signal Regions",
    difficulty: "medium",
    topics: ["图", "广度优先搜索", "矩阵"],
    description: [
      "A coverage map uses 1 for an active cell and 0 for an inactive cell. Active cells belong to the same region when connected through shared edges.",
      "Count the regions. Diagonal contact does not connect regions. You may modify the map while solving the problem.",
    ],
    constraints: [
      "0 <= grid.length <= 60",
      "0 <= number of columns <= 60",
      "All rows have equal length and contain only 0 or 1.",
    ],
    methodSignature: "public int signalRegions(int[][] grid)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int signalRegions(int[][] grid) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Separated coverage",
        input: {
          grid: [
            [1, 1, 0, 0],
            [0, 1, 0, 1],
            [1, 0, 0, 1],
          ],
        },
        expected: 3,
      },
      {
        name: "Diagonal contact",
        input: {
          grid: [
            [1, 0],
            [0, 1],
          ],
        },
        expected: 2,
      },
    ],
    hiddenTests: [
      {
        name: "No rows",
        input: {
          grid: [],
        },
        expected: 0,
      },
      {
        name: "No columns",
        input: {
          grid: [[], []],
        },
        expected: 0,
      },
      {
        name: "All inactive",
        input: {
          grid: [
            [0, 0],
            [0, 0],
          ],
        },
        expected: 0,
      },
      {
        name: "All active",
        input: {
          grid: [
            [1, 1],
            [1, 1],
          ],
        },
        expected: 1,
      },
      {
        name: "One row",
        input: {
          grid: [[1, 0, 1, 1, 0, 1]],
        },
        expected: 3,
      },
      {
        name: "One column",
        input: {
          grid: [[1], [1], [0], [1]],
        },
        expected: 2,
      },
      {
        name: "Ring around gap",
        input: {
          grid: [
            [1, 1, 1],
            [1, 0, 1],
            [1, 1, 1],
          ],
        },
        expected: 1,
      },
    ],
    invocation: 's.signalRegions(matrix(in.get("grid")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int signalRegions(int[][] grid) {\n        if (grid.length == 0) return 0;\n        int rows = grid.length, cols = grid[0].length, regions = 0;\n        int[] dr = {1, -1, 0, 0}, dc = {0, 0, 1, -1};\n        Queue<int[]> queue = new ArrayDeque<>();\n        for (int r = 0; r < rows; r++) for (int c = 0; c < cols; c++) {\n            if (grid[r][c] != 1) continue;\n            regions++; grid[r][c] = 0; queue.add(new int[]{r, c});\n            while (!queue.isEmpty()) {\n                int[] cell = queue.remove();\n                for (int i = 0; i < 4; i++) {\n                    int nr = cell[0] + dr[i], nc = cell[1] + dc[i];\n                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == 1) {\n                        grid[nr][nc] = 0; queue.add(new int[]{nr, nc});\n                    }\n                }\n            }\n        }\n        return regions;\n    }\n}\n",
    hints: [
      "Once you encounter an active cell, find every cell in its region before counting another region.",
      "Use a traversal and mark cells when they are discovered.",
      "Scan the map. For each unvisited 1, increment the count and run a four-directional BFS that marks the whole component.",
    ],
    followUps: [
      "How would you preserve the original map?",
      "What would change if diagonal neighbors also connected?",
    ],
    commonMistakes: [
      "把对角相邻的格子也连起来。",
      "出队才标记，导致同一格子重复入队。",
    ],
    explanation:
      "扫描所有格子，每发现一个尚未访问的活跃格子，就找到一个新连通分量。通过四方向 BFS 标记该分量，保证每个格子只处理一次。",
    complexity: {
      time: "O(R × C)",
      space: "O(R × C)",
    },
    rubric: ["明确四方向邻接。", "正确标记访问状态并覆盖空矩阵。"],
  },
  {
    id: "token-budget",
    title: "Token Budget",
    difficulty: "medium",
    topics: ["动态规划", "数组"],
    description: [
      "A kiosk accepts token values listed in tokens, with an unlimited supply of each value. Find the fewest tokens that add up to amount exactly.",
      "Return -1 if the amount cannot be formed. Repeated token values do not change the available choices; amount 0 requires no tokens.",
    ],
    constraints: [
      "0 <= tokens.length <= 50",
      "1 <= tokens[i] <= 10,000",
      "0 <= amount <= 5,000",
    ],
    methodSignature: "public int fewestTokens(int[] tokens, int amount)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int fewestTokens(int[] tokens, int amount) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Greedy is insufficient",
        input: {
          tokens: [1, 4, 6],
          amount: 8,
        },
        expected: 2,
      },
      {
        name: "Unreachable amount",
        input: {
          tokens: [3, 7],
          amount: 5,
        },
        expected: -1,
      },
    ],
    hiddenTests: [
      {
        name: "Zero amount",
        input: {
          tokens: [],
          amount: 0,
        },
        expected: 0,
      },
      {
        name: "No token options",
        input: {
          tokens: [],
          amount: 4,
        },
        expected: -1,
      },
      {
        name: "One exact token",
        input: {
          tokens: [9],
          amount: 9,
        },
        expected: 1,
      },
      {
        name: "Repeated denominations",
        input: {
          tokens: [2, 2, 5],
          amount: 9,
        },
        expected: 3,
      },
      {
        name: "Oversized token",
        input: {
          tokens: [10, 20],
          amount: 3,
        },
        expected: -1,
      },
      {
        name: "Several choices",
        input: {
          tokens: [2, 5, 8],
          amount: 12,
        },
        expected: 3,
      },
      {
        name: "Single denomination impossible",
        input: {
          tokens: [4],
          amount: 10,
        },
        expected: -1,
      },
    ],
    invocation:
      's.fewestTokens(ints(in.get("tokens")), integer(in.get("amount")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int fewestTokens(int[] tokens, int amount) {\n        int[] dp = new int[amount + 1];\n        Arrays.fill(dp, amount + 1);\n        dp[0] = 0;\n        for (int total = 1; total <= amount; total++) {\n            for (int token : tokens) {\n                if (token <= total) dp[total] = Math.min(dp[total], dp[total - token] + 1);\n            }\n        }\n        return dp[amount] > amount ? -1 : dp[amount];\n    }\n}\n",
    hints: [
      "Choosing the largest token first can fail.",
      "Define the best answer for every smaller total.",
      "For each total, try every token as the last token. Extend a reachable smaller total by one token and take the minimum.",
    ],
    followUps: [
      "How would you also return the chosen tokens?",
      "How would a limited supply of each token change the state?",
    ],
    commonMistakes: [
      "使用贪心取最大面额，没有证明适用性。",
      "把不可达状态当作 0 或在最大整数上加一造成溢出。",
    ],
    explanation:
      "令 dp[x] 表示拼出总额 x 的最少 token 数。初始 dp[0]=0，其余为不可达。枚举最后一个 token，将 dp[x-token]+1 的最小值作为答案。",
    complexity: {
      time: "O(A × m)，A 为 amount，m 为面额数",
      space: "O(A)",
    },
    rubric: ["准确描述状态、转移和初始化。", "能给出贪心失败的例子。"],
  },
  {
    id: "rest-day-rewards",
    title: "Rest Day Rewards",
    difficulty: "medium",
    topics: ["动态规划", "数组"],
    description: [
      "A sequence of optional workdays offers rewards[i] points on day i. After taking a workday, you must rest the next day, so two adjacent days cannot both be selected.",
      "Return the maximum total reward. You may choose no days.",
    ],
    constraints: [
      "0 <= rewards.length <= 100,000",
      "0 <= rewards[i] <= 10,000",
    ],
    methodSignature: "public int bestReward(int[] rewards)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int bestReward(int[] rewards) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Separated high rewards",
        input: {
          rewards: [5, 1, 2, 8, 3],
        },
        expected: 13,
      },
      {
        name: "Choose no reward",
        input: {
          rewards: [0, 0, 0],
        },
        expected: 0,
      },
    ],
    hiddenTests: [
      {
        name: "No workdays",
        input: {
          rewards: [],
        },
        expected: 0,
      },
      {
        name: "One workday",
        input: {
          rewards: [9],
        },
        expected: 9,
      },
      {
        name: "Two days",
        input: {
          rewards: [7, 12],
        },
        expected: 12,
      },
      {
        name: "Equal rewards",
        input: {
          rewards: [4, 4, 4, 4, 4],
        },
        expected: 12,
      },
      {
        name: "Adjacent peaks",
        input: {
          rewards: [2, 9, 10, 2],
        },
        expected: 12,
      },
      {
        name: "Not just parity",
        input: {
          rewards: [9, 1, 1, 9],
        },
        expected: 18,
      },
    ],
    invocation: 's.bestReward(ints(in.get("rewards")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int bestReward(int[] rewards) {\n        int twoBack = 0, oneBack = 0;\n        for (int reward : rewards) {\n            int current = Math.max(oneBack, twoBack + reward);\n            twoBack = oneBack;\n            oneBack = current;\n        }\n        return oneBack;\n    }\n}\n",
    hints: [
      "At each day, what are the two choices?",
      "Taking today prevents taking yesterday; skipping today preserves yesterday's best result.",
      "Track the best total for the previous prefix and the prefix ending two days earlier. Update with max(skip, take).",
    ],
    followUps: [
      "How would you return the selected day indices?",
      "What changes if the first and last days are also considered adjacent?",
    ],
    commonMistakes: [
      "比较奇数日与偶数日总和，漏掉更灵活的选择。",
      "覆盖状态变量后又把它当作旧值使用。",
    ],
    explanation:
      "对每一天，最优方案要么跳过当天，保留前一天最优值；要么选择当天，将奖励加到前两天最优值上。只需要保存两个历史状态。",
    complexity: {
      time: "O(n)",
      space: "O(1)",
    },
    rubric: ["推导选择与跳过的递推关系。", "正确维护滚动状态并处理空数组。"],
  },
  {
    id: "rising-checkpoints",
    title: "Rising Checkpoints",
    difficulty: "medium",
    topics: ["动态规划", "二分查找", "数组"],
    description: [
      "Choose readings from a timeline while preserving their original order. The chosen values must be strictly increasing, but they do not have to be consecutive.",
      "Return the largest number of readings you can choose. An empty timeline has answer 0.",
    ],
    constraints: [
      "0 <= readings.length <= 20,000",
      "-1,000,000 <= readings[i] <= 1,000,000",
      "Equal values cannot extend a strictly increasing selection.",
    ],
    methodSignature: "public int risingCheckpoints(int[] readings)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int risingCheckpoints(int[] readings) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Timeline with dips",
        input: {
          readings: [5, 1, 4, 2, 3, 8],
        },
        expected: 4,
      },
      {
        name: "Equal readings",
        input: {
          readings: [6, 6, 6],
        },
        expected: 1,
      },
    ],
    hiddenTests: [
      {
        name: "Empty timeline",
        input: {
          readings: [],
        },
        expected: 0,
      },
      {
        name: "One checkpoint",
        input: {
          readings: [-2],
        },
        expected: 1,
      },
      {
        name: "Always rising",
        input: {
          readings: [1, 2, 3, 4],
        },
        expected: 4,
      },
      {
        name: "Always falling",
        input: {
          readings: [7, 5, 3, 1],
        },
        expected: 1,
      },
      {
        name: "Negative values",
        input: {
          readings: [-5, -2, -3, 0, 2],
        },
        expected: 4,
      },
      {
        name: "Alternating repeats",
        input: {
          readings: [1, 3, 2, 3, 2, 4],
        },
        expected: 4,
      },
    ],
    invocation: 's.risingCheckpoints(ints(in.get("readings")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int risingCheckpoints(int[] readings) {\n        int[] tails = new int[readings.length];\n        int size = 0;\n        for (int value : readings) {\n            int lo = 0, hi = size;\n            while (lo < hi) {\n                int mid = lo + (hi - lo) / 2;\n                if (tails[mid] >= value) hi = mid;\n                else lo = mid + 1;\n            }\n            tails[lo] = value;\n            if (lo == size) size++;\n        }\n        return size;\n    }\n}\n",
    hints: [
      "A smaller ending value is more flexible when two selections have the same length.",
      "Keep the smallest possible tail for each achievable selection length.",
      "For each reading, replace the first tail at least as large as it. Append only when it exceeds every tail. Use binary search for that position.",
    ],
    followUps: [
      "How would you reconstruct an actual selection?",
      "How does the comparison change for a nondecreasing selection?",
    ],
    commonMistakes: [
      "把非连续子序列误当连续区间。",
      "允许相等值扩展严格递增序列。",
      "误以为 tails 本身始终是原数组的某条子序列。",
    ],
    explanation:
      "tails[k] 表示长度为 k+1 的递增子序列的最小可能尾值。新值替换第一个不小于它的尾值，或扩展长度。tails 保持有序，可用二分查找更新位置。",
    complexity: {
      time: "O(n log n)",
      space: "O(n)",
    },
    rubric: [
      "清楚解释 tails 的含义而非只背代码。",
      "处理重复值并比较 O(n²) 动态规划方案。",
    ],
  },
  {
    id: "storage-silhouette",
    title: "Storage Silhouette",
    difficulty: "medium",
    topics: ["单调栈", "数组"],
    description: [
      "A row of unit-width storage bays has heights[i] units of usable vertical space in bay i. Choose a consecutive block of bays and a common height that fits every bay in that block.",
      "Return the largest rectangular area that fits. Heights can be zero, and an empty row has area 0.",
    ],
    constraints: [
      "0 <= heights.length <= 2,000",
      "0 <= heights[i] <= 1,000,000",
      "The result fits in a signed 32-bit integer.",
    ],
    methodSignature: "public int largestStorageRectangle(int[] heights)",
    starterCode:
      'import java.util.*;\n\nclass Solution {\n    public int largestStorageRectangle(int[] heights) {\n        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");\n    }\n}\n',
    examples: [
      {
        name: "Mixed bay heights",
        input: {
          heights: [3, 1, 4, 4, 2],
        },
        expected: 8,
      },
      {
        name: "A uniform block",
        input: {
          heights: [5, 5, 5],
        },
        expected: 15,
      },
    ],
    hiddenTests: [
      {
        name: "No bays",
        input: {
          heights: [],
        },
        expected: 0,
      },
      {
        name: "Single bay",
        input: {
          heights: [7],
        },
        expected: 7,
      },
      {
        name: "All zero",
        input: {
          heights: [0, 0, 0],
        },
        expected: 0,
      },
      {
        name: "Increasing heights",
        input: {
          heights: [1, 2, 3, 4],
        },
        expected: 6,
      },
      {
        name: "Decreasing heights",
        input: {
          heights: [4, 3, 2, 1],
        },
        expected: 6,
      },
      {
        name: "Split by zero",
        input: {
          heights: [2, 2, 0, 3, 3],
        },
        expected: 6,
      },
      {
        name: "Wide plateau",
        input: {
          heights: [2, 4, 4, 4, 2],
        },
        expected: 12,
      },
      {
        name: "Large area",
        input: {
          heights: [
            1000000, 1000000, 1000000, 1000000, 1000000, 1000000, 1000000,
            1000000,
          ],
        },
        expected: 8000000,
      },
    ],
    invocation: 's.largestStorageRectangle(ints(in.get("heights")))',
    referenceCode:
      "import java.util.*;\n\nclass Solution {\n    public int largestStorageRectangle(int[] heights) {\n        Deque<Integer> increasing = new ArrayDeque<>();\n        int best = 0;\n        for (int i = 0; i <= heights.length; i++) {\n            int current = i == heights.length ? 0 : heights[i];\n            while (!increasing.isEmpty() && heights[increasing.peek()] > current) {\n                int height = heights[increasing.pop()];\n                int left = increasing.isEmpty() ? -1 : increasing.peek();\n                best = Math.max(best, height * (i - left - 1));\n            }\n            if (i < heights.length) increasing.push(i);\n        }\n        return best;\n    }\n}\n",
    hints: [
      "For a fixed limiting height, how far can its rectangle extend in each direction?",
      "A lower bay tells you the right boundary of some earlier heights.",
      "Maintain indices in a nondecreasing-height stack. On a lower height, pop completed rectangles and compute width from the new stack top. Add a final zero-height step to flush the stack.",
    ],
    followUps: [
      "Why is the width i - left - 1 after a pop?",
      "How would you extend this idea to a binary grid?",
    ],
    commonMistakes: [
      "弹栈后错误使用被弹索引计算左边界。",
      "忘记处理遍历结束后仍留在栈中的高度。",
    ],
    explanation:
      "栈保存高度单调不降的索引。遇到更矮的 bay 时，被弹出的高度已经确定右边界，新的栈顶给出左边界。计算该高度能覆盖的最大宽度，末尾用高度 0 完成清算。",
    complexity: {
      time: "O(n)",
      space: "O(n)",
    },
    rubric: [
      "推导弹栈时的左右边界与宽度。",
      "覆盖递增、递减、相等高度和零值。",
    ],
  },
];

export function getProblem(id: string): Problem {
  const problem = problems.find((item) => item.id === id);
  if (!problem) throw new Error("Unknown problem");
  return problem;
}

export function publicProblem(problem: Problem): PublicProblem {
  return {
    id: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    description: problem.description,
    constraints: problem.constraints,
    methodSignature: problem.methodSignature,
    starterCode: problem.starterCode,
    examples: problem.examples,
  };
}
