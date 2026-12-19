/**
 * 消消乐星球图鉴：只描述形状，颜色由 Match3Glyph 的 `.match3-kind-N` 变量提供。
 * 形状 + 颜色双编码，色弱也能靠光环、大陆、极冠、彗尾区分。
 */
export type Match3MarkTone = 'shade' | 'detail' | 'shine' | 'ring';

export type Match3Mark = {
  tone: Match3MarkTone;
  stroke?: boolean;
  width?: number;
  opacity?: number;
  rotate?: number;
} & ({ d: string } | { circle: [number, number, number] } | { ellipse: [number, number, number, number] });

export type Match3Kind = {
  name: string;
  /** 画在球体背后的部分（如被星球遮住一半的光环）。 */
  under: readonly Match3Mark[];
  marks: readonly Match3Mark[];
};

const SATURN_RING = 'a10.8 3.4 0 0 1 21.6 0';

export const MATCH3_KINDS: readonly Match3Kind[] = [
  {
    name: '土星',
    under: [
      { d: `M1.2 12${SATURN_RING}`, tone: 'ring', stroke: true, width: 2.2, rotate: -20 },
      { d: 'M.4 12a11.6 4 0 0 1 23.2 0', tone: 'ring', stroke: true, width: 0.8, opacity: 0.7, rotate: -20 },
    ],
    marks: [
      { d: 'M1.2 12a10.8 3.4 0 0 0 21.6 0', tone: 'ring', stroke: true, width: 2.2, rotate: -20 },
      { d: 'M.4 12a11.6 4 0 0 0 23.2 0', tone: 'ring', stroke: true, width: 0.8, opacity: 0.7, rotate: -20 },
      { d: 'M2.4 9.6q9.6 1.6 19.2 0', tone: 'shade', stroke: true, width: 1.3, opacity: 0.5 },
      { d: 'M2.6 14.6q9.4 1.4 18.8 0', tone: 'shade', stroke: true, width: 1.1, opacity: 0.4 },
    ],
  },
  {
    name: '海王星',
    under: [],
    marks: [
      { d: 'M2.6 9.4q9.4-1.4 18.8 0', tone: 'shade', stroke: true, width: 1.8, opacity: 0.7 },
      { d: 'M2.4 13.8q9.6 1.6 19.2 0', tone: 'shade', stroke: true, width: 1.5, opacity: 0.55 },
      { d: 'M5.6 11.6q5.6-1.2 11.6-.2', tone: 'detail', stroke: true, width: 1.5, opacity: 0.95 },
      { ellipse: [15.6, 7.2, 2.8, 1.8], tone: 'shade', opacity: 0.85 },
      { circle: [9, 16.2, 0.8], tone: 'detail', opacity: 0.6 },
    ],
  },
  {
    name: '地球',
    under: [],
    marks: [
      {
        d: 'M4.4 7.6c1.2-2.2 3.9-2.9 5.8-1.4 1.5 1.2 1 3-.6 3.6-1.5.6-2.5 1.7-4 1.2-1.6-.5-2-2.2-1.2-3.4z',
        tone: 'detail',
      },
      {
        d: 'M12.4 4.2c2.5-.9 5.6.4 6.5 2.3.7 1.5-.7 2.7-2.1 2.4-1.6-.3-2.9.5-4.3-.6-1.3-1-1.7-3.2-.1-4.1z',
        tone: 'detail',
      },
      {
        d: 'M9.2 13.2c1.9-1.4 4.6-.6 5.6 1.3 1 1.8.3 4-1.5 4.7-1.8.8-4.2.3-5-1.4-.8-1.5-.6-3.4.9-4.6z',
        tone: 'detail',
      },
      { d: 'M17.4 13c1-.3 2.1.3 2.1 1.3 0 .9-1 1.5-1.9 1.2-1-.3-1.3-2.1-.2-2.5z', tone: 'detail' },
      { circle: [4.6, 13.4, 1], tone: 'detail' },
      { d: 'M4.4 11.2q2.2-1 4.4 0', tone: 'shine', stroke: true, width: 0.9, opacity: 0.6 },
      { d: 'M13.6 10.2q2.2-.8 4.4.2', tone: 'shine', stroke: true, width: 0.9, opacity: 0.55 },
    ],
  },
  {
    name: '天王星',
    under: [{ d: 'M12 1.2a3.6 10.8 0 0 1 0 21.6', tone: 'ring', stroke: true, width: 1.3, opacity: 0.8, rotate: -14 }],
    marks: [
      { d: 'M12 1.2a3.6 10.8 0 0 0 0 21.6', tone: 'ring', stroke: true, width: 1.3, opacity: 1, rotate: -14 },
      { d: 'M2.6 11.6q9.4-1 18.8 0', tone: 'shade', stroke: true, width: 1.1, opacity: 0.35 },
      { d: 'M3.2 15.2q8.8 1 17.6 0', tone: 'shade', stroke: true, width: 1.1, opacity: 0.3 },
      { ellipse: [12, 4.8, 4.2, 1.8], tone: 'shine', opacity: 0.4 },
    ],
  },
  {
    name: '火星',
    under: [],
    marks: [
      { d: 'M7.2 4.6q4.8-1.7 9.6 0-1.7 1.7-4.8 1.7t-4.8-1.7z', tone: 'shine', opacity: 0.85 },
      {
        d: 'M6.6 10.4c1.6-1.4 4-1.6 5.6-.4 1.6 1.1 1.4 2.8-.4 3.4-1.8.6-3.4 1.6-4.9.8-1.5-.8-2-2.6-.3-3.8z',
        tone: 'shade',
        opacity: 0.35,
      },
      { circle: [8.6, 15.6, 1.6], tone: 'shade', opacity: 0.65 },
      { circle: [15.4, 15.2, 1.2], tone: 'shade', opacity: 0.6 },
      { circle: [16.4, 9.6, 0.9], tone: 'shade', opacity: 0.55 },
      { d: 'M14.6 11.4q2.6.6 4.4-.2', tone: 'shade', stroke: true, width: 1, opacity: 0.4 },
    ],
  },
  {
    name: '彗星',
    under: [],
    marks: [
      { circle: [12, 12, 3.6], tone: 'shine', opacity: 0.25 },
      { circle: [10.8, 10.6, 1.7], tone: 'shine', opacity: 0.9 },
      { d: 'M10.6 7.4Q7 3.6 2.6 2', tone: 'shine', stroke: true, width: 2.4, opacity: 0.95 },
      { d: 'M8.6 10Q5 7.4 1.4 6.6', tone: 'shine', stroke: true, width: 1.6, opacity: 0.75 },
      { d: 'M12.2 6Q10.6 3 9.4.8', tone: 'detail', stroke: true, width: 1.2, opacity: 0.8 },
      { circle: [3.6, 5.2, 0.7], tone: 'shine', opacity: 0.9 },
      { circle: [6.4, 2.6, 0.5], tone: 'shine', opacity: 0.8 },
      { circle: [1.9, 9.6, 0.45], tone: 'shine', opacity: 0.7 },
    ],
  },
  {
    name: '彩虹星',
    under: [],
    marks: [
      {
        d: 'M12 1.6c.7 5.6 2.8 7.7 8.4 8.4-5.6.7-7.7 2.8-8.4 8.4-.7-5.6-2.8-7.7-8.4-8.4 5.6-.7 7.7-2.8 8.4-8.4z',
        tone: 'shine',
      },
    ],
  },
];

export const MATCH3_RAINBOW_NAME = MATCH3_KINDS[6]!.name;
