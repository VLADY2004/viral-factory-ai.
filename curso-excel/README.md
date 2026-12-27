# Curso de Excel desde cero

Curso completo en español para personas sin experiencia en computadoras. Estado: **Nivel Básico terminado, pendiente de revisión**.

## Por dónde empezar

| Quiero… | Abrir |
|---|---|
| Ver el temario de los tres niveles | [plan-general.md](plan-general.md) |
| Leer el curso como lo verá el alumno | [Manual del alumno (PDF)](nivel-1-basico/pdf/Manual-del-alumno-Nivel-Basico.pdf) |
| Dar o calificar el curso | [Guía del instructor (PDF)](nivel-1-basico/pdf/Guia-del-instructor-Nivel-Basico.pdf) |
| Ver el examen | [Evaluación (PDF)](nivel-1-basico/pdf/Evaluacion-Nivel-Basico.pdf) |

## Qué contiene

```
curso-excel/
├── plan-general.md            Temario, método, versiones y convenciones
├── recursos/imagenes/         13 ilustraciones
├── nivel-1-basico/
│   ├── modulo-01 … modulo-09  guia.md + M0X-practica.xlsx + M0X-solucion.xlsx
│   ├── evaluacion/            Examen teórico y archivo del examen práctico
│   ├── instructor/            Respuestas, rúbrica y solución (NO entregar al alumno)
│   ├── pdf/                   Los tres documentos listos para imprimir
│   ├── atajos.md  glosario.md
└── herramientas/              Programas que generan los archivos
```

**Paquete del alumno:** manual, evaluación, carpetas de módulos y `evaluacion/`. **Nunca** incluyas `instructor/` ni la guía del instructor.

## Volver a generar los archivos

Los `.xlsx`, las imágenes y los PDF salen de `herramientas/`. Para cambiar un texto, edita el `.md`; para cambiar un ejercicio, edita `nivel1.py`.

```bash
cd herramientas
python3 nivel1.py        # libros (necesita openpyxl)
python3 imagenes.py      # ilustraciones
python3 pdf.py           # PDF (necesita pandoc y playwright para Node)
python3 verificar.py     # comprueba las soluciones
```

`nivel1.py` escribe fórmulas sin resultados guardados. Excel los calcula al abrir. Antes de `verificar.py`, o para que se vean en una vista previa, abre y guarda los libros con Excel o LibreOffice.
