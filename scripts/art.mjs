import sharp from "sharp";
let seed = 42;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noise = Array.from({ length: 4096 }, random);
function terrain(x) {
  let v = 0;
  for (let i = 1; i < 1000; i *= 2) {
    let t = (x * i) % 4095,
      k = Math.floor(t);
    v += (noise[k] - 0.5 + (noise[k + 1] - noise[k]) * (t - k)) / i ** 0.8;
  }
  return v;
}
let svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="2880" height="1140" viewBox="0 0 1440 570"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#c4ddff"/><stop offset=".43" stop-color="#eff7ff"/><stop offset=".56" stop-color="#fff2e0"/><stop offset="1" stop-color="#d9eaff"/></linearGradient><radialGradient id="glow"><stop stop-color="#ffdaaa"/><stop offset="1" stop-color="#ffebcc" stop-opacity="0"/></radialGradient></defs><rect width="1440" height="570" fill="url(#sky)"/><ellipse cx="1134" cy="243" rx="325" ry="195" fill="url(#glow)"/><circle cx="1134" cy="243" r="38" fill="#fffdf1"/>';
for (let i = 0; i < 5; i++) {
  let path = "M0 570";
  for (let x = 0; x <= 1440; x += 0.5) {
    let a = Math.abs(x - 715) / 720;
    let y =
      315 +
      34 * i -
      (105 + 12 * i) * a ** 1.7 +
      terrain(18 + i * 73 + x / 175) * (44 + i * 7) +
      Math.sin(x / 65 + i * 2) * 12;
    path += "L" + x + " " + y.toFixed(1);
  }
  svg +=
    '<linearGradient id="m' +
    i +
    '" x2="0" y2="1"><stop stop-color="' +
    ["#bccfec", "#a4c4ed", "#81abe4", "#6496d6", "#4577ba"][i] +
    '"/><stop offset=".68" stop-color="#e7f2ff"/></linearGradient><path fill="url(#m' +
    i +
    ')" d="' +
    path +
    ' L1440 570Z"/>';
}
for (const [x, y, s] of [
  [286, 175, 1],
  [322, 156, 0.68],
  [337, 189, 0.5],
  [1018, 214, 0.52],
  [1041, 204, 0.38],
])
  svg +=
    '<path transform="translate(' +
    x +
    " " +
    y +
    ") scale(" +
    s +
    ')" d="M-12 -4 Q-4 -4 0 0 Q5 -6 13 -6 Q5 -4 0 3 Q-5 -2 -12 -4" fill="#426697"/>';
const data = await sharp(Buffer.from(svg + "</svg>"))
  .removeAlpha()
  .raw()
  .toBuffer();
for (let i = 0; i < data.length; i += 3) {
  const d = (random() - 0.5) * 9;
  for (let j = 0; j < 3; j++) data[i + j] = Math.min(255, data[i + j] + d);
}
await sharp(data, { raw: { width: 2880, height: 1140, channels: 3 } })
  .webp({ quality: 88 })
  .toFile("public/dawn.webp");
await sharp("public/navi.svg").resize(180).png().toFile("public/touch.png");
await sharp("public/dawn.webp")
  .resize(1200, 630)
  .composite([
    { input: await sharp("public/navi.svg").resize(144).png().toBuffer() },
  ])
  .png()
  .toFile("public/share.png");
