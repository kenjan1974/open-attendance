import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

@Entity('holidays')
@Unique(['date', 'type'])
export class Holiday {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'date' })
  @Index()
  date: string;

  @Column({ length: 100 })
  name: string;

  @Column({ length: 30 })
  type: 'national_holiday' | 'company_holiday' | 'makeup_workday';

  @Column({ type: 'smallint' })
  @Index()
  year: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
