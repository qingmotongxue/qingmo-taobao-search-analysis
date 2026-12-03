'use strict';

function salesUnit(sortName = live?.sortName) {
 return sortName === '销量' ? '收货人数' : '付款人数';
}

function readSales(text) {
 const normalized = String(text || '').normalize('NFKC').replace(/[,，\s]/g, '');
 const match = normalized.match(/^(\d+(?:\.\d+)?)(万|亿)?\+?人(付款|收货)$/u);
 if (!match) return { unit: '', minimum: null };
 const scale = match[2] === '亿' ? 1e8 : match[2] === '万' ? 1e4 : 1;
 const minimum = Math.round(Number(match[1]) * scale);
 return { unit: match[3] + '人数', minimum: Number.isSafeInteger(minimum) ? minimum : null };
}

function lowerSales(rows){let known=0,total=0;for(const p of rows)if(Number.isFinite(p.salesMin)){known++;total+=p.salesMin}return {value:known?total:null,known}}
function enrichRank(x,list,total){const subset=[...x.productIds].map(id=>byId.get(id)||list.find(p=>p.id===id)).filter(Boolean),s=lowerSales(subset);return {...x,products:x.productIds.size,images:x.urls.size,sales:s.value,known:s.known,share:s.value!==null&&total>0?s.value/total:null}}
function countMentions(hits) {
 const seen = new Set();
 let count = 0;
 for (const hit of hits) {
  const key = JSON.stringify([hit.identity || hit.src, hit.line, hit.term]);
  if (!seen.has(key)) { seen.add(key); count += hit.n; }
 }
 return count;
}

function compareDistribution(a,b,bySales) {
 if (bySales) {
  const amount = row => row.known ? row.s ?? row.sum : -1;
  const difference = amount(b) - amount(a);
  if (difference) return difference;
 }
 return b.n-a.n || a.label.localeCompare(b.label,'zh-CN');
}

function shownProducts(rows){const q=S.search.trim().toLowerCase();let list=rows.filter(p=>[p.title,p.shop,p.brand,p.region,p.id].some(x=>String(x||'').toLowerCase().includes(q)));if(S.productOrder==='frequency'){const counts=new Map(list.map(p=>[p.id,countMentions(p.hits)]));list.sort((a,b)=>counts.get(b.id)-counts.get(a.id))}if(S.productOrder==='price')list.sort((a,b)=>(a.price??Infinity)-(b.price??Infinity));if(S.productOrder==='sales')list.sort((a,b)=>(b.salesMin??-1)-(a.salesMin??-1));return list}
const dims={
 placement:['广告与非广告',p=>[p.placement||'未标注']],channel:['淘宝与天猫',p=>[p.channel||'未确认']],video:['视频素材',p=>[p.video||'未标注']],
 salesBand:['销量梯队',p=>[p.salesMin===null?'未显示':p.salesMin===0?'0':p.salesMin<100?'1–99 人':p.salesMin<1000?'100–999 人':p.salesMin<10000?'1000–9999 人':'1 万人及以上']],
 city:['省市分布',p=>[p.region||'未显示']],shop:['店铺分布',p=>[p.shop||'未显示']],
 offer:['价格说明',p=>[p.priceNote||'未标注优惠口径']],image:['商品图数',p=>[p.gallery.length+' 张']],
 type:['图上卖点类型',p=>[...new Set(p.hits.map(h=>h.type))].concat(p.hits.length?[]:['暂无可判定卖点'])],
 page:['首次出现页',p=>['第 '+p.page+' 页']],rank:['页内位置',p=>[p.position<=10?'第 1–10 位':p.position<=20?'第 11–20 位':p.position<=30?'第 21–30 位':'第 31 位及以后']]
};
function metricBlocks(list){
 const sales=lowerSales(list),volume=S.metric==='sales',base=volume?sales.value:list.length;
 const sellers=[...list].filter(p=>p.salesMin!==null).sort((a,b)=>b.salesMin-a.salesMin);
 const top=n=>pct(sum(sellers.slice(0,n),p=>p.salesMin),sales.value);
 let out='<section class="area"><header class="head"><h2>销量集中度</h2><small>当前样本</small></header><div class="facts"><div><b>'+top(1)+'</b><small>头部一件销量占比</small></div><div><b>'+top(5)+'</b><small>前五件销量占比</small></div><div><b>'+sales.known+'/'+list.length+'</b><small>有' + salesUnit() + '数据</small></div></div></section>';
 for(const [key,[title,get]] of Object.entries(dims)){
  const buckets=new Map;for(const p of list)for(const label of get(p)){let b=buckets.get(label);if(!b)buckets.set(label,b={label,n:0,sum:0,known:0});b.n++;if(p.salesMin!==null){b.known++;b.sum+=p.salesMin}}
  const entries=[...buckets.values()].sort((a,b)=>compareDistribution(a,b,volume)),full=S.openDims?.has(key);
  out+='<section class="area"><header class="head"><h2>'+esc(title)+'</h2><small>'+entries.length+' 组</small></header>'+entries.slice(0,full?entries.length:5).map(b=>{const v=volume?(b.known?b.sum:null):b.n;return staticRow('<span class="cat">'+esc(b.label)+'</span><span class="barbg"><i style="width:'+(base&&v?v*100/base:0)+'%"></i></span><span class="percent">'+(v==null?'—':short(v))+'<small>'+(v==null?'—':pct(v,base))+'</small></span>','barrow')}).join('')+(entries.length>5?btn('toggleDim',key,full?'收起':'全部 '+entries.length+' 组','allrows'):'')+(key==='type'?'<p class="micro">同一商品可宣传多类卖点，各行占比可重叠。</p>':'')+'</section>'
 }return out
}
