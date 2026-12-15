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

const registerAgent = async (name, email) => {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/v1/auth/register')
    .send({ name, email, password: 'Password123!' });
  return { agent, csrf: res.body.csrfToken, user: res.body.user };
};

describe('Projects, Tasks, Comments & Dashboard APIs', () => {
  test('full project -> task -> assignment -> comment -> dashboard lifecycle', async () => {
    const owner = await registerAgent('Owner User', 'owner@taskflow.dev');
    const teammate = await registerAgent('Teammate User', 'team@taskflow.dev');

    // 1. Create Project
    const projRes = await owner.agent
      .post('/api/v1/projects')
      .set('X-CSRF-Token', owner.csrf)
      .send({ name: 'Platform Launch', key: 'PLT', description: 'Q4 release' });

    expect(projRes.statusCode).toBe(201);
    const projectId = projRes.body.project._id;

    // 2. Add teammate to project
    const memberRes = await owner.agent
      .post(`/api/v1/projects/${projectId}/members`)
      .set('X-CSRF-Token', owner.csrf)
      .send({ email: 'team@taskflow.dev' });
    expect(memberRes.statusCode).toBe(200);
    expect(memberRes.body.project.members).toHaveLength(2);

    // 3. Create 2 Tasks (one overdue, one completed)
    const pastDate = new Date(Date.now() - 86400000).toISOString();
    const t1Res = await owner.agent
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('X-CSRF-Token', owner.csrf)
      .send({
        title: 'Implement JWT Auth',
        priority: 'urgent',
        status: 'in progress',
        dueDate: pastDate,
      });
    expect(t1Res.statusCode).toBe(201);
    expect(t1Res.body.task.taskKey).toBe('PLT-1');

    const t2Res = await owner.agent
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('X-CSRF-Token', owner.csrf)
      .send({
        title: 'Setup MongoDB Indexes',
        priority: 'low',
        status: 'completed',
      });
    expect(t2Res.statusCode).toBe(201);
    expect(t2Res.body.task.taskKey).toBe('PLT-2');

    // 4. Assign task 1 to teammate
    const assignRes = await owner.agent
      .post(`/api/v1/tasks/${t1Res.body.task._id}/assign`)
      .set('X-CSRF-Token', owner.csrf)
      .send({ assignee: teammate.user._id });
    expect(assignRes.statusCode).toBe(200);
    expect(assignRes.body.task.assignee.email).toBe('team@taskflow.dev');

    // 5. Filter & search tasks
    const filterRes = await owner.agent
      .get(`/api/v1/projects/${projectId}/tasks`)
      .query({ priority: 'urgent', search: 'JWT' });
    expect(filterRes.statusCode).toBe(200);
    expect(filterRes.body.tasks).toHaveLength(1);
    expect(filterRes.body.tasks[0].taskKey).toBe('PLT-1');

    // 6. Add & edit comment
    const commentRes = await teammate.agent
      .post(`/api/v1/tasks/${t1Res.body.task._id}/comments`)
      .set('X-CSRF-Token', teammate.csrf)
      .send({ content: 'Working on CSRF middleware now.' });
    expect(commentRes.statusCode).toBe(201);

    const editCommentRes = await teammate.agent
      .patch(`/api/v1/comments/${commentRes.body.comment._id}`)
      .set('X-CSRF-Token', teammate.csrf)
      .send({ content: 'CSRF middleware is verified.' });
    expect(editCommentRes.statusCode).toBe(200);

    // 7. Dashboard summary verification
    const dashRes = await owner.agent.get('/api/v1/dashboard/summary');
    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.body.summary.totalProjects).toBe(1);
    expect(dashRes.body.summary.totalTasks).toBe(2);
    expect(dashRes.body.summary.completedTasks).toBe(1);
    expect(dashRes.body.summary.inProgressTasks).toBe(1);
    expect(dashRes.body.summary.overdueTasks).toBe(1);
  });

  test('blocks unauthorized users from accessing or deleting another user project', async () => {
    const alice = await registerAgent('Alice', 'alice@taskflow.dev');
    const outsider = await registerAgent('Outsider', 'outsider@taskflow.dev');

    const projRes = await alice.agent
      .post('/api/v1/projects')
      .set('X-CSRF-Token', alice.csrf)
      .send({ name: 'Private Roadmap', key: 'PRV' });
    const projectId = projRes.body.project._id;

    // Outsider cannot read project
    const getRes = await outsider.agent.get(`/api/v1/projects/${projectId}`);
    expect(getRes.statusCode).toBe(403);

    // Outsider cannot delete project
    const delRes = await outsider.agent
      .delete(`/api/v1/projects/${projectId}`)
      .set('X-CSRF-Token', outsider.csrf);
    expect(delRes.statusCode).toBe(403);
  });
});