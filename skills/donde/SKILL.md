---
name: donde
description: Localiza en qué archivo y entre qué líneas está una función, clase o sección por su nombre. Úsala antes de abrir archivos para encontrar algo.
argument-hint: "[nombre]"
allowed-tools: Bash(node *token-architect.mjs* donde *)
---

Desde la raíz del proyecto, ejecuta el comando con el nombre buscado (`$ARGUMENTS`) entre comillas simples:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/token-architect.mjs" donde 'nombre'
```

Cada resultado es `archivo:inicio-fin  nombre`. Lee solo esas líneas con offset y limit.
