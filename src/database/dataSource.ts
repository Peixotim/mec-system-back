import type { DataSourceOptions } from 'typeorm';
import { LoginAttempt } from '../modules/auth/loginAttempt.entity.js';
import { Session } from '../modules/auth/session.entity.js';
import { Customer } from '../modules/customers/customer.entity.js';
import { ServiceEntry } from '../modules/orders/serviceEntry.entity.js';
import { ServiceOrder } from '../modules/orders/serviceOrder.entity.js';
import { Photo } from '../modules/photos/photo.entity.js';
import { QuoteItem } from '../modules/quotes/quoteItem.entity.js';
import { Staff } from '../modules/staff/staff.entity.js';
import { Vehicle } from '../modules/vehicles/vehicle.entity.js';
import { Initial1796336426612 } from './migrations/1796336426612-Initial.js';
import { EnableUnaccent1796337000000 } from './migrations/1796337000000-EnableUnaccent.js';

const entities = [
  Staff,
  Customer,
  Vehicle,
  ServiceOrder,
  ServiceEntry,
  Photo,
  QuoteItem,
  Session,
  LoginAttempt,
];

export function dataSourceOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities,
    migrations: [Initial1796336426612, EnableUnaccent1796337000000],
    synchronize: false,
    migrationsRun: true,
    uuidExtension: 'pgcrypto',
  };
}
