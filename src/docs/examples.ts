const customer = { name: 'Marina Souza', phone: '(31) 98888-7777', accessCode: '' };
const car = { plate: 'ABC1D23', brand: 'Honda', model: 'Civic', year: '2019' };
const member = {
  name: 'João Lima',
  username: 'joao.lima',
  role: 'mechanic',
  password: 'troque123',
};
const someId = '00000000-0000-4000-8000-000000000000';

const checkedItems = {
  spareTire: 'present',
  jack: 'present',
  wheelWrench: 'present',
  warningTriangle: 'present',
  floorMats: 'present',
  radio: 'present',
  antenna: 'present',
  hubcaps: 'present',
  documents: 'present',
  spareKey: 'missing',
};
const checked = { fuelLevel: 'half', items: checkedItems, notes: '' };
const acceptance = { name: 'Marina Souza', revision: 1 };
const approval = { name: 'Marina Souza', revision: 1 };

// Filled into the documentation page, so a route can be tried right away.
export const examples: Record<string, object> = {
  'AuthController.staffLogin': { user: 'joao.lima', password: 'troque123' },
  'AuthController.customerLogin': { phone: '(31) 98888-7777', accessCode: '246810' },
  'StaffController.create': member,
  'StaffController.update': { ...member, password: '' },
  'CustomersController.create': customer,
  'CustomersController.update': { name: customer.name, phone: customer.phone },
  'VehiclesController.create': { ...car, customerId: someId },
  'VehiclesController.update': car,
  'OrdersController.open': {
    ...customer,
    ...car,
    complaint: 'Barulho no freio dianteiro',
    mileageKm: '45000',
  },
  'OrdersController.setStatus': { from: 'open', to: 'awaitingApproval' },
  'InspectionsController.save': {
    ...checked,
    mileageKm: '45000',
    warningLights: ['engine'],
    belongings: 'Cadeirinha no banco de trás',
  },
  'InspectionsController.addDamage': {
    part: 'frontBumper',
    kind: 'scratch',
    note: 'Canto direito',
  },
  'InspectionsController.saveDelivery': { ...checked, mileageKm: '45120' },
  'MyInspectionController.confirm': acceptance,
  'TrackInspectionController.confirm': acceptance,
  'MeController.approveQuote': approval,
  'TrackController.approveQuote': approval,
  'EntriesController.add': { title: 'Troca de pastilhas', description: 'Dianteiras' },
  'QuotesController.add': {
    description: 'Jogo de pastilhas',
    kind: 'part',
    quantity: '1',
    unitPrice: '180,00',
    unitCost: '110,00',
  },
};
