'use strict';

// Literal claims can be counted even in a text-only cache.
const COMMON_CLAIMS = [
  ['用户好处','小胸友好','小胸友好|小胸也能穿'],
  ['外观设计','珠链装饰','珍珠链|珠链装饰|珠链吊带|珠串吊带'],
  ['外观设计','撞色设计','撞色(?:设计|拼接|包边)'],
  ['规格配置','多款可选','多款可选|[0-9]{1,3}款可选|多色可选'],
  ['用户好处','尺码包容','胖瘦可穿|多种身形可穿|适合多种身型'],
  ['产品功能','防勾丝','防勾丝|抗勾丝'],
  ['用户好处','贴身不跑位','贴身不移位|不易跑位|贴合不空杯'],
  ['用户好处','快穿快脱','一拉即脱|一扣即开|穿脱方便'],
  ['外观设计','开襟设计','开襟|前开扣'],
  ['用户好处','易撕设计','易撕|一撕即开|可手撕'],
  ['服务','隐私发货','保护您的隐私|面单隐藏商品信息|无敏感信息|全程保密发货|面单无商品信息|隐私面单'],
  ['服务','品质保障声明','品质保障|质量有保障'],
  ['用户好处','设备适配','(?:适用(?:于)?|适配|兼容)(?:vivo|oppo|iphone|ipad|安卓|苹果|华为|小米|荣耀)(?![a-z])'],
  ['服务','售后保障','售后保障|售后无忧'],
  ['用户好处','不勒身','不勒腰|不勒腿|不勒胸|久穿不勒'],
  ['产品功能','防漏','防渗漏|防侧漏|防漏液'],
  ['产品功能','防雾','防起雾|长效防雾'],
  ['产品功能','抗反射','抗反射|低反光'],
  ['用户好处','单手操作','单手可开|单手开合|单手操作'],
  ['用户好处','免工具安装','免工具安装|徒手安装'],
  ['用户好处','折叠收纳','折叠收纳|可折叠收纳'],
  ['材质工艺','一体成型','一体成型|一体成形'],
  ['材质工艺','无缝贴合','无缝贴合|无缝压胶'],
  ['规格配置','容量标注','(?<![0-9.])[1-9][0-9]{2,4}(?:mah|毫安时)(?![a-z])'],
  ['赠品','赠送袜子','(?:赠送|下单送|送)(?:同款|模特|长筒|短|长)袜'],
];

function readImageLine(line, canvas, image) {
  const {x0,y0,x1,y1} = line.bbox;
  const box = [x0/canvas.width, y0/canvas.height, (x1-x0)/canvas.width, (y1-y0)/canvas.height];
  const heights = (line.words || []).flatMap(word => word.symbols || [])
    .filter(symbol => /\p{Script=Han}/u.test(symbol.text) && symbol.bbox?.y1 > symbol.bbox.y0)
    .map(symbol => symbol.bbox.y1 - symbol.bbox.y0).sort((a,b) => a-b);
  const glyphHeight = heights.length ? heights[Math.floor(heights.length/2)] : y1-y0;
  return {text:line.text.trim(), box, confidence:line.confidence,
    heightPx:Math.round(glyphHeight * image.height / canvas.height)};
}

// Extract a source phrase only when it describes a benefit or usage. A brand,
// product name, model number or price can also be the largest text on a card.
function layoutClaim(line, index, layout) {
  const text = line.text.normalize('NFKC').trim();
  const phrase = text.replace(/\s+/g, '').replace(/^[“「【]|[”」】!！。]$/gu, '');
  if (!/^[\p{Script=Han}\da-zA-Z·，,]{4,26}$/u.test(phrase) ||
      !/\p{Script=Han}{2}/u.test(phrase) || /(旗舰店|专卖店|官方|活动规则|详情页|示意图|仅供参考|点击|联系客服|立即购买|以实物为准|活动价|到手价|元起|不支持|不建议|不可|不能|并非|无法)/u.test(phrase) ||
      (Number.isFinite(line.confidence) && line.confidence < 60)) return null;
  // A literal verb / result pair lets new slogans keep their own wording.
  const benefit = /(?:一[按拉拧推拍擦插扣贴撕抹夹冲][即就便可]|(?:穿|戴|用|放|洗|擦|装|拿|收)起来.{0,5}(?:更|省|方便|轻松)|(?:久穿|久戴|久用|整天|全天|反复|多次|久放).{0,6}(?:不勒|不闷|不掉|不松|不变形|不褪色|不留痕|不发黄)|(?:省去|告别|轻松解决|有效减少|快速去除).{2,8}|(?:防止|减少|避免)(?:刮花|磨损|打滑|缠绕|残留|异味|渗漏)|(?:免去|无需)(?:拆卸|弯腰|等待|打孔|预热)|(?:更|倍加)(?:省力|耐穿|省心|稳固|服帖|贴合|耐用|清晰))/u.test(phrase);
  const headline = /^(?:锁住|阻隔|抵御|隔绝|缓解|过滤|吸附|包裹|撑起|抚平|释放|拦截|加固|延长|提升|降低|守住|留住|带走|节省)[\p{Script=Han}]{2,12}$/u.test(phrase);
  const feature = /(?:不刺眼|不粘手|不黏腻|无压感|不夹肉|不卷边|零束缚|少残留|抗拉扯|抗冲击|易开合|易打理|秒回弹|免手洗|防串色|自由伸缩|亲肤触感|云朵脚感|立体剪裁|磨砂处理|双层加厚|独立分装|分区收纳)$/u.test(phrase);
  const box = line.box;
  if (!benefit && !feature && !(headline && box?.[3] >= .032 && box[3] >= layout.peak*.75 &&
      (line.heightPx ?? 18) >= 18 && (line.confidence ?? 75) >= 75)) return null;
  if (box?.[3] > 0) {
    const prominent = box[3] >= layout.peak * .65 && box[3] >= .022;
    const leading = box[1] <= .48 && layout.order.get(index) < 3;
    if ((!prominent && !leading) || (box[3] < .014 && !(line.heightPx >= 18)) ||
        (Number.isFinite(line.heightPx) && line.heightPx < 9)) return null;
  } else if (layout.order.get(index) >= 3) {
    return null;
  }
  return {type:'图上文案', term:phrase, n:1, layoutClaim:true};
}

function imageLayout(lines) {
  const readable = lines.map((line,index) => ({line,index}))
    .filter(({line}) => /[\p{Script=Han}a-z0-9]{2}/iu.test(norm(line.text || '')));
  const positioned = readable.every(({line}) => line.box?.[3] > 0);
  if (positioned) readable.sort((a,b) => a.line.box[1]-b.line.box[1] || a.line.box[0]-b.line.box[0]);
  return {peak:Math.max(0,...readable.map(({line}) => line.box?.[3] || 0)),
    order:new Map(readable.map(({index},rank) => [index,rank]))};
}

function assignImageRoles(hits, lines, layout) {
  const unique = [...new Set(hits.map(hit => hit.line))];
  const positioned = unique.filter(i => lines[i].box?.[3] > 0 && (lines[i].box[3] >= .02 || lines[i].heightPx >= 18));
  // Compare pixel heights only within the same image and measurement system.
  const pixels = positioned.length && positioned.every(i => lines[i].heightPx > 0);
  const size = i => pixels ? lines[i].heightPx : lines[i].box[3];
  const largest = Math.max(0,...positioned.map(size));
  const lead = positioned.filter(i => size(i) >= largest*.92)
    .sort((a,b) => (layout.order.get(a) ?? a) - (layout.order.get(b) ?? b))[0];
  for (const hit of hits) {
    const line = lines[hit.line];
    hit.heightPx = line.heightPx;
    if (positioned.includes(hit.line)) hit.role = hit.line === lead ? '主卖点' : '副卖点';
    else if (!line.box && layout.order.size === 1 && norm(hit.quote).length <= 36) hit.role = '主卖点';
    else hit.role = '主次未定';
  }
}

// Preserve the number displayed on the image, including units outside a preset list.
function measuredClaims(text, query) {
  const counts = new Map();
  function add(term) { counts.set(term,(counts.get(term)||0)+1); }
  const units={w:'W 功率标注',a:'A 电流标注',v:'V 电压标注'};
  if (/电源|充电|数据线|适配器|充电宝/.test(query) || /充电|快充|额定|电流|电压|功率/.test(text)) {
    for (const match of text.matchAll(/(?<![a-z\d.])(\d{1,4}(?:\.\d{1,2})?)([wav])(?![a-z])/gi)) {
      if (+match[1]>0 && !negatedSpec(text,match.index)) add(match[1]+units[match[2].toLowerCase()]);
    }
  }
  for (const match of text.matchAll(/(?:续航(?:约|长达)?(\d+(?:\.\d+)?)(小时|天)|承重(?:约|可达)?(\d+(?:\.\d+)?)(kg|公斤|千克)|(?<![a-z0-9])(ip[x0-6][0-9])(?:级|防尘|防水))/gi)) {
    if (negatedSpec(text,match.index)) continue;
    if (match[1]) add('续航 '+match[1]+match[2]);
    else if (match[3]) add('承重 '+match[3]+' kg');
    else add(match[5].toUpperCase()+' 防护标注');
  }
  return [...counts].map(([term,n])=>({term,n,type:'规格配置'}));
}
function negatedSpec(text,index) {
  const prefix=text.slice(0,index);
  // A negated list such as “不支持66W/88W” also excludes subsequent values.
  return /(?:不支持|不可|不能|不具备|并非|没有|非|仿|假)(?:[0-9.]+[wav][、/])*$/.test(prefix);
}
