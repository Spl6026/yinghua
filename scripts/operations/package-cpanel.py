"""從已提交版本匯出 cPanel 私有部署原始碼，不讀取本機環境檔或資料庫。"""
from pathlib import Path
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[2]
INPUTS = [
    "backend/bin", "backend/config", "backend/database", "backend/public", "backend/src",
    "backend/composer.json", "backend/composer.lock", "backend/resources/openapi.json",
    "backend/resources/role-templates.json", "frontend/assets", "frontend/pages",
    "frontend/resources", "frontend/scripts", "frontend/templates", "frontend/package.json",
    "frontend/package-lock.json", "scripts/operations/release-manifest.mjs",
    "docker/nginx/default.conf", "docs/PRODUCTION-HANDOFF.md", ".env.example",
]


def main():
    ref = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    output = ROOT / "artifacts" / "cpanel"
    output.mkdir(parents=True, exist_ok=True)
    destination = output / f"yinghua-source-{ref[:12]}.zip"
    with tempfile.TemporaryDirectory(dir=output) as temporary:
        archive = Path(temporary) / "release.zip"
        subprocess.run(
            ["git", "archive", "--format=zip", "--prefix=yinghua-private/",
             f"--output={archive}", ref, "--", *INPUTS], cwd=ROOT, check=True,
        )
        with zipfile.ZipFile(archive) as contents:
            if contents.testzip() is not None:
                raise RuntimeError("部署壓縮檔完整性檢查失敗")
        archive.replace(destination)
    print(destination)


if __name__ == "__main__":
    main()
