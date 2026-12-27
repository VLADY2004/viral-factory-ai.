"""Dibuja las ilustraciones SVG de las guías.  Uso: python3 imagenes.py"""
from html import escape
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "recursos/imagenes"
V, T, G, P, A, AZ, RO = "#1F6B45", "#22302A", "#6B7A72", "#E6F1EA", "#FFF2B8", "#1A56A0", "#B3261E"


def tx(x, y, s, size=13, color=T, w=400, anchor="start", extra=""):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" font-weight="{w}" text-anchor="{anchor}" {extra}>{escape(str(s))}</text>'


def rc(x, y, w, h, fill="#fff", stroke="#C9D3CD", sw=1, r=0, extra=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" rx="{r}" {extra}/>'


def flecha(x1, y1, x2, y2, c=V, sw=2):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{c}" stroke-width="{sw}" marker-end="url(#f{c[1:]})"/>'


def num(x, y, n):
    return f'<circle cx="{x}" cy="{y}" r="11" fill="{RO}"/>' + tx(x, y + 4.5, n, 13, "#fff", 700, "middle")


def guardar(nombre, w, h, alt, *partes):
    m = "".join(f'<marker id="f{c[1:]}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="{c}"/></marker>' for c in (V, AZ, RO, G))
    (OUT / f"{nombre}.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{escape(alt)}" '
        f'font-family="Arial, Helvetica, sans-serif"><title>{escape(alt)}</title><defs>{m}</defs>' + rc(0, 0, w, h, "#fff", "none") + "".join(partes) + "</svg>\n")


def rejilla(x, y, filas, anchos, f0=1, c0=0, fondos=None, sel=None, colores=None, alto=26, barra=None):
    """Mini hoja de Excel. filas: listas de textos; fondos: {(fila, col): color}."""
    fondos, colores, s = fondos or {}, colores or {}, ""
    if barra:
        total = 32 + sum(anchos)
        s += rc(x, y - 34, 56, 26) + tx(x + 28, y - 16, barra[0], 13, T, 700, "middle") + rc(x + 60, y - 34, total - 60, 26) + tx(x + 68, y - 16, "fx", 13, G, 400, extra='font-style="italic"') + tx(x + 92, y - 16, barra[1], 13, AZ, 700)
    s += rc(x, y, 32, 22, "#EEF1EF")
    cx = x + 32
    for j, w in enumerate(anchos):
        on = sel and sel[1] == j
        s += rc(cx, y, w, 22, "#BFDCCB" if on else "#EEF1EF") + tx(cx + w / 2, y + 16, chr(65 + c0 + j), 12, V if on else G, 700 if on else 400, "middle")
        cx += w
    for i, f in enumerate(filas):
        cy, cx = y + 22 + i * alto, x + 32
        on = sel and sel[0] == i
        s += rc(x, cy, 32, alto, "#BFDCCB" if on else "#EEF1EF") + tx(x + 16, cy + alto / 2 + 4.5, f0 + i, 12, V if on else G, 700 if on else 400, "middle")
        for j, w in enumerate(anchos):
            v = f[j] if j < len(f) else ""
            esnum = str(v).lstrip("$-").replace(",", "").replace(".", "").rstrip("%").isdigit()
            s += rc(cx, cy, w, alto, fondos.get((i, j), "#fff"))
            s += tx(cx + (w - 7 if esnum else 7), cy + alto / 2 + 4.5, v, 13, colores.get((i, j), T), 700 if (i, j) in colores else 400, "end" if esnum else "start")
            cx += w
    if sel:
        sx, sy = x + 32 + sum(anchos[:sel[1]]), y + 22 + sel[0] * alto
        s += rc(sx, sy, anchos[sel[1]], alto, "none", V, 2.5) + rc(sx + anchos[sel[1]] - 4, sy + alto - 4, 7, 7, V, "#fff")
    return s


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # 1. Carpetas
    def carpeta(x, y, t, c="#F2C14E"):
        return f'<path d="M{x} {y}h16l5 6h27v28h-48z" fill="{c}"/>' + tx(x + 60, y + 24, t, 15)
    def hojita(x, y, t):
        return rc(x + 8, y, 28, 34, V, "none", r=3) + tx(x + 22, y + 24, "X", 18, "#fff", 700, "middle") + tx(x + 60, y + 24, t, 15)
    g = 'stroke="#C9D3CD" stroke-width="2" fill="none"'
    guardar("carpetas", 720, 260, "Carpetas dentro de carpetas", carpeta(20, 20, "Documentos"), f'<path d="M44 58v164M44 88h32M44 222h32" {g}/>',
            carpeta(84, 70, "Curso de Excel"), f'<path d="M108 108v64M108 128h32M108 172h32" {g}/>', hojita(144, 110, "M01-practica.xlsx"), hojita(144, 156, "M02-practica.xlsx"), carpeta(84, 204, "Recibos de la casa"),
            tx(420, 45, "El mueble", 14, G, 700), tx(420, 95, "Un cajón", 14, G, 700), tx(420, 135, "Una hoja dentro del cajón", 14, G, 700))
    # 2. Teclado
    p = []
    def tecla(x, y, w, t, c="#fff", h=40):
        p.append(rc(x, y, w, h, c, "#9AA8A0", 1.2, 5) + tx(x + w / 2, y + h / 2 + 4.5, t, 12, T, 700, "middle"))
    for i, k in enumerate(["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]): tecla(64 + i * 46, 20, 42, k)
    tecla(524, 20, 136, "← Borrar", "#F8D7D4")
    tecla(20, 66, 64, "Tab", "#D6E6F7")
    for i, k in enumerate("QWERTYUIOP"): tecla(88 + i * 46, 66, 42, k)
    tecla(20, 112, 76, "Bloq Mayús", "#FCE8C8")
    for i, k in enumerate("ASDFGHJKLÑ"): tecla(100 + i * 46, 112, 42, k)
    tecla(560, 66, 100, "Enter", "#BFDCCB", 86)
    tecla(20, 158, 98, "Mayús ⇧", "#FCE8C8")
    for i, k in enumerate("ZXCVBNM"): tecla(122 + i * 46, 158, 42, k)
    for i, k in enumerate((",", ".", "-")): tecla(444 + i * 46, 158, 42, k)
    tecla(20, 204, 70, "Ctrl", "#D6E6F7"); tecla(94, 204, 60, "Alt", "#D6E6F7"); tecla(158, 204, 260, "Barra espaciadora"); tecla(422, 204, 66, "Alt Gr", "#FCE8C8")
    for x, k in ((560, "←"), (610, "↓"), (660, "→")): tecla(x, 204, 46, k)
    tecla(610, 160, 46, "↑")
    guardar("teclado", 726, 262, "Teclas principales del teclado en español", *p)
    # 3. Ventana de Excel
    q = [rc(20, 20, 720, 400, "#fff", "#9AA8A0", 1.5, 6), rc(20, 20, 720, 34, V, "none", r=6), tx(380, 42, "Mis gastos - Excel", 13, "#fff", 700, "middle"), tx(40, 42, "💾  ↶  ↷".replace("💾", "▣"), 14, "#fff"), tx(662, 42, "—   ▢   ✕", 14, "#fff")]
    for i, t in enumerate(["Archivo", "Inicio", "Insertar", "Disposición de página", "Fórmulas", "Datos", "Revisar", "Vista"]):
        x = [36, 96, 146, 206, 356, 424, 474, 532][i]
        q.append(tx(x, 74, t, 12.5, V if t == "Inicio" else T, 700 if t == "Inicio" else 400))
    q.append(rc(94, 79, 36, 3, V, "none"))
    for x, w, t in ((32, 90, "Portapapeles"), (128, 130, "Fuente"), (264, 130, "Alineación"), (400, 100, "Número"), (506, 120, "Estilos"), (632, 96, "Edición")):
        q.append(rc(x, 88, w, 58, "#F5F8F6", "#DDE5E0", 1, 4) + tx(x + w / 2, 140, t, 10.5, G, 400, "middle"))
    q += [tx(48, 116, "✂  ⧉", 16), tx(142, 116, "N", 16, T, 700), tx(166, 116, "K", 16, extra='font-style="italic"'), tx(190, 116, "S", 16, extra='text-decoration="underline"'), tx(218, 116, "A", 16, RO, 700),
          tx(284, 116, "≡  ≡  ≡", 16), tx(420, 116, "$   %   000", 14), tx(520, 116, "Formato cond.", 11.5), tx(656, 116, "Σ   ⌕", 17)]
    q.append(rejilla(28, 190, [["Gasto", "Monto"], ["Luz", "450"], ["Agua", "180"], ["Total", "630"], [], []], [110, 90, 90, 90, 90, 90, 90], barra=("B4", "=B2+B3"), sel=(3, 1)))
    q += [rc(28, 376, 704, 22, "#EEF1EF"), rc(60, 376, 70, 22, "#fff"), tx(95, 391, "Enero", 12, V, 700, "middle"), tx(160, 391, "Febrero", 12, G, 400, "middle"), tx(200, 392, "⊕", 15, G),
          tx(640, 412, "−  ───●───  +   100%", 10.5, G, 400, "middle"), tx(32, 412, "Listo", 10.5, G)]
    q += [num(500, 38, 1), num(620, 70, 2), num(732, 92, 3), num(28, 158, 4), num(400, 169, 5), num(204, 292, 6), num(545, 201, 7), num(44, 330, 8), num(236, 387, 9), num(724, 410, 10)]
    guardar("ventana-excel", 760, 440, "Partes de la ventana de Excel, numeradas del 1 al 10", *q)
    # 4. Coordenadas
    guardar("celda-coordenadas", 640, 230, "La celda C3 está donde se cruzan la columna C y la fila 3", rejilla(30, 30, [[], [], ["", "", "¡Aquí!"], [], []], [80] * 4, fondos={**{(i, 2): P for i in range(5)}, **{(2, j): P for j in range(4)}, (2, 2): A}, sel=(2, 2)),
            tx(420, 70, "Columna C", 15, V, 700), tx(420, 92, "la calle (letras)", 13, G), tx(420, 125, "Fila 3", 15, V, 700), tx(420, 147, "el número de la casa", 13, G), tx(420, 182, "Dirección: C3", 18, RO, 700))
    # 5. Autorrelleno
    guardar("autorrelleno", 660, 220, "Arrastrar el cuadrito de la esquina completa la serie", tx(30, 24, "Antes", 14, G, 700), rejilla(30, 36, [["lunes"], [], [], [], []], [110], sel=(0, 0)), flecha(176, 90, 176, 184, RO, 3), tx(190, 72, "Apunta a este cuadrito", 13, RO, 700), tx(190, 90, "y arrastra hacia abajo", 13, RO),
            tx(420, 24, "Después", 14, G, 700), rejilla(420, 36, [["lunes"], ["martes"], ["miércoles"], ["jueves"], ["viernes"]], [110], fondos={(i, 0): P for i in range(5)}))
    # 6. Alineación
    p = []
    for i, (v, ty) in enumerate((("arriba", 18), ("en medio", 38), ("abajo", 57))):
        for j, (h, an, dx) in enumerate((("Izquierda", "start", 8), ("Centro", "middle", 60), ("Derecha", "end", 112))):
            p.append(rc(30 + j * 120, 30 + i * 64, 120, 64) + tx(30 + j * 120 + dx, 30 + i * 64 + ty, f"{h}", 12, V, 700, an))
        p.append(tx(400, 68 + i * 64, v, 13, G))
    p += [rc(490, 30, 60, 192), tx(520, 126, "Mañana", 15, V, 700, "middle", 'transform="rotate(-90 520 126)" dy="5"'), tx(565, 100, "Texto girado", 13, T, 700), tx(565, 118, "90° (Orientación)", 13, G)]
    guardar("alineacion", 700, 250, "Nueve posiciones del texto dentro de una celda y texto girado", *p)
    # 7. Trajes
    p = [rc(30, 80, 120, 56, V, "none", r=8), tx(90, 105, "Valor real", 12, "#fff", 400, "middle"), tx(90, 125, "0.25", 18, "#fff", 700, "middle")]
    for i, (n, v) in enumerate((("Moneda", "$0.25"), ("Porcentaje", "25%"), ("Fracción", "1/4"), ("Hora", "06:00"))):
        p += [flecha(154, 108, 246, 36 + i * 50), rc(254, 16 + i * 50, 300, 40, P, "none", r=6), tx(270, 41 + i * 50, n, 14, G), tx(538, 42 + i * 50, v, 17, T, 700, "end")]
    guardar("trajes-del-numero", 600, 226, "El número 0.25 con cuatro formatos distintos", *p)
    # 8. Relativa y absoluta
    guardar("relativa-absoluta", 720, 236, "Al copiar hacia abajo, la referencia relativa cambia y la absoluta no",
            tx(30, 26, "Relativa: =B2*C2", 15, V, 700), rejilla(30, 40, [["Cant.", "Precio", "Importe"], ["12", "25.50", "=B2*C2"], ["8", "38.00", "=B3*C3"], ["30", "24.00", "=B4*C4"]], [60, 70, 100], c0=1, colores={(i, 2): AZ for i in (1, 2, 3)}, fondos={(i, 2): P for i in (1, 2, 3)}),
            tx(30, 200, "Los números de fila avanzan: 2, 3, 4…", 13, G), tx(390, 26, "Absoluta: =A3*$B$1", 15, RO, 700),
            rejilla(390, 40, [["Impuesto", "16%"], ["Precio", "Impuesto en $"], ["850", "=A3*$B$1"], ["420", "=A4*$B$1"], ["690", "=A5*$B$1"]], [100, 130], colores={(i, 1): AZ for i in (2, 3, 4)}, fondos={(0, 1): A, **{(i, 1): P for i in (2, 3, 4)}}),
            tx(390, 220, "A3 avanza; $B$1 se queda clavada.", 13, G))
    # 9. Mixta
    guardar("referencia-mixta", 720, 210, "Tabla de multiplicar con referencias mixtas", rejilla(30, 24, [["×", "1", "2", "3"], ["1", "=$A2*B$1", "=$A2*C$1", "=$A2*D$1"], ["2", "=$A3*B$1", "=$A3*C$1", "=$A3*D$1"], ["3", "=$A4*B$1", "=$A4*C$1", "=$A4*D$1"]], [40, 92, 92, 92],
            fondos={**{(i, 0): A for i in (1, 2, 3)}, **{(0, j): "#D6E6F7" for j in (1, 2, 3)}}, colores={(i, j): AZ for i in (1, 2, 3) for j in (1, 2, 3)}),
            tx(410, 60, "$A2", 17, "#8A6100", 700), tx(460, 60, "siempre mira la columna A", 13), tx(410, 92, "B$1", 17, AZ, 700), tx(460, 92, "siempre mira la fila 1", 13), tx(410, 136, "El $ clava lo que tiene a su derecha:", 13, G, 700), tx(410, 156, "delante de la letra, clava la columna;", 13, G), tx(410, 174, "delante del número, clava la fila.", 13, G))
    # 10. Formato condicional
    r, v = "#FFC7CE", "#C6EFCE"
    guardar("formato-condicional", 680, 210, "Existencias pintadas según una regla", rejilla(30, 24, [["Producto", "Existencias"], ["Arroz", "64"], ["Frijol", "8"], ["Leche", "25"], ["Queso", "4"], ["Huevo", "90"]], [120, 110], fondos={(1, 1): v, (2, 1): r, (4, 1): r, (5, 1): v}),
            rc(340, 50, 26, 20, r), tx(376, 65, "Si es menor que 10 → rojo (pedir ya)", 14), rc(340, 84, 26, 20, v), tx(376, 99, "Si es mayor que 50 → verde (hay de sobra)", 14), rc(340, 118, 26, 20), tx(376, 133, "Si no cumple ninguna → sin color", 14), tx(340, 170, "Cambia el número y el color cambia solo.", 13, G, 700))
    # 11. Anatomía de función
    p = [tx(360, 80, "=SUMA(B2:B8)", 40, T, 700, "middle", 'font-family="Courier New, monospace"')]
    for x, y, tt, d, cx in ((60, 150, "=", "“Excel, calcula”", 228), (220, 150, "SUMA", "nombre: qué hacer", 288), (400, 150, "( )", "aquí van los datos", 345), (560, 150, "B2:B8", "de B2 hasta B8", 430)):
        p += [flecha(x + 50, y - 20, cx, 92, G, 1.5), tx(x + 50, y, tt, 16, V, 700, "middle"), tx(x + 50, y + 20, d, 13, G, 400, "middle")]
    guardar("anatomia-funcion", 720, 190, "Partes de una función: igual, nombre, paréntesis y rango", *p)
    # 12. SUMAR.SI
    f = [["Vendedor", "Monto"], ["Ana", "320"], ["Luis", "185"], ["Ana", "240"], ["Pedro", "410"], ["Ana", "460"]]
    guardar("sumar-si", 720, 240, "SUMAR.SI busca Ana en la columna de vendedores y suma sus montos", rejilla(30, 24, f, [110, 90], fondos={(i, j): (("#D6E6F7", v)[j]) for i in (1, 3, 5) for j in (0, 1)}, colores={(i, 1): V for i in (1, 3, 5)}),
            tx(300, 56, '=SUMAR.SI(A2:A6, "Ana", B2:B6)', 19, T, 700, extra='font-family="Courier New, monospace"'), tx(300, 96, "1. ¿Dónde busco?", 14, AZ, 700), tx(440, 96, "A2:A6, los nombres", 14), tx(300, 122, "2. ¿Qué busco?", 14, AZ, 700), tx(440, 122, "“Ana”", 14), tx(300, 148, "3. ¿Qué sumo?", 14, AZ, 700), tx(440, 148, "B2:B6, los montos", 14), tx(300, 186, "320 + 240 + 460 = 1,020", 18, V, 700))
    # 13. SI.ERROR
    guardar("si-error", 700, 200, "Tabla con error y la misma tabla con SI.ERROR", tx(30, 24, "Sin SI.ERROR", 14, RO, 700), rejilla(30, 36, [["Precio", "Piezas", "Por pieza"], ["48", "12", "4"], ["35", "0", "#¡DIV/0!"], ["80", "4", "20"]], [64, 64, 90], colores={(2, 2): RO}, fondos={(2, 2): "#FBE4E1"}), flecha(300, 100, 370, 100, V, 3),
            tx(400, 24, "Con SI.ERROR", 14, V, 700), rejilla(400, 36, [["Precio", "Piezas", "Por pieza"], ["48", "12", "4"], ["35", "0", "Sin dato"], ["80", "4", "20"]], [64, 64, 90], colores={(2, 2): V}, fondos={(2, 2): P}))


if __name__ == "__main__":
    main()
