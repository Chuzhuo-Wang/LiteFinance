import { summary } from './ledger.js';
function prior(m) {
  const d = new Date(m + '-01');
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 7);
}
export function analyze(s, date, period) {
  const dt = new Date(date),
    m = date.slice(0, 7),
    day = 86400000,
    start = +dt - ((dt.getUTCDay() + 6) % 7) * day;
  const prefix = date.slice(0, period === '年' ? 4 : period === '月' ? 7 : 10);
  let income = 0,
    expense = 0,
    impulse = 0,
    rated = 0;
  const labels =
    period === '年'
      ? Array.from({ length: 12 }, (_, i) => i + 1)
      : period === '周'
        ? [...'一二三四五六日']
        : period === '月'
          ? ['1–7', '8–14', '15–21', '22–28', '29+']
          : ['当日'];
  const totals = labels.map(() => 0),
    groups = new Map(),
    days = new Set();
  for (const b of s.bills) {
    const delta = (Date.parse(b.date) - start) / day;
    if (period === '周' ? delta < 0 || delta >= 7 : !b.date.startsWith(prefix))
      continue;
    days.add(b.date);
    if (b.op === 'income') {
      income += b.amount;
      continue;
    }
    const net = b.amount - b.refunded;
    expense += net;
    if (b.rating) rated += net;
    if (b.rating === '冲动消费') impulse += net;
    groups.set(b.category, (groups.get(b.category) || 0) + net);
    totals[
      period === '年'
        ? Number(b.date.slice(5, 7)) - 1
        : period === '周'
          ? delta
          : period === '月'
            ? Math.floor((Number(b.date.slice(-2)) - 1) / 7)
            : 0
    ] += net;
  }
  const rows = [...groups]
    .map(([name, amount]) => ({
      name,
      amount,
      pct: expense ? Math.round((amount / expense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
  const trend = labels.map((label, i) => ({
    label,
    amount: totals[i],
    height: Math.round((110 * totals[i]) / Math.max(...totals, 1)),
  }));
  let n = 0,
    w = 0,
    parts = 0;
  function add(weight, ratio) {
    n += weight * Math.max(0, Math.min(1, ratio));
    w += weight;
    parts++;
  }
  let budget = s.budgets[m + '/'];
  if (budget) add(30, 2 - expense / budget);
  if (income) add(25, 1 - expense / income);
  const current = new Date(Date.now() + 28800000).toISOString();
  const end = new Date(m + '-01');
  end.setUTCMonth(end.getUTCMonth() + 1);
  end.setUTCDate(0);
  if (days.size)
    add(
      20,
      days.size /
        (current.startsWith(m)
          ? Number(current.slice(8, 10))
          : end.getUTCDate()),
    );
  if (rated) add(15, 1 - impulse / rated);
  const now = new Date(Date.now() + 28800000).toISOString().slice(0, 7);
  if (s.target && now === m)
    add(10, s.accounts.reduce((a, x) => a + x.saved, 0) / s.target);
  const previous = period === '月' ? summary(s, prior(m)).expense : 0;
  if (m < now) {
    const history = s.savingHistory || {};
    const last = Object.keys(history)
      .filter((k) => k <= m)
      .sort()
      .pop();
    if (history[last]?.target)
      add(10, history[last].saved / history[last].target);
  }
  return {
    change: previous
      ? Math.round(((expense - previous) * 1000) / previous) / 10
      : null,
    expense,
    income,
    rows,
    trend,
    impulse,
    days: days.size,
    score:
      days.size && parts >= 2 ? Math.round((n / w) * 100) + ' 分' : '暂不评分',
    advice: expense
      ? rows[0].name + '占支出 ' + rows[0].pct + '%，回顾一下哪些消费最值得。'
      : '记录第一笔消费后查看分析。',
  };
}
export function badges(s) {
  const days = [...new Set(s.bills.map((x) => x.date))].sort();
  let max = 0,
    last = 0,
    n = 0;
  for (const d of days) {
    const t = Date.parse(d);
    n = t - last === 86400000 ? n + 1 : 1;
    max = Math.max(n, max);
    last = t;
  }
  const month = new Date(Date.now() + 28800000).toISOString().slice(0, 7);
  const months = [...new Set(days.map((d) => d.slice(0, 7)))].filter(
    (m) => m < month,
  );
  const reports = months.map((m) => analyze(s, m + '-28', '月'));
  const saved = s.accounts.reduce((n, x) => n + x.saved, 0);
  const flags = [
    days.length > 0,
    max >= 7,
    max >= 30,
    s.bills.length >= 100,
    reports.some((r, i) => r.expense <= s.budgets[months[i] + '/']),
    !!s.goal,
    !!s.target && saved >= s.target,
    s.bills.filter((b) => b.rating).length >= 20,
    reports.some(
      (r, i) =>
        i > 1 &&
        prior(months[i]) === months[i - 1] &&
        prior(months[i - 1]) === months[i - 2] &&
        parseInt(r.score) > parseInt(reports[i - 1].score) &&
        parseInt(reports[i - 1].score) > parseInt(reports[i - 2].score),
    ),
    days.length >= 365,
  ];
  return [
    '初次记录',
    '坚持一周',
    '习惯养成',
    '百笔达人',
    '预算守护者',
    '储蓄新星',
    '心愿达成',
    '理性消费者',
    '月度成长',
    '年度陪伴',
  ].map((name, i) => ({ name, done: flags[i] }));
}
