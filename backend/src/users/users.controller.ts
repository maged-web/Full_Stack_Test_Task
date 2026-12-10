import { Controller, Get, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../auth/current-user-id.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { toUserResponse, UserEnvelope } from './user.response.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth()
  @ApiOkResponse({ type: UserEnvelope })
  async me(@CurrentUserId() id: string): Promise<UserEnvelope> {
    const user = await this.users.findById(id);
    if (!user) throw new UnauthorizedException();
    return { user: toUserResponse(user) };
  }
}
