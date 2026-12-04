'use strict';
let excelReady=null,exporting=false;
async function getExcel(){if(globalThis.ExcelJS)return globalThis.ExcelJS;if(!excelReady)excelReady=new Promise((ok,no)=>{const s=document.createElement('script');s.src=chrome.runtime.getURL('vendor/exceljs.min.js');s.onload=()=>ok(globalThis.ExcelJS);s.onerror=()=>{excelReady=null;no(Error('无法读取本地 Excel 组件'))};document.head.append(s)});return excelReady}
async function exportProductBook(button){
 if(exporting)return;const list=shownProducts(filtered()).slice();if(!list.length)return;
 exporting=true;button.disabled=true;const name=runInfo.q||'搜索结果',label=live?.sortName||'页面顺序',when=new Date();try{
 const lib=await getExcel(),book=new lib.Workbook;book.creator='青墨同学-搜索页分析';book.created=when;const sheet=book.addWorksheet('商品与主图',{views:[{state:'frozen',ySplit:1,xSplit:2}]});
 const heads=['商品 ID','商品标题','主图地址（可点击）','展示价（元）','价格说明','销量原文',salesUnit()+'下限','地域','店铺名','品牌','商品出现页','首次页内位置','素材数','主卖点','副卖点','品牌识别依据','页面人数口径','页面人数下限','主次未定卖点'];sheet.addRow(heads);[23,56,58,15,16,18,17,20,32,22,14,16,12,40,40,48,18,18,40].forEach((w,i)=>sheet.getColumn(i+1).width=w);
 const images=book.addWorksheet('图片明细',{views:[{state:'frozen',ySplit:1}]});images.addRow(['商品 ID','素材序号','图片地址（可点击）','识别原文']);[23,12,60,95].forEach((w,i)=>images.getColumn(i+1).width=w);
 const href=u=>u?{text:u,hyperlink:u}:'';for(const p of list){const terms=r=>[...new Set(p.hits.filter(h=>h.role===r).map(h=>h.term))].join('、');const row=sheet.addRow([String(p.id),p.title,href(p.src),p.price??p.priceText,p.priceNote,p.salesText,p.salesMin,p.region,p.shop,p.brand||'未确认',p.pages.join(' / '),p.position,p.gallery.length,terms('主卖点'),terms('副卖点'),p.brandBasis,p.salesUnit,p.displayMinimum,terms('主次未定')]);row.getCell(3).font={color:{argb:'FF474AB0'},underline:true};p.gallery.forEach((u,i)=>images.addRow([String(p.id),i+1,href(u),assetText(u).slice(0,32760)]))}
 const meta=book.addWorksheet('统计口径');meta.columns=[{width:18},{width:90}];meta.addRows([['项目','取值'],['关键词',name],['淘宝排序',label],['商品数',list.length],['本次热门品牌',hotBrands.join('、')||'未取得'],['筛选条件',JSON.stringify({...S.scope,...(S.extraScope||{}),商品搜索:S.search})],['销量',salesUnit()+'下限。无数字的展示文案保留原文，数值单元格留空。'],['主图','地址链接指向实际素材，文件中未嵌入图片像素。'],['导出时间',when.toLocaleString('zh-CN')]]);
 for(const sh of [sheet,images,meta]){sh.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};sh.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF292F48'}};sh.getRow(1).height=24;if(sh!==meta)sh.autoFilter={from:{row:1,column:1},to:{row:1,column:sh.columnCount}}}
 const bytes=await book.xlsx.writeBuffer(),u=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');a.href=u;a.download=(name+'-商品与主图').replace(/[<>:"/\\|?*]/g,'_')+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(u),5000)
 }catch(e){alert('Excel 导出失败，'+e.message)}finally{exporting=false;button.disabled=false}
}
