// Token Architect · Mirko Patrizi (Aprende con Mirketto) · MIT
// Saca el índice de un archivo: qué partes tiene y entre qué líneas está cada una.
import { extname, basename } from 'node:path';

const JS = [
  /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*[\w$]+/,
  /^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+[\w$]+/,
  /^\s*(?:export\s+)?(?:const\s+)?(?:interface|enum|type)\s+[\w$]+/,
  /^\s*(?:export\s+)?(?:const|let|var)\s+[\w$]+(?:\s*:[^=]+)?\s*=\s*(?:async\s*)?(?:function|\([^)]*\)\s*(?::[^=]+)?=>|[\w$]+\s*=>|\($)/,
  /^\s+(?:(?:public|private|protected|static|async|get|set)\s+)*(?!if\b|for\b|while\b|switch\b|catch\b|return\b|function\b)[\w$#]+\s*\([^)]*\)\s*(?::[^{]+)?\{\s*$/,
];
const LLAVES = [
  /^\s*(?:(?:public|private|protected|internal|static|final|abstract|sealed|partial|override|async|virtual)\s+)*(?:class|interface|enum|record|struct|trait|namespace)\s+\w+/,
  /^\s*(?:(?:public|private|protected|internal|static|final|abstract|override|async|virtual)\s+)+[\w<>\[\],.? ]*\w+\s*\([^;]*$/,
  /^\s*(?:(?:public|private|protected|static|final|abstract)\s+)*function\s+&?\w+/,
];
const CSS = [/^\s*@(?:media|keyframes|layer|supports|font-face)\b[^{]*/, /^[^\s@/*}][^{};]*(?=\{)/];
const HTML = [/^\s*<(?:head|body|header|nav|main|section|article|aside|footer|form|dialog|script|style|template|h[1-3])\b[^>]*>?/i];

const REGLAS = {
  js: JS, jsx: JS, ts: JS, tsx: JS, mjs: JS, cjs: JS,
  vue: [...HTML, ...JS], svelte: [...HTML, ...JS], astro: [...HTML, ...JS],
  html: [...HTML, ...JS], htm: [...HTML, ...JS],
  py: [/^\s*(?:async\s+)?def\s+\w+/, /^\s*class\s+\w+/],
  rb: [/^\s*(?:def|class|module)\s+[\w.:?!]+/],
  go: [/^func\s+(?:\([^)]*\)\s*)?\w+/, /^type\s+\w+/],
  rs: [/^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?(?:unsafe\s+)?(?:fn|struct|enum|trait|mod)\s+\w+/, /^\s*impl\b[^{]*/],
  java: LLAVES, cs: LLAVES, php: LLAVES,
  kt: [/^\s*(?:\w+\s+)*(?:fun|class|object|interface)\s+[\w.<>]+/],
  swift: [/^\s*(?:\w+\s+)*(?:func|class|struct|enum|protocol|extension)\s+\w+/],
  css: CSS, scss: CSS, less: CSS,
  sql: [/^\s*create\s+(?:or\s+replace\s+)?(?:\w+\s+)?(?:table|view|function|procedure|index|trigger)\s+[^\s(]+(?:\s+[\w."]+)?/i],
  sh: [/^\s*(?:function\s+)?[\w-]+\s*\(\)/],
  yml: [/^[\w"'.-]+(?=\s*:)/], yaml: [/^[\w"'.-]+(?=\s*:)/],
  json: [/^(?: {2}| {4}|\t)"[^"]+"(?=\s*:)/],
  toml: [/^\[+[^\]]+\]+/], ini: [/^\[[^\]]+\]/],
};

const limpia = (s) => s.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().replace(/\s*[{(]$/, '').slice(0, 90);

export function tokens(caracteres) {
  return Math.ceil(caracteres / 4);
}

function encuentra(lineas, ruta) {
  const ext = extname(ruta).slice(1).toLowerCase() || basename(ruta).toLowerCase();
  const partes = [];

  if (ext === 'md' || ext === 'mdx') {
    let enCodigo = false;
    lineas.forEach((l, i) => {
      if (/^\s*(```|~~~)/.test(l)) enCodigo = !enCodigo;
      const m = !enCodigo && l.match(/^(#{1,4})\s+\S/);
      if (m) partes.push({ desde: i + 1, nivel: m[1].length, texto: limpia(l) });
    });
    return partes;
  }

  const reglas = REGLAS[ext];
  if (!reglas) return partes;
  lineas.forEach((l, i) => {
    if (l.length > 1000) return;
    for (const r of reglas) {
      const m = l.match(r);
      if (!m) continue;
      const nivel = l.match(/^\s*/)[0].replace(/\t/g, '    ').length;
      partes.push({ desde: i + 1, nivel, texto: limpia(m[0]) });
      break;
    }
  });
  return partes;
}

export function indice(texto, ruta) {
  const lineas = texto.split(/\r?\n/);
  if (lineas.at(-1) === '') lineas.pop();
  const partes = encuentra(lineas, ruta);
  // Cada parte termina donde empieza la siguiente del mismo nivel o superior.
  partes.forEach((p, i) => {
    const sig = partes.slice(i + 1).find((q) => q.nivel <= p.nivel);
    p.hasta = sig ? sig.desde - 1 : lineas.length;
  });
  return { lineas, partes };
}

// Si hay demasiadas partes, se quedan las de nivel más alto.
export function resume(partes, max = 60) {
  if (partes.length <= max) return { lista: partes, fuera: 0 };
  const niveles = [...new Set(partes.map((p) => p.nivel))].sort((a, b) => a - b);
  let lista = [];
  for (const n of niveles) {
    const prueba = partes.filter((p) => p.nivel <= n);
    if (prueba.length > max) break;
    lista = prueba;
  }
  if (!lista.length) lista = partes.filter((p) => p.nivel === niveles[0]).slice(0, max);
  return { lista, fuera: partes.length - lista.length };
}
