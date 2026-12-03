const request = require('supertest');
const app = require('../index');
const { sequelize, Course } = require('../db');
const initialCourses = require('../initialCourses');

describe('Degree Program API & Seeded Program Catalog (Ticket #49)', () => {
  beforeAll(async () => {
    await sequelize.sync({ force: true });
    await Course.bulkCreate(initialCourses);
  });

  test('GET /api/programs and /programs return all 6 pre-defined Degree Programs', async () => {
    const res = await request(app).get('/api/programs');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(6);

    const ids = res.body.map(p => p.id);
    expect(ids).toEqual([
      'gened-core',
      'cs-major',
      'math-major',
      'ds-major',
      'cs-minor',
      'math-minor'
    ]);

    const aliasRes = await request(app).get('/programs');
    expect(aliasRes.status).toBe(200);
    expect(aliasRes.body).toEqual(res.body);
  });

  test('GET /api/programs/:id and /programs/:id return matching program or 404', async () => {
    const res = await request(app).get('/api/programs/gened-core');
    expect(res.status).toBe(200);
    expect(res.body.id).toBe('gened-core');
    expect(res.body.type).toBe('gened');
    expect(res.body.totalCreditsMin).toBe(36);
    expect(res.body.groups).toHaveLength(5);

    const aliasRes = await request(app).get('/programs/cs-major');
    expect(aliasRes.status).toBe(200);
    expect(aliasRes.body.id).toBe('cs-major');
    expect(aliasRes.body.type).toBe('major');

    const notFound = await request(app).get('/api/programs/nonexistent-program');
    expect(notFound.status).toBe(404);
    expect(notFound.body.error).toBeDefined();
  });

  test('all explicit course codes in shipped Degree Programs exist in seeded Catalog Courses', async () => {
    const [programsRes, coursesRes] = await Promise.all([
      request(app).get('/api/programs'),
      request(app).get('/api/courses')
    ]);

    const catalogCodes = new Set(coursesRes.body.map(c => c.code));

    for (const program of programsRes.body) {
      expect(['gened', 'major', 'minor']).toContain(program.type);
      expect(Array.isArray(program.groups)).toBe(true);

      for (const group of program.groups) {
        if (group.type === 'all_of') {
          for (const item of group.courses) {
            const options = Array.isArray(item) ? item : [item];
            for (const code of options) {
              expect(catalogCodes.has(code)).toBe(true);
            }
          }
        } else if (group.type === 'pick_from') {
          for (const code of group.courses) {
            expect(catalogCodes.has(code)).toBe(true);
          }
        }
      }
    }
  });
});
