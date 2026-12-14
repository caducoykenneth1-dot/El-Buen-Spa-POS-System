import { Controller, Post, Body, Get, UseGuards, ForbiddenException, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PinApprovalService } from './pin-approval.service';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { ApprovePinDto, RefreshTokenDto, SetAdminPinDto } from './dto/security.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private pinApproval: PinApprovalService,
    private rateLimit: AuthRateLimitService,
  ) {}

  @Post('admin-pin')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set or change the current admin PIN' })
  async setAdminPin(@Body() body: SetAdminPinDto, @CurrentUser() user: any, @Req() request: Request) {
    if (!user.roles.some((role: string) => ['owner', 'manager', 'admin'].includes(role.toLowerCase()))) {
      throw new ForbiddenException('Only an Owner/Manager can set an admin PIN');
    }
    await this.rateLimit.consume([
      { scope: 'admin-pin-user', value: user.sub },
      { scope: 'admin-pin-ip', value: request.ip || request.socket.remoteAddress || 'unknown' },
    ]);
    await this.pinApproval.setPin(user.sub, user.branchId, body.pin);
    return { message: 'Admin PIN saved' };
  }

  @Post('pin-approval')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('receptionist')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve one protected operation with an Owner/Manager PIN' })
  approvePin(@Body() body: ApprovePinDto, @CurrentUser() user: any, @Req() request: Request) {
    return this.pinApproval.approve(
      user.sub,
      user.branchId,
      body.pin,
      body.action,
      body.entityId,
      body.payload,
      request.ip || request.socket.remoteAddress || 'unknown',
    );
  }

  @Post('login')
  @UseGuards(AuthGuard('local'))
  @ApiOperation({ summary: 'User login' })
  async login(@Body() loginDto: LoginDto, @CurrentUser() user: any) {
    return this.authService.login(loginDto, user);
  }

  @Post('register')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('owner')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register new user' })
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('refresh')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Refresh access token' })
  async refresh(@Body() body: RefreshTokenDto) {
    return this.authService.refreshToken(body.refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  async getProfile(@CurrentUser() user: any) {
    return this.authService.getProfile(user.sub);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'User logout' })
  async logout(@CurrentUser() user: any) {
    await this.authService.logout(user.sub, user.sid);
    return { message: 'Logged out successfully' };
  }
}
