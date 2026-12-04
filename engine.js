'use strict';
const TAB=Number(new URL(location.href).searchParams.get('tab')),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ttlPage=15*60000,ttlOCR=30*86400000;
let legacy=null,resumeQueued=false,db,worker,flight=false,hold=false,active=true,epoch=0,restart=false,ourMove=false,live=null,target=1,first=1,pos=1,donePages=new Set,asset=new Map,owner=new Map,seenGoods=new Map,pageHits=0,ocrHits=0,reads=0,domN=0,gaps=0,err=0,msg='',lastRender=0,paintTimer=0;
let hotBrands=[];
let sourceIds='';
let pendingSort='',sortInfo='';
let requestedEarly=null,endState='unknown', collectionPhase='idle';
let ruleSource=BASE_RULES,rules=parseRules(BASE_RULES);
CABLE.push(['产品功能','防摔保护','防摔|抗摔|抗跌落'],['产品功能','镜头保护','镜头保护|镜头全包|镜头防护'],['产品功能','全包保护','全包|全包边'],['产品功能','磁吸','磁吸|磁力吸附'],['用户好处','防指纹','防指纹|不沾指纹'],['外观设计','透明外观','透明|高透'],['材质工艺','芳纶纤维','芳纶|凯夫拉']);
const typeMap={'材质成分':'材质工艺','功能表现':'产品功能','穿用体验':'用户好处','使用便利':'用户好处','款式设计':'外观设计','服务利益':'服务'};
const extra=[...CABLE,...COMMON_CLAIMS].map(([type,term,pat])=>[type,term,new RegExp(pat,'gi')]);
const normalizeURL=u=>{try{const v=new URL(u);return v.hostname+v.pathname.replace(/(\.(?:png|jpe?g|webp))_\d+x\d+[^/]*$/i,'$1')+v.search}catch{return ''}};
const pk=(l,p)=>JSON.stringify(['fields-v2',TAB,l.fp,first,l.seed,p]);
function request(store,method,arg){return new Promise((ok,no)=>{const t=db.transaction(store,method==='put'||method==='delete'?'readwrite':'readonly');const r=t.objectStore(store)[method](arg);t.oncomplete=()=>ok(r.result);t.onabort=t.onerror=()=>no(t.error||r.error)})}
async function openDB(){const r=indexedDB.open('qmSearchPanel12',1);r.onupgradeneeded=()=>{for(const s of ['pages','ocr']){const o=r.result.createObjectStore(s,{keyPath:'key'});o.createIndex('time','time')}};db=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});for(const [s,ttl] of [['pages',ttlPage],['ocr',ttlOCR]]){const t=db.transaction(s,'readwrite'),c=t.objectStore(s).index('time').openCursor(IDBKeyRange.upperBound(Date.now()-ttl));c.onsuccess=()=>{if(c.result){c.result.delete();c.result.continue()}}}}
async function openLegacy(){if(!indexedDB.databases)return;const all=await indexedDB.databases();if(!all.some(x=>x.name==='qingmoSearchImage'))return;const rq=indexedDB.open('qingmoSearchImage');legacy=await new Promise((ok,no)=>{rq.onsuccess=()=>ok(rq.result);rq.onerror=()=>no(rq.error)});if(!legacy.objectStoreNames.contains('rows')){legacy.close();legacy=null}}
async function readLegacy(keys,found){if(!legacy||!keys.length)return;await new Promise((ok,no)=>{const t=legacy.transaction('rows'),store=t.objectStore('rows');for(const key of keys){if(found.has(key))continue;const rq=store.get(key);rq.onsuccess=()=>{const r=rq.result;if(r?.state==='ok'&&typeof r.text==='string')found.set(key,{key,time:Date.now(),text:r.text,lines:[],hash:r.hash,legacy:true})}}t.oncomplete=ok;t.onerror=()=>no(t.error)})}
const safePg=n=>Math.min(100,Math.max(1,Number.isInteger(+n)?+n:1));
async function call(func,args=[]){let [r]=await chrome.scripting.executeScript({target:{tabId:TAB},world:'MAIN',func,args});if(!r?.result)throw Error('页面尚未就绪');return r.result}
function valid(e){return epoch===e&&active&&!hold}
function assetText(src){const a=asset.get(normalizeURL(src));return a?.bad?'本次识别失败 · '+a.bad:a?.text||''}
function quoteHits(src,r){
 if(!r||r.bad)return [];const h=[];const lines=r.lines?.length?r.lines:r.text.split('\n').map(text=>({text}));const layout=imageLayout(lines);for(const [line,l] of lines.entries()){
 if(l.omitFromRank)continue;const text=l.text||'',s=norm(text);if(!s)continue;let dict=new Map;for(const v of classify(text,rules)){dict.set(v.label,{type:v.label==='赠品'?'赠品':v.label==='买一送一'?'促销':typeMap[v.category]||v.category,term:v.label,n:v.n})}
 for(const [type,term,re] of extra){re.lastIndex=0;let n=0;for(const m of s.matchAll(re))if(!/(不支持|不可|不能|不建议|非|不具备|并不|不|没有|并非|仿|假)$/.test(s.slice(Math.max(0,m.index-8),m.index)))n++;if(n)dict.set(term,{type,term,n})}
 for(const spec of measuredClaims(s,live?.q||''))dict.set(spec.term,spec);
 if(!dict.size){const claim=layoutClaim(l,line,layout);if(claim)dict.set(claim.term,claim)}
 for(const v of dict.values())h.push({...v,line,src,identity:r.hash||normalizeURL(src),quote:text,box:l.box||null})}
 assignImageRoles(h,lines,layout);return h}
function refreshGoods(p){p.hits=p.gallery.flatMap(u=>quoteHits(u,asset.get(normalizeURL(u))))}
function setupRules(){const a=$('ruleInput');if(!a)return;a.value=ruleSource;$('saveRules').onclick=async()=>{try{const r=parseRules(a.value);await chrome.storage.local.set({rules:a.value});rules=r;ruleSource=a.value;P.forEach(refreshGoods);paint(true);$('ruleStatus').textContent='已重新归类'}catch(e){$('ruleStatus').textContent=e.message}}}
function paint(now=false){clearTimeout(paintTimer);if(!now&&performance.now()-lastRender<650){paintTimer=setTimeout(()=>paint(true),650);return}lastRender=performance.now();paintSiteSort();
 byId=seenGoods;P=[...byId.values()];allTypes=categoryTotals(grouped(P,'全部','')).map(r=>r.type);runInfo.first=first;runInfo.last=donePages.size?Math.max(...donePages):first;runInfo.q=live?.q||'';
 renderCollectionProgress({
   phase: collectionPhase, hasRange: !!live, message: msg,
   first, target, page: pos, total: owner.size, processed: asset.size,
   goods: P.length, ocrHits, pageHits, domN, gaps, err
 });
 $('pause').hidden=!flight&&!hold;$('pause').textContent=hold?'继续':'暂停';$('export').disabled=!P.length;
 // Keep form focus and drill-down stable while OCR progresses.
 if(!['query','ruleInput'].includes(document.activeElement?.id)||now&&!flight)show()
}
function mergeHotBrands(s){
 const next=[...new Set([...hotBrands,...(s.hotBrands||[])])];
 if(next.length!==hotBrands.length){hotBrands=next;for(const p of seenGoods.values())Object.assign(p,resolveBrand(p.brandField,p.title,p.shop,hotBrands))}
 return next.length
}
function addPage(s){watchSort();if(donePages.has(s.page))return;mergeHotBrands(s);
 for(const o of s.records){
 const old=seenGoods.get(o.id);let gallery=[...new Map([...(old?.gallery||[]),...o.gallery].map(u=>[normalizeURL(u),u])).values()];const shop=o.shop||'';
 const quantity=readSales(o.sales);
 const p={...o,src:o.mainImage,gallery,price:o.price!==''&&/^\d+(\.\d+)?$/.test(o.price)?+o.price:null,priceText:o.price,salesText:o.sales,salesMin:quantity.unit===salesUnit(s.sortName)?quantity.minimum:null,salesUnit:quantity.unit,displayMinimum:quantity.minimum,province:o.region?.split(/\s+/)[0]||'未标注',brandField:o.brand,...resolveBrand(o.brand,o.title,shop,hotBrands),position:old?.position||o.position,page:old?.page||s.page,pages:[...new Set([...(old?.pages||[]),s.page])]};
 refreshGoods(p);seenGoods.set(p.id,p);for(const u of p.gallery){const k=normalizeURL(u);if(!owner.has(k))owner.set(k,{url:u,ids:new Set});owner.get(k).ids.add(p.id)}if(o.source==='dom')domN++;gaps+=o.unloaded||0
 }donePages.add(s.page);endState=s.next;pos=s.page;paint(true)}
async function ensureOCR(){if(!worker){const u=f=>chrome.runtime.getURL('vendor/'+f);worker=await Tesseract.createWorker('chi_sim+eng',1,{workerPath:u('worker.min.js'),workerBlobURL:false,corePath:u('tesseract-core-lstm.wasm.js'),langPath:u(''),cacheMethod:'none',errorHandler:e=>console.warn(e)});await worker.setParameters({tessedit_pageseg_mode:'11'})}return worker}
async function readCanvas(worker,canvas,image,mode,hash){
 const out=(await worker.recognize(canvas,{tessedit_pageseg_mode:mode},{text:true,blocks:true})).data;
 const lines=(out.blocks||[]).flatMap(block=>block.paragraphs.flatMap(p=>p.lines.map(l=>readImageLine(l,canvas,image))));
 return {hash,text:out.text.trim(),lines};
}
function needsSecondRead(url,record){
 return record.scanVersion!==2 && !record.bad && !quoteHits(url,record).length;
}
function chooseSecondRead(url,first,retry){
 const hits=quoteHits(url,retry);
 const reliable=hits.some(hit=>retry.lines[hit.line]?.confidence>=60);
 if(!reliable)return {...first,layoutChecked:true};
 // Retain the full transcript but count only well-read lines from the retry.
 const lines=retry.lines.map(line=>line.confidence>=60 ? line : {...line,omitFromRank:true});
 return {...retry,lines,layoutChecked:true};
}
async function recognize(url,prior){const res=await fetch(url,{cache:'force-cache',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(18000)});if(!res.ok)throw Error('HTTP '+res.status);const b=await res.blob();if(b.size>16e6)throw Error('图片过大');const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
 const known=[...asset.values()].find(r=>r.hash===hash&&!needsSecondRead(url,r));if(known)return {...known,hash};
 const im=await createImageBitmap(b);let c=document.createElement('canvas');try{const scale=Math.min(2,1200/im.width,2200/im.height);c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);
 const w=await ensureOCR();
 const first=prior?.hash===hash ? prior : await readCanvas(w,c,im,'11',hash);
 if(!needsSecondRead(url,first))return first;
 try{
  let best=chooseSecondRead(url,first,await readCanvas(w,c,im,'6',hash));
  if(!quoteHits(url,best).length){
   const banners=await readBanners(w,c,im,hash);
   const candidate=chooseSecondRead(url,best,banners);
   // A crop can add evidence without losing the middle of the original transcript.
   if(quoteHits(url,candidate).length){
    const originalLines=best.lines?.length?best.lines:best.text.split('\n').map(text=>({text}));
    const additions=candidate.lines.filter(line=>!line.omitFromRank);
    // Replace overlapping readings, avoiding duplicates if rules are later edited.
    const retained=originalLines.filter(line=>!additions.some(other=>sameOcrLine(line,other)));
    const lines=[...retained,...additions];
    best={...candidate,lines,text:lines.map(line=>line.text).join('\n')};
   }
  }
  return {...best,scanVersion:2};
 }catch(error){console.warn('补读未完成',error);return first}

 }finally{im.close();c.width=c.height=1}}
async function images(e){
 collectionPhase='recognizing';msg='第 '+pos+' 页 · 正在读取图片识别缓存';paint(true);
 const pending=[...owner.entries()].filter(([k])=>!asset.has(k));const savedKeys=pending.map(x=>x[0]);const cached=await new Promise((ok,no)=>{const tx=db.transaction('ocr'),store=tx.objectStore('ocr'),out=new Map;for(const k of savedKeys){const r=store.get(k);r.onsuccess=()=>{if(r.result&&Date.now()-r.result.time<ttlOCR)out.set(k,r.result)}}tx.oncomplete=()=>ok(out);tx.onerror=()=>no(tx.error)});
 await readLegacy(savedKeys,cached);
 for(const [k,r] of cached){if(!valid(e))return;if(needsSecondRead(owner.get(k).url,r))continue;asset.set(k,r);ocrHits++;for(const id of owner.get(k).ids)refreshGoods(seenGoods.get(id))}paint(true);
 for(const [k,x] of pending){if(!valid(e)||pos<Math.min(target,live.total||100)&&endState!=='end')return;if(asset.has(k))continue;msg='第 '+pos+' 页 · 正在识别新素材';paint();let r;try{r={...await recognize(x.url,cached.get(k)),time:Date.now(),key:k};reads++;await request('ocr','put',r).catch(error=>console.warn('OCR 缓存写入失败',error))}catch(ex){r=cached.get(k)||{text:'',bad:String(ex.message||ex)}}if(!valid(e))return;if(r.bad)err++;asset.set(k,r);for(const id of x.ids)refreshGoods(seenGoods.get(id));paint()}
}
async function stable(e,expected,oldIds){let prev='',stable=0;for(let i=0;i<22&&valid(e);i++){let s=await call(snapshot).catch(()=>null);if(s?.outside)return s;if(s?.blocked)throw Error('请在原淘宝页完成验证或登录。');if(s?.records.length&&!s.mixed&&(!expected||s.page===expected)){let sig=s.records.map(x=>x.id).join();if(!oldIds||sig!==oldIds){const fields=JSON.stringify([s.fp,s.page,...s.records.map(r=>[r.id,r.title,r.price,r.sales,r.region,r.shop])]);
 if(prev===fields)stable++;else stable=0;prev=fields;
 const populated=s.records.filter(r=>r.title&&r.price&&r.shop&&r.sales).length;
 if(stable>=1&&(populated>=s.records.length*.8||i>=7)){sourceIds=s.records.map(r=>'item_id_'+r.id).join('|');return s}}}await sleep(i<4?240:500)}if(valid(e))throw Error('没有读到稳定的新结果列表，请核对原页后继续。')}
async function navigateTo(pg,e){let s=await stable(e);while(valid(e)&&s?.page<pg){if(s.fp!==live.fp||s.next!=='yes')throw Error('未确认下一页或筛选条件已变。');const was=s;ourMove=true;try{await call(nextPage);s=await stable(e,was.page+1,was.records.map(x=>x.id).join());if(s?.outside||s?.fp!==live.fp)throw Error('搜索条件已经改变，已停止翻页。')}finally{ourMove=false}}if(valid(e)&&s?.page!==pg)throw Error('页码与任务不一致，已停止翻页。');return s}
async function begin(resetRun=true){if(pendingSort)return;if(flight){if(resetRun){restart=true;epoch++}return}flight=true;hold=false;const e=++epoch;try{
 const tab=await chrome.tabs.get(TAB);active=tab.active;if(!active){collectionPhase=live?'paused':'idle';return}const u=new URL(tab.url);if(u.origin!=='https://s.taobao.com'||u.pathname!=='/search'){clearData();msg='在淘宝搜索一个关键词，结果出现后会自动采集。';return}
 if(resetRun||!live){const previous=live,span=Math.max(0,target-first);clearData();collectionPhase='reading';msg='正在读取整页搜索缓存…';paint(true);let s=await stable(e);if(!valid(e))return;if(!s||s.outside){collectionPhase='idle';msg='等待淘宝搜索结果页。';return}first=s.page;target=previous?.q===s.q&&previous?.sortName!==s.sortName?Math.min(100,s.total||100,first+span):first;if(requestedEarly!==null){target=Math.max(first,safePg(requestedEarly));requestedEarly=null}$('endPage').value=target;$('endPage').min=first;const signature=JSON.stringify(s.hotBrands||[])+JSON.stringify(s.records.map(x=>[x.id,x.price,x.sales,x.mainImage,x.shop,x.title,x.region,x.gallery,x.priceNote,x.brand,x.placement,x.channel,x.video]));const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(signature));s.seed=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');live={q:s.q,fp:s.fp,seed:s.seed,total:s.total,sortName:s.sortName};
 const k=pk(live,first),saved=await request('pages','get',k);if(saved&&Date.now()-saved.time<ttlPage){pageHits++;addPage(saved.page)}else {await request('pages','put',{key:k,time:Date.now(),page:s});addPage(s)}}
 while(valid(e)){
 if(pos>=Math.min(target,live.total||100)||pos>=100||endState==='end'){await images(e);if(!valid(e)||pos>=Math.min(target,live.total||100)||pos>=100||endState==='end')break;continue}let pg=pos+1,k=pk(live,pg);
 collectionPhase='reading';msg='读取第 '+pg+' 页…';paint(true);
 let saved=await request('pages','get',k);if(!valid(e))break;if(saved&&Date.now()-saved.time<ttlPage){pageHits++;addPage(saved.page);continue}
 const s=await navigateTo(pg,e);if(!valid(e))break;await request('pages','put',{key:k,time:Date.now(),page:s});addPage(s)
 }
 if(valid(e)){collectionPhase='complete';msg='已完成第 '+first+(pos>first?'–'+pos:'')+' 页 · 卖点已自动归类'}
 }catch(ex){if(valid(e)){collectionPhase='error';msg=String(ex.message||ex);hold=true;paint(true)}}finally{if(worker){await worker.terminate().catch(()=>{});worker=null}flight=false;if(hold&&!msg)msg='已暂停';paint(true);if(pendingSort){restart=false;resumeQueued=false}else if(restart&&active){restart=false;resumeQueued=false;begin(true)}else if(resumeQueued&&active){resumeQueued=false;begin(!live)}}}
function clearData(){hotBrands=[];collectionPhase='idle';live=null;donePages=new Set;asset=new Map;owner=new Map;seenGoods=new Map;P=[];byId=seenGoods;pageHits=ocrHits=reads=domN=gaps=err=0;reset();productLimit=30}
$('endPage').onchange=()=>{if(!live){requestedEarly=safePg($('endPage').value);$('endPage').value=requestedEarly;return}const end=Math.max(first,safePg($('endPage').value));target=end;$('endPage').value=end;if(end<pos){target=pos;$('endPage').value=pos;msg='已采至第 '+pos+' 页，已保留这些结果。';if(flight){hold=true;epoch++;collectionPhase='paused'}paint(true);return}if(!flight&&!hold&&end>pos)begin(false)};
$('endPage').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}};
$('pause').onclick=()=>{if(hold){if(flight){resumeQueued=true;msg='正在恢复…'}else{hold=false;begin(!live)}}else{hold=true;epoch++;collectionPhase='paused';msg='已暂停，已识别素材保留在本机。';paint(true)}};
chrome.tabs.onActivated.addListener(info=>{chrome.tabs.get(TAB).then(t=>{if(info.windowId!==t.windowId)return;active=info.tabId===TAB;if(!active){epoch++;hold=true;collectionPhase='paused';msg='已离开结果标签，采集暂停。';paint(true)}else if(!live||hold&&msg.includes('离开'))begin(true)}).catch(()=>{})});
let navTimer,sortPort=null,binding=null;
function paintSiteSort(){
 for(const b of document.querySelectorAll('[data-site-sort]')){
  const on=live?.sortName===b.dataset.siteSort;
  b.setAttribute('aria-pressed',String(on));b.classList.toggle('on',on);
  b.disabled=!!pendingSort||!live||!active;
 }
 $('sortNote').hidden=!sortInfo;$('sortNote').textContent=sortInfo;
}
for(const b of document.querySelectorAll('[data-site-sort]'))b.onclick=async()=>{
 if(pendingSort||!live||!active)return;
 const mode=b.dataset.siteSort;pendingSort=mode;sortInfo='正在切换淘宝排序…';clearTimeout(navTimer);paintSiteSort();
 let touched=false,confirmed=false;
 try{
  if(!(await chrome.tabs.get(TAB)).active)throw Error('请先回到当前淘宝搜索页。');
  const r=await call(changeSearchSort,[mode]);if(r.error)throw Error(r.error);
  if(r.same&&live?.sortName===mode){sortInfo='';return}
  touched=true;epoch++;restart=false;resumeQueued=false;hold=true;collectionPhase='paused';paint(true);
  // Wait for the new cards as well as the native selected tab. A site can update them separately.
  for(let i=0;i<16&&active;i++){
   await sleep(i<4?260:650);
   const s=await call(snapshot).catch(()=>null);
   if(s?.outside||s?.blocked)break;
   if(!s?.records?.length||s.mixed||s.sortName!==mode)continue;
   const ids=s.records.map(x=>'item_id_'+x.id).join('|');
   if(r.same||ids!==r.ids||s.confirmedMode===(mode==='销量'?'_sale':'_coefp')){confirmed=true;break}
  }
  if(!confirmed)throw Error('尚未确认淘宝已更新结果。请在原页核对排序，或再次点选。');
  sortInfo='';
 }catch(e){sortInfo=e.message||'切换未完成，请核对淘宝页面。';if(touched)msg=sortInfo}
 finally{pendingSort='';paintSiteSort();if(confirmed&&active){begin(true)}}
};
function scheduleSync(){if(!active||ourMove||pendingSort)return;clearTimeout(navTimer);navTimer=setTimeout(()=>{if(active&&!ourMove&&!pendingSort){begin(true)}},420)}
async function watchSort(){if(sortPort||binding||!TAB)return;binding=true;try{
 await chrome.scripting.executeScript({target:{tabId:TAB},files:['sort-watch.js']});const port=chrome.tabs.connect(TAB,{name:'qm-search-view'});sortPort=port;
 port.onMessage.addListener(m=>{if(m.change==='brands'&&active&&!pendingSort&&live){
 const run=epoch;call(snapshot).then(s=>{if(run===epoch&&live&&s.fp===live.fp&&s.hotBrands?.some(b=>!hotBrands.includes(b))){mergeHotBrands(s);paint(true)}}).catch(()=>{})
 }else if(m.change==='fields'&&live&&!ourMove&&!pendingSort){
 const current=live;call(snapshot).then(s=>{
  if(live!==current||ourMove||pendingSort||s.fp!==current.fp||s.page!==pos)return;
  if(s.records.some(r=>{const p=seenGoods.get(r.id);return p&&[r.sales!==p.salesText,r.price!==p.priceText,r.shop!==p.shop,r.region!==p.region,r.title!==p.title].some(Boolean)}))scheduleSync()
 }).catch(()=>{})
 }else if(m.change==='mode'||m.change==='results'&&m.ids!==sourceIds)scheduleSync()});port.onDisconnect.addListener(()=>{void chrome.runtime.lastError;if(port===sortPort)sortPort=null})
 }catch{}finally{binding=null}}
chrome.tabs.onUpdated.addListener((id,c)=>{if(id!==TAB)return;if(c.status==='complete'){watchSort();if(live&&!ourMove&&!pendingSort){
 const current=live;call(snapshot).then(s=>{if(live===current&&!ourMove&&(s.outside||s.fp!==current.fp||s.page===pos&&s.records?.some(r=>!seenGoods.has(r.id))))scheduleSync()}).catch(()=>{})
 }}if(c.url)scheduleSync()});
window.addEventListener('pagehide',()=>{sortPort?.disconnect();clearTimeout(navTimer)});
function download(){const kind=$('csvKind').value;const files={
 goods:['商品明细',[['页码','位置','商品ID','标题','主图','价格','价格说明','销量原文','地域','店铺名','品牌','品牌识别依据','图片数','卖点','人数口径','人数下限'],...shownProducts(filtered()).map(p=>[p.pages.join('/'),p.position,p.id,p.title,p.src,p.priceText,p.priceNote,p.salesText,p.region,p.shop,p.brand||'未确认',p.brandBasis,p.gallery.length,[...new Set(p.hits.map(h=>h.term))].join(' / '),p.salesUnit,p.displayMinimum])]],
 ranks:['卖点汇总',[['卖点','类型','频次','销量（'+salesUnit()+'下限）','销量占比','有销量数据商品数','命中商品数','命中图片数'],...grouped(P,'全部','').map(r=>[r.term,r.type,r.mentions,r.sales,r.share===null?'':pct(r.share,1),r.known,r.products,r.images])]],
 groups:['分类汇总',[['类型','商品数','图片数','提及次数'],...categoryTotals(grouped(P,'全部','')).map(r=>[r.type,r.products.size,r.images.size,r.mentions])]],
 proof:['逐图明细',[['图片','商品ID','状态','卖点','OCR原文'],...[...owner].map(([k,v])=>{const r=asset.get(k),hits=quoteHits(v.url,r);return {count:countMentions(hits),row:[v.url,[...v.ids].join('/'),imageResult(r,hits),[...new Set(hits.map(h=>h.term))].join('/'),r?.text||'']}}).sort((a,b)=>b.count-a.count).map(entry=>entry.row)]]};const [name,table]=files[kind];const fmt=v=>{let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};const url=URL.createObjectURL(new Blob(['\ufeff'+table.map(r=>r.map(fmt).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=(live.q+'-'+name).replace(/[<>:"/\\|?*]/g,'_')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
$('export').onclick=download;
(async()=>{await openDB();await openLegacy().catch(()=>{});const v=await chrome.storage.local.get('rules');if(v.rules){ruleSource=v.rules;rules=parseRules(ruleSource)}if(!Number.isInteger(TAB)||TAB<=0){msg='请从淘宝页面工具栏打开侧边栏。';paint(true);return}await watchSort();await begin(true)})().catch(e=>{collectionPhase='error';msg=String(e.message||e);paint(true)});
