import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Generated,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { QuoteItem } from '../quotes/quoteItem.entity.js';
import { Vehicle } from '../vehicles/vehicle.entity.js';
import type { OrderStatus } from './orderStatus.js';
import { ServiceEntry } from './serviceEntry.entity.js';

@Entity('service_orders')
export class ServiceOrder {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int', unique: true })
  @Generated('increment')
  number: number;

  @Index()
  @Column({ type: 'uuid' })
  vehicleId: string;

  @ManyToOne(() => Vehicle, (vehicle) => vehicle.orders, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle: Relation<Vehicle>;

  // Opens the public tracking page, so it must be unguessable.
  @Column({ type: 'uuid', unique: true })
  token: string;

  @Column({ type: 'text' })
  complaint: string;

  @Column({ type: 'int' })
  mileageKm: number;

  @Index()
  @Column({ type: 'varchar', length: 20 })
  status: OrderStatus;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Index()
  @Column({ type: 'timestamptz', nullable: true })
  finishedAt: Date | null;

  // Set when the order goes to the trash; TypeORM then leaves it out of every read.
  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt: Date | null;

  // Counts the item changes, so an approval is only taken for the quote the customer read.
  @Column({ type: 'int', default: 0 })
  quoteRevision: number;

  @Column({ type: 'timestamptz', nullable: true })
  quoteApprovedAt: Date | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  quoteApprovedBy: string | null;

  @OneToMany(() => ServiceEntry, (entry) => entry.order)
  entries: Relation<ServiceEntry[]>;

  @OneToMany(() => QuoteItem, (item) => item.order)
  items: Relation<QuoteItem[]>;
}
