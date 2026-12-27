"""Comprueba las soluciones contra cálculos independientes hechos en Python.
Requiere libros ya recalculados (abiertos y guardados en Excel o LibreOffice)."""
import sys
from collections import Counter
from openpyxl import load_workbook
from nivel1 import RAIZ, VENTAS, CAFE

fallos = 0
def ok(nombre, a, b):
    global fallos
    bien = abs(a - b) < 0.005 if isinstance(b, (int, float)) and isinstance(a, (int, float)) else a == b
    if not bien:
        fallos += 1
        print("FALLO", nombre, a, "esperado", b)

lib = {p.stem: load_workbook(p, data_only=True) for p in RAIZ.rglob("*.xlsx")}
for n, wb in lib.items():
    pend = Counter(str(c.value) for ws in wb for r in ws for c in r if c.value in ("Pendiente", "✘ Revisa", "Usa una fórmula", "✔ Correcto"))
    esperado = "✔ Correcto" if "solucion" in n else "Pendiente"
    malos = {k: v for k, v in pend.items() if k != esperado}
    ok(n + " comprobaciones", malos, {})
    print(f"{n:22} {dict(pend)}")

w = lib["M06-solucion"]
col = lambda h, c, a, b: [w[h][f"{c}{i}"].value for i in range(a, b)]
e = col("1 Semáforo", "B", 5, 15); s = w["1 Semáforo"]
ok("rojo", s["C16"].value, sum(x < 10 for x in e)); ok("verde", s["C17"].value, sum(x > 50 for x in e))
v = col("2 Los mejores", "B", 5, 15); s = w["2 Los mejores"]
ok("mejor", s["C16"].value, s[f"A{5 + v.index(max(v))}"].value); ok("bajo promedio", s["C17"].value, sum(x < sum(v) / 10 for x in v))
c = Counter(col("3 Repetidos", "A", 5, 15)); s = w["3 Repetidos"]
ok("dup", s["C16"].value, sum(k for k in c.values() if k > 1)); ok("dup personas", s["C17"].value, sum(k > 1 for k in c.values()))
e, m = col("5 Fila completa", "B", 5, 15), col("5 Fila completa", "C", 5, 15)
ok("pedir", w["5 Fila completa"]["C16"].value, sum(a < b for a, b in zip(e, m)))

s = lib["M08-solucion"]["1 Por vendedor"]
for r in range(5, 9):
    x = [m for a, _, m in VENTAS if a == s[f"A{r}"].value]
    for k, val in zip("BCD", (len(x), sum(x), sum(x) / len(x))): ok("M8 " + k, s[f"{k}{r}"].value, val)
s = lib["M08-solucion"]["2 Con límites"]; M = [m for *_, m in VENTAS]; la = [m for _, k, m in VENTAS if k == "Lácteos"]
for r, val in enumerate((sum(x > 300 for x in M), sum(x >= 300 for x in M), sum(x for x in M if x < 150), sum(m for _, k, m in VENTAS if k != "Limpieza"),
                         sum(la) / len(la), sum(x > 400 for x in M), sum(k[0] == "L" for _, k, _ in VENTAS)), 7):
    ok(f"M8 limites {r}", s[f"B{r}"].value, val)

s = lib["N1-examen-solucion"]["Resumen"]; I = [q * p for *_, q, p in CAFE]
for r, val in zip(range(4, 9), (sum(I), round(sum(I) / 20, 2), max(I), min(I), 20)): ok("examen", s[f"B{r}"].value, val)
for r in range(12, 15):
    x = [q * p for a, *_, q, p in CAFE if a == s[f"A{r}"].value]
    for k, val in zip("BCD", (len(x), sum(x), sum(x) * .03)): ok("examen " + k, s[f"{k}{r}"].value, val)
for r in range(19, 22):
    x = sum(q * p for _, _, k, q, p in CAFE if k == s[f"A{r}"].value)
    ok("examen cat", s[f"C{r}"].value, x); ok("avance", s[f"D{r}"].value, x / s[f"B{r}"].value if s[f"B{r}"].value else "Sin meta")
print("examen Resumen:", [[c.value for c in r] for r in s["A4:D21"]])
print("FALLOS:", fallos); sys.exit(bool(fallos))
