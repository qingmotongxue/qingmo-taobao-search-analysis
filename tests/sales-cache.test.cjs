const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const metrics = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'metrics.js'), 'utf8'), metrics);

test('按搜索排序分开付款和收货，旧缓存中的原文也能重新解析', () => {
  for (const [sort, raw, expected] of [
    ['综合', '100万+人付款', 1000000],
    ['销量', '10万+人收货', 100000],
    ['销量', '1.2 万+ 人收货', 12000],
    ['销量', '0人收货', 0],
    ['销量', '3000人付款', null],
    ['综合', '10万+人收货', null],
    ['销量', '本月行业热销', null],
    ['综合', '2万+人看过', null],
  ]) {
    const quantity = metrics.readSales(raw);
    const result = quantity.unit === metrics.salesUnit(sort) ? quantity.minimum : null;
    assert.equal(result, expected, raw);
  }
  assert.equal(metrics.lowerSales([{salesMin: null}]).value, null);
  assert.equal(metrics.lowerSales([{salesMin: 0}]).value, 0);
});
