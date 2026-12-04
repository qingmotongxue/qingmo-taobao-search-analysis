'use strict';

// A banner often has light text on a coloured background. Separating near-white
// lettering from saturated pixels preserves strokes that greyscale OCR loses.
function bannerCanvas(source, y, height) {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, y, source.width, height, 0, 0, canvas.width, height);
  const pixels = ctx.getImageData(0, 0, canvas.width, height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const low = Math.min(data[i], data[i+1], data[i+2]);
    // Black type on white and white type on colour become opposite polarities.
    const value = Math.max(0, Math.min(255, (low - 120) * 2));
    data[i] = data[i+1] = data[i+2] = value;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

function restoreBandLine(line, y, height, fullHeight) {
  const [left, top, width, lineHeight] = line.box;
  return {...line, box:[left, (y + top*height)/fullHeight, width, lineHeight*height/fullHeight]};
}

async function readBanners(worker, source, image, hash) {
  const lines = [];
  // Non-overlapping bands preserve unique image positions for frequency counts.
  for (const [from,to] of [[0,.55],[.67,1]]) {
    const y = Math.floor(source.height * from);
    const height = Math.floor(source.height * to) - y;
    if (height < 12) continue;
    const canvas = bannerCanvas(source, y, height);
    try {
      const region = await readCanvas(worker, canvas, {height:image.height*height/source.height}, '6', hash);
      lines.push(...region.lines.map(line => restoreBandLine(line,y,height,source.height)));
    } finally {
      canvas.width = canvas.height = 1;
    }
  }
  return {hash,lines,text:lines.map(line=>line.text).join('\n')};
}

function sameOcrLine(a,b) {
  if (!a.box || !b.box) return norm(a.text) === norm(b.text);
  const [x,y,w,h]=a.box, [left,top,width,height]=b.box;
  const overlapX=Math.max(0,Math.min(x+w,left+width)-Math.max(x,left));
  const overlapY=Math.max(0,Math.min(y+h,top+height)-Math.max(y,top));
  return overlapX*overlapY > .65*Math.min(w*h,width*height);
}
