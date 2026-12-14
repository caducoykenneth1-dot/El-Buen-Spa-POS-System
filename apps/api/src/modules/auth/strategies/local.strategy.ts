import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-local';
import { AuthService } from '../auth.service';
import { AuthRateLimitService, RateLimitSubject } from '../auth-rate-limit.service';
import { Request } from 'express';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy, 'local') {
  constructor(
    private authService: AuthService,
    private rateLimit: AuthRateLimitService,
  ) {
    super({ usernameField: 'email', passReqToCallback: true });
  }

  async validate(request: Request, email: string, password: string) {
    const subjects = this.getRateLimitSubjects(request, email);
    await this.rateLimit.consume(subjects);
    const user = await this.authService.validateUser(email, password);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    await this.rateLimit.clear(subjects);
    return user;
  }

  private getRateLimitSubjects(request: Request, email: string): RateLimitSubject[] {
    const subjects: RateLimitSubject[] = [{
      scope: 'login-ip',
      value: request.ip || request.socket.remoteAddress || 'unknown',
    }];
    if (typeof email === 'string' && email.trim()) {
      subjects.push({ scope: 'login-email', value: email.trim().toLowerCase() });
    }
    return subjects;
  }
}