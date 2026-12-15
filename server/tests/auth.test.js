process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_123456';

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: '7.0.14' },
  });
  await mongoose.connect(mongoServer.getUri(), {
    driverInfo: { name: 'TaskFlow', version: '1.0.0' },
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  const collections = await mongoose.connection.db.collections();
  for (const collection of collections) {
    await collection.deleteMany({});
  }
});

describe('Auth & Security API (/api/v1/auth)', () => {
  test('registers a new user, sets HttpOnly JWT cookie and XSRF-TOKEN cookie', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Alice Dev', email: 'alice@example.com', password: 'Password123!' });

    expect(res.statusCode).toBe(201);
    expect(res.body.user.email).toBe('alice@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.csrfToken).toBeDefined();

    const cookies = res.headers['set-cookie'];
    expect(cookies.some((c) => c.startsWith('accessToken=') && c.includes('HttpOnly'))).toBe(true);
    expect(cookies.some((c) => c.startsWith('XSRF-TOKEN='))).toBe(true);
  });

  test('rejects duplicate email registration with 409', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Alice', email: 'alice@example.com', password: 'Password123!' });

    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Alice 2', email: 'alice@example.com', password: 'Password123!' });

    expect(res.statusCode).toBe(409);
  });

  test('rejects invalid login credentials with 401', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Bob', email: 'bob@example.com', password: 'Password123!' });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'bob@example.com', password: 'WrongPassword!' });

    expect(res.statusCode).toBe(401);
  });

  test('protects /auth/me when unauthenticated and allows authenticated agent', async () => {
    const unauthRes = await request(app).get('/api/v1/auth/me');
    expect(unauthRes.statusCode).toBe(401);

    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/register')
      .send({ name: 'Charlie', email: 'charlie@example.com', password: 'Password123!' });

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.user.email).toBe('charlie@example.com');
  });

  test('enforces CSRF header on state-changing protected routes', async () => {
    const agent = request.agent(app);
    const reg = await agent
      .post('/api/v1/auth/register')
      .send({ name: 'Dana', email: 'dana@example.com', password: 'Password123!' });

    // Missing X-CSRF-Token header -> 403
    const failRes = await agent.patch('/api/v1/auth/me').send({ name: 'Dana Updated' });
    expect(failRes.statusCode).toBe(403);

    // Valid X-CSRF-Token header -> 200
    const okRes = await agent
      .patch('/api/v1/auth/me')
      .set('X-CSRF-Token', reg.body.csrfToken)
      .send({ name: 'Dana Updated' });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.user.name).toBe('Dana Updated');
  });

  test('enforces requireRole("admin") guard', async () => {
    const memberAgent = request.agent(app);
    await memberAgent
      .post('/api/v1/auth/register')
      .send({ name: 'Member', email: 'member@example.com', password: 'Password123!', role: 'member' });

    const forbidden = await memberAgent.get('/api/v1/auth/admin-check');
    expect(forbidden.statusCode).toBe(403);

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/register')
      .send({ name: 'Admin', email: 'admin@example.com', password: 'Password123!', role: 'admin' });

    const allowed = await adminAgent.get('/api/v1/auth/admin-check');
    expect(allowed.statusCode).toBe(200);
  });

  test('clears auth cookie on logout', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/register')
      .send({ name: 'Eve', email: 'eve@example.com', password: 'Password123!' });

    const logoutRes = await agent.post('/api/v1/auth/logout');
    expect(logoutRes.statusCode).toBe(200);

    const afterLogout = await agent.get('/api/v1/auth/me');
    expect(afterLogout.statusCode).toBe(401);
  });
});