import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Employee } from '../../employees/entities/employee.entity';

@Entity('notification_log')
export class NotificationLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'employee_id', type: 'uuid' })
  @Index()
  employeeId: string;

  @ManyToOne(() => Employee)
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @Column({ type: 'varchar', length: 10 })
  channel: 'line' | 'fcm' | 'email';

  @Column({ name: 'message_type', type: 'varchar', length: 50 })
  messageType: string;

  @Column({ name: 'content_summary', type: 'varchar', length: 500, nullable: true })
  contentSummary: string | null;

  @Column({ name: 'reference_type', type: 'varchar', length: 30, nullable: true })
  referenceType: string | null;

  @Column({ name: 'reference_id', type: 'uuid', nullable: true })
  referenceId: string | null;

  @Column({ name: 'is_read', type: 'boolean', default: false })
  isRead: boolean;

  @Column({ name: 'is_override', type: 'boolean', default: false })
  isOverride: boolean;

  @Column({ name: 'override_target', type: 'varchar', length: 100, nullable: true })
  overrideTarget: string | null;

  @Column({ name: 'sent_at', type: 'timestamptz', default: () => 'NOW()' })
  @Index()
  sentAt: Date;

  @Column({ name: 'delivery_status', type: 'varchar', length: 10, default: 'sent' })
  @Index()
  deliveryStatus: string;

  @Column({ name: 'retry_count', type: 'smallint', default: 0 })
  retryCount: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
