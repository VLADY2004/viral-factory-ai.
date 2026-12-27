# Módulo 7. Funciones matemáticas y estadísticas

**Tiempo sugerido:** 3 horas · **Archivo de práctica:** `M07-practica.xlsx`

**Al terminar podrás:** sumar listas enteras, sacar promedios, encontrar el mayor y el menor, contar, redondear y crear números al azar.

## 7.1 Qué es una función

Una función es como un **electrodoméstico**. A la licuadora le pones fruta y te da jugo; no necesitas saber cómo funciona el motor. A SUMA le pones números y te da el total.

![Partes de una función](../../recursos/imagenes/anatomia-funcion.svg)

Lo que va entre paréntesis son los **ingredientes**. Su nombre técnico es *argumentos*. Si hay varios, se separan con un signo.

> **¿Coma o punto y coma?** En este curso separamos los ingredientes con **coma**: `=REDONDEAR(B5,2)`. Si tu Excel usa la coma para los decimales (25,50), seguramente te pedirá **punto y coma**: `=REDONDEAR(B5;2)`. Escribe `=REDONDEAR(` y mira la ayuda amarilla que aparece debajo: ahí está el signo que usa tu Excel. Los archivos del curso se adaptan solos.

### Tres formas de escribir una función

1. **Escribirla.** Al teclear `=SU` aparece una lista. Baja con las flechas y acepta con **Tab**.
2. **Botón fx,** junto a la barra de fórmulas. Te guía casilla por casilla.
3. **Autosuma (Σ),** en Inicio. Haz clic debajo de una columna de números, presiona Σ y luego Enter. En la flechita de al lado están Promedio, Contar, Máx y Mín.

Puedes escribir en minúsculas: Excel las convierte solo.

## 7.2 Las cinco esenciales

Con las ventas de la semana en B2:B8:

| Función | Qué responde | Ejemplo |
|---|---|---|
| **SUMA** | ¿Cuánto es en total? | `=SUMA(B2:B8)` |
| **PROMEDIO** | Si todos los días fueran iguales, ¿cuánto sería? | `=PROMEDIO(B2:B8)` |
| **MAX** | ¿Cuál es el más alto? | `=MAX(B2:B8)` |
| **MIN** | ¿Cuál es el más bajo? | `=MIN(B2:B8)` |
| **CONTAR** | ¿Cuántas celdas tienen números? | `=CONTAR(B2:B8)` |

**¿Por qué SUMA y no `+`?** Escribir `=B2+B3+B4+B5+B6+B7+B8` cansa. Además, SUMA ignora los textos, mientras que `+` da error si encuentra uno.

Puedes sumar varios grupos: `=SUMA(B2:B8,D2:D8)`.

### La diferencia entre vacío y cero

PROMEDIO **no cuenta** las celdas vacías ni los textos, pero **sí cuenta los ceros**.

- Notas 10, 8 y una celda vacía → promedio **9**
- Notas 10, 8 y un 0 → promedio **6**

Un cero dice “hubo venta y fue de cero”. Un vacío dice “no hay dato”. No son lo mismo: piensa cuál corresponde.

**CONTAR** solo cuenta números. Para contar cualquier celda que no esté vacía, incluso nombres, existe **CONTARA**.

## 7.3 ABS: el tamaño sin importar el signo

La caja debía tener 200 y tiene 185: diferencia **-15**. Otro día tiene 20 de más: **+20**. ¿Cuánto se equivocó en total? Si sumas -15 + 20 parece que solo fueron 5.

**ABS** quita el signo menos, como medir una distancia: caminar 15 metros hacia atrás también son 15 metros.

- `=ABS(-15)` → 15
- `=ABS(20)` → 20
- El error total fue 35, no 5.

## 7.4 REDONDEAR y ENTERO

**REDONDEAR(número, decimales)** redondea de verdad, no solo la apariencia.

| Fórmula | Resultado | Explicación |
|---|---|---|
| `=REDONDEAR(33.3367,2)` | 33.34 | Dos decimales, para dinero |
| `=REDONDEAR(148.62,0)` | 149 | Sin decimales |
| `=REDONDEAR(8765,-2)` | 8800 | A la centena más cercana |

**ENTERO(número)** quita los decimales bajando al entero de abajo. Sirve para “cuántos completos”: 250 piezas en cajas de 12 dan 20.83, pero **llenas** solo hay 20.

- `=ENTERO(250/12)` → 20
- `=ENTERO(9.99)` → 9. No redondea: corta.

> **Con negativos, ENTERO baja.** `=ENTERO(-2.5)` da **-3**, porque -3 está por debajo de -2.5. Piensa en un elevador que siempre baja al piso de abajo.

## 7.5 Números al azar

**ALEATORIO.ENTRE(menor, mayor)** es un dado del tamaño que quieras. Incluye los dos límites.

- Un dado: `=ALEATORIO.ENTRE(1,6)`
- Un sorteo entre 50 boletos: `=ALEATORIO.ENTRE(1,50)`

**ALEATORIO()** da un decimal entre 0 y 1. No lleva nada dentro, pero **los paréntesis son obligatorios**. Para llegar hasta 100: `=ALEATORIO()*100`.

**Cambian solos** cada vez que escribes algo en el libro o presionas **F9**. Para congelar al ganador:

1. Copia la celda con **Ctrl + C**.
2. Clic derecho en la misma celda > **Pegado especial > Valores**.

## 7.6 Funciones dentro de funciones

El resultado de una función puede ser el ingrediente de otra. Excel resuelve primero lo de adentro:

`=REDONDEAR(PROMEDIO(B2:B8),2)`

Primero saca el promedio y después lo redondea a dos decimales. Cada paréntesis que abres, lo cierras.

## Práctica guiada: calificaciones

1. En A1 escribe `Nota` y debajo, en A2:A6: `8`, `9.5`, `7`, `10` y `6`.
2. En C1 `=SUMA(A2:A6)` → **40.5**
3. En C2 `=PROMEDIO(A2:A6)` → **8.1**
4. En C3 `=MAX(A2:A6)` → **10**, y en C4 `=MIN(A2:A6)` → **6**
5. En C5 `=CONTAR(A2:A6)` → **5**
6. Borra el 7 con **Supr**. CONTAR baja a **4** y el promedio pasa a **8.375**. En C6 redondéalo: `=REDONDEAR(PROMEDIO(A2:A6),1)` → **8.4**

**Dato útil:** selecciona varias celdas con números y mira abajo, en la barra de estado. Excel te muestra promedio, recuento y suma sin escribir nada.

## Ejercicios (archivo de práctica)

1. **Resumen.** Ventas de una semana con un día cerrado.
2. **Caja.** Diferencias y tamaño del error.
3. **Redondeo.** Seis situaciones reales.
4. **Azar.** Dado, rifa y decimales.

## Errores comunes

| Me pasa esto… | Es porque… | Solución |
|---|---|---|
| **#¿NOMBRE?** | La función está mal escrita | Elígela de la lista que aparece al escribir |
| “Referencia circular” | La fórmula se incluye a sí misma | Quita del rango la celda del resultado |
| “Ha escrito muy pocos argumentos” | Falta un ingrediente, como los decimales | Completa lo que pide la ayuda |
| La suma no incluye la última fila | El rango se quedó corto | Doble clic y estira el marco de color |
| La suma da 0 | Los números están guardados como texto | Clic en el triángulo verde > **Convertir en número** |

## Repasa lo aprendido

1. ¿Qué diferencia hay entre CONTAR y CONTARA?
2. ¿Cuánto da `=ABS(-8)+ABS(3)`?
3. ¿Cuánto da `=ENTERO(7.95)`? ¿Y `=REDONDEAR(7.95,0)`?
4. ¿El promedio de 6, vacío y 10 es 8 o 5.33?
5. ¿Qué fórmula elige un número entre 1 y 20?

**Respuestas:** 1. CONTAR cuenta números; CONTARA, cualquier celda no vacía. 2. 11. 3. 7 y 8. 4. 8, porque no cuenta la vacía. 5. `=ALEATORIO.ENTRE(1,20)`.
