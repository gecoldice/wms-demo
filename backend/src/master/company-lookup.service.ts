import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';

const CACHE_TTL_DAYS = 7;

const INDUSTRY_KEYWORDS: { keyword: string; industry: string }[] = [
  { keyword: '食品', industry: '快消' },
  { keyword: '饮料', industry: '快消' },
  { keyword: '服装', industry: '鞋服' },
  { keyword: '鞋', industry: '鞋服' },
  { keyword: '电子', industry: '电子' },
  { keyword: '医药', industry: '医药' },
  { keyword: '化工', industry: '化工' },
  { keyword: '物流', industry: '3PL' },
  { keyword: '仓储', industry: '3PL' },
  { keyword: '电商', industry: '电商' },
  { keyword: '零售', industry: '零售' },
];

export interface CompanyLookupResult {
  fullName: string;
  creditCode: string;
  legalPerson: string;
  regAddress: string;
  regCapital?: string;
  establishDate?: string;
  businessScope?: string;
  regStatus?: string;
  industry?: string;
  source: string;
  fromCache: boolean;
}

@Injectable()
export class CompanyLookupService {
  private readonly logger = new Logger(CompanyLookupService.name);

  constructor(private readonly prisma: PrismaService) {}

  async lookup(name: string): Promise<CompanyLookupResult> {
    const lookupKey = this.normalizeKey(name);
    const cached = await this.prisma.companyApiCache.findUnique({ where: { lookupKey } });
    if (cached && cached.expiresAt > new Date()) {
      return { ...(cached.mappedData as unknown as CompanyLookupResult), fromCache: true };
    }

    const appKey = process.env.TIANYANCHA_APP_KEY;
    const appSecret = process.env.TIANYANCHA_APP_SECRET;
    const result =
      appKey && appSecret
        ? await this.fetchFromTianyancha(name, appKey, appSecret)
        : this.buildMockResult(name);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + CACHE_TTL_DAYS);

    const jsonResult = result as unknown as Prisma.InputJsonValue;

    await this.prisma.companyApiCache.upsert({
      where: { lookupKey },
      create: {
        lookupKey,
        creditCode: result.creditCode,
        rawData: jsonResult,
        mappedData: jsonResult,
        source: result.source,
        expiresAt,
      },
      update: {
        creditCode: result.creditCode,
        rawData: jsonResult,
        mappedData: jsonResult,
        source: result.source,
        expiresAt,
      },
    });

    return { ...result, fromCache: false };
  }

  private normalizeKey(name: string) {
    return name.trim().toLowerCase().replace(/\s+/g, '');
  }

  private inferIndustry(businessScope?: string) {
    if (!businessScope) return undefined;
    for (const item of INDUSTRY_KEYWORDS) {
      if (businessScope.includes(item.keyword)) return item.industry;
    }
    return undefined;
  }

  private sign(appKey: string, appSecret: string, ts: number) {
    return createHash('md5').update(`${appKey}${appSecret}${ts}`).digest('hex');
  }

  private async fetchFromTianyancha(companyName: string, appKey: string, appSecret: string) {
    try {
      const ts = Date.now();
      const searchParams = new URLSearchParams({
        appKey,
        ts: String(ts),
        sign: this.sign(appKey, appSecret, ts),
        name: companyName,
        pageNum: '1',
        pageSize: '1',
      });
      const searchRes = await fetch(
        `https://open.api.tianyancha.com/open-api/v1/company/search?${searchParams}`,
      );
      if (!searchRes.ok) return this.buildMockResult(companyName);
      const searchData = (await searchRes.json()) as {
        code?: number;
        data?: { result?: { companyId?: string }[] };
      };
      const companyId = searchData.data?.result?.[0]?.companyId;
      if (searchData.code !== 0 || !companyId) return this.buildMockResult(companyName);

      const detailTs = Date.now();
      const detailParams = new URLSearchParams({
        appKey,
        ts: String(detailTs),
        sign: this.sign(appKey, appSecret, detailTs),
        companyId,
      });
      const detailRes = await fetch(
        `https://open.api.tianyancha.com/open-api/v1/company/companyDetail?${detailParams}`,
      );
      if (!detailRes.ok) return this.buildMockResult(companyName);
      const detailData = (await detailRes.json()) as {
        code?: number;
        data?: Record<string, unknown>;
      };
      if (detailData.code !== 0 || !detailData.data) return this.buildMockResult(companyName);

      const d = detailData.data;
      const businessScope = String(d.businessScope ?? '');
      return {
        fullName: String(d.name ?? companyName),
        creditCode: String(d.creditCode ?? ''),
        legalPerson: String(d.legalPersonName ?? ''),
        regAddress: String(d.regAddress ?? ''),
        regCapital: d.regCapital ? String(d.regCapital) : undefined,
        establishDate: d.estiblishTime ? String(d.estiblishTime) : undefined,
        businessScope: businessScope || undefined,
        regStatus: d.regStatus ? String(d.regStatus) : undefined,
        industry: this.inferIndustry(businessScope),
        source: 'tianyancha',
        fromCache: false,
      };
    } catch (err) {
      this.logger.warn(`Tianyancha lookup failed: ${err}`);
      return this.buildMockResult(companyName);
    }
  }

  private buildMockResult(companyName: string): CompanyLookupResult {
    const trimmed = companyName.trim();
    const hash = createHash('md5').update(trimmed).digest('hex').slice(0, 10).toUpperCase();
    const businessScope =
      '一般项目：货物进出口；技术进出口；仓储服务；供应链管理服务；电子产品销售；日用百货销售。';
    return {
      fullName: trimmed.includes('有限公司') ? trimmed : `${trimmed}有限公司`,
      creditCode: `91330000MA${hash}${hash.slice(0, 8)}`.slice(0, 18),
      legalPerson: '张三',
      regAddress: '浙江省杭州市余杭区文一西路969号',
      regCapital: '1000万人民币',
      establishDate: '2018-06-15',
      businessScope,
      regStatus: '存续',
      industry: this.inferIndustry(businessScope),
      source: 'mock',
      fromCache: false,
    };
  }
}
