/** 货物状态一级分类 key — 不展示英文名称 */
export const GOODS_STATUS_L1_KEY = "l1-goods-status";

const CN_EN_MAP: Record<string, string> = {
  纸箱: "Carton",
  木箱: "Wooden Case",
  铁桶: "Iron Drum",
  塑料桶: "Plastic Drum",
  IBC桶: "IBC Tank",
  吨袋: "Bulk Bag",
  袋装: "Bagged",
  瓶装: "Bottled",
  罐装: "Canned",
  托盘: "Pallet",
  周转箱: "Returnable Container",
  泡沫箱: "Foam Box",
  编织袋: "Woven Bag",
  复合袋: "Composite Bag",
  牛皮纸袋: "Kraft Paper Bag",
  金属桶: "Metal Drum",
  玻璃瓶: "Glass Bottle",
  PET瓶: "PET Bottle",
  软管: "Flexible Tube",
  散装: "Bulk",
  裸装: "Bare Pack",
  集装箱: "Container",
  罐车: "Tank Truck",
  桶装: "Drummed",
  盒装: "Boxed",
  卷装: "Roll Pack",
  捆扎: "Bundled",
  架装: "Racked",
  "常温(15-25℃)": "Ambient (15-25°C)",
  "阴凉(0-20℃)": "Cool (0-20°C)",
  "冷藏(2-8℃)": "Refrigerated (2-8°C)",
  "冷冻(-18℃以下)": "Frozen (below -18°C)",
  "深冷(-40℃以下)": "Deep Frozen (below -40°C)",
  "恒温(20±2℃)": "Constant Temp (20±2°C)",
  "超低温(-80℃)": "Ultra-low (-80°C)",
  避光常温: "Light-protected Ambient",
  "控温(10-30℃)": "Controlled Temp (10-30°C)",
  "高温(30-40℃)": "High Temp (30-40°C)",
  红色: "Red",
  橙色: "Orange",
  黄色: "Yellow",
  绿色: "Green",
  蓝色: "Blue",
  紫色: "Purple",
  黑色: "Black",
  白色: "White",
  灰色: "Gray",
  棕色: "Brown",
  透明: "Transparent",
  本色: "Natural Color",
  银色: "Silver",
  金色: "Gold",
  粉色: "Pink",
  米色: "Beige",
  彩色: "Multicolor",
};

export function translateStatusNameEn(l1Key: string, nameCn: string): string {
  if (l1Key === GOODS_STATUS_L1_KEY) return "";
  const trimmed = nameCn.trim();
  if (!trimmed) return "";
  return CN_EN_MAP[trimmed] ?? trimmed;
}

export function isGoodsStatusCategory(l1Key: string): boolean {
  return l1Key === GOODS_STATUS_L1_KEY;
}
