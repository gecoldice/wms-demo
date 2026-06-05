import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUserContext } from './auth.types';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUserContext | undefined => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
