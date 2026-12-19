import { project } from './projections.js';
import { images, wechat, takeTicket } from './extras.js';
import express from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { initial, apply } from './ledger.js';
const fail = (status, message) => {
  throw Object.assign(Error(message), { status });
};
const credentials = z.object({
  username: z.string().trim().min(3).max(64),
  password: z
    .string()
    .min(8)
    .refine((p) => Buffer.byteLength(p) <= 72),
});
export function createApp({ db, secret }) {
  const app = express(),
    api = express.Router();
  app.use(express.json({ limit: '32kb' }));
  app.get('/health', async (req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false });
    }
  });
  app.use('/api/v1', api);
  wechat(api, db, secret);
  api.post(['/auth/register', '/auth/login'], async (req, res) => {
    const input = credentials.safeParse(req.body);
    if (!input.success) fail(400, '用户名至少3位，密码至少8位且不超过72字节');
    const { username, password } = input.data;
    const ticket = req.body.ticket ? takeTicket(req.body.ticket) : null;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      let id;
      if (req.path.endsWith('register')) {
        const [r] = await conn.execute(
          'INSERT INTO users(username,password_hash,state) VALUES(?,?,?)',
          [
            username,
            await bcrypt.hash(password, 12),
            JSON.stringify(initial()),
          ],
        );
        id = r.insertId;
        await project(conn, id, null, initial(), {});
      } else {
        const [[u]] = await conn.execute(
          'SELECT id,password_hash FROM users WHERE username=?',
          [username],
        );
        if (!u || !(await bcrypt.compare(password, u.password_hash)))
          fail(401, '账号或密码错误');
        id = u.id;
      }
      if (ticket) {
        try {
          await conn.execute('INSERT INTO identities VALUES(?,?,?)', [
            ticket.appid,
            ticket.openid,
            id,
          ]);
        } catch (e) {
          if (e.code === 'ER_DUP_ENTRY')
            fail(409, '该账户或微信已绑定，请核对身份');
          throw e;
        }
      }
      const jti = randomUUID();
      await conn.execute(
        'INSERT INTO sessions VALUES(?,?,DATE_ADD(NOW(),INTERVAL 7 DAY))',
        [jti, id],
      );
      await conn.commit();
      res.json({
        token: jwt.sign({ id, jti }, secret, { expiresIn: '7d' }),
        username,
      });
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  });
  api.use(async (req, res, next) => {
    try {
      req.user = jwt.verify(
        (req.headers.authorization || '').split(' ')[1],
        secret,
        { algorithms: ['HS256'] },
      );
    } catch {
      fail(401, '请重新登录');
    }
    const [[session]] = await db.execute(
      'SELECT token_id FROM sessions WHERE token_id=? AND user_id=? AND expires_at>NOW()',
      [req.user.jti, req.user.id],
    );
    if (!session) fail(401, '登录已过期');
    next();
  });
  images(api, db);
  api.post('/auth/password', async (req, res) => {
    const { oldPassword, newPassword } = req.body;
    if (
      !credentials.shape.password.safeParse(newPassword).success ||
      typeof oldPassword !== 'string'
    )
      fail(400, '请检查密码长度');
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [[u]] = await conn.execute(
        'SELECT password_hash FROM users WHERE id=? FOR UPDATE',
        [req.user.id],
      );
      if (!(await bcrypt.compare(oldPassword, u.password_hash)))
        fail(400, '原密码错误');
      await conn.execute('UPDATE users SET password_hash=? WHERE id=?', [
        await bcrypt.hash(newPassword, 12),
        req.user.id,
      ]);
      await conn.execute('DELETE FROM sessions WHERE user_id=?', [req.user.id]);
      await conn.commit();
      res.json({ ok: true });
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  });
  api.post('/me', async (req, res) => {
    const nickname = z
      .string()
      .trim()
      .min(1)
      .max(32)
      .safeParse(req.body.nickname);
    if (!nickname.success) fail(400, '昵称需为1到32个字');
    await db.execute('UPDATE users SET nickname=? WHERE id=?', [
      nickname.data,
      req.user.id,
    ]);
    res.json({ nickname: nickname.data });
  });
  api.post('/auth/logout', async (req, res) => {
    await db.execute('DELETE FROM sessions WHERE token_id=?', [req.user.jti]);
    res.json({ ok: true });
  });
  api.get('/state', async (req, res) => {
    const [[u]] = await db.execute(
      'SELECT state,version,nickname FROM users WHERE id=?',
      [req.user.id],
    );
    res.json(u);
  });
  api.post('/commands', async (req, res) => {
    const { id } = req.user,
      { version, command } = req.body;
    const key = req.get('Idempotency-Key');
    if (!z.string().uuid().safeParse(key).success || !command)
      fail(400, '缺少请求号或操作');
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [[u]] = await conn.execute(
        'SELECT state,version FROM users WHERE id=? FOR UPDATE',
        [id],
      );
      const [[old]] = await conn.execute(
        'SELECT payload FROM commands WHERE user_id=? AND request_id=?',
        [id, key],
      );
      if (
        old &&
        !isDeepStrictEqual(old.payload.command ?? old.payload, command)
      )
        fail(409, '重复请求参数不同');
      if (!old) {
        if (version !== u.version) fail(409, '账单已经变动，请刷新');
        const before = structuredClone(u.state);
        apply(u.state, command);
        await conn.execute(
          'INSERT INTO commands(user_id,request_id,payload) VALUES(?,?,?)',
          [id, key, JSON.stringify({ command, version: u.version + 1 })],
        );
        await project(conn, id, before, u.state, command, key);
        await conn.execute('UPDATE users SET state=?,version=? WHERE id=?', [
          JSON.stringify(u.state),
          ++u.version,
          id,
        ]);
      }
      await conn.commit();
      res.json({ ...u, appliedVersion: old?.payload.version ?? u.version });
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  });
  app.use((e, req, res, next) => {
    const status =
      e.code === 'LIMIT_FILE_SIZE'
        ? 413
        : e.code === 'ER_DUP_ENTRY'
          ? 409
          : e.status || 500;
    res.status(status).json({
      message:
        e.code === 'ER_DUP_ENTRY'
          ? '账号已存在'
          : status >= 500
            ? '服务暂不可用'
            : e.message,
    });
  });
  return app;
}
