import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('leave_seniority_rules')
@Index(['seniorityMonthsFrom', 'seniorityMonthsTo'])
export class LeaveSeniorityRule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'seniority_months_from', type: 'int' })
  seniorityMonthsFrom: number;

  @Column({ name: 'seniority_months_to', type: 'int', nullable: true })
  seniorityMonthsTo: number | null;

  @Column({ name: 'days_entitled', type: 'numeric', precision: 5, scale: 1 })
  daysEntitled: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
