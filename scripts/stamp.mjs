import { readFileSync, writeFileSync } from 'node:fs';
import { stamp } from '@jswork/build-stamp';

const { buildHash } = stamp({ dir: 'doc_build' });

const swPath = 'doc_build/sw.js';
writeFileSync(swPath, readFileSync(swPath, 'utf8').replace("'__BUILD_ID__'", JSON.stringify(buildHash)));
