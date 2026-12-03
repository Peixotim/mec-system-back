import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { LoginAttempt } from '../src/modules/auth/loginAttempt.entity.js';
import { Session } from '../src/modules/auth/session.entity.js';
import {
  cookieValue,
  createClient,
  createTestApp,
  resetDatabase,
  responseCookies,
  type TestApp,
} from './support/app.js';
import { createCustomer, createStaff, testAccessCode, testPassword } from './support/factories.js';

describe('authentication', () => {
  let test: TestApp;
  const anonymous = () => createClient(test.app);
  const login = (user: string, password: string) =>
    anonymous().post('/api/auth/staff/login').send({ user, password });
  const sessions = () => test.dataSource.getRepository(Session);
  const refresh = (token: string) =>
    createClient(test.app, [`refreshToken=${token}`]).post('/api/auth/refresh');
  const me = (token: string) =>
    createClient(test.app, [`accessToken=${token}`]).get('/api/auth/me');

  async function signedIn() {
    await createStaff(test.dataSource, 'owner', { username: 'dono' });
    const response = await login('dono', testPassword).expect(200);
    return {
      access: cookieValue(response, 'accessToken')!,
      refresh: cookieValue(response, 'refreshToken')!,
    };
  }

  beforeAll(async () => {
    test = await createTestApp();
  });
  beforeEach(() => resetDatabase(test.dataSource));
  afterAll(() => test.close());

  it('signs staff in, ignoring case and spaces in the user', async () => {
    await createStaff(test.dataSource, 'owner', { username: 'dono', name: 'Dono' });
    const response = await login(' DONO ', testPassword).expect(200);
    expect(response.body).toMatchObject({ kind: 'staff', username: 'dono', role: 'owner' });
    expect(response.body).toHaveProperty('permissions', expect.arrayContaining(['team.manage']));
    expect(response.text).not.toContain('passwordHash');
    const [access, renewal] = responseCookies(response);
    expect(access).toMatch(
      /^accessToken=.+; Max-Age=900; Path=\/api;.*HttpOnly; Secure; SameSite=Lax$/,
    );
    expect(renewal).toMatch(/^refreshToken=.+; Path=\/api\/auth;.*HttpOnly; Secure; SameSite=Lax$/);
    expect(renewal).toContain('Max-Age=604800');
  });

  it('gives the same answer to an unknown user and a wrong password', async () => {
    await createStaff(test.dataSource, 'owner', { username: 'dono' });
    const unknown = await login('ninguem', testPassword).expect(401);
    const wrong = await login('dono', 'errada1').expect(401);
    expect(unknown.body).toEqual({ error: 'Usuário ou senha não conferem.' });
    expect(wrong.body).toEqual(unknown.body);
    expect(responseCookies(wrong)).toEqual([]);
  });

  it.each([{}, { user: 5, password: 'x' }, { user: 'dono', password: 'x'.repeat(101) }])(
    'refuses the malformed login %j',
    async (body) => {
      const response = await anonymous().post('/api/auth/staff/login').send(body).expect(400);
      expect(response.body).toEqual({ error: 'Usuário ou senha não conferem.' });
    },
  );

  it('signs a customer in with a formatted phone', async () => {
    await createCustomer(test.dataSource, { phone: '31988887777', name: 'Marina' });
    const response = await anonymous()
      .post('/api/auth/customer/login')
      .send({ phone: '(31) 98888-7777', accessCode: testAccessCode })
      .expect(200);
    expect(response.body).toMatchObject({ kind: 'customer', name: 'Marina' });
    expect(responseCookies(response)[1]).toContain('Max-Age=2592000');
  });

  it.each([
    ['31988887777', '000000'],
    ['31900000000', testAccessCode],
    ['123', testAccessCode],
  ])('refuses the customer %s with %s', async (phone, accessCode) => {
    await createCustomer(test.dataSource, { phone: '31988887777' });
    const response = await anonymous()
      .post('/api/auth/customer/login')
      .send({ phone, accessCode })
      .expect(401);
    expect(response.body).toEqual({ error: 'Celular ou código não conferem.' });
  });

  it('blocks the sixth try for 15 minutes, even with the right password', async () => {
    await createStaff(test.dataSource, 'owner', { username: 'dono' });
    for (let attempt = 0; attempt < 5; attempt++) await login('dono', 'errada1').expect(401);
    const blocked = await login('dono', testPassword).expect(429);
    expect(blocked.body).toEqual({ error: 'Muitas tentativas. Aguarde 15 minutos.' });
    await test.dataSource.query(
      `UPDATE login_attempts SET "windowStartedAt" = now() - interval '16 minutes'`,
    );
    await login('dono', testPassword).expect(200);
  });

  it('checks at most five of twenty parallel wrong tries', async () => {
    await createStaff(test.dataSource, 'owner', { username: 'dono' });
    const answers = await Promise.all(Array.from({ length: 20 }, () => login('dono', 'errada1')));
    expect(answers.filter((answer) => answer.status === 401)).toHaveLength(5);
    expect(answers.filter((answer) => answer.status === 429)).toHaveLength(15);
  });

  it('clears the count after a success', async () => {
    await createStaff(test.dataSource, 'owner', { username: 'dono' });
    for (let attempt = 0; attempt < 4; attempt++) await login('dono', 'errada1').expect(401);
    await login('dono', testPassword).expect(200);
    for (let attempt = 0; attempt < 5; attempt++) await login('dono', 'errada1').expect(401);
  });

  it('limits the tries coming from one address, whatever the account', async () => {
    await login('um', 'errada1').expect(401);
    await test.dataSource
      .getRepository(LoginAttempt)
      .createQueryBuilder()
      .update()
      .set({ count: 100 })
      .where(`key LIKE 'ip:%'`)
      .execute();
    await login('outro', 'errada1').expect(429);
  });

  it('answers me to a session and 401 without one', async () => {
    const tokens = await signedIn();
    await me(tokens.access).expect(200);
    const response = await anonymous().get('/api/auth/me').expect(401);
    expect(response.body).toEqual({ error: 'Entre para continuar.' });
  });

  it('stores only a hash of the refresh token', async () => {
    const tokens = await signedIn();
    const [session] = await sessions().find();
    expect(tokens.refresh).not.toContain(session.tokenHash);
    expect(session.tokenHash).toHaveLength(64);
  });

  it('rotates the refresh token', async () => {
    const tokens = await signedIn();
    const response = await refresh(tokens.refresh).expect(200);
    expect(response.body).toMatchObject({ kind: 'staff', username: 'dono' });
    const renewed = cookieValue(response, 'refreshToken')!;
    expect(renewed).not.toBe(tokens.refresh);
    await refresh(renewed).expect(200);
  });

  it('accepts the previous token for 30 seconds without rotating again', async () => {
    const tokens = await signedIn();
    await refresh(tokens.refresh).expect(200);
    const response = await refresh(tokens.refresh).expect(200);
    expect(cookieValue(response, 'accessToken')).toBeDefined();
    expect(cookieValue(response, 'refreshToken')).toBeUndefined();
  });

  it('revokes the session when an old token comes back later', async () => {
    const tokens = await signedIn();
    const renewed = cookieValue(await refresh(tokens.refresh).expect(200), 'refreshToken')!;
    await test.dataSource.query(`UPDATE sessions SET "rotatedAt" = now() - interval '31 seconds'`);
    const response = await refresh(tokens.refresh).expect(401);
    expect(response.body).toEqual({ error: 'Sua sessão expirou. Entre de novo.' });
    expect(cookieValue(response, 'accessToken')).toBe('');
    await refresh(renewed).expect(401);
    await me(tokens.access).expect(401);
  });

  it('survives two parallel refreshes', async () => {
    const tokens = await signedIn();
    const answers = await Promise.all([refresh(tokens.refresh), refresh(tokens.refresh)]);
    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
  });

  it.each(['', 'rubbish', 'a.b', `0b8f6a4e-3c2d-4f1a-9b7e-5d6c8a9f0e1b.secret`])(
    'refuses the refresh token %j',
    async (token) => {
      await refresh(token).expect(401);
    },
  );

  it('stops the access token after logout', async () => {
    const tokens = await signedIn();
    const client = createClient(test.app, [`accessToken=${tokens.access}`]);
    await client.post('/api/auth/logout').expect(204);
    await me(tokens.access).expect(401);
    await refresh(tokens.refresh).expect(401);
  });

  it('logs out with only the refresh cookie', async () => {
    const tokens = await signedIn();
    await createClient(test.app, [`refreshToken=${tokens.refresh}`])
      .post('/api/auth/logout')
      .expect(204);
    await refresh(tokens.refresh).expect(401);
  });

  it('does not let a forged refresh token log someone else out', async () => {
    const tokens = await signedIn();
    const [id] = tokens.refresh.split('.');
    await createClient(test.app, [`refreshToken=${id}.forged`])
      .post('/api/auth/logout')
      .expect(204);
    await me(tokens.access).expect(200);
  });

  it('rejects an expired session', async () => {
    const tokens = await signedIn();
    await test.dataSource.query(`UPDATE sessions SET "expiresAt" = now() - interval '1 second'`);
    await me(tokens.access).expect(401);
    await refresh(tokens.refresh).expect(401);
  });

  it('rejects a token signed with another secret or not signed at all', async () => {
    await signedIn();
    const [session] = await sessions().find();
    const forged = new JwtService().sign({ sid: session.id }, { secret: 'z'.repeat(40) });
    await me(forged).expect(401);
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    await me(`${encode({ alg: 'none' })}.${encode({ sid: session.id })}.`).expect(401);
    await request(test.app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${forged}`)
      .expect(401);
  });
});
