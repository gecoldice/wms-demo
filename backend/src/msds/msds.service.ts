import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require('pdf-parse') as (buf: Buffer) => Promise<{ text: string }>;
import { MsdsParseResult } from './dto/msds-parse-result.dto';
import { MsdsLlmService } from './msds-llm.service';
import { MsdsParserService } from './msds-parser.service';

export type MsdsParseMode = 'rule' | 'llm' | 'hybrid';

@Injectable()
export class MsdsService {
  private readonly uploadDir = join(process.cwd(), 'uploads', 'msds');

  constructor(
    private readonly parser: MsdsParserService,
    private readonly llm: MsdsLlmService,
  ) {}

  llmStatus() {
    return {
      configured: this.llm.isConfigured(),
      endpoint: process.env.MSDS_LLM_ENDPOINT ?? null,
      phase: this.llm.isConfigured() ? 'active' : 'phase2_pending',
    };
  }

  async saveFile(file: Express.Multer.File): Promise<{ fileUrl: string; fileName: string }> {
    await mkdir(this.uploadDir, { recursive: true });
    const hash = createHash('md5').update(file.buffer).digest('hex').slice(0, 8);
    const safeName = file.originalname.replace(/[^\w.\-()\u4e00-\u9fff]/g, '_');
    const stored = `${Date.now()}_${hash}_${safeName}`;
    await writeFile(join(this.uploadDir, stored), file.buffer);
    return {
      fileUrl: `/uploads/msds/${stored}`,
      fileName: file.originalname,
    };
  }

  async parsePdfBuffer(
    buffer: Buffer,
    mode: MsdsParseMode = 'rule',
  ): Promise<MsdsParseResult> {
    let text: string;
    try {
      const parsed = await pdfParse(buffer);
      text = parsed.text?.trim() ?? '';
    } catch {
      throw new BadRequestException('无法读取 PDF 文件，请确认文件未损坏');
    }

    if (!text || text.length < 50) {
      throw new BadRequestException(
        'PDF 未提取到有效文本，可能是扫描件。第二阶段可接入 OCR + 大模型识别。',
      );
    }

    if (mode === 'llm') {
      return this.llm.parse(text);
    }

    const ruleResult = this.parser.parseText(text);

    if (mode === 'hybrid' && this.llm.isConfigured()) {
      try {
        const llmResult = await this.llm.parse(text);
        return this.mergeResults(ruleResult, llmResult);
      } catch {
        return ruleResult;
      }
    }

    return ruleResult;
  }

  private mergeResults(rule: MsdsParseResult, llm: MsdsParseResult): MsdsParseResult {
    return {
      ...llm,
      ...Object.fromEntries(
        (Object.keys(rule) as (keyof MsdsParseResult)[])
          .filter((k) => rule[k] !== undefined && rule[k] !== '')
          .map((k) => [k, rule[k]]),
      ),
      source: 'hybrid',
      confidence: Math.max(rule.confidence, llm.confidence ?? 0),
      fieldDetails: [...rule.fieldDetails, ...(llm.fieldDetails ?? [])],
    };
  }
}
