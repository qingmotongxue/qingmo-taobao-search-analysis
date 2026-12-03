'use strict';
// Alias spellings only apply when a name from this family appears in this query's hot-brand list.
const BRAND_SPELLINGS=[['倍思','Baseus'],['安克','Anker'],['品胜','Pisen'],['绿联','Ugreen'],['酷态科','Cuktech'],['图拉斯','Torras'],['正浩','EcoFlow'],['电小二','Jackery'],['小米','Xiaomi']];
const brandFold=s=>String(s||'').normalize('NFKC').trim().toLowerCase();
function brandForms(name){
 const parts=name.split(/\s*[/／|｜]\s*/).filter(Boolean);
 const aliases=BRAND_SPELLINGS.filter(g=>g.some(x=>parts.some(p=>brandFold(p)===brandFold(x)))).flat();
 return [...new Set([name,...parts,...aliases].map(brandFold).filter(x=>x.length>=2))];
}
function resolveBrand(field,title,shop,names){
 const rows=names.map(name=>({name,forms:brandForms(name)}));
 const clean=brandFold,shopText=clean(shop),titleText=clean(title);
 const direct=String(field||'').trim(),flag=String(shop||'').match(/^(.{1,32}?)(?:官方)?旗舰店$/u)?.[1]||'';
 const matches=(text,form,guard)=>{
  for(let i=text.indexOf(form);i>=0;i=text.indexOf(form,i+form.length)){
   if(/[a-z0-9]/.test(form[0])&&/[a-z0-9]/i.test(text[i-1]||''))continue;
   if(/[a-z0-9]/.test(form.at(-1))&&/[a-z0-9]/i.test(text[i+form.length]||''))continue;
   if(guard){const before=text.slice(0,i).split(/[【】〔〕;；。!！]/).pop(),after=text.slice(i+form.length);
    if(/适用|适合|适配|兼容|通用[于款]?|支持|可用于|替代|平替|媲美|对标|对比|非原装|专供|用于|for\s/i.test(before)||/^\s*(?:手机)?(?:专用|适用|适配|通用|同款|平替|替代款|同厂)/.test(after))continue;
   }
   return true
  }return false
 };
 const canonical=x=>rows.filter(r=>r.forms.includes(clean(x)));
 const found=(text,guard)=>rows.filter(r=>r.forms.some(f=>matches(text,f,guard)));
 const yes=(brand,brandBasis)=>({brand,brandBasis}),unknown=reason=>yes('',reason);
 if(direct&&!/^(?:其他|其它|无品牌|未知|未确认|other|none|无|[-—])$/i.test(direct)){
  const exact=canonical(direct);return yes(exact.length===1?exact[0].name:direct,'商品品牌字段「'+direct+'」'+(exact.length===1?'，与热门品牌名称对应':''))
 }
 const eligibleTitle=titleText.replace(/[【(（][^【】()（）]*(?:适用|适配|兼容|专用|平替)[^【】()（）]*[】)）]/gu,' ').replace(/[【】]/g,' ');
 const t=found(eligibleTitle,true),shops=found(shopText,false);
 const flagshipAgrees=r=>r.forms.reduce((s,f)=>s.split(f).join(''),clean(flag)).replace(/[\s/／·-]/g,'')==='';
 if(/^无品牌$/.test(direct))return unknown('商品品牌字段标为无品牌');
 if(flag&&shops.length===1&&flagshipAgrees(shops[0])){
  const r=shops[0];if(t.length&&!t.includes(r))return unknown('标题与旗舰店指向不同品牌');
  return yes(r.name,'热门品牌「'+r.name+'」与旗舰店「'+shop+'」匹配')
 }
 if(t.length===1){
  const r=t[0];if(flag&&!flagshipAgrees(r))return unknown('标题与旗舰店的品牌归属无法核对');
  return yes(r.name,'热门品牌「'+r.name+'」匹配商品标题'+(shops.includes(r)?'及店铺名':''))
 }
 if(t.length>1||shops.length>1)return unknown('出现多个候选品牌，无法唯一归属');
 if(flag&&!/专卖|专营|集合|数码配件|适用|适配|兼容/.test(flag))return yes(flag,'按「'+shop+'」店名推定');
 return unknown('未取得明确品牌')
}
