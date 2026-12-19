import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import jwt from 'jsonwebtoken';
const tickets = new Map();
export function takeTicket(key) {
  const item = tickets.get(key);
  tickets.delete(key);
  if (!item || item.until < Date.now())
    throw Object.assign(Error('请重新获取微信授权'), { status: 400 });
  return item;
}
export function wechat(api, db, secret) {
  api.post('/auth/wechat', async (req, res) => {
    const { WX_APP_ID: appid, WX_APP_SECRET: appSecret } = process.env;
    if (!appid || !appSecret)
      return res.status(503).json({ message: '暂未配置微信登录' });
    const code = req.body?.code;
    if (typeof code !== 'string' || !code.trim() || code.length > 512)
      return res.status(400).json({ message: '请重新获取微信登录码' });
    const params = new URLSearchParams({
      appid,
      secret: appSecret,
      js_code: code.trim(),
      grant_type: 'authorization_code',
    });
    let openid;
    try {
      const response = await fetch(
        'https://api.weixin.qq.com/sns/jscode2session?' + params,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!response.ok) throw Error('upstream');
      const result = await response.json();
      if (result.errcode === -1 || result.errcode === 45011)
        return res.status(503).json({ message: '微信服务繁忙，请稍后再试' });
      if ([40013, 40125].includes(result.errcode))
        return res.status(503).json({ message: '请检查服务端微信配置' });
      if (!result.errcode && typeof result.openid === 'string')
        openid = result.openid;
    } catch {
      return res.status(503).json({ message: '暂时无法连接微信，请稍后再试' });
    }
    if (!openid)
      return res.status(401).json({ message: '授权失败，请重新登录' });
    const [[user]] = await db.execute(
      'SELECT u.id,u.username FROM identities i JOIN users u ON u.id=i.user_id WHERE i.app_id=? AND i.open_id=?',
      [appid, openid],
    );
    if (user) {
      const jti = randomUUID();
      await db.execute(
        'INSERT INTO sessions VALUES(?,?,DATE_ADD(NOW(),INTERVAL 7 DAY))',
        [jti, user.id],
      );
      return res.json({
        username: user.username,
        token: jwt.sign({ id: user.id, jti }, secret, { expiresIn: '7d' }),
      });
    }
    const ticket = randomUUID();
    tickets.set(ticket, { appid, openid, until: Date.now() + 120000 });
    setTimeout(() => tickets.delete(ticket), 120000).unref();
    res.json({ ticket });
  });
}
export function images(api, db) {
  const dir = resolve('uploads');
  api.post(
    '/media',
    multer({ limits: { files: 1, fileSize: 5242880 } }).single('file'),
    async (req, res) => {
      const data = req.file?.buffer,
        header = data?.subarray(0, 8).toString('hex') || '';
      const mime = header.startsWith('ffd8ff')
        ? 'image/jpeg'
        : header === '89504e470d0a1a0a'
          ? 'image/png'
          : null;
      if (!mime || mime !== req.file.mimetype)
        return res.status(400).json({ message: '仅支持 PNG / JPEG' });
      const id = randomUUID();
      await mkdir(dir, { recursive: true });
      await writeFile(resolve(dir, id), data, { flag: 'wx' });
      await db.execute('INSERT INTO media(id,user_id,mime) VALUES(?,?,?)', [
        id,
        req.user.id,
        mime,
      ]);
      res.json({ id });
    },
  );
  api.get('/media/:id', async (req, res) => {
    const [[row]] = await db.execute(
      'SELECT id,mime FROM media WHERE id=? AND user_id=?',
      [req.params.id, req.user.id],
    );
    if (!row) return res.sendStatus(404);
    res
      .set('Cache-Control', 'private,no-store')
      .type(row.mime)
      .sendFile(resolve(dir, row.id));
  });
}
