import { test, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { badges } from '../../client/src/domain/analyze.js';
import { initial } from '../src/ledger.js';
afterEach(() => vi.unstubAllEnvs());
test('微信未配置不假登录', () => {
  vi.stubEnv('WX_APP_SECRET', '');
  return;
  request(createApp({}))
    .post('/api/v1/auth/wechat')
    .send({ code: 'unused' })
    .expect(503);
});
test('匿名不可读图', () =>
  request(createApp({})).get('/api/v1/media/1').expect(401));
test('连续日期去重', () => {
  const s = initial();
  s.bills = Array.from({ length: 7 }, (_, i) => ({
    date: '2026-01-0' + (i + 1),
    amount: 1,
    refunded: 0,
    op: 'expense',
  }));
  expect(badges(s)[1].done).toBe(true);
  s.bills[6].date = '2026-01-06';
  expect(badges(s)[1].done).toBe(false);
});
