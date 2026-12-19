import { test, expect } from 'vitest';
import { apply, initial, summary } from '../src/ledger.js';
test('跨月退款按原月扣减，超退拒绝', () => {
  const s = initial();
  apply(s, {
    op: 'expense',
    amount: 50000,
    date: '2026-11-20',
    account: 0,
    category: '购物',
    confirm: true,
  });
  apply(s, {
    op: 'refund',
    id: s.bills[0].id,
    date: '2026-12-03',
    amount: 20000,
  });
  expect(summary(s, '2026-11').expense).toBe(30000);
  expect(summary(s, '2026-12').income).toBe(0);
  expect(s.accounts[0].balance).toBe(-30000);
  expect(() =>
    apply(s, {
      op: 'refund',
      id: s.bills[0].id,
      date: '2026-12-03',
      amount: 30001,
    }),
  ).toThrow();
});
test('存取及转账资产守恒', () => {
  let s = initial();
  apply(s, {
    op: 'income',
    category: '兼职',
    account: 0,
    amount: 500000,
    date: '2026-12-01',
  });
  apply(s, { op: 'transfer', account: 0, to: 1, amount: 40000 });
  apply(s, { op: 'deposit', account: 0, amount: 60000 });
  apply(s, { op: 'deposit', account: 1, amount: 40000 });
  expect(s.accounts[0].balance).toBe(400000);
  apply(s, { op: 'close' });
  expect(s.accounts[0].balance).toBe(460000);
  expect(s.accounts[1].balance).toBe(40000);
});
test('归档账户拒绝新增消费，恢复后可用；余额不足操作回滚', () => {
  const s = initial();
  apply(s, { op: 'archive', account: 0 });
  const x = {
    op: 'expense',
    category: '交通',
    account: 0,
    amount: 100,
    date: '2026-12-02',
  };
  expect(() => apply(s, { ...x, confirm: true })).toThrow();
  apply(s, { op: 'archive', account: 0 });
  expect(() => apply(s, x)).toThrow();
  expect(s.accounts[0].balance).toBe(0);
  apply(s, { ...x, confirm: true });
  expect(s.accounts[0].balance).toBe(-100);
});
test('预算跨年复制不覆盖，删除分类迁移账单与预算', () => {
  const s = initial();
  apply(s, { op: 'category', name: '火锅' });
  apply(s, {
    op: 'expense',
    category: '火锅',
    amount: 1234,
    account: 0,
    date: '2026-12-02',
    confirm: true,
  });
  apply(s, {
    op: 'budget',
    date: '2026-12-01',
    category: '火锅',
    amount: 10000,
  });
  apply(s, { op: 'copy', date: '2027-01-01' });
  apply(s, { op: 'migrate', name: '火锅', to: '餐饮' });
  expect(s.budgets['2027-01/餐饮']).toBe(10000);
  expect(s.bills[0].category).toBe('餐饮');
});
