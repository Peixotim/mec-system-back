import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Photo } from '../photos/photo.entity.js';
import { ServiceOrder } from './serviceOrder.entity.js';

@Entity('service_entries')
export class ServiceEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  orderId: string;

  @ManyToOne(() => ServiceOrder, (order) => order.entries, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order: Relation<ServiceOrder>;

  @Column({ type: 'varchar', length: 80 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @OneToMany(() => Photo, (photo) => photo.entry)
  photos: Relation<Photo[]>;
}
