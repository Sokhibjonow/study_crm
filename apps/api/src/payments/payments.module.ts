import { Body, Controller, Get, Module, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IsIn, IsString } from 'class-validator';
import { PaymentStatus, UserRole } from '@edutrack/shared';
import { Public, Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { CreatePaymentDto, MarkPaidDto } from './dto';
import { CheckoutProvider, PaymentsService } from './payments.service';

class CheckoutDto {
  @IsIn(['payme', 'click']) provider!: CheckoutProvider;
}

class ConfirmDto {
  @IsString() paymentId!: string;
}

@Controller('payments')
@UseGuards(RolesGuard)
class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post(':id/checkout')
  @Roles(UserRole.ADMIN, UserRole.PARENT)
  checkout(@Param('id') id: string, @Body() dto: CheckoutDto) {
    return this.payments.checkout(id, dto.provider);
  }

  @Post('webhook/:provider')
  @Public()
  webhook(@Param('provider') provider: CheckoutProvider, @Body() dto: ConfirmDto) {
    return this.payments.confirmOnline(dto.paymentId, provider);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  findAll(@Query('studentId') studentId?: string, @Query('status') status?: PaymentStatus) {
    return this.payments.findAll({ studentId, status });
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreatePaymentDto) {
    return this.payments.create(dto);
  }

  @Patch(':id/pay')
  @Roles(UserRole.ADMIN)
  markPaid(@Param('id') id: string, @Body() dto: MarkPaidDto) {
    return this.payments.markPaid(id, dto.method);
  }

  // Ручной запуск ежедневной проверки оплат (напоминания + просрочки)
  @Post('run-reminders')
  @Roles(UserRole.ADMIN)
  runReminders() {
    return this.payments.checkDuePayments();
  }
}

@Module({ controllers: [PaymentsController], providers: [PaymentsService] })
export class PaymentsModule {}
