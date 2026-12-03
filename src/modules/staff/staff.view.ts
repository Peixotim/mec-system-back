import type { Staff } from './staff.entity.js';

export const staffView = ({ id, name, username, role, createdAt }: Staff) => ({
  id,
  name,
  username,
  role,
  createdAt,
});
