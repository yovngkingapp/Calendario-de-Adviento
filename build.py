#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build.py — Convierte contenido.txt en dias/NN.json

Reglas:
  * Copia los textos EXACTAMENTE como están (solo recorta espacios al inicio/fin).
  * "(opcional)" o un valor vacío => el campo no se incluye en el JSON.
  * De cada enlace de Spotify extrae el ID y guarda también la URL limpia.
  * Avisa si una foto o un PDF referenciado no existe.

Uso:
    python3 build.py
"""

import json
import re
import sys
import unicodedata
from pathlib import Path

# ----------------------------------------------------------------------
# Rutas
# ----------------------------------------------------------------------
RAIZ = Path(__file__).resolve().parent
FUENTE = RAIZ / "contenido.txt"
DIR_DIAS = RAIZ / "dias"
DIR_FOTOS = RAIZ / "fotos"
DIR_PDF = RAIZ / "pdf"

# ----------------------------------------------------------------------
# Expresiones regulares
# ----------------------------------------------------------------------
# === DÍA 1 | frase ===   (acepta DIA/DÍA y tipos con guion)
RE_CABECERA = re.compile(
    r"^===\s*D[IÍ]A\s+(\d{1,2})\s*\|\s*([A-Za-zÁÉÍÓÚÜÑáéíóúüñ\-]+)\s*===\s*$",
    re.IGNORECASE,
)

# Clave: valor  (la clave se valida luego contra el diccionario CAMPOS)
RE_CAMPO = re.compile(r"^([^:]{1,40}):\s?(.*)$")

# ID de canción de Spotify
RE_SPOTIFY = re.compile(r"/track/([A-Za-z0-9]+)")

# Campos reconocidos (clave normalizada -> nombre en el JSON)
CAMPOS = {
    "titulo": "titulo",
    "texto": "texto",
    "foto": "foto",
    "archivo": "archivo",
    "enlace spotify": "spotify",
    "spotify": "spotify",
    "enlace de spotify": "spotify",
}

# Orden de las claves en el JSON final
ORDEN = ("dia", "tipo", "titulo", "texto", "foto", "spotify_id", "spotify_url", "archivo")

# Valores que significan "sin valor"
VACIOS = {"", "opcional", "sin valor"}


# ----------------------------------------------------------------------
# Utilidades
# ----------------------------------------------------------------------
def normalizar_clave(texto: str) -> str:
    """Minúsculas, sin tildes y con espacios colapsados."""
    sin_tildes = unicodedata.normalize("NFD", texto)
    sin_tildes = "".join(c for c in sin_tildes if unicodedata.category(c) != "Mn")
    return " ".join(sin_tildes.lower().split())


def es_vacio(valor: str) -> bool:
    """True si el valor es vacío o un marcador de '(opcional)'."""
    limpio = " ".join(valor.strip().split())
    if limpio.lower().strip("()").strip() in VACIOS:
        return True
    return limpio.lower() in VACIOS


# ----------------------------------------------------------------------
# Parseo de contenido.txt
# ----------------------------------------------------------------------
def parsear_contenido(texto: str):
    """Devuelve una lista de dicts con los datos crudos de cada día."""
    dias = []
    actual = None          # dict del día en curso
    campo = None           # nombre del campo en curso
    lineas = []            # líneas acumuladas del campo en curso

    def cerrar_campo():
        """Vuelca el campo acumulado en el día actual."""
        nonlocal campo, lineas
        if actual is not None and campo is not None:
            valor = "\n".join(lineas).strip()   # solo recorta extremos
            if valor and not es_vacio(valor):
                actual[campo] = valor
        campo = None
        lineas = []

    for linea in texto.splitlines():
        cabecera = RE_CABECERA.match(linea.strip())
        if cabecera:
            cerrar_campo()
            if actual is not None:
                dias.append(actual)
            actual = {
                "dia": int(cabecera.group(1)),
                "tipo": cabecera.group(2).strip().lower(),
            }
            continue

        if actual is None:
            continue  # líneas antes del primer día

        coincidencia = RE_CAMPO.match(linea)
        if coincidencia:
            clave = normalizar_clave(coincidencia.group(1))
            if clave in CAMPOS:
                cerrar_campo()
                campo = CAMPOS[clave]
                lineas = [coincidencia.group(2)]
                continue

        # Línea de continuación del campo actual (conserva el salto de línea)
        if campo is not None:
            lineas.append(linea)

    cerrar_campo()
    if actual is not None:
        dias.append(actual)

    return dias


# ----------------------------------------------------------------------
# Construcción del JSON de cada día
# ----------------------------------------------------------------------
def construir_entrada(datos: dict) -> dict:
    valores = {"dia": datos["dia"], "tipo": datos["tipo"]}

    for clave in ("titulo", "texto", "foto", "archivo"):
        if clave in datos:
            valores[clave] = datos[clave]

    if "spotify" in datos:
        coincidencia = RE_SPOTIFY.search(datos["spotify"])
        if coincidencia:
            ident = coincidencia.group(1)
            valores["spotify_id"] = ident
            valores["spotify_url"] = "https://open.spotify.com/track/" + ident

    return {clave: valores[clave] for clave in ORDEN if clave in valores}


# ----------------------------------------------------------------------
# Main
# ----------------------------------------------------------------------
def main() -> int:
    if not FUENTE.exists():
        print("✖ No encuentro contenido.txt en:", RAIZ)
        return 1

    texto = FUENTE.read_text(encoding="utf-8")
    dias = parsear_contenido(texto)

    if not dias:
        print("✖ No se ha encontrado ningún día en contenido.txt")
        return 1

    DIR_DIAS.mkdir(parents=True, exist_ok=True)

    avisos = []
    escritos = 0

    for datos in dias:
        entrada = construir_entrada(datos)
        numero = entrada["dia"]
        nombre = f"{numero:02d}.json"

        # Avisos de Spotify
        if "spotify" in datos and "spotify_id" not in entrada:
            avisos.append(f"Día {numero}: no se pudo extraer el ID de Spotify de «{datos['spotify']}»")

        # Avisos de foto
        if "foto" in entrada:
            ruta = DIR_FOTOS / entrada["foto"]
            if not ruta.exists():
                avisos.append(f"Día {numero}: falta la foto {ruta.relative_to(RAIZ)}")

        # Avisos de PDF
        if "archivo" in entrada:
            ruta = DIR_PDF / entrada["archivo"]
            if not ruta.exists():
                avisos.append(f"Día {numero}: falta el PDF {ruta.relative_to(RAIZ)}")

        destino = DIR_DIAS / nombre
        with destino.open("w", encoding="utf-8") as archivo:
            json.dump(entrada, archivo, ensure_ascii=False, indent=2)
            archivo.write("\n")
        escritos += 1

    # Días que faltan en el archivo fuente
    numeros = {d["dia"] for d in dias}
    faltan = [n for n in range(1, 26) if n not in numeros]
    if faltan:
        avisos.append("Faltan días en contenido.txt: " + ", ".join(str(n) for n in faltan))

    # Resumen
    print("")
    print(f"✔ Días procesados: {escritos}")
    print(f"✔ JSON escritos en: {DIR_DIAS.relative_to(RAIZ)}/")

    if avisos:
        print(f"⚠ Avisos ({len(avisos)}):")
        for aviso in avisos:
            print("   -", aviso)
    else:
        print("✔ Sin avisos: todas las fotos y PDF referenciados existen.")

    print("")
    return 0


if __name__ == "__main__":
    sys.exit(main())
