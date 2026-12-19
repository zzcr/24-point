import { Fraction, formatOperatorSymbol, type FractionData, type Operator } from './fraction';

export interface SolutionStep {
  leftText: string;
  op: Operator;
  rightText: string;
  resultText: string;
  resultIsFraction: boolean;
}

export interface SolutionDetail {
  expression: string;
  canonicalKey: string;
  steps: SolutionStep[];
  usesFraction: boolean;
  usesNegative: boolean;
  usesDivision: boolean;
  usesSubtraction: boolean;
  maxIntermediate: number;
  isTwoBranch: boolean;
  simplicityScore: number;
}

export interface SolveResult {
  numbers: [number, number, number, number];
  solvable: boolean;
  solutions: SolutionDetail[];
  bestSolution: SolutionDetail | null;
  requiresFraction: boolean;
  requiresNegative: boolean;
  minMaxIntermediate: number;
}

interface ExprNode {
  val: Fraction;
  op: Operator | null;
  left: ExprNode | null;
  right: ExprNode | null;
  usesFraction: boolean;
  usesNegative: boolean;
  usesDivision: boolean;
  usesSubtraction: boolean;
  maxIntermediate: number;
  depth: number;
  size: number;
}

function precedence(op: Operator | null): number {
  if (op === '+' || op === '-') return 1;
  if (op === '*' || op === '/') return 2;
  return 3;
}

function formatExpr(node: ExprNode): string {
  if (node.op === null || !node.left || !node.right) {
    return node.val.toString();
  }
  const myPrec = precedence(node.op);
  const leftPrec = precedence(node.left.op);
  const rightPrec = precedence(node.right.op);

  let leftStr = formatExpr(node.left);
  let rightStr = formatExpr(node.right);

  if (leftPrec < myPrec) {
    leftStr = `(${leftStr})`;
  }
  const needsRightParens =
    rightPrec < myPrec ||
    (rightPrec === myPrec && (node.op === '-' || node.op === '/'));
  if (needsRightParens) {
    rightStr = `(${rightStr})`;
  }

  return `${leftStr} ${formatOperatorSymbol(node.op)} ${rightStr}`;
}

/**
 * Generates a canonical key that collapses commutative/associative duplicates
 * such as (a + b) + c === a + (b + c) === c + (a + b) and a * b === b * a.
 */
function canonicalize(node: ExprNode): string {
  if (node.op === null || !node.left || !node.right) {
    return node.val.toString();
  }
  if (node.op === '+' || node.op === '*') {
    const terms: string[] = [];
    const collect = (n: ExprNode, targetOp: '+' | '*') => {
      if (n.op === targetOp && n.left && n.right) {
        collect(n.left, targetOp);
        collect(n.right, targetOp);
      } else {
        terms.push(canonicalize(n));
      }
    };
    collect(node, node.op);
    terms.sort();
    return `(${terms.join(node.op)})`;
  }
  return `(${canonicalize(node.left)}${node.op}${canonicalize(node.right)})`;
}

function extractSteps(node: ExprNode): SolutionStep[] {
  const steps: SolutionStep[] = [];
  const walk = (n: ExprNode) => {
    if (n.op === null || !n.left || !n.right) return;
    walk(n.left);
    walk(n.right);
    steps.push({
      leftText: n.left.val.toString(),
      op: n.op,
      rightText: n.right.val.toString(),
      resultText: n.val.toString(),
      resultIsFraction: !n.val.isInteger(),
    });
  };
  walk(node);
  return steps;
}

function computeSimplicityScore(node: ExprNode): number {
  let score = 0;
  if (node.usesFraction) score += 120;
  if (node.usesNegative) score += 80;
  if (node.usesDivision) score += 12;
  if (node.usesSubtraction) score += 4;
  // Slightly prefer two-branch (a op b) op (c op d) if cleaner, penalize huge intermediates
  score += Math.min(node.maxIntermediate, 200) * 0.4;
  return Math.round(score * 10) / 10;
}

function combine(a: ExprNode, op: Operator, b: ExprNode): ExprNode | null {
  const val = a.val.apply(op, b.val);
  if (val === null) return null;
  return {
    val,
    op,
    left: a,
    right: b,
    usesFraction: a.usesFraction || b.usesFraction || !val.isInteger(),
    usesNegative: a.usesNegative || b.usesNegative || val.isNegative(),
    usesDivision: a.usesDivision || b.usesDivision || op === '/',
    usesSubtraction: a.usesSubtraction || b.usesSubtraction || op === '-',
    maxIntermediate: Math.max(a.maxIntermediate, b.maxIntermediate, val.absNumber()),
    depth: Math.max(a.depth, b.depth) + 1,
    size: a.size + b.size,
  };
}

/**
 * Exhaustively solves a 24-point puzzle for any 4 positive integers.
 */
export function solve24(
  numbers: readonly [number, number, number, number],
  maxSolutions = 24,
): SolveResult {
  const sortedNums = [...numbers].sort((a, b) => a - b) as [number, number, number, number];
  const initialNodes: ExprNode[] = sortedNums.map((n) => ({
    val: Fraction.fromInt(n),
    op: null,
    left: null,
    right: null,
    usesFraction: false,
    usesNegative: false,
    usesDivision: false,
    usesSubtraction: false,
    maxIntermediate: n,
    depth: 0,
    size: 1,
  }));

  const seenKeys = new Map<string, SolutionDetail>();
  const ops: Operator[] = ['+', '-', '*', '/'];

  function search(nodes: ExprNode[]) {
    if (nodes.length === 1) {
      const root = nodes[0]!;
      if (root.val.equalsInt(24)) {
        const key = canonicalize(root);
        const score = computeSimplicityScore(root);
        const existing = seenKeys.get(key);
        if (!existing || score < existing.simplicityScore) {
          const isTwoBranch =
            root.left !== null &&
            root.right !== null &&
            root.left.size === 2 &&
            root.right.size === 2;
          seenKeys.set(key, {
            expression: formatExpr(root),
            canonicalKey: key,
            steps: extractSteps(root),
            usesFraction: root.usesFraction,
            usesNegative: root.usesNegative,
            usesDivision: root.usesDivision,
            usesSubtraction: root.usesSubtraction,
            maxIntermediate: root.maxIntermediate,
            isTwoBranch,
            simplicityScore: score,
          });
        }
      }
      return;
    }

    const len = nodes.length;
    for (let i = 0; i < len; i++) {
      for (let j = i + 1; j < len; j++) {
        const a = nodes[i]!;
        const b = nodes[j]!;
        const rest: ExprNode[] = [];
        for (let k = 0; k < len; k++) {
          if (k !== i && k !== j) rest.push(nodes[k]!);
        }

        for (const op of ops) {
          // Commutative ops: only compute a op b once
          if (op === '+' || op === '*') {
            const merged = combine(a, op, b);
            if (merged) {
              rest.push(merged);
              search(rest);
              rest.pop();
            }
          } else {
            // Non-commutative: try both a op b and b op a
            const m1 = combine(a, op, b);
            if (m1) {
              rest.push(m1);
              search(rest);
              rest.pop();
            }
            if (!a.val.equals(b.val)) {
              const m2 = combine(b, op, a);
              if (m2) {
                rest.push(m2);
                search(rest);
                rest.pop();
              }
            }
          }
        }
      }
    }
  }

  search(initialNodes);

  const allSolutions = Array.from(seenKeys.values()).sort(
    (a, b) => a.simplicityScore - b.simplicityScore || a.expression.length - b.expression.length,
  );

  const solvable = allSolutions.length > 0;
  const requiresFraction = solvable && allSolutions.every((s) => s.usesFraction);
  const requiresNegative = solvable && allSolutions.every((s) => s.usesNegative);
  const minMaxIntermediate = solvable
    ? Math.min(...allSolutions.map((s) => s.maxIntermediate))
    : 0;

  return {
    numbers: sortedNums,
    solvable,
    solutions: allSolutions.slice(0, maxSolutions),
    bestSolution: allSolutions[0] ?? null,
    requiresFraction,
    requiresNegative,
    minMaxIntermediate,
  };
}

/**
 * 第二批第 10/11 项共用：对剩余牌（2–4 张，含分数/负数中间值）跑一次求解。
 * solve24 只接受 4 个正整数，这里用带牌面 id 的 Fraction 节点做穷举，
 * 返回最简解法的第一步（两张原牌 + 运算符 + 结果），供提示高亮与死路判断复用。
 * solve24 本身不动。
 */
export interface RemainingCardInput {
  id: string;
  value: FractionData;
}

export interface RemainingFirstStep {
  leftCardId: string;
  rightCardId: string;
  op: Operator;
  leftText: string;
  rightText: string;
  resultText: string;
}

export interface RemainingSolution {
  firstStep: RemainingFirstStep;
}

interface RemainingNode {
  val: Fraction;
  ids: string[];
  op: Operator | null;
  left: RemainingNode | null;
  right: RemainingNode | null;
  usesFraction: boolean;
  usesNegative: boolean;
  usesDivision: boolean;
  usesSubtraction: boolean;
  maxIntermediate: number;
}

function remainingScore(node: RemainingNode): number {
  let score = 0;
  if (node.usesFraction) score += 120;
  if (node.usesNegative) score += 80;
  if (node.usesDivision) score += 12;
  if (node.usesSubtraction) score += 4;
  score += Math.min(node.maxIntermediate, 200) * 0.4;
  return Math.round(score * 10) / 10;
}

function remainingCombine(a: RemainingNode, op: Operator, b: RemainingNode): RemainingNode | null {
  const val = a.val.apply(op, b.val);
  if (val === null) return null;
  return {
    val,
    ids: [...a.ids, ...b.ids],
    op,
    left: a,
    right: b,
    usesFraction: a.usesFraction || b.usesFraction || !val.isInteger(),
    usesNegative: a.usesNegative || b.usesNegative || val.isNegative(),
    usesDivision: a.usesDivision || b.usesDivision || op === '/',
    usesSubtraction: a.usesSubtraction || b.usesSubtraction || op === '-',
    maxIntermediate: Math.max(a.maxIntermediate, b.maxIntermediate, val.absNumber()),
  };
}

/** 后序遍历找第一个“两张原牌直接合并”的节点，即解法树中可先做的一步。 */
function extractFirstStep(node: RemainingNode): RemainingFirstStep | null {
  if (node.op !== null && node.left && node.right) {
    const leftFirst = extractFirstStep(node.left);
    if (leftFirst) return leftFirst;
    const rightFirst = extractFirstStep(node.right);
    if (rightFirst) return rightFirst;
    if (node.left.op === null && node.right.op === null) {
      return {
        leftCardId: node.left.ids[0]!,
        rightCardId: node.right.ids[0]!,
        op: node.op,
        leftText: node.left.val.toString(),
        rightText: node.right.val.toString(),
        resultText: node.val.toString(),
      };
    }
  }
  return null;
}

export function solveRemainingCards(cards: readonly RemainingCardInput[]): RemainingSolution | null {
  if (cards.length < 2) return null;
  const ops: Operator[] = ['+', '-', '*', '/'];
  const initialNodes: RemainingNode[] = cards.map((c) => {
    const val = Fraction.fromData(c.value);
    return {
      val,
      ids: [c.id],
      op: null,
      left: null,
      right: null,
      usesFraction: false,
      usesNegative: false,
      usesDivision: false,
      usesSubtraction: false,
      maxIntermediate: val.absNumber(),
    };
  });

  let best: RemainingNode | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  function search(nodes: RemainingNode[]): void {
    if (nodes.length === 1) {
      const root = nodes[0]!;
      if (root.val.equalsInt(24)) {
        const score = remainingScore(root);
        if (score < bestScore) {
          bestScore = score;
          best = root;
        }
      }
      return;
    }
    const len = nodes.length;
    for (let i = 0; i < len; i++) {
      for (let j = i + 1; j < len; j++) {
        const a = nodes[i]!;
        const b = nodes[j]!;
        const rest: RemainingNode[] = [];
        for (let k = 0; k < len; k++) {
          if (k !== i && k !== j) rest.push(nodes[k]!);
        }
        for (const op of ops) {
          if (op === '+' || op === '*') {
            const merged = remainingCombine(a, op, b);
            if (merged) {
              rest.push(merged);
              search(rest);
              rest.pop();
            }
          } else {
            const m1 = remainingCombine(a, op, b);
            if (m1) {
              rest.push(m1);
              search(rest);
              rest.pop();
            }
            if (!a.val.equals(b.val)) {
              const m2 = remainingCombine(b, op, a);
              if (m2) {
                rest.push(m2);
                search(rest);
                rest.pop();
              }
            }
          }
        }
      }
    }
  }

  search(initialNodes);
  if (!best) return null;
  const firstStep = extractFirstStep(best);
  if (!firstStep) return null;
  return { firstStep };
}
export function buildProgressiveHint(
  solution: SolutionDetail,
  level: 1 | 2 | 3,
): { title: string; message: string } {
  const step1 = solution.steps[0];
  const step2 = solution.steps[1];

  if (level === 1 && step1) {
    return {
      title: '星际提示 · 第 1 步',
      message: `试试先计算：${step1.leftText} ${formatOperatorSymbol(step1.op)} ${step1.rightText} = ${step1.resultText}`,
    };
  }
  if (level === 2 && step1 && step2) {
    return {
      title: '星际提示 · 前 2 步',
      message: `① ${step1.leftText} ${formatOperatorSymbol(step1.op)} ${step1.rightText} = ${step1.resultText}   ② ${step2.leftText} ${formatOperatorSymbol(step2.op)} ${step2.rightText} = ${step2.resultText}`,
    };
  }
  return {
    title: '完整参考算式',
    message: `${solution.expression} = 24`,
  };
}
