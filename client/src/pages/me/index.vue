<template>
  <view class="page" :class="{ dark: b.dark }">
    <view class="hero"
      ><view>{{ b.nickname || b.username || '本机演示账本' }} · 总资产</view
      ><view class="big">{{ b.money(b.assets) }}</view
      ><view
        >可用 {{ b.money(b.assets - saved) }} · 储蓄 {{ b.money(saved) }}</view
      ></view
    >
    <view class="card"
      ><view class="row"
        >深色模式<switch
          color="#e6b200"
          :checked="b.dark"
          @change="theme" /></view
      ><view class="row"
        >隐藏金额<switch
          color="#e6b200"
          :checked="b.hide"
          @change="b.hide = $event.detail.value" /></view
    ></view>
    <view class="card"
      ><view class="title">账户管理</view>
      <view class="row line" v-for="(a, i) in b.book.accounts" :key="a.name"
        >{{ a.name }}<text>{{ b.money(a.balance) }}</text
        ><text @tap="b.run({ op: 'archive', account: i })">{{
          a.archived ? '恢复' : '归档'
        }}</text></view
      >
      <view class="row line" v-for="c in b.book.categories.slice(6)" :key="c"
        >{{ c
        }}<picker
          :range="b.book.categories"
          @change="migrate(c, $event.detail.value)"
          >移至其他分类并删除 ›</picker
        ></view
      >
      <input v-model="name" placeholder="新账户或分类名称" /><view class="row"
        ><button @tap="run('account')">添加账户</button
        ><button @tap="run('category')">添加支出分类</button></view
      >
      <view class="row"
        ><picker
          range-key="name"
          :range="b.book.accounts"
          @change="from = Number($event.detail.value)"
          >{{ b.book.accounts[from]?.name }}</picker
        >
        转入
        <picker
          range-key="name"
          :range="b.book.accounts"
          @change="to = Number($event.detail.value)"
          >{{ b.book.accounts[to]?.name }}</picker
        ></view
      >
      <input v-model="num" type="digit" placeholder="转账金额" /><button
        class="primary"
        @tap="run('transfer')"
      >
        确认转账
      </button></view
    >
    <view class="card" v-if="!b.token"
      ><view class="title">登录个人账本</view>
      <!-- #ifdef MP-WEIXIN -->
      <button @tap="wxLogin">微信登录</button
      ><view v-if="ticket">请在两分钟内登录或注册以绑定微信</view>
      <!-- #endif -->
      <input v-model="user" placeholder="用户名（至少 3 位）" /><input
        password
        v-model="pwd"
        placeholder="密码（至少 8 位）"
      />
      <view class="row"
        ><button @tap="auth('register')">注册</button
        ><button class="primary" @tap="auth('login')">登录</button></view
      ><button @tap="reset">重置演示数据</button></view
    >
    <view class="card" v-else>
      <input v-model="nickname" placeholder="设置昵称" /><button
        @tap="b.profile(nickname)"
      >
        更新昵称
      </button>
      <input password v-model="oldPwd" placeholder="原密码" /><input
        password
        v-model="newPwd"
        placeholder="新密码（至少 8 位）"
      />
      <button @tap="changePassword">修改密码</button
      ><button @tap="b.logout()">退出登录</button></view
    >
  </view>
</template>
<script setup>
import { computed, ref } from 'vue'
import { useBook, toast } from '../../store'
const b = useBook(),
  from = ref(0),
  to = ref(1),
  name = ref(''),
  num = ref(''),
  user = ref(''),
  pwd = ref('')
const saved = computed(() => b.book.accounts.reduce((n, x) => n + x.saved, 0))
const nickname = ref(''),
  oldPwd = ref(''),
  newPwd = ref('')
async function changePassword() {
  await b.password(oldPwd.value, newPwd.value)
  oldPwd.value = newPwd.value = ''
}
function theme(e) {
  b.dark = e.detail.value
  uni.setStorageSync('dark', b.dark)
}
function migrate(name, index) {
  const to = b.book.categories[Number(index)]
  uni.showModal({
    title: '删除 ' + name + '？',
    content: '关联预算和账单移至 ' + to,
    success: (r) => {
      if (r.confirm) b.run({ op: 'migrate', name, to })
    },
  })
}
function reset() {
  uni.showModal({
    title: '重置本机演示账本？',
    success: (r) => {
      if (r.confirm) b.reset()
    },
  })
}
const ticket = ref('')
function wxLogin() {
  uni.login({
    provider: 'weixin',
    success: async (r) => {
      ticket.value = (await b.wechat(r.code)) || ''
    },
    fail: () => toast('微信授权失败'),
  })
}
async function auth(mode) {
  await b.login(mode, user.value, pwd.value, ticket.value)
  ticket.value = ''
  pwd.value = ''
  from.value = 0
  to.value = 1
}
async function run(op) {
  if (
    await b.run({
      op,
      account: from.value,
      to: to.value,
      name: name.value,
      amount: Math.round(Number(num.value) * 100),
    })
  ) {
    num.value = name.value = ''
    toast('已完成')
  }
}
</script>
