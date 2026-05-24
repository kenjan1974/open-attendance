import { Body, Controller, Logger, Post } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';

interface LineWebhookBody {
  events?: unknown[];
}

@Controller()
export class LineWebhookController {
  private readonly logger = new Logger(LineWebhookController.name);

  @Public()
  @Post('line/webhook')
  @ApiExcludeEndpoint()
  handleWebhook(@Body() body: LineWebhookBody): { status: string } {
    // 開發環境：印出完整 event，方便取得 userId / groupId
    if (process.env.NODE_ENV !== 'production') {
      for (const event of body?.events ?? []) {
        this.logger.log(`[LINE Webhook Event]\n${JSON.stringify(event, null, 2)}`);
      }
    }

    // LINE 平台要求回應 200，否則會重試
    return { status: 'ok' };
  }
}
