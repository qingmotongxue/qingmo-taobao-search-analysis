// Isolated-world observer. Exists only while a panel is connected to this tab.
(()=>{if(globalThis.__qmSortInstalled)return;globalThis.__qmSortInstalled=true;
 chrome.runtime.onConnect.addListener(port=>{if(port.name!=='qm-search-view')return;
 const state=()=>{const tab=[...document.querySelectorAll('[role="tab"][aria-selected="true"],.next-tabs-tab.active')].find(n=>/^(综合|销量|价格.*)$/.test(n.textContent.trim()));const cards=[...document.querySelectorAll('#content_items_wrapper [id^="item_id_"]')];
 const ids=cards.map(c=>c.id).join('|');
 const facts=cards.map(c=>['realSales--','innerPriceWrapper','shopNameText--','procity--','title--'].map(k=>c.querySelector('[class*="'+k+'"]')?.textContent.trim()||'').join('~')).join('|');
 return {mode:tab?.textContent.trim()||'',ids,facts}};
 function brandStamp(){const nav=[...document.querySelectorAll('[class*="navItem--"]')].find(n=>n.textContent.trim()==='热门品牌');return nav?(nav.className.includes('active--')?nav.closest('[class*="wrap--"]')?.nextElementSibling?.textContent.slice(0,600)||'active':'available'):''}
 let brands=brandStamp(),brandTimer=0;function signalBrands(){clearTimeout(brandTimer);brandTimer=setTimeout(()=>{const b=brandStamp();if(b&&b!==brands)port.postMessage({change:'brands'});brands=b},300)}
 let last=state(),timer=0;
 function sample(){const s=state();if(!s.ids)return;const modeChanged=s.mode!==last.mode,idsChanged=s.ids!==last.ids;
 if(modeChanged){port.postMessage({mode:s.mode,change:'mode'})}
 if(!idsChanged&&s.facts!==last.facts&&!modeChanged)port.postMessage({change:'fields'});
 if(idsChanged){port.postMessage({mode:s.mode,change:'results',ids:s.ids})}
 last=s}
 function arm(ms=220){if(!timer)timer=setTimeout(()=>{timer=0;sample()},ms)}
 function click(ev){const t=ev.target.closest?.('[role="tab"],.next-tabs-tab');if(t&&/^(综合|销量|价格.*)$/.test(t.textContent.trim())){arm()}}
 const ob=new MutationObserver(rs=>{if(rs.some(r=>r.type==='childList'&&(r.target.closest?.('[class*="navTabs--"],[class*="cardTitle--"]')||[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('[class*="navItem--"],[class*="cardTitle--"]')||n.querySelector('[class*="navItem--"],[class*="cardTitle--"]'))))))signalBrands();
 for(const r of rs){if(r.type==='attributes'&&r.attributeName==='aria-selected'||(r.target.nodeType===1?r.target:r.target.parentElement)?.closest('#content_items_wrapper,.next-tabs-nav')||[...r.addedNodes].some(n=>n.nodeType===1&&(n.id==='content_items_wrapper'||n.querySelector?.('#content_items_wrapper')))){arm();return}}});
 ob.observe(document.documentElement,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['aria-selected','id']});document.addEventListener('click',click,true);port.onDisconnect.addListener(()=>{ob.disconnect();clearTimeout(brandTimer);clearTimeout(timer);document.removeEventListener('click',click,true)})
 })})();
