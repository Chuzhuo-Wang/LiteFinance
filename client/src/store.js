import { defineStore } from 'pinia';
import { apply, initial, summary, randomUUID } from './domain/ledger';
export const day = (d = new Date()) =>
  new Date(d.getTime() + 28800000).toISOString().slice(0, 10);
export const toast = (title) => uni.showToast({ title, icon: 'none' });
let base = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:3000/api/v1';
// #ifdef H5
base = '/api/v1';
// #endif
export const mediaURL = base + '/media';
const request = (url, data, token, key) =>
  new Promise((resolve, reject) =>
    uni.request({
      url: base + url,
      method: data ? 'POST' : 'GET',
      data,
      header: {
        Authorization: 'Bearer ' + token,
        'Idempotency-Key': key || '',
      },
      success: (r) =>
        r.statusCode === 200
          ? resolve(r.data)
          : reject(Error(r.data?.message || '服务不可用')),
      fail: () => reject(Error('无法连接服务，已保留输入')),
    }),
  );
function sample() {
  let s = initial();
  for (let m = 0; m < 4; m++) {
    let d = new Date(day() + 'T00:00:00Z');
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - m);
    const start = day(d);
    s.budgets[start.slice(0, 7) + '/'] = 200000;
    apply(s, {
      op: 'income',
      amount: 260000,
      account: 0,
      date: start,
      category: '生活费',
    });
    for (let j = 0; j < 54; j++) {
      d.setUTCDate(1 + (j % (m ? 28 : Number(day().slice(-2)))));
      apply(s, {
        op: 'expense',
        amount: 600 + ((j * 291 + m * 401) % 3900),
        category: s.categories[j % 5],
        account: 0,
        date: day(d),
        confirm: true,
      });
    }
  }
  apply(s, { op: 'deposit', amount: 60000, account: 0 });
  s.bills.slice(0, 21).forEach((x, i) => {
    if (x.op === 'expense') x.rating = i % 4 ? '值得' : '冲动消费';
  });
  return s;
}
export const useBook = defineStore('book', {
  state: () => ({
    book: initial(),
    month: day().slice(0, 7),
    token: '',
    username: '',
    nickname: '',
    dark: false,
    hide: false,
    busy: false,
    version: 0,
    edit: null,
  }),
  getters: {
    totals: (s) => summary(s.book, s.month),
    budget: (s) => s.book.budgets[s.month + '/'] || 0,
    assets: (s) => s.book.accounts.reduce((n, a) => n + a.balance + a.saved, 0),
  },
  actions: {
    money(n) {
      return this.hide ? '••••' : '¥ ' + (n / 100).toFixed(2);
    },
    init() {
      this.dark = !!uni.getStorageSync('dark');
      this.book = uni.getStorageSync('demo') || sample();
      const u = uni.getStorageSync('session');
      if (u) {
        const cache = uni.getStorageSync('cache:' + u.username);
        if (cache) {
          this.token = u.token;
          this.username = u.username;
          this.book = cache.state;
          this.version = cache.version;
        }
        this.refresh();
      }
    },
    reset() {
      if (!this.token) {
        uni.removeStorageSync('local-draft');
        this.book = sample();
        uni.setStorageSync('demo', this.book);
        toast('演示数据已重置');
      }
    },
    async wechat(code, active) {
      try {
        const u = await request('/auth/wechat', { code });
        if (u.ticket) return u.ticket;
        await this.session(u, active);
      } catch (e) {
        toast(e.message);
      }
    },
    async session(u, active = () => true) {
      const x = await request('/state', null, u.token);
      if (!active()) return;
      uni.setStorageSync('session', u);
      uni.setStorageSync('cache:' + u.username, { ...x, time: Date.now() });
      this.token = u.token;
      this.username = u.username;
      this.book = x.state;
      this.version = x.version;
      this.nickname = x.nickname ?? this.nickname;
      this.edit = null;
      toast('登录成功');
    },
    async login(mode, username, password, ticket, active) {
      try {
        let u = await request('/auth/' + mode, { username, password, ticket });
        await this.session(u, active);
      } catch (e) {
        toast(e.message);
      }
    },
    async refresh() {
      const token = this.token;
      if (!token) return;
      try {
        const x = await request('/state', null, token);
        if (token !== this.token || x.version < this.version) return;
        this.book = x.state;
        this.version = x.version;
        this.nickname = x.nickname ?? this.nickname;
        uni.setStorageSync('cache:' + this.username, {
          ...x,
          time: Date.now(),
        });
      } catch (e) {
        if (token !== this.token) return;
        if (e.message.includes('登录')) this.clear();
        toast(e.message);
      }
    },
    clear() {
      uni.removeStorageSync('cache:' + this.username);
      uni.removeStorageSync('session');
      this.$reset();
      this.init();
    },
    async profile(nickname) {
      try {
        this.nickname = (
          await request('/me', { nickname }, this.token)
        ).nickname;
        toast('昵称已更新');
      } catch (e) {
        toast(e.message);
      }
    },
    async password(oldPassword, newPassword) {
      try {
        await request(
          '/auth/password',
          { oldPassword, newPassword },
          this.token,
        );
        this.clear();
        toast('密码已更新，请重新登录');
      } catch (e) {
        toast(e.message);
      }
    },
    async logout() {
      if (this.busy) return;
      try {
        await request('/auth/logout', {}, this.token);
      } catch (e) {
        toast('仅退出本机，服务端会话未撤销');
      }
      this.clear();
    },
    async run(command) {
      const owner = this.token;
      if (this.busy) return false;
      this.busy = true;
      try {
        if (!this.token) {
          apply(this.book, command);
          uni.setStorageSync('demo', this.book);
        } else {
          const token = this.token;
          const slot = 'pending:' + this.username;
          const previous = uni.getStorageSync(slot);
          const payload = JSON.stringify(command);
          const key =
            previous?.payload === payload ? previous.key : randomUUID();
          uni.setStorageSync(slot, { key, payload });
          const x = await request(
            '/commands',
            { version: this.version, command },
            token,
            key,
          );
          uni.removeStorageSync(slot);
          if (token !== this.token) return false;
          this.book = x.state;
          this.version = x.version;
          this.nickname = x.nickname ?? this.nickname;
          uni.setStorageSync('cache:' + this.username, {
            ...x,
            time: Date.now(),
          });
        }
        return true;
      } catch (e) {
        if (owner !== this.token) return false;
        if (e.message.includes('刷新')) await this.refresh();
        if (e.message.includes('确认后继续')) {
          let ok = await new Promise((resolve) =>
            uni.showModal({
              title: '余额不足',
              content: '允许负余额并保存？',
              success: (r) => resolve(r.confirm),
            }),
          );
          if (ok && owner === this.token) {
            this.busy = false;
            return await this.run({ ...command, confirm: true });
          }
        } else toast(e.message);
        return false;
      } finally {
        this.busy = false;
      }
    },
  },
});
