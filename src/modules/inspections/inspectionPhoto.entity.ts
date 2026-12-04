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
import { InspectionDamage } from './inspectionDamage.entity.js';
import type { PhotoView, Stage } from './inspection.types.js';

@Entity('inspection_photos')
export class InspectionPhoto {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  inspectionId: string;

  @ManyToOne(() => Inspection, (inspection) => inspection.photos, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'inspectionId' })
  inspection: Relation<Inspection>;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  damageId: string | null;

  @ManyToOne(() => InspectionDamage, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'damageId' })
  damage: Relation<InspectionDamage> | null;

  @Column({ type: 'varchar', length: 8 })
  stage: Stage;

  @Column({ type: 'varchar', length: 9 })
  view: PhotoView;

  @Column({ type: 'text' })
  fileKey: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
