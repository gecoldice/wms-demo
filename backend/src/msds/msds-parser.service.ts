import { Injectable } from '@nestjs/common';
import { MsdsFieldConfidence, MsdsParseResult } from './dto/msds-parse-result.dto';

const H_CODE_TO_GHS: Record<string, { item: string; pictogram: string; category?: string }> = {
  H200: { item: '爆炸物', pictogram: 'GHS01', category: '类别 1' },
  H225: { item: '易燃液体', pictogram: 'GHS02', category: '类别 2' },
  H226: { item: '易燃液体', pictogram: 'GHS02', category: '类别 3' },
  H290: { item: '金属腐蚀物', pictogram: 'GHS05', category: '类别 1' },
  H300: { item: '急性毒性', pictogram: 'GHS06', category: '类别 1' },
  H314: { item: '皮肤腐蚀', pictogram: 'GHS05', category: '类别 1' },
  H315: { item: '皮肤刺激', pictogram: 'GHS07', category: '类别 2' },
  H318: { item: '严重眼损伤', pictogram: 'GHS05', category: '类别 1' },
  H319: { item: '严重眼刺激', pictogram: 'GHS07', category: '类别 2' },
  H330: { item: '急性毒性', pictogram: 'GHS06', category: '类别 1' },
  H400: { item: '危害水生环境', pictogram: 'GHS09', category: '类别 1' },
};

const PICTOGRAM_NAMES: Record<string, string> = {
  GHS01: '爆炸物',
  GHS02: '易燃',
  GHS03: '氧化性',
  GHS04: '加压气体',
  GHS05: '腐蚀品',
  GHS06: '急性毒性（剧毒）',
  GHS07: '警示（刺激/致敏）',
  GHS08: '健康危害',
  GHS09: '环境危害',
};

@Injectable()
export class MsdsParserService {
  parseText(fullText: string): MsdsParseResult {
    const text = fullText.replace(/\r\n/g, '\n');
    const sections = this.splitSections(text);
    const fieldDetails: MsdsFieldConfidence[] = [];

    const hCodes = this.extractHCodes(text);
    const pCodes = this.extractPCodes(text);
    const unNo = this.extractUnNo(text, fieldDetails);
    const signalWord = this.extractSignalWord(text, fieldDetails);
    const pictogramCodes = this.extractPictograms(text);
    const flashPoint = this.extractMeasurement(text, ['闪点', 'Flash point'], fieldDetails, 'flashPoint');
    const boilingPoint = this.extractMeasurement(text, ['沸点', 'Boiling point'], fieldDetails, 'boilingPoint');
    const dgClass = this.extractDgClass(text, fieldDetails);
    const pg = this.extractPg(text, fieldDetails);
    const physicalForm = this.extractPhysicalForm(text, fieldDetails);
    const casNo = this.extractCas(text, fieldDetails);
    const psn = this.extractPsn(text, sections, fieldDetails);
    const density = this.extractDensity(text, fieldDetails);
    const msdsRevisionDate = this.extractRevisionDate(text, fieldDetails);

    const ghsFromH = this.inferGhsFromHCodes(hCodes);
    const hStatements = this.buildHStatements(text, hCodes);
    const pStatements = this.buildPStatements(text, pCodes);

    const storageSection = sections['储存'] ?? sections['Handling and storage'] ?? '';
    const handlingSection = sections['操作'] ?? sections['Exposure controls'] ?? '';
    const emergencySection = sections['应急'] ?? sections['Accidental release'] ?? '';

    const storageConditions = this.extractAfterLabel(storageSection || text, ['储存条件', '储存注意事项', 'Storage conditions']);
    const mixingTaboo = this.extractAfterLabel(text, ['禁配物', '不相容材料', 'Incompatible materials']);
    const ppeRequirements = this.extractAfterLabel(handlingSection || text, ['个体防护', '个人防护', 'Personal protection']);
    const emergencyMeasures = this.extractAfterLabel(emergencySection || text, ['泄漏应急', '应急处理', 'Spill']);
    const fireFightingMeasures = this.extractAfterLabel(text, ['消防措施', '灭火剂', 'Fire-fighting']);
    const hazardSummary = this.extractAfterLabel(sections['危险性'] ?? text, ['危险性说明', '危害描述', 'Hazard statements']);

    const filledFields = [
      unNo, signalWord, dgClass, pg, flashPoint, boilingPoint, physicalForm, casNo, psn,
      hStatements, pStatements, ghsFromH.categories, ghsFromH.items,
    ].filter(Boolean).length;
    const confidence = Math.min(0.95, 0.35 + filledFields * 0.06);

    return {
      nameCn: this.extractProductNameCn(text),
      nameEn: this.extractProductNameEn(text),
      casNo: casNo ?? undefined,
      ghsHazardCategories: ghsFromH.categories,
      ghsHazardItems: ghsFromH.items,
      ghsHazardClasses: ghsFromH.classes,
      pictogramCodes: pictogramCodes || ghsFromH.pictograms,
      pictogramNames: this.pictogramNames(pictogramCodes || ghsFromH.pictograms),
      signalWord: signalWord ?? undefined,
      ghsCategory: ghsFromH.items,
      hStatements: hStatements ?? undefined,
      pStatements: pStatements ?? undefined,
      hazardSummary: hazardSummary ?? undefined,
      unNo: unNo ?? undefined,
      psn: psn ?? undefined,
      dgClass: dgClass ?? undefined,
      pg: pg ?? undefined,
      physicalForm: physicalForm ?? undefined,
      flashPoint: flashPoint ?? undefined,
      boilingPoint: boilingPoint ?? undefined,
      density: density?.value,
      densityUnit: density?.unit,
      storageConditions: storageConditions ?? undefined,
      mixingTaboo: mixingTaboo ?? undefined,
      ppeRequirements: ppeRequirements ?? undefined,
      emergencyMeasures: emergencyMeasures ?? undefined,
      fireFightingMeasures: fireFightingMeasures ?? undefined,
      msdsRevisionDate: msdsRevisionDate ?? undefined,
      source: 'rule',
      confidence,
      fieldDetails,
      rawExcerpt: {
        section2: (sections['危险性'] ?? '').slice(0, 800),
        section9: (sections['理化'] ?? '').slice(0, 800),
        section14: (sections['运输'] ?? '').slice(0, 800),
      },
    };
  }

  private splitSections(text: string): Record<string, string> {
    const sections: Record<string, string> = {};
    const patterns: [RegExp, string][] = [
      [/第\s*[一1]\s*节|Section\s*1/i, '标识'],
      [/第\s*[二2]\s*节|Section\s*2/i, '危险性'],
      [/第\s*[九9]\s*节|Section\s*9/i, '理化'],
      [/第\s*[七7]\s*节|Section\s*7/i, '储存'],
      [/第\s*[八8]\s*节|Section\s*8/i, '操作'],
      [/第\s*1[三四4]\s*节|Section\s*1[34]/i, '应急'],
      [/第\s*1[四4]\s*节|Section\s*14/i, '运输'],
    ];
    for (const [re, key] of patterns) {
      const m = text.match(re);
      if (m?.index !== undefined) {
        sections[key] = text.slice(m.index, m.index + 2000);
      }
    }
    return sections;
  }

  private extractHCodes(text: string): string[] {
    const found = new Set<string>();
    for (const m of text.matchAll(/\bH\s*(\d{3}[A-Za-z]?)\b/gi)) {
      found.add(`H${m[1].toUpperCase()}`);
    }
    return [...found];
  }

  private extractPCodes(text: string): string[] {
    const found = new Set<string>();
    for (const m of text.matchAll(/\bP\s*(\d{3}[A-Za-z]?)\b/gi)) {
      found.add(`P${m[1].toUpperCase()}`);
    }
    return [...found];
  }

  private extractUnNo(text: string, details: MsdsFieldConfidence[]): string | null {
    const patterns = [
      /(?:UN\s*(?:No\.?|编号|号码)?[：:\s]*)(\d{4})/i,
      /联合国编号[：:\s]*(\d{4})/,
    ];
    for (const p of patterns) {
      const m = text.match(p);
      if (m) {
        details.push({ field: 'unNo', value: m[1], confidence: 0.9, excerpt: m[0] });
        return m[1];
      }
    }
    return null;
  }

  private extractSignalWord(text: string, details: MsdsFieldConfidence[]): string | null {
    if (/\bDanger\b|危险(?!品)/i.test(text)) {
      details.push({ field: 'signalWord', value: 'Danger', confidence: 0.85 });
      return 'Danger';
    }
    if (/\bWarning\b|警告/i.test(text)) {
      details.push({ field: 'signalWord', value: 'Warning', confidence: 0.85 });
      return 'Warning';
    }
    return null;
  }

  private extractPictograms(text: string): string {
    const found = new Set<string>();
    for (const m of text.matchAll(/\bGHS\s*0?([1-9])\b/gi)) {
      found.add(`GHS0${m[1]}`);
    }
    return [...found].join(',');
  }

  private extractMeasurement(
    text: string,
    labels: string[],
    details: MsdsFieldConfidence[],
    field: string,
  ): string | null {
    for (const label of labels) {
      const re = new RegExp(`${label}[：:\\s]*([-\\d.]+)\\s*[°℃]?C?`, 'i');
      const m = text.match(re);
      if (m) {
        const val = `${m[1]}℃`;
        details.push({ field, value: val, confidence: 0.8, excerpt: m[0] });
        return val;
      }
    }
    return null;
  }

  private extractDgClass(text: string, details: MsdsFieldConfidence[]): string | null {
    const m = text.match(/第\s*(\d+(?:\.\d+)?)\s*类/);
    if (m) {
      const val = `第 ${m[1]} 类`;
      details.push({ field: 'dgClass', value: val, confidence: 0.85, excerpt: m[0] });
      return val;
    }
    return null;
  }

  private extractPg(text: string, details: MsdsFieldConfidence[]): string | null {
    const m = text.match(/包装类别[：:\s]*(Ⅰ|Ⅱ|Ⅲ|I{1,3}|II|III|1|2|3)/i);
    if (m) {
      const map: Record<string, string> = {
        '1': 'Ⅰ 类包装', I: 'Ⅰ 类包装', 'Ⅰ': 'Ⅰ 类包装',
        '2': 'Ⅱ 类包装', II: 'Ⅱ 类包装', 'Ⅱ': 'Ⅱ 类包装',
        '3': 'Ⅲ 类包装', III: 'Ⅲ 类包装', 'Ⅲ': 'Ⅲ 类包装',
      };
      const val = map[m[1].toUpperCase()] ?? `${m[1]} 类包装`;
      details.push({ field: 'pg', value: val, confidence: 0.8, excerpt: m[0] });
      return val;
    }
    return null;
  }

  private extractPhysicalForm(text: string, details: MsdsFieldConfidence[]): string | null {
    const forms = ['气溶胶', '液体', '固体', '气体'];
    for (const f of forms) {
      if (text.includes(f)) {
        details.push({ field: 'physicalForm', value: f, confidence: 0.7 });
        return f;
      }
    }
    const en = text.match(/\b(Liquid|Solid|Gas|Aerosol)\b/i);
    if (en) {
      const map: Record<string, string> = {
        liquid: '液体', solid: '固体', gas: '气体', aerosol: '气溶胶',
      };
      const val = map[en[1].toLowerCase()];
      details.push({ field: 'physicalForm', value: val, confidence: 0.7 });
      return val;
    }
    return null;
  }

  private extractCas(text: string, details: MsdsFieldConfidence[]): string | null {
    const m = text.match(/CAS[：:\s]*(?:No\.?)?[：:\s]*([\d-]+)/i);
    if (m) {
      details.push({ field: 'casNo', value: m[1], confidence: 0.9, excerpt: m[0] });
      return m[1];
    }
    return null;
  }

  private extractPsn(
    text: string,
    sections: Record<string, string>,
    details: MsdsFieldConfidence[],
  ): string | null {
    const transport = sections['运输'] ?? text;
    const m = transport.match(/(?:正式运输名称|运输名称|Proper shipping name)[：:\s]*([^\n\r]{2,80})/i);
    if (m) {
      const val = m[1].trim();
      details.push({ field: 'psn', value: val, confidence: 0.75, excerpt: m[0] });
      return val;
    }
    return null;
  }

  private extractDensity(
    text: string,
    details: MsdsFieldConfidence[],
  ): { value: number; unit: string } | null {
    const m = text.match(/密度[：:\s]*([\d.]+)\s*(g\/cm³|g\/cm3|kg\/m³|kg\/m3)/i);
    if (m) {
      details.push({ field: 'density', value: parseFloat(m[1]), confidence: 0.75, excerpt: m[0] });
      return { value: parseFloat(m[1]), unit: m[2] };
    }
    return null;
  }

  private extractRevisionDate(text: string, details: MsdsFieldConfidence[]): string | null {
    const m = text.match(/(?:修订日期|Revision date)[：:\s]*(\d{4}[-/年]\d{1,2}[-/月]\d{1,2}日?)/i);
    if (m) {
      details.push({ field: 'msdsRevisionDate', value: m[1], confidence: 0.8, excerpt: m[0] });
      return m[1];
    }
    return null;
  }

  private extractAfterLabel(text: string, labels: string[]): string | null {
    for (const label of labels) {
      const re = new RegExp(`${label}[：:\\s]*([^\\n\\r]{4,200})`, 'i');
      const m = text.match(re);
      if (m) return m[1].trim();
    }
    return null;
  }

  private extractProductNameCn(text: string): string | undefined {
    const m = text.match(/(?:产品名称|化学品中文名|中文名称)[：:\s]*([^\n\r]{2,80})/);
    return m?.[1].trim();
  }

  private extractProductNameEn(text: string): string | undefined {
    const m = text.match(/(?:Product name|化学品英文名|英文名称)[：:\s]*([^\n\r]{2,80})/i);
    return m?.[1].trim();
  }

  private inferGhsFromHCodes(hCodes: string[]): {
    categories: string;
    items: string;
    classes: string;
    pictograms: string;
  } {
    const items = new Set<string>();
    const classes = new Set<string>();
    const pictograms = new Set<string>();
    const categories = new Set<string>();

    for (const code of hCodes) {
      const info = H_CODE_TO_GHS[code];
      if (!info) continue;
      items.add(info.item);
      pictograms.add(info.pictogram);
      if (info.category) classes.add(info.category);
      if (code.startsWith('H2') || code.startsWith('H3')) categories.add('物理危险');
      if (code.startsWith('H3') || code.startsWith('H4')) categories.add('健康危险');
      if (code.startsWith('H4')) categories.add('环境危险');
    }

    return {
      categories: [...categories].join('、'),
      items: [...items].join('、'),
      classes: [...classes].join('、'),
      pictograms: [...pictograms].join(','),
    };
  }

  private buildHStatements(text: string, hCodes: string[]): string | null {
    if (!hCodes.length) return null;
    const parts: string[] = [];
    for (const code of hCodes) {
      const re = new RegExp(`${code}[\\s:：]*([^\\n\\r;；]{4,120})`, 'i');
      const m = text.match(re);
      parts.push(m ? `${code} ${m[1].trim()}` : code);
    }
    return parts.join('；');
  }

  private buildPStatements(text: string, pCodes: string[]): string | null {
    if (!pCodes.length) return null;
    const parts: string[] = [];
    for (const code of pCodes.slice(0, 12)) {
      const re = new RegExp(`${code}[\\s:：]*([^\\n\\r;；]{4,120})`, 'i');
      const m = text.match(re);
      parts.push(m ? `${code} ${m[1].trim()}` : code);
    }
    return parts.join('；');
  }

  private pictogramNames(codes: string): string | undefined {
    if (!codes) return undefined;
    return codes
      .split(',')
      .map((c) => PICTOGRAM_NAMES[c.trim()] ?? c.trim())
      .join('、');
  }
}
