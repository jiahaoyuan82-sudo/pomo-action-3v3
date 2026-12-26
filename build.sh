#!/bin/bash
# 拼成单文件 index.html（不压缩，方便修改）
cd "$(dirname "$0")"; EXTRA="$1"
{ awk '/<!--FONTS-->/{exit}{print}' shell.html; echo "<style>"; cat fonts.css; echo "</style>"; awk 'f&&/\/\*GAME\*\//{exit} f{print} /<!--FONTS-->/{f=1}' shell.html; for f in src/[1-8]*.js $EXTRA; do echo; cat $f; done; awk 'f{print} /\/\*GAME\*\//{f=1}' shell.html; } > ${2:-index.html}; wc -c ${2:-index.html}
