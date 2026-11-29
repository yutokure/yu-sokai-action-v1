import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

function inside(root, relative) {
  assert.equal(typeof relative, 'string');
  assert.ok(relative && !relative.includes('\\') && !relative.includes(':') && !relative.includes('\0')
    && !relative.split('/').some(part => !part || part === '.' || part === '..'), 'Unsafe managed path');
  const absolute = path.resolve(root, relative), tail = path.relative(root, absolute);
  assert.ok(tail && !tail.startsWith('..') && !path.isAbsolute(tail), 'Managed path escapes root');
  return absolute;
}

// Reject symlinks in every component, even when their target happens to remain
// in the checkout. Neither preparation nor HTTP serving follows local aliases.
export async function readManagedFile(root, relative) {
  const absolute = inside(root, relative);
  const rootInfo = await fs.lstat(root);
  assert.ok(rootInfo.isDirectory() && !rootInfo.isSymbolicLink(), 'Managed file root must be a real directory, not a symlink');
  let current = root;
  for (const [index, component] of relative.split('/').entries()) {
    current = path.join(current, component);
    const info = await fs.lstat(current);
    assert.ok(!info.isSymbolicLink(), `Symlink is not a managed input: ${relative}`);
    assert.ok(index === relative.split('/').length - 1 ? info.isFile() : info.isDirectory(), `Not a regular managed input: ${relative}`);
  }
  return fs.readFile(absolute);
}
