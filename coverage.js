'use strict';

function imageResult(record, hits) {
  if (!record) return '待识别';
  if (record.bad) return '识别失败';
  if (hits.length) return '命中卖点';
  return record.text?.trim() || record.lines?.some(line => line.text?.trim())
    ? '有文字未命中' : '未识别出文字';
}

// Count source URLs just as the collection progress does. The rank itself
// deduplicates mentions by image content and line, including across products.
function rankCoverage(products, role, type) {
  const images = new Map();
  const counts = new Map();
  for (const product of products) {
    const hitsBySource = new Map();
    for (const hit of product.hits) {
      if (!hitsBySource.has(hit.src)) hitsBySource.set(hit.src, []);
      hitsBySource.get(hit.src).push(hit);
    }
    for (const src of product.gallery) {
      const key = normalizeURL(src);
      if (images.has(key)) continue;
      const hits = hitsBySource.get(src) || [];
      const included = hits.filter(hit =>
        (role === '全部' || role === hit.role) && (!type || type === hit.type));
      const status = hits.length && !included.length ? '筛选已排除' : imageResult(asset.get(key), hits);
      counts.set(status, (counts.get(status) || 0) + 1);
      images.set(key, {product, src, status, mentions: countMentions(included)});
    }
  }
  return {images, counts};
}

function coverageSummary(list) {
  const {images, counts} = rankCoverage(list, S.role, S.type);
  if (!images.size) return '';
  const matched = counts.get('命中卖点') || 0;
  const rest = [...counts].filter(([label]) => label !== '命中卖点')
    .map(([label, n]) => label + ' ' + n + ' 张').join('，');
  return '<div class="coverage"><b>本排行命中 ' + matched + ' / ' + images.size + ' 张图（' + (100*matched/images.size).toFixed(1)+'%）</b>' +
    (rest ? '<div>' + rest + '</div>' : '') +
    '<div>频次按图中文字出现次数统计，同一张图可命中多个卖点。</div>' +
    link('coverage', '', '查看逐图结果') + '</div>';
}

function coverageDetail(list, screen) {
  const {images} = rankCoverage(list, S.role, S.type);
  const rows = [...images.values()].sort((a,b) => b.mentions - a.mentions);
  const limit = screen.limit || 30;
  const body = rows.slice(0, limit).map(({product, src, status, mentions}) =>
    btn('clip', product.id, '<span class="imwrap">' + pic(product, 'lazy', src) + '</span>' +
      '<span><strong>' + esc(status) + (mentions ? ' · ' + mentions + ' 次' : '') + '</strong>' +
      '<span class="meta">' + esc(product.title) + '</span></span>' + icon('right'),
      'evidrow', 'data-hit="-1" data-src="' + esc(src) + '"')).join('');
  return back('逐图结果') + '<section class="area">' +
    sectionHead('逐图结果', '<small>共 ' + rows.length + ' 张</small>') + body +
    (rows.length > limit ? btn('moreCoverage', '', '查看更多图片', 'allrows') : '') + '</section>';
}
