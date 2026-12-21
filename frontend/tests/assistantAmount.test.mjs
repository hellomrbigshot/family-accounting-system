import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clearAmounts } from '../src/utils/assistantAmount.ts'

test('明确的金额或常用消费简写可以逐笔对应', () => {
  for (const text of ['午饭28，晚饭120', '咖啡 28 元、打车￥120', '理发花了28，杂货120块钱']) {
    assert.ok(clearAmounts(text, [{ amount: 28 }, { amount: 120 }]), text)
  }
  assert.ok(clearAmounts('停车费 2.50', [{ amount: 2.5 }]))
})
test('数量、日期、编号、非消费和不确定语义须核对', () => {
  for (const text of ['2个人吃饭', '今天买了3杯咖啡', '12月买了件衣服', '房间12', '吃饭人头2',
    '发票123', '支出第2', '午饭预算28', '午饭没花28元', '昨天午饭28吗', '午饭-28', '午饭28元？', '午饭28.005元']) {
    assert.equal(clearAmounts(text, [{ amount: Number(text.match(/\d+(?:\.\d+)?/)[0]) }]), false, text)
  }
})
test('模型不能重复使用同一数字或交换两笔金额', () => {
  assert.equal(clearAmounts('咖啡20', [{ amount: 20 }, { amount: 20 }]), false)
  assert.equal(clearAmounts('咖啡20，打车12', [{ amount: 12 }, { amount: 20 }]), false)
})
