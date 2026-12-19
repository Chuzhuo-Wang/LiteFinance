import { test, expect } from 'vitest';
import { initial, apply } from '../src/ledger.js';
import { badges, analyze } from '../../client/src/domain/analyze.js';
test('跨空月不得触发连续成长', () => {
  const s = initial();
  for (const [i, m] of ['01', '03', '04'].entries()) {
    s.bills.push({ date: '2024-' + m + '-01', op: 'income', amount: 10000 });
    s.bills.push({
      date: '2024-' + m + '-01',
      op: 'expense',
      amount: 9000 - i * 3000,
      refunded: 0,
      category: '餐饮',
    });
  }
  expect(badges(s)[8].done).toBe(false);
});
test('已退款账单允许仅更新备注，不重复记账', () => {
  const s = initial();
  const bill = {
    op: 'expense',
    category: '餐饮',
    amount: 2000,
    account: 0,
    date: '2026-11-02',
    confirm: true,
  };
  apply(s, bill);
  const id = s.bills[0].id;
  apply(s, { op: 'refund', amount: 500, date: '2026-12-02', id });
  apply(s, { ...bill, id, note: '晚饭' });
  expect(s.accounts[0].balance).toBe(-1500);
  expect(s.bills[0].refunded).toBe(500);
  expect(s.bills[0].note).toBe('晚饭');
  expect(() => apply(s, { ...bill, id, amount: 499 })).toThrow();
});
test('月报按退款后净额与上月比较，零基期不计算涨幅', () => {
  const s = initial();
  s.bills.push(
    {
      date: '2026-11-01',
      op: 'expense',
      amount: 1500,
      refunded: 500,
      category: '餐饮',
    },
    {
      date: '2026-12-01',
      op: 'expense',
      amount: 800,
      refunded: 0,
      category: '餐饮',
    },
  );
  expect(analyze(s, '2026-12-01', '月').change).toBe(-20);
  expect(analyze(s, '2026-11-01', '月').change).toBeNull();
});
test('后续月取出不修改历史月储蓄分数', () => {
  const s = initial();
  apply(
    s,
    {
      op: 'income',
      amount: 500000,
      account: 0,
      date: '2024-01-01',
      category: '工资',
    },
    '2024-01',
  );
  const before = analyze(s, '2024-01-31', '月').score;
  apply(s, { op: 'deposit', account: 0, amount: 500000 }, '2024-01');
  const full = analyze(s, '2024-01-31', '月').score;
  expect(full).not.toBe(before);
  apply(s, { op: 'close' }, '2024-03');
  expect(analyze(s, '2024-01-31', '月').score).toBe(full);
});
