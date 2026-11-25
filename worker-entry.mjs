import { createWorker } from './worker.mjs';
import assets from './assets.mjs';
import version from './version.mjs';
export default createWorker(assets, version);
