import { createFirstOwner } from '../src/modules/staff/firstOwner.js';
import { Staff } from '../src/modules/staff/staff.entity.js';
import {
  createClient,
  createTestApp,
  resetDatabase,
  signInStaff,
  type TestApp,
} from './support/app.js';
import { createStaff, testPassword } from './support/factories.js';

describe('team', () => {
  let test: TestApp;
  const staff = () => test.dataSource.getRepository(Staff);
  const countOwners = () => staff().countBy({ role: 'owner' });
  const login = (user: string, password: string) =>
    createClient(test.app).post('/api/auth/staff/login').send({ user, password });
  const rafa = { name: 'Rafa', username: 'rafa', role: 'mechanic', password: 'segredo1' };

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  it('creates an access that can sign in and never returns the hash', async () => {
    const owner = await signInStaff(test.app, 'owner');
    const created = await owner.post('/api/staff').send(rafa).expect(201);
    expect(Object.keys(created.body as object).sort()).toEqual([
      'createdAt',
      'id',
      'name',
      'role',
      'username',
    ]);
    const list = await owner.get('/api/staff').expect(200);
    expect(list.body).toHaveLength(2);
    expect(list.text).not.toMatch(/passwordHash|argon2/);
    await login('rafa', 'segredo1').expect(200);
  });

  it('refuses a repeated user and a new access without password', async () => {
    const owner = await signInStaff(test.app, 'owner');
    await owner.post('/api/staff').send(rafa).expect(201);
    const repeated = await owner.post('/api/staff').send(rafa).expect(409);
    expect(repeated.body).toEqual({ error: 'Já existe um acesso com este usuário.' });
    const bare = await owner
      .post('/api/staff')
      .send({ ...rafa, username: 'outro', password: '' })
      .expect(400);
    expect(bare.body).toEqual({ error: 'Crie uma senha de 6 caracteres ou mais.' });
    const renamed = await owner
      .patch(`/api/staff/${owner.id}`)
      .send({ name: 'Dono', username: 'rafa', role: 'owner' })
      .expect(409);
    expect(renamed.body).toEqual({ error: 'Já existe um acesso com este usuário.' });
  });

  it('revokes every session on password change', async () => {
    const owner = await signInStaff(test.app, 'owner');
    const mechanic = await signInStaff(test.app, 'mechanic');
    const change = { name: 'Rafa', username: 'rafa', role: 'mechanic', password: 'outra123' };
    await owner.patch(`/api/staff/${mechanic.id}`).send(change).expect(200);
    await mechanic.get('/api/auth/me').expect(401);
    await login('rafa', 'outra123').expect(200);
  });

  it('keeps the password and the sessions when it comes empty', async () => {
    const owner = await signInStaff(test.app, 'owner');
    const mechanic = await signInStaff(test.app, 'mechanic');
    const change = { name: 'Rafa', username: 'rafa', role: 'mechanic', password: '' };
    await owner.patch(`/api/staff/${mechanic.id}`).send(change).expect(200);
    await mechanic.get('/api/auth/me').expect(200);
    await login('rafa', testPassword).expect(200);
  });

  it('revokes every session on removal', async () => {
    const owner = await signInStaff(test.app, 'owner');
    const mechanic = await signInStaff(test.app, 'mechanic');
    await owner.delete(`/api/staff/${mechanic.id}`).expect(204);
    await mechanic.get('/api/auth/me').expect(401);
    const gone = await owner.delete(`/api/staff/${mechanic.id}`).expect(404);
    expect(gone.body).toEqual({ error: 'Acesso não encontrado.' });
  });

  it('refuses self removal and losing the last owner', async () => {
    const owner = await signInStaff(test.app, 'owner');
    const self = await owner.delete(`/api/staff/${owner.id}`).expect(409);
    expect(self.body).toEqual({ error: 'Você não pode remover o próprio acesso.' });
    const demoted = await owner
      .patch(`/api/staff/${owner.id}`)
      .send({ name: 'Dono', username: 'dono', role: 'mechanic' })
      .expect(409);
    expect(demoted.body).toEqual({ error: 'A oficina precisa de pelo menos um dono.' });
  });

  it.each(['demote', 'remove'])('keeps one owner when two owners %s each other', async (action) => {
    const a = await signInStaff(test.app, 'owner');
    const b = await signInStaff(test.app, 'owner');
    const asMechanic = (name: string) => ({ name, username: name, role: 'mechanic' });
    const act = (actor: typeof a, target: string, name: string) =>
      action === 'remove'
        ? actor.delete(`/api/staff/${target}`)
        : actor.patch(`/api/staff/${target}`).send(asMechanic(name));
    const answers = await Promise.all([act(a, b.id, 'bia'), act(b, a.id, 'ana')]);
    expect(await countOwners()).toBe(1);
    expect(answers.filter((answer) => answer.status < 300)).toHaveLength(1);
  });

  it('creates the first owner only when the team is empty', async () => {
    const input = { name: 'Dono', username: 'dono', password: 'segredo1' };
    expect(await createFirstOwner(test.dataSource, input)).toBe('created');
    expect(await createFirstOwner(test.dataSource, { ...input, username: 'outro' })).toBe(
      'skipped',
    );
    expect(await countOwners()).toBe(1);
    await login('dono', 'segredo1').expect(200);
  });

  it('creates a single owner when the command runs twice at once', async () => {
    const input = { name: 'Dono', username: 'dono', password: 'segredo1' };
    const results = await Promise.all([
      createFirstOwner(test.dataSource, input),
      createFirstOwner(test.dataSource, { ...input, username: 'outro' }),
    ]);
    expect(results.sort()).toEqual(['created', 'skipped']);
  });

  it.each([{ password: '' }, { password: '123' }, { username: 'a b' }])(
    'refuses a first owner with %j',
    async (change) => {
      const input = { name: 'Dono', username: 'dono', password: 'segredo1', ...change };
      await expect(createFirstOwner(test.dataSource, input)).rejects.toThrow();
      expect(await staff().count()).toBe(0);
      await createStaff(test.dataSource);
    },
  );

  describe('on start', () => {
    const configure = (password: string) => {
      vi.stubEnv('OWNER_NAME', 'Dono');
      vi.stubEnv('OWNER_USERNAME', 'dono');
      vi.stubEnv('OWNER_PASSWORD', password);
    };
    const restart = async () => (await createTestApp()).close();
    afterEach(() => vi.unstubAllEnvs());

    it('creates the owner from the variables when the team is empty', async () => {
      configure('segredo1');
      await restart();
      expect(await countOwners()).toBe(1);
      await login('dono', 'segredo1').expect(200);
    });

    it('leaves an existing team alone, even with the password erased', async () => {
      await createStaff(test.dataSource, 'mechanic');
      configure('');
      await restart();
      expect(await staff().count()).toBe(1);
    });

    it('starts with nobody when no variables are set', async () => {
      await restart();
      expect(await staff().count()).toBe(0);
    });

    it('refuses to start with a weak password', async () => {
      configure('123');
      await expect(createTestApp()).rejects.toThrow('A senha precisa');
      expect(await staff().count()).toBe(0);
    });
  });
});
