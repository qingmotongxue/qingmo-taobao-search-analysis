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
  for (const file of ['icons','rules','cable','metrics','coverage','ui','layout-rules','engine']) {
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

test('按原图字高和阅读顺序补提词库外原句，排除品牌、价格和低置信度文字', () => {
  const ctx = panelContext();
  const line = (text,y,heightPx,confidence=95) => ({
    text, box:[.05,y,.75,.06], heightPx, confidence,
  });
  ctx.record = {lines:[
    line('柔光不刺眼',.35,30), line('锁住整夜水分',.21,29),
    line('新品官方旗舰店',.02,42), line('到手价 99',.1,50),
    line('避免刮花',.12,30,32), line('戴起来更服帖',.6,15),
  ]};
  const hits = JSON.parse(vm.runInContext("JSON.stringify(quoteHits('img',record))",ctx));
  assert.deepEqual(hits.map(h => [h.term,h.role,h.heightPx]),[
    ['柔光不刺眼','副卖点',30], ['锁住整夜水分','主卖点',29], ['戴起来更服帖','副卖点',15],
  ]);
  ctx.record={text:'[品牌]\n一按即开\n￥99\n样品\n一次下单\n戴起来更服帖'};
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(quoteHits('img',record).map(h=>h.term))",ctx)),['一按即开']);
  const px=vm.runInContext("readImageLine({text:'测试',bbox:{x0:5,x1:45,y0:0,y1:84},words:[{symbols:[{text:'测',bbox:{y0:0,y1:66}}]}]}, {width:1200,height:1200},{height:600}).heightPx",ctx);
  assert.equal(px,33);
});

test('补读成功只采用一份原文，低置信度补读回退到第一次结果', () => {
  const ctx=panelContext();
  ctx.initialRecord={text:'原始文字',lines:[]};
  for(const [confidence,expected] of [[86,'小胸友好'],[21,'原始文字']]){
    ctx.retry={text:'小胸友好',lines:[{text:'小胸友好',confidence}]};
    const result=vm.runInContext("chooseSecondRead('test',initialRecord,retry)",ctx);
    assert.equal(result.text,expected);
    assert.equal(result.layoutChecked,true);
    ctx.result=result;
    assert.equal(vm.runInContext("needsSecondRead('test',result)",ctx),false);
  }
});
