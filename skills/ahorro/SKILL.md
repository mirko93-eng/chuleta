---
name: ahorro
description: Enseña cuántos tokens ha ahorrado Token Architect en la última sesión y en los últimos 30 días.
disable-model-invocation: true
allowed-tools: Bash(node *token-architect.mjs* ahorro *)
---

Ejecuta este comando y enseña el resultado tal cual, sin adornarlo ni cambiar cifras:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/token-architect.mjs" ahorro "${CLAUDE_PLUGIN_DATA}"
```
