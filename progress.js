'use strict';

// The denominator is the number of unique source images already discovered.
// Additional pages can add images. Only the run loop can declare completion.
function renderCollectionProgress(state) {
  const el = id => document.getElementById(id);
  const integer = v => Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  const { phase, message = '', hasRange } = state;
  const total = integer(state.total);
  const done = Math.min(total, integer(state.processed));
  // An almost-complete batch must not read 100% before its last image.
  const percent = total ? Math.floor(done * 100 / total) : null;
  const busy = phase === 'reading' || phase === 'recognizing';
  const titles = {
    idle: '等待搜索结果', reading: '正在读取商品', recognizing: '正在识别图片',
    paused: '采集已暂停', error: '采集已中断',
    complete: state.err ? '处理完成 · 含失败图片' : '采集完成'
  };
  const title = titles[phase] || titles.idle;
  const mode = total ? 'determinate' : busy ? 'indeterminate' : 'empty';
  const last = phase === 'complete' ? state.page ?? state.target : state.target;
  const range = state.first === last ? state.first : state.first + '–' + last;
  const box = el('runBox');
  box.dataset.state = phase;
  box.setAttribute('aria-busy', String(busy));
  el('runTitle').textContent = title;
  el('runState').textContent = message || title;
  el('rangeInfo').textContent = hasRange ? '第 ' + range + ' 页' : '待确认页码';

  const bar = el('progressBar');
  bar.dataset.mode = mode;
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-label', '已发现图片处理进度');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  if (total) bar.setAttribute('aria-valuenow', String(percent));
  else bar.removeAttribute('aria-valuenow');
  const tally = done + ' / ' + total + ' 张';
  const count = total ? tally : phase === 'complete' ? '0 / 0 张' : '等待图片数量';
  const rest = total ? '剩余 ' + (total - done) + ' 张' : phase === 'complete' ? '范围内没有已加载图片' : '';
  bar.setAttribute('aria-valuetext', title + '，' + count + (rest ? '，' + rest : ''));
  el('progressFill').style.width = mode === 'indeterminate' ? '32%' : (percent || 0) + '%';
  el('progressPercent').textContent = percent === null ? '—' : percent + '%';
  el('progressCount').textContent = total ? '已处理 ' + count : count;
  el('remainingCount').textContent = rest;

  const counts = el('counts');
  const metrics = [
    ['商品', state.goods, '件'],
    ['OCR 缓存', state.ocrHits, '张'],
    ['整页缓存', state.pageHits, '页']
  ];
  if (state.domN) metrics.push(['页面补读', state.domN, '件']);
  if (state.gaps) metrics.push(['未加载图位', state.gaps, '个']);
  if (state.err) metrics.push(['识别失败', state.err, '张']);
  const nodes = hasRange ? metrics.map(([name, value, unit]) => {
    const item = document.createElement('span');
    item.textContent = name + ' ' + integer(value) + ' ' + unit;
    if (name === '识别失败') item.className = 'count-error';
    return item;
  }) : [];
  counts.replaceChildren(...nodes);
}
