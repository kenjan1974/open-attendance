import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('leave_types')
export class LeaveType {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 30, unique: true, nullable: true })
  code: string | null;

  @Column({ length: 50 })
  name: string;

  @Column({ name: 'max_days', type: 'numeric', precision: 5, scale: 1, nullable: true })
  maxDays: number | null;

  @Column({ name: 'min_unit', type: 'varchar', length: 10, default: 'day' })
  minUnit: 'hour' | 'half_day' | 'day';

  @Column({ name: 'min_unit_value', type: 'numeric', precision: 3, scale: 1, default: 1 })
  minUnitValue: number;

  @Column({ name: 'pay_type', type: 'varchar', length: 10, default: 'full' })
  payType: 'full' | 'half' | 'unpaid';

  @Column({ name: 'is_backend_granted', type: 'boolean', default: false })
  isBackendGranted: boolean;

  @Column({ name: 'is_continuous', type: 'boolean', default: false })
  isContinuous: boolean;

  @Column({ name: 'needs_approval', type: 'boolean', default: true })
  needsApproval: boolean;

  @Column({ name: 'requires_attachment', default: false })
  requiresAttachment: boolean;

  @Column({ name: 'is_paid', default: true })
  isPaid: boolean;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'approval_level', type: 'smallint', default: 1 })
  approvalLevel: number;

  @Column({ name: 'sort_order', type: 'smallint', default: 0 })
  sortOrder: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
