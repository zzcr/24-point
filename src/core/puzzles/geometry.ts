export interface GridCell {
  r: number;
  c: number;
}

export interface FoundRect {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
  rows: number;
  cols: number;
  square: boolean;
  key: string;
}

export function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function rectKey(r1: number, c1: number, r2: number, c2: number): string {
  return `${r1},${c1},${r2},${c2}`;
}

export function fullGrid(rows: number, cols: number): GridCell[] {
  const cells: GridCell[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) cells.push({ r, c });
  }
  return cells;
}

export function gridWithout(rows: number, cols: number, holes: GridCell[]): GridCell[] {
  const blocked = new Set(holes.map((cell) => cellKey(cell.r, cell.c)));
  return fullGrid(rows, cols).filter((cell) => !blocked.has(cellKey(cell.r, cell.c)));
}

export function occupiedSet(cells: GridCell[]): Set<string> {
  return new Set(cells.map((cell) => cellKey(cell.r, cell.c)));
}

export function gridBounds(cells: GridCell[]): { rows: number; cols: number } {
  let maxR = 0;
  let maxC = 0;
  for (const cell of cells) {
    if (cell.r > maxR) maxR = cell.r;
    if (cell.c > maxC) maxC = cell.c;
  }
  return { rows: cells.length ? maxR + 1 : 0, cols: cells.length ? maxC + 1 : 0 };
}

export function isSolidRect(set: Set<string>, r1: number, c1: number, r2: number, c2: number): boolean {
  for (let r = r1; r <= r2; r += 1) {
    for (let c = c1; c <= c2; c += 1) {
      if (!set.has(cellKey(r, c))) return false;
    }
  }
  return true;
}

export function makeRect(r1: number, c1: number, r2: number, c2: number): FoundRect {
  const top = Math.min(r1, r2);
  const left = Math.min(c1, c2);
  const bottom = Math.max(r1, r2);
  const right = Math.max(c1, c2);
  const rows = bottom - top + 1;
  const cols = right - left + 1;
  return {
    r1: top,
    c1: left,
    r2: bottom,
    c2: right,
    rows,
    cols,
    square: rows === cols,
    key: rectKey(top, left, bottom, right),
  };
}

/** 枚举实心格里所有轴对齐的长方形（含正方形） */
export function enumerateRects(cells: GridCell[]): FoundRect[] {
  const set = occupiedSet(cells);
  const { rows, cols } = gridBounds(cells);
  const rects: FoundRect[] = [];
  for (let r1 = 0; r1 < rows; r1 += 1) {
    for (let c1 = 0; c1 < cols; c1 += 1) {
      if (!set.has(cellKey(r1, c1))) continue;
      for (let r2 = r1; r2 < rows; r2 += 1) {
        if (!set.has(cellKey(r2, c1))) break;
        for (let c2 = c1; c2 < cols; c2 += 1) {
          if (!isSolidRect(set, r1, c1, r2, c2)) break;
          rects.push(makeRect(r1, c1, r2, c2));
        }
      }
    }
  }
  return rects;
}

export function isFullRectangle(cells: GridCell[]): { rows: number; cols: number } | null {
  const { rows, cols } = gridBounds(cells);
  if (!rows || !cols) return null;
  if (occupiedSet(cells).size !== rows * cols) return null;
  return { rows, cols };
}

export function choose2(n: number): number {
  return (n * (n - 1)) / 2;
}

export function countSquaresInFullGrid(rows: number, cols: number): number {
  let total = 0;
  const maxK = Math.min(rows, cols);
  for (let k = 1; k <= maxK; k += 1) total += (rows - k + 1) * (cols - k + 1);
  return total;
}

export function countRectsInFullGrid(rows: number, cols: number): number {
  return choose2(rows + 1) * choose2(cols + 1);
}

export interface ShapeTally {
  squares: number;
  longs: number;
  total: number;
  groups: { rows: number; cols: number; square: boolean; count: number; rects: FoundRect[] }[];
}

export function tallyShapes(cells: GridCell[]): ShapeTally {
  const rects = enumerateRects(cells);
  const grouped = new Map<string, FoundRect[]>();
  const order: string[] = [];
  const sorted = [...rects].sort((a, b) => {
    const areaA = a.rows * a.cols;
    const areaB = b.rows * b.cols;
    if (areaA !== areaB) return areaA - areaB;
    if (a.square !== b.square) return a.square ? -1 : 1;
    if (a.rows !== b.rows) return a.rows - b.rows;
    if (a.cols !== b.cols) return a.cols - b.cols;
    if (a.r1 !== b.r1) return a.r1 - b.r1;
    return a.c1 - b.c1;
  });
  for (const rect of sorted) {
    const key = `${rect.rows}x${rect.cols}`;
    const bucket = grouped.get(key);
    if (!bucket) {
      grouped.set(key, [rect]);
      order.push(key);
    } else {
      bucket.push(rect);
    }
  }
  const groups = order.map((key) => {
    const bucket = grouped.get(key) ?? [];
    const sample = bucket[0];
    return {
      rows: sample?.rows ?? 0,
      cols: sample?.cols ?? 0,
      square: sample?.square ?? false,
      count: bucket.length,
      rects: bucket,
    };
  });
  const squares = rects.filter((rect) => rect.square).length;
  return { squares, longs: rects.length - squares, total: rects.length, groups };
}

export function squareFormulaLines(rows: number, cols: number): string[] {
  const lines: string[] = [];
  const maxK = Math.min(rows, cols);
  for (let k = 1; k <= maxK; k += 1) {
    const down = rows - k + 1;
    const right = cols - k + 1;
    lines.push(`边长 ${k} 格：往下 ${down} 个位置，往右 ${right} 个位置，${down}×${right}=${down * right} 个`);
  }
  return lines;
}
