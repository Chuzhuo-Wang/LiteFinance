<template>
  <view class="page" :class="{ dark: b.dark }">
    <view class="card">
      <picker mode="date" :value="date" @change="date = $event.detail.value">
        {{ date }} ﹀
      </picker>
      <view class="grid">
        <button
          v-for="p in ['日', '周', '月', '年']"
          :key="p"
          :class="{ primary: p === period }"
          @tap="period = p"
        >
          {{ p }}
        </button>
      </view>
      <view class="sub">总支出</view>
      <view class="big">{{ b.money(data.expense) }}</view>
      <view>收入 {{ b.money(data.income) }}</view>
      <view class="row">
        <button
          v-for="t in ['柱形', '折线', '环形']"
          :key="t"
          :class="{ primary: mode === t }"
          @tap="mode = t"
        >
          {{ t }}
        </button>
      </view>
      <canvas
        v-if="!b.hide"
        id="trend"
        canvas-id="trend"
        style="width: 100%; height: 190px"
      ></canvas>
      <view v-else class="bars">
        <view v-for="t in data.trend" :key="t.label" class="col">
          <view class="bar" :style="{ height: t.height + 'px' }"></view>
          <text>{{ t.label }}</text>
        </view>
      </view>
    </view>
    <view class="card">
      <view class="title">消费排行</view>
      <view v-if="!data.rows.length">暂无消费</view>
      <view v-for="x in data.rows" :key="x.name">
        <view class="row">
          {{ x.name }}
          <text>{{ b.money(x.amount) }} · {{ x.pct }}%</text>
        </view>
        <progress :percent="x.pct" activeColor="#ffce37" />
      </view>
    </view>
    <view class="card">
      <view class="title">{{ date.slice(0, 7) }} · 成长报告</view>
      <view class="big">{{ report.score }}</view>
      <view v-if="report.change !== null">
        净支出较上月{{
          report.change === 0
            ? '持平'
            : (report.change > 0 ? '增加 ' : '减少 ') +
              Math.abs(report.change) +
              '%'
        }}
      </view>
      <view>{{ report.advice }}</view>
      <view class="sub">
        有效记录 {{ report.days }} 天 · 冲动消费 {{ b.money(report.impulse) }}
      </view>
    </view>
  </view>
</template>
<script setup>
import { computed, ref } from 'vue';
import { useBook, day } from '../../store';
import { analyze } from '../../domain/analyze';
const b = useBook(),
  date = ref(day()),
  period = ref('月');
const data = computed(() => analyze(b.book, date.value, period.value));
import Charts from '@qiun/ucharts';
import { watch, nextTick, getCurrentInstance } from 'vue';
import { onReady, onShow } from '@dcloudio/uni-app';
const mode = ref('柱形'),
  vm = getCurrentInstance().proxy;
function chart() {
  if (b.hide) return;
  nextTick(() =>
    uni
      .createSelectorQuery()
      .in(vm)
      .select('#trend')
      .boundingClientRect((r) => {
        if (!r?.width) return;
        const d = data.value;
        const ring = mode.value === '环形' && d.expense > 0;
        const color = b.dark ? '#eee' : '#595952';
        const options = {
          context: uni.createCanvasContext('trend', vm),
          width: r.width,
          height: 190,
          animation: false,
          legend: { show: false },
          dataLabel: false,
          color: [
            '#ffcf36',
            '#947de4',
            '#3fbaab',
            '#ff9576',
            '#6aaff0',
            '#a2a8ac',
          ],
          fontColor: color,
          background: 'transparent',
          type: ring ? 'ring' : mode.value === '折线' ? 'line' : 'column',
          xAxis: { fontColor: color },
          yAxis: { data: [{ min: 0, fontColor: color }] },
          extra: { ring: { ringWidth: 20 }, column: { width: 14 } },
          series: ring
            ? [
                {
                  data: d.rows.map((t) => ({
                    name: t.name,
                    value: t.amount / 100,
                  })),
                },
              ]
            : [{ name: '支出', data: d.trend.map((t) => t.amount / 100) }],
        };
        if (!ring) options.categories = d.trend.map((t) => String(t.label));
        new Charts(options);
      })
      .exec(),
  );
}
onReady(chart);
onShow(chart);
watch([mode, data, () => b.hide, () => b.dark], chart);
const report = computed(() => analyze(b.book, date.value, '月'));
</script>
<style scoped>
.bars {
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  margin-top: 20px;
}
.col {
  text-align: center;
  font-size: 11px;
  flex: 1;
}
.bar {
  background: #ffda52;
  border-radius: 5px;
  margin: 0 auto;
  width: 70%;
  max-width: 38px;
}
</style>
