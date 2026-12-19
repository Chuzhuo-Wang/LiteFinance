<script setup>
import { onLaunch } from '@dcloudio/uni-app';
import { useBook } from './store';
onLaunch(() => {
  const b = useBook();
  b.init();
  uni.onNetworkStatusChange((r) => {
    if (r.isConnected) b.refresh();
    else uni.showToast({ title: '离线浏览，保留草稿', icon: 'none' });
  });
});
</script>
<style lang="scss">
page {
  background: #f6f6f3;
  font: 15px/1.55 sans-serif;
  color: #202221;
}
.page {
  --card: white;
  --line: #efefec;
  --bg: #f6f6f3;
  --muted: #66665f;
  background: var(--bg);
  min-height: 100vh;
  padding: 16px;
  box-sizing: border-box;
}
.dark {
  --card: #252626;
  --line: #414141;
  --bg: #171818;
  --muted: #bebeb6;
  color: #fafaf5;
}
.card,
.hero,
.sheet {
  padding: 18px;
  background: var(--card);
  border-radius: 22px;
  margin-bottom: 14px;
}
.hero,
.primary {
  color: #202221;
  background: linear-gradient(115deg, #ffe784, #ffd343);
}
.title {
  font-size: 20px;
  font-weight: bold;
  margin-bottom: 12px;
}
.big {
  font-size: 32px;
  font-weight: bold;
  margin: 8px 0;
  overflow-wrap: anywhere;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 48px;
}
.hero picker {
  background: transparent;
  padding-left: 0;
  font-weight: 600;
}
.line {
  padding: 7px 0;
  border-bottom: 1px solid var(--line);
}
.sub {
  color: var(--muted);
  font-size: 13px;
}
button,
input,
picker,
textarea {
  font: inherit;
  border-radius: 14px;
  background: var(--line);
  color: inherit;
  padding: 12px;
  margin: 6px 0;
  box-sizing: border-box;
  min-height: 46px;
}
button:after {
  border: 0;
}
.primary {
  background: #ffda52;
  font-weight: bold;
}
.mask {
  position: fixed;
  inset: 0;
  bottom: var(--window-bottom, 0px);
  z-index: 10;
  background: #1117;
  display: flex;
  align-items: flex-end;
}
.sheet {
  width: 100%;
  margin: 0;
  border-radius: 26px 26px 0 0;
  padding-bottom: calc(20px + env(safe-area-inset-bottom));
  max-height: 86vh;
  overflow: auto;
  box-sizing: border-box;
}
.grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 7px;
}
.grid button {
  width: 100%;
  padding: 12px 2px;
}
</style>
