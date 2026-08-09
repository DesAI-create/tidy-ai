import ast
import json
import os
import subprocess
import sys
from pathlib import Path

RUNNER_PATH = Path(__file__).parent / "_runner.py"

ALLOWED_IMPORTS = {"pandas", "numpy", "datetime", "math", "re", "io"}
BLOCKED_NAMES = {
    "eval", "exec", "compile", "__import__", "open", "input",
    "globals", "locals", "vars", "getattr", "setattr", "delattr", "breakpoint",
}
BLOCKED_MODULE_NAMES = {"os", "sys", "subprocess", "socket", "shutil", "pathlib", "ctypes"}


class CodeValidationError(ValueError):
    pass


class SandboxExecutionError(Exception):
    def __init__(self, message: str, error_type: str):
        super().__init__(message)
        self.error_type = error_type  # "execution" | "timeout"


def validate_code(code: str) -> None:
    """Static AST whitelist check, run before any subprocess is spawned.

    Threat model: a single self-hosted user's own data; the adversary is an
    LLM that might hallucinate unsafe code, not an external attacker. This
    whitelist plus the restricted __builtins__ in _runner.py is proportionate
    to that risk - it is not meant to withstand a deliberate, skilled attacker.
    """
    try:
        tree = ast.parse(code, mode="exec")
    except SyntaxError as e:
        raise CodeValidationError(f"Erreur de syntaxe : {e}") from e

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                top = alias.name.split(".")[0]
                if top not in ALLOWED_IMPORTS:
                    raise CodeValidationError(f"Import non autorisé : '{top}'")
        elif isinstance(node, ast.ImportFrom):
            top = (node.module or "").split(".")[0]
            if top not in ALLOWED_IMPORTS:
                raise CodeValidationError(f"Import non autorisé : '{top}'")
        elif isinstance(node, ast.Name):
            if node.id in BLOCKED_NAMES:
                raise CodeValidationError(f"Utilisation interdite : '{node.id}'")
            if node.id in BLOCKED_MODULE_NAMES:
                raise CodeValidationError(f"Référence interdite : '{node.id}'")
        elif isinstance(node, ast.Attribute):
            if node.attr.startswith("__") and node.attr.endswith("__"):
                raise CodeValidationError(f"Accès aux attributs spéciaux interdit : '{node.attr}'")


def _limit_resources(cpu_seconds: int):
    """CPU-time limit only. RLIMIT_AS was tried for a memory cap but caused
    CPython's allocator to hang instead of failing cleanly when it couldn't
    grow the process's address space (observed with pandas/numpy/pyarrow
    imports in a slim container) - a livelock, not a rejection. Memory is
    instead bounded at the container level via docker-compose's `mem_limit`
    (a cgroup limit, enforced by the kernel with a clean SIGKILL on OOM).
    """
    def _apply() -> None:
        import resource

        resource.setrlimit(resource.RLIMIT_CPU, (cpu_seconds, cpu_seconds))

    return _apply


def run_sandboxed(
    code: str,
    checkpoint_in: Path,
    checkpoint_out: Path,
    timeout_seconds: int,
) -> dict:
    """Validate then execute `code` in an isolated, resource-limited subprocess.

    Statelessness note: the subprocess is short-lived and spawned fresh per
    call - conversational state lives in the checkpoint parquet file on disk,
    not in a long-running Python process, so each execution is independently
    sandboxed regardless of how many turns preceded it.
    """
    validate_code(code)

    preexec_fn = _limit_resources(timeout_seconds) if os.name != "nt" else None

    try:
        proc = subprocess.run(
            [sys.executable, str(RUNNER_PATH), str(checkpoint_in), str(checkpoint_out)],
            input=code.encode("utf-8"),
            capture_output=True,
            timeout=timeout_seconds,
            env={},
            preexec_fn=preexec_fn,
        )
    except subprocess.TimeoutExpired as e:
        raise SandboxExecutionError("Le calcul a dépassé le délai autorisé.", "timeout") from e

    if proc.returncode != 0:
        stderr = proc.stderr.decode("utf-8", errors="replace").strip()
        message = stderr.splitlines()[-1] if stderr else "Erreur d'exécution inconnue."
        raise SandboxExecutionError(message, "execution")

    try:
        return json.loads(proc.stdout.decode("utf-8"))
    except json.JSONDecodeError as e:
        raise SandboxExecutionError("Réponse invalide du bac à sable.", "execution") from e
