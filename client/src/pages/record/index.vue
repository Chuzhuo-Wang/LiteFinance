<template>
  <view class="page" :class="{ dark: b.dark }">
    <view class="row">
      <button
        v-for="(t, i) in ['支出', '收入']"
        :key="t"
        :class="{ primary: income === !!i }"
        @tap="
          income = !!i;
          category = i ? '生活费' : '餐饮';
        "
      >
        {{ t }}
      </button>
    </view>
    <view class="card">
      <view @tap="open = true">
        <view class="sub">金额（元） · 点击输入</view>
        <view class="big">¥ {{ num || '0.00' }}</view>
      </view>
      <input v-model="note" maxlength="500" placeholder="添加备注…" />
    </view>
    <view class="grid">
      <button
        v-for="c in cats"
        :key="c"
        :class="{ primary: c === category }"
        @tap="category = c"
      >
        {{ c }}
      </button>
    </view>
    <view class="row">
      <picker
        :range="b.book.accounts"
        range-key="name"
        @change="account = Number($event.detail.value)"
      >
        {{ b.book.accounts[account]?.name }} ›
      </picker>
      <picker mode="date" :value="date" @change="date = $event.detail.value">
        {{ date }}
      </picker>
    </view>
    <button v-if="b.token" @tap="attach">
      {{ media ? '已附凭证 · 重新选择' : '拍照或选择凭证' }}
    </button>
    <view v-if="!income">
      <view class="sub">消费评价（可选）</view>
      <view class="row">
        <button
          v-for="r in ['值得', '一般', '冲动消费']"
          :key="r"
          :class="{ primary: rating === r }"
          @tap="rating = rating === r ? '' : r"
        >
          {{ r }}
        </button>
      </view>
    </view>
    <button class="primary" :disabled="b.busy" @tap="save(false)">
      {{ id ? '保存修改' : '保存账单' }}
    </button>
    <button v-if="!id" @tap="save(true)">保存并继续</button>
    <view v-if="open" class="mask">
      <!-- 微信端不依赖 .self，只有键盘外的独立区域响应关闭。 -->
      <view class="amount-backdrop" @tap="open = false"></view>
      <view class="sheet">
        <view class="row">
          <text>{{ category }} · 金额</text>
          <button @tap="open = false">×</button>
        </view>
        <view class="big">¥ {{ num || '0.00' }}</view>
        <view class="grid">
          <button
            v-for="x in keys"
            :key="x"
            :class="{ primary: x === '完成' }"
            @tap="press(x)"
          >
            {{ x }}
          </button>
        </view>
      </view>
    </view>
  </view>
</template>
<script setup>
import { ref, computed, watch } from 'vue';
import { onShow, onHide } from '@dcloudio/uni-app';
import { useBook, day, toast, mediaURL } from '../../store';
const b = useBook(),
  income = ref(false),
  category = ref('餐饮'),
  num = ref(''),
  note = ref(''),
  account = ref(0),
  date = ref(day()),
  id = ref(''),
  open = ref(false);
const media = ref(null),
  rating = ref('');
function attach() {
  const token = b.token;
  uni.chooseImage({
    count: 1,
    sourceType: ['album', 'camera'],
    success: (r) =>
      uni.uploadFile({
        url: mediaURL,
        filePath: r.tempFilePaths[0],
        name: 'file',
        header: { Authorization: 'Bearer ' + token },
        success: (x) => {
          if (token !== b.token) return;
          if (x.statusCode === 200) media.value = JSON.parse(x.data).id;
          else toast('仅支持 5MB 内 PNG/JPEG');
        },
        fail: () => toast('上传失败，请重试'),
      }),
  });
}
const keys = [
  '1',
  '2',
  '3',
  '⌫',
  '4',
  '5',
  '6',
  '清空',
  '7',
  '8',
  '9',
  '完成',
  '.',
  '0',
  '00',
];
const cats = computed(() =>
  income.value ? ['生活费', '兼职', '工资', '其他'] : b.book.categories,
);
function press(x) {
  if (x === '完成') {
    open.value = false;
    return;
  }
  let n =
    x === '⌫'
      ? num.value.slice(0, -1)
      : x === '清空'
        ? ''
        : (num.value + x).replace(/^0+(?=\d)/, '').replace(/^\./, '0.');
  if (/^\d{0,6}(\.\d{0,2})?$/.test(n)) num.value = n;
}
const draft = () => (b.token ? 'personal-draft:' + b.username : 'local-draft');
let active = false;
let owner = '';
function stash() {
  open.value = false;
  if (
    !id.value &&
    owner &&
    (num.value || note.value || media.value || rating.value)
  )
    uni.setStorageSync(owner, {
      num: num.value,
      rating: rating.value,
      media: media.value,
      note: note.value,
      account: account.value,
      date: date.value,
      category: category.value,
      income: income.value,
    });
}
function loadForm() {
  owner = draft();
  let x = b.edit || uni.getStorageSync(owner) || {};
  rating.value = x.rating || '';
  media.value = x.media || null;
  id.value = x.id || '';
  num.value = x.id ? (x.amount / 100).toFixed(2) : x.num || '';
  note.value = x.note || '';
  account.value = x.account || 0;
  date.value = x.date || day();
  category.value = x.category || '餐饮';
  income.value = x.id ? x.op === 'income' : !!x.income;
  b.edit = null;
}
onShow(() => {
  active = true;
  loadForm();
});
onHide(() => {
  stash();
  active = false;
});
watch(
  () => b.token,
  () => {
    if (active) {
      stash();
      loadForm();
    }
  },
);
async function save(again) {
  if (owner !== draft()) return;
  const editing = !!id.value;
  if (!Number(num.value)) {
    open.value = true;
    return;
  }
  if (
    await b.run({
      op: income.value ? 'income' : 'expense',
      amount: Math.round(Number(num.value) * 100),
      category: category.value,
      account: account.value,
      date: date.value,
      rating: rating.value,
      media: media.value,
      note: note.value,
      id: id.value,
    })
  ) {
    rating.value = '';
    media.value = null;
    b.month = date.value.slice(0, 7);
    id.value = num.value = note.value = '';
    if (!editing) uni.removeStorageSync(owner);
    toast('已保存');
    // #ifdef MP-WEIXIN
    uni.vibrateShort({ type: 'light' });
    // #endif
    if (!again) uni.switchTab({ url: '/pages/home/index' });
  }
}
</script>
<style scoped>
.row button {
  flex: 1;
}
.sheet .row button {
  flex: 0 0 44px;
  border-radius: 50%;
  margin: 0;
}
.grid .primary {
  grid-row: span 1;
}
.sheet .primary {
  grid-row: span 2;
}
.sheet {
  position: relative;
  animation: rise 0.18s ease-out;
}
.amount-backdrop {
  position: absolute;
  inset: 0;
}
@keyframes rise {
  from {
    transform: translateY(100%);
  }
}
</style>
