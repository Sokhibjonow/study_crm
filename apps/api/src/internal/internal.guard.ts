import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';

@Injectable()
export class InternalGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const key = req.headers['x-internal-key'];
    const expected = process.env.BOT_INTERNAL_KEY ?? 'change_me_internal_key';
    if (key !== expected) {
      throw new UnauthorizedException('Неверный внутренний ключ');
    }
    return true;
  }
}
