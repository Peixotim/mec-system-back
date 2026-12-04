import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Customer } from '../customers/customer.entity.js';
import { ServiceOrder } from '../orders/serviceOrder.entity.js';
import { PhotosModule } from '../photos/photos.module.js';
import { ClientService } from './client.service.js';
import { MeController } from './me.controller.js';
import { TrackController } from './track.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([Customer, ServiceOrder]), PhotosModule],
  controllers: [MeController, TrackController],
  providers: [ClientService],
  exports: [ClientService],
})
export class ClientModule {}
