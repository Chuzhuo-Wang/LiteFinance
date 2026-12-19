export const randomUUID = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (x) =>
    (x === 'x'
      ? Math.floor(Math.random() * 16)
      : 8 + Math.floor(Math.random() * 4)
    ).toString(16),
  );
export function initial() {
  return {
    accounts: ['微信', '支付宝', '银行卡', '现金'].map((name) => ({
      name,
      balance: 0,
      saved: 0,
    })),
    bills: [],
    budgets: {},
    goals: [],
    categories: ['餐饮', '购物', '交通', '学习', '娱乐', '其他'],
    target: 500000,
    goal: '新电脑',
  };
}
export function summary(s, period) {
  let income = 0,
    expense = 0;
  for (const b of s.bills.filter((b) => b.date.startsWith(period))) {
    if (b.op === 'income') income += b.amount;
    else expense += b.amount - b.refunded;
  }
  return { income, expense };
}
function check(ok, message = '参数无效') {
  if (!ok) throw Object.assign(Error(message), { status: 422 });
}
// 只在副本上试算，任何失败都不会改动原状态
export function apply(
  state,
  c,
  month = new Date(Date.now() + 28800000).toISOString().slice(0, 7),
) {
  const s = JSON.parse(JSON.stringify(state));
  let { op, account, amount, date, id, category } = c;
  let a = s.accounts[account],
    b = s.bills.find((x) => x.id === id);
  const validDate = (d) =>
    typeof d === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d;
  const label = (x) => typeof x === 'string' && x.trim() && x.length <= 32;
  if (
    [
      'expense',
      'income',
      'deposit',
      'withdraw',
      'transfer',
      'refund',
      'budget',
      'goal',
    ].includes(op)
  )
    check(
      Number.isSafeInteger(amount) && amount > 0 && amount <= 99999999,
      '请输入有效金额',
    );
  if (['expense', 'income', 'deposit', 'withdraw', 'transfer'].includes(op))
    check(Number.isInteger(account) && a);
  if (['expense', 'income', 'refund', 'budget'].includes(op))
    check(validDate(date));
  if (['delete', 'refund', 'reflect'].includes(op) || id)
    check(b, '账单不存在');
  if (op === 'expense' || op === 'income' || op === 'delete') {
    if (b) {
      if (b.refunded) {
        check(
          op === 'expense' && b.date === date && account === b.account,
          '退款后请保留原账单、日期与账户',
        );
        check(amount >= b.refunded, '金额不能低于已退金额');
      }
      s.accounts[b.account].balance +=
        b.op === 'expense' ? b.amount : -b.amount;
      s.bills.splice(s.bills.indexOf(b), 1);
    }
    if (op !== 'delete') {
      check(!c.rating || ['值得', '一般', '冲动消费'].includes(c.rating));
      check(!a.archived, '请先恢复该账户');
      check(
        op === 'expense'
          ? s.categories.includes(category)
          : ['生活费', '兼职', '工资', '其他'].includes(category),
      );
      a.balance += op === 'expense' ? -amount : amount;
      check(
        op !== 'expense' ||
          a.balance >= 0 ||
          c.confirm === true ||
          (b?.op === 'expense' && b.account === account && amount <= b.amount),
        '余额不足，确认后继续',
      );
      s.bills.unshift({
        id: id || randomUUID(),
        op,
        amount,
        date,
        account,
        category,
        note: String(c.note || '').slice(0, 500),
        refunds: b?.refunds ?? [],
        refunded: b?.refunded ?? 0,
        rating: op === 'expense' ? (c.rating ?? b?.rating ?? '') : '',
        media: c.media || null,
      });
    }
  } else if (op === 'refund') {
    check(
      b.op === 'expense' && date >= b.date && amount <= b.amount - b.refunded,
      '退款日期或金额不符',
    );
    b.refunds.push({ date, amount });
    b.refunded += amount;
    s.accounts[b.account].balance += amount;
  } else if (op === 'reflect') {
    check(
      b.op === 'expense' && ['值得', '一般', '冲动消费'].includes(c.rating),
    );
    b.rating = c.rating;
  } else if (op === 'archive') {
    check(Number.isInteger(account) && a);
    a.archived = !a.archived;
  } else if (op === 'migrate') {
    check(
      s.categories.indexOf(c.name) >= 6 &&
        s.categories.includes(c.to) &&
        c.to !== c.name,
    );
    for (const b of s.bills)
      if (b.op === 'expense' && b.category === c.name) b.category = c.to;
    for (const key of Object.keys(s.budgets))
      if (key.slice(8) === c.name) {
        const to = key.slice(0, 8) + c.to;
        check(!s.budgets[to], '目标分类已有预算，请先处理冲突');
        s.budgets[to] = s.budgets[key];
        delete s.budgets[key];
      }
    s.categories.splice(s.categories.indexOf(c.name), 1);
  } else if (op === 'copy') {
    check(validDate(date));
    const last = new Date(date.slice(0, 7) + '-01');
    last.setUTCMonth(last.getUTCMonth() - 1);
    for (const [key, v] of Object.entries(s.budgets))
      if (key.startsWith(last.toISOString().slice(0, 7))) {
        const dest = date.slice(0, 7) + key.slice(7);
        if (!s.budgets[dest]) s.budgets[dest] = v;
      }
  } else if (op === 'budget') {
    check(!category || s.categories.includes(category));
    s.budgets[date.slice(0, 7) + '/' + (category || '')] = amount;
  } else if (op === 'account' || op === 'category') {
    check(label(c.name));
    if (op === 'account') {
      check(!s.accounts.some((x) => x.name === c.name));
      s.accounts.push({ name: c.name, balance: 0, saved: 0 });
    } else {
      check(!s.categories.includes(c.name));
      s.categories.push(c.name);
    }
  } else if (op === 'transfer') {
    check(
      Number.isInteger(c.to) &&
        s.accounts[c.to] &&
        account !== c.to &&
        !a.archived &&
        !s.accounts[c.to].archived &&
        a.balance >= amount,
      '请检查账户和余额',
    );
    a.balance -= amount;
    s.accounts[c.to].balance += amount;
  } else if (op === 'goal') {
    check(
      label(c.name) && !s.accounts.some((x) => x.saved),
      '请先取回原目标储蓄',
    );
    s.goal = c.name;
    s.target = amount;
  } else if (op === 'deposit') {
    check(
      !a.archived && s.target && a.balance >= amount,
      '请检查目标、账户和可用余额',
    );
    a.balance -= amount;
    a.saved += amount;
  } else if (op === 'withdraw') {
    check(a.saved >= amount, '该账户存入金额不足');
    a.saved -= amount;
    a.balance += amount;
  } else if (op === 'close') {
    for (const x of s.accounts) {
      x.balance += x.saved;
      x.saved = 0;
    }
    s.goal = '';
    s.target = 0;
  } else check(false);
  check(
    s.accounts.every(
      (x) => Number.isSafeInteger(x.balance) && Number.isSafeInteger(x.saved),
    ),
  );
  // 每个有变动的月份保留最后一笔操作后的储蓄进度。
  if (!s.savingHistory) s.savingHistory = {};
  s.savingHistory[month] = {
    target: s.target,
    saved: s.accounts.reduce((sum, x) => sum + x.saved, 0),
  };
  Object.assign(state, s);
  return state;
}
