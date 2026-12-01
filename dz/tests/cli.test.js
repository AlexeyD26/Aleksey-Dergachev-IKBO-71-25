import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../run.sh', import.meta.url));

function run(t, source) {
  const directory = mkdtempSync(join(tmpdir(), 'config-translator-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const file = 'input config.txt';
  writeFileSync(join(directory, file), source);
  return spawnSync(script, ['--input', file], {
    cwd: directory,
    encoding: 'utf8',
  });
}

test('run.sh читает файл по --input и печатает TOML в stdout', (t) => {
  const result = run(t, 'var a := 1.0; var b := list(${a}, [[тест]]);');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, 'a = 1.0\nb = [1.0, "тест"]\n');
  assert.equal(result.stderr, '');
});

test('run.sh печатает синтаксическую ошибку в stderr', (t) => {
  const result = run(t, 'var a := 1.0;\nvar b := @;');
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Строка 2, столбец 10\./);
});

test('run.sh требует указать --input', () => {
  const result = spawnSync(script, [], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /--input/);
});
