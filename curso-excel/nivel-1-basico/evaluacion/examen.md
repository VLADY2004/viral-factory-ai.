# Evaluación del Nivel Básico

**Nombre:** ______________________________ **Fecha:** ________________

La evaluación tiene dos partes. Para aprobar necesitas **70 puntos** en la calificación final.

| Parte | Valor en la calificación final | Tiempo sugerido |
|---|---|---|
| 1. Examen teórico: 20 preguntas de 5 puntos | 40% | 40 minutos |
| 2. Examen práctico: 10 tareas en Excel | 60% | 80 minutos |

## Parte 1. Examen teórico

Elige una sola respuesta.

**1.** ¿Qué es un archivo?

- a) Un programa para hacer cuentas
- b) Algo que creaste y guardaste
- c) Un botón de la pantalla

**2.** Minimizas la ventana de Excel. ¿Qué pasa?

- a) Se cierra y pierdes todo
- b) Se guarda y se cierra
- c) Se esconde, pero sigue abierta

**3.** La celda donde se cruzan la columna E y la fila 12 se llama:

- a) 12E
- b) E12
- c) E:12

**4.** Toda fórmula empieza con:

- a) =
- b) $
- c) #

**5.** ¿Cuánto da `=10+2*5`?

- a) 60
- b) 20
- c) 17

**6.** Una celda muestra #####. ¿Qué haces?

- a) Borrar la fórmula
- b) Escribir el número otra vez
- c) Ensanchar la columna

**7.** Quieres copiar la apariencia de una celda, pero no su contenido. Usas:

- a) Copiar formato (la brocha)
- b) Combinar y centrar
- c) La tecla Supr

**8.** ¿Qué hace Ajustar texto?

- a) Hace más pequeña la letra
- b) Acomoda el texto en varios renglones dentro de la celda
- c) Borra lo que no cabe

**9.** Escribes 8% en una celda. ¿Qué valor guarda Excel?

- a) 8
- b) 0.8
- c) 0.08

**10.** Debes escribir el código postal 06700 sin perder el cero. ¿Qué formato eliges antes de escribir?

- a) Moneda
- b) Texto
- c) Número

**11.** En D2 está `=B2*C2`. La copias a D3. ¿Qué dirá D3?

- a) `=B3*C3`
- b) `=B2*C2`
- c) `=C2*D2`

**12.** El impuesto está solo en B1 y vas a arrastrar la fórmula hacia abajo. ¿Cuál es correcta?

- a) `=A3*B1`
- b) `=$A$3*B1`
- c) `=A3*$B$1`

**13.** ¿Qué queda fijo en `$C5`?

- a) La columna C
- b) La fila 5
- c) Las dos

**14.** ¿Cuál es un nombre de rango válido?

- a) `Tipo Cambio`
- b) `Tipo_Cambio`
- c) `A1`

**15.** Con la regla “Es menor que 10” en rojo, ¿qué pasa con una celda que vale 10?

- a) Se pinta de rojo
- b) No se pinta
- c) Marca error

**16.** Las celdas A1, A2 y A3 contienen 10, nada y 20. ¿Cuánto da `=PROMEDIO(A1:A3)`?

- a) 10
- b) 15
- c) 30

**17.** ¿Cuánto da `=ENTERO(8.9)`?

- a) 9
- b) 8
- c) 8.9

**18.** ¿Qué fórmula suma los montos (columna B) de las ventas de Luis (columna A)?

- a) `=SUMAR.SI(A2:A20,"Luis",B2:B20)`
- b) `=SUMAR.SI(B2:B20,"Luis",A2:A20)`
- c) `=CONTAR.SI(A2:A20,"Luis")`

**19.** ¿Cómo cuentas los montos mayores que 500?

- a) `=CONTAR.SI(B2:B20,>500)`
- b) `=CONTAR.SI(B2:B20,"mayor 500")`
- c) `=CONTAR.SI(B2:B20,">500")`

**20.** B5 vale 40 y C5 vale 0. ¿Qué muestra `=SI.ERROR(B5/C5,"Sin dato")`?

- a) #¡DIV/0!
- b) Sin dato
- c) 40

## Parte 2. Examen práctico

**Archivo:** `N1-examen-practica.xlsx`

Llevas las cuentas de la cafetería **El Buen Día**. Tienes las ventas de abril sin ningún formato y debes entregar un resumen que el dueño pueda leer. Puedes consultar tus guías y tu hoja de atajos.

1. **Etiquetas (5 puntos).** Cambia `Hoja1` por `Ventas` y `Hoja2` por `Resumen`. Pon un color a cada una.
2. **Presentación (10).** En Ventas, combina y centra el título de A1 a H1, con letra grande y relleno. Encabezados en negrita, centrados y con relleno. Bordes en toda la tabla. Ninguna columna cortada.
3. **Formatos (10).** Fechas como día/mes/año. Precio, Importe e Impuesto como moneda con 2 decimales. B3 y B4 como porcentaje.
4. **Importe (10).** En G7:G26, Cantidad por Precio.
5. **Impuesto (10).** En H7:H26, Importe por el impuesto de B3, con referencia absoluta.
6. **Nombre (10).** Llama `Comision` a la celda B4. En Resumen, D12:D14, multiplica la venta total de cada persona por ese nombre.
7. **Estadística (15).** En Resumen, B4:B8: venta total, promedio redondeado a 2 decimales con REDONDEAR, venta más alta, venta más baja y número de ventas. Usa la columna Importe.
8. **Condiciones (15).** En Resumen: número de ventas y venta total por persona (B12:C14) y venta total por categoría (C19:C21).
9. **Formato condicional (10).** En la columna Importe: verde para las 3 ventas más altas y rojo para las menores que 200.
10. **Errores (5).** En D19:D21, Venta total entre Meta, como porcentaje. Si la meta está vacía, debe decir `Sin meta`.

**Al terminar:** guarda el archivo con tu nombre, por ejemplo `Examen - Carmen Ruiz`.

**Antes de entregar, revisa:** la suma de las ventas por persona, la suma de las ventas por categoría y la venta total deben ser el **mismo número**.
