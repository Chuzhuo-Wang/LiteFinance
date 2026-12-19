<template>
  <view class="page" :class="{ dark: b.dark }">
    <view class="card">
      <view class="title">{{ b.month }} · 预算</view>
      <picker :range="cats" @change="cat = Number($event.detail.value)">
        {{ cats[cat] }} ›
      </picker>
      <view class="row">已用 {{ b.money(used) }} / {{ b.money(limit) }}</view>
      <progress
        v-if="limit"
        :percent="Math.min(100, (used / limit) * 100)"
        activeColor="#ffcf31"
      />
      <view v-if="limit" class="sub">
        {{
          used > limit
            ? '已超支'
            : used === limit
              ? '已用尽'
              : used >= limit * 0.8
                ? '接近预算上限'
                : '预算充足'
        }}
        · 剩余 {{ b.money(Math.max(0, limit - used)) }}
        <text v-if="b.month === thisMonth">· 日均 {{ b.money(daily) }}</text>
      </view>
      <input type="digit" v-model="amount" placeholder="预算金额（元）" />
      <button class="primary" @tap="run('budget')">设置预算</button>
      <button @tap="run('copy')">沿用上月未设置项</button>
    </view>
    <view class="card">
      <view class="title">{{ b.book.goal || '创建储蓄目标' }}</view>
      <view class="big">{{ b.money(saved) }}</view>
      <progress
        v-if="b.book.target"
        :percent="Math.min(100, (saved / b.book.target) * 100)"
        activeColor="#ffce37"
      />
      <view>目标 {{ b.money(b.book.target) }}</view>
      <picker
        :range="b.book.accounts"
        range-key="name"
        @change="account = Number($event.detail.value)"
      >
        {{ b.book.accounts[account]?.name }} · 已存
        {{ b.money(b.book.accounts[account]?.saved || 0) }}
      </picker>
      <input v-model="fund" type="digit" placeholder="存取或目标金额（元）" />
      <view v-if="b.book.goal" class="row">
        <button class="primary" @tap="run('deposit')">存入</button>
        <button @tap="run('withdraw')">取出</button>
        <button @tap="closeGoal">关闭目标</button>
      </view>
      <view v-if="!saved">
        <input v-model="name" placeholder="目标名称" />
        <button @tap="run('goal')">设置新目标</button>
      </view>
    </view>
    <view class="card">
      <view class="title">成长徽章</view>
      <view v-for="x in medals" :key="x.name" class="row line">
        {{ x.name }}
        <text>{{ x.done ? '已解锁' : '未达成' }}</text>
      </view>
    </view>
  </view>
</template>
<script setup>
import { ref, computed } from 'vue';
import { useBook, toast } from '../../store';
const b = useBook(),
  cat = ref(0),
  account = ref(0),
  name = ref(''),
  fund = ref(''),
  amount = ref('');
import { badges } from '../../domain/analyze';
const medals = computed(() => badges(b.book));
const cats = computed(() => ['总预算', ...b.book.categories]);
const scope = computed(() => (cat.value ? cats.value[cat.value] : ''));
const limit = computed(() => b.book.budgets[b.month + '/' + scope.value] || 0);
const used = computed(() =>
  b.book.bills
    .filter(
      (x) =>
        x.op === 'expense' &&
        x.date.startsWith(b.month) &&
        (!scope.value || x.category === scope.value),
    )
    .reduce((s, x) => s + x.amount - x.refunded, 0),
);
const daily = computed(() => {
  const now = new Date(Date.now() + 28800000).toISOString();
  const last = new Date(b.month + '-01');
  last.setUTCMonth(last.getUTCMonth() + 1);
  last.setUTCDate(0);
  return Math.floor(
    Math.max(0, limit.value - used.value) /
      (last.getUTCDate() - Number(now.slice(8, 10)) + 1),
  );
});
const thisMonth = new Date(Date.now() + 28800000).toISOString().slice(0, 7);
const saved = computed(() => b.book.accounts.reduce((s, a) => s + a.saved, 0));
async function run(op) {
  if (
    await b.run({
      op,
      amount: Math.round(
        Number(op === 'budget' ? amount.value : fund.value) * 100,
      ),
      account: account.value,
      name: name.value,
      category: scope.value,
      date: b.month + '-01',
    })
  ) {
    amount.value = fund.value = name.value = '';
    toast('已更新');
  }
}
function closeGoal() {
  uni.showModal({
    title: '关闭目标并将储蓄退回来源账户？',
    success: (r) => {
      if (r.confirm) run('close');
    },
  });
}
</script>
