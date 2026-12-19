import { test, expect } from 'vitest';
import { initial } from '../src/ledger.js';
import { analyze } from '../../client/src/domain/analyze.js';
test('周一开周跨年，空数据不评分', () => {
  let s = initial();
  expect(analyze(s, '2027-01-01', '月').score).toBe('暂不评分');
  s.bills = [
    {
      op: 'expense',
      amount: 500,
      refunded: 200,
      date: '2026-12-31',
      category: '餐饮',
    },
  ];
  expect(analyze(s, '2027-01-01', '周').expense).toBe(300);
  expect(analyze(s, '2027-01-01', '年').expense).toBe(0);
});
