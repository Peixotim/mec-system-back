import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AccessModule } from './common/access/access.module.js';
import { SessionMiddleware } from './common/access/session.middleware.js';
import { CryptoModule } from './common/crypto/crypto.module.js';
import { EnvModule } from './config/env.module.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { ClientModule } from './modules/client/client.module.js';
import { CustomersModule } from './modules/customers/customers.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { InspectionsModule } from './modules/inspections/inspections.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { PhotosModule } from './modules/photos/photos.module.js';
import { QuotesModule } from './modules/quotes/quotes.module.js';
import { StaffModule } from './modules/staff/staff.module.js';
import { VehiclesModule } from './modules/vehicles/vehicles.module.js';
import { StorageModule } from './storage/storage.module.js';

@Module({
  imports: [
    EnvModule,
    DatabaseModule,
    StorageModule,
    CryptoModule,
    AccessModule,
    AuthModule,
    StaffModule,
    CustomersModule,
    VehiclesModule,
    OrdersModule,
    QuotesModule,
    PhotosModule,
    InspectionsModule,
    DashboardModule,
    ClientModule,
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(SessionMiddleware).forRoutes('{*path}');
  }
}
