import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { ServiceOrder } from '../orders/serviceOrder.entity.js';
import type { ChecklistItems, Delivery, FuelLevel, WarningLight } from './inspection.types.js';
import { InspectionDamage } from './inspectionDamage.entity.js';
import { InspectionPhoto } from './inspectionPhoto.entity.js';

// How the car arrived, and how it left.
@Entity('inspections')
export class Inspection {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', unique: true })
  orderId: string;

  @OneToOne(() => ServiceOrder, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order: Relation<ServiceOrder>;

  @Column({ type: 'varchar', length: 13 })
  fuelLevel: FuelLevel;

  @Column({ type: 'jsonb' })
  items: ChecklistItems;

  @Column({ type: 'jsonb' })
  warningLights: WarningLight[];

  @Column({ type: 'text' })
  belongings: string;

  @Column({ type: 'text' })
  notes: string;

  // Grows with every change, so nobody accepts a version they did not see.
  @Column({ type: 'int' })
  revision: number;

  @Column({ type: 'timestamptz', nullable: true })
  acceptedAt: Date | null;

  @Column({ type: 'varchar', length: 9, nullable: true })
  acceptedBy: 'signature' | 'link' | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  signerName: string | null;

  @Column({ type: 'text', nullable: true })
  signatureKey: string | null;

  @Column({ type: 'jsonb', nullable: true })
  delivery: Delivery | null;

  @Column({ type: 'timestamptz', nullable: true })
  deliveredAt: Date | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  receiverName: string | null;

  @Column({ type: 'text', nullable: true })
  receiverSignatureKey: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @OneToMany(() => InspectionDamage, (damage) => damage.inspection)
  damages: Relation<InspectionDamage[]>;

  @OneToMany(() => InspectionPhoto, (photo) => photo.inspection)
  photos: Relation<InspectionPhoto[]>;
}
