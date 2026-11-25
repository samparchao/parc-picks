import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { assetTypes } from './asset-types.mjs';
import metadata from './package.json' with { type: 'json' };

const output = new URL('./.deploy/', import.meta.url);
await mkdir(output, { recursive: true });
const assets = Object.fromEntries(
  await Promise.all(
    Object.entries(assetTypes).map(async ([path, type]) => {
      const data = await readFile(new URL('./public' + path, import.meta.url));
      return [path, [type, data.toString('base64')]];
    }),
  ),
);
await writeFile(new URL('assets.mjs', output), 'export default ' + JSON.stringify(assets) + ';\n');
await writeFile(
  new URL('version.mjs', output),
  'export default ' + JSON.stringify(metadata.version) + ';\n',
);
