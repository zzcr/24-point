# 历史地图数据来源与许可

历史地图（`/subjects/history/map`）的仿真底图与疆域数据由
`scripts/history-map/generate_geo.py` 离线生成，成品为
`packages/web/src/core/history/chinaGeo.ts` / `worldGeo.ts` 与
`packages/web/src/assets/history/*-terrain.webp`。原始数据整包不进仓库。

## 来源

- **Natural Earth**（公有领域）：1:50m 陆地、海岸线、河流、湖泊、国界，
  以及 Cross Blended Hypso 地形晕渲栅格。东亚/世界文明范围裁剪、简化、
  压缩后使用。页面标注 “Made with Natural Earth”。
- **Cliopatria**（CC BY 4.0，Seshat Global History Databank，
  https://github.com/Seshat-Global-History-Databank/cliopatria ）：
  历史政权疆域。仅筛选教学节点对应代表年份的政权子集，经裁剪、
  Douglas-Peucker 简化与坐标量化后使用；页面保留署名与许可说明。
  边界为学术重建近似值，页面显著标注“教学简化示意，不作为精确边界”。

## 不采用的数据

- historical-basemaps（GPL-3.0）、CHGIS（学术非商业、不得再分发）、
  谭其骧《中国历史地图集》与教材图（版权出版物）：不导入、不描摹。

## 代表年份

中国：夏约前1700 / 商约前1200 / 西周约前900（同屏分色）、战国七雄约前300、
秦约前215、汉约前100、三国约250、唐约660、南宋与金/西夏约1140、
元约1300、明约1500、清约1800。
世界：新王国埃及约前1300、新巴比伦约前580、孔雀王朝约前260、
希腊城邦约前400、罗马帝国约117。

## 合规提醒

《地图管理条例》下历史地图属审图范围；本模块为教学示意，
正式对外推广前应咨询审图/备案要求。
