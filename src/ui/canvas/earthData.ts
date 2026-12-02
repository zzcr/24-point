export interface ChinaCity {
  id: string;
  name: string;
  lat: number; // North latitude in degrees
  lon: number; // East longitude in degrees
  tag: string;
  baseTempC: number;
  seasonalSwingC: number;
  funFact: string;
}

export const CHINA_CITIES: readonly ChinaCity[] = [
  {
    id: 'shenzhen',
    name: '深圳',
    lat: 22.54,
    lon: 114.06,
    tag: '北回归线旁',
    baseTempC: 23,
    seasonalSwingC: 7,
    funFact: '深圳靠近北回归线（23.5°N），夏至正午太阳几乎就在头顶正上方，影子短到快看不见，冬天也温暖如春！',
  },
  {
    id: 'beijing',
    name: '北京',
    lat: 39.9,
    lon: 116.4,
    tag: '四季分明',
    baseTempC: 13,
    seasonalSwingC: 17,
    funFact: '北京位于北纬 40° 附近，春夏秋冬非常分明：夏至白天长达 15 小时，冬至只有约 9 小时，冬天还会下雪！',
  },
  {
    id: 'shanghai',
    name: '上海',
    lat: 31.23,
    lon: 121.47,
    tag: '东海之滨',
    baseTempC: 17,
    seasonalSwingC: 13,
    funFact: '上海在中国东部沿海，因为经度偏东，每天早晨比深圳、成都更早迎来第一缕阳光！',
  },
  {
    id: 'harbin',
    name: '哈尔滨',
    lat: 45.8,
    lon: 126.53,
    tag: '北国冰城',
    baseTempC: 5,
    seasonalSwingC: 22,
    funFact: '哈尔滨纬度很高（45.8°N），夏至白昼将近 16 小时，冬至只有 8 个多小时，冬天是梦幻的冰雪世界！',
  },
  {
    id: 'chengdu',
    name: '成都',
    lat: 30.57,
    lon: 104.07,
    tag: '天府之国',
    baseTempC: 17,
    seasonalSwingC: 11,
    funFact: '成都大熊猫的家乡比深圳偏西约 10° 经度，所以每天日出和日落都比深圳晚大约 40 分钟！',
  },
  {
    id: 'lhasa',
    name: '拉萨',
    lat: 29.65,
    lon: 91.11,
    tag: '日光之城',
    baseTempC: 9,
    seasonalSwingC: 10,
    funFact: '拉萨在青藏高原上，经度偏西，日出和天黑比深圳晚大约 1.5 小时，而且阳光超级灿烂！',
  },
  {
    id: 'urumqi',
    name: '乌鲁木齐',
    lat: 43.83,
    lon: 87.62,
    tag: '最晚日落',
    baseTempC: 8,
    seasonalSwingC: 21,
    funFact: '乌鲁木齐在中国西北部，经度最西，夏天晚上快 10 点（北京时间）太阳才慢慢落山，非常神奇！',
  },
  {
    id: 'sanya',
    name: '三亚',
    lat: 18.25,
    lon: 109.51,
    tag: '热带海滨',
    baseTempC: 26,
    seasonalSwingC: 4,
    funFact: '三亚在北回归线以南（18.2°N），属于热带地区，一年当中竟然有两次太阳正头顶垂直直射！',
  },
];

export function getCityById(id: string): ChinaCity {
  return CHINA_CITIES.find((c) => c.id === id) ?? CHINA_CITIES[0]!;
}

/**
 * Computes real astronomical daylight hours & noon solar altitude for any city,
 * orbit angle (0°=Spring, 90°=Summer, 180°=Autumn, 270°=Winter), and axial tilt.
 */
export function computeCityAstronomy(
  city: ChinaCity,
  orbitDeg: number,
  tiltDeg: number,
): {
  declinationDeg: number;
  daylightHours: number;
  noonElevationDeg: number;
  estimatedTempC: number;
  sunriseHour: number;
  sunsetHour: number;
} {
  const orbitRad = ((orbitDeg % 360) * Math.PI) / 180;
  // Solar declination delta = tilt * sin(orbitRad)
  const declinationDeg = tiltDeg * Math.sin(orbitRad);
  const latRad = (city.lat * Math.PI) / 180;
  const decRad = (declinationDeg * Math.PI) / 180;

  // Real astronomical day length: cos(H0) = -tan(lat) * tan(dec)
  const cosH0 = -Math.tan(latRad) * Math.tan(decRad);
  let daylightHours = 12;
  if (cosH0 <= -1) {
    daylightHours = 24; // Polar day!
  } else if (cosH0 >= 1) {
    daylightHours = 0; // Polar night!
  } else {
    const h0Rad = Math.acos(cosH0);
    daylightHours = (2 * h0Rad * 180) / Math.PI / 15;
  }

  // Solar altitude at local noon: 90 - |lat - declination|
  const noonElevationDeg = Math.max(0, Math.round(90 - Math.abs(city.lat - declinationDeg)));

  const tiltScale = tiltDeg / 23.5;
  const seasonalSin = Math.sin(orbitRad);
  const estimatedTempC = Math.round(
    city.baseTempC + seasonalSin * city.seasonalSwingC * Math.min(1.65, tiltScale),
  );

  // Local sunrise/sunset in Beijing Time (UTC+8, reference meridian 120°E)
  const lonOffsetHours = (120 - city.lon) / 15;
  const solarNoonBJT = 12 + lonOffsetHours;
  const sunriseHour = Math.max(0, Math.min(23.9, solarNoonBJT - daylightHours / 2));
  const sunsetHour = Math.max(0, Math.min(23.9, solarNoonBJT + daylightHours / 2));

  return {
    declinationDeg,
    daylightHours: Math.round(daylightHours * 10) / 10,
    noonElevationDeg,
    estimatedTempC,
    sunriseHour,
    sunsetHour,
  };
}
