import { vehicleIdentity, vehicleView } from '../vehicles/vehicles.view.js';
import type { Customer } from './customer.entity.js';

const profile = ({ id, name, phone, createdAt }: Customer) => ({ id, name, phone, createdAt });

export const customerSummary = (customer: Customer) => ({
  ...profile(customer),
  plates: customer.vehicles.map((vehicle) => vehicle.plate),
  vehicles: customer.vehicles.map(vehicleIdentity),
});

// Needs the vehicles and their orders loaded. The code is only passed for who may see it.
export const customerDetail = (customer: Customer, accessCode?: string) => ({
  ...profile(customer),
  ...(accessCode === undefined ? {} : { accessCode }),
  vehicles: customer.vehicles.map(vehicleView),
});
