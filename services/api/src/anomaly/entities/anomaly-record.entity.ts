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
import type { AnomalySeverity, AnomalyStatus, AnomalyType } from '../anomaly.constants';

@Entity('anomaly_records')
@Index(['employeeId', 'date'])
export class AnomalyRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'employee_id', type: 'uuid' })
  employeeId: string;

  @ManyToOne(() => Employee)
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @Column({ type: 'date' })
  date: string;

  @Column({ name: 'anomaly_type', type: 'varchar', length: 30 })
  @Index()
  anomalyType: AnomalyType;

  @Column({ type: 'varchar', length: 10 })
  severity: AnomalySeverity;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'detected_at', type: 'timestamptz', default: () => 'NOW()' })
  detectedAt: Date;

  @Column({ type: 'varchar', length: 20, default: 'pending' })
  @Index()
  status: AnomalyStatus;

  @Column({ name: 'resolved_by', type: 'uuid', nullable: true })
  resolvedBy: string | null;

  @ManyToOne(() => Employee, { nullable: true })
  @JoinColumn({ name: 'resolved_by' })
  resolver: Employee | null;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;

  @Column({ name: 'resolution_type', type: 'varchar', length: 20, nullable: true })
  resolutionType: string | null;

  @Column({ name: 'resolution_note', type: 'text', nullable: true })
  resolutionNote: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
