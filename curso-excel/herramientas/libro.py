"""Piezas comunes para crear los libros de práctica y solución del curso.

Cada ejercicio se define UNA vez. Con sol=False la celda queda amarilla y vacía;
con sol=True se escribe la solución. La hoja oculta "Claves" alimenta la
autocorrección ("✔ Correcto") y sigue los datos si el alumno los cambia.
"""
import re
from openpyxl import Workbook
from openpyxl.formula import Tokenizer
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.utils.cell import coordinate_from_string, column_index_from_string

VERDE, TINTA, PALIDO, AMARILLO = "1F6B45", "22302A", "E6F1EA", "FFF2B8"
F = "Arial"
_l = Side(style="thin", color="C9D3CD")
BORDE = Border(left=_l, right=_l, top=_l, bottom=_l)
MONEDA, PORC, FECHA = '"$"#,##0.00', "0%", "dd/mm/yyyy"


def relleno(c):
    return PatternFill("solid", fgColor=c)


ES = {"SUM": "SUMA", "AVERAGE": "PROMEDIO", "COUNT": "CONTAR", "COUNTA": "CONTARA",
      "ROUND": "REDONDEAR", "INT": "ENTERO", "RAND": "ALEATORIO",
      "RANDBETWEEN": "ALEATORIO.ENTRE", "SUMIF": "SUMAR.SI", "COUNTIF": "CONTAR.SI",
      "AVERAGEIF": "PROMEDIO.SI", "IFERROR": "SI.ERROR", "MAX": "MAX", "MIN": "MIN",
      "ABS": "ABS"}


def espanol(f):
    def cambia(m):
        return ES[m[1]] + "("          # KeyError = función sin traducir: mejor fallar
    return re.sub(r"([A-Z]+)\(", cambia, f)


def calificar(formula, hoja):
    """Antepone 'Hoja'! a cada referencia para poder evaluarla desde Claves."""
    out = "="
    for t in Tokenizer(formula).items:
        v = t.value
        if t.type == "OPERAND" and t.subtype == "RANGE" and "!" not in v:
            assert re.match(r"^\$?[A-Z]{1,3}\$?\d+", v), f"nombre sin clave propia: {v}"
            v = f"'{hoja}'!{v}"
        out += v
    return out


class Hoja:
    def __init__(self, libro, ws):
        self.libro, self.ws, self.n = libro, ws, 0
        self.cols = set()

    def titulo(self, texto, pasos=(), ancho=8):
        ws = self.ws
        ws["A1"] = texto
        ws["A1"].font = Font(name=F, size=15, bold=True, color=VERDE)
        ws.row_dimensions[1].height = 26
        total = sum(ws.column_dimensions[L(i)].width for i in range(1, ancho + 1))
        for i, p in enumerate(pasos, 2):
            ws.merge_cells(start_row=i, start_column=1, end_row=i, end_column=ancho)
            c = ws.cell(i, 1, p)
            c.font = Font(name=F, size=10, color=TINTA)
            c.alignment = Alignment(wrap_text=True, vertical="center")
            ws.row_dimensions[i].height = 15 * (1 + int(len(p) * 1.08 / total)) + 3

    def anchos(self, *w):
        for i, x in enumerate(w, 1):
            self.ws.column_dimensions[L(i)].width = x
        return self

    def tabla(self, fila, col, cab, filas, fmt=None, crudo=False):
        ws, fmt = self.ws, fmt or {}
        if cab:
            for j, h in enumerate(cab):
                c = ws.cell(fila, col + j, h)
                c.font = Font(name=F, size=10, bold=not crudo, color=TINTA if crudo else "FFFFFF")
                if not crudo:
                    c.fill, c.border = relleno(VERDE), BORDE
                    c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            fila += 1
        for i, r in enumerate(filas):
            for j, v in enumerate(r):
                c = ws.cell(fila + i, col + j, v)
                c.font = Font(name=F, size=10, color=TINTA)
                if not crudo:
                    c.border = BORDE
                if j in fmt:
                    c.number_format = fmt[j]

    def etiqueta(self, celda, texto, bold=True, fmt=None):
        c = self.ws[celda]
        c.value = texto
        c.font = Font(name=F, size=10, bold=bold, color=TINTA)
        c.border = BORDE
        c.alignment = Alignment(wrap_text=True, vertical="center")
        if fmt:
            c.number_format = fmt

    def hueco(self, celda, sol, fmt=None):
        """Celda amarilla para el alumno, sin autocorrección."""
        c = self.ws[celda]
        c.fill, c.border, c.font = relleno(AMARILLO), BORDE, Font(name=F, size=10, color=TINTA)
        if fmt:
            c.number_format = fmt
        if self.libro.sol:
            c.value = sol

    def q(self, celda, sol, chk=None, clave=None, fmt=None, formula=None, prueba=None, texto=True):
        """Pregunta con autocorrección. `clave` es la respuesta (por defecto, sol);
        `prueba` es una condición propia; `formula` exige escribir una fórmula."""
        self.hueco(celda, sol, fmt)
        if formula is None:
            formula = isinstance(sol, str) and sol.startswith("=")
        if not chk:
            return
        ws, lib = self.ws, self.libro
        if prueba is None:
            k = sol if clave is None else clave
            if isinstance(k, str) and k.startswith("="):
                k = calificar(k, ws.title)
            K = lib.clave(k)
            prueba = f"IF(ISNUMBER({K}),ABS({celda}-{K})<0.005,{celda}={K})"
        dentro = f'IF(IFERROR({prueba},FALSE),"✔ Correcto","✘ Revisa")'
        if formula:
            dentro = f'IF(NOT(_xlfn.ISFORMULA({celda})),"Usa una fórmula",{dentro})'
        c = ws[chk]
        c.value = f'=IF(ISBLANK({celda}),"Pendiente",{dentro})'
        c.font = Font(name=F, size=9, color="6B7A72")
        c.alignment = Alignment(horizontal="center", vertical="center")
        self.n += 1
        col, fila = coordinate_from_string(chk)
        self.cols.add(col)
        if lib.color_chk:
            for txt, color in (("✔", "1F7A3D"), ("✘", "B3261E"), ("U", "A05A00")):
                ws.conditional_formatting.add(chk, FormulaRule(
                    formula=[f'LEFT({chk},1)="{txt}"'], font=Font(bold=True, color=color)))
        if lib.sol and formula and texto:
            t = ws.cell(fila, column_index_from_string(col) + 1, "Fórmula: " + espanol(sol)[1:])
            t.value = " " + espanol(sol)        # el espacio evita que se tome como fórmula
            t.font = Font(name="Courier New", size=10, color="1A56A0")
            w = ws.column_dimensions[t.column_letter]
            w.width = max(w.width, len(sol) * 1.25 + 4)


class Libro:
    def __init__(self, titulo, sol, intro, color_chk=True, progreso=True):
        self.wb, self.sol, self.hojas, self.color_chk = Workbook(), sol, [], color_chk
        self.progreso, self.nk = progreso, 0
        self.ins = self.wb.active
        self.ins.title = "Instrucciones"
        self.titulo, self.intro, self.pasos = titulo, intro, []
        self.claves = self.wb.create_sheet("Claves")

    def clave(self, v):
        self.nk += 1
        self.claves.cell(self.nk, 1, v)
        return f"Claves!$A${self.nk}"

    def hoja(self, nombre, anchos, pasos=None):
        ws = self.wb.create_sheet(nombre)
        ws.sheet_view.showGridLines = True
        h = Hoja(self, ws).anchos(*anchos)
        self.hojas.append(h)
        if pasos:
            self.pasos.append((nombre, pasos))
        return h

    def guardar(self, ruta):
        ws, wb = self.ins, self.wb
        ws.sheet_view.showGridLines = False
        for c, w in zip("ABCD", (3, 26, 92, 4)):
            ws.column_dimensions[c].width = w

        def pon(f, col, v, **k):
            c = ws.cell(f, col, v)
            c.font = Font(name=F, size=k.pop("size", 10), color=k.pop("color", TINTA), **k)
            c.alignment = Alignment(wrap_text=True, vertical="center")
            return c
        for col in (2, 3):
            ws.cell(1, col).fill = relleno(VERDE)
        c = pon(1, 2, self.titulo, size=16, bold=True, color="FFFFFF")
        c.alignment = Alignment(vertical="center")
        ws.row_dimensions[1].height = 36
        tipo = "SOLUCIÓN: compárala con tu trabajo después de intentarlo." if self.sol else "PRÁCTICA: trabaja en este archivo."
        pon(2, 2, tipo, bold=True, color="B3261E" if self.sol else VERDE).alignment = Alignment(vertical="center")
        ws.merge_cells("B3:C3")
        pon(3, 2, self.intro)
        ws.row_dimensions[3].height = 16 * (1 + len(self.intro) // 118) + 4
        f = 5
        if not self.sol or self.progreso:
            pon(f, 2, "Celda amarilla").fill = relleno(AMARILLO)
            pon(f, 3, "Aquí escribes tú. No modifiques las demás celdas, salvo que el ejercicio lo pida.")
            f += 1
        total = sum(h.n for h in self.hojas)
        if self.progreso and total:
            pon(f, 2, "Columna “Comprobación”")
            pon(f, 3, "Te contesta sola: Pendiente (falta), Usa una fórmula (escribiste el resultado a mano), ✘ Revisa (casi) o ✔ Correcto.")
            f += 1
            partes = [f"COUNTIF('{h.ws.title}'!{c}1:{c}60,\"✔*\")" for h in self.hojas for c in sorted(h.cols)]
            pon(f, 2, "Tu progreso", bold=True)
            c = pon(f, 3, "=" + "+".join(partes), bold=True, color=VERDE, size=12)
            c.number_format = f'0" de {total} respuestas correctas"'
            c.alignment = Alignment(horizontal="left", vertical="center")
            f += 1
        f += 1
        pon(f, 2, "Hoja", bold=True, color="FFFFFF").fill = relleno(VERDE)
        pon(f, 3, "Qué hacer", bold=True, color="FFFFFF").fill = relleno(VERDE)
        for n, p in self.pasos:
            f += 1
            pon(f, 2, n, bold=True).border = BORDE
            pon(f, 3, p).border = BORDE
            lineas = sum(1 + int(len(x) * 1.05 // 92) for x in p.split("\n"))
            ws.row_dimensions[f].height = 14 * lineas + 6
        if self.nk:
            wb.move_sheet("Claves", len(wb.sheetnames))
            self.claves.sheet_state = "hidden"
        else:
            del wb["Claves"]
        for w in wb.worksheets:
            w.page_setup.orientation = "landscape"
            w.page_setup.fitToWidth, w.page_setup.fitToHeight = 1, 0
            w.sheet_properties.pageSetUpPr.fitToPage = True
        wb.active = 0
        wb.properties.title, wb.properties.creator = self.titulo, "Curso de Excel"
        wb.save(ruta)
