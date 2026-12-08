"""Cong cu doc/deploy cho joblink.bpe.com.vn qua cPanel UAPI.

An toan:
- Mac dinh --dry-run (khong ghi/upload len server tru khi truyen --apply).
- Denylist nghiem ngat: CAM upload .htaccess, .env, php.ini, .user.ini, scripts/, .agents/, .local/, .data/.
- Khong in/log secret. Doc thong tin xac thuc trong bo nho tu:
  1) Bien moi truong (CPANEL_HOST, CPANEL_USER, CPANEL_TOKEN)
  2) Joblink/.env
  3) Fallback: .env cua cac project trong C:\\Users\\Admin\\Downloads\\BPE-Ecosystem (cung tai khoan cPanel, nguoi dung duyet)

Cach dung:
    python scripts/deploy_joblink.py --list public_html/joblink.bpe.com.vn
    python scripts/deploy_joblink.py --set-php ea-php83 --dry-run
    python scripts/deploy_joblink.py --set-php ea-php83 --apply
    python scripts/deploy_joblink.py --deploy --dry-run
    python scripts/deploy_joblink.py --deploy --apply
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
PHP_ROOT = PROJECT_ROOT / "php"
REMOTE_ROOT = "public_html/joblink.bpe.com.vn"
VHOST = "joblink.bpe.com.vn"
DEFAULT_HOST = "turboweb-102303.inet.vn:2083"
BPE_ECOSYSTEM_DIR = Path(r"C:\Users\Admin\Downloads\BPE-Ecosystem")
OAUTH_SOURCE_ENV = Path(r"C:\Users\Admin\MyProject\VocabApp\.env")
REMOTE_DATA_DIR = "joblink_data"

FORBIDDEN_NAMES = {".htaccess", ".env", "php.ini", ".user.ini", "wp-config.php"}
FORBIDDEN_DIRS = {"scripts", ".agents", ".local", ".data", ".git", "node_modules", "live-backup"}


class CpanelAuthError(RuntimeError):
    pass


def _parse_dotenv(path: Path) -> dict:
    out = {}
    try:
        for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            k, sep, v = line.partition("=")
            if sep:
                out[k.strip()] = v.strip().strip('"').strip("'")
    except OSError:
        pass
    return out


def load_credentials(host_override: str = "") -> tuple[str, str, str]:
    host = host_override or os.environ.get("CPANEL_HOST", "")
    user = os.environ.get("CPANEL_USER", "")
    token = os.environ.get("CPANEL_TOKEN", "")

    env_files = [PROJECT_ROOT / ".env"]
    if BPE_ECOSYSTEM_DIR.is_dir():
        env_files += sorted(d / ".env" for d in BPE_ECOSYSTEM_DIR.iterdir() if d.is_dir())

    for env_file in env_files:
        if user and token:
            break
        if not env_file.is_file():
            continue
        data = _parse_dotenv(env_file)
        if not (data.get("CPANEL_USER") and data.get("CPANEL_TOKEN")):
            continue
        host = host or data.get("CPANEL_HOST", "")
        user = user or data["CPANEL_USER"]
        token = token or data["CPANEL_TOKEN"]

    host = host or DEFAULT_HOST
    if not user or not token:
        raise CpanelAuthError("Thieu CPANEL_USER hoac CPANEL_TOKEN (khong tim thay trong env hoac .env).")
    return host, user, token


def is_upload_allowed(local_path: Path, remote_path: str) -> tuple[bool, str]:
    rel_parts = set()
    try:
        rel_parts.update(local_path.resolve().relative_to(PROJECT_ROOT.resolve()).parts)
    except ValueError:
        rel_parts.update(local_path.parts)

    remote_parts = [p for p in remote_path.replace("\\", "/").split("/") if p]
    if not remote_parts:
        return False, "Duong dan remote rong"

    filename = remote_parts[-1]
    local_name = local_path.name
    if filename in FORBIDDEN_NAMES or local_name in FORBIDDEN_NAMES:
        return False, f"Bi chan boi denylist ten file: {filename}"
    if filename.startswith(".") or local_name.startswith("."):
        return False, f"Bi chan dotfile: {filename}"

    for bad_dir in FORBIDDEN_DIRS:
        if bad_dir in rel_parts or bad_dir in remote_parts:
            return False, f"Bi chan boi denylist thu muc: {bad_dir}"

    return True, "ok"


class CpanelClient:
    def __init__(self, host: str, user: str, token: str, timeout: int = 60):
        self.base = f"https://{host}"
        self.headers = {
            "Authorization": f"cpanel {user}:{token}",
            "User-Agent": "joblink-deploy/1.0",
        }
        self.timeout = timeout

    def _uapi(self, module: str, func: str, params=None, body=None, content_type=None):
        url = f"{self.base}/execute/{module}/{func}"
        if params:
            url += "?" + urllib.parse.urlencode(params)
        headers = dict(self.headers)
        if content_type:
            headers["Content-Type"] = content_type
        req = urllib.request.Request(url, data=body, headers=headers, method="POST" if body else "GET")
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                raise CpanelAuthError(f"cPanel tu choi ({module}::{func}: HTTP {e.code}).") from None
            raise RuntimeError(f"cPanel {module}::{func}: HTTP {e.code}") from None
        if not data.get("status"):
            raise RuntimeError(f"cPanel {module}::{func}: {data.get('errors')}")
        return data.get("data")

    def list_files(self, remote_dir: str) -> list[dict]:
        return self._uapi("Fileman", "list_files", {"dir": remote_dir.rstrip("/"), "include_mime": 0}) or []

    def ensure_dir(self, remote_dir: str):
        remote_dir = remote_dir.strip("/")
        if not remote_dir:
            return
        parts = remote_dir.split("/")
        for i in range(len(parts)):
            parent = "/".join(parts[:i])
            name = parts[i]
            params = urllib.parse.urlencode({
                "cpanel_jsonapi_apiversion": "2",
                "cpanel_jsonapi_module": "Fileman",
                "cpanel_jsonapi_func": "mkdir",
                "path": parent,
                "name": name,
            })
            req = urllib.request.Request(f"{self.base}/json-api/cpanel?{params}", headers=self.headers)
            try:
                with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                    resp.read()
            except Exception:
                pass

    def upload_file(self, remote_path: str, payload: bytes):
        remote_path = remote_path.strip("/")
        d, f = remote_path.rsplit("/", 1)
        self.ensure_dir(d)
        boundary = uuid.uuid4().hex
        parts = [
            f'--{boundary}\r\nContent-Disposition: form-data; name="dir"\r\n\r\n{d}\r\n'.encode(),
            f'--{boundary}\r\nContent-Disposition: form-data; name="overwrite"\r\n\r\n1\r\n'.encode(),
            (
                f'--{boundary}\r\nContent-Disposition: form-data; name="file-1"; filename="{f}"\r\n'
                f'Content-Type: application/octet-stream\r\n\r\n'
            ).encode() + payload + b"\r\n",
            f"--{boundary}--\r\n".encode(),
        ]
        data = self._uapi(
            "Fileman",
            "upload_files",
            body=b"".join(parts),
            content_type=f"multipart/form-data; boundary={boundary}",
        )
        if (data or {}).get("failed"):
            raise RuntimeError(f"Upload {remote_path} that bai: {data.get('uploads')}")

    def get_file_text(self, remote_path: str) -> str:
        remote_path = remote_path.strip("/")
        d, f = remote_path.rsplit("/", 1) if "/" in remote_path else ("", remote_path)
        data = self._uapi("Fileman", "get_file_content", {"dir": d, "file": f, "from_charset": "UTF-8", "to_charset": "UTF-8"})
        return (data or {}).get("content", "")

    def set_php_version(self, vhost: str, version: str):
        return self._uapi("LangPHP", "php_set_vhost_versions", {"vhost": vhost, "version": version})


def collect_deploy_files() -> list[tuple[Path, str]]:
    if not PHP_ROOT.is_dir():
        raise RuntimeError(f"Khong tim thay thu muc {PHP_ROOT}")
    pairs = []
    for p in sorted(PHP_ROOT.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(PHP_ROOT).as_posix()
        remote = f"{REMOTE_ROOT}/{rel}"
        ok, reason = is_upload_allowed(p, remote)
        if not ok:
            print(f"[SKIP] {rel}: {reason}")
            continue
        pairs.append((p, remote))
    return pairs


def main() -> int:
    parser = argparse.ArgumentParser(description="Deploy JobLink (PHP 8.2+ & SQLite) len joblink.bpe.com.vn")
    parser.add_argument("--list", metavar="DIR", help="Liet ke thu muc tren server")
    parser.add_argument("--set-php", metavar="VERSION", help="Chuyen phien ban PHP cho joblink.bpe.com.vn (vd: ea-php83)")
    parser.add_argument("--deploy", action="store_true", help="Upload toan bo thu muc php/ len public_html/joblink.bpe.com.vn")
    parser.add_argument("--sync-oauth", action="store_true", help="Nap GOOGLE_CLIENT_ID/SECRET vao joblink_data/config.json ngoai public_html (khong in secret)")
    parser.add_argument("--apply", action="store_true", help="Thuc thi ghi len server (mac dinh dry-run)")
    parser.add_argument("--dry-run", action="store_true", help="Chi mo phong (mac dinh)")
    args = parser.parse_args()

    do_apply = bool(args.apply) and not bool(args.dry_run)
    host, user, token = load_credentials()
    client = CpanelClient(host, user, token)

    if args.list:
        entries = client.list_files(args.list)
        entries.sort(key=lambda x: (x.get("type") != "dir", x.get("file", "")))
        print(f"[LIST] {args.list} ({len(entries)} entries)")
        for e in entries:
            t = "DIR " if e.get("type") == "dir" else "FILE"
            print(f"  {t}  {int(e.get('size') or 0):10d}  {e.get('file', '')}")
        return 0

    if args.set_php:
        if not do_apply:
            print(f"[DRY-RUN] Se chuyen PHP cua {VHOST} -> {args.set_php}")
            return 0
        client.set_php_version(VHOST, args.set_php)
        print(f"[OK] Da chuyen PHP cua {VHOST} -> {args.set_php}")
        return 0

    if args.sync_oauth:
        if not OAUTH_SOURCE_ENV.is_file():
            raise RuntimeError("Khong tim thay file nguon Google OAuth .env")
        src = _parse_dotenv(OAUTH_SOURCE_ENV)
        cid = src.get("GOOGLE_CLIENT_ID", "").strip()
        csec = src.get("GOOGLE_CLIENT_SECRET", "").strip()
        if not cid or not csec:
            raise RuntimeError("Thieu GOOGLE_CLIENT_ID hoac GOOGLE_CLIENT_SECRET trong file nguon")
        remote_cfg = f"{REMOTE_DATA_DIR}/config.json"
        if not do_apply:
            print(f"[DRY-RUN] Se nap GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET vao {remote_cfg} (ngoai public_html, khong in gia tri)")
        else:
            existing = {}
            try:
                raw = client.get_file_text(remote_cfg)
                parsed = json.loads(raw) if raw.strip() else {}
                if isinstance(parsed, dict):
                    existing = parsed
            except Exception:
                pass
            existing["GOOGLE_CLIENT_ID"] = cid
            existing["GOOGLE_CLIENT_SECRET"] = csec
            client.upload_file(remote_cfg, json.dumps(existing, indent=2, ensure_ascii=False).encode("utf-8"))
            print(f"[OK] Da nap Google OAuth vao {remote_cfg} (ngoai public_html)")
        if not args.deploy:
            return 0

    if args.deploy:
        files = collect_deploy_files()
        print(f"[PLAN] {len(files)} file -> {REMOTE_ROOT} ({'APPLY' if do_apply else 'DRY-RUN'})")
        for local_p, remote_p in files:
            size = local_p.stat().st_size
            if not do_apply:
                print(f"  [DRY-RUN] {local_p.relative_to(PROJECT_ROOT).as_posix()} -> {remote_p} ({size} B)")
            else:
                client.upload_file(remote_p, local_p.read_bytes())
                print(f"  [UPLOADED] {remote_p} ({size} B)")
        return 0

    parser.print_help()
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except CpanelAuthError as e:
        print(f"[AUTH ERROR] {e}", file=sys.stderr)
        sys.exit(2)
    except Exception as e:
        print(f"[ERROR] {e}", file=sys.stderr)
        sys.exit(1)
