import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService, TOKEN_COOKIE } from './auth.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{
      cookies?: Record<string, string>;
      user?: { id: string; email: string };
    }>();
    const user = await this.auth.userFromToken(request.cookies?.[TOKEN_COOKIE]);
    if (!user) throw new UnauthorizedException('Sign in again.');
    request.user = user;
    return true;
  }
}
