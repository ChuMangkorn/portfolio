// Turns the text the browser has laid out into folds of paper (one line of writing each) and a picture of the ink.

const END = 26, GAP = 9;

// Bare paper above and below the writing, in narrow folds so that the shoulders are round.
const ends = (key) => [0, 1, 2].map((i) => ({ key: key + i, full: END / 3, open: true }));

// The lines a text really broke into, with where each starts.
function linesOf(element) {
  const lines = [];
  const walk = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    for (let i = 0; i < node.length; i++) {
      const letter = node.data[i];
      if (letter === "\n") { lines.push({ text: "", left: 0, top: null }); continue; }
      range.setStart(node, i); range.setEnd(node, i + 1);
      const box = [...range.getClientRects()].findLast((r) => r.width > 0); // Safari adds an empty box at the end of the line before
      const last = lines.at(-1);
      if (!box) { if (last) last.text += letter; continue; } // a Thai vowel or tone mark belongs to the letter before it
      if (!last || last.top === null || box.top > last.top + box.height * 0.6) {
        if (last && last.top === null && last.text === "") Object.assign(last, { text: letter, left: box.left, top: box.top });
        else lines.push({ text: letter, left: box.left, top: box.top });
      } else last.text += letter;
    }
  }
  return lines.length ? lines : [{ text: "", left: 0, top: null }];
}

function brush(ink, x, y0, y1, wide, seed) {
  const h = y1 - y0, n = 26, left = [], right = [];
  const wob = (i, k) => Math.sin(i * 0.9 + seed * k) * 0.09 + Math.sin(i * 2.3 + seed * k * 1.7) * 0.05;
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = wide * (0.52 * Math.min(1, t * 9 + 0.35) * (1 - 0.72 * t ** 2.6) + 0.03);
    left.push([x - w * (1 + wob(i, 3)) + Math.sin(t * 2.4 + seed) * wide * 0.12, y0 + t * h]);
    right.push([x + w * (1 + wob(i, 5)) + Math.sin(t * 2.4 + seed) * wide * 0.12, y0 + t * h]);
  }
  ink.beginPath();
  [...left, ...right.reverse()].forEach(([a, b], i) => (i ? ink.lineTo(a, b) : ink.moveTo(a, b)));
  ink.fill();
  ink.globalCompositeOperation = "destination-out"; // dry hairs of the brush towards the end
  for (let i = 0; i < 7; i++) { ink.globalAlpha = 0.5; ink.lineWidth = 0.8 + (i % 3) * 0.5; ink.beginPath(); const a = x + (i / 6 - 0.5) * wide * 0.8; ink.moveTo(a, y0 + h * (0.55 + 0.05 * (i % 4))); ink.lineTo(a - wide * 0.05, y1); ink.stroke(); }
  ink.globalAlpha = 1; ink.globalCompositeOperation = "source-over";
}

// rows: [{ id, element, shut, mark, blocks: [element] }]. Gives the folds, the picture, and sets the height of shut rows.
export function write(box, rows, shutHeight, sharp) {
  const frame = box.getBoundingClientRect(), width = box.clientWidth;
  const folds = ends("top");
  const marks = [], texts = [];
  let y = END;
  for (const row of rows) {
    const from = y;
    let count = 0;
    for (const block of row.blocks) {
      if (!block.textContent && !block.isContentEditable) continue;
      const style = getComputedStyle(block), high = parseFloat(style.lineHeight);
      linesOf(block).forEach((line, i) => {
        folds.push({ key: `${row.id}:${block.className}:${i}`, full: high, open: !row.shut, row: row.id });
        texts.push({ text: line.text, x: line.left - frame.left, y: y + high * 0.5, font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`, colour: block.dataset.ink ?? "#0a0a0a" });
        y += high; count++;
      });
    }
    if (row.mark) marks.push([from + 3, y - 3, row.mark]);
    if (row.gap !== false) { folds.push({ key: `${row.id}:gap`, full: GAP, open: !row.shut, row: row.id }); y += GAP; count++; }
    row.element.style.height = row.shut ? count * shutHeight + "px" : "";
  }
  folds.push(...ends("end"));
  y += END;
  const picture = document.createElement("canvas");
  picture.width = Math.round(width * sharp); picture.height = Math.max(1, Math.round(y * sharp));
  const ink = picture.getContext("2d");
  ink.scale(sharp, picture.height / y);
  ink.textBaseline = "middle";
  for (const { text, x, y: at, font, colour } of texts) { ink.font = font; ink.fillStyle = colour; ink.fillText(text, x, at); }
  marks.forEach(([a, b, colour], i) => { ink.fillStyle = colour; brush(ink, width * 0.052, a, b, width * 0.026, i * 2.1 + 1); });
  return { folds, picture, height: y };
}
export const PAD = END, BETWEEN = GAP;
