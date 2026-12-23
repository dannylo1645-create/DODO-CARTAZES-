#!/usr/bin/env python3
"""Assina o instalador, ou mostra a chave pública (módulo RSA em base64) que vai dentro do programa.

assinar.py publica CHAVE.pem
assinar.py assinar CHAVE.pem VERSAO INSTALADOR.exe
A chave privada (RSA 3072) fica nos arquivos do projeto, nunca no repositório. Formato lido por SignedInstaller.cs.
"""
import base64, os, subprocess, sys, tempfile

command, key = sys.argv[1:3]
if command == "publica":
    out = subprocess.run(["openssl", "rsa", "-in", key, "-noout", "-modulus"], check=True, capture_output=True, text=True).stdout
    print(base64.b64encode(bytes.fromhex(out.strip().split("=")[1])).decode())
else:
    version, path = sys.argv[3:5]
    with open(path, "rb") as f:
        content = f.read() + version.encode().ljust(16)
    with tempfile.TemporaryDirectory() as folder:
        temp = os.path.join(folder, "conteudo")
        with open(temp, "wb") as f:
            f.write(content)
        signature = subprocess.run(["openssl", "dgst", "-sha256", "-sign", key, temp], check=True, capture_output=True).stdout
    assert len(signature) == 384, "a chave precisa ser RSA 3072"
    with open(path, "wb") as f:
        f.write(content + signature + b"DODOASS1")
