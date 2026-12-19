<template>
  <view class="page" :class="{ dark: b.dark }">
    <view class="row">
      <text class="title">轻悦生活账</text>
      <text @tap="mine">{{ b.token ? b.username : '演示模式 · 登录' }}</text>
    </view>
    <view class="hero">
      <image
        class="coin"
        src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNDAgMTQ4Ij48Y2lyY2xlIGN4PSI5MiIgY3k9IjY2IiByPSI1NyIgZmlsbD0iI2ZmZWE5MSIvPjxnIHN0cm9rZT0iIzMzMjkxOCIgZmlsbD0ibm9uZSIgc3Ryb2tlLXdpZHRoPSIyLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCI+PHBhdGggZD0iTTQ4IDc5UTI0IDczIDIxIDU4TTEwOSA2OXExOC00IDIxLTIxTTY3IDEwMGwtNiAxNy0xMiAyTTg5IDk2bDEyIDEyIDExLTYiLz48ZyB0cmFuc2Zvcm09InJvdGF0ZSgtMTQgODAgNjkpIj48Y2lyY2xlIGN4PSI4NSIgY3k9IjY5IiByPSIzNCIgZmlsbD0iI2Y2OWQyNSIvPjxjaXJjbGUgY3g9Ijc4IiBjeT0iNjkiIHI9IjM0IiBmaWxsPSIjZmZjZDMwIi8+PGNpcmNsZSBjeD0iNzgiIGN5PSI2OSIgcj0iMjgiIHN0cm9rZT0iI2ZmZjI5OSIvPjxwYXRoIGQ9Ik02OCA2MHY2bTE4LTZ2Nk03MCA3NXE3IDExIDE1IDAiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik02MCA3MWg0bTI2IDBoNCIgc3Ryb2tlPSIjZmE3OTQ4IiBzdHJva2Utd2lkdGg9IjUiLz48L2c+PC9nPjxwYXRoIGZpbGw9IndoaXRlIiBkPSJNMzYgMThsMyAxMCAxMCAzLTEwIDMtMyAxMC0zLTEwLTEwLTMgMTAtM3ptNzggNSAyIDYgNiAyLTYgMi0yIDYtMi02LTYtMiA2LTJ6Ii8+PC9zdmc+"
      />
      <view class="row">
        <picker
          mode="date"
          fields="month"
          :value="b.month"
          @change="
            b.month = $event.detail.value;
            filter = '';
          "
        >
          {{ b.month }} 支出 ﹀
        </picker>
        <text style="margin-right: 90px" @tap="b.hide = !b.hide">
          {{ b.hide ? '显示' : '隐藏' }}
        </text>
      </view>
      <view class="big">{{ b.money(b.totals.expense) }}</view>
      <view class="row">
        <text>收入 {{ b.money(b.totals.income) }}</text>
        <text>结余 {{ b.money(b.totals.income - b.totals.expense) }}</text>
      </view>
    </view>
    <view class="card" @tap="plan">
      <view class="row">
        <text>本月预算</text>
        <text>{{ b.budget ? ratio + '%' : '去设置 ›' }}</text>
      </view>
      <progress
        :percent="Math.min(100, ratio)"
        activeColor="#ffce37"
        stroke-width="9"
      />
      <view v-if="b.budget" class="sub">
        {{
          b.totals.expense > b.budget
            ? '超支'
            : b.totals.expense === b.budget
              ? '已用尽'
              : ratio >= 80
                ? '接近预算'
                : '剩余'
        }}
        {{ b.money(Math.abs(b.budget - b.totals.expense)) }}
      </view>
    </view>
    <view class="card">
      <view class="row">
        <text class="title">账单流水</text>
        <text @tap="calendar = !calendar">
          {{ calendar ? '收起' : '日历' }}
        </text>
        <picker
          mode="date"
          @change="
            filter = $event.detail.value;
            b.month = filter.slice(0, 7);
          "
        >
          {{ filter || '按日筛选' }}
        </picker>
        <text v-if="filter" @tap="filter = ''">清除</text>
      </view>

      <view
        v-if="calendar"
        style="
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          text-align: center;
        "
      >
        <text v-for="d in ['一', '二', '三', '四', '五', '六', '日']" :key="d">
          {{ d }}
        </text>
        <view
          v-for="d in days"
          :key="d.i"
          style="padding: 9px 0; border-radius: 9px"
          :class="{ primary: d.active }"
          @tap="filter = d.key"
        >
          {{ d.day }}
        </view>
      </view>
      <input v-model="q" placeholder="搜索分类、账户或备注" />
      <view v-for="x in list" :key="x.id" class="row line" @tap="item = x">
        <view>
          {{ x.category }} {{ x.note }}
          <view class="sub">
            {{ x.date }} · {{ b.book.accounts[x.account].name }} {{ x.rating }}
          </view>
        </view>
        <text>
          {{ x.op === 'income' ? '+' : '−'
          }}{{ b.money(x.amount - x.refunded) }}
        </text>
      </view>
      <view v-if="!list.length" class="sub">没有匹配的账单</view>
    </view>
    <AuthDialog v-if="authOpen && !b.token" @close="authOpen = false" />
    <view v-if="item" class="mask" @tap.self="item = null">
      <view class="sheet">
        <view class="row">
          <text>{{ item.category }} · {{ item.date }}</text>
          <button @tap="item = null">关闭</button>
        </view>
        <view class="big">{{ b.money(item.amount) }}</view>
        <button v-if="item.media" @tap="preview">查看凭证</button>
        <view v-if="item.op === 'expense'">
          <view>已退 {{ b.money(item.refunded) }} · 这笔消费值得吗？</view>
          <view class="row">
            <button
              v-for="r in ['值得', '一般', '冲动消费']"
              :key="r"
              @tap="act({ op: 'reflect', rating: r })"
            >
              {{ r }}
            </button>
          </view>
          <input v-model="refund" type="digit" placeholder="退款金额（元）" />
          <button
            @tap="
              act({
                op: 'refund',
                amount: Math.round(Number(refund) * 100),
                date: day(),
              })
            "
          >
            登记今日退款
          </button>
        </view>
        <button class="primary" @tap="edit">编辑账单</button>
        <button @tap="remove">删除账单</button>
      </view>
    </view>
  </view>
</template>
<script setup>
import AuthDialog from '../../components/AuthDialog.vue';
import { ref, computed } from 'vue';
import { useBook, day, mediaURL, toast } from '../../store';
import { onHide } from '@dcloudio/uni-app';
const b = useBook(),
  item = ref(null),
  q = ref(''),
  filter = ref(''),
  refund = ref('');
onHide(() => {
  item.value = null;
  refund.value = '';
  q.value = '';
  filter.value = '';
});
const calendar = ref(false);
const days = computed(() => {
  const first = new Date(b.month + '-01');
  const offset = (first.getUTCDay() + 6) % 7;
  first.setUTCMonth(first.getUTCMonth() + 1);
  first.setUTCDate(0);
  return Array.from({ length: first.getUTCDate() + offset }, (_, i) => {
    const d = i - offset + 1,
      key = d > 0 ? b.month + '-' + String(d).padStart(2, '0') : '';
    return {
      i,
      key,
      day: d > 0 ? d : '',
      active: b.book.bills.some((x) => x.date === key),
    };
  });
});
const ratio = computed(() =>
  b.budget ? Math.floor((100 * b.totals.expense) / b.budget) : 0,
);
const list = computed(() =>
  b.book.bills
    .filter(
      (x) =>
        x.date.startsWith(filter.value || b.month) &&
        (x.category + x.note + b.book.accounts[x.account].name).includes(
          q.value,
        ),
    )
    .sort((a, z) => z.date.localeCompare(a.date)),
);
const authOpen = ref(false);
onHide(() => {
  authOpen.value = false;
});
const mine = () =>
  b.token ? uni.switchTab({ url: '/pages/me/index' }) : (authOpen.value = true);
const plan = () => uni.switchTab({ url: '/pages/plan/index' });
function preview() {
  const token = b.token;
  uni.downloadFile({
    url: mediaURL + '/' + item.value.media,
    header: { Authorization: 'Bearer ' + token },
    success: (r) => {
      if (token === b.token && r.statusCode === 200)
        uni.previewImage({ urls: [r.tempFilePath] });
      else toast('无法预览');
    },
    fail: () => toast('网络异常'),
  });
}
function edit() {
  b.edit = item.value;
  uni.switchTab({ url: '/pages/record/index' });
}
async function act(c) {
  if (await b.run({ ...c, id: item.value.id })) {
    item.value = null;
    refund.value = '';
  }
}
function remove() {
  uni.showModal({
    title: '确认删除此账单？',
    success: (r) => {
      if (r.confirm) act({ op: 'delete' });
    },
  });
}
</script>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
}
.coin {
  position: absolute;
  right: 0;
  top: 0;
  width: 98px;
  height: 104px;
  pointer-events: none;
}
.big {
  max-width: 73%;
}
</style>
