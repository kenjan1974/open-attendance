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
import { Department } from '../../departments/entities/department.entity';
import { Shift } from '../../shifts/entities/shift.entity';

@Entity('employees')
export class Employee {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'emp_no', type: 'varchar', length: 20, unique: true })
  empNo: string;

  @Column({ type: 'varchar', length: 50 })
  name: string;

  @Column({ type: 'varchar', length: 255, unique: true, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string | null;

  @Column({ name: 'department_id', type: 'uuid', nullable: true })
  departmentId: string | null;

  @ManyToOne(() => Department, { nullable: true })
  @JoinColumn({ name: 'department_id' })
  department: Department | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  position: string | null;

  @Column({ name: 'hire_date', type: 'date' })
  hireDate: string;

  @Column({ name: 'shift_id', type: 'uuid', nullable: true })
  shiftId: string | null;

  @ManyToOne(() => Shift, { nullable: true })
  @JoinColumn({ name: 'shift_id' })
  shift: Shift | null;

  @Column({ type: 'smallint', default: 2 })
  role: number;

  @Column({ type: 'varchar', length: 20, default: 'active' })
  status: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255, nullable: true, select: false })
  passwordHash: string | null;

  @Column({ name: 'line_user_id', type: 'varchar', length: 100, unique: true, nullable: true })
  @Index()
  lineUserId: string | null;

  @Column({ name: 'line_display_name', type: 'varchar', length: 100, nullable: true })
  lineDisplayName: string | null;

  @Column({ name: 'line_binding_at', type: 'timestamptz', nullable: true })
  lineBindingAt: Date | null;

  @Column({ name: 'google_id', type: 'varchar', length: 255, unique: true, nullable: true })
  @Index()
  googleId: string | null;

  @Column({ name: 'google_email', type: 'varchar', length: 255, nullable: true })
  googleEmail: string | null;

  @Column({ name: 'google_binding_at', type: 'timestamptz', nullable: true })
  googleBindingAt: Date | null;

  @Column({ name: 'apple_id', type: 'varchar', length: 255, unique: true, nullable: true })
  @Index()
  appleId: string | null;

  @Column({ name: 'apple_email', type: 'varchar', length: 255, nullable: true })
  appleEmail: string | null;

  @Column({ name: 'apple_binding_at', type: 'timestamptz', nullable: true })
  appleBindingAt: Date | null;

  @Column({ name: 'is_top_manager', type: 'boolean', default: false })
  isTopManager: boolean;

  @Column({ name: 'no_clock_required', type: 'boolean', default: false })
  noClockRequired: boolean;

  @Column({ name: 'monthly_salary', type: 'numeric', precision: 10, scale: 2, nullable: true })
  monthlySalary: string | null;

  @Column({ name: 'deputy_id', type: 'uuid', nullable: true })
  deputyId: string | null;

  @ManyToOne(() => Employee, { nullable: true })
  @JoinColumn({ name: 'deputy_id' })
  deputy: Employee | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
