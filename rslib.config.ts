import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { defineConfig } from '@rslib/core';

const pkg = JSON.parse(readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));

// lib 级 banner：js 与 dts 各注入一次，替代原来的 @jswork/tsup-banner。
const BANNER = [
  '/*!',
  ` * name: ${pkg.name}`,
  ` * description: ${pkg.description}`,
  ` * homepage: ${pkg.homepage}`,
  ` * version: ${pkg.version}`,
  ' */'
].join('\n');

export default defineConfig({
  source: {
    entry: {
      index: './src/index.ts'
    }
  },
  banner: { js: BANNER, dts: BANNER },
  output: {
    target: 'web',
    sourceMap: true,
    // 库产物不压缩，方便排查
    minify: false
  },
  lib: [
    {
      format: 'esm',
      dts: true,
      output: { filename: { js: '[name].esm.js' } }
    },
    {
      format: 'cjs',
      // 声明文件两种格式共用同一批 .d.ts，只在 esm 项生成，避免两个 lib 并发写同一个文件
      dts: false,
      output: { filename: { js: '[name].cjs.js' } }
      // 不覆写 output.library.export：入口除 default 外还有 `export * from './types'`，
      // 覆写成 'default' 会让命名导出静默丢失。require() 因此需取 .default。
    }
  ]
});
