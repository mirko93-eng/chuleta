import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const S = fileURLToPath(new URL('../scripts/token-architect.mjs', import.meta.url));

function prepara() {
  const raiz = mkdtempSync(join(tmpdir(), 'token-architect con espacio '));
  const datos = mkdtempSync(join(tmpdir(), 'datos-'));
  mkdirSync(join(raiz, 'src'));
  for (const n of ['a', 'b', 'c', 'd']) writeFileSync(join(raiz, `${n}.txt`), 'hola\n');
  writeFileSync(join(raiz, '.env'), 'CLAVE=secreta\n');
  let g = '';
  for (let i = 0; i < 40; i++) g += `export function tarea${i}() {\n${'  console.log("línea de relleno");\n'.repeat(18)}}\n`;
  writeFileSync(join(raiz, 'src', 'grande.js'), g);
  const llama = (orden, entrada = {}, ...resto) => execFileSync('node', [S, orden, ...resto], {
    cwd: raiz, encoding: 'utf8', input: JSON.stringify({ session_id: 's1', cwd: raiz, ...entrada }),
    env: { ...process.env, CLAUDE_PLUGIN_DATA: datos, CLAUDE_PROJECT_DIR: raiz },
  });
  const lee = (ruta, extra = {}, mas = {}) => llama('leer', { tool_name: 'Read', tool_input: { file_path: join(raiz, ruta), ...extra }, ...mas });
  return { raiz, llama, lee };
}

test('el mapa sale al empezar, con líneas y sin el .env', () => {
  const { llama } = prepara();
  const t = JSON.parse(llama('inicio')).hookSpecificOutput.additionalContext;
  assert.match(t, /src\/: grande\.js \d+/);
  assert.doesNotMatch(t, /\.env/);
});

test('frena la lectura entera de un archivo grande y da líneas correctas', () => {
  const { lee } = prepara();
  const s = JSON.parse(lee('src/grande.js')).hookSpecificOutput;
  assert.equal(s.permissionDecision, 'deny');
  assert.match(s.permissionDecisionReason, /^1-20 {2}export function tarea0/m);
  assert.match(s.permissionDecisionReason, /^21-40 {2}export function tarea1/m);
});

test('deja pasar: pequeños, trozos, segunda lectura y archivos que no existen', () => {
  const { lee } = prepara();
  assert.equal(lee('a.txt'), '');
  assert.equal(lee('no-existe.js'), '');
  assert.equal(lee('src/grande.js', { offset: 1, limit: 20 }), '');
  assert.notEqual(lee('src/grande.js'), '');
  assert.equal(lee('src/grande.js'), '');
});

test('un subagente recibe su propio índice y tras compactar vuelve a avisar', () => {
  const { lee, llama } = prepara();
  assert.notEqual(lee('src/grande.js'), '');
  assert.notEqual(lee('src/grande.js', {}, { agent_id: 'x' }), '');
  llama('inicio', { source: 'compact' });
  assert.notEqual(lee('src/grande.js'), '');
});

test('el balance descuenta los trozos y no presume si se leyó entero', () => {
  const { lee, llama } = prepara();
  llama('inicio');
  lee('src/grande.js');
  lee('src/grande.js', { offset: 21, limit: 20 });
  assert.match(llama('ahorro'), /Balance: \+/);
  lee('src/grande.js');
  assert.match(llama('ahorro'), /Tokens que no se leyeron: 0\n[^]*Balance: -/);
});

test('donde encuentra una función con sus líneas', () => {
  const { llama } = prepara();
  assert.match(llama('donde', {}, 'tarea7'), /src\/grande\.js:141-160 {2}export function tarea7/);
});

test('una entrada rota no rompe nada', () => {
  assert.equal(execFileSync('node', [S, 'leer'], { input: 'esto no es json', encoding: 'utf8' }), '');
});
