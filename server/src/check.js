import { pool } from './db.js'
for (const test of [false, true]) {
  const db = pool(test)
  try {
    const [rows] = await db.query(
      'SELECT DATABASE() AS name,VERSION() AS version',
    )
    console.table(rows)
  } finally {
    await db.end()
  }
}
