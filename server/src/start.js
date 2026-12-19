import { pool } from './db.js'
import { createApp } from './app.js'
import { readFile } from 'node:fs/promises'
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
  throw Error('请先运行 configure.ps1')
const db = pool()
const sql = await readFile(
  new URL('../../database/schema.sql', import.meta.url),
  'utf8',
)
for (const q of sql.split(';')) if (q.trim()) await db.query(q)
createApp({ db, secret: process.env.JWT_SECRET }).listen(
  Number(process.env.PORT || 3000),
  '127.0.0.1',
  () => console.log('http://127.0.0.1:3000/health'),
)
