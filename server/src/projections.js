// 调用者已锁定用户行。明细和余额快照必须共用同一事务。
export async function project(conn, user, before, s, c, key) {
  const run = (sql, ...args) => conn.execute(sql, [user, ...args])
  const today = new Date(Date.now() + 28800000).toISOString().slice(0, 10)
  const entry = (i, date, a, d) =>
    run(
      'INSERT INTO entries(user_id,request_id,account_id,event_on,available_delta,saved_delta) VALUES(?,?,?,?,?,?)',
      key,
      i,
      date,
      a,
      d,
    )
  const billOp = ['expense', 'income', 'delete'].includes(c.op)
  for (const [i, x] of s.accounts.entries()) {
    const prev = before?.accounts[i]
    if (
      prev &&
      x.balance === prev.balance &&
      x.saved === prev.saved &&
      x.name === prev.name
    )
      continue
    await run(
      'INSERT INTO accounts VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE balance=?,saved=?,name=?',
      i,
      x.name,
      x.balance,
      x.saved,
      x.balance,
      x.saved,
      x.name,
    )
    if (prev && !billOp)
      await entry(
        i,
        c.op === 'refund' ? c.date : today,
        x.balance - prev.balance,
        x.saved - prev.saved,
      )
  }
  if (!before || c.op === 'category') {
    for (const name of s.categories)
      if (!before?.categories.includes(name))
        await run('INSERT INTO categories VALUES(?,?,?)', 'expense', name)
    if (!before)
      for (const name of ['生活费', '兼职', '工资', '其他'])
        await run('INSERT INTO categories VALUES(?,?,?)', 'income', name)
  }
  if (!before || c.op === 'goal' || c.op === 'close')
    await run(
      'INSERT INTO goals VALUES(?,?,?) ON DUPLICATE KEY UPDATE name=?,target=?',
      s.goal,
      s.target,
      s.goal,
      s.target,
    )
  if (billOp) {
    const old = before.bills.find((x) => x.id === c.id)
    if (old)
      await entry(
        old.account,
        old.date,
        old.op === 'income' ? -old.amount : old.amount,
        0,
      )
    if (c.op === 'delete')
      return run('DELETE FROM bills WHERE user_id=? AND id=?', c.id)
    const b = s.bills[0]
    if (b.media) {
      const [[m]] = await run(
        'SELECT id FROM media WHERE user_id=? AND id=?',
        b.media,
      )
      if (!m) throw Object.assign(Error('凭证不存在'), { status: 404 })
    }
    const fields = [
      b.account,
      b.op,
      b.category,
      b.amount,
      b.date,
      b.note,
      b.media,
    ]
    await run(
      'INSERT INTO bills VALUES(?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE account_id=?,kind=?,category=?,amount=?,spent_on=?,note=?,media_id=?',
      b.id,
      ...fields,
      ...fields,
    )
    if (b.rating)
      await run(
        'INSERT INTO reflections VALUES(?,?,?) ON DUPLICATE KEY UPDATE rating=?',
        b.id,
        b.rating,
        b.rating,
      )
    else if (old?.rating)
      await run('DELETE FROM reflections WHERE user_id=? AND bill_id=?', b.id)
    await entry(b.account, b.date, b.op === 'income' ? b.amount : -b.amount, 0)
  }
  if (c.op === 'refund')
    await run(
      'INSERT INTO refunds VALUES(?,?,?,?,?)',
      c.id,
      key,
      c.amount,
      c.date,
    )
  if (c.op === 'reflect')
    await run(
      'INSERT INTO reflections VALUES(?,?,?) ON DUPLICATE KEY UPDATE rating=?',
      c.id,
      c.rating,
      c.rating,
    )
  if (c.op === 'copy') {
    for (const [k, v] of Object.entries(s.budgets))
      if (!before.budgets[k])
        await run(
          'INSERT INTO budgets VALUES(?,?,?,?)',
          k.slice(0, 7) + '-01',
          k.slice(8),
          v,
        )
  }
  if (c.op === 'migrate') {
    await conn.execute(
      "UPDATE bills SET category=? WHERE user_id=? AND category=? AND kind='expense'",
      [c.to, user, c.name],
    )
    await conn.execute(
      'UPDATE budgets SET category=? WHERE user_id=? AND category=?',
      [c.to, user, c.name],
    )
    await run(
      "DELETE FROM categories WHERE user_id=? AND name=? AND kind='expense'",
      c.name,
    )
  }
  if (c.op === 'budget')
    await run(
      'INSERT INTO budgets VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE amount=?',
      c.date.slice(0, 7) + '-01',
      c.category || '',
      c.amount,
      c.amount,
    )
}
