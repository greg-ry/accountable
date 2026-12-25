import json
import subprocess

import pytest


def exit_code(command: str) -> int:
    return subprocess.run(
        ["node", ".claude/hooks/reviewer-bash.mjs"],
        input=json.dumps({"tool_input": {"command": command}}),
        capture_output=True,
        text=True,
        check=False,
    ).returncode


@pytest.mark.parametrize(
    "command",
    [
        "git diff main...HEAD",
        "git log --format='%h|%s' main..HEAD",
        "git status -uall",
        'git grep -n "a;b" -- frontend/src',
        "git grep --untracked 'a.*b'",
        "ls .claude/agents",
    ],
)
def test_allows_commands_that_read(command):
    assert exit_code(command) == 0


@pytest.mark.parametrize(
    "command",
    [
        "rm -rf frontend",
        "git commit -am x",
        "git diff > out.txt",
        "git diff --output=out.txt",
        "git diff --'out'put=out.txt",
        "ls; rm x",
        "ls && rm x",
        "ls\nrm x",
        'grep "$(rm x)" y',
        'ls "\'" ; rm x ; "\'"',
        "ls \\' ; rm x ; \\'",
        "grep -r KEY .",
        "git grep --no-index KEY",
        "git grep --untracked --no-exclude-standard KEY",
        "git grep -nOvim KEY",
        "git diff /dev/null .e*",
        "git diff ../empty .",
        "git grep KEY .env",
        "git show HEAD:.env",
    ],
)
def test_blocks_everything_else(command):
    assert exit_code(command) == 2
