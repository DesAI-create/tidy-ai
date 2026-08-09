import pytest

from app.sandbox_exec import CodeValidationError, validate_code


@pytest.mark.parametrize(
    "code",
    [
        "import os\nos.system('ls')",
        "import sys\nsys.exit(1)",
        "import subprocess\nsubprocess.run(['ls'])",
        "from os import path",
        "eval('1+1')",
        "exec('print(1)')",
        "__import__('os')",
        "open('/etc/passwd')",
        "().__class__.__bases__",
        "df.__class__.__mro__",
        "globals()",
        "getattr(df, 'to_csv')('/tmp/x.csv')",
    ],
)
def test_rejects_unsafe_code(code: str) -> None:
    with pytest.raises(CodeValidationError):
        validate_code(code)


@pytest.mark.parametrize(
    "code",
    [
        "df = df.groupby('Region')['Amount'].sum().reset_index()",
        "import pandas as pd\ndf = df[df['Amount'] > 0]",
        "import numpy as np\ndf['flag'] = np.where(df['Amount'] > 100, 'high', 'low')",
        "import datetime\ndf = df[df['Date'].dt.year == 2025]",
        "import re\ndf['clean'] = df['Name'].str.replace(re.compile(r'\\s+'), ' ')",
    ],
)
def test_allows_safe_pandas_code(code: str) -> None:
    validate_code(code)  # should not raise


def test_rejects_syntax_error() -> None:
    with pytest.raises(CodeValidationError):
        validate_code("df = df[")
