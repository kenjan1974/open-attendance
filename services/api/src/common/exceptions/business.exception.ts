import { HttpException, HttpStatus } from '@nestjs/common';

export class BusinessException extends HttpException {
  readonly code: string;

  constructor(message: string, code: string, status: HttpStatus = HttpStatus.BAD_REQUEST) {
    super({ message, code }, status);
    this.code = code;
  }
}
