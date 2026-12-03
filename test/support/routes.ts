// Section 8 of the design, with the access each route must demand.
export const expectedRoutes = [
  'DELETE /api/staff/:id team.manage',
  'GET /api/auth/me authenticated',
  'GET /api/health public',
  'GET /api/staff team.manage',
  'PATCH /api/staff/:id team.manage',
  'POST /api/auth/customer/login public',
  'POST /api/auth/logout public',
  'POST /api/auth/refresh public',
  'POST /api/auth/staff/login public',
  'POST /api/staff team.manage',
];
