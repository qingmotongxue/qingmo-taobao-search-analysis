const BASE_RULES = `材质成分|纯棉|纯棉,全棉,100%棉
材质成分|真丝|桑蚕丝,真丝
材质成分|莫代尔|莫代尔,莫代尔纤维
材质成分|蕾丝|蕾丝,蕾絲
材质成分|网纱|网纱,網紗
材质成分|冰丝|冰丝,冰絲
材质成分|硅胶|硅胶
功能表现|防泼水|防泼水,防泼溅
功能表现|防水|防水
功能表现|透气|透气,透氣,不闷热
功能表现|吸汗|吸汗,吸湿排汗
功能表现|弹力|高弹力,高弹,弹力,弹性好
功能表现|防滑|防滑,止滑
功能表现|抗菌|抗菌,抑菌
功能表现|耐磨|耐磨
功能表现|遮光|遮光
功能表现|保暖|保暖,锁温
功能表现|速干|速干,快干
功能表现|防晒|防晒,防紫外线
功能表现|聚拢|聚拢,聚攏
功能表现|显瘦|显瘦,顯瘦
穿用体验|亲肤|亲肤,親膚
穿用体验|柔软|柔软,柔軟,软糯
穿用体验|轻薄|轻薄,輕薄
穿用体验|无痕|无痕,无缝无痕
穿用体验|舒适|舒适,舒適
使用便利|可机洗|可机洗,支持机洗,机洗可用
使用便利|免安装|免安装,无需安装
使用便利|易清洗|易清洗,好清洗
使用便利|可调节|可调节,自由调节,可调式
使用便利|可拆卸|可拆卸,可拆洗
款式设计|连体|连体,連體
款式设计|吊带|吊带,吊帶
款式设计|露背|露背,美背
款式设计|开裆|开裆,開襠
款式设计|绑带|绑带,綁帶,系带
款式设计|无钢圈|无钢圈,無鋼圈
款式设计|套装|套装,套裝
款式设计|蝴蝶结|蝴蝶结,蝴蝶結
款式设计|大码|大码,加大码
款式设计|修身|修身
款式设计|镂空|镂空,鏤空
款式设计|性感风格|性感
款式设计|纯欲风格|纯欲,純欲
款式设计|角色扮演|角色扮演,cosplay
规格配置|大容量|大容量
规格配置|便携|便携,便攜,方便携带
服务利益|包邮|包邮,免邮费
服务利益|隐私发货|隐私发货,保密发货,隐私包装,保密包装
服务利益|买一送一|买一送一
服务利益|赠品|赠品,赠送,下单送
服务利益|现货|现货,现貨
服务利益|七天无理由|七天无理由,7天无理由`;
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
function parseRules(s){
 let out=[],seen=new Set;
 for(const [i,l] of s.split(/\n/).entries()){if(!l.trim())continue;const a=l.split('|').map(v=>v.trim());if(a.length!==3||!a.every(Boolean))throw Error('第 '+(i+1)+' 行需填写「分类|卖点|同义词」');if(seen.has(a[1]))throw Error('重复的卖点名称「'+a[1]+'」');seen.add(a[1]);const terms=[...new Set([a[1],...a[2].split(/[,，]/)].map(norm).filter(Boolean))].sort((x,y)=>y.length-x.length);out.push({category:a[0],label:a[1],terms})}if(!out.length)throw Error('词库至少需要一个卖点');return out
}
function classify(text,rules){
 const lines=text.split(/[\n，。；;！？!?]+/).map(norm).filter(Boolean),hits=[];
 for(const rule of rules){let n=0;for(const line of lines){for(let i=0;i<line.length;i++){const t=rule.terms.find(t=>line.startsWith(t,i));if(!t)continue;const left=line.slice(Math.max(0,i-8),i);if(!/(?:不支持|不可|不能|不建议|非|不具备|并不|不|没有|并非|仿|假)$/.test(left))n++;i+=t.length-1}}if(n)hits.push({category:rule.category,label:rule.label,n})}return hits
}
function aggregate(rows,rules,getHits=r=>classify(r.text,rules)){
 const by=new Map;
 for(const r of rows){if(r.state!=='ok')continue;for(const h of getHits(r)){let a=by.get(h.label);if(!a){a={category:h.category,label:h.label,images:0,mentions:0,ids:new Set};by.set(h.label,a)}a.images++;a.mentions+=h.n;for(const o of r.owners)a.ids.add(o.id)}}
 return [...by.values()].map(a=>({...a,products:a.ids.size,ids:undefined})).sort((a,b)=>b.images-a.images||b.mentions-a.mentions||a.label.localeCompare(b.label,'zh'))
}

function categoryTotals(rows,getHits){
 const map=new Map;
 for(const r of rows){if(r.state!=='ok')continue;const seen=new Set;for(const h of getHits(r)){if(!map.has(h.category))map.set(h.category,{label:h.category,images:0,mentions:0,products:new Set});const a=map.get(h.category);a.mentions+=h.n;if(seen.has(h.category))continue;seen.add(h.category);a.images++;for(const o of r.owners)a.products.add(o.id)}}
 return [...map.values()].map(a=>({...a,products:a.products.size})).sort((a,b)=>b.images-a.images)
}
