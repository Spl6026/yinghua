"""以自有隔離 fixture 驗證目前的摘要摘錄與保存契約，不重設 root。"""
import json
import subprocess
import sys
from api_integration import ROOT

state = json.loads((ROOT / 'artifacts/phase8-browser-fixture.json').read_text(encoding='utf8'))
if state.get('cleaned') or not state['prefix'].startswith('p8ui'):
    raise RuntimeError('Active owned fixture required')
subprocess.run([sys.executable, '-X', 'utf8', 'backend/tests/content_fallback_integration.py'], cwd=ROOT, check=True)
