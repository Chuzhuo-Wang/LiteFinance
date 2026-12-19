import { readFileSync } from 'node:fs'
import 'dotenv/config'
import mysql from 'mysql2/promise'
export function pool(test = false) {
  const e = process.env
  const database = test ? e.DB_TEST_NAME : e.DB_NAME
  if (database !== (test ? 'litefinance_test' : 'litefinance'))
    throw Error('Check DB_NAME and DB_TEST_NAME')
  return mysql.createPool({
    serverPublicKey: e.DB_PUBLIC_KEY
      ? readFileSync(e.DB_PUBLIC_KEY)
      : undefined,
    host: e.DB_HOST,
    port: Number(e.DB_PORT),
    user: e.DB_USER,
    database,
    password: e.DB_PASSWORD_B64
      ? Buffer.from(e.DB_PASSWORD_B64, 'base64').toString()
      : e.DB_PASSWORD,
    connectionLimit: 6,
    charset: 'utf8mb4',
  })
}
