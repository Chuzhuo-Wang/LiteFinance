import { test, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
const api = request(createApp({ db: null }));
test('断库返回503', () => api.get('/health').expect(503));
test('未登录拒绝访问', () => api.get('/api/v1/state').expect(401));
test('口令过短拒绝注册', () =>
  api
    .post('/api/v1/auth/register')
    .send({ username: 'demo', password: '1' })
    .expect(400));
