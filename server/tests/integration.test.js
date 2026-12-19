import { test, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { pool } from '../src/db.js';
import { createApp } from '../src/app.js';
test.skipIf(process.env.RUN_MYSQL !== '1')(
  'MySQL 注册、隔离、并发、幂等及注销',
  async () => {
    const db = pool(true);
    try {
      const sql = await readFile(
        new URL('../../database/schema.sql', import.meta.url),
        'utf8',
      );
      for (const q of sql.split(';')) if (q.trim()) await db.query(q);
      const api = request(createApp({ db, secret: randomUUID() }));
      const credentials = () => ({
        username: randomUUID(),
        password: randomUUID(),
      });
      const user = credentials();
      const reg = async (u) =>
        (await api.post('/api/v1/auth/register').send(u).expect(200)).body
          .token;
      const a = await reg(user),
        b = await reg(credentials());
      const post = (key, amount) =>
        api
          .post('/api/v1/commands')
          .set('Authorization', 'Bearer ' + a)
          .set('Idempotency-Key', key)
          .send({
            version: 0,
            command: {
              op: 'income',
              date: '2026-12-01',
              account: 0,
              amount,
              category: '工资',
            },
          });
      const key = randomUUID();
      await Promise.all([
        post(key, 500).expect(200),
        post(key, 500).expect(200),
      ]);
      const [[snapshot]] = await db.query(
        'SELECT SUM(available_delta) AS total FROM entries WHERE user_id=(SELECT id FROM users WHERE username=?)',
        [user.username],
      );
      expect(Number(snapshot.total)).toBe(500);
      const accepted = await api
        .post('/api/v1/commands')
        .set('Authorization', 'Bearer ' + a)
        .set('Idempotency-Key', randomUUID())
        .send({
          version: 1,
          command: { op: 'budget', date: '2026-12-01', amount: 20000 },
        })
        .expect(200);
      expect(accepted.body.appliedVersion).toBe(2);
      const replay = await post(key, 500).expect(200);
      expect(replay.body.appliedVersion).toBe(1);
      expect(replay.body.version).toBe(2);
      await post(key, 600).expect(409);
      await post(randomUUID(), 500).expect(409);
      const state = (t) =>
        api.get('/api/v1/state').set('Authorization', 'Bearer ' + t);
      expect((await state(a)).body.state.accounts[0].balance).toBe(500);
      expect((await state(b)).body.state.accounts[0].balance).toBe(0);
      await api
        .post('/api/v1/auth/logout')
        .set('Authorization', 'Bearer ' + a)
        .expect(200);
      await state(a).expect(401);
      const token = (
        await api.post('/api/v1/auth/login').send(user).expect(200)
      ).body.token;
      await api
        .post('/api/v1/auth/password')
        .set('Authorization', 'Bearer ' + token)
        .send({ oldPassword: user.password, newPassword: randomUUID() })
        .expect(200);
      await state(token).expect(401);
    } finally {
      await db.end();
    }
  },
  30000,
);
