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
import { ServiceEntry } from '../orders/serviceEntry.entity.js';

export const photoKinds = ['before', 'after'] as const;

export type PhotoKind = (typeof photoKinds)[number];

@Entity('photos')
export class Photo {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  entryId: string;

  @ManyToOne(() => ServiceEntry, (entry) => entry.photos, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'entryId' })
  entry: Relation<ServiceEntry>;

  @Column({ type: 'varchar', length: 6 })
  kind: PhotoKind;

  @Column({ type: 'text' })
  fileKey: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
