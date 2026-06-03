import { Controller, Get, Post, Body } from '@nestjs/common';

@Controller('auth')
export class AuthController {
  @Post('login')
  login(@Body() body: { username?: string; password?: string }) {
    return {
      message: 'Agent-集成: implement JWT login',
      token: 'placeholder',
      user: { username: body.username },
    };
  }
}

@Controller('operation-logs')
export class OperationLogController {
  @Get()
  list() {
    return { data: [], total: 0 };
  }
}
