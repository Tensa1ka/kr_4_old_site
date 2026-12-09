import { spawnSync } from 'node:child_process';
import { products } from '../src/products.mjs';
import { productTypes } from '../src/catalog.mjs';

const result = spawnSync('go', ['run', './cmd/catalog-report'], {
  cwd: new URL('../', import.meta.url),
  input: JSON.stringify({ products, types: productTypes }),
  stdio: ['pipe', 'inherit', 'inherit'],
});

if (result.error) {
  console.error('Для запуска сводки установите Go 1.22 или новее и добавьте его в PATH.');
  console.error(result.error.message);
}
process.exitCode = result.status ?? 1;
