import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@edutrack/shared';
import { Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(RolesGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @Roles(UserRole.ADMIN)
  list(@Query('parentId') parentId?: string) {
    return this.notifications.list(parentId);
  }
}
