"""Version-parity guard: every version surface must agree on the release."""
import json
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def _read_version(path, pattern):
    with open(os.path.join(ROOT, path), encoding="utf-8") as fh:
        text = fh.read()
    match = re.search(pattern, text)
    assert match, f"no version found in {path}"
    return match.group(1)


def test_all_version_surfaces_agree():
    with open(os.path.join(ROOT, "package.json"), encoding="utf-8") as fh:
        pkg = json.load(fh)["version"]
    init = _read_version("src/agent_budget_sentinel/__init__.py", r'__version__ = "([^"]+)"')
    cli = _read_version("src/agent_budget_sentinel/cli.py", r'CLI_VERSION = "([^"]+)"')
    svc = _read_version("src/agent_budget_sentinel/server.py", r'SERVICE_VERSION = "([^"]+)"')
    mcp = _read_version("src/agent_budget_sentinel/mcp_server.py", r'SERVER_VERSION = "([^"]+)"')
    assert init == pkg, f"__init__ {init} != package.json {pkg}"
    assert cli == pkg, f"CLI {cli} != package.json {pkg}"
    assert svc == pkg, f"server {svc} != package.json {pkg}"
    assert mcp == pkg, f"mcp {mcp} != package.json {pkg}"
    html = open(os.path.join(ROOT, "public", "index.html"), encoding="utf-8").read()
    assert f"v{pkg}" in html, "UI badge does not match package.json"
