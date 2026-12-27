# Módulo 6. Formato condicional: celdas que avisan

**Tiempo sugerido:** 2 horas · **Archivo de práctica:** `M06-practica.xlsx`

**Al terminar podrás:** hacer que las celdas cambien de color solas según su valor y encontrar de un vistazo lo urgente, lo mejor y lo repetido.

## 6.1 Un semáforo en tu hoja

El semáforo cambia de color según una regla, sin que nadie lo pinte. El **formato condicional** hace lo mismo: tú pones la regla (“si hay menos de 10 piezas, ponte rojo”) y Excel vigila.

![Formato condicional](../../recursos/imagenes/formato-condicional.svg)

La diferencia con el formato normal: si pintas una celda a mano y el número cambia, el color se queda y te engaña. Con formato condicional, el color **siempre dice la verdad**.

Todo está en **Inicio > Formato condicional**.

## 6.2 Reglas para resaltar celdas

1. Selecciona **solo los números**, sin el encabezado.
2. Ve a **Formato condicional > Reglas para resaltar celdas > Es menor que**.
3. Escribe `10`.
4. Elige un color, por ejemplo “Relleno rojo claro con texto rojo oscuro”, y presiona **Aceptar**.

| Regla | Ejemplo |
|---|---|
| Es mayor que / Es menor que | Existencias menores que 10 |
| Entre | Edades entre 18 y 30 |
| Es igual a | Pedidos que dicen “Cancelado” |
| Texto que contiene | Correos que contienen “gmail” |
| Una fecha | Pagos de la semana próxima |
| Duplicar valores | Clientes repetidos |

> **“Menor que 10” no incluye al 10.** Si quieres incluirlo, usa **Entre 0 y 10**, o **Más reglas** y elige “menor o igual que”.

## 6.3 Los mejores y los peores

En **Reglas superiores e inferiores** no tienes que escribir ningún límite: Excel lo busca.

- **10 superiores:** los valores más altos. El 10 se puede cambiar por 3.
- **10 inferiores:** los más bajos.
- **Por encima del promedio** y **Por debajo del promedio**.

## 6.4 Dibujos dentro de la celda

| Tipo | Qué muestra | Bueno para |
|---|---|---|
| Barras de datos | Una barra más larga cuanto mayor es el número | Comparar ventas |
| Escalas de color | Un degradado, como un mapa del clima | Ver zonas altas y bajas |
| Conjuntos de iconos | Flechas, semáforos o estrellas | Mostrar cómo va algo |

Usa **uno** por columna. Si todo brilla, nada destaca.

Por defecto, los semáforos dividen el camino entre el valor menor y el mayor en tres partes. El verde significa “entre los altos de esta lista”, no necesariamente “bueno”.

## 6.5 Pintar la fila completa con una fórmula

A veces quieres comparar **dos columnas** y pintar toda la fila. Por ejemplo: productos con menos existencias (columna B) que su mínimo (columna C).

1. Selecciona toda la tabla sin encabezados, por ejemplo A5:C14.
2. **Formato condicional > Nueva regla**.
3. Elige **Utilice una fórmula que determine las celdas para aplicar formato**.
4. Escribe `=$B5<$C5`
5. Presiona **Formato**, elige un relleno y **Aceptar** dos veces.

**¿Por qué los `$`?** Recuerda el módulo 5: `$B` clava la columna para que todas las celdas de la fila miren a B. El 5 queda libre para que cada fila se revise a sí misma.

**La fila de la fórmula debe ser la primera fila que seleccionaste.** Si seleccionaste desde la 5, escribe 5.

## 6.6 Ver, cambiar y borrar reglas

- **Administrar reglas:** muestra la lista. En “Mostrar reglas de formato para”, elige **Esta hoja** para verlas todas.
- **Orden:** si dos reglas chocan, gana la de arriba. Cámbialo con las flechas.
- **Borrar reglas:** de las celdas elegidas o de toda la hoja.

Si te equivocaste, no agregues otra regla encima: edita o borra la anterior.

## Práctica guiada: vigila tus gastos

1. Escribe una lista de cinco gastos con montos entre 50 y 900.
2. Selecciona los montos y crea la regla **Es mayor que 500** en rojo.
3. Cambia un gasto de 100 a 800. ¿Se pintó solo?
4. Agrega **Barras de datos** al mismo rango.
5. Abre **Administrar reglas** y elimina las barras.

## Ejercicios (archivo de práctica)

1. **Semáforo.** Existencias bajas y altas.
2. **Los mejores.** Tres mejores ventas y las que están bajo el promedio.
3. **Repetidos.** Clientes duplicados en una rifa.
4. **Dibujos.** Barras, escala de color e iconos.
5. **Fila completa.** Lista de productos por pedir.

En cuatro hojas hay preguntas para contestar mirando los colores. Si tu respuesta sale ✔, tu regla es correcta.

## Errores comunes

| Me pasa esto… | Solución |
|---|---|
| El encabezado también se pintó | Excel considera que un texto es mayor que cualquier número. Selecciona solo los números |
| Se pinta la fila equivocada | La fila de la fórmula no es la primera de tu selección |
| Solo se pinta una columna, no la fila | Seleccionaste una sola columna, o faltó el `$` antes de la letra |
| Los colores no se quitan con Color de relleno | Vienen de una regla: usa **Borrar reglas** |

## Repasa lo aprendido

1. ¿Qué ventaja tiene sobre pintar a mano?
2. La regla “mayor que 50”, ¿pinta al 50?
3. ¿Qué regla usarías para encontrar correos repetidos?
4. En `=$B5<$C5`, ¿para qué es el `$`?
5. ¿Dónde ves todas las reglas de la hoja?

**Respuestas:** 1. El color se actualiza solo. 2. No, solo a los números más grandes que 50. 3. Duplicar valores. 4. Para que toda la fila compare siempre las columnas B y C. 5. En Administrar reglas > Esta hoja.
