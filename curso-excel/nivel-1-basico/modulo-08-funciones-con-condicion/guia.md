# Módulo 8. Contar, sumar y promediar con condición

**Tiempo sugerido:** 2.5 horas · **Archivo de práctica:** `M08-practica.xlsx`

**Al terminar podrás:** responder preguntas como “¿cuánto vendió Ana?” o “¿cuántas ventas pasaron de 300?” sin buscar una por una.

## 8.1 Un ayudante que separa antes de contar

Tienes una bolsa con monedas mezcladas. SUMA cuenta **todo** el dinero. Pero si preguntas “¿cuánto tengo solo en monedas de 10?”, primero hay que **separar** y después sumar. Eso hacen las funciones que terminan en **.SI**: revisan una lista, eligen lo que cumple y trabajan solo con eso.

| Función | Pregunta |
|---|---|
| **CONTAR.SI** | ¿**Cuántos** cumplen? |
| **SUMAR.SI** | ¿**Cuánto suman** los que cumplen? |
| **PROMEDIO.SI** | ¿Cuál es el **promedio** de los que cumplen? |

El punto forma parte del nombre: se escribe pegado, sin espacios.

## 8.2 CONTAR.SI: dos ingredientes

`=CONTAR.SI(dónde busco, qué busco)`

¿Cuántas ventas hizo Ana, si los nombres están en A2:A6?

`=CONTAR.SI(A2:A6,"Ana")`

Los textos van entre **comillas**. No distingue mayúsculas: “ana” y “Ana” son iguales. Pero “Ana ” con un espacio al final **no** es igual que “Ana”.

## 8.3 SUMAR.SI: tres ingredientes

![SUMAR.SI](../../recursos/imagenes/sumar-si.svg)

`=SUMAR.SI(dónde busco, qué busco, qué sumo)`

`=SUMAR.SI(A2:A6,"Ana",B2:B6)`

Léela en voz alta: “En la lista de nombres busca a Ana y, en esas filas, suma los montos”.

**Los dos rangos deben ser del mismo tamaño** y empezar en la misma fila. Si uno es A2:A6, el otro es B2:B6.

## 8.4 PROMEDIO.SI: igual que SUMAR.SI

`=PROMEDIO.SI(A2:A6,"Ana",B2:B6)`

Mismos ingredientes, mismo orden. Si nadie cumple la condición, aparece **#¡DIV/0!**, porque no hay nada que promediar. En el módulo 9 aprenderás a mostrar un mensaje amable.

## 8.5 Condiciones con números

| Quiero… | Escribo | Ejemplo |
|---|---|---|
| Mayor que 300 | `">300"` | `=CONTAR.SI(B2:B6,">300")` |
| Menor que 300 | `"<300"` | |
| 300 o más | `">=300"` | |
| 300 o menos | `"<=300"` | |
| Distinto de | `"<>Limpieza"` | `=SUMAR.SI(C2:C6,"<>Limpieza",B2:B6)` |
| Exactamente 300 | `300` | |
| Que empiece con L | `"L*"` | `=CONTAR.SI(C2:C6,"L*")` |

El símbolo y el número van **juntos dentro de las comillas**. El asterisco `*` significa “lo que sea que siga”.

**Un atajo:** si la condición y la suma usan la misma columna, basta con dos ingredientes. `=SUMAR.SI(B2:B6,">300")` suma los montos mayores que 300.

## 8.6 La condición en una celda

Escribir “Ana”, “Luis” y “Marta” dentro de cada fórmula cansa. Mejor apunta a la celda que tiene el nombre:

`=SUMAR.SI($A$2:$A$6,D2,$B$2:$B$6)`

- **D2** no lleva `$`: al arrastrar pasa a D3, D4…
- **Los rangos sí llevan `$`**: la lista no se mueve.

Así escribes una fórmula y sirve para todas las personas.

**Con símbolos**, une las dos partes con **&**, que funciona como pegamento: `">"&F1` significa “mayor que lo que diga F1”.

`=CONTAR.SI(B2:B6,">"&F1)`

Si escribes `">F1"`, Excel busca el texto “F1”, no el valor de la celda.

## 8.7 Datos en otra hoja

La dirección lleva delante el nombre de la hoja y un signo **!**, como poner la ciudad antes de la calle: `Ventas!C5:C24`.

No lo escribas: cuando te toque poner el rango, haz clic en la etiqueta de la otra hoja, selecciona las celdas, presiona **F4** para clavarlas y sigue escribiendo. Si después necesitas una celda de tu propia hoja, como A5, escribe su dirección con el teclado. Al terminar, presiona **Enter** y Excel te regresa solo a tu hoja.

## Práctica guiada: gastos por tipo

1. Escribe esta tabla desde A1:

| Tipo | Monto |
|---|---|
| Comida | 200 |
| Casa | 500 |
| Comida | 150 |
| Transporte | 80 |
| Comida | 250 |

2. En D2 escribe `Comida`.
3. En E2: `=CONTAR.SI($A$2:$A$6,D2)` → **3**
4. En F2: `=SUMAR.SI($A$2:$A$6,D2,$B$2:$B$6)` → **600**
5. En G2: `=PROMEDIO.SI($A$2:$A$6,D2,$B$2:$B$6)` → **200**
6. Escribe `Casa` en D3 y arrastra las tres fórmulas hacia abajo.

## Ejercicios (archivo de práctica)

La hoja **Ventas** tiene 20 registros. Úsala desde las otras hojas.

1. **Por vendedor.** Número de ventas, total y promedio de cada persona.
2. **Con límites.** Siete preguntas con condiciones.

**Comprueba tú:** la suma de los totales de las cuatro personas debe ser igual a la SUMA de toda la columna de montos. Si no coincide, algún rango quedó corto.

## Errores comunes

| Me pasa esto… | Es porque… | Solución |
|---|---|---|
| Da 0 y sí hay datos | Espacios de más o el nombre no es idéntico | Revisa cómo está escrito en la lista |
| La primera fila está bien y las demás no | Faltan `$` en los rangos | `$A$2:$A$6` |
| El total sale raro | Los rangos no tienen el mismo tamaño | Que empiecen y terminen en las mismas filas |
| Excel no acepta la fórmula | Falta una comilla | `">300"`, abre y cierra |

## Repasa lo aprendido

1. ¿Qué función responde “¿cuántos clientes son de Quito?”
2. ¿Por qué SUMAR.SI tiene tres ingredientes?
3. ¿Cómo escribes “menor o igual que 50”?
4. ¿Qué significa `"P*"`?
5. ¿Qué está mal en `=CONTAR.SI(B2:B9,>100)`?

**Respuestas:** 1. CONTAR.SI. 2. Porque busca en una columna y suma otra. 3. `"<=50"`. 4. Todo lo que empieza con P. 5. Faltan las comillas: `">100"`.
