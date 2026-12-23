#!/bin/zsh
# 重置本地真实模式账号的密码（会先备份数据库）。
set -u
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/Library/pnpm:${PATH:-/usr/bin:/bin:/usr/sbin:/sbin}"
cd -- "${0:A:h}/platform"
print -n '请输入新密码（至少 6 位，输入时屏幕不显示，输完按回车）：'
read -rs RESET_PASSWORD; print
print -n '再次输入新密码：'
read -rs RESET_PASSWORD_CONFIRM; print
if [[ "$RESET_PASSWORD" != "$RESET_PASSWORD_CONFIRM" ]]; then
  print -u2 -- '两次输入不一致，未做任何修改。'
else
  RESET_PASSWORD="$RESET_PASSWORD" node --import tsx scripts/reset-password.ts "$@"
fi
print
read -r '?按回车关闭此窗口…' || true
