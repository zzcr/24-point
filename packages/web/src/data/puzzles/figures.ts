export interface TriPoint {
  x: number;
  y: number;
}

export interface TriSpec {
  id: string;
  points: [TriPoint, TriPoint, TriPoint];
  size: number;
  name: string;
}

export interface LineSpec {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface TriFigure {
  id: string;
  viewBox: string;
  lines: LineSpec[];
  triangles: TriSpec[];
}

function line(x1: number, y1: number, x2: number, y2: number): LineSpec {
  return { x1, y1, x2, y2 };
}

function tri(id: string, points: [TriPoint, TriPoint, TriPoint], size: number, name: string): TriSpec {
  return { id, points, size, name };
}

const diagonal: TriFigure = {
  id: 'diagonal',
  viewBox: '0 0 320 200',
  lines: [
    line(36, 36, 284, 36),
    line(284, 36, 284, 164),
    line(284, 164, 36, 164),
    line(36, 164, 36, 36),
    line(36, 36, 284, 164),
  ],
  triangles: [
    tri(
      'upper',
      [
        { x: 36, y: 36 },
        { x: 284, y: 36 },
        { x: 284, y: 164 },
      ],
      1,
      '右上',
    ),
    tri(
      'lower',
      [
        { x: 36, y: 36 },
        { x: 284, y: 164 },
        { x: 36, y: 164 },
      ],
      1,
      '左下',
    ),
  ],
};

const midpoint: TriFigure = {
  id: 'midpoint',
  viewBox: '0 0 300 240',
  lines: [
    line(150, 22, 28, 210),
    line(28, 210, 272, 210),
    line(272, 210, 150, 22),
    line(89, 116, 211, 116),
    line(89, 116, 150, 210),
    line(211, 116, 150, 210),
  ],
  triangles: [
    tri(
      'top',
      [
        { x: 150, y: 22 },
        { x: 89, y: 116 },
        { x: 211, y: 116 },
      ],
      1,
      '上面小',
    ),
    tri(
      'left',
      [
        { x: 89, y: 116 },
        { x: 28, y: 210 },
        { x: 150, y: 210 },
      ],
      1,
      '左下小',
    ),
    tri(
      'right',
      [
        { x: 211, y: 116 },
        { x: 150, y: 210 },
        { x: 272, y: 210 },
      ],
      1,
      '右下小',
    ),
    tri(
      'mid',
      [
        { x: 89, y: 116 },
        { x: 211, y: 116 },
        { x: 150, y: 210 },
      ],
      1,
      '中间倒',
    ),
    tri(
      'big',
      [
        { x: 150, y: 22 },
        { x: 28, y: 210 },
        { x: 272, y: 210 },
      ],
      2,
      '最大',
    ),
  ],
};

const fan: TriFigure = {
  id: 'fan',
  viewBox: '0 0 320 250',
  lines: [
    line(160, 24, 36, 214),
    line(36, 214, 284, 214),
    line(284, 214, 160, 24),
    line(160, 24, 118, 214),
    line(160, 24, 200, 214),
  ],
  triangles: [
    tri(
      's1',
      [
        { x: 160, y: 24 },
        { x: 36, y: 214 },
        { x: 118, y: 214 },
      ],
      1,
      '左边小',
    ),
    tri(
      's2',
      [
        { x: 160, y: 24 },
        { x: 118, y: 214 },
        { x: 200, y: 214 },
      ],
      1,
      '中间小',
    ),
    tri(
      's3',
      [
        { x: 160, y: 24 },
        { x: 200, y: 214 },
        { x: 284, y: 214 },
      ],
      1,
      '右边小',
    ),
    tri(
      'm1',
      [
        { x: 160, y: 24 },
        { x: 36, y: 214 },
        { x: 200, y: 214 },
      ],
      2,
      '偏左中',
    ),
    tri(
      'm2',
      [
        { x: 160, y: 24 },
        { x: 118, y: 214 },
        { x: 284, y: 214 },
      ],
      2,
      '偏右中',
    ),
    tri(
      'big',
      [
        { x: 160, y: 24 },
        { x: 36, y: 214 },
        { x: 284, y: 214 },
      ],
      3,
      '最大',
    ),
  ],
};

const squareCross: TriFigure = {
  id: 'square-cross',
  viewBox: '0 0 280 280',
  lines: [
    line(40, 40, 240, 40),
    line(240, 40, 240, 240),
    line(240, 240, 40, 240),
    line(40, 240, 40, 40),
    line(40, 40, 240, 240),
    line(240, 40, 40, 240),
  ],
  triangles: [
    tri(
      'q1',
      [
        { x: 40, y: 40 },
        { x: 240, y: 40 },
        { x: 140, y: 140 },
      ],
      1,
      '上小',
    ),
    tri(
      'q2',
      [
        { x: 240, y: 40 },
        { x: 240, y: 240 },
        { x: 140, y: 140 },
      ],
      1,
      '右小',
    ),
    tri(
      'q3',
      [
        { x: 240, y: 240 },
        { x: 40, y: 240 },
        { x: 140, y: 140 },
      ],
      1,
      '下小',
    ),
    tri(
      'q4',
      [
        { x: 40, y: 240 },
        { x: 40, y: 40 },
        { x: 140, y: 140 },
      ],
      1,
      '左小',
    ),
    tri(
      'h1',
      [
        { x: 40, y: 40 },
        { x: 240, y: 40 },
        { x: 240, y: 240 },
      ],
      2,
      '右上一半',
    ),
    tri(
      'h2',
      [
        { x: 40, y: 40 },
        { x: 240, y: 240 },
        { x: 40, y: 240 },
      ],
      2,
      '左下一半',
    ),
    tri(
      'h3',
      [
        { x: 40, y: 40 },
        { x: 240, y: 40 },
        { x: 40, y: 240 },
      ],
      2,
      '左上一半',
    ),
    tri(
      'h4',
      [
        { x: 240, y: 40 },
        { x: 240, y: 240 },
        { x: 40, y: 240 },
      ],
      2,
      '右下一半',
    ),
  ],
};

const fanOne: TriFigure = {
  id: 'fan-one',
  viewBox: '0 0 320 250',
  lines: [line(160, 24, 36, 214), line(36, 214, 284, 214), line(284, 214, 160, 24), line(160, 24, 160, 214)],
  triangles: [
    tri(
      'left',
      [
        { x: 160, y: 24 },
        { x: 36, y: 214 },
        { x: 160, y: 214 },
      ],
      1,
      '左边小',
    ),
    tri(
      'right',
      [
        { x: 160, y: 24 },
        { x: 160, y: 214 },
        { x: 284, y: 214 },
      ],
      1,
      '右边小',
    ),
    tri(
      'big',
      [
        { x: 160, y: 24 },
        { x: 36, y: 214 },
        { x: 284, y: 214 },
      ],
      2,
      '最大',
    ),
  ],
};

const centerPoint: TriFigure = {
  id: 'center-point',
  viewBox: '0 0 320 250',
  lines: [
    line(160, 24, 36, 214),
    line(36, 214, 284, 214),
    line(284, 214, 160, 24),
    line(160, 150, 160, 24),
    line(160, 150, 36, 214),
    line(160, 150, 284, 214),
  ],
  triangles: [
    tri(
      'left',
      [
        { x: 160, y: 24 },
        { x: 36, y: 214 },
        { x: 160, y: 150 },
      ],
      1,
      '左边小',
    ),
    tri(
      'right',
      [
        { x: 160, y: 24 },
        { x: 160, y: 150 },
        { x: 284, y: 214 },
      ],
      1,
      '右边小',
    ),
    tri(
      'bottom',
      [
        { x: 36, y: 214 },
        { x: 284, y: 214 },
        { x: 160, y: 150 },
      ],
      1,
      '下面小',
    ),
    tri(
      'big',
      [
        { x: 160, y: 24 },
        { x: 36, y: 214 },
        { x: 284, y: 214 },
      ],
      2,
      '最大',
    ),
  ],
};

const fanThree: TriFigure = {
  id: 'fan-three',
  viewBox: '0 0 320 250',
  lines: [
    line(160, 24, 36, 214),
    line(36, 214, 284, 214),
    line(284, 214, 160, 24),
    line(160, 24, 98, 214),
    line(160, 24, 160, 214),
    line(160, 24, 222, 214),
  ],
  triangles: [
    tri(
      's1',
      [
        { x: 160, y: 24 },
        { x: 36, y: 214 },
        { x: 98, y: 214 },
      ],
      1,
      '最左小',
    ),
    tri(
      's2',
      [
        { x: 160, y: 24 },
        { x: 98, y: 214 },
        { x: 160, y: 214 },
      ],
      1,
      '偏左小',
    ),
    tri(
      's3',
      [
        { x: 160, y: 24 },
        { x: 160, y: 214 },
        { x: 222, y: 214 },
      ],
      1,
      '偏右小',
    ),
    tri(
      's4',
      [
        { x: 160, y: 24 },
        { x: 222, y: 214 },
        { x: 284, y: 214 },
      ],
      1,
      '最右小',
    ),
    tri(
      'm1',
      [
        { x: 160, y: 24 },
        { x: 36, y: 214 },
        { x: 160, y: 214 },
      ],
      2,
      '偏左中',
    ),
    tri(
      'm2',
      [
        { x: 160, y: 24 },
        { x: 98, y: 214 },
        { x: 222, y: 214 },
      ],
      2,
      '中间中',
    ),
    tri(
      'm3',
      [
        { x: 160, y: 24 },
        { x: 160, y: 214 },
        { x: 284, y: 214 },
      ],
      2,
      '偏右中',
    ),
    tri(
      'l1',
      [
        { x: 160, y: 24 },
        { x: 36, y: 214 },
        { x: 222, y: 214 },
      ],
      3,
      '偏左大',
    ),
    tri(
      'l2',
      [
        { x: 160, y: 24 },
        { x: 98, y: 214 },
        { x: 284, y: 214 },
      ],
      3,
      '偏右大',
    ),
    tri(
      'big',
      [
        { x: 160, y: 24 },
        { x: 36, y: 214 },
        { x: 284, y: 214 },
      ],
      4,
      '最大',
    ),
  ],
};

// 边长三等分的三角格：最小 9 个（6 正 3 倒）+ 边长 2 的 3 个 + 最大 1 个 = 13 个。
const triGrid3: TriFigure = {
  id: 'tri-grid-3',
  viewBox: '0 0 320 250',
  lines: [
    line(160, 20, 40, 227),
    line(40, 227, 280, 227),
    line(280, 227, 160, 20),
    line(120, 89, 200, 89),
    line(80, 158, 240, 158),
    line(200, 89, 120, 227),
    line(240, 158, 200, 227),
    line(120, 89, 200, 227),
    line(80, 158, 120, 227),
  ],
  triangles: [
    tri(
      's1',
      [
        { x: 160, y: 20 },
        { x: 120, y: 89 },
        { x: 200, y: 89 },
      ],
      1,
      '顶部小',
    ),
    tri(
      's2',
      [
        { x: 120, y: 89 },
        { x: 200, y: 89 },
        { x: 160, y: 158 },
      ],
      1,
      '中间倒小',
    ),
    tri(
      's3',
      [
        { x: 120, y: 89 },
        { x: 80, y: 158 },
        { x: 160, y: 158 },
      ],
      1,
      '左边小',
    ),
    tri(
      's4',
      [
        { x: 200, y: 89 },
        { x: 160, y: 158 },
        { x: 240, y: 158 },
      ],
      1,
      '右边小',
    ),
    tri(
      's5',
      [
        { x: 80, y: 158 },
        { x: 160, y: 158 },
        { x: 120, y: 227 },
      ],
      1,
      '左下倒小',
    ),
    tri(
      's6',
      [
        { x: 80, y: 158 },
        { x: 40, y: 227 },
        { x: 120, y: 227 },
      ],
      1,
      '左下小',
    ),
    tri(
      's7',
      [
        { x: 160, y: 158 },
        { x: 240, y: 158 },
        { x: 200, y: 227 },
      ],
      1,
      '右下倒小',
    ),
    tri(
      's8',
      [
        { x: 160, y: 158 },
        { x: 120, y: 227 },
        { x: 200, y: 227 },
      ],
      1,
      '中下小',
    ),
    tri(
      's9',
      [
        { x: 240, y: 158 },
        { x: 200, y: 227 },
        { x: 280, y: 227 },
      ],
      1,
      '右下小',
    ),
    tri(
      'm1',
      [
        { x: 160, y: 20 },
        { x: 80, y: 158 },
        { x: 240, y: 158 },
      ],
      2,
      '上面中',
    ),
    tri(
      'm2',
      [
        { x: 120, y: 89 },
        { x: 40, y: 227 },
        { x: 200, y: 227 },
      ],
      2,
      '左下中',
    ),
    tri(
      'm3',
      [
        { x: 200, y: 89 },
        { x: 120, y: 227 },
        { x: 280, y: 227 },
      ],
      2,
      '右下中',
    ),
    tri(
      'big',
      [
        { x: 160, y: 20 },
        { x: 40, y: 227 },
        { x: 280, y: 227 },
      ],
      3,
      '最大',
    ),
  ],
};

export function getTriFigure(id: TriFigure['id']): TriFigure {
  const figure = TRI_FIGURES[id];
  if (!figure) throw new Error(`缺少三角形图：${id}`);
  return figure;
}

export const TRI_FIGURES: Record<TriFigure['id'], TriFigure> = {
  diagonal,
  midpoint,
  fan,
  'square-cross': squareCross,
  'fan-one': fanOne,
  'center-point': centerPoint,
  'fan-three': fanThree,
  'tri-grid-3': triGrid3,
};
