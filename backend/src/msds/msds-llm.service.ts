import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { MsdsParseResult } from './dto/msds-parse-result.dto';

/**
 * 大模型 MSDS 解析服务（第二阶段接入本地部署 LLM）。
 * 配置环境变量 MSDS_LLM_ENDPOINT 后启用，例如：
 *   MSDS_LLM_ENDPOINT=http://localhost:11434/api/msds-parse
 */
@Injectable()
export class MsdsLlmService {
  isConfigured(): boolean {
    return Boolean(process.env.MSDS_LLM_ENDPOINT?.trim());
  }

  async parse(fullText: string): Promise<MsdsParseResult> {
    const endpoint = process.env.MSDS_LLM_ENDPOINT?.trim();
    if (!endpoint) {
      throw new ServiceUnavailableException({
        code: 'LLM_NOT_CONFIGURED',
        message:
          '大模型服务尚未配置。请在第二阶段部署本地模型后设置环境变量 MSDS_LLM_ENDPOINT。',
      });
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: fullText }),
    });

    if (!response.ok) {
      throw new ServiceUnavailableException({
        code: 'LLM_REQUEST_FAILED',
        message: `大模型服务请求失败: ${response.status}`,
      });
    }

    const data = (await response.json()) as Partial<MsdsParseResult>;
    return {
      source: 'llm',
      confidence: data.confidence ?? 0.7,
      fieldDetails: data.fieldDetails ?? [],
      ...data,
    };
  }
}
