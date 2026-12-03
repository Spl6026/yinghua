"""用兩個全新的本機暫存 schema 製作並回匯 cPanel 安裝用 SQL。"""
import hashlib
import os
from pathlib import Path
import re
import secrets
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / 'deploy/cpanel/empty-database.sql'


def source_digest():
    sources = [*sorted((ROOT / 'backend/database/migrations').glob('*.sql')),
               ROOT / 'backend/resources/role-templates.json',
               ROOT / 'backend/src/Adapters/IdentitySeeder.php',
               ROOT / 'backend/src/Adapters/SchemaMigrator.php']
    digest = hashlib.sha256()
    for source in sources:
        digest.update(source.name.encode() + b'\0' + source.read_bytes().replace(b'\r\n', b'\n'))
    return digest.hexdigest()


def run(*args, data=b''):
    return subprocess.run(['docker', 'compose', 'exec', '-T', *args], input=data,
                          stdout=subprocess.PIPE, cwd=ROOT, check=True).stdout


def db(*args, sql=b''):
    return run('db', 'sh', '-c', 'export MYSQL_PWD="$MARIADB_ROOT_PASSWORD"; exec "$@"',
               'db', 'mariadb', '-uroot', '--batch', '--skip-column-names', *args, data=sql)


def inventory(name):
    tables = db(name, sql=b'SHOW TABLES').decode().splitlines()
    rows = {t: int(db(name, sql=f'SELECT COUNT(*) FROM `{t}`'.encode())) for t in tables}
    triggers = db(name, sql=b'SELECT trigger_name FROM information_schema.triggers WHERE trigger_schema=DATABASE() ORDER BY trigger_name')
    return rows, triggers


def main():
    created = []
    granted = []
    user = run('app-test', 'printenv', 'DB_USERNAME').decode().strip()
    if not re.fullmatch(r'[a-zA-Z0-9_]+', user):
        raise ValueError('Invalid local DB user')
    try:
        for _ in range(2):
            name = 'yinghua_blank_' + secrets.token_hex(8)
            db(sql=f'CREATE DATABASE `{name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'.encode())
            created.append(name)
            db(sql=f"GRANT ALL ON `{name}`.* TO '{user}'@'%'".encode())
            granted.append(name)
        source, target = created
        def console(name, command):
            run('-e', 'DB_DATABASE=' + name, 'app-test', 'php', 'bin/console.php', command)
        console(source, 'db:migrate')
        console(source, 'db:seed')
        dump = run('db', 'sh', '-c', 'export MYSQL_PWD="$MARIADB_ROOT_PASSWORD"; exec "$@"',
                   'db', 'mariadb-dump', '-uroot', '--single-transaction', '--skip-comments',
                   '--skip-add-drop-table', '--skip-add-locks', '--skip-lock-tables',
                   '--skip-disable-keys', '--no-tablespaces', '--default-character-set=utf8mb4', source)
        dump = re.sub(rb'DEFINER=`[^`]+`@`[^`]+`', b'DEFINER=CURRENT_USER', dump)
        # Trigger 建立時會保存連線設定；匯出主機的預設值不應限制匯入端版本。
        dump = re.sub(rb'(?im)^(/\*!50003 SET collation_connection\s*= )utf8mb4_uca1400_ai_ci( \*/)',
                      rb'\g<1>utf8mb4_unicode_ci\2', dump)
        dump = re.sub(rb"(?m)^(/\*!50003 SET sql_mode\s*= '[A-Z_,]*)\bNO_AUTO_CREATE_USER,", rb'\1', dump)
        if b'utf8mb4_uca1400_ai_ci' in dump or b'NO_AUTO_CREATE_USER' in dump:
            raise ValueError('Unexpected host-specific trigger settings')
        dump = b'\n'.join(line for line in dump.splitlines() if b'enable the sandbox mode' not in line) + b'\n'
        if source.encode() in dump or re.search(rb'(?im)^\s*(?:DROP TABLE|CREATE DATABASE|USE )', dump):
            raise ValueError('Unexpected destructive or database-specific statement')
        dump = f'-- Source SHA256: {source_digest()}\n-- Import only into an empty MariaDB database.\n'.encode() + dump
        db(target, sql=dump)
        before = inventory(source)
        if not before[1] or before != inventory(target):
            raise ValueError('Imported schema differs')
        console(target, 'db:migrate')
        console(target, 'db:seed')
        if before != inventory(target):
            raise ValueError('Initialization was not idempotent')
        with tempfile.NamedTemporaryFile(dir=OUTPUT.parent, delete=False) as temp:
            temp.write(dump)
        os.replace(temp.name, OUTPUT)
        print(len(before[0]), 'tables;', len(before[1].splitlines()), 'triggers; populated tables:',
              {k:v for k,v in before[0].items() if v})
    finally:
        for name in reversed(granted):
            db(sql=f"REVOKE ALL ON `{name}`.* FROM '{user}'@'%'".encode())
        for name in reversed(created):
            db(sql=f'DROP DATABASE `{name}`'.encode())


if __name__ == '__main__':
    main()
