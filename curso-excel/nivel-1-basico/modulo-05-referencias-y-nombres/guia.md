# Módulo 5. Referencias: el secreto para copiar fórmulas

**Tiempo sugerido:** 3 horas · **Archivo de práctica:** `M05-practica.xlsx`

**Al terminar podrás:** escribir una fórmula una sola vez y copiarla a cientos de filas, fijar celdas con `$` y poner nombre a los datos importantes.

> **Ve con calma.** Este es el módulo que más dudas despierta y también el que más tiempo te va a ahorrar. Haz cada ejemplo con tus manos.

## 5.1 Dos maneras de dar una dirección

Alguien te pregunta dónde está la farmacia. Puedes contestar:

- **“A dos casas de aquí, a la izquierda.”** Depende de dónde estés parado. Si te mueves, llegas a otro lugar.
- **“En la calle Juárez número 10.”** Es siempre el mismo sitio, estés donde estés.

La primera es una referencia **relativa**. La segunda es una referencia **absoluta**.

![Relativa y absoluta](../../recursos/imagenes/relativa-absoluta.svg)

## 5.2 Referencia relativa: B2

En D2 escribes `=B2*C2`. Para Excel eso significa: “multiplica las dos celdas que están a mi izquierda”. Al copiarla a D3, sigue siendo “las dos de mi izquierda”, que ahora son B3 y C3.

**Cómo copiar una fórmula hacia abajo:**

1. Haz clic en la celda con la fórmula.
2. Apunta al cuadrito verde de la esquina.
3. Arrastra hacia abajo, o haz **doble clic**: Excel baja hasta donde haya datos al lado.

Escribiste una fórmula y obtuviste cien.

## 5.3 Referencia absoluta: `$B$1`

Ahora el impuesto (16%) está en **una sola celda**, B1, y los precios empiezan en A3.

Si escribes `=A3*B1` y arrastras, la segunda fila dirá `=A4*B2`. Pero en B2 no está el impuesto. Resultado: ceros o errores.

Necesitas **clavar** B1. El signo `$` es un clavo: `=A3*$B$1`. Al arrastrar, A3 avanza y `$B$1` no se mueve.

### La tecla F4

Mientras escribes la fórmula, justo después de elegir la celda, presiona **F4**. Cada toque cambia el clavo:

`B1` → `$B$1` → `B$1` → `$B1` → `B1`

En muchas laptops es **Fn + F4**. En Mac, **Cmd + T** o **Fn + F4**. Si no te funciona, escribe los `$` a mano: es igual de correcto.

**¿Por qué no escribir 16% dentro de la fórmula?** Porque el día que cambie tendrías que corregir todas. Con el dato en una celda, cambias uno y se actualiza todo.

## 5.4 Referencia mixta: un solo clavo

![Referencia mixta](../../recursos/imagenes/referencia-mixta.svg)

**El `$` clava lo que tiene a su derecha.**

| Escribes | Qué queda fijo | Qué se mueve |
|---|---|---|
| `B2` | Nada | Columna y fila |
| `$B$2` | Columna y fila | Nada |
| `$B2` | La columna B | La fila |
| `B$2` | La fila 2 | La columna |

El ejemplo clásico es la tabla de multiplicar. Con `=$A2*B$1` puedes copiar a la derecha **y** hacia abajo, y todo queda bien:

- Los números de la izquierda están siempre en la **columna A** → `$A2`
- Los números de arriba están siempre en la **fila 1** → `B$1`

### ¿Cuál uso? Pregúntate esto

1. Al copiar, ¿quiero que cambie? → **sin `$`**
2. ¿Quiero que se quede en una sola celda? → **`$B$1`**
3. ¿Voy a copiar en las dos direcciones? → **mixta**

## 5.5 Nombres de rango

En el teléfono no marcas el número de tu mamá: buscas “Mamá”. En Excel también puedes ponerle nombre a una celda. Compara:

- `=B8*$B$4`
- `=B8*Comision`

La segunda se entiende sola.

### Poner un nombre

1. Selecciona la celda o el rango.
2. Haz clic en el **Cuadro de nombres** (a la izquierda de la barra de fórmulas).
3. Escribe el nombre y presiona **Enter**. Sin Enter no se guarda.

**Reglas:** empieza con letra, sin espacios (usa `Tipo_Cambio`) y que no parezca una celda (`A1` o `MES1` no se aceptan, porque existe la columna MES).

Los nombres quedan **clavados** automáticamente: no necesitan `$`.

**Corregir o borrar un nombre:** pestaña **Fórmulas > Administrador de nombres**.

**Varios de una vez:** selecciona etiquetas y valores juntos y elige **Fórmulas > Crear desde la selección**.

## Práctica guiada: comisión de ventas

1. En A1 escribe `Comisión` y en B1 `5%`.
2. En la fila 3 escribe `Vendedor`, `Ventas` y `Comisión $`. Debajo, tres personas con ventas de `1000`, `2000` y `3000`.
3. En C4 escribe `=B4*B1` y arrastra a C6. Mira los resultados malos: haz doble clic en C5 y descubre por qué.
4. Corrige C4: `=B4*$B$1`. Arrastra de nuevo. Salen **50, 100 y 150**.
5. Cambia B1 a `10%`. Todo se duplica.
6. Ponle a B1 el nombre `Comision` y escribe en C4 `=B4*Comision`. Da el mismo resultado.

**Truco para revisar:** haz doble clic en una fórmula. Excel pinta de colores las celdas que usa. Con **Ctrl + `** se ven todas las fórmulas de la hoja; repite para regresar. También está en **Fórmulas > Mostrar fórmulas**.

## Ejercicios (archivo de práctica)

1. **Relativas.** Importe de seis productos con una fórmula.
2. **Absolutas.** Impuesto y total desde una sola celda.
3. **Mixtas.** Cien resultados con una sola fórmula.
4. **Nombres.** Comisión y cambio de moneda con nombres.

Cuando termines el 2, cambia el impuesto. Si todo se recalcula y sigue en ✔, lo hiciste perfecto.

## Errores comunes

| Me pasa esto… | Es porque… | Solución |
|---|---|---|
| La primera fila está bien y las demás dan 0 | Faltó clavar una celda | Agrega `$` y vuelve a arrastrar |
| Todas las filas dan el mismo resultado | Clavaste de más | Quita los `$` de la celda que debe avanzar |
| **#¿NOMBRE?** al usar un nombre | No existe o está mal escrito | Revisa el Administrador de nombres |
| F4 cambia el volumen o el brillo | Tu laptop usa esa tecla para otra cosa | **Fn + F4** |

## Repasa lo aprendido

1. En D5 está `=B5*C5`. Si la copias a D6, ¿qué dirá?
2. En C3 está `=A3*$B$1`. Si la copias a C4, ¿qué dirá?
3. ¿Qué queda fijo en `B$4`?
4. ¿Qué tecla pone los `$`?
5. ¿Es válido el nombre `Tipo Cambio`?

**Respuestas:** 1. `=B6*C6`. 2. `=A4*$B$1`. 3. La fila 4. 4. F4. 5. No, porque tiene un espacio. Usa `Tipo_Cambio`.
