import type { Vehicle } from './vehicle.entity.js';
import { vehicleStatus } from './vehicleStatus.js';

export const vehicleIdentity = ({ id, plate, brand, model, year }: Vehicle) => ({
  id,
  plate,
  brand,
  model,
  year,
});

// Needs the orders of the vehicle loaded.
export const vehicleView = (vehicle: Vehicle) => ({
  ...vehicleIdentity(vehicle),
  status: vehicleStatus(vehicle.orders.map((order) => order.status)),
});

// Needs the orders and the owner of the vehicle loaded.
export const ownedVehicleView = (vehicle: Vehicle) => ({
  ...vehicleView(vehicle),
  owner: { id: vehicle.customer.id, name: vehicle.customer.name },
});

export const vehicleDetail = (vehicle: Vehicle) => ({
  ...ownedVehicleView(vehicle),
  owner: { id: vehicle.customer.id, name: vehicle.customer.name, phone: vehicle.customer.phone },
});
