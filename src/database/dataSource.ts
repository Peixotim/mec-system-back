import type { DataSourceOptions } from 'typeorm';
import { LoginAttempt } from '../modules/auth/loginAttempt.entity.js';
import { Session } from '../modules/auth/session.entity.js';
import { Inspection } from '../modules/inspections/inspection.entity.js';
import { InspectionDamage } from '../modules/inspections/inspectionDamage.entity.js';
import { InspectionPhoto } from '../modules/inspections/inspectionPhoto.entity.js';
import { Customer } from '../modules/customers/customer.entity.js';
import { ServiceEntry } from '../modules/orders/serviceEntry.entity.js';
import { ServiceOrder } from '../modules/orders/serviceOrder.entity.js';
import { Photo } from '../modules/photos/photo.entity.js';
import { QuoteItem } from '../modules/quotes/quoteItem.entity.js';
import { Staff } from '../modules/staff/staff.entity.js';
import { Vehicle } from '../modules/vehicles/vehicle.entity.js';
import { Initial1796336426612 } from './migrations/1796336426612-Initial.js';
import { EnableUnaccent1796337000000 } from './migrations/1796337000000-EnableUnaccent.js';
import { Inspections1796352289274 } from './migrations/1796352289274-Inspections.js';
import { OrderTrash1796525000000 } from './migrations/1796525000000-OrderTrash.js';
import { QuoteApproval1797500000000 } from './migrations/1797500000000-QuoteApproval.js';

const entities = [
  Staff,
  Customer,
  Vehicle,
  ServiceOrder,
  ServiceEntry,
  Photo,
  Inspection,
  InspectionDamage,
  InspectionPhoto,
  QuoteItem,
  Session,
  LoginAttempt,
];

export function dataSourceOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities,
    migrations: [
      Initial1796336426612,
      EnableUnaccent1796337000000,
      Inspections1796352289274,
      OrderTrash1796525000000,
      QuoteApproval1797500000000,
    ],
    synchronize: false,
    migrationsRun: true,
    uuidExtension: 'pgcrypto',
  };
}
