// DevOrbit · apps/api · đọc mẫu draft (templates/product.draft.json)
import { readFileSync } from 'node:fs';
export function readTemplate() {
  return readFileSync(new URL('../../templates/product.draft.json', import.meta.url), 'utf8');
}
