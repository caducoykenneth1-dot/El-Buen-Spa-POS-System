import { Controller, Post, Body, Get, UseGuards, ForbiddenException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PinApprovalService } from './pin-approval.service';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService, private pinApproval: PinApprovalService) {}

  @Post('admin-pin')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set or change the current admin PIN' })
  async setAdminPin(@Body('pin') pin: string, @CurrentUser() user: any) {
    if (!user.roles.some((role: string) => ['owner', 'manager', 'admin'].includes(role.toLowerCase()))) {
      throw new ForbiddenException('Only an Owner/Manager can set an admin PIN');
    }
    await this.pinApproval.setPin(user.sub, user.branchId, pin);
    return { message: 'Admin PIN saved' };
  }

  @Post('pin-approval')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('receptionist')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve one protected operation with an Owner/Manager PIN' })
  approvePin(@Body() body: { pin: string; action: string; entityId: string; payload: unknown }, @CurrentUser() user: any) {
    return this.pinApproval.approve(user.sub, user.branchId, body.pin, body.action, body.entityId, body.payload);
  }

  @Post('login')
  @UseGuards(AuthGuard('local'))
  @ApiOperation({ summary: 'User login' })
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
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
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Refresh access token' })
  async refresh(@CurrentUser() user: any) {
    return this.authService.refreshToken(user.sub);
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
  async logout() {
    return { message: 'Logged out successfully' };
  }
}
