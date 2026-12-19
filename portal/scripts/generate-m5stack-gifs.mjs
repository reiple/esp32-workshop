// M5Stack CoreS3 SE 예상 동작 애니메이션 GIF 3종 생성기 (외부 패키지 불필요, Node 22+ & Chrome/Edge CDP)
// 실행: node portal/scripts/generate-m5stack-gifs.mjs [--shots <PNG 검수 폴더>]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORTAL_DIR = resolve(__dirname, '..');
const OUT_DIR = join(PORTAL_DIR, 'site', 'assets', 'img', 'm5stack');
const FONT_REG = join(PORTAL_DIR, 'site', 'assets', 'fonts', 'Galmuri11.woff2');
const FONT_BOLD = join(PORTAL_DIR, 'site', 'assets', 'fonts', 'Galmuri11-Bold.woff2');

const shotsIdx = process.argv.indexOf('--shots');
const SHOTS_DIR = shotsIdx >= 0 ? process.argv[shotsIdx + 1] : '';

const CANDIDATES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].filter(Boolean);
const CHROME = CANDIDATES.find(p => existsSync(p));
if (!CHROME) {
  console.error('Chrome/Edge를 찾지 못했습니다 (CHROME 환경 변수로 지정하세요).');
  process.exit(2);
}

const W = 480;
const H = 360;

/* ---------- 순수 JS GIF89a 인코더 (Median-Cut 255색 + 투명 차분 프레임 + LZW) ---------- */
function buildPalette(frames, maxColors = 255) {
  // 5-5-5 비트 히스토그램으로 고유 색상 수집
  const hist = new Uint32Array(32768);
  for (const rgba of frames) {
    for (let i = 0; i < rgba.length; i += 4) {
      const key = ((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3);
      hist[key]++;
    }
  }
  const entries = [];
  for (let key = 0; key < 32768; key++) {
    const count = hist[key];
    if (!count) continue;
    const r = ((key >> 10) & 31) * 8 + 4;
    const g = ((key >> 5) & 31) * 8 + 4;
    const b = (key & 31) * 8 + 4;
    entries.push({ r, g, b, count });
  }
  if (entries.length <= maxColors) {
    const pal = entries.map(e => [e.r, e.g, e.b]);
    while (pal.length < 256) pal.push([0, 0, 0]);
    return pal;
  }

  function makeBox(items) {
    let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0, total = 0;
    for (const it of items) {
      if (it.r < rMin) rMin = it.r;
      if (it.r > rMax) rMax = it.r;
      if (it.g < gMin) gMin = it.g;
      if (it.g > gMax) gMax = it.g;
      if (it.b < bMin) bMin = it.b;
      if (it.b > bMax) bMax = it.b;
      total += it.count;
    }
    const rSpan = rMax - rMin, gSpan = gMax - gMin, bSpan = bMax - bMin;
    const range = Math.max(rSpan, gSpan, bSpan);
    const axis = range === rSpan ? 'r' : range === gSpan ? 'g' : 'b';
    return { items, total, range, axis, score: range * Math.sqrt(total) };
  }

  const boxes = [makeBox(entries)];
  while (boxes.length < maxColors) {
    let bestIdx = -1, bestScore = -1;
    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].items.length > 1 && boxes[i].score > bestScore) {
        bestScore = boxes[i].score;
        bestIdx = i;
      }
    }
    if (bestIdx < 0) break;
    const box = boxes.splice(bestIdx, 1)[0];
    box.items.sort((a, b) => a[box.axis] - b[box.axis]);
    let half = box.total / 2, acc = 0, split = 1;
    for (let i = 0; i < box.items.length - 1; i++) {
      acc += box.items[i].count;
      if (acc >= half) { split = i + 1; break; }
    }
    boxes.push(makeBox(box.items.slice(0, split)), makeBox(box.items.slice(split)));
  }

  const pal = boxes.map(box => {
    let r = 0, g = 0, b = 0, w = 0;
    for (const it of box.items) {
      r += it.r * it.count;
      g += it.g * it.count;
      b += it.b * it.count;
      w += it.count;
    }
    return [Math.round(r / w), Math.round(g / w), Math.round(b / w)];
  });
  while (pal.length < 256) pal.push([0, 0, 0]);
  return pal;
}

function buildLookup(palette, usedCount = 255) {
  const lut = new Uint8Array(32768);
  for (let key = 0; key < 32768; key++) {
    const r = ((key >> 10) & 31) * 8 + 4;
    const g = ((key >> 5) & 31) * 8 + 4;
    const b = (key & 31) * 8 + 4;
    let best = 0, bestDist = Infinity;
    for (let i = 0; i < usedCount; i++) {
      const dr = r - palette[i][0];
      const dg = g - palette[i][1];
      const db = b - palette[i][2];
      const d = dr * dr * 2 + dg * dg * 4 + db * db;
      if (d < bestDist) { bestDist = d; best = i; if (d === 0) break; }
    }
    lut[key] = best;
  }
  return lut;
}

function quantizeFrame(rgba, lut) {
  const out = new Uint8Array(rgba.length >> 2);
  for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
    const key = ((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3);
    out[p] = lut[key];
  }
  return out;
}

function lzwEncode(indices, minCodeSize = 8) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const maxTable = 4096;

  // 정수 키 해시 테이블 (4096 * 256 대신 Int32Array 오픈 어드레싱)
  const TABLE_SIZE = 8192;
  const keys = new Int32Array(TABLE_SIZE).fill(-1);
  const vals = new Int16Array(TABLE_SIZE);

  const outBytes = [];
  let bitBuf = 0, bitCount = 0;
  function emit(code, width) {
    bitBuf |= (code << bitCount);
    bitCount += width;
    while (bitCount >= 8) {
      outBytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  }

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  emit(clearCode, codeSize);

  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    let slot = ((key * 2654435761) >>> 19) & (TABLE_SIZE - 1);
    let found = -1;
    while (keys[slot] !== -1) {
      if (keys[slot] === key) { found = vals[slot]; break; }
      slot = (slot + 1) & (TABLE_SIZE - 1);
    }
    if (found !== -1) {
      prefix = found;
    } else {
      emit(prefix, codeSize);
      if (nextCode < maxTable) {
        keys[slot] = key;
        vals[slot] = nextCode++;
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(clearCode, codeSize);
        keys.fill(-1);
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
      }
      prefix = k;
    }
  }
  emit(prefix, codeSize);
  emit(eoiCode, codeSize);
  if (bitCount > 0) outBytes.push(bitBuf & 0xff);

  // GIF 서브블록 (최대 255바이트 단위)
  const blocks = [minCodeSize];
  for (let i = 0; i < outBytes.length; i += 255) {
    const end = Math.min(i + 255, outBytes.length);
    blocks.push(end - i);
    for (let j = i; j < end; j++) blocks.push(outBytes[j]);
  }
  blocks.push(0);
  return Buffer.from(blocks);
}

function encodeGif(width, height, framesRgba, delaysCs) {
  const TRANSPARENT = 255;
  const palette = buildPalette(framesRgba, 255);
  const lut = buildLookup(palette, 255);
  const indexed = framesRgba.map(f => quantizeFrame(f, lut));

  const chunks = [];
  // Header + Logical Screen Descriptor
  const header = Buffer.alloc(13);
  header.write('GIF89a', 0, 'ascii');
  header.writeUInt16LE(width, 6);
  header.writeUInt16LE(height, 8);
  header[10] = 0xf7; // Global Color Table=1, ColorRes=7, Sort=0, Size=7 (256색)
  header[11] = 0;
  header[12] = 0;
  chunks.push(header);

  // Global Color Table (256 * 3 bytes)
  const gct = Buffer.alloc(256 * 3);
  for (let i = 0; i < 256; i++) {
    gct[i * 3] = palette[i][0];
    gct[i * 3 + 1] = palette[i][1];
    gct[i * 3 + 2] = palette[i][2];
  }
  chunks.push(gct);

  // NETSCAPE2.0 무한 루프 확장
  chunks.push(Buffer.from([
    0x21, 0xff, 0x0b,
    0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
    0x03, 0x01, 0x00, 0x00, 0x00
  ]));

  let prev = null;
  for (let f = 0; f < indexed.length; f++) {
    const cur = indexed[f];
    const delay = delaysCs[f] ?? 15;
    let x0 = 0, y0 = 0, x1 = width - 1, y1 = height - 1;
    let useTransparent = false;
    let pixels;

    if (prev) {
      x0 = width; y0 = height; x1 = -1; y1 = -1;
      for (let y = 0; y < height; y++) {
        const row = y * width;
        for (let x = 0; x < width; x++) {
          if (cur[row + x] !== prev[row + x]) {
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
      }
      if (x1 < x0) { x0 = 0; y0 = 0; x1 = 0; y1 = 0; }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      pixels = new Uint8Array(bw * bh);
      useTransparent = true;
      for (let y = 0; y < bh; y++) {
        const srcRow = (y0 + y) * width + x0;
        const dstRow = y * bw;
        for (let x = 0; x < bw; x++) {
          const idx = cur[srcRow + x];
          pixels[dstRow + x] = idx === prev[srcRow + x] ? TRANSPARENT : idx;
        }
      }
    } else {
      pixels = cur;
    }

    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;

    // Graphic Control Extension (Disposal=1: Do not dispose)
    const gce = Buffer.alloc(8);
    gce[0] = 0x21; gce[1] = 0xf9; gce[2] = 0x04;
    gce[3] = (1 << 2) | (useTransparent ? 1 : 0);
    gce.writeUInt16LE(delay, 4);
    gce[6] = useTransparent ? TRANSPARENT : 0;
    gce[7] = 0x00;
    chunks.push(gce);

    // Image Descriptor
    const desc = Buffer.alloc(10);
    desc[0] = 0x2c;
    desc.writeUInt16LE(x0, 1);
    desc.writeUInt16LE(y0, 3);
    desc.writeUInt16LE(bw, 5);
    desc.writeUInt16LE(bh, 7);
    desc[9] = 0x00;
    chunks.push(desc);

    chunks.push(lzwEncode(pixels, 8));
    prev = cur;
  }

  chunks.push(Buffer.from([0x3b])); // Trailer
  return Buffer.concat(chunks);
}

/* ---------- 브라우저에서 3종 시퀀스 그리기 (Canvas 2D) ---------- */
function buildHtml(fontRegB64, fontBoldB64) {
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><style>
@font-face { font-family: 'Galmuri11'; src: url(data:font/woff2;base64,${fontRegB64}) format('woff2'); font-weight: 400; }
@font-face { font-family: 'Galmuri11'; src: url(data:font/woff2;base64,${fontBoldB64}) format('woff2'); font-weight: 700; }
body { margin: 0; background: #0d1124; }
canvas { display: block; }
</style></head><body>
<canvas id="c" width="${W}" height="${H}"></canvas>
<canvas id="sheet" width="${W * 2}" height="${H * 2}"></canvas>
<script>
const W = ${W}, H = ${H};
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const F_KR = "'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";
const F_PX = "'Galmuri11', 'Malgun Gothic', monospace";

function rrect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawBackdrop(glowColor, phaseText, stepText, progress, hw) {
  // 배경 어두운 공방 블루프린트
  ctx.fillStyle = '#0d1124';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(120, 145, 220, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 24) {
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke();
  }
  for (let y = 0; y <= H; y += 24) {
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke();
  }

  // 상태별 은은한 앰비언트 글로우
  const grad = ctx.createRadialGradient(246, 184, 30, 246, 184, 195);
  grad.addColorStop(0, glowColor);
  grad.addColorStop(1, 'rgba(13, 17, 36, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 책상 표면 라인
  ctx.fillStyle = '#141934';
  ctx.fillRect(0, 314, W, 46);
  ctx.fillStyle = '#2a335c';
  ctx.fillRect(0, 314, W, 2);

  // 기기 그림자
  ctx.fillStyle = 'rgba(4, 6, 16, 0.65)';
  ctx.beginPath();
  ctx.ellipse(246, 323, 128, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // 상단 좌측 상태 필
  rrect(16, 12, 236, 24, 6);
  ctx.fillStyle = '#171d38';
  ctx.fill();
  ctx.strokeStyle = '#364170';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ffcf71';
  ctx.font = '700 11px ' + F_PX;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(stepText, 24, 24);

  ctx.fillStyle = '#eef1ff';
  ctx.font = '700 12px ' + F_KR;
  ctx.fillText(phaseText, 88, 24);

  // 상단 우측 하드웨어 활성 표시칩
  const chips = [
    ['Wi-Fi', hw.wifi, '#8fb4ff'],
    ['MIC', hw.mic, '#74f5ce'],
    ['SPK', hw.spk, '#ffcf71'],
    ['TOUCH', hw.touch, '#cfbaff']
  ];
  let cx = W - 16;
  for (let i = chips.length - 1; i >= 0; i--) {
    const [label, on, col] = chips[i];
    const cw = label.length * 7 + 16;
    cx -= cw;
    rrect(cx, 13, cw, 22, 5);
    ctx.fillStyle = on ? 'rgba(20, 28, 52, 0.96)' : '#12162b';
    ctx.fill();
    ctx.strokeStyle = on ? col : '#2a3154';
    ctx.lineWidth = on ? 1.5 : 1;
    ctx.stroke();
    ctx.fillStyle = on ? col : '#566085';
    ctx.font = '700 10px ' + F_PX;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx + cw / 2, 24);
    cx -= 5;
  }

  // 하단 책상 위 진행 바
  const barW = 240, barX = (W - barW) / 2, barY = 342;
  rrect(barX, barY, barW, 5, 3);
  ctx.fillStyle = '#202747';
  ctx.fill();
  rrect(barX, barY, Math.max(8, barW * progress), 5, 3);
  ctx.fillStyle = '#74f5ce';
  ctx.fill();
}

// M5Stack CoreS3 SE 본체 목업 (272x262, 중앙 246,184) + 좌측 USB-C 케이블 + 우측 스피커 음파
function drawCoreS3Body(hw, frameIdx) {
  const bx = 110, by = 50, bw = 272, bh = 264;

  // 좌측 USB-C 상시 전원 케이블 (CoreS3 SE 배터리 미포함·거치형 특징)
  ctx.save();
  ctx.strokeStyle = '#20253a';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 272);
  ctx.bezierCurveTo(38, 272, 46, 218, 92, 218);
  ctx.stroke();
  ctx.strokeStyle = '#3a4366';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 270);
  ctx.bezierCurveTo(38, 270, 46, 216, 92, 216);
  ctx.stroke();

  // USB-C 커넥터 플러그 부트
  rrect(76, 206, 26, 24, 4);
  ctx.fillStyle = '#262d47';
  ctx.fill();
  ctx.strokeStyle = '#4f5b87';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#9aa8cc';
  ctx.fillRect(101, 211, 9, 14);

  // USB-C 케이블 라벨
  rrect(14, 180, 74, 20, 4);
  ctx.fillStyle = '#141932';
  ctx.fill();
  ctx.strokeStyle = '#384370';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#9fb0db';
  ctx.font = '700 10px ' + F_PX;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('USB-C 5V', 51, 190);
  ctx.restore();

  // 우측 1W 내장 스피커 음파 (SPK 활성 시)
  if (hw.spk) {
    ctx.save();
    for (let k = 0; k < 3; k++) {
      const phase = ((frameIdx * 0.45 + k * 0.8) % 2.4) / 2.4;
      const rad = 18 + phase * 42;
      const alpha = (1 - phase) * 0.85;
      ctx.strokeStyle = hw.spkColor || ('rgba(255, 207, 113, ' + alpha.toFixed(2) + ')');
      if (hw.spkColorRgb) ctx.strokeStyle = 'rgba(' + hw.spkColorRgb + ',' + alpha.toFixed(2) + ')';
      ctx.lineWidth = 3 - phase * 1.4;
      ctx.beginPath();
      ctx.arc(bx + bw + 4, by + bh * 0.54, rad, -0.58, 0.58);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 본체 외곽 라이트 그레이/실버 알루미늄 림 (실제 CoreS3 SE 외형)
  const rimGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  rimGrad.addColorStop(0, '#cfd7ea');
  rimGrad.addColorStop(0.45, '#9ca6c2');
  rimGrad.addColorStop(1, '#5e6885');
  rrect(bx, by, bw, bh, 22);
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 상단 하이라이트 라인
  rrect(bx + 3, by + 3, bw - 6, bh - 6, 19);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 검정 글라스 전면 베젤
  const gx = bx + 9, gy = by + 9, gw = bw - 18, gh = bh - 18;
  rrect(gx, gy, gw, gh, 15);
  ctx.fillStyle = '#0f121e';
  ctx.fill();
  ctx.strokeStyle = '#252b42';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 전면 유리 은은한 대각선 반사광
  ctx.save();
  rrect(gx, gy, gw, gh, 15);
  ctx.clip();
  const sheen = ctx.createLinearGradient(gx, gy, gx + 140, gy + 140);
  sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.01)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(gx, gy, gw, gh);
  ctx.restore();

  // 하단 베젤: 듀얼 마이크(ES7210) 핀홀 2개 + 터치 심볼 + 모델명
  const bezelY = by + bh - 26;
  for (const mx of [bx + 54, bx + bw - 54]) {
    if (hw.mic) {
      ctx.fillStyle = 'rgba(116, 245, 206, 0.35)';
      ctx.beginPath(); ctx.arc(mx, bezelY, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = hw.mic ? '#74f5ce' : '#2f3652';
    ctx.beginPath(); ctx.arc(mx, bezelY, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#4b5478';
  ctx.font = '700 10px ' + F_PX;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('‹   ○   ›', bx + bw / 2, bezelY - 5);
  ctx.fillStyle = '#7985ad';
  ctx.font = '700 8.5px ' + F_PX;
  ctx.fillText('M5Stack CoreS3 SE', bx + bw / 2, bezelY + 8);

  // 우측 프레임 스피커 그릴 점
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = hw.spk ? '#ffcf71' : '#3a425e';
    ctx.beginPath();
    ctx.arc(bx + bw - 3.5, by + 126 + i * 10, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2.0인치 320×240 (4:3) 컬러 IPS 스크린 영역 반환
  const sx = bx + 20, sy = by + 22, sw = 232, sh = 174;
  rrect(sx - 2, sy - 2, sw + 4, sh + 4, 6);
  ctx.fillStyle = '#060812';
  ctx.fill();
  ctx.strokeStyle = '#2d3554';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  return { sx, sy, sw, sh };
}

function drawTouchRipple(x, y, t, color = '#cfbaff') {
  ctx.save();
  const r = 8 + t * 22;
  ctx.strokeStyle = color;
  ctx.globalAlpha = Math.max(0, 1 - t);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.globalAlpha = Math.max(0, (1 - t) * 0.35);
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ==================== GIF 1: AI 음성 비서 로봇 ==================== */
function renderVoice(f, total) {
  let phase, step, glow, hw;
  if (f < 8) {
    phase = '대기 · 눈 깜빡임'; step = 'STEP 1/4'; glow = 'rgba(116, 245, 206, 0.16)';
    hw = { wifi: true, mic: false, spk: false, touch: false };
  } else if (f < 16) {
    phase = '터치 & 듣는 중'; step = 'STEP 2/4'; glow = 'rgba(116, 245, 206, 0.28)';
    hw = { wifi: true, mic: true, spk: false, touch: true };
  } else if (f < 22) {
    phase = '생각 중 · LLM 처리'; step = 'STEP 3/4'; glow = 'rgba(207, 186, 255, 0.26)';
    hw = { wifi: true, mic: false, spk: false, touch: false };
  } else {
    phase = '말하는 중 · TTS 응답'; step = 'STEP 4/4'; glow = 'rgba(255, 207, 113, 0.28)';
    hw = { wifi: true, mic: false, spk: true, touch: false, spkColorRgb: '116, 245, 206' };
  }

  drawBackdrop(glow, phase, step, (f + 1) / total, hw);
  const { sx, sy, sw, sh } = drawCoreS3Body(hw, f);

  ctx.save();
  rrect(sx, sy, sw, sh, 4);
  ctx.clip();

  // IPS 배경
  const bg = ctx.createLinearGradient(sx, sy, sx, sy + sh);
  bg.addColorStop(0, '#0a1026');
  bg.addColorStop(1, '#121836');
  ctx.fillStyle = bg;
  ctx.fillRect(sx, sy, sw, sh);

  // 상단 상태바
  ctx.fillStyle = '#151c3b';
  ctx.fillRect(sx, sy, sw, 24);
  ctx.fillStyle = '#74f5ce';
  ctx.font = '700 10px ' + F_PX;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('AI VOICE BOT', sx + 8, sy + 12);

  const badgeCol = f < 8 ? '#8fb4ff' : f < 16 ? '#74f5ce' : f < 22 ? '#cfbaff' : '#ffcf71';
  const badgeTxt = f < 8 ? '● 대기' : f < 16 ? '● 듣는 중' : f < 22 ? '● 생각 중' : '● 말하는 중';
  ctx.fillStyle = badgeCol;
  ctx.font = '700 11px ' + F_KR;
  ctx.textAlign = 'right';
  ctx.fillText(badgeTxt, sx + sw - 8, sy + 12);

  const cx = sx + sw / 2;

  if (f < 8) {
    // 대기: 부드러운 눈 깜빡임
    const blink = (f === 4 || f === 5);
    const eyeY = sy + 72;
    for (const dx of [-38, 38]) {
      ctx.fillStyle = '#74f5ce';
      if (blink) {
        rrect(cx + dx - 18, eyeY + 4, 36, 6, 3);
        ctx.fill();
      } else {
        rrect(cx + dx - 16, eyeY - 14, 32, 34, 11);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cx + dx - 5, eyeY - 5, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // 작은 미소
    ctx.strokeStyle = '#8fb4ff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, sy + 104, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // 하단 PTT 버튼
    rrect(sx + 28, sy + 132, sw - 56, 30, 15);
    ctx.fillStyle = '#1f2b52';
    ctx.fill();
    ctx.strokeStyle = '#74f5ce';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#eef1ff';
    ctx.font = '700 12px ' + F_KR;
    ctx.textAlign = 'center';
    ctx.fillText('화면을 눌러 말하기', cx, sy + 147);
  } else if (f < 16) {
    // 터치 & 듣는 중: 실시간 듀얼 마이크 파형
    const t = f - 8;
    // 커진 집중 눈
    for (const dx of [-34, 34]) {
      ctx.fillStyle = '#74f5ce';
      rrect(cx + dx - 12, sy + 36, 24, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#0a1026';
      ctx.beginPath(); ctx.arc(cx + dx, sy + 48, 5, 0, Math.PI * 2); ctx.fill();
    }
    // 실시간 오디오 파형 바 15개
    const bars = 15, bwBar = 8, gap = 4, totalW = bars * bwBar + (bars - 1) * gap;
    const startX = cx - totalW / 2;
    for (let i = 0; i < bars; i++) {
      const env = Math.sin(((i + 0.5) / bars) * Math.PI);
      const wave = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.95 + i * 0.72));
      const bhBar = Math.max(8, Math.round(48 * env * wave));
      ctx.fillStyle = i % 2 === 0 ? '#74f5ce' : '#8fb4ff';
      rrect(startX + i * (bwBar + gap), sy + 95 - bhBar / 2, bwBar, bhBar, 4);
      ctx.fill();
    }
    // 인식 중인 음성 텍스트
    rrect(sx + 12, sy + 132, sw - 24, 30, 8);
    ctx.fillStyle = '#152736';
    ctx.fill();
    ctx.strokeStyle = '#74f5ce';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#eef1ff';
    ctx.font = '700 12px ' + F_KR;
    ctx.textAlign = 'center';
    const spoken = t < 3 ? '“오늘 공방...”' : '“오늘 공방 일정 알려줘”';
    ctx.fillText(spoken, cx, sy + 147);

    if (t < 4) drawTouchRipple(cx + 58, sy + 146, t / 3.5, '#74f5ce');
  } else if (f < 22) {
    // 생각 중: 회전 링 + 호기심 눈
    const t = f - 16;
    // 살짝 위를 보는 눈
    for (const dx of [-34, 34]) {
      ctx.fillStyle = '#cfbaff';
      rrect(cx + dx - 14, sy + 40, 28, 22, 9);
      ctx.fill();
      ctx.fillStyle = '#121836';
      ctx.beginPath(); ctx.arc(cx + dx + 4, sy + 47, 5, 0, Math.PI * 2); ctx.fill();
    }
    // 회전 로딩 아크
    const ang = t * 1.05;
    ctx.strokeStyle = '#2d355e';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, sy + 96, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#cfbaff';
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, sy + 96, 20, ang, ang + 2.3); ctx.stroke();
    ctx.strokeStyle = '#ffcf71';
    ctx.beginPath(); ctx.arc(cx, sy + 96, 12, -ang * 1.3, -ang * 1.3 + 1.8); ctx.stroke();

    // 상태 텍스트
    const dots = '.'.repeat((t % 3) + 1);
    ctx.fillStyle = '#cfbaff';
    ctx.font = '700 13px ' + F_KR;
    ctx.textAlign = 'center';
    ctx.fillText('AI 답변 생각하는 중' + dots, cx, sy + 144);
  } else {
    // 말하는 중: 웃는 컬러 표정 + 말풍선 + 스피커 음파
    const t = f - 22;
    // 반달 웃는 눈
    ctx.strokeStyle = '#ffcf71';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const dx of [-38, 38]) {
      ctx.beginPath();
      ctx.arc(cx + dx, sy + 56, 14, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
    // 볼 홍조
    ctx.fillStyle = 'rgba(255, 125, 140, 0.45)';
    ctx.beginPath(); ctx.ellipse(cx - 56, sy + 64, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 56, sy + 64, 8, 5, 0, 0, Math.PI * 2); ctx.fill();

    // 움직이는 입 + 미니 음파
    const mouthH = 5 + Math.abs(Math.sin(t * 1.3)) * 10;
    ctx.fillStyle = '#74f5ce';
    rrect(cx - 12, sy + 66 - mouthH / 2, 24, mouthH, 6);
    ctx.fill();

    // 말풍선
    rrect(sx + 10, sy + 88, sw - 20, 56, 10);
    ctx.fillStyle = '#1a2548';
    ctx.fill();
    ctx.strokeStyle = '#ffcf71';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#eef1ff';
    ctx.font = '700 12.5px ' + F_KR;
    ctx.textAlign = 'center';
    ctx.fillText('“CoreS3 SE 보드가 12/24', cx, sy + 107);
    ctx.fillStyle = '#74f5ce';
    ctx.fillText('도착 예정이에요!”', cx, sy + 127);

    // 하단 1W 스피커 출력 바
    for (let i = 0; i < 11; i++) {
      const h = 4 + Math.round(Math.abs(Math.sin(t * 1.2 + i * 0.8)) * 10);
      ctx.fillStyle = '#ffcf71';
      ctx.fillRect(cx - 54 + i * 10, sy + 164 - h, 6, h);
    }
  }
  ctx.restore();
}

/* ==================== GIF 2: 데스크 포모도로 & 레트로 사운드보드 ==================== */
function renderPomodoro(f, total) {
  let phase, step, glow, hw;
  if (f < 12) {
    phase = '포모도로 집중 타이머'; step = 'MODE 1/3'; glow = 'rgba(255, 125, 140, 0.22)';
    hw = { wifi: false, mic: true, spk: false, touch: false };
  } else if (f < 18) {
    phase = '완료 알람 · 멜로디 출력'; step = 'MODE 2/3'; glow = 'rgba(255, 207, 113, 0.30)';
    hw = { wifi: false, mic: false, spk: true, touch: false, spkColorRgb: '255, 207, 113' };
  } else {
    phase = '사운드보드 & 박수 감지'; step = 'MODE 3/3'; glow = 'rgba(116, 245, 206, 0.24)';
    hw = { wifi: false, mic: f >= 26, spk: f < 26, touch: f < 26, spkColorRgb: '116, 245, 206' };
  }

  drawBackdrop(glow, phase, step, (f + 1) / total, hw);
  const { sx, sy, sw, sh } = drawCoreS3Body(hw, f);

  ctx.save();
  rrect(sx, sy, sw, sh, 4);
  ctx.clip();

  ctx.fillStyle = '#0b1024';
  ctx.fillRect(sx, sy, sw, sh);

  const cx = sx + sw / 2;

  if (f < 12) {
    // 카운트다운 시퀀스
    const times = ['25:00', '24:59', '24:58', '18:20', '12:30', '08:15', '04:00', '01:00', '00:05', '00:03', '00:02', '00:01'];
    const fracs = [0.02, 0.06, 0.10, 0.28, 0.50, 0.67, 0.84, 0.93, 0.96, 0.975, 0.988, 0.996];
    const frac = fracs[f];

    // 상단 바
    ctx.fillStyle = '#181c36';
    ctx.fillRect(sx, sy, sw, 22);
    ctx.fillStyle = '#ff7d8c';
    ctx.font = '700 11px ' + F_KR;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('● 집중 타이머', sx + 8, sy + 11);
    ctx.fillStyle = '#9aa8cc';
    ctx.font = '700 10px ' + F_PX;
    ctx.textAlign = 'right';
    ctx.fillText('STANDALONE', sx + sw - 8, sy + 11);

    // 원형 진행바
    const r = 49, cy = sy + 84;
    ctx.strokeStyle = '#232a4c';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = frac > 0.85 ? '#ffcf71' : '#ff7d8c';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();

    // 타이머 숫자
    ctx.fillStyle = '#eef1ff';
    ctx.font = '700 24px ' + F_PX;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(times[f], cx, cy - 3);
    ctx.fillStyle = '#9aa8cc';
    ctx.font = '700 10.5px ' + F_KR;
    ctx.fillText('25분 세션 진행 중', cx, cy + 20);

    // 하단 책상 소음계 + 박수 안내
    ctx.fillStyle = '#141a34';
    rrect(sx + 10, sy + 142, sw - 20, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#74f5ce';
    ctx.font = '700 10px ' + F_KR;
    ctx.textAlign = 'left';
    ctx.fillText('소음', sx + 18, sy + 154);
    const dbLvl = 4 + ((f * 3) % 5);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i < dbLvl ? (i > 7 ? '#ffcf71' : '#74f5ce') : '#263056';
      ctx.fillRect(sx + 48 + i * 8, sy + 149, 5, 10);
    }
    ctx.fillStyle = '#ffcf71';
    ctx.textAlign = 'right';
    ctx.fillText('박수: 일시정지', sx + sw - 16, sy + 154);
  } else if (f < 18) {
    // 완료 알람 + 음표 & 스피커 펄스
    const t = f - 12;
    const pulse = (t % 2 === 0);
    ctx.fillStyle = pulse ? '#1f2338' : '#141a30';
    ctx.fillRect(sx, sy, sw, sh);

    // 원형 펄스
    const pr = 34 + (t % 3) * 18;
    ctx.strokeStyle = 'rgba(255, 207, 113, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, sy + 72, pr, 0, Math.PI * 2); ctx.stroke();

    // 중앙 알람 배지
    rrect(cx - 58, sy + 42, 116, 60, 14);
    ctx.fillStyle = '#ffcf71';
    ctx.fill();
    ctx.fillStyle = '#1b162a';
    ctx.font = '700 22px ' + F_PX;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('00:00', cx, sy + 64);
    ctx.font = '700 12px ' + F_KR;
    ctx.fillText('집중 완료!', cx, sy + 86);

    // 음표 애니메이션
    const dy1 = Math.sin(t * 1.4) * 6;
    const dy2 = Math.cos(t * 1.4) * 6;
    ctx.fillStyle = '#74f5ce';
    ctx.font = '700 22px ' + F_KR;
    ctx.fillText('♪', cx - 76, sy + 52 + dy1);
    ctx.fillStyle = '#ff7d8c';
    ctx.fillText('♫', cx + 76, sy + 56 + dy2);

    // 하단 휴식 전환 배너
    rrect(sx + 16, sy + 124, sw - 32, 34, 8);
    ctx.fillStyle = '#122b2e';
    ctx.fill();
    ctx.strokeStyle = '#74f5ce';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#74f5ce';
    ctx.font = '700 13px ' + F_KR;
    ctx.fillText('5분 휴식 · 멜로디 재생 중', cx, sy + 141);
  } else {
    // 2×2 레트로 사운드보드 터치 패드 + 박수 감지
    const t = f - 18;
    ctx.fillStyle = '#161c38';
    ctx.fillRect(sx, sy, sw, 22);
    ctx.fillStyle = '#ffcf71';
    ctx.font = '700 11px ' + F_KR;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('레트로 사운드보드', sx + 8, sy + 11);
    ctx.fillStyle = '#74f5ce';
    ctx.font = '700 10px ' + F_PX;
    ctx.textAlign = 'right';
    ctx.fillText('2×2 TOUCH', sx + sw - 8, sy + 11);

    const activePad = t < 4 ? 0 : t < 8 ? 2 : 3;
    const pads = [
      { title: '레벨업', sub: '8-BIT UP', col: '#74f5ce', bg: '#133336' },
      { title: '동전 띵!', sub: 'COIN SFX', col: '#ffcf71', bg: '#332917' },
      { title: '완료 팡파르', sub: 'CLEAR!', col: '#cfbaff', bg: '#281f42' },
      { title: '박수 감지', sub: t >= 8 ? 'CLAP ON!' : 'MIC READY', col: '#ff7d8c', bg: '#381c2b' }
    ];
    const pw = 102, ph = 54, gapX = 10, gapY = 9;
    const startX = sx + 9, startY = sy + 29;
    pads.forEach((p, idx) => {
      const col = idx % 2, row = Math.floor(idx / 2);
      const px = startX + col * (pw + gapX);
      const py = startY + row * (ph + gapY);
      const isActive = idx === activePad;

      rrect(px, py, pw, ph, 8);
      ctx.fillStyle = isActive ? p.col : p.bg;
      ctx.fill();
      ctx.strokeStyle = p.col;
      ctx.lineWidth = isActive ? 2.5 : 1.5;
      ctx.stroke();

      ctx.fillStyle = isActive ? '#0d1124' : '#eef1ff';
      ctx.font = '700 13px ' + F_KR;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.title, px + pw / 2, py + 21);

      ctx.fillStyle = isActive ? '#1b223d' : p.col;
      ctx.font = '700 10px ' + F_PX;
      ctx.fillText(p.sub, px + pw / 2, py + 40);

      if (isActive && t < 8) {
        drawTouchRipple(px + pw / 2, py + ph / 2, (t % 4) / 3.5, '#ffffff');
      }
    });

    // 하단 상태 바 (박수 감지 강조)
    rrect(sx + 9, sy + 148, sw - 18, 20, 5);
    if (t >= 8) {
      ctx.fillStyle = '#ff7d8c';
      ctx.fill();
      ctx.fillStyle = '#120c1a';
      ctx.font = '700 11px ' + F_KR;
      ctx.textAlign = 'center';
      ctx.fillText('짝짝! 박수 2회 감지 → 타이머 토글', cx, sy + 158);
    } else {
      ctx.fillStyle = '#18203f';
      ctx.fill();
      ctx.fillStyle = '#b4bfdd';
      ctx.font = '700 10.5px ' + F_KR;
      ctx.textAlign = 'center';
      ctx.fillText(activePad === 0 ? '♪ 효과음 재생: 레벨업 (1W SPK)' : '♪ 효과음 재생: 완료 팡파르', cx, sy + 158);
    }
  }
  ctx.restore();
}

/* ==================== GIF 3: 공방 음성 브리핑 단말 ==================== */
function renderBriefing(f, total) {
  let phase, step, glow, hw;
  if (f < 9) {
    phase = '공방 상태 대기 화면'; step = 'STEP 1/3'; glow = 'rgba(143, 180, 255, 0.18)';
    hw = { wifi: true, mic: false, spk: false, touch: false };
  } else if (f < 22) {
    phase = '새 알림 + 음성 브리핑'; step = 'STEP 2/3'; glow = 'rgba(255, 207, 113, 0.28)';
    hw = { wifi: true, mic: false, spk: true, touch: false, spkColorRgb: '255, 207, 113' };
  } else {
    phase = '터치 확인 → 완료 체크'; step = 'STEP 3/3'; glow = 'rgba(116, 245, 206, 0.28)';
    hw = { wifi: true, mic: false, spk: false, touch: f < 26 };
  }

  drawBackdrop(glow, phase, step, (f + 1) / total, hw);
  const { sx, sy, sw, sh } = drawCoreS3Body(hw, f);

  ctx.save();
  rrect(sx, sy, sw, sh, 4);
  ctx.clip();

  ctx.fillStyle = '#0a1024';
  ctx.fillRect(sx, sy, sw, sh);

  // 공통 상단 상태 바
  ctx.fillStyle = '#151c3b';
  ctx.fillRect(sx, sy, sw, 22);
  ctx.fillStyle = '#8fb4ff';
  ctx.font = '700 10.5px ' + F_KR;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('공방 브리핑 단말', sx + 8, sy + 11);
  ctx.fillStyle = '#74f5ce';
  ctx.font = '700 10px ' + F_PX;
  ctx.textAlign = 'right';
  ctx.fillText('21:30  Wi-Fi', sx + sw - 8, sy + 11);

  const cx = sx + sw / 2;

  // 기본 대기 화면 (배경으로도 활용)
  function drawStandby() {
    // 2개 상태 카드
    rrect(sx + 10, sy + 32, 102, 54, 8);
    ctx.fillStyle = '#141e3c';
    ctx.fill();
    ctx.strokeStyle = '#74f5ce';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#9aa8cc';
    ctx.font = '700 10px ' + F_KR;
    ctx.textAlign = 'left';
    ctx.fillText('서버 상태', sx + 18, sy + 48);
    ctx.fillStyle = '#74f5ce';
    ctx.font = '700 14px ' + F_KR;
    ctx.fillText('● 정상 가동', sx + 18, sy + 70);

    rrect(sx + 120, sy + 32, 102, 54, 8);
    ctx.fillStyle = '#141e3c';
    ctx.fill();
    ctx.strokeStyle = '#8fb4ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#9aa8cc';
    ctx.font = '700 10px ' + F_KR;
    ctx.fillText('부품창고', sx + 128, sy + 48);
    ctx.fillStyle = '#eef1ff';
    ctx.font = '700 14px ' + F_KR;
    ctx.fillText('부품 12종', sx + 128, sy + 70);

    // 하단 상태 스트립
    rrect(sx + 10, sy + 96, sw - 20, 66, 8);
    ctx.fillStyle = '#111830';
    ctx.fill();
    ctx.strokeStyle = '#2d3761';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffcf71';
    ctx.font = '700 10.5px ' + F_PX;
    ctx.fillText('PERSONAL-SERVER', sx + 18, sy + 112);
    ctx.fillStyle = '#eef1ff';
    ctx.font = '700 12px ' + F_KR;
    ctx.fillText('새 알림 대기 중...', sx + 18, sy + 132);
    ctx.fillStyle = '#7987b0';
    ctx.font = '700 10.5px ' + F_KR;
    ctx.fillText('야간 무음 23:00 자동 예약', sx + 18, sy + 150);
  }

  if (f < 9) {
    drawStandby();
    // 미세한 폴링 깜빡임
    if (f % 3 === 1) {
      ctx.fillStyle = '#74f5ce';
      ctx.beginPath(); ctx.arc(sx + sw - 20, sy + 112, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (f < 26) {
    drawStandby();
    const t = f - 9;
    // 슬라이드 인 보간 (처음 3프레임)
    const slide = t < 3 ? (1 - (t + 1) / 3) * 180 : 0;
    const isPressed = (f >= 22);

    ctx.save();
    ctx.translate(0, slide);

    // 반투명 딤드 배경
    ctx.fillStyle = 'rgba(7, 10, 22, 0.72)';
    ctx.fillRect(sx, sy + 22, sw, sh - 22);

    // 알림 카드
    rrect(sx + 10, sy + 28, sw - 20, 138, 10);
    ctx.fillStyle = '#171f3e';
    ctx.fill();
    ctx.strokeStyle = isPressed ? '#74f5ce' : '#ffcf71';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 카드 헤더 배지
    rrect(sx + 18, sy + 36, 72, 20, 4);
    ctx.fillStyle = '#ffcf71';
    ctx.fill();
    ctx.fillStyle = '#1d1629';
    ctx.font = '700 11px ' + F_KR;
    ctx.textAlign = 'center';
    ctx.fillText('배포 완료', sx + 54, sy + 46);

    ctx.fillStyle = '#8fb4ff';
    ctx.font = '700 10px ' + F_PX;
    ctx.textAlign = 'right';
    ctx.fillText('WEBHOOK', sx + sw - 18, sy + 46);

    // 카드 제목 & 내용
    ctx.fillStyle = '#eef1ff';
    ctx.font = '700 13px ' + F_KR;
    ctx.textAlign = 'left';
    ctx.fillText('esp32-workshop 업데이트', sx + 18, sy + 72);
    ctx.fillStyle = '#b4bfdd';
    ctx.font = '700 11px ' + F_KR;
    ctx.fillText('포털 정상 반영 · 테스트 통과', sx + 18, sy + 90);

    // TTS 음성 파형 영역
    rrect(sx + 18, sy + 102, sw - 36, 22, 5);
    ctx.fillStyle = '#0e1429';
    ctx.fill();
    ctx.fillStyle = '#ffcf71';
    ctx.font = '700 10px ' + F_KR;
    ctx.fillText('음성 브리핑', sx + 25, sy + 113);
    for (let i = 0; i < 12; i++) {
      const active = f < 22;
      const bh = active ? 4 + Math.round(Math.abs(Math.sin(t * 1.15 + i * 0.7)) * 11) : 3;
      ctx.fillStyle = active ? '#74f5ce' : '#3a446d';
      ctx.fillRect(sx + 92 + i * 9, sy + 113 - bh / 2, 5, bh);
    }

    // 터치 확인 버튼
    rrect(sx + 18, sy + 130, sw - 36, 28, 7);
    ctx.fillStyle = isPressed ? '#74f5ce' : '#2b3868';
    ctx.fill();
    ctx.strokeStyle = '#74f5ce';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = isPressed ? '#0d1124' : '#eef1ff';
    ctx.font = '700 12px ' + F_KR;
    ctx.textAlign = 'center';
    ctx.fillText(isPressed ? '확인 처리 중...' : '터치하여 확인', cx, sy + 144);

    if (isPressed) {
      drawTouchRipple(cx + 22, sy + 144, (f - 22) / 3.5, '#ffffff');
    }
    ctx.restore();
  } else {
    // 완료 체크 화면
    const t = f - 26;
    ctx.fillStyle = '#0e242c';
    ctx.fillRect(sx, sy + 22, sw, sh - 22);

    const r = 28 + Math.sin(t * 0.8) * 2;
    ctx.fillStyle = '#74f5ce';
    ctx.beginPath(); ctx.arc(cx, sy + 80, r, 0, Math.PI * 2); ctx.fill();

    // 체크마크
    ctx.strokeStyle = '#0d1124';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 12, sy + 80);
    ctx.lineTo(cx - 3, sy + 90);
    ctx.lineTo(cx + 14, sy + 70);
    ctx.stroke();

    ctx.fillStyle = '#eef1ff';
    ctx.font = '700 15px ' + F_KR;
    ctx.textAlign = 'center';
    ctx.fillText('알림 확인 완료!', cx, sy + 128);
    ctx.fillStyle = '#74f5ce';
    ctx.font = '700 11.5px ' + F_KR;
    ctx.fillText('대기 화면으로 복귀합니다', cx, sy + 150);
  }
  ctx.restore();
}

window.SCENES = {
  'voice-companion': {
    frames: 32,
    delays: [20,16,16,16,14,14,16,18, 14,14,14,14,14,14,14,18, 16,16,16,16,16,18, 16,16,16,16,16,16,16,16,20,26],
    keyFrames: [1, 12, 18, 26],
    stillFrame: 26,
    render: renderVoice
  },
  'pomodoro-soundboard': {
    frames: 32,
    delays: [24,18,16,16,16,16,16,16,16,16,16,20, 18,18,18,18,18,24, 18,16,16,18, 18,16,16,18, 18,18,18,18,20,26],
    keyFrames: [0, 14, 20, 28],
    stillFrame: 4,
    render: renderPomodoro
  },
  'workshop-briefing': {
    frames: 32,
    delays: [22,16,16,16,16,16,16,16,18, 12,12,12, 16,16,16,16,16,16,16,16,16,20, 14,14,14,16, 18,18,18,18,22,26],
    keyFrames: [2, 15, 23, 28],
    stillFrame: 15,
    render: renderBriefing
  }
};

window.renderFrameB64 = function(sceneName, frameIdx) {
  const sc = window.SCENES[sceneName];
  sc.render(frameIdx, sc.frames);
  const data = ctx.getImageData(0, 0, W, H).data;
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < data.length; i += chunk) {
    bin += String.fromCharCode.apply(null, data.subarray(i, i + chunk));
  }
  return btoa(bin);
};

window.renderFramePngB64 = function(sceneName, frameIdx) {
  const sc = window.SCENES[sceneName];
  sc.render(frameIdx, sc.frames);
  return canvas.toDataURL('image/png').split(',')[1];
};

window.renderDecodedGifSheetPng = async function(gifB64, keyFrames) {
  const bin = atob(gifB64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const decoder = new ImageDecoder({ data: bytes, type: 'image/gif' });
  await decoder.tracks.ready;
  const count = decoder.tracks.selectedTrack.frameCount;
  const sheet = document.getElementById('sheet');
  const sctx = sheet.getContext('2d');
  sctx.fillStyle = '#070914';
  sctx.fillRect(0, 0, W * 2, H * 2);
  for (let idx = 0; idx < keyFrames.length; idx++) {
    const fi = Math.min(keyFrames[idx], count - 1);
    const { image } = await decoder.decode({ frameIndex: fi });
    const gx = (idx % 2) * W;
    const gy = Math.floor(idx / 2) * H;
    sctx.drawImage(image, gx, gy);
    image.close();
    sctx.strokeStyle = '#ffcf71';
    sctx.lineWidth = 2;
    sctx.strokeRect(gx + 1, gy + 1, W - 2, H - 2);
  }
  decoder.close();
  return { count, png: sheet.toDataURL('image/png').split(',')[1] };
};
</script></body></html>`;
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  if (SHOTS_DIR) mkdirSync(SHOTS_DIR, { recursive: true });

  const fontRegB64 = readFileSync(FONT_REG).toString('base64');
  const fontBoldB64 = readFileSync(FONT_BOLD).toString('base64');

  const workDir = mkdtempSync(join(tmpdir(), 'm5-gifgen-'));
  const htmlPath = join(workDir, 'render.html');
  writeFileSync(htmlPath, buildHtml(fontRegB64, fontBoldB64));

  const profile = join(workDir, 'profile');
  const port = 9400 + Math.floor(Math.random() * 400);
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'
  ], { stdio: 'ignore' });

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let ws, seq = 0;
  const pending = new Map();
  const send = (method, params = {}) => {
    const id = ++seq;
    ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res, rej) => pending.set(id, { res, rej }));
  };
  const evaluate = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };

  try {
    let target;
    for (let i = 0; i < 40 && !target; i++) {
      try {
        target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
      } catch {
        await sleep(200);
      }
    }
    if (!target) throw new Error('Chrome 디버깅 포트 연결 실패');

    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        m.error ? p.rej(new Error(m.error.message)) : p.res(m.result);
      }
    };

    await send('Page.enable');
    await send('Runtime.enable');
    const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');
    await send('Page.navigate', { url: fileUrl });
    await sleep(500);
    // 캔버스만 있는 문서에서는 첫 fillText 전까지 @font-face 로드가 시작되지 않으므로 명시적으로 선로딩한다
    const fontStatus = await evaluate(`(async () => {
      const sample = 'STEP 1/4 Wi-Fi MIC SPK TOUCH 25:00 M5Stack CoreS3 SE 한글';
      const [reg, bold] = await Promise.all([
        document.fonts.load('400 14px Galmuri11', sample),
        document.fonts.load('700 14px Galmuri11', sample)
      ]);
      await document.fonts.ready;
      return {
        regLoaded: reg.length > 0 && reg.every(f => f.status === 'loaded'),
        boldLoaded: bold.length > 0 && bold.every(f => f.status === 'loaded'),
        checkReg: document.fonts.check('400 14px Galmuri11', sample),
        checkBold: document.fonts.check('700 14px Galmuri11', sample)
      };
    })()`);
    if (!fontStatus.regLoaded || !fontStatus.boldLoaded || !fontStatus.checkReg || !fontStatus.checkBold) {
      throw new Error('Galmuri11 웹폰트 로드 실패: ' + JSON.stringify(fontStatus));
    }
    console.log('웹폰트 선로딩 완료: Galmuri11 (400/700)');

    const sceneNames = await evaluate('Object.keys(window.SCENES)');
    for (const name of sceneNames) {
      const meta = await evaluate(`({ frames: window.SCENES[${JSON.stringify(name)}].frames, delays: window.SCENES[${JSON.stringify(name)}].delays, keyFrames: window.SCENES[${JSON.stringify(name)}].keyFrames, stillFrame: window.SCENES[${JSON.stringify(name)}].stillFrame })`);
      const framesRgba = [];
      for (let i = 0; i < meta.frames; i++) {
        const b64 = await evaluate(`window.renderFrameB64(${JSON.stringify(name)}, ${i})`);
        framesRgba.push(Buffer.from(b64, 'base64'));
      }
      const gifBuf = encodeGif(W, H, framesRgba, meta.delays);
      const outPath = join(OUT_DIR, `${name}.gif`);
      writeFileSync(outPath, gifBuf);
      console.log(`생성 완료: ${name}.gif (${meta.frames}프레임, ${(gifBuf.length / 1024).toFixed(1)} KB)`);

      const stillB64 = await evaluate(`window.renderFramePngB64(${JSON.stringify(name)}, ${meta.stillFrame})`);
      const stillBuf = Buffer.from(stillB64, 'base64');
      const stillPath = join(OUT_DIR, `${name}-still.png`);
      writeFileSync(stillPath, stillBuf);
      console.log(`정적 포스터 생성 완료: ${name}-still.png (프레임 #${meta.stillFrame}, ${(stillBuf.length / 1024).toFixed(1)} KB)`);

      if (SHOTS_DIR) {
        const res = await evaluate(`window.renderDecodedGifSheetPng(${JSON.stringify(gifBuf.toString('base64'))}, ${JSON.stringify(meta.keyFrames)})`);
        if (res.count !== meta.frames) throw new Error(`${name}.gif 디코딩 프레임 수 불일치: ${res.count} !== ${meta.frames}`);
        const sheetPath = join(SHOTS_DIR, `gif-sheet-${name}.png`);
        writeFileSync(sheetPath, Buffer.from(res.png, 'base64'));
        console.log(`  실제 GIF 디코딩 검증 및 시트 저장: ${sheetPath} (${res.count}프레임 확인)`);
      }
    }
  } finally {
    try { ws?.close(); } catch {}
    chrome.kill();
    await sleep(300);
    try { rmSync(workDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
