import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Employee } from '../../employees/entities/employee.entity';
import { LeaveType } from './leave-type.entity';

@Entity('leave_balances')
@Unique(['employeeId', 'leaveTypeId', 'year'])
@Index(['employeeId', 'year'])
export class LeaveBalance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'employee_id' })
  employeeId: string;

  @ManyToOne(() => Employee)
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @Column({ name: 'leave_type_id' })
  leaveTypeId: string;

  @ManyToOne(() => LeaveType)
  @JoinColumn({ name: 'leave_type_id' })
  leaveType: LeaveType;

  @Column({ type: 'smallint' })
  year: number;

  @Column({ name: 'total_days', type: 'numeric', precision: 5, scale: 1, default: 0 })
  totalDays: number;

  @Column({ name: 'used_days', type: 'numeric', precision: 5, scale: 1, default: 0 })
  usedDays: number;

  @Column({
    name: 'remaining_days',
    type: 'numeric',
    precision: 5,
    scale: 1,
    generatedType: 'STORED',
    asExpression: 'total_days - used_days',
    insert: false,
    update: false,
  })
  remainingDays: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
