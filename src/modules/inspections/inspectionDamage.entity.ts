import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Inspection } from './inspection.entity.js';
import type { CarPart, DamageKind, Stage } from './inspection.types.js';

@Entity('inspection_damages')
export class InspectionDamage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  inspectionId: string;

  @ManyToOne(() => Inspection, (inspection) => inspection.damages, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'inspectionId' })
  inspection: Relation<Inspection>;

  @Column({ type: 'varchar', length: 8 })
  stage: Stage;

  @Column({ type: 'varchar', length: 20 })
  part: CarPart;

  @Column({ type: 'varchar', length: 7 })
  kind: DamageKind;

  @Column({ type: 'varchar', length: 300 })
  note: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
