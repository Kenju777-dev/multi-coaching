#!/bin/bash
# state.json の直接編集を防ぐ hook
INPUT=$(cat)

FILE_PATH=$(echo "$INPUT" | python3 -c "
import json, sys
try:
    data = json.loads(sys.stdin.read())
    tool_input = data.get('tool_input', {})
    print(tool_input.get('file_path', ''))
except:
    print('')
")

if [[ "$FILE_PATH" == *"state.json"* ]]; then
    echo "state.json を直接編集しないでください。mesh コマンドを使用してください。" >&2
    exit 2
fi
exit 0
