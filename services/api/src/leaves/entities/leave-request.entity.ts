import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Employee } from '../../employees/entities/employee.entity';
import { LeaveType } from './leave-type.entity';
import { MiscarriageSubtype } from '../leave-request.types';

@Entity('leave_requests')
export class LeaveRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'employee_id', type: 'uuid' })
  @Index()
  employeeId: string;

  @ManyToOne(() => Employee)
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @Column({ name: 'leave_type_id', type: 'uuid' })
  leaveTypeId: string;

  @ManyToOne(() => LeaveType)
  @JoinColumn({ name: 'leave_type_id' })
  leaveType: LeaveType;

  @Column({ name: 'start_date', type: 'date' })
  startDate: string;

  @Column({ name: 'end_date', type: 'date' })
  endDate: string;

  @Column({ type: 'numeric', precision: 5, scale: 1 })
  hours: number;

  @Column({ name: 'start_time', type: 'time', nullable: true })
  startTime: string | null;

  @Column({ name: 'end_time', type: 'time', nullable: true })
  endTime: string | null;

  @Column({ type: 'varchar', length: 10, default: 'day' })
  unit: 'hour' | 'half_day' | 'day';

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @Column({ name: 'miscarriage_subtype', type: 'varchar', length: 30, nullable: true })
  miscarriageSubtype: MiscarriageSubtype | null;

  @Column({ name: 'attachment_url', type: 'varchar', length: 500, nullable: true })
  attachmentUrl: string | null;

  @Column({ name: 'overall_status', type: 'varchar', length: 20, default: 'pending' })
  @Index()
  overallStatus: string;

  @Column({ name: 'step1_approver_id', type: 'uuid', nullable: true })
  @Index()
  step1ApproverId: string | null;

  @ManyToOne(() => Employee, { nullable: true })
  @JoinColumn({ name: 'step1_approver_id' })
  step1Approver: Employee | null;

  @Column({ name: 'step1_status', type: 'varchar', length: 20, nullable: true })
  step1Status: string | null;

  @Column({ name: 'step1_at', type: 'timestamptz', nullable: true })
  step1At: Date | null;

  @Column({ name: 'step1_note', type: 'text', nullable: true })
  step1Note: string | null;

  @Column({ name: 'step2_approver_id', type: 'uuid', nullable: true })
  @Index()
  step2ApproverId: string | null;

  @ManyToOne(() => Employee, { nullable: true })
  @JoinColumn({ name: 'step2_approver_id' })
  step2Approver: Employee | null;

  @Column({ name: 'step2_status', type: 'varchar', length: 20, nullable: true })
  step2Status: string | null;

  @Column({ name: 'step2_at', type: 'timestamptz', nullable: true })
  step2At: Date | null;

  @Column({ name: 'step2_note', type: 'text', nullable: true })
  step2Note: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
