#!/usr/bin/env python3
"""Monta o catalogo-inicial.zip que vai dentro do instalador.

Uso: montar-catalogo.py PASTA SAIDA.zip
PASTA tem produtos.csv (codigo;nome;categoria;termos separados por vírgula), pendentes.csv
(codigo;nome;categoria;observacao) e fotos/CODIGO.jpg.
fotos-anteriores.txt (opcional) lista o SHA-256 das fotos de instaladores antigos: na atualização, só essas são trocadas.
Ao trocar uma foto em fotos/, acrescente antes o SHA-256 da antiga nesse arquivo. Os dados reais do mercado ficam fora do repositório.
"""
import csv, json, pathlib, re, sys, unicodedata, uuid, zipfile
from datetime import datetime, timezone


def rows(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f, delimiter=";"))


def slug(text):
    text = unicodedata.normalize("NFD", text)
    text = "".join(c for c in text if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


source, output = pathlib.Path(sys.argv[1]), sys.argv[2]
now = datetime.now(timezone.utc).isoformat()
products, photos, codes = [], {}, set()
for r in rows(source / "produtos.csv"):
    code, name, category = r["codigo"], r["nome"], r["categoria"]
    assert re.fullmatch(r"\d+", code) and name and category in ("hortifruti", "acougue"), r
    assert code not in codes, f"código repetido: {code}"
    codes.add(code)
    photo = source / "fotos" / f"{code}.jpg"
    stored = f"{category}/{code}-{slug(name)}.jpg" if photo.exists() else ""
    if stored:
        photos[stored] = photo.read_bytes()
    products.append({
        "id": uuid.uuid5(uuid.NAMESPACE_URL, "dodo-express/" + code).hex, "nome": name, "codigo": code, "categoria": category,
        "termos": [t.strip() for t in r["termos"].split(",") if t.strip()], "unidade": "", "ativo": True, "foto": stored, "alteradoEm": now,
    })
pending = [{k: r[k] for k in ("codigo", "nome", "categoria", "observacao")} for r in rows(source / "pendentes.csv")]
previous = source / "fotos-anteriores.txt"
replaceable = previous.read_text().split() if previous.exists() else []
with zipfile.ZipFile(output, "w") as z:
    z.writestr("catalogo.json", json.dumps({"versao": 1, "produtos": products, "pendentes": pending, "fotosAnteriores": replaceable}, ensure_ascii=False, indent=2))
    for name, content in photos.items():
        z.writestr("fotos/" + name, content)
print(f"{len(products)} produtos, {len(photos)} com foto, {len(pending)} pendentes")
