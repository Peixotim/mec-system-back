import { customerLoginSchema, staffLoginSchema } from '../modules/auth/auth.schemas.js';
import { customerSchema, customerUpdateSchema } from '../modules/customers/customers.schemas.js';
import { entrySchema, orderSchema, statusChangeSchema } from '../modules/orders/orders.schemas.js';
import {
  acceptSchema,
  checklistSchema,
  damageSchema,
  deliverySchema,
} from '../modules/inspections/inspections.schemas.js';
import { approvalSchema, itemSchema } from '../modules/quotes/quotes.schemas.js';
import { staffSchema } from '../modules/staff/staff.schemas.js';
import { newVehicleSchema, vehicleSchema } from '../modules/vehicles/vehicles.schemas.js';
import { examples } from './examples.js';

describe('swagger examples', () => {
  const schemas = {
    'AuthController.staffLogin': [staffLoginSchema],
    'AuthController.customerLogin': [customerLoginSchema],
    'StaffController.create': [staffSchema],
    'StaffController.update': [staffSchema],
    'CustomersController.create': [customerSchema],
    'CustomersController.update': [customerUpdateSchema],
    'VehiclesController.create': [newVehicleSchema],
    'VehiclesController.update': [vehicleSchema],
    'OrdersController.open': [orderSchema, customerSchema, vehicleSchema],
    'OrdersController.setStatus': [statusChangeSchema],
    'InspectionsController.save': [checklistSchema],
    'InspectionsController.addDamage': [damageSchema],
    'InspectionsController.saveDelivery': [deliverySchema],
    'MyInspectionController.confirm': [acceptSchema],
    'TrackInspectionController.confirm': [acceptSchema],
    'MeController.approveQuote': [approvalSchema],
    'TrackController.approveQuote': [approvalSchema],
    'EntriesController.add': [entrySchema],
    'QuotesController.add': [itemSchema],
  };

  it('has an example for each body and no other', () => {
    expect(Object.keys(examples).sort()).toEqual(Object.keys(schemas).sort());
  });

  it.each(Object.entries(schemas))('the example of %s is accepted', (operation, accepting) => {
    for (const schema of accepting) {
      expect(schema.safeParse(examples[operation]).error).toBeUndefined();
    }
  });
});
