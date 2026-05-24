import { PartialType } from '@nestjs/mapped-types';
import { CreateLeaveSeniorityRuleDto } from './create-leave-seniority-rule.dto';

export class UpdateLeaveSeniorityRuleDto extends PartialType(CreateLeaveSeniorityRuleDto) {}
