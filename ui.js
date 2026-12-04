Object.assign(paths,{filter:'<path d="M3 6h7m5 0h6M3 12h2m5 0h11M3 18h10m5 0h3"/><circle cx="12.5" cy="6" r="2"/><circle cx="7.5" cy="12" r="2"/><circle cx="15.5" cy="18" r="2"/>',image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.6"/><path d="m3 17 5-4 4 3 4-6 5 5"/>',back:'<path d="M20 12H4m7-7-7 7 7 7"/>'});
const $=s=>document.getElementById(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let P=[],byId=new Map,allTypes=[]; const runInfo={q:'',first:1,last:1};
const BANDS=[['b0','5 元以下','<5',p=>p!==null&&p<5],['b1','5 至不足 10 元','5–10',p=>p>=5&&p<10],['b2','10 至不足 20 元','10–20',p=>p>=10&&p<20],['b3','20 至不足 50 元','20–50',p=>p>=20&&p<50],['b4','50 元及以上','≥50',p=>p>=50],['unknown','价格未显示','未显示',p=>p===null]];
const pages={points:['卖点分析','scan'],products:['商品原图','image'],market:['市场分布','chart']},flabel={brand:'品牌',province:'地域',band:'价格带'},uniq=a=>[...new Set(a)],sum=(a,fn)=>a.reduce((s,x)=>s+fn(x),0),fmt=n=>Number(n).toLocaleString('zh-CN'),short=n=>n>=1e4?(n/1e4).toFixed(2).replace(/\.?0+$/,'')+'万':fmt(n);
const S={tab:'points',panelFilter:false,scope:{band:'',brand:'',province:''},role:'全部',type:'',sort:'mentions',more:false,metric:'products',brandMore:false,search:'',productOrder:'frequency',history:[]};
const types=['全部','主卖点','副卖点'],brand=p=>p.brand||'未确认',pct=(n,den)=>den?(100*n/den).toFixed(1).replace(/\.0$/,'')+'%':'—';
const btn=(a,v,html,cls='',attr='')=>'<button type="button" data-a="'+esc(a)+'" data-v="'+esc(v)+'" class="'+cls+'" '+attr+'>'+html+'</button>';
const link=(a,v,t)=>btn(a,v,esc(t)+icon('right'),'link');
const opts=(arr,sel)=>arr.map(([v,t])=>'<option value="'+esc(v)+'"'+(v===sel?' selected':'')+'>'+esc(t)+'</option>').join('');
const select=(id,label,arr,value)=>'<select class="select" id="'+id+'" aria-label="'+label+'">'+opts(arr,value)+'</select>';
const seg=(a,values,value)=>'<div class="seg">'+values.map(([v,label])=>btn(a,v,esc(label),v===value?'on':'','aria-pressed="'+(v===value)+'"')).join('')+'</div>';
const tag=(t,cls='')=>'<span class="tag '+cls+'">'+esc(t)+'</span>';
const rtag=t=>tag(t,t==='主卖点'?'primary':t==='副卖点'?'secondary':'missing');
const pic=(p,load='lazy',src=p.src)=>src?'<img loading="'+load+'" referrerpolicy="no-referrer" decoding="async" src="'+esc(src)+'" alt="'+esc(p.title)+'">':'<span class="micro">无主图</span>';
const sectionHead=(title,right='')=>'<header class="head"><h2>'+esc(title)+'</h2>'+right+'</header>';
const filtered=()=>P.filter(p=>(!S.extraScope||dims[S.extraScope.field][1](p).includes(S.extraScope.value))&&(!S.scope.brand||brand(p)===S.scope.brand)&&(!S.scope.province||p.province===S.scope.province)&&(!S.scope.band||BANDS.find(b=>b[0]===S.scope.band)[3](p.price)));
const scopeLabel=(field,v)=>field==='band'?BANDS.find(b=>b[0]===v)?.[1]:v;
function grouped(rows,role=S.role,type=S.type){
 const map=new Map();
 for(const p of rows)for(const hit of p.hits){if(role!=='全部'&&hit.role!==role||type&&hit.type!==type)continue;
  if(!map.has(hit.term))map.set(hit.term,{term:hit.term,type:hit.type,productIds:new Set(),urls:new Set(),mentions:0,evidence:[],positions:new Set()});
  const item=map.get(hit.term);item.productIds.add(p.id);item.urls.add(hit.identity||hit.src);const k=JSON.stringify([hit.identity||hit.src,hit.line,hit.term]);if(!item.positions.has(k)){item.positions.add(k);item.mentions+=hit.n}item.evidence.push({p,hit});
 }
 const total=lowerSales(rows).value;return [...map.values()].map(x=>enrichRank(x,rows,total)).sort((a,b)=>(b[S.sort]??-1)-(a[S.sort]??-1)||b.mentions-a.mentions||b.products-a.products||a.term.localeCompare(b.term,'zh-CN'));
}
function updateSample(){
 const first=P.find(p=>p.src);
 $('sampleName').textContent=runInfo.q||'淘宝搜索';
 $('sampleScope').textContent=P.length ? P.length+' 件商品 · '+owner.size+' 张素材'+(live?.sortName?' · '+live.sortName+'排序':'') : '等待读取商品';
 const thumb=$('coverThumb');thumb.hidden=!first;
 if(first){if(thumb.dataset.v!==first.id||thumb.dataset.source!==first.src){
  thumb.dataset.a='product';thumb.dataset.v=first.id;thumb.dataset.source=first.src;
  thumb.setAttribute('aria-label','查看当前样本的首件商品');thumb.innerHTML=pic(first,'eager');
 }}else{delete thumb.dataset.v;delete thumb.dataset.source;thumb.replaceChildren()}
}
function empty(msg,action='reset'){return '<div class="empty"><b>没有符合条件的结果</b>'+esc(msg)+link(action,'','清除筛选')+'</div>'}
function rankArea(list){
 const ranks=grouped(list),shown=S.more?ranks:ranks.slice(0,5);
 const tools=select('rankSort','卖点排序口径',[['mentions','按频次'],['sales','按销量']],S.sort);
 const head=sectionHead('卖点排行','<div class="ranktools">'+tools+'</div>');
 const toolbar='<div class="filterline">'+seg('role',types.map(x=>[x,x]),S.role)+select('type','卖点类型',[['','全部类型'],...allTypes.map(t=>[t,t])],S.type)+'</div>';
 const normMax=Math.max(0.000001,...ranks.map(r=>r[S.sort]||0));
 const used=new Set();
 const body=shown.map((r,i)=>{
  const target=r.evidence.find(e=>!used.has(e.p.id)&&e.hit.role==='主卖点')||r.evidence.find(e=>!used.has(e.p.id))||r.evidence[0];used.add(target.p.id);
  const source=btn('clip',target.p.id,'<span class="imwrap">'+pic(target.p,'lazy',target.hit.src)+'</span>','rankpic','data-hit="'+target.p.hits.indexOf(target.hit)+'" aria-label="打开'+esc(r.term)+'的原图并定位文字" title="查看图上原句"');
  const label=btn('point',r.term,'<span class="rname">'+esc(r.term)+'</span><span class="rbar"><i style="width:'+Math.min(100,100*r[S.sort]/normMax)+'%"></i></span>','ranklabel','title="'+pct(r[S.sort],normMax)+' · 点击查看原始证据" aria-label="查看'+esc(r.term)+'的全部原图证据"');
  return '<div class="rr rrow"><div class="rankcell"><span class="ordinal">'+String(i+1).padStart(2,'0')+'</span>'+source+label+'</div>'+['mentions','sales','share'].map(k=>btn('point',r.term,k==='mentions'?fmt(r.mentions):k==='sales'?(r.sales===null?'—':short(r.sales)):(r.share===null?'—':pct(r.share,1)),'quantity '+(S.sort===k?'strong':''),'title="'+esc(k==='mentions'?'去重图文中的出现次数':k==='sales'?'已知'+salesUnit()+'下限合计 '+(r.sales??'未知')+'，有数据 '+r.known+' / '+r.products+' 件':'该卖点销量占当前样本已知销量的比例')+'"')).join('')+'</div>'
 }).join('');
 const table='<div class="ranktable"><div class="rr rhead"><span>原图 / 卖点</span><span>频次</span><span>销量</span><span>占比</span></div>'+body+'</div>';
 return '<section class="area">'+head+toolbar+coverageSummary(list)+'<p class="metricNote">销量按命中商品去重，采用页面的'+salesUnit()+'下限。占比以当前样本的已知销量为分母。</p>'+(ranks.length?table+(ranks.length>5?btn('more','',S.more?'收起排行':'查看全部 '+ranks.length+' 个卖点','allrows'):''):empty('当前筛选下没有命中卖点，可查看逐图结果。','resetRank'))+'</section>';
}
function clips(list){
 const used=new Set(),samples=[];
 for(const theme of grouped(list)){const hit=theme.evidence.find(e=>!used.has(e.p.id));if(hit){used.add(hit.p.id);samples.push(hit)}if(samples.length===3)break}
 if(!samples.length)return '';
 return '<section class="area">'+sectionHead('对应原图',link('tab','products','全部原图'))+'<div class="clips">'+samples.map(({p,hit})=>btn('clip',p.id,'<div class="imwrap">'+pic(p,'lazy',hit.src)+'</div><strong title="'+esc(hit.quote)+'">'+esc(hit.quote)+'</strong><small>'+esc(hit.term)+'</small>','clip','data-hit="'+p.hits.indexOf(hit)+'"')).join('')+'</div></section>';
}
function categoryTotals(ranks) {
 const totals = new Map();
 for (const row of ranks) {
  const category = totals.get(row.type) || {type:row.type, mentions:0, products:new Set(), images:new Set()};
  category.mentions += row.mentions;
  for (const id of row.productIds) category.products.add(id);
  for (const image of row.urls) category.images.add(image);
  totals.set(row.type, category);
 }
 return [...totals.values()].sort((a,b) => b.mentions-a.mentions || a.type.localeCompare(b.type,'zh-CN'));
}
function typesArea(rows){
 const counts = categoryTotals(grouped(rows,S.role,''));
 const maximum = Math.max(1, ...counts.map(row => row.mentions));
 const items = counts.map(({type,mentions}) => btn('pickType',type,
  '<span class="typename">'+esc(type)+'</span><span class="typecount">'+mentions+' 次</span><i class="typebar" aria-hidden="true"><i style="width:'+100*mentions/maximum+'%"></i></i>','typerow')).join('');
 return '<section class="area">'+sectionHead('卖点类型','<span class="micro">卖点频次</span>')+'<div class="types">'+items+'</div></section>';
}
function scopeUI(){
 const sets=onDemandFilterOptions();
 function onDemandFilterOptions(){
  if(!S.panelFilter||S.history.length)return {};
  return Object.fromEntries(['band','brand','province'].map(field=>[field,distr(P,field).sort((a,b)=>compareDistribution(a,b,false)).map(r=>[r.id,r.label])]));
 }
 const on=S.panelFilter&&!S.history.length;
 $('filterBtn').innerHTML=icon('filter')+'筛选';$('filterBtn').setAttribute('aria-expanded',String(on));
 $('filterbox').hidden=!on;if(on)$('filterbox').innerHTML=Object.keys(flabel).map(k=>'<label>'+flabel[k]+select('f-'+k,'筛选'+flabel[k],[['','全部'],...sets[k]],S.scope[k])+'</label>').join('');
 const flags=Object.entries(S.scope).filter(([,v])=>v);
 $('active').hidden=!flags.length||!!S.history.length;if(flags.length)$('active').innerHTML=flags.map(([k,v])=>btn('remove',k,esc(flabel[k]+' · '+scopeLabel(k,v))+icon('x'),'pill')).join('');
 if(S.extraScope&&!S.history.length){$('active').hidden=false;if(!flags.length)$('active').replaceChildren();$('active').insertAdjacentHTML('beforeend',btn('clearSegment','',esc(dims[S.extraScope.field][0]+' · '+S.extraScope.value)+icon('x'),'pill'))}
}
let productLimit=30;function productList(rows){
 const list=shownProducts(rows);
 $('productCount').textContent=list.length+' 件';
 $('productList').innerHTML=list.length?list.slice(0,productLimit).map(p=>btn('product',p.id,'<span class="imwrap">'+pic(p)+'</span><span><strong>'+esc(p.title)+'</strong><span class="meta"><span class="price">¥'+esc(p.price??'—')+'</span>'+(p.priceNote?'<span class="priceNote">'+esc(p.priceNote)+'</span>':'')+esc(p.salesText)+'</span><span class="meta">'+esc(p.region)+' · '+esc(p.shop)+'</span></span>'+icon('right'),'productrow')).join('')+(list.length>productLimit?btn('moreProducts','','再显示 30 件','allrows'):''):empty('试试别的关键词或商品范围。');
}
function productsPage(){return '<section class="area">'+sectionHead('商品与主图','<div class="sheettools"><span class="micro" id="productCount"></span>'+btn('xlsx','','导出 Excel','mini','title="导出当前筛选的全部商品（含主图链接）"')+'</div>')+'<div class="searchbar"><label class="field">'+icon('search')+'<input id="query" type="search" aria-label="搜索商品、店铺或品牌" value="'+esc(S.search)+'" placeholder="搜商品、店铺或品牌"></label>'+select('productOrder','商品排序',[['frequency','按卖点频次'],['source','原采集顺序'],['sales',salesUnit()+'下限降序'],['price','价格升序']],S.productOrder)+'</div><div id="productList" class="plist"></div></section>'}
const qValue=r=>S.metric==='products'?r.n:r.s;
function distr(list,field){
 const groups=field==='band'?BANDS.map(b=>[b[0],b[1]]):uniq(list.map(p=>field==='brand'?brand(p):p.province)).map(n=>[n,n]);
 const values=groups.map(([id,label])=>{const rows=list.filter(p=>field==='band'?BANDS.find(b=>b[0]===id)[3](p.price):(field==='brand'?brand(p):p.province)===id);
 return {id,label,n:rows.length,known:lowerSales(rows).known,s:sum(rows,p=>p.salesMin||0)}});
 return values.sort((a,b)=>compareDistribution(a,b,S.metric==='sales'));
}
function staticRow(html,cls){return '<div class="staticRow '+cls+'">'+html+'</div>'}
function market(list){
 const total=S.metric==='products'?list.length:sum(list,p=>p.salesMin||0),bands=distr(list,'band'),rgn=distr(list,'province'),br=distr(list,'brand'),max=Math.max(1,...bands.map(qValue));
 
 const shares=r=>S.metric==='sales'&&!r.known?'<span class="percent">—<small>未知</small></span>':'<span class="percent">'+short(qValue(r))+'<small>'+pct(qValue(r),total)+'</small></span>';
 const present=bands.filter(r=>r.n>0),emptyBands=bands.filter(r=>!r.n);
 const bars=present.map(r=>staticRow(
  '<span class="bandname">'+esc(r.id==='unknown'?'未显示':BANDS.find(b=>b[0]===r.id)[2]+' 元')+'</span>'+
  '<span class="bandtrack"><i style="width:'+qValue(r)*100/Math.max(1,total)+'%"></i></span>'+
  '<span class="bandcount">'+(S.metric==='sales'&&!r.known?'—':short(qValue(r)))+'</span><span class="bandpct">'+(S.metric==='sales'&&!r.known?'—':pct(qValue(r),total))+'</span>',
  'bandrow'+(qValue(r)===max?' lead':''))).join('');
 const emptyNote=emptyBands.length?'<details class="emptybands"><summary>空价格带（'+emptyBands.length+'）</summary><p>'+emptyBands.map(r=>esc(r.label)+' · 0').join('　')+'</p></details>':'';
 const palette=['#585bc9','#9494da','#63a6a1','#e7b569','#a7b5d4','#b08db7','#95ab85','#c99781'];
 return '<section class="area market-intro">'+sectionHead('市场分布', '<span class="samplesize">'+list.length+' 件商品</span>')+seg('metric',[['products','按商品数'],['sales','按'+salesUnit()+'下限']],S.metric)+(S.metric==='sales'?'<p class="weightnote">'+salesUnit()+'下限合计 '+(lowerSales(list).known?fmt(total):'—')+'，可统计 '+lowerSales(list).known+' / '+list.length+' 件。</p>':'')+'</section>'+
 '<section class="area price-area">'+sectionHead('价格带分布','<span class="micro">商品展示价</span>')+'<div class="bandlist">'+bars+'</div><div class="bandfoot">'+emptyNote+'<span>区间含下限，不含上限</span></div></section>'+
 '<section class="area">'+sectionHead('地域分布','<span class="micro">搜索卡片所示省份</span>')+rgn.map(r=>staticRow('<span class="cat">'+esc(r.label)+'</span><span class="barbg"><i style="width:'+qValue(r)*100/Math.max(1,total)+'%"></i></span>'+shares(r),'barrow')).join('')+'</section>'+
 '<section class="area">'+sectionHead('品牌占比','<span class="micro">'+list.filter(p=>!p.brand).length+' 件未确认</span>')+'<div class="brandline" aria-hidden="true">'+br.map((r,i)=>'<i style="width:'+qValue(r)*100/Math.max(1,total)+'%;background:'+(r.id==='未确认'?'#d5d7e1':palette[i%palette.length])+'"></i>').join('')+'</div>'+br.slice(0,S.brandMore?br.length:5).map((r,i)=>staticRow('<span class="key"><i style="background:'+(r.id==='未确认'?'#d5d7e1':palette[i%palette.length])+'"></i><span class="cat">'+esc(r.label)+'</span></span>'+shares(r),'brandrow')).join('')+(br.length>5?btn('brands','',''+(S.brandMore?'收起':'查看全部品牌分类'),'allrows'):'')+'<p class="micro">优先使用商品品牌字段，再核对热门品牌与标题、旗舰店名。品牌不明单列。</p>'+ (hotBrands.length?'<details class="emptybands"><summary>本次热门品牌（'+hotBrands.length+'）</summary><p>'+hotBrands.map(esc).join(' · ')+'</p></details>':'')+'</section>';
}
const back=label=>'<div class="back">'+btn('back','',icon('back')+'返回','')+'<span>'+esc(label)+'</span></div>';
function pointDetail(list,term){
 const r=grouped(list).find(r=>r.term===term);if(!r)return back('卖点原文')+empty('这个卖点当前没有证据。');
 return back('卖点原文')+'<section class="area">'+sectionHead(r.term,tag(r.type,'type'))+'<div class="facts">'+[['涉及商品',r.products],['命中图片',r.images],['图上提及',r.mentions]].map(([k,v])=>'<div><b>'+v+'</b><small>'+k+'</small></div>').join('')+'</div><p class="micro">点击 OCR 原句即可核对图中文字位置。主次来自同一张图内文字框高度的比较。</p></section><section class="area">'+sectionHead('逐图证据')+[...r.evidence].sort((a,b)=>b.hit.n-a.hit.n).map(({p,hit})=>btn('clip',p.id,'<span class="imwrap">'+pic(p,'lazy',hit.src)+'</span><span><strong>'+esc(hit.quote)+'</strong><span class="pills">'+rtag(hit.role)+'<span class="micro">'+hit.n+' 次</span></span><span class="meta">'+esc(p.shop)+' · ¥'+(p.price??'—')+'</span></span>'+icon('right'),'evidrow','data-hit="'+p.hits.indexOf(hit)+'"')).join('')+'</section>';
}
function productDetail(screen){
 const p=byId.get(screen.id);if(!p)return back('商品');const h=p.hits[screen.hit],src=h?.src||screen.src||p.src,rect=h?.box,marker=rect?'<span class="boxmark" style="left:'+100*rect[0]+'%;top:'+100*rect[1]+'%;width:'+100*rect[2]+'%;height:'+100*rect[3]+'%"></span>':'';
 const imageHits=p.hits.map((h,i)=>({h,i})).filter(({h})=>normalizeURL(h.src)===normalizeURL(src));
 return back('商品原图 · 第 '+esc(p.position)+' 位')+'<section class="area"><h2 class="detailname">'+esc(p.title)+'</h2><div class="detailsprice"><b>¥'+(p.price??'—')+'</b>'+(p.priceNote?'<span class="priceNote">'+esc(p.priceNote)+'</span>':'')+'<span>'+esc(p.salesText)+'</span>· '+esc(p.region)+'</div><p class="micro">店铺 · '+esc(p.shop)+'</p><figure class="pictureDetail" id="pictureDetail">'+pic(p,'eager',src)+marker+'</figure><div class="gallery">'+p.gallery.map((u,i)=>btn('clip',p.id,'图 '+(i+1),'mini','data-hit="-1" data-src="'+esc(u)+'"')).join('')+'</div><div class="origlink"><span>搜索页主图 · '+(rect?'已定位 OCR 原句':'原始画面')+'</span><a href="'+esc(src)+'" target="_blank" rel="noopener noreferrer">打开来源图片</a></div><div class="micro">品牌 · '+esc(brand(p))+'。'+esc(p.brandBasis||'当前资料没有足够的品牌归属依据。')+'</div></section><section class="area">'+sectionHead('图上卖点','<span class="micro">OCR 命中原句</span>')+(imageHits.length?imageHits.sort((a,b)=>b.h.n-a.h.n).map(({h,i})=>btn('mark',i,'<span class="pills">'+rtag(h.role)+tag(h.type,'type')+(h.heightPx?tag('字高约 '+h.heightPx+' px',''): '')+'<span class="micro">'+esc(h.term)+' · '+h.n+' 次</span></span><strong>'+esc(h.quote)+'</strong>','markbtn'+(screen.hit===i?' sel':''),'aria-pressed="'+(screen.hit===i)+'"')).join(''):'<p class="micro">'+imageResult(asset.get(normalizeURL(src)),[])+'。</p>')+'<details class="raw"><summary>查看完整 OCR 文本</summary><div class="rawtext">'+esc(assetText(src)||'暂无识别文字')+'</div></details></section>';
}
function info(){return back('数据说明')+'<section class="area">'+sectionHead('数据与分类口径')+'<dl class="method"><dt>商品来源</dt><dd>整页读取淘宝已加载的搜索结果缓存。缓存字段不足时在同一次读取中补充卡片字段。页面没有加载的轮播素材不会逐件触发，缺口列在进度区。</dd><dt>卖点与原图</dt><dd>先匹配词库，再从显著位置或靠前的文字行中提取描述操作、功能或使用效果的原句。主副按同图可判定的命中行比较字高，接近时优先上方、左侧。新图显示按原图折算的估算字高。缺少位置的旧缓存可按 OCR 行序补提文案，主次依据不足时计入「全部」。</dd><dt>市场分布</dt><dd>商品按 ID 去重，提及按素材与文字行去重。综合排序按付款人数下限加权，销量排序按收货人数下限加权，未显示的销量不计权重，不能据此推算精确销量。</dd></dl><details class="raw"><summary>编辑通用词库</summary><p>每行使用 分类|卖点|同义词1,同义词2。保存后自动重算。</p><textarea id="ruleInput"></textarea><button id="saveRules" class="mini">保存词库</button><small id="ruleStatus"></small></details></section>'}
function reset(){S.extraScope=null;Object.assign(S.scope,{band:'',brand:'',province:''});Object.assign(S,{role:'全部',type:'',search:'',more:false,history:[]})}
function show(){
 const list=filtered(),screen=S.history.at(-1);scopeUI();updateSample();document.querySelector('.panel').classList.toggle('inDetail',!!screen);
 $('tabs').innerHTML=Object.entries(pages).map(([k,[v,ic]])=>btn('tab',k,icon(ic)+v,'tab'+(S.tab===k?' on':''),S.tab===k?'aria-current="page"':'')).join('');
 if(screen){$('view').innerHTML=screen.page==='info'?info():screen.page==='coverage'?coverageDetail(list,screen):screen.page==='point'?pointDetail(list,screen.term):productDetail(screen);if(screen.page==='info')setupRules();return}
 if(!P.length){$('view').innerHTML='<div class="empty">等待当前淘宝搜索结果。</div>';return}if(!list.length){$('view').innerHTML='<section class="area">'+empty('这个样本范围内没有商品。')+'</section>';return}
 $('view').innerHTML=S.tab==='points'?rankArea(list)+clips(list)+typesArea(list):S.tab==='market'?market(list)+metricBlocks(list):productsPage();
 if(S.tab==='products')productList(list);
}
function page(tab){S.tab=tab;S.history=[];S.panelFilter=false;show();$('scroll').scrollTop=0}
function drill(screen){S.history.push({...screen,restore:$('scroll').scrollTop});show();$('scroll').scrollTop=0;$('view').querySelector('[data-a="back"]')?.focus({preventScroll:true})}
function pop(){const x=S.history.pop();show();$('scroll').scrollTop=x?.restore||0}
function filterClick(k,v){S.scope[k]=v;S.role='全部';S.type='';S.more=false;page('points')}
function action(a,v,n){switch(a){
 case 'xlsx':exportProductBook(n);break;case 'clearSegment':S.extraScope=null;show();break;case 'toggleDim':if(!S.openDims)S.openDims=new Set;if(S.openDims.has(v))S.openDims.delete(v);else S.openDims.add(v);show();break;case 'moreProducts':productLimit+=30;productList(filtered());break;case 'tab':page(v);break;case 'filter':S.history=[];S.panelFilter=!S.panelFilter;show();$('scroll').scrollTop=0;break;
 case 'coverage':drill({page:'coverage'});break;
 case 'moreCoverage':S.history.at(-1).limit=(S.history.at(-1).limit||30)+30;show();break;
 case 'info':if(S.history.at(-1)?.page!=='info')drill({page:'info'});break;case 'back':pop();break;
 case 'reset':reset();show();break;case 'remove':S.scope[v]='';S.more=false;show();break;
 case 'role':S.role=v;S.more=false;show();break;case 'pickType':S.type=v;S.more=false;show();$('scroll').scrollTop=0;break;
 case 'resetRank':S.role='全部';S.type='';show();break;case 'more':S.more=!S.more;show();break;
 case 'point':drill({page:'point',term:v});break;
 case 'product':case 'clip':drill({page:'product',id:v,src:n.dataset.src||'',hit:a==='clip'?Number(n.dataset.hit):-1});break;
 case 'mark':S.history.at(-1).hit=Number(v);show();$('pictureDetail').scrollIntoView({block:'nearest'});break;
 case 'metric':S.metric=v;show();break;case 'brands':S.brandMore=!S.brandMore;show();break;
}}
document.addEventListener('click',e=>{const n=e.target.closest('[data-a]');if(n&&!n.disabled)action(n.dataset.a,n.dataset.v||'',n)});
document.addEventListener('change',e=>{const n=e.target;if(n.id.startsWith('f-')){S.scope[n.id.slice(2)]=n.value;S.more=false;show()}else if(n.id==='type'){S.type=n.value;S.more=false;show()}else if(n.id==='rankSort'){S.sort=n.value;show()}else if(n.id==='productOrder'){S.productOrder=n.value;productList(filtered())}});
document.addEventListener('input',e=>{if(e.target.id==='query'){S.search=e.target.value;productList(filtered())}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(S.history.length)pop();else if(S.panelFilter){S.panelFilter=false;show()}}});
$('infoBtn').innerHTML=icon('info');show();
