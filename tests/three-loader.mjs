// Maps the bare 'three' specifier (an import map in the browser) to the vendored build for Node tests.
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
const target = new URL('../dist/assets/vendor/three.module.js', ${JSON.stringify(import.meta.url)}).href;
export async function resolve(spec, ctx, next) { return spec === 'three' ? { url: target, shortCircuit: true } : next(spec, ctx); }
`));
