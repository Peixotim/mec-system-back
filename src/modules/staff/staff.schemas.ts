import { z } from 'zod';
import { roles } from '../../common/domain/permissions.js';
import { text } from '../../common/validation/fields.js';

const usernameMessage = 'Usuário: de 3 a 30 letras, números ou ponto.';
const passwordMessage = 'A senha precisa de 6 caracteres ou mais.';

export const staffSchema = z.object({
  name: text(2, 80, 'Informe o nome.'),
  username: z
    .string(usernameMessage)
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9.]{3,30}$/, usernameMessage),
  role: z.enum(roles, 'Escolha o papel.'),
  password: z
    .string(passwordMessage)
    .max(100, 'Use no máximo 100 caracteres.')
    .default('')
    .refine((value) => value === '' || value.length >= 6, passwordMessage),
});

export type StaffInput = z.infer<typeof staffSchema>;
