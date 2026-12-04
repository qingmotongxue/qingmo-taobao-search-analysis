const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function panelContext() {
  const event = {addListener() {}};
  const element = {setAttribute() {}, replaceChildren() {}, dataset:{}, classList:{toggle() {}}};
  const context = vm.createContext({
    URL, location:{href:'https://example.test/?tab=1'},
    document:{getElementById:() => element, querySelector:() => element, querySelectorAll:() => [], addEventListener() {}},
    chrome:{tabs:{onActivated:event, onUpdated:event}},
    indexedDB:{open:() => ({})}, window:{addEventListener() {}},
  });
  for (const file of ['icons','rules','cable','metrics','coverage','ui','engine']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file+'.js'),'utf8'), context);
  }
  return context;
}

test('48 张图逐张可查，频次、图数及主次筛选分别计算', () => {
  const ctx = panelContext();
  const check = expression => JSON.parse(vm.runInContext('JSON.stringify('+expression+')', ctx));
  vm.runInContext(`
    for(let i=0;i<48;i++){
      const url='https://example.test/'+i+'.png';
      const p={id:String(i),title:'测试',gallery:[url],src:url};
      const record=i<6 ? {text:'包邮包邮',lines:[{text:'包邮包邮',box:[0,0,.2,.03]}]} :
        i===6 ? {text:'包邮',lines:[{text:'包邮',box:[0,0,.2,.01]}]} :
        i===7 ? {text:'包邮\\n现货',lines:[]} :
        i<37 ? {text:'样品'} : i<45 ? {text:''} : i<47 ? {bad:'网络错误'} : null;
      if(record)asset.set(normalizeURL(url),record);
      refreshGoods(p);P.push(p);
    }
    P.push({...P[0],id:'共用素材的商品'});
  `,ctx);
  assert.deepEqual(check("Object.fromEntries(rankCoverage(P,'全部','').counts)"),
    {'命中卖点':8,'有文字未命中':29,'未识别出文字':8,'识别失败':2,'待识别':1});
  assert.deepEqual(check("grouped(P).map(r=>[r.term,r.mentions,r.images,r.products])"),
    [['包邮',14,8,9],['现货',1,1,1]]);
  assert.deepEqual(check("P[6].hits.concat(P[7].hits).map(h=>h.role)"),Array(3).fill('主次未定'));
  assert.deepEqual(check("Object.fromEntries(rankCoverage(P,'主卖点','').counts)"),
    {'命中卖点':6,'筛选已排除':2,'有文字未命中':29,'未识别出文字':8,'识别失败':2,'待识别':1});
  assert.equal(check("rankCoverage(P,'全部','其他').counts.get('筛选已排除')"),8);
  assert.match(check("coverageSummary(P)"),/本排行命中 8 \/ 48 张图/);
  assert.equal(check("(coverageDetail(P,{limit:60}).match(/data-a=\"clip\"/g)||[]).length"),48);
});
