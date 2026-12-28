#!/bin/sh
# Prévia no Mac. Tudo que é particular fica em ~/.cartas-local, fora do projeto e do GitHub:
#   banco/                cartas, fotos e áudios        copias/auto/        uma cópia por dia, as sete últimas
#   senha-admin.txt       senha do /admin               segredo-login.txt   mantém o login depois de reiniciar
umask 077
CASA="$HOME/.cartas-local"
mkdir -p "$CASA"
[ -s "$CASA/segredo-login.txt" ] || openssl rand -hex 32 > "$CASA/segredo-login.txt"
ADMIN_PASSWORD="$(cat "$CASA/senha-admin.txt" 2>/dev/null)"
BETTER_AUTH_SECRET="$(cat "$CASA/segredo-login.txt")"
CARTAS_DB_DIR="$CASA/banco"
export ADMIN_PASSWORD BETTER_AUTH_SECRET CARTAS_DB_DIR
umask 022
exec npm run dev
