import json
import sys
from pathlib import Path
from typing import Any, Dict, List
from urllib.parse import unquote, urlparse


BASE_DIR = Path(__file__).resolve().parent
DOCS_DIR = BASE_DIR / "docs"

RESOURCE_METADATA: Dict[str, Dict[str, str]] = {
    "project-rules.md": {
        "name": "Project Rules",
        "description": "Coding standards, testing expectations, and code-review checklist.",
    },
    "project-overview.md": {
        "name": "Project Overview",
        "description": "High-level context for the Babylon.js prototype project.",
    },
    "TaskOverview.md": {
        "name": "Task Overview",
        "description": "Detailed task roadmap and step-by-step breakdown for the project.",
    },
    "projecterrorreminder.ts": {
        "name": "Project Error Reminder",
        "description": "Recurring runtime errors to check during reviews.",
    },
}


def _send_message(payload: Dict[str, Any]) -> None:
    """Encode a JSON-RPC payload using LSP-style headers."""
    message_bytes = json.dumps(payload).encode("utf-8")
    sys.stdout.buffer.write(f"Content-Length: {len(message_bytes)}\r\n\r\n".encode("ascii"))
    sys.stdout.buffer.write(message_bytes)
    sys.stdout.buffer.flush()


def _read_message() -> Dict[str, Any] | None:
    """Read a single JSON-RPC payload from stdin."""
    content_length = 0
    while True:
        header = sys.stdin.buffer.readline()
        if not header:
            return None
        header = header.decode("ascii").strip()
        if header:
            key, _, value = header.partition(":")
            if key.lower() == "content-length":
                content_length = int(value.strip())
        else:
            break

    if content_length <= 0:
        return None

    body = sys.stdin.buffer.read(content_length)
    if not body:
        return None

    return json.loads(body.decode("utf-8"))


def _list_resources() -> List[Dict[str, Any]]:
    """Build the static resource list served by this MCP server."""
    resources: List[Dict[str, Any]] = []
    for doc_path in DOCS_DIR.iterdir():
        if doc_path.suffix not in {".md", ".ts"}:
            continue
        metadata = RESOURCE_METADATA.get(
            doc_path.name,
            {
                "name": doc_path.stem.replace("_", " ").title(),
                "description": f"Project reference document: {doc_path.name}",
            },
        )
        mime_type = "text/markdown" if doc_path.suffix == ".md" else "application/typescript"
        resources.append(
            {
                "uri": doc_path.resolve().as_uri(),
                "name": metadata["name"],
                "description": metadata["description"],
                "mimeType": mime_type,
            }
        )
    return resources


PROJECT_PROMPTS = [
    {
        "name": "project_summary",
        "description": "High level summary of the project goals and constraints.",
        "messages": [
            {
                "role": "system",
                "content": [
                    {
                        "type": "text",
                        "text": (
                            "You are assisting with the project in this repository. "
                            "Consider the project rules and documentation resources for guidance."
                        ),
                    }
                ],
            }
        ],
    },
    {
        "name": "code_review_checklist",
        "description": "Checklist to follow before approving a change.",
        "messages": [
            {
                "role": "system",
                "content": [
                    {
                        "type": "text",
                        "text": (
                            "Before approving a change, verify tests, coding standards, "
                            "and project-specific rules defined in project-rules.md."
                        ),
                    }
                ],
            }
        ],
    },
    {
        "name": "task_breakdown",
        "description": "Step-by-step Babylon.js prototype delivery plan.",
        "messages": [
            {
                "role": "system",
                "content": [
                    {
                        "type": "text",
                        "text": (
                            "Reference TaskOverview.md to understand the staged development plan. "
                            "Surface next actions and dependencies for the current milestone."
                        ),
                    }
                ],
            }
        ],
    },
]


def _uri_to_path(uri: str) -> Path:
    """Convert a file:// or plain filesystem URI to a local Path."""
    parsed = urlparse(uri)
    if parsed.scheme in ("", "file"):
        if parsed.scheme == "":
            return Path(uri)
        path = unquote(parsed.path)
        if parsed.netloc and parsed.netloc != "localhost":
            return Path(f"//{parsed.netloc}{path}")
        if path.startswith("/") and len(path) > 2 and path[2] == ":":
            path = path[1:]
        return Path(path)
    raise ValueError(f"Unsupported URI scheme in {uri}")


def _handle_request(message: Dict[str, Any]) -> bool:
    """Handle a single JSON-RPC request. Returns False when the server should exit."""
    method = message.get("method")
    req_id = message.get("id")
    params = message.get("params", {}) or {}

    if method == "initialize":
        _send_message(
            {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": "0.1.0",
                    "capabilities": {
                        "resources": {"listChanged": True},
                        "prompts": {"listChanged": False},
                    },
                    "serverInfo": {"name": "ProjectDocsMCP", "version": "0.1.0"},
                },
            }
        )
        return True

    if method == "shutdown":
        _send_message({"jsonrpc": "2.0", "id": req_id, "result": None})
        return True

    if method == "exit":
        return False

    if method == "ping":
        _send_message({"jsonrpc": "2.0", "id": req_id, "result": None})
        return True

    if method == "resources/list":
        _send_message(
            {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"resources": _list_resources()},
            }
        )
        return True

    if method == "resources/read":
        uri = params.get("uri")
        if not uri:
            _send_message(
                {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32602, "message": "Missing uri parameter"}}
            )
            return True

        try:
            resource_path = _uri_to_path(uri)
            content = resource_path.read_text(encoding="utf-8")
        except Exception as exc:
            _send_message(
                {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32602, "message": str(exc)}}
            )
            return True

        _send_message(
            {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "contents": [
                        {
                            "uri": uri,
                            "mimeType": "text/markdown",
                            "text": content,
                        }
                    ]
                },
            }
        )
        return True

    if method == "prompts/list":
        _send_message({"jsonrpc": "2.0", "id": req_id, "result": {"prompts": PROJECT_PROMPTS}})
        return True

    if method == "prompts/get":
        name = params.get("name")
        match = next((prompt for prompt in PROJECT_PROMPTS if prompt["name"] == name), None)
        if not match:
            _send_message(
                {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32602, "message": f"Unknown prompt '{name}'"}}
            )
            return True

        _send_message({"jsonrpc": "2.0", "id": req_id, "result": {"prompt": match}})
        return True

    if req_id is not None:
        _send_message(
            {
                "jsonrpc": "2.0",
                "id": req_id,
                "error": {"code": -32601, "message": f"Unsupported method '{method}'"},
            }
        )

    return True


def main() -> None:
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    while True:
        message = _read_message()
        if message is None:
            break
        if not _handle_request(message):
            break


if __name__ == "__main__":
    main()
