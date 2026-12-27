import type { JsonValue, Problem, StudyPlan, TestCase } from "./types";

// Canonical LeetCode tasks, checked against the linked public problem pages.
// Brief descriptions are independently worded summaries. The Java solutions,
// local examples, and hidden checks are maintained here, not LeetCode judge data.
const TOP: StudyPlan[] = ["Top Interview 150"];
const SEVENTY_FIVE: StudyPlan[] = ["LeetCode 75"];
const BOTH: StudyPlan[] = ["Top Interview 150", "LeetCode 75"];
const test = (
  name: string,
  input: Record<string, JsonValue>,
  expected: JsonValue,
): TestCase => ({ name, input, expected });
const java = (signature: string, body: string, helpers = "") =>
  `import java.util.*;\n\nclass Solution {\n    ${signature} {\n${body}\n    }\n${helpers}}\n`;
type Definition = Omit<
  Problem,
  "id" | "source" | "starterCode" | "referenceCode" | "examples" | "hiddenTests"
> & {
  number: number;
  slug: string;
  plans: StudyPlan[];
  body: string;
  helpers?: string;
  cases: TestCase[];
};
function define({
  number,
  slug,
  plans,
  body,
  helpers,
  cases,
  ...data
}: Definition): Problem {
  return {
    ...data,
    id: `lc-${number}`,
    source: {
      platform: "LeetCode",
      number,
      url: `https://leetcode.com/problems/${slug}/`,
      studyPlans: plans,
      verifiedAt: "2026-12-27",
    },
    starterCode: java(
      data.methodSignature,
      '        // Explain your approach, then implement it here.\n        throw new UnsupportedOperationException("Implement your solution.");',
    ),
    referenceCode: java(data.methodSignature, body, helpers),
    examples: cases.slice(0, 2),
    hiddenTests: cases.slice(2),
  };
}
export const leetcodeProblems: Problem[] = [
  define({
    number: 1,
    slug: "two-sum",
    title: "Two Sum",
    difficulty: "easy",
    plans: TOP,
    topics: ["数组", "哈希表"],
    description: [
      "Find the two positions in nums whose values total target. A position cannot be reused.",
      "There is exactly one valid pair. Return its zero-based indices in either order.",
    ],
    constraints: [
      "nums has 2–10,000 elements.",
      "Each value and target are between -10^9 and 10^9.",
      "Exactly one pair of distinct indices is a solution.",
    ],
    methodSignature: "public int[] twoSum(int[] nums, int target)",
    invocation: 's.twoSum(ints(in.get("nums")), integer(in.get("target")))',
    comparison: "unordered-indices",
    body: `        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            Integer j = seen.get(target - nums[i]);
            if (j != null) return new int[]{j, i};
            seen.put(nums[i], i);
        }
        throw new IllegalArgumentException("Expected one valid pair");`,
    cases: [
      test("A pair of positions", { nums: [4, 8, 1, 6], target: 10 }, [0, 3]),
      test("Signed values", { nums: [-6, 2, 10, 3], target: 4 }, [0, 2]),
      test(
        "Equal values, different positions",
        { nums: [5, 5], target: 10 },
        [0, 1],
      ),
      test("Two zeroes", { nums: [0, 7, 4, 0], target: 0 }, [0, 3]),
      test("Later pair", { nums: [1, 9, 6], target: 15 }, [1, 2]),
      test("Negative target", { nums: [-7, -4, -2], target: -9 }, [0, 2]),
      test(
        "Value bounds",
        { nums: [1000000000, -1000000000, 17], target: 0 },
        [0, 1],
      ),
      test("Final positions", { nums: [8, 3, 12, 20], target: 32 }, [2, 3]),
    ],
    hints: [
      "What value would complete a pair with the element you are considering?",
      "Consider what information about earlier elements would make that check fast.",
      "Store earlier values with their indices; check for a complement before recording the current position.",
    ],
    followUps: [
      "What changes if there can be several valid pairs?",
      "How would a sorted input change your choices?",
    ],
    commonMistakes: [
      "先写入当前位置再查找补数，可能重复使用同一索引。",
      "返回数值而非索引，或额外要求最小索引顺序。",
    ],
    explanation:
      "逐个处理元素，先查找补数的已见索引，再记录当前元素。命中时两个索引必然不同；唯一解保证任一命中就是所需结果。返回顺序不影响正确性。",
    complexity: { time: "期望 O(n)", space: "O(n)" },
    rubric: [
      "说明唯一解和不同索引的约束。",
      "认可任意索引返回顺序，不添加不存在的平局规则。",
    ],
  }),
  define({
    number: 242,
    slug: "valid-anagram",
    title: "Valid Anagram",
    difficulty: "easy",
    plans: TOP,
    topics: ["字符串", "哈希表"],
    description: [
      "Decide whether rearranging all characters of s can produce t. Every character occurrence must be used exactly once.",
    ],
    constraints: [
      "Each string has 1–50,000 characters.",
      "Both strings contain only lowercase English letters.",
    ],
    methodSignature: "public boolean isAnagram(String s, String t)",
    invocation: 's.isAnagram(text(in.get("s")), text(in.get("t")))',
    body: `        if (s.length() != t.length()) return false;
        int[] balance = new int[26];
        for (int i = 0; i < s.length(); i++) {
            balance[s.charAt(i) - 'a']++;
            balance[t.charAt(i) - 'a']--;
        }
        for (int count : balance) if (count != 0) return false;
        return true;`,
    cases: [
      test("Rearranged letters", { s: "listen", t: "silent" }, true),
      test("Different counts", { s: "aabc", t: "abbc" }, false),
      test("One matching letter", { s: "z", t: "z" }, true),
      test("Different letters", { s: "a", t: "b" }, false),
      test("Different lengths", { s: "aa", t: "a" }, false),
      test("Repeated letters", { s: "bbaa", t: "abab" }, true),
      test("Same set, wrong multiplicities", { s: "abb", t: "baa" }, false),
      test("Same string", { s: "xyzz", t: "xyzz" }, true),
    ],
    hints: [
      "Which information must rearranging a string preserve?",
      "Track how often each allowed character occurs.",
      "Compare lengths, then increment counts for one string and decrement them for the other; all final counts must balance.",
    ],
    followUps: [
      "How would you handle Unicode code points?",
      "How could you group many strings by this relationship?",
    ],
    commonMistakes: [
      "只比较字符集合，忽略重复次数。",
      "把仅适用小写英文的下标运算直接用于 Unicode。",
    ],
    explanation:
      "长度相同且每个字符出现次数相同，恰好意味着一个字符串是另一个的重排。26 个计数器记录两边的频次差，最终全部为零即可。",
    complexity: { time: "O(|s| + |t|)", space: "O(1)，固定 26 个计数器" },
    rubric: ["区分字符集合与多重集合。", "准确说明固定字符集对空间的影响。"],
  }),
  define({
    number: 35,
    slug: "search-insert-position",
    title: "Search Insert Position",
    difficulty: "easy",
    plans: TOP,
    topics: ["数组", "二分"],
    description: [
      "Find target in a strictly increasing nums array. If it is absent, report the position where inserting it would preserve the order.",
      "The required running time is logarithmic in the array length.",
    ],
    constraints: [
      "nums has 1–10,000 distinct elements in increasing order.",
      "Values and target lie between -10,000 and 10,000.",
    ],
    methodSignature: "public int searchInsert(int[] nums, int target)",
    invocation:
      's.searchInsert(ints(in.get("nums")), integer(in.get("target")))',
    body: `        int left = 0, right = nums.length;
        while (left < right) {
            int mid = left + (right - left) / 2;
            if (nums[mid] < target) left = mid + 1;
            else right = mid;
        }
        return left;`,
    cases: [
      test("Existing value", { nums: [2, 6, 11, 19], target: 11 }, 2),
      test("Insertion inside", { nums: [2, 6, 11, 19], target: 9 }, 2),
      test("Before first", { nums: [2, 6, 11, 19], target: -2 }, 0),
      test("After last", { nums: [2, 6, 11, 19], target: 25 }, 4),
      test("Singleton found", { nums: [3], target: 3 }, 0),
      test("Singleton append", { nums: [3], target: 4 }, 1),
      test("Negative gap", { nums: [-8, -3, 0, 7], target: -2 }, 2),
      test("Value bounds", { nums: [-10000, 10000], target: 10000 }, 1),
    ],
    hints: [
      "What condition describes the insertion position even when target is absent?",
      "Discard a half of the remaining positions after comparing the middle value.",
      "Maintain a half-open range containing the first position whose value is at least target, with nums.length as the append position.",
    ],
    followUps: [
      "How would allowing duplicates change the requested position?",
      "Can you express and prove your loop invariant?",
    ],
    commonMistakes: [
      "不存在时返回 -1，而不是插入位置。",
      "闭区间与半开区间更新混用，导致死循环或越界。",
    ],
    explanation:
      "在半开区间中寻找第一个不小于 target 的位置。中点过小时排除中点及左侧，否则保留中点为候选。区间收缩为空时 left 即答案，也可能等于数组长度。",
    complexity: { time: "O(log n)", space: "O(1)" },
    rubric: [
      "明确输入严格递增，没有重复值。",
      "线性扫描可作为基线，但不满足题目要求的 O(log n)。",
    ],
  }),
  define({
    number: 206,
    slug: "reverse-linked-list",
    title: "Reverse Linked List",
    difficulty: "easy",
    plans: SEVENTY_FIVE,
    topics: ["链表"],
    description: [
      "Reverse the direction of the links in the supplied singly linked list and return the head of the reversed list.",
    ],
    constraints: [
      "The list contains 0–5,000 nodes.",
      "Node values lie between -5,000 and 5,000.",
    ],
    methodSignature: "public ListNode reverseList(ListNode head)",
    invocation: 's.reverseList(linked(in.get("head")))',
    body: `        ListNode previous = null;
        while (head != null) {
            ListNode next = head.next;
            head.next = previous;
            previous = head;
            head = next;
        }
        return previous;`,
    cases: [
      test("Three nodes", { head: [8, 3, 5] }, [5, 3, 8]),
      test("Repeated values", { head: [9, 9, 2] }, [2, 9, 9]),
      test("Empty", { head: [] }, []),
      test("Singleton", { head: [4] }, [4]),
      test("Signed pair", { head: [-3, 7] }, [7, -3]),
      test("Zeros", { head: [0, 0, 1] }, [1, 0, 0]),
      test("Bounds", { head: [-5000, 5000] }, [5000, -5000]),
      test("Longer list", { head: [1, 3, 5, 7, 9, 11] }, [11, 9, 7, 5, 3, 1]),
    ],
    hints: [
      "What information would be lost if you immediately overwrite next?",
      "Keep separate references for the reversed prefix and the remaining suffix.",
      "Save the successor, redirect the current next pointer toward the reversed prefix, then advance both references.",
    ],
    followUps: [
      "How would a recursive version manage its call stack?",
      "How would you reverse only a contiguous portion of this list?",
    ],
    commonMistakes: [
      "改写 next 之前没有保存后继。",
      "返回原头，或未把反转后的尾节点指向 null。",
    ],
    explanation:
      "previous 始终是已反转前缀的头，head 是尚未处理的后缀。每次保存后继、反转一条边，再移动两个头指针；后缀为空时返回 previous。",
    complexity: { time: "O(n)", space: "O(1)" },
    rubric: [
      "能够解释指针改写的顺序。",
      "接受递归正确解，同时计算调用栈空间。",
    ],
  }),
  define({
    number: 104,
    slug: "maximum-depth-of-binary-tree",
    title: "Maximum Depth of Binary Tree",
    difficulty: "easy",
    plans: BOTH,
    topics: ["树", "BFS", "DFS"],
    description: [
      "Return the largest number of nodes on a path from the root to a leaf. An empty tree has depth zero.",
    ],
    constraints: [
      "The tree contains 0–10,000 nodes.",
      "Node values lie between -100 and 100.",
    ],
    methodSignature: "public int maxDepth(TreeNode root)",
    invocation: 's.maxDepth(tree(in.get("root")))',
    body: `        if (root == null) return 0;
        Queue<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        int depth = 0;
        while (!queue.isEmpty()) {
            int width = queue.size();
            for (int i = 0; i < width; i++) {
                TreeNode node = queue.remove();
                if (node.left != null) queue.add(node.left);
                if (node.right != null) queue.add(node.right);
            }
            depth++;
        }
        return depth;`,
    cases: [
      test("Three levels", { root: [4, 2, 7, null, 3, 5, 9] }, 3),
      test("Right chain", { root: [6, null, 8, null, 10, null, 12] }, 4),
      test("Empty", { root: [] }, 0),
      test("Singleton", { root: [1] }, 1),
      test("Two levels", { root: [0, -1, 1] }, 2),
      test("Left chain", { root: [1, 2, null, 3, null, 4] }, 4),
      test(
        "Uneven branches",
        { root: [1, 2, 3, 4, null, null, 5, null, null, 6] },
        4,
      ),
      test("Value bounds", { root: [-100, null, 100] }, 2),
    ],
    hints: [
      "How is the depth of a nonempty tree related to its children?",
      "Either process complete levels or combine the answers for the subtrees.",
      "For a recursive formulation, an absent node contributes zero; otherwise add one to the larger child depth.",
    ],
    followUps: [
      "How does tree shape affect BFS versus DFS memory?",
      "What practical problem can a very deep recursive call chain cause in Java?",
    ],
    commonMistakes: [
      "按边数计算深度，导致单节点结果为 0。",
      "把所有遍历方式的空间一律写成 O(1)。",
    ],
    explanation:
      "参考实现按层遍历，每完整处理一层将深度增加一。递归返回 1 + max(左右子树深度) 同样正确，空树返回零；不能因为采用 DFS 而否定方案。",
    complexity: { time: "O(n)", space: "O(w)，w 为最大层宽" },
    rubric: [
      "正确处理空树并按节点数计算。",
      "能区分 DFS 的 O(h) 调用栈与 BFS 的 O(w) 队列。",
    ],
  }),
  define({
    number: 209,
    slug: "minimum-size-subarray-sum",
    title: "Minimum Size Subarray Sum",
    difficulty: "medium",
    plans: TOP,
    topics: ["滑动窗口", "数组"],
    description: [
      "Among contiguous segments of the positive array nums, find the shortest whose total is at least target. Return its length, or zero if none qualifies.",
    ],
    constraints: [
      "target is between 1 and 10^9.",
      "nums contains 1–100,000 elements, each between 1 and 10,000.",
    ],
    methodSignature: "public int minSubArrayLen(int target, int[] nums)",
    invocation:
      's.minSubArrayLen(integer(in.get("target")), ints(in.get("nums")))',
    body: `        int left = 0, sum = 0, best = nums.length + 1;
        for (int right = 0; right < nums.length; right++) {
            sum += nums[right];
            while (sum >= target) {
                best = Math.min(best, right - left + 1);
                sum -= nums[left++];
            }
        }
        return best > nums.length ? 0 : best;`,
    cases: [
      test("Short segment", { target: 10, nums: [3, 2, 6, 4, 5] }, 2),
      test("Unreachable", { target: 30, nums: [3, 2, 6, 4, 5] }, 0),
      test("Exact singleton", { target: 5, nums: [5] }, 1),
      test("Small singleton", { target: 6, nums: [5] }, 0),
      test("Entire array", { target: 3, nums: [1, 1, 1] }, 3),
      test("Minimum exceeds target", { target: 5, nums: [2, 2, 2, 2] }, 3),
      test("Large value inside", { target: 7, nums: [1, 7, 2] }, 1),
      test("Value bound", { target: 20000, nums: [10000, 10000, 1] }, 2),
    ],
    hints: [
      "How do extending and shrinking a segment change its sum when every value is positive?",
      "After a segment qualifies, consider whether removing its leftmost value gives a shorter valid one.",
      "Move the right boundary forward; while the sum still meets target, record the length and advance the left boundary.",
    ],
    followUps: [
      "What fails if negative values are allowed?",
      "Can you design an O(n log n) alternative?",
    ],
    commonMistakes: [
      "只接受和恰好等于 target 的片段。",
      "因为 while 嵌套在 for 中就断言平方复杂度。",
    ],
    explanation:
      "正数保证右边界扩展只会增大和，左边界收缩只会减小和。对每个右端尽量收缩并更新最短长度，每个元素最多进入和离开窗口各一次。",
    complexity: { time: "O(n)", space: "O(1)" },
    rubric: [
      "说明正数条件与连续片段约定。",
      "通过指针总移动次数论证摊还线性时间。",
    ],
  }),
  define({
    number: 3,
    slug: "longest-substring-without-repeating-characters",
    title: "Longest Substring Without Repeating Characters",
    difficulty: "medium",
    plans: TOP,
    topics: ["字符串", "滑动窗口"],
    description: [
      "Find the longest contiguous part of s in which each character occurs at most once, and return its length. Character comparisons are case-sensitive.",
    ],
    constraints: [
      "s has 0–100,000 characters.",
      "Characters may be English letters, digits, punctuation or spaces.",
    ],
    methodSignature: "public int lengthOfLongestSubstring(String s)",
    invocation: 's.lengthOfLongestSubstring(text(in.get("s")))',
    body: `        Map<Character, Integer> last = new HashMap<>();
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char ch = s.charAt(right);
            Integer prior = last.put(ch, right);
            if (prior != null) left = Math.max(left, prior + 1);
            best = Math.max(best, right - left + 1);
        }
        return best;`,
    cases: [
      test("Repeat with later extension", { s: "dvdf" }, 3),
      test("Old occurrence outside window", { s: "tmmzuxt" }, 5),
      test("Empty", { s: "" }, 0),
      test("All equal", { s: "gggg" }, 1),
      test("Spaces and punctuation", { s: "a a!" }, 3),
      test("Mixed character classes", { s: "Ab1!Ab" }, 4),
      test("Left boundary never retreats", { s: "abba" }, 2),
      test("Distinct characters", { s: "qwerty" }, 6),
    ],
    hints: [
      "What invalidates a candidate contiguous segment?",
      "Keep a boundary that excludes duplicate characters from the current segment.",
      "Track each character's latest index and move the left boundary forward past a conflicting occurrence, never backward.",
    ],
    followUps: [
      "How would you allow at most k distinct characters?",
      "How would you process characters arriving incrementally?",
    ],
    commonMistakes: [
      "计算子序列而不是连续子串。",
      "直接将左边界设为旧索引加一，导致边界后退。",
    ],
    explanation:
      "维护没有重复字符的窗口以及每个字符最近出现的位置。重复字符在窗口内时把左边界移到它之后；在窗口外则保持左边界。每步更新最大窗口长度。",
    complexity: { time: "期望 O(n)", space: "O(min(n, Σ))，Σ 为字符集大小" },
    rubric: [
      "不把字符范围缩成只包含 36 个字母数字。",
      "认可逐次收缩的集合窗口和最近位置跳跃两种正确方案。",
    ],
  }),
  define({
    number: 15,
    slug: "3sum",
    title: "3Sum",
    difficulty: "medium",
    plans: TOP,
    topics: ["数组", "双指针", "排序"],
    description: [
      "List the distinct groups of three values from nums that total zero. The three values must come from three different indices.",
      "Return values, not positions. Repeated value-triplets appear once; both triplet order and order within each triplet are irrelevant.",
    ],
    constraints: [
      "nums has 3–3,000 elements.",
      "Each element lies between -100,000 and 100,000.",
    ],
    methodSignature: "public List<List<Integer>> threeSum(int[] nums)",
    invocation: 's.threeSum(ints(in.get("nums")))',
    comparison: "unordered-triplets",
    body: `        Arrays.sort(nums);
        List<List<Integer>> answer = new ArrayList<>();
        for (int i = 0; i + 2 < nums.length; i++) {
            if (i > 0 && nums[i] == nums[i-1]) continue;
            int left = i+1, right = nums.length-1;
            while (left < right) {
                int sum = nums[i] + nums[left] + nums[right];
                if (sum < 0) left++;
                else if (sum > 0) right--;
                else {
                    answer.add(Arrays.asList(nums[i], nums[left], nums[right]));
                    int a = nums[left], b = nums[right];
                    while (left < right && nums[left] == a) left++;
                    while (left < right && nums[right] == b) right--;
                }
            }
        }
        return answer;`,
    cases: [
      test("Several triplets", { nums: [-3, 0, 1, 2, -1, -2] }, [
        [-3, 1, 2],
        [-2, 0, 2],
        [-1, 0, 1],
      ]),
      test("Repeated values", { nums: [-2, -2, 4, 0, 0, 0] }, [
        [-2, -2, 4],
        [0, 0, 0],
      ]),
      test("All positive", { nums: [1, 2, 4] }, []),
      test("All negative", { nums: [-5, -4, -1] }, []),
      test("Duplicate answers removed", { nums: [-1, -1, 2, 2] }, [
        [-1, -1, 2],
      ]),
      test("Four zeros", { nums: [0, 0, 0, 0] }, [[0, 0, 0]]),
      test("Value bounds", { nums: [-100000, 0, 100000] }, [
        [-100000, 0, 100000],
      ]),
      test("No reused index", { nums: [-2, 1, 4] }, []),
    ],
    hints: [
      "How can you avoid returning the same three values from different index choices?",
      "After fixing one value, consider the remaining two-value search in sorted order.",
      "Sort, skip repeated fixed values, and use inward-moving pointers for the remaining pair; skip repeated pointer values after recording a match.",
    ],
    followUps: [
      "How would requiring index triples change deduplication?",
      "How would you generalize the search to four values?",
    ],
    commonMistakes: [
      "漏掉由不同位置提供的相同值，例如两个 -2。",
      "把重复索引组合都当作独立答案，或要求固定输出顺序。",
    ],
    explanation:
      "排序后固定第一个值，用双指针寻找其相反数。总和过小移动左指针、过大移动右指针；命中后跳过重复值。固定值也去重，得到所有不重复的数值三元组。",
    complexity: { time: "O(n²)", space: "O(log n) 排序辅助空间，不计结果" },
    rubric: [
      "区分不同索引与唯一数值组合。",
      "返回顺序不限，但同一三元组不能重复。",
    ],
  }),
  define({
    number: 56,
    slug: "merge-intervals",
    title: "Merge Intervals",
    difficulty: "medium",
    plans: TOP,
    topics: ["区间", "排序"],
    description: [
      "Combine overlapping closed intervals into nonoverlapping intervals covering the same points. Intervals sharing an endpoint overlap.",
    ],
    constraints: [
      "There are 1–10,000 intervals, each with two endpoints.",
      "For every interval, 0 <= start <= end <= 10,000.",
    ],
    methodSignature: "public int[][] merge(int[][] intervals)",
    invocation: 's.merge(matrix(in.get("intervals")))',
    comparison: "unordered-intervals",
    body: `        Arrays.sort(intervals, Comparator.comparingInt(a -> a[0]));
        List<int[]> answer = new ArrayList<>();
        for (int[] interval : intervals) {
            if (answer.isEmpty() || answer.get(answer.size()-1)[1] < interval[0]) {
                answer.add(interval.clone());
            } else {
                int[] last = answer.get(answer.size()-1);
                last[1] = Math.max(last[1], interval[1]);
            }
        }
        return answer.toArray(new int[answer.size()][]);`,
    cases: [
      test(
        "Overlap across input order",
        {
          intervals: [
            [6, 8],
            [1, 4],
            [3, 7],
          ],
        },
        [[1, 8]],
      ),
      test(
        "Separated intervals",
        {
          intervals: [
            [10, 11],
            [1, 2],
            [4, 5],
          ],
        },
        [
          [1, 2],
          [4, 5],
          [10, 11],
        ],
      ),
      test("Point interval", { intervals: [[3, 3]] }, [[3, 3]]),
      test(
        "Containment",
        {
          intervals: [
            [1, 9],
            [2, 3],
            [4, 8],
          ],
        },
        [[1, 9]],
      ),
      test(
        "Shared endpoint",
        {
          intervals: [
            [2, 4],
            [4, 6],
          ],
        },
        [[2, 6]],
      ),
      test(
        "Duplicates",
        {
          intervals: [
            [3, 5],
            [3, 5],
          ],
        },
        [[3, 5]],
      ),
      test(
        "Endpoint bounds",
        {
          intervals: [
            [0, 10000],
            [1, 2],
          ],
        },
        [[0, 10000]],
      ),
      test(
        "Distinct points",
        {
          intervals: [
            [5, 5],
            [6, 6],
          ],
        },
        [
          [5, 5],
          [6, 6],
        ],
      ),
    ],
    hints: [
      "Which ordering would let you finish one merged region before starting another?",
      "Compare each interval with the last unfinished merged interval.",
      "Sort by start; append separated intervals, otherwise extend the current end to the larger endpoint.",
    ],
    followUps: [
      "What if the input intervals are already ordered by start?",
      "How would inserting one new interval differ when existing intervals are already disjoint?",
    ],
    commonMistakes: [
      "直接用新区间终点覆盖旧终点，错误缩短包含区间。",
      "把相接闭区间当作不相交。",
    ],
    explanation:
      "按起点排序后，当前区间若与最后一个结果相交，只需把其终点扩展到两者最大值；若不相交，前一个结果已经结束，开始新结果。",
    complexity: { time: "O(n log n)", space: "O(n)，包括结果和排序辅助空间" },
    rubric: [
      "准确处理包含、相接和重复区间。",
      "说明排序为何让只检查最后一个结果成立。",
    ],
  }),
  define({
    number: 739,
    slug: "daily-temperatures",
    title: "Daily Temperatures",
    difficulty: "medium",
    plans: SEVENTY_FIVE,
    topics: ["栈", "数组"],
    description: [
      "For each day's temperature, report the number of days until the first strictly warmer day. Use zero when no later day is warmer.",
    ],
    constraints: [
      "There are 1–100,000 daily temperatures.",
      "Every temperature is between 30 and 100.",
    ],
    methodSignature: "public int[] dailyTemperatures(int[] temperatures)",
    invocation: 's.dailyTemperatures(ints(in.get("temperatures")))',
    body: `        int[] wait = new int[temperatures.length];
        Deque<Integer> unresolved = new ArrayDeque<>();
        for (int i = 0; i < temperatures.length; i++) {
            while (!unresolved.isEmpty() && temperatures[i] > temperatures[unresolved.peek()]) {
                int day = unresolved.pop();
                wait[day] = i - day;
            }
            unresolved.push(i);
        }
        return wait;`,
    cases: [
      test(
        "Changing temperatures",
        { temperatures: [60, 63, 61, 66] },
        [1, 2, 1, 0],
      ),
      test(
        "Equal intermediate days",
        { temperatures: [80, 78, 78, 81] },
        [3, 2, 1, 0],
      ),
      test("Single day", { temperatures: [30] }, [0]),
      test("No strictly warmer day", { temperatures: [45, 45] }, [0, 0]),
      test("Increasing", { temperatures: [50, 60, 70] }, [1, 1, 0]),
      test("Decreasing", { temperatures: [90, 80, 70] }, [0, 0, 0]),
      test("Boundaries", { temperatures: [100, 30, 100] }, [0, 1, 0]),
      test(
        "Several pending days",
        { temperatures: [70, 60, 65, 80] },
        [3, 1, 1, 0],
      ),
    ],
    hints: [
      "Which earlier days are still waiting for their first warmer day?",
      "Organize unresolved days so a new temperature can settle a suffix of them.",
      "Keep unresolved indices in a stack with nonincreasing temperatures; a warmer day pops them and supplies their index differences.",
    ],
    followUps: [
      "Why does the nested loop still have linear total work?",
      "Could the bounded temperature range support another approach?",
    ],
    commonMistakes: [
      "用 >= 判定升温，导致相等温度提前结算。",
      "返回温差而非天数，或保存温度而丢失索引。",
    ],
    explanation:
      "栈中保留尚未遇到更高温度的索引。新温度比栈顶高时，当前日就是栈顶的第一个更暖日；结算天数并继续弹栈。每个索引至多入栈、出栈各一次。",
    complexity: { time: "O(n)", space: "O(n)" },
    rubric: [
      "区分严格更暖与相等。",
      "证明总弹栈次数并认可利用固定温度范围的正确方案。",
    ],
  }),
  define({
    number: 33,
    slug: "search-in-rotated-sorted-array",
    title: "Search in Rotated Sorted Array",
    difficulty: "medium",
    plans: TOP,
    topics: ["二分", "数组"],
    description: [
      "nums was strictly increasing before a possible rotation. Locate target in the current array, returning its index or -1 when absent.",
      "The required running time is O(log n).",
    ],
    constraints: [
      "nums has 1–5,000 distinct elements.",
      "Values and target lie between -10,000 and 10,000.",
    ],
    methodSignature: "public int search(int[] nums, int target)",
    invocation: 's.search(ints(in.get("nums")), integer(in.get("target")))',
    body: `        int left = 0, right = nums.length - 1;
        while (left <= right) {
            int mid = left + (right-left)/2;
            if (nums[mid] == target) return mid;
            if (nums[left] <= nums[mid]) {
                if (nums[left] <= target && target < nums[mid]) right = mid-1;
                else left = mid+1;
            } else {
                if (nums[mid] < target && target <= nums[right]) left = mid+1;
                else right = mid-1;
            }
        }
        return -1;`,
    cases: [
      test(
        "Target after rotation",
        { nums: [8, 11, 15, 1, 3, 5], target: 3 },
        4,
      ),
      test("Missing", { nums: [8, 11, 15, 1, 3, 5], target: 7 }, -1),
      test("One found", { nums: [6], target: 6 }, 0),
      test("One missing", { nums: [6], target: 5 }, -1),
      test("No rotation", { nums: [1, 3, 6, 9], target: 9 }, 3),
      test("First element", { nums: [9, 1, 3, 6], target: 9 }, 0),
      test("Last element", { nums: [3, 6, 9, 1], target: 1 }, 3),
      test("Signed values", { nums: [-1, 0, 8, -8, -4], target: -8 }, 3),
    ],
    hints: [
      "Even after rotation, what can you say about the two halves around a midpoint?",
      "Identify an ordered half and ask whether target lies inside its value range.",
      "After checking the midpoint, keep the ordered half only if its bounds contain target; otherwise continue in the other half.",
    ],
    followUps: [
      "What changes if duplicate values are permitted?",
      "Could you first locate the rotation boundary and then search?",
    ],
    commonMistakes: [
      "把旋转数组整体当成有序。",
      "边界上的相等判断错误，漏掉首尾元素。",
    ],
    explanation:
      "不同元素保证中点两侧至少有一侧有序。根据 target 是否落在该有序侧的范围中排除一半，直至找到目标或区间为空。",
    complexity: { time: "O(log n)", space: "O(1)" },
    rubric: [
      "维护含目标的候选区间。",
      "重复值只在延伸问题中出现；线性扫描未满足主问题复杂度要求。",
    ],
  }),
  define({
    number: 875,
    slug: "koko-eating-bananas",
    title: "Koko Eating Bananas",
    difficulty: "medium",
    plans: SEVENTY_FIVE,
    topics: ["二分", "数组"],
    description: [
      "Choose an integer eating speed for Koko. In each hour she works on just one banana pile, eating up to that speed; unused time in the hour cannot be transferred to another pile.",
      "Find the smallest speed that finishes every pile within h hours.",
    ],
    constraints: [
      "There are 1–10,000 piles, each containing 1–10^9 bananas.",
      "piles.length <= h <= 10^9.",
    ],
    methodSignature: "public int minEatingSpeed(int[] piles, int h)",
    invocation: 's.minEatingSpeed(ints(in.get("piles")), integer(in.get("h")))',
    body: `        int low = 1, high = 1;
        for (int pile : piles) high = Math.max(high, pile);
        while (low < high) {
            int speed = low + (high-low)/2;
            long hours = 0;
            for (int pile : piles) hours += (pile + (long)speed - 1) / speed;
            if (hours <= h) high = speed;
            else low = speed + 1;
        }
        return low;`,
    cases: [
      test("Partial hours", { piles: [5, 9, 13], h: 6 }, 5),
      test("One hour per pile", { piles: [7, 15, 8], h: 3 }, 15),
      test("One banana", { piles: [1], h: 1 }, 1),
      test("One pile", { piles: [12], h: 5 }, 3),
      test("Abundant time", { piles: [3, 3, 3], h: 100 }, 1),
      test(
        "Large pile counts",
        { piles: [1000000000, 1000000000, 1000000000], h: 1000000000 },
        4,
      ),
      test("Large integer speed", { piles: [1000000000], h: 2 }, 500000000),
      test("Exact division", { piles: [8, 8], h: 4 }, 4),
    ],
    hints: [
      "What happens to completion time when you increase the speed?",
      "Think of testing a proposed speed rather than directly constructing the optimum.",
      "For a speed k, total hours are the sum of each pile's rounded-up division by k. Binary-search the first speed whose total fits h.",
    ],
    followUps: [
      "Why is dividing the total number of bananas by h only a lower bound?",
      "What would change if an hour could be shared across piles?",
    ],
    commonMistakes: [
      "对总香蕉数统一向上取整，忽略每堆单独占用小时。",
      "搜索边界或可行条件反向，返回最大可行速度。",
    ],
    explanation:
      "速度越大，总耗时不会增加，所以可行性单调。单堆需要 ceil(pile / speed) 小时，逐堆相加后在 1 到最大堆大小之间寻找首个可行速度。参考实现用 long 汇总小时数。",
    complexity: { time: "O(n log M)，M 为最大堆大小", space: "O(1)" },
    rubric: [
      "每堆独立取整，并证明可行性单调。",
      "检查整型边界，认可安全提前终止的实现。",
    ],
  }),
  define({
    number: 19,
    slug: "remove-nth-node-from-end-of-list",
    title: "Remove Nth Node From End of List",
    difficulty: "medium",
    plans: TOP,
    topics: ["链表", "双指针"],
    description: [
      "Delete the node whose position is n when counting backward from the tail, with the tail at position one. Return the resulting list's head.",
    ],
    constraints: [
      "The list has 1–30 nodes, whose values are between 0 and 100.",
      "n is valid: between 1 and the number of nodes.",
    ],
    methodSignature: "public ListNode removeNthFromEnd(ListNode head, int n)",
    invocation:
      's.removeNthFromEnd(linked(in.get("head")), integer(in.get("n")))',
    body: `        ListNode dummy = new ListNode(0, head), fast = dummy, slow = dummy;
        for (int i = 0; i <= n; i++) fast = fast.next;
        while (fast != null) { fast = fast.next; slow = slow.next; }
        slow.next = slow.next.next;
        return dummy.next;`,
    cases: [
      test("Delete inside", { head: [7, 1, 9, 4], n: 2 }, [7, 1, 4]),
      test("Delete head", { head: [6, 3], n: 2 }, [3]),
      test("Remove only node", { head: [8], n: 1 }, []),
      test("Delete tail", { head: [8, 9], n: 1 }, [8]),
      test("Repeated values", { head: [2, 2, 2], n: 2 }, [2, 2]),
      test("Value bounds", { head: [0, 100, 20], n: 3 }, [100, 20]),
      test("Near head", { head: [9, 4, 7, 2, 1], n: 4 }, [9, 7, 2, 1]),
      test("Tail of three", { head: [1, 2, 3], n: 1 }, [1, 2]),
    ],
    hints: [
      "Which node must you reach to change the link that removes the target?",
      "Consider two references separated by a fixed number of links.",
      "Use a dummy predecessor; arrange a gap so that when the leading reference reaches the end, the trailing one is just before the node to delete.",
    ],
    followUps: [
      "How does a length-counting two-pass solution compare?",
      "How would a production API handle an invalid n?",
    ],
    commonMistakes: [
      "未考虑删除头节点或唯一节点。",
      "没有说明快慢指针的间距与终止位置。",
    ],
    explanation:
      "dummy 统一处理头节点删除。快指针领先慢指针 n+1 条边，随后同步前进；快指针为空时慢指针恰在待删节点之前，绕过该节点并返回 dummy.next。",
    complexity: { time: "O(n)", space: "O(1)" },
    rubric: [
      "主问题保证 n 合法，不能凭空加入异常输入评分。",
      "接受正确的两趟方案，再讨论单趟追问。",
    ],
  }),
  define({
    number: 437,
    slug: "path-sum-iii",
    title: "Path Sum III",
    difficulty: "medium",
    plans: SEVENTY_FIVE,
    topics: ["树", "前缀和"],
    description: [
      "Count nonempty downward paths whose node values total targetSum. A path can begin and end at any nodes, but every step must go from a parent to its child.",
    ],
    constraints: [
      "The tree has 0–1,000 nodes.",
      "Node values range from -10^9 to 10^9; targetSum ranges from -1,000 to 1,000.",
    ],
    methodSignature: "public int pathSum(TreeNode root, int targetSum)",
    invocation: 's.pathSum(tree(in.get("root")), integer(in.get("targetSum")))',
    body: `        Map<Long, Integer> counts = new HashMap<>();
        counts.put(0L, 1);
        return visit(root, 0L, targetSum, counts);`,
    helpers: `    private int visit(TreeNode node, long prefix, int target, Map<Long, Integer> counts) {
        if (node == null) return 0;
        prefix += node.val;
        int total = counts.getOrDefault(prefix - target, 0);
        counts.put(prefix, counts.getOrDefault(prefix, 0) + 1);
        total += visit(node.left, prefix, target, counts);
        total += visit(node.right, prefix, target, counts);
        int remaining = counts.get(prefix) - 1;
        if (remaining == 0) counts.remove(prefix); else counts.put(prefix, remaining);
        return total;
    }
`,
    cases: [
      test(
        "Paths with different starts",
        { root: [4, 2, -1, 0, 4, null, 7], targetSum: 6 },
        4,
      ),
      test("Negative values", { root: [-2, 1, -1], targetSum: -1 }, 2),
      test("Empty tree", { root: [], targetSum: 0 }, 0),
      test("Zero node", { root: [0], targetSum: 0 }, 1),
      test("Separate branches", { root: [0, 0, 0], targetSum: 0 }, 5),
      test("Singleton paths", { root: [1, 1, 1], targetSum: 1 }, 3),
      test(
        "Negative continuation",
        { root: [1, null, -1, null, 1], targetSum: 0 },
        2,
      ),
      test(
        "32-bit prefix overflow",
        {
          root: [
            1000000000,
            null,
            1000000000,
            null,
            1000000000,
            null,
            1000000000,
            null,
            294967296,
          ],
          targetSum: 0,
        },
        0,
      ),
    ],
    hints: [
      "Can a path sum be expressed using two totals from the same root-to-current route?",
      "You need counts of earlier totals, because several starting positions may work.",
      "During DFS, count prefix-target among ancestor prefixes, add the current prefix before descending, and remove its contribution when backtracking.",
    ],
    followUps: [
      "How does starting a fresh traversal at every node compare?",
      "Why must counts be removed when leaving a branch?",
    ],
    commonMistakes: [
      "只统计根到叶路径，或者在累计值超过目标时剪枝。",
      "前缀和使用 int 溢出，或跨兄弟子树共用尚未撤销的计数。",
    ],
    explanation:
      "当前根路径的和减去某个祖先之前的前缀和，就是该祖先之后到当前节点的路径和。统计当前祖先链上 prefix-target 的出现次数，进入时增加前缀计数，退出时撤销。前缀总和用 long。",
    complexity: { time: "期望 O(n)", space: "O(h)，h 为树高" },
    rubric: [
      "支持负值以及任意起终点的向下路径。",
      "解释回溯隔离、重复前缀计数与长整型。",
    ],
  }),
  define({
    number: 207,
    slug: "course-schedule",
    title: "Course Schedule",
    difficulty: "medium",
    plans: TOP,
    topics: ["图", "拓扑排序"],
    description: [
      "There are numCourses courses numbered from zero. A prerequisite pair [a, b] means b must be completed before a.",
      "Return a boolean indicating whether it is possible to complete every course.",
    ],
    constraints: [
      "numCourses is between 1 and 2,000.",
      "There are 0–5,000 distinct prerequisite pairs; every course identifier is valid.",
    ],
    methodSignature:
      "public boolean canFinish(int numCourses, int[][] prerequisites)",
    invocation:
      's.canFinish(integer(in.get("numCourses")), matrix(in.get("prerequisites")))',
    body: `        List<List<Integer>> next = new ArrayList<>();
        for (int i=0; i<numCourses; i++) next.add(new ArrayList<>());
        int[] degree = new int[numCourses];
        for (int[] edge : prerequisites) { next.get(edge[1]).add(edge[0]); degree[edge[0]]++; }
        Queue<Integer> ready = new ArrayDeque<>();
        for (int i=0; i<numCourses; i++) if (degree[i]==0) ready.add(i);
        int finished = 0;
        while (!ready.isEmpty()) {
            int course = ready.remove(); finished++;
            for (int other : next.get(course)) if (--degree[other]==0) ready.add(other);
        }
        return finished == numCourses;`,
    cases: [
      test(
        "Shared prerequisites",
        {
          numCourses: 4,
          prerequisites: [
            [1, 0],
            [2, 0],
            [3, 1],
            [3, 2],
          ],
        },
        true,
      ),
      test(
        "Directed cycle",
        {
          numCourses: 3,
          prerequisites: [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
        },
        false,
      ),
      test("One course", { numCourses: 1, prerequisites: [] }, true),
      test(
        "Self dependency",
        { numCourses: 1, prerequisites: [[0, 0]] },
        false,
      ),
      test(
        "Disconnected courses",
        {
          numCourses: 5,
          prerequisites: [
            [1, 0],
            [4, 3],
          ],
        },
        true,
      ),
      test(
        "Cycle in one component",
        {
          numCourses: 4,
          prerequisites: [
            [0, 1],
            [1, 0],
            [3, 2],
          ],
        },
        false,
      ),
      test("One dependency", { numCourses: 2, prerequisites: [[0, 1]] }, true),
      test(
        "Long dependency chain",
        {
          numCourses: 5,
          prerequisites: [
            [4, 3],
            [3, 2],
            [2, 1],
            [1, 0],
          ],
        },
        true,
      ),
    ],
    hints: [
      "What kind of dependency structure makes finishing impossible?",
      "Consider courses that currently have no unmet prerequisites.",
      "Repeatedly remove zero-indegree courses and reduce their successors' indegrees. If fewer than numCourses can be removed, a cycle remains.",
    ],
    followUps: [
      "How would you return one valid completion order?",
      "What extra information would help you show an actual cycle?",
    ],
    commonMistakes: [
      "只从一个连通分量检查，遗漏其他分量中的环。",
      "把题目误解为返回字典序最小排序。",
    ],
    explanation:
      "入度记录未满足的先修条件。所有入度为零的课程均可处理，处理后降低后继入度。如果最终处理数等于课程数则可完成，否则剩余依赖包含环。DFS 三色标记同样可行。",
    complexity: { time: "O(V + E)", space: "O(V + E)" },
    rubric: [
      "返回布尔结果，主问题不要求课程顺序或最小堆。",
      "先修对保证唯一；环检测覆盖所有课程。",
    ],
  }),
  define({
    number: 200,
    slug: "number-of-islands",
    title: "Number of Islands",
    difficulty: "medium",
    plans: TOP,
    topics: ["图", "BFS", "DFS"],
    description: [
      "In a rectangular grid of '1' and '0' characters, count groups of land ('1') connected through shared sides. Diagonal contact does not connect land; outside the grid is water.",
    ],
    constraints: [
      "The grid has 1–300 rows and 1–300 columns.",
      "Every cell is the character '0' or '1'.",
    ],
    methodSignature: "public int numIslands(char[][] grid)",
    invocation: 's.numIslands(charsMatrix(in.get("grid")))',
    body: `        int rows = grid.length, cols = grid[0].length, count = 0;
        int[] dr = {-1,1,0,0}, dc = {0,0,-1,1};
        Queue<Integer> queue = new ArrayDeque<>();
        for (int r=0; r<rows; r++) for (int c=0; c<cols; c++) {
            if (grid[r][c] != '1') continue;
            count++; grid[r][c] = '0'; queue.add(r*cols+c);
            while (!queue.isEmpty()) {
                int cell = queue.remove(), cr = cell/cols, cc = cell%cols;
                for (int d=0; d<4; d++) {
                    int nr=cr+dr[d], nc=cc+dc[d];
                    if (nr>=0 && nr<rows && nc>=0 && nc<cols && grid[nr][nc]=='1') {
                        grid[nr][nc]='0'; queue.add(nr*cols+nc);
                    }
                }
            }
        }
        return count;`,
    cases: [
      test(
        "Two islands",
        {
          grid: [
            ["1", "1", "0"],
            ["0", "1", "0"],
            ["0", "0", "1"],
          ],
        },
        2,
      ),
      test(
        "Separated corners",
        {
          grid: [
            ["1", "0", "1"],
            ["0", "0", "0"],
            ["1", "0", "1"],
          ],
        },
        4,
      ),
      test("Water only", { grid: [["0"]] }, 0),
      test("Land only", { grid: [["1"]] }, 1),
      test(
        "Connected rectangle",
        {
          grid: [
            ["1", "1", "1"],
            ["1", "1", "1"],
          ],
        },
        1,
      ),
      test(
        "All water",
        {
          grid: [
            ["0", "0", "0"],
            ["0", "0", "0"],
          ],
        },
        0,
      ),
      test(
        "Diagonal",
        {
          grid: [
            ["1", "0"],
            ["0", "1"],
          ],
        },
        2,
      ),
      test("Single row", { grid: [["1", "0", "1", "0", "1"]] }, 3),
    ],
    hints: [
      "If you discover one land cell, which other cells belong to that same island?",
      "Mark an entire connected component before resuming the outer scan.",
      "Start a flood fill from each unvisited land cell, mark cells when scheduling them, and count one island per flood fill.",
    ],
    followUps: [
      "What if the input grid must remain unchanged?",
      "How would connectivity change if diagonals were permitted?",
    ],
    commonMistakes: [
      "把 char '1' 与数值 1 比较。",
      "把对角当相连，或者没有及时标记导致重复入队。",
    ],
    explanation:
      "遍历每个格子，遇到未访问陆地便增加岛屿数，并用 BFS 标记整个四方向连通分量。每个陆地格至多入队一次。使用 visited 数组的 DFS/BFS 也是正确方案。",
    complexity: { time: "O(mn)", space: "O(mn) 最坏队列空间" },
    rubric: [
      "Java 签名使用 char[][]，并遵循四方向规则。",
      "接受 BFS、DFS 或并查集，讨论递归深度和修改输入的取舍。",
    ],
  }),
  define({
    number: 322,
    slug: "coin-change",
    title: "Coin Change",
    difficulty: "medium",
    plans: TOP,
    topics: ["动态规划"],
    description: [
      "Use unlimited copies of the denominations in coins to make amount. Return the smallest number of coins needed, or -1 if the amount cannot be formed.",
    ],
    constraints: [
      "There are 1–12 positive denominations, each at most 2^31 - 1.",
      "amount is between 0 and 10,000.",
    ],
    methodSignature: "public int coinChange(int[] coins, int amount)",
    invocation:
      's.coinChange(ints(in.get("coins")), integer(in.get("amount")))',
    body: `        int[] best = new int[amount+1];
        Arrays.fill(best, amount+1); best[0] = 0;
        for (int value=1; value<=amount; value++) {
            for (int coin : coins) if (coin<=value) best[value] = Math.min(best[value], best[value-coin]+1);
        }
        return best[amount] > amount ? -1 : best[amount];`,
    cases: [
      test("A short combination", { coins: [1, 4, 6], amount: 8 }, 2),
      test("Cannot form amount", { coins: [4, 6], amount: 7 }, -1),
      test("Zero amount", { coins: [5], amount: 0 }, 0),
      test("One coin", { coins: [7], amount: 7 }, 1),
      test("Reuse denomination", { coins: [3], amount: 9 }, 3),
      test("Several coin values", { coins: [2, 5], amount: 11 }, 4),
      test("Greedy counterexample", { coins: [1, 3, 4], amount: 6 }, 2),
      test("Very large denomination", { coins: [2147483647, 2], amount: 4 }, 2),
    ],
    hints: [
      "Is choosing the largest affordable coin always optimal for arbitrary denominations?",
      "Describe the optimal answer for a smaller remaining amount.",
      "Let dp[x] be the fewest coins for x, initialize dp[0] to zero, and try dp[x-coin]+1 for every affordable coin.",
    ],
    followUps: [
      "How would you reconstruct one optimal selection of coins?",
      "What changes if each denomination has a limited supply?",
    ],
    commonMistakes: [
      "对任意币值都采用最大面额贪心。",
      "将不可达状态的最大整数加一导致溢出，或把零金额判成无解。",
    ],
    explanation:
      "最优解的最后一枚硬币移除后，剩余金额也应采用最少硬币。按金额递增计算所有最后硬币的选择，amount+1 是安全的不可达标记，零金额需要零枚。",
    complexity: { time: "O(amount × coins.length)", space: "O(amount)" },
    rubric: [
      "说明可重复使用硬币与不可达状态。",
      "给出 DP 或 BFS 的正确状态含义，不接受未经证明的贪心。",
    ],
  }),
  define({
    number: 198,
    slug: "house-robber",
    title: "House Robber",
    difficulty: "medium",
    plans: BOTH,
    topics: ["动态规划"],
    description: [
      "House values are arranged along one street in nums. Choose houses with no adjacent pair selected, maximizing the total value, and return that maximum.",
    ],
    constraints: [
      "There are 1–100 houses.",
      "Each house's value is between 0 and 400.",
    ],
    methodSignature: "public int rob(int[] nums)",
    invocation: 's.rob(ints(in.get("nums")))',
    body: `        int twoBack = 0, oneBack = 0;
        for (int value : nums) {
            int next = Math.max(oneBack, twoBack + value);
            twoBack = oneBack; oneBack = next;
        }
        return oneBack;`,
    cases: [
      test("Several choices", { nums: [3, 2, 8, 4, 5] }, 16),
      test("Mixed index parity", { nums: [8, 1, 1, 9] }, 17),
      test("Zero house", { nums: [0] }, 0),
      test("One house", { nums: [6] }, 6),
      test("Two houses", { nums: [2, 9] }, 9),
      test("Equal values", { nums: [5, 5, 5] }, 10),
      test("All zero", { nums: [0, 0, 0] }, 0),
      test("Value bounds", { nums: [400, 1, 400, 1, 400] }, 1200),
    ],
    hints: [
      "Separate the possibilities according to whether the current house is selected.",
      "Selecting this house excludes its immediate predecessor, while skipping it keeps the previous optimum.",
      "Track the best totals for the previous two prefixes; the next optimum is max(previous, twoBack + currentValue).",
    ],
    followUps: [
      "What changes if the street forms a circle?",
      "How would you return the selected house indices?",
    ],
    commonMistakes: [
      "只比较奇数位置总和与偶数位置总和。",
      "覆盖旧状态后又把它用作同一轮转移。",
    ],
    explanation:
      "每个前缀的最优解要么不选最后一间，继承前一个前缀；要么选最后一间，加上前两个位置之前的最优解。仅保存两个历史状态即可。",
    complexity: { time: "O(n)", space: "O(1)" },
    rubric: [
      "解释选择与跳过为何穷尽所有合法最优解。",
      "原题是直线排列，圆环只能作为延伸约束。",
    ],
  }),
  define({
    number: 300,
    slug: "longest-increasing-subsequence",
    title: "Longest Increasing Subsequence",
    difficulty: "medium",
    plans: TOP,
    topics: ["动态规划", "二分"],
    description: [
      "Select a subsequence from nums while preserving its original order. Return the greatest possible length with strictly increasing selected values; positions need not be adjacent.",
    ],
    constraints: [
      "nums has 1–2,500 elements.",
      "Each value lies between -10,000 and 10,000.",
    ],
    methodSignature: "public int lengthOfLIS(int[] nums)",
    invocation: 's.lengthOfLIS(ints(in.get("nums")))',
    body: `        int[] tails = new int[nums.length]; int length = 0;
        for (int value : nums) {
            int left=0, right=length;
            while (left<right) {
                int mid=left+(right-left)/2;
                if (tails[mid]<value) left=mid+1; else right=mid;
            }
            tails[left]=value;
            if (left==length) length++;
        }
        return length;`,
    cases: [
      test("Skipped positions", { nums: [4, 1, 6, 2, 8, 5, 9] }, 4),
      test("Strict increase", { nums: [5, 5, 5, 6] }, 2),
      test("Singleton", { nums: [3] }, 1),
      test("Decreasing", { nums: [4, 3, 2, 1] }, 1),
      test("Increasing", { nums: [1, 2, 3, 4] }, 4),
      test("Negative numbers", { nums: [-5, -2, -3, 0] }, 3),
      test("Bounds", { nums: [-10000, 10000] }, 2),
      test("Replace a tail", { nums: [2, 6, 3, 4, 1, 5] }, 4),
    ],
    hints: [
      "What useful information can you retain about subsequences ending before the current position?",
      "For a fixed subsequence length, a smaller last value leaves more room for extension.",
      "Maintain the smallest possible tail for each length, replacing the first tail at least as large as the current value; append if none exists.",
    ],
    followUps: [
      "How would you reconstruct an actual increasing subsequence?",
      "How would allowing equal adjacent selected values affect the search?",
    ],
    commonMistakes: [
      "先排序输入，破坏原始顺序限制。",
      "将最小尾值数组当作某条真实子序列，或将相等值扩展长度。",
    ],
    explanation:
      "tails[k] 是长度 k+1 的递增子序列可取得的最小尾值。使用当前值替换第一个不小于它的尾值，或扩展长度。尾值更小不会削弱未来扩展能力；tails 本身不保证是一条实际子序列。",
    complexity: { time: "O(n log n)", space: "O(n)" },
    rubric: [
      "接受 O(n²) 动态规划主解，O(n log n) 是官方追问。",
      "说明严格递增与子序列的索引顺序。",
    ],
  }),
  define({
    number: 11,
    slug: "container-with-most-water",
    title: "Container With Most Water",
    difficulty: "medium",
    plans: BOTH,
    topics: ["数组", "双指针"],
    description: [
      "At each index i stands a vertical line of height height[i]. Choose two lines as the sides of an upright container; its water area is their horizontal distance times the shorter height. Return the largest possible area.",
    ],
    constraints: [
      "height contains 2–100,000 elements.",
      "Each height lies between 0 and 10,000.",
    ],
    methodSignature: "public int maxArea(int[] height)",
    invocation: 's.maxArea(ints(in.get("height")))',
    body: `        int left=0, right=height.length-1, best=0;
        while (left<right) {
            best=Math.max(best, (right-left)*Math.min(height[left],height[right]));
            if (height[left]<=height[right]) left++; else right--;
        }
        return best;`,
    cases: [
      test("Different widths", { height: [3, 1, 5, 4, 2] }, 9),
      test("Far endpoints", { height: [6, 2, 2, 6] }, 18),
      test("Zero heights", { height: [0, 0] }, 0),
      test("Two lines", { height: [5, 5] }, 5),
      test("Increasing", { height: [1, 2, 3, 4, 5] }, 6),
      test("Decreasing", { height: [5, 4, 3, 2, 1] }, 6),
      test("Height bounds", { height: [10000, 0, 0, 10000] }, 30000),
      test("Interior height irrelevant", { height: [4, 0, 4] }, 8),
    ],
    hints: [
      "What limits the water height for a chosen pair of lines?",
      "Starting with a wide pair, consider which endpoint can safely be discarded.",
      "Measure the current area and move the shorter endpoint inward: keeping it with a narrower width cannot improve on the current pair.",
    ],
    followUps: [
      "Why can either endpoint move when their heights are equal?",
      "How would you also return a pair of indices achieving the optimum?",
    ],
    commonMistakes: [
      "按更高的线计算高度，或使用 right-left+1 计算宽度。",
      "移动较高端却没有证明不会跳过最优解。",
    ],
    explanation:
      "从最宽的一对开始。若保留较短端而只缩小宽度，受限高度不会增加，因此不会超过当前面积，可以安全舍弃较短端。每次移动一个端点并记录最大值。",
    complexity: { time: "O(n)", space: "O(1)" },
    rubric: [
      "面积只由两个端点和它们的距离决定，不是柱状图最大矩形。",
      "用支配关系解释丢弃较短端，不能只背移动规则。",
    ],
  }),
];
