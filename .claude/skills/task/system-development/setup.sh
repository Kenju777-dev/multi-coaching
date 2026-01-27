#!/bin/bash
# The Mesh - Setup Script
#
# 最初の1回だけこのスクリプトを実行してください。
# meshコマンドがどこからでも使えるようになります。
#
# 使い方:
#   cd /path/to/the-canon/.claude/skills/the-mesh
#   ./setup.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MESH_BIN="$SCRIPT_DIR/dist/cli/index.js"

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "                  The Mesh - Setup                          "
echo "═══════════════════════════════════════════════════════════"
echo ""
echo "  Location: $SCRIPT_DIR"
echo ""

cd "$SCRIPT_DIR"

# corepackでpnpmを有効化
if ! command -v pnpm &> /dev/null; then
  echo "📦 Enabling pnpm via corepack..."
  corepack enable
fi

# 依存関係インストール
echo "📦 Installing dependencies..."
pnpm install --silent

# ビルド
echo "🔨 Building..."
pnpm run build

# シェル設定ファイルを特定
if [ -f "$HOME/.zshrc" ]; then
  SHELL_RC="$HOME/.zshrc"
elif [ -f "$HOME/.bashrc" ]; then
  SHELL_RC="$HOME/.bashrc"
else
  SHELL_RC="$HOME/.bashrc"
fi

# エイリアスを追加（重複チェック）
ALIAS_LINE="alias mesh='node $MESH_BIN'"
echo "🔗 Adding alias to $SHELL_RC..."

if grep -q "alias mesh=" "$SHELL_RC" 2>/dev/null; then
  # 既存のエイリアスを更新
  sed -i.bak "/alias mesh=/d" "$SHELL_RC"
  echo "$ALIAS_LINE" >> "$SHELL_RC"
  echo "   (updated existing alias)"
else
  echo "$ALIAS_LINE" >> "$SHELL_RC"
  echo "   (added new alias)"
fi

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "                    Setup Complete!                         "
echo "═══════════════════════════════════════════════════════════"
echo ""
echo "  Run this to activate (or restart your terminal):"
echo "    source $SHELL_RC"
echo ""
echo "  Then try:"
echo "    mesh --help"
echo "    mesh init my-project      # 新規プロジェクト作成"
echo ""
echo "═══════════════════════════════════════════════════════════"
echo ""
