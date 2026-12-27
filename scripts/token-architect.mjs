#!/usr/bin/env node
// Token Architect · Mirko Patrizi (Aprende con Mirketto) · MIT
// Uso: token-architect.mjs inicio | leer  (los llama Claude Code)
//      token-architect.mjs ahorro [carpeta de datos] | donde <palabra>  (los llamas tú)
import { readFileSync, readdirSync, statSync, mkdirSync, appendFileSync, existsSync, rmSync, realpathSync } from 'node:fs';
import { join, relative, resolve, isAbsolute, extname, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { indice, resume, tokens } from './indice.mjs';

const UMBRAL = Number(process.env.TOKEN_ARCHITECT_UMBRAL) || 4000; // tokens a partir de los que un archivo es "grande"
const TOPE_READ = 25000; // Read nunca devuelve más que esto de una vez
const TOPE_MAPA = 4000; // caracteres del mapa (unos 1.000 tokens)
const MAX_ARCHIVOS = 20000;
const MAX_CONTAR = 3000; // a partir de aquí no se cuentan líneas, para no frenar el arranque
// En los hooks la carpeta de datos llega por el entorno; en /token-architect:ahorro, como argumento.
const DATOS = process.env.CLAUDE_PLUGIN_DATA || (process.argv[2] === 'ahorro' && process.argv[3]) || join(homedir(), '.claude', 'token-architect');

const NO_CARPETAS = new Set(['node_modules', '.git', 'dist', 'build', 'out', '.next', '.nuxt', '.venv', 'venv', '__pycache__', 'vendor', 'target', 'coverage', '.cache', '.idea', '.vscode']);
const NO_ARCHIVOS = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|composer\.lock|poetry\.lock|cargo\.lock|\.env[^/]*|\.DS_Store)$|\.min\.(js|css)$|\.map$/i;
const BINARIOS = new Set('png jpg jpeg gif webp avif ico svg bmp pdf zip gz tar rar 7z mp3 wav ogg m4a mp4 mov webm avi mkv woff woff2 ttf otf eot exe dll so dylib class pyc db sqlite sqlite3 psd ai fig docx xlsx pptx ipynb bin wasm'.split(' '));

const esTexto = (r) => !BINARIOS.has(extname(r).slice(1).toLowerCase());
const num = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
const cuantos = (n) => (n === 1 ? '1 archivo' : `${num(n)} archivos`);
const nombre = (s) => s.replace(/[\u0000-\u001f\u007f]+/g, '?');

// ---------- archivos del proyecto ----------

function listar(raiz) {
  let rutas;
  try {
    rutas = execFileSync('git', ['-C', raiz, 'ls-files', '-co', '--exclude-standard', '-z'], {
      encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'], timeout: 8000,
    }).split('\0').filter(Boolean);
  } catch {
    rutas = [];
    const pila = [''];
    while (pila.length && rutas.length < MAX_ARCHIVOS) {
      const dir = pila.pop();
      let hijos = [];
      try { hijos = readdirSync(join(raiz, dir), { withFileTypes: true }); } catch { continue; }
      for (const h of hijos) {
        const r = dir ? `${dir}/${h.name}` : h.name;
        if (h.isDirectory()) { if (!NO_CARPETAS.has(h.name)) pila.push(r); }
        else if (h.isFile()) rutas.push(r);
      }
    }
  }
  return [...new Set(rutas)]
    .filter((r) => !NO_ARCHIVOS.test(r) && !r.split('/').slice(0, -1).some((c) => NO_CARPETAS.has(c)))
    .sort();
}

function leerTexto(ruta, max = 2e6) {
  try {
    const st = statSync(ruta);
    if (!st.isFile() || st.size > max) return null;
    const t = readFileSync(ruta, 'utf8');
    return t.slice(0, 8000).includes('\0') ? null : t;
  } catch { return null; }
}

// ---------- mapa del proyecto ----------

export function mapa(raiz) {
  const rutas = listar(raiz);
  if (rutas.length < 5) return null;
  const carpetas = new Map();
  rutas.forEach((r, n) => {
    const i = r.lastIndexOf('/');
    const dir = i < 0 ? '.' : r.slice(0, i);
    const t = n < MAX_CONTAR && esTexto(r) ? leerTexto(join(raiz, r)) : null;
    const etiqueta = nombre(r.slice(i + 1)) + (t === null ? '' : ` ${t.split('\n').length}`);
    if (!carpetas.has(dir)) carpetas.set(dir, []);
    carpetas.get(dir).push(etiqueta);
  });
  const filas = [...carpetas].map(([dir, a]) => ({ dir: nombre(dir), n: a.length, txt: `${nombre(dir)}/: ${a.join(' · ')}` }));
  const total = () => filas.reduce((s, f) => s + f.txt.length + 1, 0);
  // Si no cabe, se resumen primero las carpetas que más ocupan.
  for (const f of [...filas].sort((a, b) => b.txt.length - a.txt.length)) {
    if (total() <= TOPE_MAPA) break;
    const corta = `${f.dir}/: ${cuantos(f.n)}`;
    if (corta.length < f.txt.length) f.txt = corta;
  }
  let lista = filas;
  // Proyecto muy grande: se agrupan subcarpetas con el máximo detalle que quepa.
  for (let nivel = 5; nivel >= 1 && lista.reduce((s, f) => s + f.txt.length + 1, 0) > TOPE_MAPA; nivel--) {
    const grupos = new Map();
    for (const f of filas) {
      const k = f.dir.split('/').slice(0, nivel).join('/');
      grupos.set(k, (grupos.get(k) || 0) + f.n);
    }
    lista = [...grupos].map(([d, n]) => ({ txt: `${d}/: ${cuantos(n)}` }));
  }
  let cuerpo = '';
  let puestas = 0;
  for (const f of lista) {
    if (cuerpo.length + f.txt.length > TOPE_MAPA) break;
    cuerpo += f.txt + '\n';
    puestas++;
  }
  if (puestas < lista.length) cuerpo += `(y ${lista.length - puestas} carpetas más)\n`;
  return `Mapa del proyecto (plugin Token Architect, ${cuantos(rutas.length)}; el número junto a un archivo es cuántas líneas tiene):\n${cuerpo}` +
    'Usa este mapa para ir directo al archivo que toca, sin listar ni leer el resto. En los archivos grandes, lee solo el trozo necesario con offset y limit.';
}

// ---------- registro por sesión ----------

const fichero = (sesion) => join(DATOS, 'sesiones', String(sesion || 'sin-sesion').replace(/[^\w-]/g, '_') + '.jsonl');

function apunta(sesion, dato) {
  try {
    mkdirSync(join(DATOS, 'sesiones'), { recursive: true });
    appendFileSync(fichero(sesion), JSON.stringify(dato) + '\n');
  } catch { /* sin registro el plugin sigue funcionando */ }
}

function eventos(ruta) {
  try {
    return readFileSync(ruta, 'utf8').split('\n').filter(Boolean).flatMap((l) => {
      try { return [JSON.parse(l)]; } catch { return []; }
    });
  } catch { return []; }
}

function limpiaViejos() {
  const dir = join(DATOS, 'sesiones');
  try {
    for (const f of readdirSync(dir)) {
      if (Date.now() - statSync(join(dir, f)).mtimeMs > 30 * 864e5) rmSync(join(dir, f));
    }
  } catch { /* aún no existe */ }
}

// ---------- hooks ----------

function inicio(e) {
  limpiaViejos();
  const texto = mapa(process.env.CLAUDE_PROJECT_DIR || e.cwd || process.cwd());
  apunta(e.session_id, { t: 'mapa', tk: texto ? tokens(texto.length) : 0 });
  if (texto) responde({ hookEventName: 'SessionStart', additionalContext: texto });
}

function dentro(raiz, ruta) {
  const real = (p) => { try { return realpathSync(p); } catch { return p; } };
  const r = relative(real(raiz), real(ruta));
  return r !== '' && r !== '..' && !r.startsWith('..' + sep) && !isAbsolute(r);
}

export function aviso(texto, ruta, visible) {
  const { lineas, partes } = indice(texto, ruta);
  if (lineas.length < 60) return null; // pocas líneas larguísimas: offset y limit no ayudan
  const { lista, fuera } = resume(partes);
  let filas;
  if (lista.length >= 2) {
    const base = Math.min(...lista.map((p) => p.nivel));
    filas = lista.map((p) => `${p.nivel > base ? '  ' : ''}${p.desde}-${p.hasta}  ${p.texto}`);
    if (fuera) filas.push(`(${fuera} partes menores no listadas)`);
  } else {
    const paso = Math.max(100, Math.ceil(lineas.length / 25));
    filas = [];
    for (let i = 0; i < lineas.length; i += paso) {
      const muestra = lineas.slice(i, i + paso).find((l) => l.trim()) || '';
      filas.push(`${i + 1}-${Math.min(i + paso, lineas.length)}  ${muestra.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 80)}`);
    }
  }
  return `Token Architect: ${nombre(visible)} tiene ${num(lineas.length)} líneas (unos ${num(tokens(texto.length))} tokens). Este es su índice, en líneas:\n` +
    filas.join('\n') +
    '\nLee solo la parte que necesitas con offset (línea inicial) y limit (número de líneas). Si de verdad lo necesitas entero, repite la misma lectura y pasará.';
}

function leer(e) {
  const i = e.tool_input || {};
  if (e.tool_name !== 'Read' || !i.file_path) return;
  const raiz = process.env.CLAUDE_PROJECT_DIR || e.cwd || process.cwd();
  const ruta = resolve(e.cwd || raiz, i.file_path);
  if (!esTexto(ruta) || !dentro(raiz, ruta)) return;
  const texto = leerTexto(ruta, 20e6);
  if (texto === null) return;
  const total = tokens(texto.length);
  if (total < UMBRAL) return;

  const quien = e.agent_id || '';
  let previos = eventos(fichero(e.session_id));
  // Tras compactar o limpiar, Claude ya no recuerda el índice: se empieza de nuevo.
  previos = previos.slice(previos.findLastIndex((p) => p.t === 'mapa') + 1);
  const avisado = previos.some((p) => p.t === 'freno' && p.f === ruta && p.q === quien);

  if (i.offset != null || i.limit != null) {
    if (!avisado) return;
    const d = Math.max(0, (Number(i.offset) || 1) - 1);
    const trozo = texto.split('\n').slice(d, d + (Number(i.limit) || 2000)).join('\n');
    apunta(e.session_id, { t: 'trozo', f: ruta, q: quien, tk: tokens(trozo.length) });
    return;
  }
  if (avisado) {
    apunta(e.session_id, { t: 'entero', f: ruta, q: quien });
    return;
  }
  const msg = aviso(texto, ruta, relative(raiz, ruta) || ruta);
  if (!msg) return;
  apunta(e.session_id, { t: 'freno', f: ruta, q: quien, tk: Math.min(total, TOPE_READ), av: tokens(msg.length) });
  responde({ hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: msg });
}

function responde(hookSpecificOutput) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput }));
}

// ---------- comandos ----------

export function cuenta(evs) {
  const r = { frenos: 0, enteros: 0, evitado: 0, gastado: 0, neto: 0 };
  const abiertos = new Map();
  const cierra = () => {
    for (const a of abiertos.values()) {
      // Si al final lo leyó entero, no se ahorró nada en ese archivo.
      if (!a.entero) r.evitado += Math.max(0, a.tk - a.trozos);
    }
    abiertos.clear();
  };
  for (const e of evs) {
    const k = `${e.q}|${e.f}`;
    if (e.t === 'mapa') { cierra(); r.gastado += e.tk; }
    else if (e.t === 'freno') { r.frenos++; r.gastado += e.av; abiertos.set(k, { tk: e.tk, trozos: 0, entero: false }); }
    else if (e.t === 'trozo' && abiertos.has(k)) abiertos.get(k).trozos += e.tk;
    else if (e.t === 'entero' && abiertos.has(k)) { r.enteros++; abiertos.get(k).entero = true; }
  }
  cierra();
  r.neto = r.evitado - r.gastado;
  return r;
}

function ahorro() {
  const dir = join(DATOS, 'sesiones');
  const archivos = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jsonl')).map((f) => join(dir, f)) : [];
  if (!archivos.length) return console.log('Todavía no hay datos. Trabaja un rato con Claude y vuelve a mirar.');
  archivos.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  const pinta = (titulo, r) => console.log(
    `${titulo}\n  Archivos grandes frenados: ${num(r.frenos)} (${num(r.enteros)} se leyeron enteros después)\n` +
    `  Tokens que no se leyeron: ${num(r.evitado)}\n  Tokens que gastó el plugin: ${num(r.gastado)}\n  Balance: ${r.neto >= 0 ? '+' : ''}${num(r.neto)} tokens\n`);
  pinta('Última sesión con actividad', cuenta(eventos(archivos[0])));
  const total = { frenos: 0, enteros: 0, evitado: 0, gastado: 0, neto: 0 };
  for (const a of archivos) for (const [k, v] of Object.entries(cuenta(eventos(a)))) total[k] += v;
  pinta(`Últimos 30 días (${archivos.length} sesiones)`, total);
  console.log('Cifras aproximadas: se calcula 1 token por cada 4 caracteres.');
}

function donde(palabra) {
  if (!palabra) return console.log('Dime qué buscar. Ejemplo: donde login');
  const raiz = process.cwd();
  const q = palabra.toLowerCase();
  const res = [];
  for (const r of listar(raiz).slice(0, MAX_ARCHIVOS)) {
    if (!esTexto(r)) continue;
    const t = leerTexto(join(raiz, r));
    if (t === null || !t.toLowerCase().includes(q)) continue;
    for (const p of indice(t, r).partes) {
      if (p.texto.toLowerCase().includes(q)) res.push(`${nombre(r)}:${p.desde}-${p.hasta}  ${p.texto}`);
    }
  }
  if (!res.length) return console.log(`Ninguna función, clase o sección se llama "${palabra}". Prueba con Grep para buscar dentro del texto.`);
  console.log(res.slice(0, 40).join('\n') + (res.length > 40 ? `\n(y ${res.length - 40} más: afina la palabra)` : ''));
}

const orden = process.argv[2];
if (orden === 'ahorro') ahorro();
else if (orden === 'donde') donde(process.argv.slice(3).join(' ').trim());
else if (orden === 'inicio' || orden === 'leer') {
  // Un fallo aquí nunca debe parar a Claude: se sale en silencio.
  try {
    const e = JSON.parse(readFileSync(0, 'utf8'));
    (orden === 'inicio' ? inicio : leer)(e);
  } catch (err) {
    if (process.env.TOKEN_ARCHITECT_DEBUG) console.error(err);
  }
}
