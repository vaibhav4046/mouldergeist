"""Stdio MCP server bridging Antigravity to Kiro Crew."""

from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

_DEFAULT_WIN_CMD = r"C:\Program Files\KiroCrew\resources\backend-dist\kirocrew-backend\Scripts\kirocrew.cmd"
KIROCREW_CMD = (
    os.environ.get("KIROCREW_CMD")
    or shutil.which("kirocrew")
    or (_DEFAULT_WIN_CMD if os.path.isfile(_DEFAULT_WIN_CMD) else "kirocrew")
)
GATEWAY_PORT = int(os.environ.get("KIROCREW_PORT", "5476"))
SERVER_INFO = {"name": "kirocrew", "version": "0.1.0"}
PROTOCOL_VERSION = "2024-11-05"

TOOLS: list[dict[str, Any]] = [
    {
        "name": "kiro_run_task",
        "description": (
            "Run a task or prompt in Kiro Crew (optionally in conductor mode to "
            "orchestrate Kiro subagents/workers). Auto-starts the Kiro Crew gateway if needed."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "prompt": {"type": "string", "description": "Task or message for Kiro Crew."},
                "cwd": {
                    "type": "string",
                    "description": "Absolute project working directory (optional).",
                },
                "mode": {
                    "type": "string",
                    "enum": ["chat", "conductor"],
                    "default": "conductor",
                    "description": "chat for single agent, conductor for Kiro Crew orchestration.",
                },
                "model": {
                    "type": "string",
                    "description": "Optional Kiro model name (see kiro_models).",
                },
                "trust": {
                    "type": "boolean",
                    "default": True,
                    "description": "Auto-approve tool calls in Kiro Crew (--approval-mode trust).",
                },
                "until_done": {
                    "type": "boolean",
                    "default": True,
                    "description": "Wait until all conductor work-ledger items finish.",
                },
                "timeout": {
                    "type": "integer",
                    "default": 1800,
                    "description": "Wall-clock timeout in seconds (0 = no limit).",
                },
            },
            "required": ["prompt"],
        },
    },
    {
        "name": "kiro_status",
        "description": "Get Kiro Crew gateway runtime status (auto-starts gateway if needed).",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "kiro_models",
        "description": "List available Kiro Crew models.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "kiro_chat_list",
        "description": "List recent Kiro Crew terminal chat sessions.",
        "inputSchema": {"type": "object", "properties": {}},
    },
]


def _port_open(port: int = GATEWAY_PORT) -> bool:
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=1.0):
            return True
    except OSError:
        return False


def _cli_env() -> dict[str, str]:
    env = os.environ.copy()
    npm_bin = os.path.expandvars(r"%APPDATA%\npm")
    if os.path.isdir(npm_bin):
        cur_path = env.get("PATH", "")
        parts = cur_path.split(os.pathsep) if cur_path else []
        if os.path.normcase(npm_bin) not in {os.path.normcase(p) for p in parts}:
            env["PATH"] = f"{npm_bin}{os.pathsep}{cur_path}" if cur_path else npm_bin
    return env


def ensure_gateway(wait_s: float = 20.0) -> None:
    """Start `kirocrew gateway` in the background if port 5476 is not listening."""
    if _port_open():
        return
    flags = 0
    if sys.platform == "win32":
        flags = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.DETACHED_PROCESS
    subprocess.Popen(
        [KIROCREW_CMD, "gateway"],
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        env=_cli_env(),
        creationflags=flags,
    )
    deadline = time.monotonic() + wait_s
    while time.monotonic() < deadline:
        if _port_open():
            return
        time.sleep(0.5)
    raise RuntimeError(f"Kiro Crew gateway did not start on port {GATEWAY_PORT} within {wait_s}s")


def _run_cli(args: list[str], timeout: int = 60, need_gateway: bool = True) -> subprocess.CompletedProcess[str]:
    if need_gateway:
        ensure_gateway()
    return subprocess.run(
        [KIROCREW_CMD, *args],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        env=_cli_env(),
        timeout=timeout,
    )


def _last_assistant_reply(transcript_path: str) -> str:
    if not transcript_path:
        return ""
    p = Path(transcript_path)
    if not p.is_file():
        return ""
    last = ""
    for line in p.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError:
            continue
        if obj.get("role") == "assistant":
            content = obj.get("content", "")
            if isinstance(content, str):
                last = content
            elif isinstance(content, list):
                parts = [c.get("text", "") for c in content if isinstance(c, dict)]
                last = "\n".join(x for x in parts if x)
    return last


def handle_tool_call(name: str, args: dict[str, Any]) -> str:
    if name == "kiro_status":
        res = _run_cli(["status"], timeout=30)
        return res.stdout.strip() or res.stderr.strip()
    if name == "kiro_models":
        res = _run_cli(["models"], timeout=30)
        return res.stdout.strip() or res.stderr.strip()
    if name == "kiro_chat_list":
        res = _run_cli(["chat", "--list"], timeout=30, need_gateway=False)
        return res.stdout.strip() or res.stderr.strip()
    if name == "kiro_run_task":
        prompt = str(args.get("prompt", "")).strip()
        if not prompt:
            raise ValueError("prompt is required")
        mode = args.get("mode", "conductor")
        cwd = str(args.get("cwd", "")).strip()
        model = str(args.get("model", "")).strip()
        trust = bool(args.get("trust", True))
        until_done = bool(args.get("until_done", True))
        timeout = int(args.get("timeout", 1800))

        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", suffix=".txt", delete=False
        ) as tmp:
            tmp.write(prompt)
            tmp_path = tmp.name

        try:
            cli_args = [
                "chat",
                "--headless",
                "--message-file",
                tmp_path,
                "--mode",
                mode,
                "--timeout",
                str(timeout),
                "--json",
            ]
            if trust:
                cli_args.extend(["--approval-mode", "trust"])
            if until_done:
                cli_args.append("--until-done")
            if cwd:
                cli_args.extend(["--cwd", cwd])
            if model:
                cli_args.extend(["--model", model])

            proc_timeout = (timeout + 60) if timeout > 0 else None
            res = _run_cli(cli_args, timeout=proc_timeout or 7200)
        finally:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass

        lines = [ln.strip() for ln in res.stdout.splitlines() if ln.strip()]
        summary: dict[str, Any] = {}
        for ln in reversed(lines):
            if ln.startswith("{"):
                try:
                    summary = json.loads(ln)
                    break
                except json.JSONDecodeError:
                    pass

        reply = _last_assistant_reply(str(summary.get("transcript", "")))
        if summary:
            out = {
                "reply": reply,
                "status": summary.get("status"),
                "completed": summary.get("completed"),
                "mode": summary.get("mode"),
                "slot": summary.get("slot"),
                "credits": summary.get("credits"),
                "wall_s": summary.get("wall_s"),
                "error": summary.get("error"),
                "transcript": summary.get("transcript"),
            }
            return json.dumps(out, indent=2)
        return res.stdout.strip() or res.stderr.strip() or f"Exited with code {res.returncode}"

    raise ValueError(f"Unknown tool: {name}")


def _send(msg: dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(msg) + "\n")
    sys.stdout.flush()


def main() -> None:
    for raw in sys.stdin:
        raw = raw.strip()
        if not raw:
            continue
        try:
            req = json.loads(raw)
        except json.JSONDecodeError:
            continue

        req_id = req.get("id")
        method = req.get("method", "")
        params = req.get("params") or {}

        if req_id is None:
            # Notification (e.g., notifications/initialized): no response.
            continue

        try:
            if method == "initialize":
                result: Any = {
                    "protocolVersion": params.get("protocolVersion") or PROTOCOL_VERSION,
                    "capabilities": {"tools": {}},
                    "serverInfo": SERVER_INFO,
                }
            elif method == "ping":
                result = {}
            elif method == "tools/list":
                result = {"tools": TOOLS}
            elif method == "resources/list":
                result = {"resources": []}
            elif method == "prompts/list":
                result = {"prompts": []}
            elif method == "tools/call":
                tool_name = params.get("name", "")
                tool_args = params.get("arguments") or {}
                text = handle_tool_call(tool_name, tool_args)
                result = {"content": [{"type": "text", "text": text}]}
            else:
                _send(
                    {
                        "jsonrpc": "2.0",
                        "id": req_id,
                        "error": {"code": -32601, "message": f"Method not found: {method}"},
                    }
                )
                continue

            _send({"jsonrpc": "2.0", "id": req_id, "result": result})
        except Exception as exc:
            _send(
                {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "content": [{"type": "text", "text": f"Error: {exc}"}],
                        "isError": True,
                    },
                }
            )


if __name__ == "__main__":
    main()
