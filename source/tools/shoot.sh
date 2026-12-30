#!/bin/sh
# usage: tools/shoot.sh test/t1.json [w h]
cd "$(dirname "$0")/.." && LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a -s "-screen 0 1600x1100x24" /usr/bin/python3.12 tools/shot.py app "$@" 2>&1 | grep -v '^\s*\*\|^\s*$\|^GL \|^Surface\|^QSG\|^Using\|^Init\|qt\.\|XDG\|Sandboxing'
