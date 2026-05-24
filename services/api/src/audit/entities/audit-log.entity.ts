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

@Entity('audit_log')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'operator_id', type: 'uuid', nullable: true })
  @Index()
  operatorId: string | null;

  @ManyToOne(() => Employee, { nullable: true })
  @JoinColumn({ name: 'operator_id' })
  operator: Employee | null;

  @Column({ type: 'varchar', length: 50 })
  action: string;

  @Column({ name: 'target_table', type: 'varchar', length: 50 })
  targetTable: string;

  @Column({ name: 'target_id', type: 'uuid', nullable: true })
  targetId: string | null;

  @Column({ name: 'old_value_json', type: 'jsonb', nullable: true })
  oldValueJson: Record<string, unknown> | null;

  @Column({ name: 'new_value_json', type: 'jsonb', nullable: true })
  newValueJson: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  @Index()
  createdAt: Date;
}
