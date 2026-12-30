#!/usr/bin/env python3
"""Pack the Rocketbox people (src/data/people.json + people.bin) into src/data/people.js.  python3 -I tools/people_data.py"""
import base64, json
from pathlib import Path
R = Path(__file__).resolve().parent.parent / 'src' / 'data'
p = json.loads((R / 'people.json').read_text())
# 'mb' is only used for its head: its bare body is left out of the pack altogether.
p['chars']['mb']['groups'].pop('body', None)
for k in ('body', 'bodyN'):
    p['chars']['mb']['tex'].pop(k, None)
p['bin'] = base64.b64encode((R / 'people.bin').read_bytes()).decode()
(R / 'people.js').write_text('window.PEOPLE=%s;\n' % json.dumps(p, separators=(',', ':')))
