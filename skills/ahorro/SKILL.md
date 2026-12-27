---
name: ahorro
description: Enseña cuántos tokens ha ahorrado Chuleta en la última sesión y en los últimos 30 días.
disable-model-invocation: true
allowed-tools: Bash(node *chuleta.mjs* ahorro *)
---

Ejecuta este comando y enseña el resultado tal cual, sin adornarlo ni cambiar cifras:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/chuleta.mjs" ahorro "${CLAUDE_PLUGIN_DATA}"
```
