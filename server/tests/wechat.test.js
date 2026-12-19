import { test, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { pool } from '../src/db.js';
import { createApp } from '../src/app.js';
import { readFile } from 'node:fs/promises';
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
function setup() {
  vi.stubEnv('WX_APP_ID', 'test-' + randomUUID());
  vi.stubEnv('WX_APP_SECRET', 'local-test-only');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) => {
      const code = new URL(url).searchParams.get('js_code');
      return Response.json(
        code === 'invalid'
          ? { errcode: 40029 }
          : code === 'busy'
            ? { errcode: -1 }
            : { openid: code.split('-')[0] },
      );
    }),
  );
}
test('空登录码不向微信发请求', async () => {
  setup();
  await request(createApp({}))
    .post('/api/v1/auth/wechat')
    .send({ code: '  ' })
    .expect(400);
  expect(fetch).not.toHaveBeenCalled();
});
test('微信繁忙与失效登录码分别提示', async () => {
  setup();
  const api = request(createApp({}));
  await api.post('/api/v1/auth/wechat').send({ code: 'invalid' }).expect(401);
  await api.post('/api/v1/auth/wechat').send({ code: 'busy' }).expect(503);
});
test.skipIf(process.env.RUN_MYSQL !== '1')(
  '模拟微信交换，真实 MySQL 验证绑定、重放、冲突、跨端账单和新建',
  async () => {
    setup();
    const db = pool(true);
    try {
      const sql = await readFile(
        new URL('../../database/schema.sql', import.meta.url),
        'utf8',
      );
      for (const q of sql.split(';')) if (q.trim()) await db.query(q);
      const api = request(createApp({ db, secret: randomUUID() }));
      const post = (op, payload) =>
        api.post('/api/v1/auth/' + op).send(payload);
      const wx = async (code) =>
        (await post('wechat', { code }).expect(200)).body;
      const user = { username: randomUUID(), password: randomUUID() };
      const {
        body: { token },
      } = await post('register', user).expect(200);
      await api
        .post('/api/v1/commands')
        .set('Authorization', 'Bearer ' + token)
        .set('Idempotency-Key', randomUUID())
        .send({
          version: 0,
          command: {
            op: 'income',
            account: 0,
            amount: 200000,
            date: '2026-12-01',
            category: '生活费',
          },
        })
        .expect(200);
      const first = await wx('alice-1');
      expect(first.token).toBeUndefined();
      await post('login', {
        ...user,
        ticket: first.ticket,
        password: 'wrong-password',
      }).expect(401);
      const { ticket } = await wx('alice-2');
      await post('login', { ...user, ticket }).expect(200);
      await post('login', { ...user, ticket }).expect(400);
      const again = await wx('alice-3');
      expect(again.username).toBe(user.username);
      const state = await api
        .get('/api/v1/state')
        .set('Authorization', 'Bearer ' + again.token)
        .expect(200);
      expect(state.body.state.accounts[0].balance).toBe(200000);
      const conflict = await post('login', {
        ...user,
        ticket: (await wx('bob-1')).ticket,
      }).expect(409);
      expect(conflict.body.message).toContain('微信');
      const other = {
        username: randomUUID(),
        password: randomUUID(),
        ticket: (await wx('bob-2')).ticket,
      };
      await post('register', other).expect(200);
      expect((await wx('bob-3')).username).toBe(other.username);
    } finally {
      await db.end();
    }
  },
  30000,
);
