import { ExceptionFilter, Catch, ArgumentsHost, HttpException } from '@nestjs/common';
import { Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let message: string;
    let code: string | undefined;

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const resp = exceptionResponse as Record<string, unknown>;
      if (Array.isArray(resp.message)) {
        message = (resp.message as string[]).join('; ');
      } else {
        message = (resp.message as string) || exception.message;
      }
      code = resp.code as string | undefined;
    } else {
      message = exception.message;
    }

    const body: Record<string, unknown> = {
      success: false,
      error: message,
      statusCode: status,
    };
    if (code) body.code = code;

    response.status(status).json(body);
  }
}
