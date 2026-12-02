import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { IsEmail, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import type { Response, Request } from 'express';
import { AuthService, TOKEN_COOKIE } from './auth.service';

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsString()
  @MinLength(1)
  location!: string;

  @IsString()
  @MinLength(1)
  titles!: string;

  @IsString()
  @MinLength(1)
  skills!: string;

  @IsIn(['remote', 'hybrid', 'onsite', ''])
  workplace!: string;

  @IsString()
  @MinLength(1)
  workAuthorization!: string;

  @IsOptional()
  @IsString()
  locations?: string;

  @IsOptional()
  @IsString()
  excluded?: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @HttpCode(201)
  async register(
    @Body() body: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.auth.register(body);
    response.cookie(TOKEN_COOKIE, session.token, this.auth.cookieOptions());
    return { id: session.id, email: session.email };
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.auth.login(body.email, body.password);
    response.cookie(TOKEN_COOKIE, session.token, this.auth.cookieOptions());
    return { id: session.id, email: session.email };
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(TOKEN_COOKIE, { path: '/' });
    return { ok: true };
  }

  @Get('me')
  async me(@Req() request: Request) {
    const token = request.cookies?.[TOKEN_COOKIE] as string | undefined;
    const user = await this.auth.userFromToken(token);
    if (!user) throw new UnauthorizedException('Sign in again.');
    return user;
  }
}
