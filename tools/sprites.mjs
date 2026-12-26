import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const blank = (width, height) =>
  sharp({ create: { width, height, channels: 4, background: clear } });
const cut = (file, left, top, width, height) =>
  sharp('assets/src/' + file + '.png')
    .extract({ left, top, width, height })
    .png()
    .toBuffer();
const save = (img, key) =>
  img.webp({ quality: 92 }).toFile('assets/' + key + '.webp');
const cells = [],
  atlas = {};
async function add(key, buffer, size = 188) {
  const {
    data,
    info: { width, height },
  } = await sharp(buffer)
    .trim({ threshold: 36 })
    .resize(size, size, { fit: 'inside' })
    .png()
    .toBuffer({ resolveWithObject: true });
  const left = (cells.length % 8) * 200 + 4,
    top = Math.floor(cells.length / 8) * 200 + 4;
  cells.push({ input: data, left, top });
  atlas[key] = [left, top, width, height];
}
async function sheet(file, keys, xs, ys) {
  const cols = xs.length - 1;
  for (const [i, key] of keys.split(' ').entries()) {
    const x = i % cols,
      y = Math.floor(i / cols);
    await add(
      key,
      await cut(file, xs[x], ys[y], xs[x + 1] - xs[x], ys[y + 1] - ys[y]),
    );
  }
}
await sheet(
  'ui',
  'play pause home globe loud quiet mute full fire bomb warp wheel heart cup close cap',
  [0, 314, 627, 940, 1254],
  [0, 314, 627, 941, 1254],
);
const logo = await cut('hero', 242, 0, 1054, 438);
const plane = await cut('hero', 99, 438, 1370, 586);
await save(sharp(logo), 'logo');
await save(sharp(plane), 'plane');
const poses = [];
for (const [index, angle] of [0, -15, 15].entries()) {
  const pose = await sharp(plane)
    .rotate(angle, { background: clear })
    .resize(508, 350, { fit: 'contain', background: clear })
    .png()
    .toBuffer();
  poses.push({ input: pose, left: index * 512, top: 0 });
  await add('pilot' + index, pose);
}
await blank(1536, 350).composite(poses).png().toFile('assets/src/poses.png');
const sky = await cut('scene', 13, 16, 1228, 297),
  shore = await cut('scene', 12, 371, 1230, 203),
  sea = await cut('scene', 13, 650, 1228, 246);
for (const [key, data] of Object.entries({ sky, shore, sea }))
  await save(sharp(data), key);
await sheet('scene', 'isle0 isle1 isle2', [0, 407, 836, 1254], [920, 1245]);
const resize = (data, width, height) =>
  sharp(data).resize(width, height, { fit: 'fill' }).png().toBuffer();
await save(
  blank(1280, 720).composite([
    { input: await resize(sky, 1280, 506), left: 0, top: 0 },
    { input: await resize(sea, 1280, 216), left: 0, top: 504 },
    { input: await resize(shore, 1280, 205), left: 0, top: 304 },
    { input: await resize(plane, 854, 365), left: 9, top: 289 },
    { input: await resize(logo, 778, 323), left: 397, top: 20 },
  ]),
  'cover',
);
await sharp(sky)
  .resize(512, 512)
  .composite([
    {
      input: await sharp(plane)
        .extract({ left: 315, top: 0, width: 586, height: 586 })
        .resize(512)
        .png()
        .toBuffer(),
    },
  ])
  .png()
  .toFile('assets/icon.png');
await sheet(
  'fleet',
  'drone crab gull fang',
  [0, 361, 714, 1081, 1448],
  [0, 366],
);
await sheet(
  'fleet',
  'squid mine shot orb',
  [0, 493, 753, 1100, 1448],
  [377, 700],
);
await sheet(
  'fleet',
  'safe fall spark burst',
  [0, 382, 730, 1020, 1448],
  [715, 1086],
);
await save(
  blank(1600, Math.ceil(cells.length / 8) * 200).composite(cells),
  'atlas',
);
await writeFile(
  'js/atlas.js',
  'export default ' + JSON.stringify(atlas, null, 2) + ';\n',
);
