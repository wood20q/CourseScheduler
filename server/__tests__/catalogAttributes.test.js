const request = require('supertest');
const { DataTypes } = require('sequelize');
const app = require('../index');
const { sequelize, Course } = require('../db');
const initialCourses = require('../initialCourses');

describe('Catalog Course attributes & expanded seed catalog (Ticket #47)', () => {
  beforeEach(async () => {
    await sequelize.sync({ force: true });
    await Course.bulkCreate(initialCourses);
  });

  afterAll(async () => {
    await sequelize.sync({ force: true });
    await Course.bulkCreate(initialCourses);
  });

  describe('Seeded catalog completeness', () => {
    test('preserves all 20 original courses and expands to 44-46 courses totaling >= 36 credits', async () => {
      const res = await request(app).get('/api/courses');
      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThanOrEqual(44);
      expect(res.body.length).toBeLessThanOrEqual(46);

      const totalCredits = res.body.reduce((sum, c) => sum + Number(c.credits || 0), 0);
      expect(totalCredits).toBeGreaterThanOrEqual(36);

      const byCode = new Map(res.body.map(c => [c.code, c]));
      const original20 = [
        'CS120', 'CS220', 'MATH101', 'ENG200', 'HIST150',
        'BIO105', 'ART110', 'PSY101', 'ECO201', 'PHYS200',
        'MUS105', 'CS310', 'PHIL101', 'CHEM110', 'SOC101',
        'CS350', 'MATH215', 'COMM101', 'CS240', 'ENV101'
      ];
      for (const code of original20) {
        expect(byCode.has(code)).toBe(true);
      }

      // Every course returns attributes as an array
      for (const course of res.body) {
        expect(Array.isArray(course.attributes)).toBe(true);
      }

      // All 5 GenEd distribution attributes are represented
      const allAttrs = new Set(res.body.flatMap(c => c.attributes));
      for (const tag of ['HUM', 'NS', 'SS', 'QR', 'WR']) {
        expect(allAttrs.has(tag)).toBe(true);
      }
    });
  });

  describe('POST /api/courses & PUT /api/courses/:id attributes validation and normalization', () => {
    test('normalizes attributes on POST /api/courses (trim, uppercase, deduplicate)', async () => {
      const res = await request(app)
        .post('/api/courses')
        .send({
          code: 'HUM250',
          name: 'World Literature',
          credits: 1,
          attributes: [' hum ', 'WR', 'HUM', 'wr']
        });

      expect(res.status).toBe(201);
      expect(res.body.attributes).toEqual(['HUM', 'WR']);

      const getRes = await request(app).get('/api/courses');
      const created = getRes.body.find(c => c.code === 'HUM250');
      expect(created.attributes).toEqual(['HUM', 'WR']);
    });

    test('defaults attributes to [] when omitted on POST /api/courses', async () => {
      const res = await request(app)
        .post('/api/courses')
        .send({
          code: 'GEN101',
          name: 'General Elective',
          credits: 0.5
        });

      expect(res.status).toBe(201);
      expect(res.body.attributes).toEqual([]);
    });

    test.each([
      'HUM',
      123,
      { tag: 'HUM' },
      [''],
      ['   '],
      ['HUM', 42],
      ['HUM', null]
    ])('rejects invalid attributes %p on POST /api/courses with 400', async (badAttrs) => {
      const res = await request(app)
        .post('/api/courses')
        .send({
          code: 'BAD101',
          name: 'Bad Attributes',
          credits: 1,
          attributes: badAttrs
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    test('normalizes attributes on PUT /api/courses/:id and rejects invalid attributes with 400', async () => {
      const putOk = await request(app)
        .put('/api/courses/ART110')
        .send({ attributes: [' hum ', 'HUM', 'art'] });

      expect(putOk.status).toBe(200);
      expect(putOk.body.attributes).toEqual(['HUM', 'ART']);

      const putBad = await request(app)
        .put('/api/courses/ART110')
        .send({ attributes: [''] });

      expect(putBad.status).toBe(400);
      expect(putBad.body.error).toBeDefined();
    });
  });

  describe('Existing SQLite schema upgrade', () => {
    test('ensureDbInitialized idempotently adds missing attributes column to Courses table', async () => {
      const qi = sequelize.getQueryInterface();
      const descBefore = await qi.describeTable('Courses');
      if (descBefore.attributes) {
        await qi.removeColumn('Courses', 'attributes');
      }

      const descWithout = await qi.describeTable('Courses');
      expect(descWithout.attributes).toBeUndefined();

      await app.ensureDbInitialized({ forceCheck: true });

      const descAfter = await qi.describeTable('Courses');
      expect(descAfter.attributes).toBeDefined();

      // Idempotent second call succeeds
      await expect(app.ensureDbInitialized({ forceCheck: true })).resolves.not.toThrow();

      // GET /api/courses normalizes null attributes to []
      const res = await request(app).get('/api/courses');
      expect(res.status).toBe(200);
      for (const course of res.body) {
        expect(Array.isArray(course.attributes)).toBe(true);
      }
    });
  });
});
