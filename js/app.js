const imageInput = document.querySelector('#imageInput');
const canvas = document.querySelector('#measureCanvas');
const ctx = canvas.getContext('2d');
const emptyState = document.querySelector('#emptyState');
const referencePreset = document.querySelector('#referencePreset');
const customReference = document.querySelector('#customReference');
const setReferenceBtn = document.querySelector('#setReferenceBtn');
const measureBtn = document.querySelector('#measureBtn');
const undoBtn = document.querySelector('#undoBtn');
const clearBtn = document.querySelector('#clearBtn');
const statusText = document.querySelector('#statusText');
const scaleBadge = document.querySelector('#scaleBadge');
const measureName = document.querySelector('#measureName');
const customMeasureName = document.querySelector('#customMeasureName');
const resultsBody = document.querySelector('#resultsBody');
const downloadCsvBtn = document.querySelector('#downloadCsvBtn');

let image = null;
let imageScale = 1;
let points = [];
let mode = null;
let centimetersPerPixel = null;
let drawings = [];
let results = [];

function setStatus(message) {
  statusText.textContent = message;
}

function getReferenceLength() {
  if (referencePreset.value === 'custom') {
    return Number(customReference.value);
  }
  return Number(referencePreset.value);
}

function getMeasureLabel() {
  if (measureName.value === 'その他') {
    return customMeasureName.value.trim() || 'その他';
  }
  return measureName.value;
}

function resizeCanvasForImage(img) {
  const maxWidth = Math.min(1100, window.innerWidth - 48);
  imageScale = Math.min(1, maxWidth / img.width);
  canvas.width = Math.round(img.width * imageScale);
  canvas.height = Math.round(img.height * imageScale);
}

function redraw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!image) {
    return;
  }

  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

  drawings.forEach((drawing) => {
    drawLine(drawing.start, drawing.end, drawing.label, drawing.kind);
  });

  points.forEach((point) => drawPoint(point));
}

function drawPoint(point) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#263238';
  ctx.stroke();
  ctx.restore();
}

function drawLine(start, end, label, kind) {
  ctx.save();
  ctx.lineWidth = 4;
  ctx.strokeStyle = kind === 'reference' ? '#8b5e3c' : '#263238';
  ctx.fillStyle = kind === 'reference' ? '#8b5e3c' : '#263238';

  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();

  drawPoint(start);
  drawPoint(end);

  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;
  ctx.font = '700 14px system-ui, sans-serif';
  const textWidth = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillRect(midX - textWidth / 2 - 8, midY - 28, textWidth + 16, 24);
  ctx.fillStyle = kind === 'reference' ? '#6f472b' : '#202124';
  ctx.fillText(label, midX - textWidth / 2, midY - 11);
  ctx.restore();
}

function distanceBetween(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function updateResultsTable() {
  if (!results.length) {
    resultsBody.innerHTML = '<tr class="empty-row"><td colspan="3">まだ測定結果がありません。</td></tr>';
    return;
  }

  resultsBody.innerHTML = results.map((result) => `
    <tr>
      <td>${escapeHtml(result.name)}</td>
      <td><strong>${result.cm.toFixed(1)} cm</strong></td>
      <td>${Math.round(result.pixels)} px</td>
    </tr>
  `).join('');
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function clearWorkingPoints() {
  points = [];
  mode = null;
  redraw();
}

function beginReferenceMode() {
  if (!image) {
    setStatus('先に写真を読み込んでください。');
    return;
  }

  const referenceLength = getReferenceLength();
  if (!referenceLength || referenceLength <= 0) {
    setStatus('基準サイズを入力してください。');
    return;
  }

  points = [];
  mode = 'reference';
  setStatus('基準物の端から端まで、2点をクリックしてください。');
  redraw();
}

function beginMeasureMode() {
  if (!image) {
    setStatus('先に写真を読み込んでください。');
    return;
  }

  if (!centimetersPerPixel) {
    setStatus('先に基準の2点をクリックして、cm換算を設定してください。');
    return;
  }

  points = [];
  mode = 'measure';
  setStatus(`${getMeasureLabel()}の始点と終点をクリックしてください。`);
  redraw();
}

function handleTwoPoints() {
  const [start, end] = points;
  const pixels = distanceBetween(start, end);

  if (mode === 'reference') {
    const referenceLength = getReferenceLength();
    centimetersPerPixel = referenceLength / pixels;
    drawings = drawings.filter((item) => item.kind !== 'reference');
    drawings.push({
      kind: 'reference',
      start,
      end,
      label: `基準 ${referenceLength}cm`
    });
    scaleBadge.textContent = `1px = ${centimetersPerPixel.toFixed(4)}cm`;
    setStatus('基準を設定しました。次に洋服の測定箇所を2点クリックしてください。');
  }

  if (mode === 'measure') {
    const cm = pixels * centimetersPerPixel;
    const name = getMeasureLabel();
    results.push({ name, cm, pixels });
    drawings.push({
      kind: 'measure',
      start,
      end,
      label: `${name} ${cm.toFixed(1)}cm`
    });
    updateResultsTable();
    setStatus(`${name}を測定しました。結果は ${cm.toFixed(1)}cm です。`);
  }

  points = [];
  mode = null;
  redraw();
}

function resetAll() {
  points = [];
  mode = null;
  centimetersPerPixel = null;
  drawings = [];
  results = [];
  scaleBadge.textContent = '基準未設定';
  updateResultsTable();
  redraw();
  setStatus(image ? 'リセットしました。基準の2点から設定してください。' : '写真を読み込んでください。');
}

function undoLast() {
  if (points.length) {
    points.pop();
    redraw();
    setStatus('直前のクリックを戻しました。');
    return;
  }

  const lastDrawing = drawings.pop();
  if (!lastDrawing) {
    setStatus('戻せる操作がありません。');
    return;
  }

  if (lastDrawing.kind === 'reference') {
    centimetersPerPixel = null;
    scaleBadge.textContent = '基準未設定';
  }

  if (lastDrawing.kind === 'measure') {
    results.pop();
    updateResultsTable();
  }

  redraw();
  setStatus('最後の線を削除しました。');
}

function downloadCsv() {
  if (!results.length) {
    setStatus('CSVに保存する測定結果がありません。');
    return;
  }

  const rows = [['項目', 'cm', 'pixels'], ...results.map((result) => [
    result.name,
    result.cm.toFixed(2),
    Math.round(result.pixels)
  ])];

  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'clothing-measurements.csv';
  link.click();
  URL.revokeObjectURL(url);
}

imageInput.addEventListener('change', (event) => {
  const file = event.target.files[0];
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      image = img;
      resizeCanvasForImage(img);
      emptyState.style.display = 'none';
      resetAll();
      redraw();
      setStatus('写真を読み込みました。まず基準の2点をクリックしてください。');
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

canvas.addEventListener('click', (event) => {
  if (!image || !mode) {
    return;
  }

  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  points.push({ x, y });
  redraw();

  if (points.length === 1) {
    setStatus('もう1点クリックしてください。');
  }

  if (points.length === 2) {
    handleTwoPoints();
  }
});

referencePreset.addEventListener('change', () => {
  const custom = referencePreset.value === 'custom';
  customReference.disabled = !custom;
});

measureName.addEventListener('change', () => {
  customMeasureName.classList.toggle('hidden', measureName.value !== 'その他');
});

setReferenceBtn.addEventListener('click', beginReferenceMode);
measureBtn.addEventListener('click', beginMeasureMode);
undoBtn.addEventListener('click', undoLast);
clearBtn.addEventListener('click', resetAll);
downloadCsvBtn.addEventListener('click', downloadCsv);
