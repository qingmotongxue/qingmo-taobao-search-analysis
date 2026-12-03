'use strict';
(()=>{
 if(globalThis.__qmSearchEntry133)return;
 globalThis.__qmSearchEntry133=true;
 const selector='button#productCompareEntryId';
 let original=null,button=null,observer,frame=0;
 function sync(){
  frame=0;
  if(original?.isConnected && button?.isConnected && button.nextElementSibling===original && location.pathname==='/search')return;
  if(button&&!button.isConnected)button=null;
  const previous=original;
  previous?.removeAttribute('data-qm-replaced');
  original=location.pathname==='/search'?document.querySelector(selector):null;
  if(!original){button?.remove();button=null;return}
  const old=document.querySelector('button#qm-search-panel-entry');
  button=old||button||document.createElement('button');
  button.type='button';button.id='qm-search-panel-entry';
  button.textContent='卖点分析';button.title='打开青墨同学-搜索页分析侧栏';
  button.dataset.qmEntryVersion=chrome.runtime.getManifest().version;
  button.removeEventListener('click',open,true);button.addEventListener('click',open,true);
  if(button.nextElementSibling!==original)original.before(button);
  original.setAttribute('data-qm-replaced','');
 }
 function open(ev){ev.preventDefault();ev.stopImmediatePropagation();if(!ev.isTrusted)return;
  const clicked=ev.currentTarget;
   const report=()=>{clicked.dataset.qmOpen='failed';clicked.title='未能打开侧栏，请点击浏览器工具栏里的青墨同学-搜索页分析图标'};
   try{chrome.runtime.sendMessage({kind:'qm.openSearchPanel'},r=>{if(chrome.runtime.lastError||!r?.ok)report();else {clicked.dataset.qmOpen='opened';clicked.title='已打开青墨同学-搜索页分析侧栏'}})}catch{report()}
 }
 sync();
 observer=new MutationObserver(records=>{
  if(original?.isConnected && button?.isConnected && button.nextElementSibling===original && location.pathname==='/search')return;
  if(!frame&&(original||records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.matches(selector)||n.querySelector(selector))))))frame=requestAnimationFrame(sync)
 });observer.observe(document.documentElement,{childList:true,subtree:true});
})();
