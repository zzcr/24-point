import type { ChinaCity } from '../../data/science/cities';

export interface CityAstronomyResult {
  declinationDeg: number;
  daylightHours: number;
  noonElevationDeg: number;
  estimatedTempC: number;
  sunriseHour: number;
  sunsetHour: number;
}

/**
 * 计算任意城市在给定公转角（0°=春分，90°=夏至，180°=秋分，270°=冬至）
 * 与地轴倾角下的真实昼长、正午太阳高度角、估算温度与北京时间日出日落时刻。
 */
export function computeCityAstronomy(
  city: ChinaCity,
  orbitDeg: number,
  tiltDeg: number,
): CityAstronomyResult {
  const orbitRad = ((orbitDeg % 360) * Math.PI) / 180;
  // 太阳赤纬 delta = tilt * sin(orbitRad)
  const declinationDeg = tiltDeg * Math.sin(orbitRad);
  const latRad = (city.lat * Math.PI) / 180;
  const decRad = (declinationDeg * Math.PI) / 180;

  // 天文昼长公式：cos(H0) = -tan(lat) * tan(dec)
  const cosH0 = -Math.tan(latRad) * Math.tan(decRad);
  let daylightHours = 12;
  if (cosH0 <= -1) {
    daylightHours = 24; // 极昼
  } else if (cosH0 >= 1) {
    daylightHours = 0; // 极夜
  } else {
    const h0Rad = Math.acos(cosH0);
    daylightHours = (2 * h0Rad * 180) / Math.PI / 15;
  }

  // 当地正午太阳高度角：90 - |lat - declination|
  const noonElevationDeg = Math.max(0, Math.round(90 - Math.abs(city.lat - declinationDeg)));

  const tiltScale = tiltDeg / 23.5;
  const seasonalSin = Math.sin(orbitRad);
  const estimatedTempC = Math.round(
    city.baseTempC + seasonalSin * city.seasonalSwingC * Math.min(1.65, tiltScale),
  );

  // 换算为北京时间（东八区基准经度 120°E）下的日出日落时刻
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
