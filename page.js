// One synchronous page read. Read only the fields which describe the displayed results.
function snapshot(){
 const url=new URL(location.href);if(url.origin!=='https://s.taobao.com'||url.pathname!=='/search')return {outside:true};
 const cards=[...document.querySelectorAll('#content_items_wrapper [id^="item_id_"]')],clean=n=>(n?.textContent||'').replace(/\s+/g,' ').trim();
 const img=v=>{try{if(typeof v!=='string'||!v.trim())return '';const u=new URL(v,location.href);if(!['https:','http:'].includes(u.protocol)||!/(^|\.)alicdn\.com$/.test(u.hostname)||/(?:blank|loading|transparent)\.(gif|png)/i.test(u.pathname))return '';u.protocol='https:';return u.href}catch{return ''}};
 function props(e,visit){if(!e)return;let f=e[Object.keys(e).find(k=>k.startsWith('__reactFiber$')||k.startsWith('__reactInternalInstance$'))];for(let i=0;f&&i<12;i++,f=f.return){if(visit(f.memoizedProps||{}))return}}
 // The recommendation module caches both tabs, even when the category tab is selected.
 const hotBrands=[];const nav=[...document.querySelectorAll('[class*="navItem--"]')].find(n=>clean(n)==='热门品牌');
 const addBrand=v=>{if(typeof v==='string'){v=v.trim();if(v&&v.length<=60&&!hotBrands.includes(v)&&hotBrands.length<100)hotBrands.push(v)}};
 props(nav,p=>{const d=p.data;if(!Array.isArray(d?.giraffeGroup)||d.queryWord&&url.searchParams.get('q')&&d.queryWord!==url.searchParams.get('q'))return;
  const g=d.giraffeGroup.find(x=>x?.tabTitle==='热门品牌');if(!Array.isArray(g?.pictures))return;
  g.pictures.slice(0,100).forEach(x=>addBrand(x?.showText));return true
 });
 if(!hotBrands.length&&nav?.className.includes('active--')){
  const sibling=nav.closest('[class*="wrap--"]')?.nextElementSibling;
  sibling?.querySelectorAll('[class*="card--"] [class*="cardTitle--"]').forEach(n=>addBrand(clean(n)));
 }
 const records=[],seen=new Set,cardModes=new Set;
 for(const c of cards){const id=c.id.slice(8);if(!/^\d+$/.test(id)||seen.has(id))continue;seen.add(id);let d=null;
 props(c,p=>{if(String(p.data?.item_id)===id){d=p.data;if(p.sort)cardModes.add(String(p.sort));return true}});
 const pick=s=>c.querySelector(s),get=s=>clean(pick(s)),string=v=>typeof v==='string'||typeof v==='number'?String(v).trim():'';
 const raw=pick('[class*="title--"]'),frag=document.createElement('textarea');frag.innerHTML=string(d?.title).replace(/<[^>]*>/g,'');const title=raw?.getAttribute('title')||frag.value||clean(raw);
 const elems=[...c.querySelectorAll('img[class*="mainPic--"],img[class*="mainImg--"]')];const imageOf=n=>img(n?.getAttribute('data-src'))||img(n?.getAttribute('data-ks-lazyload'))||img(n?.currentSrc)||img(n?.src);
 const mainImage=imageOf(pick('img[class*="mainPic--"]'))||imageOf(elems[0])||img(d?.pic_path);
 const gallery=new Set([mainImage,...elems.map(imageOf)].filter(Boolean));
 const addList=obj=>{if(!obj||typeof obj!=='object')return;for(const k of ['imageList','images','picList','itemImages','auctionImages','picUrls','itemPicList','mainPicList','hoverPicList','pics','itemImgs','itemPics','mainPics','itemImageList','mainImages']){const l=obj[k];if(!Array.isArray(l))continue;for(const v of l.slice(0,50)){const u=img(typeof v==='string'?v:v?.url||v?.picUrl||v?.imageUrl||v?.pic_path||v?.src);if(u)gallery.add(u)}}};
 addList(d);props(pick('[class*="imageSwitch"]'),p=>{if('hoverDetailCardData' in p){addList(p.hoverDetailCardData);addList(p.hoverDetailCardData?.data);return true}});
 const ds=get('[class*="innerPriceWrapper"]').replace(/\s/g,''),price=string(d?.priceShow?.price)||ds||string(d?.price);
 const regionNode=pick('[class*="procity--"]');const region=regionNode?([...regionNode.children].map(clean).filter(Boolean).join(' ')||clean(regionNode)):'';
 const placement=d?.isP4p===true||d?.isP4p==='true'?'广告':d?.isP4p===false||d?.isP4p==='false'?'非广告':'未标注';let channel='未确认';try{const h=new URL(d?.auctionURL||c.href,location.href).hostname;if(h==='detail.tmall.com')channel='天猫';else if(h==='item.taobao.com')channel='淘宝'}catch{}
 records.push({id,title,placement,channel,video:d?.video?.videoUrl?'含视频素材':d&&'video' in d?'未提供视频':'未标注',price:/^\d+(?:\.\d+)?$/.test(price)?price:ds,priceNote:string(d?.priceShow?.priceDesc)||get('[class*="priceDesc--"]'),sales:get('[class*="realSales--"]')||string(d?.realSales),region:string(d?.procity)||region,shop:string(d?.shopInfo?.title)||get('[class*="shopNameText--"]'),mainImage,gallery:[...gallery],unloaded:Math.max(0,c.querySelectorAll('[class*="hoverCell"]').length-gallery.size),source:d?'cache':'dom',brand:string(d?.brandName),position:records.length+1});
 }
 const current=document.querySelector('.next-pagination .next-current,button.next-current'),label=current?.getAttribute('aria-label')||'',next=document.querySelector('button.next-next,button[aria-label^="下一页"]');
 const fp=new URLSearchParams(url.search);for(const k of ['page','s','spm','clientPreloadId','preLoadOrigin','ntoffset','bcoffset','p4ppushleft','timestamp','toPage'])fp.delete(k);fp.sort();
 const selected=[...document.querySelectorAll('[role="tab"][aria-selected="true"],.next-tabs-tab.active')].find(n=>/^(综合|销量|价格.*)$/.test(n.textContent.trim()));const sortName=selected?.textContent.trim()||(/sale/i.test(url.searchParams.get('sort')||'')?'销量':'综合');const mixed=(sortName==='销量'&&cardModes.has('_coefp'))||(sortName==='综合'&&cardModes.has('_sale'));return {hotBrands,mixed,confirmedMode:cardModes.size===1?[...cardModes][0]:'',sortName,q:url.searchParams.get('q')||'',fp:fp.toString()+'|order='+sortName,page:Number(label.match(/第\s*(\d+)页/)?.[1]||clean(current)||url.searchParams.get('page')||1),total:Number(label.match(/共\s*(\d+)页/)?.[1]||document.querySelector('.next-pagination-display')?.textContent.match(/\/\s*(\d+)/)?.[1]||0),next:next?(next.disabled||next.getAttribute('aria-disabled')==='true'?'end':'yes'):'unknown',blocked:!records.length&&/验证码|安全验证|滑块验证|请先登录/.test(document.body?.innerText||''),records};
}
function nextPage(){const b=document.querySelector('button.next-next,button[aria-label^="下一页"]');if(!b||b.disabled||b.getAttribute('aria-disabled')==='true')return false;b.click();return true}

function changeSearchSort(mode){
 if(location.origin!=='https://s.taobao.com'||location.pathname!=='/search'||!['综合','销量'].includes(mode))return {error:'请在淘宝搜索结果页切换排序。'};
 const code=mode==='销量'?'_sale':'_coefp';
 const options=[...document.querySelectorAll('[role="tab"],.next-tabs-tab')].filter(n=>n.textContent.trim()===mode&&n.getClientRects().length&&!n.closest('[aria-disabled="true"],[disabled]'));
 const button=options.find(n=>n.dataset.spm===code)||options.find(n=>n.closest('.next-tabs-nav'));
 if(!button)return {error:'页面上未找到可用的'+mode+'排序。'};
 const ids=[...document.querySelectorAll('#content_items_wrapper [id^="item_id_"]')].map(n=>n.id).join('|');
 const same=button.getAttribute('aria-selected')==='true'||button.classList.contains('active');
 if(!same)button.click();
 return {same,ids}
}
