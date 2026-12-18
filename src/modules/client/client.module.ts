import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Customer } from '../customers/customer.entity.js';
import { ServiceOrder } from '../orders/serviceOrder.entity.js';
import { InspectionsModule } from '../inspections/inspections.module.js';
import { PhotosModule } from '../photos/photos.module.js';
import { QuotesModule } from '../quotes/quotes.module.js';
import { ClientService } from './client.service.js';
import { MeController } from './me.controller.js';
import { MyInspectionController } from './myInspection.controller.js';
import { TrackController } from './track.controller.js';
import { TrackInspectionController } from './trackInspection.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Customer, ServiceOrder]),
    PhotosModule,
    InspectionsModule,
    QuotesModule,
  ],
  controllers: [MeController, TrackController, MyInspectionController, TrackInspectionController],
  providers: [ClientService],
  exports: [ClientService],
})
export class ClientModule {}
