import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Department } from '../../departments/entities/department.entity';

@Entity('company_settings')
export class CompanySettings {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'company_name', type: 'varchar', length: 200 })
  companyName: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  address: string | null;

  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true })
  lat: number | null;

  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true })
  lng: number | null;

  @Column({ name: 'geo_fence_radius', type: 'int', default: 100, nullable: true })
  geoFenceRadius: number | null;

  @Column({ name: 'wifi_ssid', type: 'varchar', length: 100, nullable: true })
  wifiSsid: string | null;

  @Column({ name: 'clock_ip_allowlist', type: 'text', nullable: true })
  clockIpAllowlist: string | null;

  @Column({ name: 'overtime_rules_json', type: 'jsonb', nullable: true })
  overtimeRulesJson: Record<string, unknown> | null;

  @Column({ name: 'line_channel_id', type: 'varchar', length: 100, nullable: true })
  lineChannelId: string | null;

  @Column({ name: 'line_channel_secret', type: 'varchar', length: 200, nullable: true })
  lineChannelSecret: string | null;

  @Column({ name: 'hr_department_id', type: 'uuid', nullable: true })
  hrDepartmentId: string | null;

  @ManyToOne(() => Department, { nullable: true })
  @JoinColumn({ name: 'hr_department_id' })
  hrDepartment: Department | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
