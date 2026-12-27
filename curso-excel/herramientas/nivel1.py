"""Genera todos los libros .xlsx del Nivel Básico.  Uso: python3 nivel1.py"""
from datetime import date, timedelta
from pathlib import Path
from openpyxl.formatting.rule import (CellIsRule, ColorScaleRule, DataBarRule,
                                      FormulaRule, IconSetRule, Rule)
from openpyxl.styles import Alignment, Font
from openpyxl.styles.differential import DifferentialStyle
from openpyxl.workbook.defined_name import DefinedName
from libro import *

RAIZ = Path(__file__).resolve().parent.parent / "nivel-1-basico"
COMP = "Comprobación"


def m1(sol):
    b = Libro("Módulo 1 · Práctica de teclado", sol,
              "Tu primer archivo de Excel. No necesitas saber nada de Excel todavía: solo vas a copiar textos con el teclado para perderle el miedo.")
    h = b.hoja("Teclado", (6, 42, 42, 18, 48), "Copia en la celda amarilla exactamente lo que ves a su izquierda y presiona Enter. Se comprueban mayúsculas, tildes y espacios.")
    h.titulo("Escribe lo mismo que ves", ["Haz un clic en la celda amarilla, escribe el texto y presiona la tecla Enter. La respuesta aparece sola."], 5)
    h.tabla(4, 1, ["N.º", "Texto modelo", "Escríbelo aquí", COMP, "Pista"], [])
    datos = [("hola", "Letras sueltas, sin prisa."), ("Rosa", "Mayús + r para la R mayúscula."),
             ("tienda la esquina", "La barra larga hace los espacios."), ("EXCEL", "Bloq Mayús activa las mayúsculas fijas. Luego apágalo."),
             ("café", "Primero la tecla de la tilde (´) y después la e."), ("niña", "La ñ está a la derecha de la L en teclados en español."),
             ("¿Cuánto cuesta?", "Los signos ¿ ? están cerca del cero."), ("rosa@correo.com", "La arroba suele ser Alt Gr + Q o Alt Gr + 2."),
             ("50% de descuento", "El % suele ser Mayús + 5."), ("Total: $1,250.75", "Todo junto: mayúscula, símbolos y números.")]
    for i, (t, p) in enumerate(datos):
        f = 5 + i
        h.tabla(f, 1, None, [[i + 1, t, None, None, p]])
        h.q(f"C{f}", t, f"D{f}", prueba=f"EXACT(C{f},B{f})", formula=False)
        h.ws[f"C{f}"].number_format = "@"
        h.ws.row_dimensions[f].height = 20
    return b


def m2(sol):
    b = Libro("Módulo 2 · Primeros pasos en Excel", sol, "Aprende a moverte por la hoja, a escribir datos y a pedirle a Excel que haga tus primeras cuentas.")
    h = b.hoja("1 Tesoro", (12, 34, 22, 18, 12, 12, 12, 14), "Busca las celdas indicadas y escribe la palabra que encuentres en cada una.")
    h.titulo("Búsqueda del tesoro", ["Cada celda tiene una dirección, como una casa. Ve a la dirección indicada y anota la palabra escondida.",
                                       "Truco: escribe la dirección en el Cuadro de nombres (arriba a la izquierda) y presiona Enter."])
    h.tabla(5, 1, ["Pista", "Ve a la celda…", "¿Qué palabra hay?", COMP], [])
    for i, (cel, pal) in enumerate([("H12", "CAFÉ"), ("B30", "PAN"), ("F45", "LECHE"), ("T8", "MIEL"), ("AA60", "TESORO")]):
        f = 6 + i
        h.tabla(f, 1, None, [[i + 1, cel]])
        h.ws[cel] = pal
        h.ws[cel].font = Font(name=F, size=10, bold=True, color=VERDE)
        h.q(f"C{f}", pal, f"D{f}")

    h = b.hoja("2 Compras", (24, 12, 14, 16, 20, 26), "Copia la lista de compras y calcula cuánto cuesta cada renglón con una multiplicación. Después suma los tres resultados.")
    h.titulo("Mi primera lista con cuentas", ["Parte A: escribe en las celdas amarillas estos productos: Arroz, 3 bolsas a 25.50 · Leche, 6 cajas a 24 · Huevo, 2 paquetes a 42.75.",
                                                "Parte B: en “Costo” multiplica cantidad por precio. Empieza siempre con el signo igual. Ejemplo: =B6*C6",
                                                "Parte C: en “Total” suma los tres costos con el signo +."], 6)
    h.tabla(5, 1, ["Producto", "Cantidad", "Precio", "Costo", COMP], [])
    for i, (p, c, pr) in enumerate([("Arroz", 3, 25.5), ("Leche", 6, 24), ("Huevo", 2, 42.75)]):
        f = 6 + i
        h.hueco(f"A{f}", p); h.hueco(f"B{f}", c); h.hueco(f"C{f}", pr)
        h.q(f"D{f}", f"=B{f}*C{f}", f"E{f}", clave=c * pr)
    h.etiqueta("C9", "Total")
    h.q("D9", "=D6+D7+D8", "E9", clave=306)

    h = b.hoja("3 Operaciones", (46, 14, 14, 16, 20, 26), "Resuelve seis cuentas de la vida diaria usando +, −, *, / y paréntesis.")
    h.titulo("Excel es tu calculadora", ["Escribe la cuenta en la celda amarilla usando las direcciones de las celdas, no los números. Ejemplo: =B5+C5"], 6)
    h.tabla(4, 1, ["Situación", "Dato 1", "Dato 2", "Resultado", COMP], [])
    for i, (t, x, y, s) in enumerate([
        ("Gastaste en luz (dato 1) y en agua (dato 2). ¿Cuánto en total?", 450, 180, "=B{0}+C{0}"),
        ("Pagas con (dato 1) una compra de (dato 2). ¿Cuánto te devuelven?", 500, 367, "=B{0}-C{0}"),
        ("Compras (dato 1) boletos de (dato 2) cada uno. ¿Cuánto pagas?", 4, 85, "=B{0}*C{0}"),
        ("Reparten una cuenta de (dato 1) entre (dato 2) amigos. ¿Cuánto pone cada uno?", 960, 6, "=B{0}/C{0}"),
        ("Tus notas son (dato 1) y (dato 2). ¿Cuál es el promedio? Usa paréntesis.", 8, 9.5, "=(B{0}+C{0})/2"),
        ("Un terreno cuadrado mide (dato 1) por lado. ¿Cuál es su área? Prueba con ^2.", 12, None, "=B{0}^2")]):
        f = 5 + i
        h.tabla(f, 1, None, [[t, x, y]])
        h.ws[f"A{f}"].alignment = Alignment(wrap_text=True, vertical="center")
        h.ws.row_dimensions[f].height = 30
        h.q(f"D{f}", s.format(f), f"E{f}")

    h = b.hoja("4 Autorrelleno", (28, 14, 14, 14, 14, 14, 14, 18), "Arrastra el cuadrito verde de la esquina de la celda para completar cada serie.")
    h.titulo("Que Excel escriba por ti", ["Selecciona la celda (o las dos celdas) con datos, apunta al cuadrito de la esquina inferior derecha hasta ver una cruz negra delgada y arrastra hacia la derecha."])
    h.tabla(4, 1, ["Serie", "1", "2", "3", "4", "5", "6", COMP], [])
    d0 = date(2026, 3, 1)
    dias = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]
    meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio"]
    for i, (n, ini, serie) in enumerate([("Días de la semana", 1, dias), ("Meses", 1, meses), ("Números del 1 al 6", 2, [1, 2, 3, 4, 5, 6]),
                                          ("De 5 en 5", 2, [5, 10, 15, 20, 25, 30]), ("Fechas seguidas", 1, [d0 + timedelta(k) for k in range(6)])]):
        f = 5 + i
        h.tabla(f, 1, None, [[n] + serie[:ini]], {j: FECHA for j in range(1, 7)} if i == 4 else None)
        for j in range(ini, 6):
            h.hueco(f"{L(2 + j)}{f}", serie[j], FECHA if i == 4 else None)
        fin = {0: '"sábado"', 1: '"junio"', 4: "DATE(2026,3,6)"}.get(i, serie[5])
        h.q(f"G{f}", serie[5], f"H{f}", prueba=f"AND(G{f}={fin},COUNTBLANK(B{f}:G{f})=0)", fmt=FECHA if i == 4 else None)
    return b


def m3(sol):
    b = Libro("Módulo 3 · Formato de celdas", sol, "Los datos ya están escritos, pero se ven mal. Tu trabajo es vestirlos. Aquí no hay celdas amarillas: compara el resultado con el archivo de solución.", progreso=False)
    n = ("Precios", "Horario", "Directorio") if sol else ("Hoja1", "Hoja2", "Hoja3")
    h1 = b.hoja(n[0], (12, 12, 12, 12))
    h2 = b.hoja(n[1], (12,) * 7)
    h3 = b.hoja(n[2], (14, 14, 14, 14))
    b.pasos = [
        ("Hoja1 → Precios", "1. Título A1: combina y centra de A1 a D1, tamaño 18, negrita, fondo verde oscuro y letra blanca.\n2. Encabezados (fila 3): negrita, fondo verde claro y centrados.\n3. Ensancha las columnas para que se lea todo.\n4. Ponle todos los bordes a la tabla (A3:D11).\n5. Centra la columna Unidad y alinea el precio a la derecha."),
        ("Hoja2 → Horario", "1. Combina y centra el título de A1 a G1.\n2. Combina A3:A5 y gira el texto “Mañana” 90° hacia arriba. Haz lo mismo con A6:A7 y “Tarde”.\n3. Centra todo el horario horizontal y verticalmente.\n4. Da un color de relleno a la fila de los días y otro a los descansos."),
        ("Hoja3 → Directorio", "1. Aplica el estilo de celda “Título 1” a A1.\n2. Ensancha la columna D a 38 y usa Ajustar texto en las notas (D4:D7) para que no se corten.\n3. Alinea en la parte superior todas las celdas A4:D7.\n4. Pon encabezados en negrita y en cursiva los nombres de contacto."),
        ("Etiquetas", "1. Cambia el nombre Hoja1, Hoja2 y Hoja3 por Precios, Horario y Directorio.\n2. Pon a cada etiqueta un color distinto."),
    ]
    h1.tabla(1, 1, ["Lista de precios - Tienda La Esquina"], [], crudo=True)
    pre = [("Arroz blanco", "Granos", "Bolsa", 25.5), ("Frijol negro", "Granos", "Bolsa", 38), ("Leche entera", "Lácteos", "Caja", 24),
           ("Queso fresco", "Lácteos", "Pieza", 62.5), ("Huevo", "Básicos", "Docena", 42.75), ("Aceite vegetal", "Básicos", "Botella", 48),
           ("Café molido", "Bebidas", "Paquete", 95), ("Jabón de barra", "Limpieza", "Pieza", 18.5)]
    h1.tabla(3, 1, ["Producto", "Categoría", "Unidad", "Precio"], pre, crudo=True)
    h2.tabla(1, 1, ["Horario de la semana"], [], crudo=True)
    h2.tabla(2, 1, ["Turno", "Hora", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes"], [
        ("Mañana", "8 a 10", "Ana", "Ana", "Luis", "Ana", "Luis"), (None, "10 a 12", "Ana", "Luis", "Luis", "Marta", "Luis"),
        (None, "12 a 13",) + ("Descanso",) * 5, ("Tarde", "13 a 16", "Luis", "Marta", "Ana", "Luis", "Marta"),
        (None, "16 a 19", "Marta", "Marta", "Ana", "Luis", "Ana")], crudo=True)
    h3.tabla(1, 1, ["Directorio de proveedores"], [], crudo=True)
    h3.tabla(3, 1, ["Proveedor", "Contacto", "Entrega", "Notas"], [
        ("Granos del Valle", "Carmen Ruiz", "Lunes", "Pide el pago al recibir la mercancía. Llamar un día antes para confirmar."),
        ("Lácteos La Vaquita", "Jorge Peña", "Martes", "Entrega solo por la mañana. Revisar la fecha de caducidad de cada caja."),
        ("Bebidas del Sur", "Elena Mora", "Jueves", "Da descuento a partir de 10 cajas. Preguntar por promociones de temporada."),
        ("Limpieza Total", "Raúl Díaz", "Viernes", "No acepta devoluciones de producto abierto.")], crudo=True)
    if not sol:
        return b
    cen = Alignment(horizontal="center", vertical="center")
    for ws, rng in ((h1.ws, "A1:D1"), (h2.ws, "A1:G1")):
        ws.merge_cells(rng)
        ws["A1"].font = Font(name=F, size=18, bold=True, color="FFFFFF")
        ws["A1"].fill, ws["A1"].alignment = relleno(VERDE), cen
        ws.row_dimensions[1].height = 32
    h1.anchos(20, 16, 14, 14)
    for r in h1.ws["A3:D11"]:
        for c in r:
            c.border = BORDE
            if c.row == 3:
                c.font, c.fill, c.alignment = Font(name=F, size=11, bold=True), relleno("CFE5D7"), cen
            elif c.column == 3:
                c.alignment = cen
            elif c.column == 4:
                c.alignment = Alignment(horizontal="right")
    h2.anchos(9, 12, 13, 13, 13, 13, 13)
    ws = h2.ws
    ws.merge_cells("A3:A5"); ws.merge_cells("A6:A7")
    for r in ws["A2:G7"]:
        for c in r:
            c.border, c.alignment = BORDE, cen
            if c.row == 2:
                c.font, c.fill = Font(name=F, size=11, bold=True), relleno("CFE5D7")
            elif c.row == 5 and c.column > 1:
                c.fill = relleno("FCE8C8")
            if c.row > 2:
                ws.row_dimensions[c.row].height = 26
    for a in ("A3", "A6"):
        ws[a].alignment = Alignment(horizontal="center", vertical="center", text_rotation=90)
        ws[a].font = Font(name=F, size=11, bold=True)
    ws = h3.ws
    h3.anchos(22, 18, 12, 38)
    ws["A1"].style = "Headline 1"
    for r in ws["A3:D7"]:
        for c in r:
            if c.row == 3:
                c.font = Font(name=F, size=11, bold=True)
            else:
                c.alignment = Alignment(vertical="top", wrap_text=c.column == 4)
                ws.row_dimensions[c.row].height = 30
                if c.column == 2:
                    c.font = Font(name=F, size=10, italic=True)
    for h, c in ((h1, "1F6B45"), (h2, "E08A1E"), (h3, "2B6CB0")):
        h.ws.sheet_properties.tabColor = c
    return b


def m4(sol):
    b = Libro("Módulo 4 · Formatos de número", sol, "Un mismo número puede vestirse de dinero, de porcentaje o de fecha. El valor no cambia: cambia el traje.")
    h = b.hoja("1 Trajes", (34, 20, 40), "Da a cada número de la columna B el formato que pide la columna C. No reescribas el número: solo cambia su formato. (Compara con la solución.)")
    h.titulo("Vístelo de…", ["Selecciona la celda y elige el formato en Inicio > Número. Para más opciones: Ctrl + 1."], 3)
    h.tabla(4, 1, ["Dato", "Valor", "Formato que debes aplicar"], [])
    d = date(2026, 5, 10)
    for i, (t, v, p, f) in enumerate([
        ("Renta del local", 8500, "Moneda con 2 decimales", MONEDA), ("Descuento de temporada", 0.15, "Porcentaje sin decimales", "0%"),
        ("Impuesto especial", 0.085, "Porcentaje con 1 decimal", "0.0%"), ("Habitantes del pueblo", 1254300, "Número con separador de miles, sin decimales", "#,##0"),
        ("Peso del paquete", 3.14159, "Número con 2 decimales", "0.00"), ("Deuda", -350, "Moneda con 2 decimales y negativos en rojo", '"$"#,##0.00;[Red]-"$"#,##0.00'),
        ("Aniversario de la tienda", (d - date(1899, 12, 30)).days, "Fecha corta (día/mes/año)", FECHA), ("Hora de apertura", 0.3125, "Hora", "h:mm")]):
        r = 5 + i
        h.tabla(r, 1, None, [[t, None, p]])
        h.hueco(f"B{r}", v)
        h.ws[f"B{r}"].value = v
        if sol:
            h.ws[f"B{r}"].number_format = f

    h = b.hoja("2 Fechas", (34, 16, 20, 18, 18, 18), "Resta fechas para saber cuántos días faltan o pasaron. Si el resultado parece una fecha, dale formato Número o General.")
    h.titulo("Las fechas también se suman y se restan", ["Para Excel una fecha es un número de días. Por eso puedes restar dos fechas o sumarle días a una."], 5)
    h.tabla(4, 1, ["Pregunta", "Fecha inicial", "Fecha final / días", "Resultado", COMP], [])
    for i, (t, x, y, s, f) in enumerate([
        ("¿Cuántos días dura la promoción?", date(2026, 3, 1), date(2026, 3, 16), "=C5-B5", "0"),
        ("¿Cuántos días tiene de vida el producto?", date(2026, 1, 20), date(2026, 6, 30), "=C6-B6", "0"),
        ("Compré hoy y pago en 30 días. ¿Qué fecha?", date(2026, 4, 5), 30, "=B7+C7", FECHA),
        ("La garantía dura 90 días. ¿Cuándo vence?", date(2026, 2, 14), 90, "=B8+C8", FECHA)]):
        r = 5 + i
        h.tabla(r, 1, None, [[t, x, y]], {1: FECHA, 2: FECHA if i < 2 else "0"})
        h.ws[f"A{r}"].alignment = Alignment(wrap_text=True, vertical="center"); h.ws.row_dimensions[r].height = 30
        h.q(f"D{r}", s, f"E{r}", fmt=f)

    h = b.hoja("3 Descuentos", (22, 12, 13, 16, 18, 18, 18, 18), "Calcula cuánto dinero es el descuento y cuánto se paga al final.")
    h.titulo("Porcentajes sin miedo", ["Descuento en dinero = Precio * Porcentaje.   Precio final = Precio - Descuento en dinero."], 7)
    h.tabla(4, 1, ["Producto", "Precio", "% de descuento", "Descuento en $", "Precio final", COMP + " (descuento)", COMP + " (final)"], [])
    h.ws.row_dimensions[4].height = 30
    for i, (p, v, pc) in enumerate([("Licuadora", 850, .1), ("Plancha", 420, .25), ("Ventilador", 690, .15), ("Cafetera", 1100, .3)]):
        r = 5 + i
        h.tabla(r, 1, None, [[p, v, pc]], {1: MONEDA, 2: PORC})
        h.q(f"D{r}", f"=B{r}*C{r}", f"F{r}", fmt=MONEDA, texto=False)
        h.q(f"E{r}", f"=B{r}-D{r}", f"G{r}", fmt=MONEDA)

    h = b.hoja("4 Códigos", (36, 20, 22, 18, 44), "Escribe códigos y teléfonos sin que Excel les borre los ceros del principio.")
    h.titulo("Números que en realidad son texto", ["Un código postal no se suma ni se multiplica: es un nombre hecho de números. Pon las celdas amarillas en formato Texto ANTES de escribir, o empieza con un apóstrofo: '00125"], 5)
    h.tabla(4, 1, ["Dato", "Escribe esto", "Aquí", COMP], [])
    for i, (t, v) in enumerate([("Código de producto", "00125"), ("Código postal", "06700"), ("Teléfono", "0998123456")]):
        r = 5 + i
        h.tabla(r, 1, None, [[t, v]])
        h.ws[f"B{r}"].number_format = "@"
        h.q(f"C{r}", v, f"D{r}", prueba=f"EXACT(C{r},B{r})", fmt="@" if sol else None)
    return b


def nombre(b, n, ref):
    b.wb.defined_names[n] = DefinedName(n, attr_text=ref)


def m5(sol):
    b = Libro("Módulo 5 · Referencias y nombres", sol, "Escribe la fórmula UNA vez y cópiala. Si queda bien en todas las filas, usaste bien el signo $.")
    h = b.hoja("1 Relativas", (22, 12, 14, 16, 20, 20), "Escribe la fórmula en D5 y arrástrala hacia abajo hasta D10.")
    h.titulo("Referencias relativas: cambian al copiar", ["Escribe =B5*C5 en D5 y arrastra hacia abajo. Mira cómo Excel cambia los números de fila por ti."], 5)
    h.tabla(4, 1, ["Producto", "Cantidad", "Precio", "Importe", COMP], [])
    for i, x in enumerate([("Arroz", 12, 25.5), ("Frijol", 8, 38), ("Leche", 30, 24), ("Huevo", 15, 42.75), ("Aceite", 6, 48), ("Café", 9, 95)]):
        r = 5 + i
        h.tabla(r, 1, None, [x], {2: MONEDA})
        h.q(f"D{r}", f"=B{r}*C{r}", f"E{r}", fmt=MONEDA)

    h = b.hoja("2 Absolutas", (22, 14, 16, 16, 20, 20, 20), "Calcula impuesto y total. El porcentaje vive en una sola celda (B4): fíjala con $.")
    h.titulo("Referencias absolutas: clavadas con $", ["Escribe la fórmula en C7 fijando la celda del impuesto con F4 ($B$4) y arrástrala. Después cambia B4 a 10% y mira cómo todo se recalcula."], 6)
    h.etiqueta("A4", "Impuesto"); h.etiqueta("B4", 0.16, False, PORC)
    h.tabla(6, 1, ["Producto", "Precio", "Impuesto en $", "Precio con impuesto", COMP + " (impuesto)", COMP + " (total)"], [])
    h.ws.row_dimensions[6].height = 30
    for i, x in enumerate([("Licuadora", 850), ("Plancha", 420), ("Ventilador", 690), ("Cafetera", 1100), ("Batidora", 560)]):
        r = 7 + i
        h.tabla(r, 1, None, [x], {1: MONEDA})
        h.q(f"C{r}", f"=B{r}*$B$4", f"E{r}", fmt=MONEDA, texto=False)
        h.q(f"D{r}", f"=B{r}+C{r}", f"F{r}", fmt=MONEDA)
        if sol:
            h.ws[f"H{r}"] = f" =B{r}*$B$4"; h.ws[f"H{r}"].font = Font(name="Courier New", size=10, color="1A56A0")
    h.ws.column_dimensions["H"].width = 22
    if sol:
        h.etiqueta("G6", "Fórmula del total"); h.etiqueta("H6", "Fórmula del impuesto")

    h = b.hoja("3 Mixtas", (14,) + (9,) * 10, "Llena la tabla de multiplicar con UNA sola fórmula, copiada a la derecha y hacia abajo.")
    h.titulo("Referencias mixtas: se fija solo una parte", ["En B5 escribe =$A5*B$4 y cópiala a toda la tabla (B5:K14). $A fija la columna; $4 fija la fila."], 11)
    h.tabla(4, 1, ["×"] + list(range(1, 11)), [[i] for i in range(1, 11)])
    for r in range(5, 15):
        for c in range(2, 12):
            h.hueco(f"{L(c)}{r}", f"=$A{r}*{L(c)}$4")
    h.etiqueta("A16", "Correctas")
    h.ws.merge_cells("B16:D16")
    c = h.ws["B16"]
    c.value = "=SUMPRODUCT(--(B5:K14=A5:A14*B4:K4))"
    c.number_format, c.font = '0" de 100"', Font(name=F, size=11, bold=True, color=VERDE)
    c.alignment = Alignment(horizontal="left")

    h = b.hoja("4 Nombres", (22, 16, 18, 18, 22, 22, 24), "Ponle nombre a B4 (Comision) y a B5 (Tipo_Cambio). Usa esos nombres en las fórmulas en lugar de $B$4 y $B$5.")
    h.titulo("Nombres de rango: fórmulas que se leen solas", ["Selecciona B4, haz clic en el Cuadro de nombres, escribe Comision y presiona Enter. Repite con B5 y Tipo_Cambio.",], 6)
    h.etiqueta("A4", "Comisión"); h.etiqueta("B4", 0.05, False, PORC)
    h.etiqueta("A5", "Tipo de cambio (ejemplo)"); h.etiqueta("B5", 18, False, "0.00")
    h.ws.row_dimensions[5].height = 28
    h.tabla(7, 1, ["Vendedor", "Ventas ($)", "Comisión ($)", "Ventas en dólares", COMP + " (comisión)", COMP + " (dólares)"], [])
    h.ws.row_dimensions[7].height = 30
    for i, x in enumerate([("Ana", 45000), ("Luis", 38700), ("Marta", 52200), ("Pedro", 29700)]):
        r = 8 + i
        h.tabla(r, 1, None, [x], {1: MONEDA})
        h.q(f"C{r}", f"=B{r}*Comision", f"E{r}", clave=f"=B{r}*$B$4", fmt=MONEDA, texto=False)
        h.q(f"D{r}", f"=B{r}/Tipo_Cambio", f"F{r}", clave=f"=B{r}/$B$5", fmt='"US$"#,##0.00')
        if sol:
            h.ws[f"H{r}"] = f" =B{r}*Comision"; h.ws[f"H{r}"].font = Font(name="Courier New", size=10, color="1A56A0")
    h.ws.column_dimensions["H"].width = 24
    if sol:
        h.etiqueta("G7", "Fórmula en dólares"); h.etiqueta("H7", "Fórmula de la comisión")
        nombre(b, "Comision", "'4 Nombres'!$B$4"); nombre(b, "Tipo_Cambio", "'4 Nombres'!$B$5")
    return b


ROJO = dict(font=Font(color="9C0006"), fill=PatternFill(bgColor="FFC7CE"))
VERD = dict(font=Font(color="006100"), fill=PatternFill(bgColor="C6EFCE"))
AMAR = dict(font=Font(color="7F6000"), fill=PatternFill(bgColor="FFEB9C"))


def m6(sol):
    b = Libro("Módulo 6 · Formato condicional", sol, "Haz que las celdas se pinten solas. Después contesta la pregunta de cada hoja: si el número coincide, tu regla está bien.", color_chk=False)
    def preg(h, f, t, r):
        h.ws.merge_cells(f"A{f}:B{f}")
        h.etiqueta(f"A{f}", t); h.ws.row_dimensions[f].height = 30
        h.q(f"C{f}", r, f"D{f}")

    h = b.hoja("1 Semáforo", (24, 18, 16, 20), "En B5:B14: rojo si las existencias son menores que 10 y verde si son mayores que 50.")
    h.titulo("Existencias en la tienda", ["Inicio > Formato condicional > Reglas para resaltar celdas."], 4)
    ex = [("Arroz", 64), ("Frijol", 8), ("Leche", 25), ("Queso", 4), ("Huevo", 90), ("Aceite", 10), ("Café", 33), ("Jabón", 9), ("Azúcar", 50), ("Sal", 72)]
    h.tabla(4, 1, ["Producto", "Existencias"], ex)
    preg(h, 16, "¿Cuántas celdas quedaron en rojo?", 3); preg(h, 17, "¿Cuántas quedaron en verde?", 3)
    if sol:
        h.ws.conditional_formatting.add("B5:B14", CellIsRule(operator="lessThan", formula=["10"], **ROJO))
        h.ws.conditional_formatting.add("B5:B14", CellIsRule(operator="greaterThan", formula=["50"], **VERD))

    h = b.hoja("2 Los mejores", (24, 18, 16, 20), "En B5:B14: resalta en verde las 3 ventas más altas y en amarillo las que están por debajo del promedio.")
    h.titulo("Ventas por vendedor", ["Inicio > Formato condicional > Reglas superiores e inferiores. Donde dice 10, escribe 3."], 4)
    h.tabla(4, 1, ["Vendedor", "Ventas"], [("Ana", 4500), ("Luis", 3870), ("Marta", 5220), ("Pedro", 2970), ("Sofía", 6100), ("Diego", 3400), ("Lucía", 4800), ("Tomás", 2600), ("Elena", 5900), ("Raúl", 4100)], {1: MONEDA})
    preg(h, 16, "¿Quién vendió más de todos?", "Sofía"); preg(h, 17, "¿Cuántos están por debajo del promedio?", 5)
    if sol:
        h.ws.conditional_formatting.add("B5:B14", Rule(type="top10", rank=3, dxf=DifferentialStyle(**VERD)))
        h.ws.conditional_formatting.add("B5:B14", Rule(type="aboveAverage", aboveAverage=False, dxf=DifferentialStyle(**AMAR)))

    h = b.hoja("3 Repetidos", (24, 18, 16, 20), "En A5:A14: resalta los nombres de cliente que aparecen más de una vez.")
    h.titulo("Clientes inscritos en la rifa", ["Inicio > Formato condicional > Reglas para resaltar celdas > Duplicar valores."], 4)
    h.tabla(4, 1, ["Cliente", "Boleto"], [(n, 101 + i) for i, n in enumerate(["Carla Soto", "Iván Reyes", "Nora Gil", "Carla Soto", "Hugo Luna", "Paula Cruz", "Iván Reyes", "Óscar Vega", "Rita Mena", "Carla Soto"])])
    preg(h, 16, "¿Cuántas celdas se pintaron?", 5); preg(h, 17, "¿Cuántas personas distintas están repetidas?", 2)
    if sol:
        h.ws.conditional_formatting.add("A5:A14", Rule(type="duplicateValues", dxf=DifferentialStyle(**ROJO)))

    h = b.hoja("4 Dibujos", (24, 18, 18, 18), "Barras de datos en B5:B10, escala de color verde-amarillo-rojo en C5:C10 y tres semáforos en D5:D10.")
    h.titulo("Barras, colores e iconos", ["Aplica un tipo de dibujo en cada columna. Compara con la solución."], 4)
    h.tabla(4, 1, ["Mes", "Ventas", "Clientes", "Calificación"], [("Enero", 18200, 210, 6), ("Febrero", 15400, 185, 5), ("Marzo", 21000, 260, 8), ("Abril", 24800, 305, 9), ("Mayo", 19900, 240, 7), ("Junio", 27500, 330, 10)], {1: MONEDA})
    if sol:
        cf = h.ws.conditional_formatting
        cf.add("B5:B10", DataBarRule("min", None, "max", None, color="63BE7B"))
        cf.add("C5:C10", ColorScaleRule("min", None, "F8696B", "percentile", 50, "FFEB84", "max", None, "63BE7B"))
        cf.add("D5:D10", IconSetRule("3TrafficLights1", "percent", [0, 33, 67]))

    h = b.hoja("5 Fila completa", (24, 18, 16, 20), "Selecciona A5:C14 y pinta la FILA ENTERA cuando las existencias sean menores que el mínimo. Usa una regla con fórmula.")
    h.titulo("Lista para volver a pedir", ["Nueva regla > Utilice una fórmula que determine las celdas para aplicar formato. Fórmula: =$B5<$C5"], 4)
    mi = [30, 15, 25, 12, 40, 12, 20, 10, 30, 80]
    h.tabla(4, 1, ["Producto", "Existencias", "Mínimo"], [(p, e, m) for (p, e), m in zip(ex, mi)])
    preg(h, 16, "¿Cuántos productos hay que volver a pedir?", 5)
    if sol:
        h.ws.conditional_formatting.add("A5:C14", FormulaRule(formula=["$B5<$C5"], **ROJO))
    return b


def m7(sol):
    b = Libro("Módulo 7 · Funciones matemáticas y estadísticas", sol, "Funciones: SUMA, PROMEDIO, MAX, MIN, CONTAR, ABS, REDONDEAR, ENTERO, ALEATORIO y ALEATORIO.ENTRE.")
    h = b.hoja("1 Resumen", (26, 16, 16, 16, 18, 18, 24), "Calcula el total de cada día y el resumen de la semana con SUMA, PROMEDIO, MAX, MIN y CONTAR.")
    h.titulo("Ventas de la semana", ["El jueves la tienda cerró: por eso hay texto en lugar de números. Fíjate en cómo lo trata cada función."], 7)
    h.tabla(4, 1, ["Día", "Abarrotes", "Lácteos", "Limpieza", "Total del día", COMP], [])
    for i, x in enumerate([("Lunes", 1250, 640, 310), ("Martes", 980, 720, 150), ("Miércoles", 1430, 590, 275), ("Jueves", "Cerrado", "Cerrado", "Cerrado"),
                           ("Viernes", 1890, 810, 420), ("Sábado", 2340, 1150, 560), ("Domingo", 1610, 930, 205)]):
        r = 5 + i
        h.tabla(r, 1, None, [x], {1: MONEDA, 2: MONEDA, 3: MONEDA})
        h.q(f"E{r}", f"=SUM(B{r}:D{r})", f"F{r}", fmt=MONEDA)
    for i, (t, s, f) in enumerate([("Total vendido en la semana", "=SUM(B5:D11)", MONEDA), ("Promedio diario de Abarrotes", "=AVERAGE(B5:B11)", MONEDA),
                                    ("Venta más alta de Lácteos", "=MAX(C5:C11)", MONEDA), ("Venta más baja de Limpieza", "=MIN(D5:D11)", MONEDA),
                                    ("Días que sí abrió la tienda", "=COUNT(B5:B11)", "0")]):
        r = 14 + i
        h.etiqueta(f"A{r}", t); h.ws.row_dimensions[r].height = 28
        h.q(f"B{r}", s, f"C{r}", fmt=f)

    h = b.hoja("2 Caja", (18, 16, 16, 16, 18, 20, 20, 20), "Calcula la diferencia de caja y después su tamaño sin signo con ABS.")
    h.titulo("¿Cuánto se equivocó la caja?", ["Diferencia = Contado - Esperado. Puede salir negativa. ABS te dice de qué tamaño fue el error, sin importar si sobró o faltó."], 7)
    h.tabla(4, 1, ["Día", "Esperado", "Contado", "Diferencia", "Tamaño del error", COMP + " (diferencia)", COMP + " (ABS)"], [])
    h.ws.row_dimensions[4].height = 30
    for i, x in enumerate([("Lunes", 2200, 2185), ("Martes", 1850, 1870), ("Miércoles", 2295, 2295), ("Viernes", 3120, 3078), ("Sábado", 4050, 4061)]):
        r = 5 + i
        h.tabla(r, 1, None, [x], {1: MONEDA, 2: MONEDA})
        h.q(f"D{r}", f"=C{r}-B{r}", f"F{r}", fmt=MONEDA, texto=False)
        h.q(f"E{r}", f"=ABS(D{r})", f"G{r}", fmt=MONEDA)
    h.etiqueta("A11", "Error total")
    h.q("E11", "=SUM(E5:E9)", "G11", fmt=MONEDA)

    h = b.hoja("3 Redondeo", (44, 14, 18, 18, 24), "Usa REDONDEAR y ENTERO según lo que pida cada situación.")
    h.titulo("Redondear o cortar", ["REDONDEAR(número, decimales) redondea. ENTERO(número) baja al entero de abajo."], 5)
    h.tabla(4, 1, ["Situación", "Número", "Resultado", COMP], [])
    for i, (t, n, s) in enumerate([
        ("Redondea este precio a 2 decimales", 33.33667, "=ROUND(B{0},2)"), ("Redondea este precio a pesos enteros", 148.62, "=ROUND(B{0},0)"),
        ("Redondea estas ventas a la centena más cercana (usa -2)", 8765, "=ROUND(B{0},-2)"),
        ("Tienes estas piezas. ¿Cuántas cajas COMPLETAS de 12 llenas?", 250, "=INT(B{0}/12)"),
        ("Divide esta cuenta entre 3 y redondea a 2 decimales", 1000, "=ROUND(B{0}/3,2)"),
        ("Quita los decimales de este número con ENTERO", 87.99, "=INT(B{0})")]):
        r = 5 + i
        h.tabla(r, 1, None, [[t, n]])
        h.ws[f"A{r}"].alignment = Alignment(wrap_text=True, vertical="center"); h.ws.row_dimensions[r].height = 30
        h.q(f"C{r}", s.format(r), f"D{r}")

    h = b.hoja("4 Azar", (52, 16, 18, 28), "Crea números al azar para juegos y sorteos. Presiona F9 y mira cómo cambian.")
    h.titulo("La suerte en Excel", ["Tus números serán distintos de los de la solución: es normal, son al azar. Se comprueba que estén dentro de los límites."], 4)
    h.tabla(4, 1, ["Situación", "Resultado", COMP], [])
    for i, (t, s, p, f) in enumerate([
        ("Lanza un dado (número del 1 al 6)", "=RANDBETWEEN(1,6)", "AND({0}>=1,{0}<=6,{0}=INT({0}))", "0"),
        ("Elige el boleto ganador entre el 101 y el 110", "=RANDBETWEEN(101,110)", "AND({0}>=101,{0}<=110,{0}=INT({0}))", "0"),
        ("Un número con decimales entre 0 y 1", "=RAND()", "AND({0}>=0,{0}<1)", "0.0000"),
        ("Un número con decimales entre 0 y 100 (multiplica el anterior)", "=RAND()*100", "AND({0}>=0,{0}<100)", "0.00")]):
        r = 5 + i
        h.etiqueta(f"A{r}", t, False); h.ws.row_dimensions[r].height = 28
        h.q(f"B{r}", s, f"C{r}", prueba=p.format(f"B{r}"), fmt=f)
    return b


VENTAS = [("Ana", "Abarrotes", 320), ("Luis", "Lácteos", 185.5), ("Marta", "Limpieza", 95), ("Ana", "Lácteos", 240), ("Pedro", "Abarrotes", 410),
          ("Luis", "Abarrotes", 275), ("Marta", "Abarrotes", 505), ("Ana", "Limpieza", 88), ("Pedro", "Lácteos", 150), ("Luis", "Limpieza", 120.5),
          ("Marta", "Lácteos", 310), ("Ana", "Abarrotes", 460), ("Pedro", "Limpieza", 75), ("Luis", "Abarrotes", 300), ("Marta", "Abarrotes", 285),
          ("Ana", "Lácteos", 199.5), ("Luis", "Lácteos", 230), ("Marta", "Limpieza", 140), ("Pedro", "Abarrotes", 365), ("Ana", "Abarrotes", 520)]


def m8(sol):
    b = Libro("Módulo 8 · Funciones con condición", sol, "CONTAR.SI cuenta, SUMAR.SI suma y PROMEDIO.SI promedia, pero solo lo que cumple tu condición.")
    d = b.hoja("Ventas", (10, 14, 14, 16, 14), "Aquí están los datos (20 ventas). No escribas nada en esta hoja: solo úsala desde las demás.")
    d.titulo("Registro de ventas", ["Rangos que vas a usar: Vendedor C5:C24 · Categoría D5:D24 · Monto E5:E24"], 5)
    d.tabla(4, 1, ["N.º", "Fecha", "Vendedor", "Categoría", "Monto"],
            [(i + 1, date(2026, 3, 2) + timedelta(i), *v) for i, v in enumerate(VENTAS)], {1: FECHA, 4: MONEDA})
    V, C, M = "Ventas!$C$5:$C$24", "Ventas!$D$5:$D$24", "Ventas!$E$5:$E$24"

    h = b.hoja("1 Por vendedor", (18, 14, 16, 16, 20, 20, 20, 40), "Para cada vendedor: número de ventas, total vendido y venta promedio. Escribe una fórmula por columna y arrástrala.")
    h.titulo("¿Cómo le fue a cada quien?", ["Usa la celda con el nombre (A5) como criterio y fija los rangos con $. Así podrás copiar la fórmula hacia abajo."], 7)
    h.tabla(4, 1, ["Vendedor", "N.º de ventas", "Total", "Promedio", COMP + " (ventas)", COMP + " (total)", COMP + " (promedio)"], [])
    h.ws.row_dimensions[4].height = 30
    for i, n in enumerate(("Ana", "Luis", "Marta", "Pedro")):
        r = 5 + i
        h.tabla(r, 1, None, [[n]])
        h.q(f"B{r}", f"=COUNTIF({V},A{r})", f"E{r}", texto=False)
        h.q(f"C{r}", f"=SUMIF({V},A{r},{M})", f"F{r}", fmt=MONEDA, texto=False)
        h.q(f"D{r}", f"=AVERAGEIF({V},A{r},{M})", f"G{r}", fmt=MONEDA, texto=False)
    if sol:
        for r, f in ((11, h.ws["B5"].value), (12, h.ws["C5"].value), (13, h.ws["D5"].value)):
            h.ws[f"A{r}"] = " " + h.ws.cell(4, r - 9).value + ":"; h.ws[f"A{r}"].font = Font(name=F, size=10, bold=True)
            h.ws[f"B{r}"] = " " + espanol(f); h.ws[f"B{r}"].font = Font(name="Courier New", size=10, color="1A56A0")

    h = b.hoja("2 Con límites", (56, 16, 18, 48), "Condiciones con mayor que, menor que y distinto. Los símbolos van entre comillas.")
    h.titulo("Condiciones con números", ['Escribe el criterio entre comillas: ">300". Para usar una celda, une con &: ">"&B4'], 4)
    h.etiqueta("A4", "Límite (cámbialo y observa)"); h.etiqueta("B4", 400, False, MONEDA)
    h.tabla(6, 1, ["Pregunta", "Respuesta", COMP], [])
    for i, (t, s, f) in enumerate([
        ("¿Cuántas ventas fueron mayores que $300?", f'=COUNTIF({M},">300")', "0"), ("¿Cuántas ventas fueron de $300 o más?", f'=COUNTIF({M},">=300")', "0"),
        ("¿Cuánto suman las ventas menores que $150?", f'=SUMIF({M},"<150")', MONEDA), ("¿Cuánto se vendió en total sin contar Limpieza?", f'=SUMIF({C},"<>Limpieza",{M})', MONEDA),
        ("¿Cuál es la venta promedio de Lácteos?", f'=AVERAGEIF({C},"Lácteos",{M})', MONEDA), ("¿Cuántas ventas superan el límite de la celda B4?", f'=COUNTIF({M},">"&B4)', "0"),
        ("¿Cuántas ventas son de categorías que empiezan con L? (usa L*)", f'=COUNTIF({C},"L*")', "0")]):
        r = 7 + i
        h.etiqueta(f"A{r}", t, False)
        h.ws.row_dimensions[r].height = 20
        h.q(f"B{r}", s, f"C{r}", fmt=f)
    return b


def m9(sol):
    b = Libro("Módulo 9 · Manejo de errores", sol, "Los errores no son regaños: son mensajes. Aprende a leerlos y a mostrar algo más amable con SI.ERROR.")
    h = b.hoja("1 Galería", (10, 22, 20, 18, 4, 8, 66), "Haz clic en cada error, mira su fórmula y anota la letra de su causa. Los errores de esta hoja están puestos a propósito.")
    h.titulo("Galería de errores", ["Haz clic en cada celda con error y lee la fórmula en la barra de fórmulas. Elige la causa en la lista de la derecha y anota su letra."], 7)
    h.tabla(4, 1, ["N.º", "Error", "Letra de la causa", COMP], [])
    h.ws.row_dimensions[4].height = 30
    h.tabla(4, 6, ["Letra", "Causa"], [("A", "Se borró una celda que la fórmula necesitaba."), ("B", "Se dividió entre cero o entre una celda vacía."),
                                        ("C", "El nombre de la función está mal escrito."), ("D", "Se intentó hacer una cuenta con texto."),
                                        ("E", "Se buscó algo que no está en la lista.")])
    for i, (e, r_) in enumerate([("=100/0", "B"), ("=SUMAA(1,2)", "C"), ('="diez"*2', "D"), ("=#REF!+5", "A"), ('=MATCH("Té",G5:G9,0)', "E")]):
        r = 5 + i
        h.tabla(r, 1, None, [[i + 1, e]])
        h.ws[f"B{r}"].font = Font(name=F, size=11, bold=True, color="B3261E")
        h.q(f"C{r}", r_, f"D{r}")

    h = b.hoja("2 Precio unitario", (22, 16, 14, 20, 18, 30), "Calcula el precio por pieza. Si no se puede calcular, muestra “Sin dato”.")
    h.titulo("Precio por pieza sin errores feos", ['Algunas filas tienen 0 piezas o texto. Usa =SI.ERROR(cuenta, "Sin dato")'], 6)
    h.tabla(4, 1, ["Producto", "Precio del paquete", "Piezas", "Precio por pieza", COMP], [])
    h.ws.row_dimensions[4].height = 30
    for i, x in enumerate([("Galletas", 48, 12), ("Jugos", 90, 6), ("Vasos", 35, 0), ("Servilletas", 60, 200), ("Velas", 25, "pendiente"), ("Pilas", 80, 4)]):
        r = 5 + i
        h.tabla(r, 1, None, [x], {1: MONEDA})
        h.q(f"D{r}", f'=IFERROR(B{r}/C{r},"Sin dato")', f"E{r}", fmt=MONEDA)

    h = b.hoja("3 Metas", (18, 14, 14, 18, 18, 28), "Calcula el porcentaje de avance. Quien no tiene meta debe verse como 0%.")
    h.titulo("Avance de la meta", ["Avance = Ventas / Meta. Si Meta está vacía, el resultado debe ser 0. Dale formato de porcentaje."], 6)
    h.tabla(4, 1, ["Vendedor", "Ventas", "Meta", "Avance", COMP], [])
    for i, x in enumerate([("Ana", 45000, 50000), ("Luis", 38700, 36000), ("Marta", 52200, 45000), ("Pedro", 29700, None), ("Sofía", 0, 30000)]):
        r = 5 + i
        h.tabla(r, 1, None, [x], {1: MONEDA, 2: MONEDA})
        h.q(f"D{r}", f"=IFERROR(B{r}/C{r},0)", f"E{r}", fmt=PORC)

    h = b.hoja("4 Promedios", (18, 14, 4, 18, 20, 18, 50), "Junta dos funciones: PROMEDIO.SI dentro de SI.ERROR, para quien todavía no tiene ventas.")
    h.titulo("Una función dentro de otra", ['Sofía aún no vende: PROMEDIO.SI da #¡DIV/0!. Envuélvelo con SI.ERROR para que diga “Sin ventas”.'], 7)
    h.tabla(4, 1, ["Vendedor", "Monto"], [(v, m) for v, _, m in VENTAS[:10]], {1: MONEDA})
    h.tabla(4, 4, ["Vendedor", "Venta promedio", COMP], [])
    for i, n in enumerate(("Ana", "Luis", "Marta", "Pedro", "Sofía")):
        r = 5 + i
        h.tabla(r, 4, None, [[n]])
        h.q(f"E{r}", f'=IFERROR(AVERAGEIF($A$5:$A$14,D{r},$B$5:$B$14),"Sin ventas")', f"F{r}", fmt=MONEDA)
    return b


CAFE = [("Julia", "Café americano", "Bebidas", 12, 35), ("Mario", "Sándwich", "Comida", 5, 78), ("Inés", "Pastel de chocolate", "Postres", 4, 65), ("Julia", "Capuchino", "Bebidas", 9, 52),
        ("Mario", "Té verde", "Bebidas", 6, 30), ("Inés", "Ensalada", "Comida", 3, 95), ("Julia", "Galleta", "Postres", 15, 22), ("Mario", "Capuchino", "Bebidas", 11, 52),
        ("Inés", "Café americano", "Bebidas", 14, 35), ("Julia", "Sándwich", "Comida", 7, 78), ("Mario", "Pastel de chocolate", "Postres", 6, 65), ("Inés", "Galleta", "Postres", 10, 22),
        ("Julia", "Ensalada", "Comida", 2, 95), ("Mario", "Café americano", "Bebidas", 18, 35), ("Inés", "Sándwich", "Comida", 8, 78), ("Julia", "Té verde", "Bebidas", 5, 30),
        ("Mario", "Galleta", "Postres", 9, 22), ("Inés", "Capuchino", "Bebidas", 13, 52), ("Julia", "Pastel de chocolate", "Postres", 5, 65), ("Mario", "Ensalada", "Comida", 4, 95)]


def examen(sol):
    b = Libro("Nivel Básico · Examen práctico", sol, "Eres responsable de las cuentas de la cafetería El Buen Día. Sigue las tareas en orden. Total: 100 puntos. En este archivo no hay comprobación automática.", progreso=False)
    b.pasos = [
        ("1. Etiquetas (5)", "Cambia el nombre de Hoja1 a Ventas y el de Hoja2 a Resumen. Pon un color distinto a cada etiqueta."),
        ("2. Presentación (10)", "En la hoja de ventas: combina y centra el título de A1 a H1, con letra grande y relleno. Encabezados (fila 6) en negrita, centrados y con relleno. Bordes en toda la tabla. Que ninguna columna se vea cortada."),
        ("3. Formatos (10)", "Fechas como día/mes/año. Precio, Importe e Impuesto como moneda con 2 decimales. B3 y B4 como porcentaje."),
        ("4. Importe (10)", "En G7:G26 calcula Cantidad por Precio con una sola fórmula copiada."),
        ("5. Impuesto (10)", "En H7:H26 calcula Importe por el impuesto de la celda B3, con referencia absoluta."),
        ("6. Nombre (10)", "Llama Comision a la celda B4. En Resumen, calcula la comisión de cada persona multiplicando su venta por ese nombre."),
        ("7. Estadística (15)", "En Resumen, B4:B8: venta total, venta promedio (redondeada a 2 decimales con REDONDEAR), venta más alta, venta más baja y número de ventas. Usa la columna Importe."),
        ("8. Condiciones (15)", "En Resumen, B12:C14: número de ventas y venta total de cada persona. C19:C21: venta total de cada categoría."),
        ("9. Formato condicional (10)", "En la hoja de ventas, columna Importe: verde para las 3 ventas más altas y rojo para las menores que 200."),
        ("10. Errores (5)", "En Resumen, D19:D21 calcula Venta total / Meta como porcentaje. Si la meta está vacía, debe decir “Sin meta”."),
    ]
    v = b.hoja("Ventas" if sol else "Hoja1", (12,) * 8)
    r = b.hoja("Resumen" if sol else "Hoja2", (24, 16, 16, 16, 16))
    v.tabla(1, 1, ["Cafetería El Buen Día - Ventas de abril"], [], crudo=True)
    v.tabla(3, 1, None, [("Impuesto", 0.16), ("Comisión", 0.03)], crudo=True)
    ini = date(2026, 4, 1)
    v.tabla(6, 1, ["Fecha", "Vendedor", "Producto", "Categoría", "Cantidad", "Precio", "Importe", "Impuesto"],
            [((ini + timedelta(i) - date(1899, 12, 30)).days, *x) for i, x in enumerate(CAFE)], crudo=True)
    r.tabla(1, 1, ["Resumen de abril"], [], crudo=True)
    r.tabla(3, 1, ["Indicador", "Valor"], [["Venta total"], ["Venta promedio"], ["Venta más alta"], ["Venta más baja"], ["Número de ventas"]])
    r.tabla(11, 1, ["Vendedor", "N.º de ventas", "Venta total", "Comisión"], [["Julia"], ["Mario"], ["Inés"]])
    r.tabla(18, 1, ["Categoría", "Meta", "Venta total", "Avance"], [["Bebidas", 4000], ["Comida", 2500], ["Postres", None]], {1: MONEDA})
    for i in range(7, 27):
        v.hueco(f"G{i}", f"=E{i}*F{i}"); v.hueco(f"H{i}", f"=G{i}*$B$3")
    G, P, K = "Ventas!$G$7:$G$26", "Ventas!$B$7:$B$26", "Ventas!$D$7:$D$26"
    for i, f in enumerate((f"=SUM({G})", f"=ROUND(AVERAGE({G}),2)", f"=MAX({G})", f"=MIN({G})", f"=COUNT({G})")):
        r.hueco(f"B{4 + i}", f, MONEDA if sol and i < 4 else None)
    for i in range(12, 15):
        r.hueco(f"B{i}", f"=COUNTIF({P},A{i})")
        r.hueco(f"C{i}", f"=SUMIF({P},A{i},{G})", MONEDA if sol else None)
        r.hueco(f"D{i}", f"=C{i}*Comision", MONEDA if sol else None)
    for i in range(19, 22):
        r.hueco(f"C{i}", f"=SUMIF({K},A{i},{G})", MONEDA if sol else None)
        r.hueco(f"D{i}", f'=IFERROR(C{i}/B{i},"Sin meta")', "0%" if sol else None)
    if not sol:
        return b
    nombre(b, "Comision", "Ventas!$B$4")
    ws = v.ws
    v.anchos(14, 12, 22, 13, 11, 13, 14, 13)
    ws.merge_cells("A1:H1")
    cen = Alignment(horizontal="center", vertical="center")
    ws["A1"].font, ws["A1"].fill, ws["A1"].alignment = Font(name=F, size=16, bold=True, color="FFFFFF"), relleno(VERDE), cen
    ws.row_dimensions[1].height = 30
    ws["B3"].number_format = ws["B4"].number_format = PORC
    for fila in ws["A6:H26"]:
        for c in fila:
            c.border = BORDE
            if c.row == 6:
                c.font, c.fill, c.alignment = Font(name=F, size=10, bold=True), relleno("CFE5D7"), cen
            elif c.column == 1:
                c.number_format = FECHA
            elif c.column >= 6:
                c.number_format = MONEDA
                c.fill = PatternFill()
    ws.conditional_formatting.add("G7:G26", Rule(type="top10", rank=3, dxf=DifferentialStyle(**VERD)))
    ws.conditional_formatting.add("G7:G26", CellIsRule(operator="lessThan", formula=["200"], **ROJO))
    ws.sheet_properties.tabColor, r.ws.sheet_properties.tabColor = "1F6B45", "2B6CB0"
    return b


MODULOS = [(m1, "modulo-01-la-computadora"), (m2, "modulo-02-primeros-pasos-en-excel"), (m3, "modulo-03-formato-de-celdas"),
           (m4, "modulo-04-formatos-de-numero"), (m5, "modulo-05-referencias-y-nombres"), (m6, "modulo-06-formato-condicional"),
           (m7, "modulo-07-funciones-matematicas"), (m8, "modulo-08-funciones-con-condicion"), (m9, "modulo-09-manejo-de-errores")]

if __name__ == "__main__":
    for i, (f, d) in enumerate(MODULOS, 1):
        (RAIZ / d).mkdir(parents=True, exist_ok=True)
        f(False).guardar(RAIZ / d / f"M{i:02}-practica.xlsx")
        f(True).guardar(RAIZ / d / f"M{i:02}-solucion.xlsx")
    for d in ("evaluacion", "instructor"):
        (RAIZ / d).mkdir(exist_ok=True)
    examen(False).guardar(RAIZ / "evaluacion/N1-examen-practica.xlsx")
    examen(True).guardar(RAIZ / "instructor/N1-examen-solucion.xlsx")
