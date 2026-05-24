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
import { Shift } from '../../shifts/entities/shift.entity';
import type { AttendanceStatus } from '../attendance.constants';

@Entity('attendance')
@Unique(['employeeId', 'date'])
export class Attendance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'employee_id', type: 'uuid' })
  @Index()
  employeeId: string;

  @ManyToOne(() => Employee)
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @Column({ name: 'shift_id', type: 'uuid', nullable: true })
  shiftId: string | null;

  @ManyToOne(() => Shift, { nullable: true })
  @JoinColumn({ name: 'shift_id' })
  shift: Shift | null;

  @Column({ type: 'date' })
  @Index()
  date: string;

  @Column({ name: 'clock_in', type: 'timestamptz', nullable: true })
  clockIn: Date | null;

  @Column({ name: 'clock_out', type: 'timestamptz', nullable: true })
  clockOut: Date | null;

  @Column({ name: 'clock_in_lat', type: 'numeric', precision: 10, scale: 7, nullable: true })
  clockInLat: number | null;

  @Column({ name: 'clock_in_lng', type: 'numeric', precision: 10, scale: 7, nullable: true })
  clockInLng: number | null;

  @Column({ name: 'clock_in_method', type: 'varchar', length: 20, nullable: true })
  clockInMethod: string | null;

  @Column({ name: 'clock_in_wifi_ssid', type: 'varchar', length: 100, nullable: true })
  clockInWifiSsid: string | null;

  @Column({ name: 'clock_in_device_hash', type: 'varchar', length: 64, nullable: true })
  @Index()
  clockInDeviceHash: string | null;

  @Column({ name: 'clock_in_device_platform', type: 'varchar', length: 10, nullable: true })
  clockInDevicePlatform: string | null;

  @Column({ name: 'clock_in_device_model', type: 'varchar', length: 120, nullable: true })
  clockInDeviceModel: string | null;

  @Column({ name: 'clock_out_lat', type: 'numeric', precision: 10, scale: 7, nullable: true })
  clockOutLat: number | null;

  @Column({ name: 'clock_out_lng', type: 'numeric', precision: 10, scale: 7, nullable: true })
  clockOutLng: number | null;

  @Column({ name: 'clock_out_method', type: 'varchar', length: 20, nullable: true })
  clockOutMethod: string | null;

  @Column({ name: 'clock_out_wifi_ssid', type: 'varchar', length: 100, nullable: true })
  clockOutWifiSsid: string | null;

  @Column({ name: 'clock_out_device_hash', type: 'varchar', length: 64, nullable: true })
  @Index()
  clockOutDeviceHash: string | null;

  @Column({ name: 'clock_out_device_platform', type: 'varchar', length: 10, nullable: true })
  clockOutDevicePlatform: string | null;

  @Column({ name: 'clock_out_device_model', type: 'varchar', length: 120, nullable: true })
  clockOutDeviceModel: string | null;

  @Column({ name: 'is_remote', default: false })
  isRemote: boolean;

  @Column({ name: 'photo_url', type: 'varchar', length: 500, nullable: true })
  photoUrl: string | null;

  @Column({ name: 'clock_out_photo_url', type: 'varchar', length: 500, nullable: true })
  clockOutPhotoUrl: string | null;

  @Column({ type: 'varchar', length: 30, default: 'normal' })
  status: AttendanceStatus;

  @Column({ type: 'text', nullable: true })
  remark: string | null;

  @Column({ name: 'expected_clock_out', type: 'timestamptz', nullable: true })
  expectedClockOut: Date | null;

  @Column({ name: 'late_minutes', type: 'int', default: 0 })
  lateMinutes: number;

  @Column({ name: 'early_leave_minutes', type: 'int', default: 0 })
  earlyLeaveMinutes: number;

  @Column({ name: 'overtime_hours', type: 'numeric', precision: 5, scale: 2, default: 0 })
  overtimeHours: number;

  @Column({ name: 'meal_allowance', type: 'int', default: 0 })
  mealAllowance: number;

  @Column({ name: 'is_overnight', type: 'boolean', default: false })
  isOvernight: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
