// Draws the stickers (.webp) and pictures (.jpg) of the notifier, one for each event.
// The file names must match the events in "src/server/services/notifier/constants.js".
//
// Usage: node scripts/notifier-artwork.js
// Requires Inkscape and ImageMagick 7 ("magick").
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const OUTPUT_PATH = path.resolve(__dirname, '../src/server/assets/notifier');
const tempPath = fs.mkdtempSync(path.join(os.tmpdir(), 'notifier-artwork-'));

const S = 'stroke="#22303c" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"';
const eyes = (o = '') => `<circle cx="226" cy="222" r="13" fill="#22303c"/><circle cx="286" cy="222" r="13" fill="#22303c"/><circle cx="231" cy="217" r="4" fill="#fff"/><circle cx="291" cy="217" r="4" fill="#fff"/>${o}`;
const smile = `<path d="M228 254 Q256 284 284 254" fill="none" ${S}/>`;
const frown = `<path d="M232 270 Q256 246 280 270" fill="none" ${S}/>`;
const flat = `<path d="M234 262 H278" fill="none" ${S}/>`;
const crossEyes = [226, 286].map(x => `<path d="M${x - 13} 209 l26 26 m0 -26 l-26 26" fill="none" ${S}/>`).join('');
const tri = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -52 L56 44 H-56 Z" fill="#ffd23f" ${S}/><path d="M0 -18 V12" fill="none" ${S}/><circle cy="29" r="6" fill="#22303c"/></g>`;
// event: [background color, face, extra shapes]
const moods = {
  alarm: ['#e5383b', `<path d="M206 196 l36 12 M306 196 l-36 12" fill="none" ${S}/>${eyes()}<ellipse cx="256" cy="266" rx="16" ry="19" fill="#22303c"/>`,
    '<path d="M128 150 Q92 200 128 250 M96 124 Q44 200 96 276 M384 150 Q420 200 384 250 M416 124 Q468 200 416 276" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round"/>'],
  error: ['#f77f00', crossEyes + frown, tri(382, 330, 1.05)],
  pause: ['#f4b400', eyes() + flat, `<rect x="352" y="272" width="26" height="92" rx="9" fill="#fff" ${S}/><rect x="396" y="272" width="26" height="92" rx="9" fill="#fff" ${S}/>`],
  finish: ['#2a9d5c', `<path d="M212 226 q14 -20 28 0 M272 226 q14 -20 28 0" fill="none" ${S}/><path d="M226 250 H286 Q280 286 256 286 Q232 286 226 250 Z" fill="#fff" ${S}/>`,
    '<path d="M346 306 l28 32 l54 -66" fill="none" stroke="#22303c" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/><path d="M346 306 l28 32 l54 -66" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/><g fill="#ffd23f"><circle cx="130" cy="170" r="11"/><rect x="96" y="250" width="20" height="20" transform="rotate(25 106 260)"/><circle cx="394" cy="180" r="11"/><rect x="136" y="330" width="18" height="18" transform="rotate(50 145 339)"/></g>'],
  stop: ['#5c6b7a', `<path d="M212 220 H240 M272 220 H300" fill="none" ${S}/>${flat}`, `<rect x="348" y="276" width="78" height="78" rx="12" fill="#e5383b" ${S}/>`],
  disconnect: ['#6a4c93', eyes('<path d="M300 244 q14 22 0 28 q-14 -6 0 -28" fill="#7cc6fe" stroke="#22303c" stroke-width="5"/>') + frown,
    `<path d="M66 330 H112 M400 330 H446" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/><rect x="110" y="304" width="52" height="52" rx="10" fill="#fff" ${S}/><path d="M162 318 h20 M162 342 h20" fill="none" ${S}/><rect x="350" y="304" width="52" height="52" rx="10" fill="#fff" ${S}/><path d="M330 290 l-14 -16 M322 330 h-22 M330 370 l-14 16" fill="none" stroke="#ffd23f" stroke-width="10" stroke-linecap="round"/>`],
  test: ['#1d7fd1', eyes() + smile, `<g transform="translate(386 316) rotate(-12)"><path d="M-46 -34 H46 Q56 -34 56 -24 V20 Q56 30 46 30 H-8 L-32 54 V30 H-46 Q-56 30 -56 20 V-24 Q-56 -34 -46 -34 Z" fill="#fff" ${S}/><circle cx="-24" cy="-2" r="7" fill="#22303c"/><circle r="7" cy="-2" fill="#22303c"/><circle cx="24" cy="-2" r="7" fill="#22303c"/></g>`],
};
for (const [name, [bg, face, extra]] of Object.entries(moods)) {
  const svg = path.join(tempPath, `${name}.svg`);
  const png = path.join(tempPath, `${name}.png`);
  fs.writeFileSync(svg, `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<circle cx="256" cy="256" r="240" fill="${bg}" stroke="#fff" stroke-width="24"/>
<rect x="222" y="62" width="68" height="70" fill="#b8c4ce" ${S}/>
<path d="M222 290 H290 V400 L256 446 L222 400 Z" fill="#dfe6ec" ${S}/>
<path d="M222 340 L290 304 M222 382 L290 346 M230 412 L290 382" fill="none" ${S}/>
<rect x="178" y="126" width="156" height="172" rx="34" fill="#f1f5f8" ${S}/>
<rect x="196" y="108" width="120" height="34" rx="10" fill="#8fa1b1" ${S}/>
${face}${extra}</svg>`);

  // Telegram requires stickers of 512 x 512 pixels
  execFileSync('inkscape', [svg, '-o', png, '-w', '512', '-h', '512'], { stdio: 'ignore' });
  execFileSync('magick', [png, '-quality', '90', path.join(OUTPUT_PATH, `${name}.webp`)]);
  execFileSync('magick', [png, '-background', 'white', '-flatten', '-quality', '88', path.join(OUTPUT_PATH, `${name}.jpg`)]);
}

fs.rmSync(tempPath, { recursive: true });
