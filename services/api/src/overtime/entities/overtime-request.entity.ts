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

@Entity('overtime_requests')
export class OvertimeRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'employee_id', type: 'uuid' })
  @Index()
  employeeId: string;

  @ManyToOne(() => Employee)
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @Column({ type: 'date' })
  date: string;

  @Column({ name: 'start_time', type: 'time' })
  startTime: string;

  @Column({ name: 'end_time', type: 'time' })
  endTime: string;

  @Column({ type: 'numeric', precision: 5, scale: 2 })
  hours: number;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @Column({ name: 'overtime_type', type: 'varchar', length: 20 })
  overtimeType: 'weekday' | 'weekend' | 'holiday' | 'typhoon';

  @Column({ name: 'overall_status', type: 'varchar', length: 20, default: 'pending' })
  @Index()
  overallStatus: string;

  @Column({ name: 'step1_approver_id', type: 'uuid', nullable: true })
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
