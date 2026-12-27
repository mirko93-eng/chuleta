# 📐 Token Architect, de Mirko Patrizi

**Claude deja de releer tu proyecto entero. Lee solo el trozo que necesita y gastas menos tokens.**

Hecho por **Mirko Patrizi** · **Aprende con Mirketto** · GitHub [@mirko93-eng](https://github.com/mirko93-eng)

> Este plugin está escrito desde cero por Mirko Patrizi. No tiene relación con [soyenriquerocha/token-architect](https://github.com/soyenriquerocha/token-architect), de Enrique Rocha, que es otro proyecto con el mismo nombre. El de Mirko se instala como `token-architect@aprende-con-mirketto`.

---

## Qué hace

```
SIN TOKEN ARCHITECT                  CON TOKEN ARCHITECT

Tú: "arregla el cobro"               Tú: "arregla el cobro"
      │                                    │
Claude lista carpetas                Claude ya tiene el mapa
      │                                    │
Abre un archivo de                   Va a abrir el archivo grande
2.110 líneas entero                        │
      │                              Token Architect le da el índice:
      │                              "el cobro está en 664-715"
      ▼                                    ▼
18.632 tokens                        Lee 52 líneas: 888 tokens
```

Los números salen de una prueba con un archivo real de un proyecto público ([saleor](https://github.com/saleor/saleor), `saleor/order/actions.py`): 504 tokens del índice y 384 del trozo. El mapa inicial de ese proyecto (4.744 archivos) costó 448 tokens más, una vez por sesión. Son cifras aproximadas: 1 token por cada 4 caracteres. En la prueba, las lecturas estaban fijadas de antemano: en tu día a día, el ahorro depende de tu proyecto y de lo que pidas.

| Pieza | Cuándo actúa | Qué hace |
| :- | :- | :- |
| 🗺️ Mapa | Al abrir Claude Code | Le da la lista de carpetas y archivos, con un máximo de unos 1.000 tokens |
| ✋ Freno | Cuando va a leer entero un archivo de más de 4.000 tokens | Lo para una vez y le da el índice con las líneas de cada parte |
| 🔎 `/token-architect:donde` | Cuando Claude o tú buscáis algo | Dice en qué archivo y en qué líneas está una función, clase o sección |
| 📊 `/token-architect:ahorro` | Cuando tú lo pides | Enseña el balance: lo ahorrado menos lo que gasta el propio plugin |

Si Claude necesita de verdad el archivo entero, repite la lectura y pasa.

---

## Instalación en 3 pasos

### Antes de empezar

Necesitas [Claude Code](https://code.claude.com/docs/en/setup) y [Node.js](https://nodejs.org) 18 o superior. Para saber si tienes Node, abre la terminal y escribe:

```
node --version
```

✅ Sale `v18` o un número mayor: sigue. ❌ Sale un error: instala Node, cierra la terminal y ábrela otra vez.

### 1️⃣ Añade la tienda de Aprende con Mirketto

En la terminal:

```
claude plugin marketplace add mirko93-eng/token-architect
```

### 2️⃣ Instala Token Architect

```
claude plugin install token-architect@aprende-con-mirketto
```

### 3️⃣ Ábrelo en tu proyecto

```
cd carpeta-de-tu-proyecto
claude
```

Ya está funcionando. No tienes que hacer nada más.

### Comprueba que funciona

Pregúntale a Claude: `¿Tienes el mapa del proyecto de Token Architect?`

Después de trabajar un rato, escribe `/token-architect:ahorro` y verás algo así:

```
Últimos 30 días (3 sesiones)
  Archivos grandes frenados: 2 (0 se leyeron enteros después)
  Tokens que no se leyeron: 36.496
  Tokens que gastó el plugin: 2.342
  Balance: +34.154 tokens
```

---

## Preguntas rápidas

**¿Cuándo no me sirve?** En proyectos pequeños, con archivos cortos. Ahí no hay nada que frenar y solo pagas el mapa. Con menos de 5 archivos ni siquiera se pone.

**¿Manda mis archivos a algún sitio?** No. Todo pasa en tu ordenador, sin conexión a ningún servidor. Guarda solo rutas y conteos de tokens, y los borra a los 30 días.

**¿Lee mis claves?** El mapa no incluye los archivos `.env`.

**¿Qué lenguajes entiende el índice?** JavaScript, TypeScript, Vue, Svelte, Astro, HTML, CSS, Python, PHP, Go, Rust, Java, C#, Kotlin, Swift, Ruby, SQL, Bash, Markdown, JSON, YAML y TOML. En los demás divide el archivo por tramos de líneas.

**¿Y si falla?** No bloquea a Claude: sigue trabajando como si el plugin no estuviera.

**¿Puedo cambiar cuándo frena?** Sí, con la variable de entorno `TOKEN_ARCHITECT_UMBRAL`. Por ejemplo, `TOKEN_ARCHITECT_UMBRAL=8000` frena solo a partir de 8.000 tokens.

## Quitarlo

```
claude plugin uninstall token-architect@aprende-con-mirketto
```

## Para quien quiera tocar el código

Sin dependencias. Las pruebas se lanzan con `node --test tests/token-architect.test.mjs`.

## Licencia

[MIT](LICENSE) © 2026 Mirko Patrizi. Puedes usarlo, cambiarlo y compartirlo, manteniendo el aviso de autoría.
