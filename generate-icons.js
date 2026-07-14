const zlib = require("zlib");
const fs = require("fs");

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let j = 0; j < 8; j++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([t, data]);
  const crcVal = crc32(crcInput);
  const cBuf = Buffer.alloc(4);
  cBuf.writeUInt32BE(crcVal, 0);
  return Buffer.concat([len, t, data, cBuf]);
}

function createPNG(size, pixels) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);
  ihdrData.writeUInt32BE(size, 4);
  ihdrData[8] = 8;  // bit depth
  ihdrData[9] = 6;  // RGBA
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter method
  ihdrData[12] = 0; // interlace

  const stride = 1 + 4 * size;
  const raw = Buffer.alloc(size * stride);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0; // filter: None
    for (let x = 0; x < size; x++) {
      const base = y * stride + 1 + x * 4;
      const src = (y * size + x) * 4;
      raw[base] = pixels[src];
      raw[base + 1] = pixels[src + 1];
      raw[base + 2] = pixels[src + 2];
      raw[base + 3] = pixels[src + 3];
    }
  }

  const deflated = zlib.deflateSync(raw);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdrData),
    chunk("IDAT", deflated),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function dicePixels(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - size * 0.03;
  const dotR = size * 0.15;
  const bg = [0, 113, 227]; // #0071e3

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.sqrt(dx * dx + dy * dy);

      if (d <= outerR) {
        if (d <= dotR) {
          buf[i] = buf[i + 1] = buf[i + 2] = buf[i + 3] = 255; // white dot
        } else {
          buf[i] = bg[0];
          buf[i + 1] = bg[1];
          buf[i + 2] = bg[2];
          buf[i + 3] = 255;
        }
      }
    }
  }
  return buf;
}

fs.writeFileSync("icon-192.png", createPNG(192, dicePixels(192)));
fs.writeFileSync("icon-512.png", createPNG(512, dicePixels(512)));
console.log("Done: icon-192.png, icon-512.png");
