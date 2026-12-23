#!/usr/bin/env bash
# Gera o instalador (Linux, Mac ou Windows com Git Bash). Precisa de .NET SDK 8, Python 3 e NSIS 3.
# Uso: instalador/gerar.sh PASTA_DO_CATALOGO SAIDA.exe
set -euo pipefail
catalogo=$(cd "$1" && pwd); mkdir -p "$(dirname "$2")"; saida=$(cd "$(dirname "$2")" && pwd)/$(basename "$2")
cd "$(dirname "$0")"
trabalho=$(mktemp -d); trap 'rm -rf "$trabalho"' EXIT
native() { if command -v cygpath >/dev/null; then cygpath -w "$1"; else echo "$1"; fi; }
python3 montar-catalogo.py "$(native "$catalogo")" "$(native "$trabalho/catalogo-inicial.zip")"
dotnet build ../src/DodoExpress.App -c Release -v quiet
MSYS_NO_PATHCONV=1 makensis -V2 -INPUTCHARSET UTF8 -DSEED="$(native "$trabalho/catalogo-inicial.zip")" -DCREDITOS="$(native "$catalogo/creditos.txt")" \
  -DBIN="$(native "$(cd ../src/DodoExpress.App/bin/Release/net462 && pwd)")" -DOUT="$(native "$saida")" instalador.nsi
