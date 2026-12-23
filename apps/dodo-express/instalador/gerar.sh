#!/usr/bin/env bash
# Gera o instalador assinado (Linux, Mac ou Windows com Git Bash). Precisa de .NET SDK 8, Python 3, OpenSSL e NSIS 3.
# Uso: DODO_CHAVE=chave-privada.pem [VERSAO=1.2.3] instalador/gerar.sh PASTA_DO_CATALOGO SAIDA.exe
# VERSAO é só para testes; a versão normal fica em Directory.Build.props.
set -euo pipefail
chave=$(cd "$(dirname "$DODO_CHAVE")" && pwd)/$(basename "$DODO_CHAVE")
catalogo=$(cd "$1" && pwd); mkdir -p "$(dirname "$2")"; saida=$(cd "$(dirname "$2")" && pwd)/$(basename "$2")
cd "$(dirname "$0")"
trabalho=$(mktemp -d); trap 'rm -rf "$trabalho"' EXIT
native() { if command -v cygpath >/dev/null; then cygpath -w "$1"; else echo "$1"; fi; }
python3 montar-catalogo.py "$(native "$catalogo")" "$(native "$trabalho/catalogo-inicial.zip")"
python3 assinar.py publica "$(native "$chave")" > "$trabalho/chave-publica.txt"
versao=${VERSAO:-$(sed -n "s/.*== ''\">\(.*\)<\/Version>/\1/p" ../Directory.Build.props)}
export MSYS_NO_PATHCONV=1
dotnet build ../src/DodoExpress.App -c Release -v quiet -o "$(native "$trabalho/bin")" "-p:VersaoTeste=$versao" "-p:ChavePublica=$(native "$trabalho/chave-publica.txt")"
rede=(); if [ -f "$catalogo/rede.json" ]; then rede=("-DREDE=$(native "$catalogo/rede.json")"); fi
makensis -V2 -INPUTCHARSET UTF8 -DVERSION="$versao" -DSEED="$(native "$trabalho/catalogo-inicial.zip")" -DCREDITOS="$(native "$catalogo/creditos.txt")" \
  "${rede[@]}" -DBIN="$(native "$trabalho/bin")" -DOUT="$(native "$saida")" instalador.nsi
python3 assinar.py assinar "$(native "$chave")" "$versao" "$(native "$saida")"
echo "versão $versao"
