<template>
  <view class="auth-mask">
    <view style="position: absolute; inset: 0" @tap="close"></view>
    <view class="auth-panel" role="dialog" aria-label="个人账本">
      <view class="row">
        <text class="title">轻悦生活账</text>
        <button class="close" aria-label="关闭" :disabled="busy" @tap="close">
          ×
        </button>
      </view>
      <view class="sub">
        {{
          ticket
            ? '请在两分钟内登录或注册以绑定微信'
            : '登录个人账本，演示数据将单独保留'
        }}
      </view>
      <view class="tabs">
        <button
          v-for="(label, i) in ['登录', '注册']"
          :key="label"
          :disabled="busy"
          :class="{ chosen: register === !!i }"
          @tap="switchMode(!!i)"
        >
          {{ label }}
        </button>
      </view>
      <input
        v-model="user"
        :disabled="busy"
        maxlength="64"
        placeholder="用户名（至少 3 位）"
      />
      <input
        v-model="pwd"
        :disabled="busy"
        password
        placeholder="密码（至少 8 位）"
        @confirm="submit"
      />
      <input
        v-if="register"
        v-model="repeat"
        :disabled="busy"
        password
        placeholder="再次输入密码"
        @confirm="submit"
      />
      <view v-if="error" class="error">{{ error }}</view>
      <button class="primary" :loading="busy" :disabled="busy" @tap="submit">
        {{ register ? '注册并登录' : '登录个人账本' }}
      </button>
      <!-- #ifdef MP-WEIXIN -->
      <button v-if="!ticket" :disabled="busy" @tap="wxLogin">微信登录</button>
      <!-- #endif -->
    </view>
  </view>
</template>
<script setup>
import { ref, onBeforeUnmount } from 'vue';
let alive = true;
onBeforeUnmount(() => {
  alive = false;
});
import { useBook } from '../store';
const emit = defineEmits(['close']);
const b = useBook();
const user = ref(''),
  pwd = ref(''),
  repeat = ref(''),
  ticket = ref(''),
  error = ref('');
const busy = ref(false),
  register = ref(false);
function close() {
  if (!busy.value) emit('close');
}
function switchMode(value) {
  if (register.value === value) return;
  register.value = value;
  pwd.value = repeat.value = error.value = '';
}
async function submit() {
  if (busy.value) return;
  if (user.value.trim().length < 3) return (error.value = '用户名至少 3 位');
  if (pwd.value.length < 8) return (error.value = '密码至少 8 位');
  if (register.value && pwd.value !== repeat.value)
    return (error.value = '两次密码不一致');
  busy.value = true;
  error.value = '';
  try {
    await b.login(
      register.value ? 'register' : 'login',
      user.value.trim(),
      pwd.value,
      ticket.value,
      () => alive,
    );
    if (b.token) emit('close');
    else if (ticket.value) error.value = '绑定未完成，请重新点击微信登录';
    ticket.value = '';
  } finally {
    busy.value = false;
  }
}
// #ifdef MP-WEIXIN
function wxLogin() {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  uni.login({
    provider: 'weixin',
    success: async (r) => {
      try {
        ticket.value = (await b.wechat(r.code, () => alive)) || '';
        if (b.token) emit('close');
      } finally {
        busy.value = false;
      }
    },
    fail: () => {
      busy.value = false;
      error.value = '微信授权失败，请重试';
    },
  });
}
// #endif
</script>
<style scoped>
.auth-mask {
  position: fixed;
  inset: 0;
  bottom: var(--window-bottom, 0px);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(16, 17, 20, 0.48);
  padding: 16px;
}
.auth-panel {
  position: relative;
  width: 100%;
  max-width: 370px;
  max-height: 90%;
  overflow: auto;
  padding: 20px;
  box-sizing: border-box;
  background: var(--card);
  border-radius: 25px;
  box-shadow: 0 16px 48px #0002;
}
.title {
  margin: 0;
}
.close {
  margin: 0;
  padding: 0;
  width: 44px;
  min-height: 44px;
  line-height: 44px;
  font-size: 24px;
  border-radius: 50%;
}
.tabs {
  display: flex;
  padding: 4px;
  background: var(--line);
  border-radius: 16px;
  margin: 20px 0 14px;
}
.tabs button {
  flex: 1;
  margin: 0;
}
.chosen {
  background: var(--card);
  font-weight: 600;
  box-shadow: 0 2px 6px #0001;
}
input {
  margin: 10px 0;
  height: 50px;
}
.primary {
  margin: 18px 0 0;
}
.error {
  font-size: 13px;
  color: var(--muted);
}
</style>
