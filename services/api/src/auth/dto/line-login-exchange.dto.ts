import { IsString, Length } from 'class-validator';

export class LineLoginExchangeDto {
  @IsString()
  @Length(32, 128)
  loginCode: string;
}
