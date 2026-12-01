"""在隔離站建立測試資料、執行 AA 巡查，並清理本次資料。"""
import json
import os
import subprocess
import sys
from uuid import uuid4

from phase8_browser_fixture import main as fixture, manifest, publish
from api_integration import fixture as query

fixture(False)
route_id = str(uuid4())
try:
    data = json.loads(manifest.read_text(encoding='utf8'))
    env = dict(os.environ, AA_MEMBER=data['prefix'] + '@example.test', AA_ADMIN=data['prefix'],
               AA_PASSWORD=data['password'], AA_PLACE_ID=data['placeId'], AA_FILM_ID=data['filmId'],
               AA_ADMIN_ID=data['adminId'], AA_ROUTE_ID=route_id)
    query(f"INSERT INTO routes(id,slug,title,status,published_at) VALUES('{route_id}','{route_id}','城市測試行程','published',UTC_TIMESTAMP())")
    query(f"INSERT INTO route_attractions(route_id,attraction_id,sort_order) VALUES('{route_id}','{data['placeId']}',1)")
    publish()
    for variable, table in [('AA_NEWS_ID', 'news_posts'), ('AA_OFFER_ID', 'offers')]:
        rows = query(f'SELECT id FROM {table} ORDER BY id LIMIT 1')
        if rows:
            env[variable] = rows[0]['id']
    contrast = subprocess.run(['node', 'frontend/tests/browser/aa-image-contrast.mjs'],
                              cwd=manifest.parents[1], env=env, check=False)
    zoom = subprocess.run(['node', 'frontend/tests/browser/aa-native-zoom.mjs'],
                          cwd=manifest.parents[1], env=env, check=False)
    result = subprocess.run(
        ['node', 'frontend/tests/browser/aa-checklist.mjs', *sys.argv[1:]],
        cwd=manifest.parents[1],
        env=env,
        check=False,
    )
finally:
    try:
        query(f"DELETE FROM route_attractions WHERE route_id='{route_id}'")
        query(f"DELETE FROM routes WHERE id='{route_id}'")
    finally:
        fixture(True)

raise SystemExit(contrast.returncode or zoom.returncode or result.returncode)
