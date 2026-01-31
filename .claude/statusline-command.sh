#!/bin/bash

# Read JSON input from stdin
input=$(cat)

# Extract information from JSON
cwd=$(echo "$input" | jq -r '.workspace.current_dir // .cwd')
model=$(echo "$input" | jq -r '.model.display_name // .model.id')
used_pct=$(echo "$input" | jq -r '.context_window.used_percentage // empty')
input_tokens=$(echo "$input" | jq -r '.context_window.total_input_tokens // 0')
output_tokens=$(echo "$input" | jq -r '.context_window.total_output_tokens // 0')

# Get git branch (skip git locks for safety)
git_branch=""
if [ -d "$cwd/.git" ]; then
    git_branch=$(cd "$cwd" && git --no-optional-locks branch --show-current 2>/dev/null)
    if [ -n "$git_branch" ]; then
        git_branch=" (${git_branch})"
    fi
fi

# Format directory (basename only)
dir_name=$(basename "$cwd")

# Build status line
status_line="${dir_name}${git_branch}"

# Add model info
if [ -n "$model" ]; then
    status_line="${status_line} | ${model}"
fi

# Add context usage as percentage
if [ -n "$used_pct" ]; then
    # Round to integer
    used_int=$(printf "%.0f" "$used_pct" 2>/dev/null || echo "$used_pct")
    status_line="${status_line} | 使用率: ${used_int}%"
fi

# Output with dimmed color
printf "\033[2m%s\033[0m" "$status_line"
