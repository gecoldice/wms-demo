import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MsdsService, MsdsParseMode } from './msds.service';

@Controller('msds')
export class MsdsController {
  constructor(private readonly msds: MsdsService) {}

  @Get('llm-status')
  llmStatus() {
    return { data: this.msds.llmStatus() };
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 20 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (file.mimetype !== 'application/pdf' && !file.originalname.toLowerCase().endsWith('.pdf')) {
          cb(new BadRequestException('仅支持 PDF 格式的 MSDS 文件') as unknown as Error, false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  async upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('请上传 MSDS 文件');
    const saved = await this.msds.saveFile(file);
    return { data: saved };
  }

  @Post('parse')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 20 * 1024 * 1024 },
    }),
  )
  async parse(
    @UploadedFile() file?: Express.Multer.File,
    @Query('mode') mode: MsdsParseMode = 'rule',
  ) {
    if (!file) throw new BadRequestException('请上传 MSDS 文件');
    const saved = await this.msds.saveFile(file);
    const result = await this.msds.parsePdfBuffer(file.buffer, mode);
    return {
      data: {
        ...result,
        msdsFileUrl: saved.fileUrl,
        msdsFileName: saved.fileName,
        msdsParseStatus: mode === 'llm' ? 'LLM_PARSED' : 'RULE_PARSED',
      },
    };
  }
}
