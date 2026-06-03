export type MsdsParseSource = 'rule' | 'llm' | 'hybrid';

export interface MsdsFieldConfidence {
  field: string;
  value: string | number | null;
  confidence: number;
  excerpt?: string;
}

export interface MsdsParseResult {
  /** 物料标识 */
  nameCn?: string;
  nameEn?: string;
  casNo?: string;
  /** GHS 核心分类 */
  ghsHazardCategories?: string;
  ghsHazardItems?: string;
  ghsHazardClasses?: string;
  pictogramCodes?: string;
  pictogramNames?: string;
  signalWord?: string;
  ghsCategory?: string;
  /** H/P 码 */
  hStatements?: string;
  pStatements?: string;
  hazardSummary?: string;
  /** 运输 */
  unNo?: string;
  psn?: string;
  dgClass?: string;
  pg?: string;
  /** 理化 */
  physicalForm?: string;
  flashPoint?: string;
  boilingPoint?: string;
  density?: number;
  densityUnit?: string;
  sadtSapt?: string;
  criticalQty?: number;
  /** 储存作业 */
  storageZone?: string;
  storageConditions?: string;
  stackingLimit?: string;
  handlingRequirements?: string;
  ppeRequirements?: string;
  emergencyMeasures?: string;
  mixingTaboo?: string;
  fireFightingMeasures?: string;
  fireRisk?: string;
  /** 附件元数据 */
  msdsRevisionDate?: string;
  /** 解析元信息 */
  source: MsdsParseSource;
  confidence: number;
  fieldDetails: MsdsFieldConfidence[];
  rawExcerpt?: Record<string, string>;
}
