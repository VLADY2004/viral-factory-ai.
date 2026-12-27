"""Crea los PDF del Nivel Básico a partir de los .md.  Uso: python3 pdf.py"""
import re, subprocess, tempfile
from pathlib import Path

AQUI = Path(__file__).resolve().parent
N = AQUI.parent / "nivel-1-basico"
JS = """const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();
await p.goto('file://'+process.argv[2]);await p.pdf({path:process.argv[3],format:'Letter',printBackground:true,outline:true,tagged:true,
displayHeaderFooter:true,headerTemplate:'<span></span>',margin:{top:'20mm',bottom:'20mm',left:'19mm',right:'19mm'},
footerTemplate:'<div style="font:8pt Arial;color:#6b7a72;width:100%;padding:0 19mm;display:flex;justify-content:space-between"><span>'+process.argv[4]+'</span><span class="pageNumber"></span></div>'});await b.close()})()"""


def html(md):
    t = md.read_text()
    t = re.sub(r"\]\((\.\./)+recursos/", f"](file://{AQUI.parent}/recursos/", t)
    h = subprocess.run(["pandoc", "-f", "gfm-tex_math_dollars", "-t", "html5"], input=t, text=True, capture_output=True, check=True).stdout
    h = re.sub(r'(<p><strong>\d+\.</strong>.*?</p>\s*<ul>.*?</ul>)', r'<div class="pregunta">\1</div>', h, flags=re.S)
    # tablas de hasta 7 filas y el repaso final no se parten entre dos páginas
    h = re.sub(r"<table>(.*?)</table>", lambda m: ('<table class="corta">' if m[1].count("<tr") <= 8 else "<table>") + m[1] + "</table>", h, flags=re.S)
    return re.sub(r'(<h2[^>]*>Repasa lo aprendido</h2>.*?<strong>Respuestas:</strong>.*?</p>)', r'<div class="repaso">\1</div>', h, flags=re.S)


def crear(nombre, titulo, sub, nota, mds):
    cuerpo, indice = "", ""
    for i, m in enumerate(mds):
        h = html(m)
        t = re.search(r"<h1.*?>(.*?)</h1>", h, re.S)[1].replace("\n", " ")
        cuerpo += re.sub(r"<h1.*?>", f'<h1 id="s{i}">', h, count=1)
        indice += f'<p><a href="#s{i}">{t}</a><span data-s="s{i}"></span></p>'
    portada = f'<div class="portada"><div class="t">{titulo}</div><div class="s">{sub}</div><div class="n">{nota}</div></div>'
    ind = f'<div class="indice"><p class="h">Contenido</p>{indice}</div>' if len(mds) > 1 else ""
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        (d / "g.js").write_text(JS)
        salida = N / "pdf" / nombre
        salida.parent.mkdir(exist_ok=True)

        def imprimir(ind):
            (d / "x.html").write_text(f'<!doctype html><html lang="es"><meta charset="utf-8"><title>{titulo}: {sub}</title><style>{(AQUI / "estilo.css").read_text()}</style>{portada}{ind}{cuerpo}</html>')
            subprocess.run(["node", d / "g.js", d / "x.html", salida, f"{titulo} · {sub}"], check=True)
        imprimir(ind)
        if ind:     # segunda vuelta: números de página en el índice
            txt = subprocess.run(["pdftotext", "-layout", salida, "-"], capture_output=True, text=True, check=True).stdout.split("\f")
            for i, m in enumerate(mds):
                t = m.read_text().split("\n")[0][2:].strip()
                pag = next(k for k, p in enumerate(txt, 1) if k > 2 and " ".join(p.split()).startswith(t))
                ind = ind.replace(f'<span data-s="s{i}"></span>', f"<span>{pag}</span>")
            imprimir(ind)
    print(salida.name)


if __name__ == "__main__":
    mods = sorted(N.glob("modulo-*/guia.md"))
    crear("Manual-del-alumno-Nivel-Basico.pdf", "Excel desde cero", "Nivel Básico · Manual del alumno",
          "Nueve módulos con dibujos, prácticas guiadas y ejercicios. No necesitas experiencia: solo ganas de practicar.",
          mods + [N / "atajos.md", N / "glosario.md"])
    crear("Evaluacion-Nivel-Basico.pdf", "Excel desde cero", "Nivel Básico · Evaluación", "Examen teórico y examen práctico.", [N / "evaluacion/examen.md"])
    crear("Guia-del-instructor-Nivel-Basico.pdf", "Excel desde cero", "Nivel Básico · Guía del instructor", "Material reservado. Contiene las respuestas del examen.", [N / "instructor/guia-del-instructor.md"])
