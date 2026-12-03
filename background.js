'use strict';
const eligible=s=>{try{const u=new URL(s);return u.protocol==='https:'&&(u.hostname==='taobao.com'||u.hostname.endsWith('.taobao.com'))}catch{return false}};
async function configure(id,url){if(!id)return;const yes=eligible(url);await Promise.all([chrome.sidePanel.setOptions(yes?{tabId:id,path:'panel.html?tab='+id,enabled:true}:{tabId:id,enabled:false}),yes?chrome.action.enable(id):chrome.action.disable(id)]).catch(()=>{})}
// Declarative content scripts only start on new documents. Recover already-loaded
// search pages after install/reload, without waking discarded tabs or navigating.
const isSearch=url=>{try{const u=new URL(url);return u.origin==='https://s.taobao.com'&&u.pathname==='/search'}catch{return false}};
const attaching=new Map();
function ensureEntry(t){
 if(!t?.id||t.discarded||t.status!=='complete'||!isSearch(t.url))return;
 if(attaching.has(t.id))return attaching.get(t.id);
 const target={tabId:t.id};
 const task=(async()=>{
  const [probe]=await chrome.scripting.executeScript({target,func:()=>({running:!!globalThis.__qmSearchEntry133,css:getComputedStyle(document.documentElement).getPropertyValue('--qm-search-entry-css').trim()})});
  const dest=probe.documentId?{tabId:t.id,documentIds:[probe.documentId]}:target;
  if(probe.result.css!=='133')await chrome.scripting.insertCSS({target:dest,files:['entry.css']});
  if(!probe.result.running)await chrome.scripting.executeScript({target:dest,files:['entry.js']});
 })().catch(()=>{}).finally(()=>attaching.delete(t.id));
 attaching.set(t.id,task);return task
}
async function init(){await chrome.sidePanel.setOptions({enabled:false});await chrome.action.disable();await chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true});const ts=await chrome.tabs.query({});await Promise.all(ts.map(t=>configure(t.id,t.url)));for(const t of ts)await ensureEntry(t)}
chrome.runtime.onInstalled.addListener(init);chrome.runtime.onStartup.addListener(init);
chrome.tabs.onUpdated.addListener((id,c,t)=>{if(c.url||c.status==='loading'||c.status==='complete')configure(id,c.url||t.url);if(c.status==='complete'||c.url)ensureEntry(t)});
chrome.tabs.onActivated.addListener(async({tabId})=>{try{const t=await chrome.tabs.get(tabId);await configure(tabId,t.url);await ensureEntry(t)}catch{}});
init().catch(()=>{});

chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m?.kind!=='qm.openSearchPanel'||s.frameId!==0||!s.tab?.id||!/^https:\/\/s\.taobao\.com\/search(?:[?#]|$)/.test(s.url||''))return;
 // Opening must be the first API call so the page click retains its user gesture.
 chrome.sidePanel.open({tabId:s.tab.id}).then(()=>reply({ok:true}),()=>reply({ok:false}));return true
});
