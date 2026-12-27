# Módulo 3. Formato de celdas: que se vea bien

**Tiempo sugerido:** 2.5 horas · **Archivo de práctica:** `M03-practica.xlsx`

**Al terminar podrás:** cambiar letra, color y bordes, acomodar y girar textos, usar estilos y organizar las etiquetas de las hojas.

## 3.1 Vestir los datos

El formato es la **ropa** de la celda. Una persona sigue siendo la misma con traje o con pijama; un número sigue siendo el mismo con fondo azul o sin él. El formato no cambia el dato: ayuda a que otros lo entiendan de un vistazo.

La regla de oro: **primero selecciona, después da la orden.** Excel no adivina a qué celda le quieres cambiar la ropa.

## 3.2 Letra, color y bordes

Todo está en la pestaña **Inicio**, grupo **Fuente**.

| Quiero… | Botón | Atajo |
|---|---|---|
| Negrita | **N** | **Ctrl + N** |
| Cursiva | *K* | **Ctrl + K** |
| Subrayado | S con raya | **Ctrl + S** |
| Letra más grande | A grande con flecha | |
| Color de fondo | Cubeta de pintura | |
| Color de letra | A con una raya de color | |
| Bordes | Cuadrito dividido | |

Las líneas grises de la hoja son una ayuda visual y normalmente **no se imprimen**. Si quieres líneas en el papel, ponlas tú: **Bordes > Todos los bordes**.

**¿Cuántos colores usar?** Dos o tres bastan. Uno para los títulos, uno para lo importante y el resto en blanco.

## 3.3 Acomodar el texto

![Alineación y orientación](../../recursos/imagenes/alineacion.svg)

En **Inicio > Alineación** hay dos filas de botones: una mueve el texto arriba, en medio o abajo; la otra, a la izquierda, al centro o a la derecha.

**Costumbre útil:** textos a la izquierda, números a la derecha y encabezados al centro. Los números alineados a la derecha se comparan mejor.

### Ajustar texto

Si una nota es muy larga, se sale de su celda o se ve cortada. **Ajustar texto** la acomoda en varios renglones dentro de la misma celda, como un párrafo.

Para bajar de renglón donde tú quieras, presiona **Alt + Enter** mientras escribes.

### Girar el texto (orientación)

El botón **Orientación** (letras inclinadas) gira el texto. Sirve para títulos de costado o columnas muy angostas. Para escribir un ángulo exacto, elige **Formato de alineación de celdas**.

### Combinar y centrar

Une varias celdas en una sola y centra el texto. Es ideal para el título de una tabla.

1. Escribe el título en la primera celda, por ejemplo A1.
2. Selecciona desde A1 hasta la última columna, por ejemplo A1:D1.
3. Presiona **Combinar y centrar**.

> **Cuidado.** Si combinas celdas que ya tienen datos, Excel conserva solo el primero y borra los demás. Combina únicamente títulos, nunca los datos de una tabla: después no podrás ordenarlos ni filtrarlos bien.

## 3.4 Tamaño de filas y columnas

- **A mano:** arrastra la línea entre dos letras o entre dos números.
- **Automático:** doble clic en esa línea.
- **Varias iguales:** selecciona varias letras y arrastra una sola línea. Todas toman el mismo ancho.
- **Medida exacta:** clic derecho en la letra > **Ancho de columna**.

## 3.5 Atajos para no repetir trabajo

**Estilos de celda** (Inicio > Estilos): trajes ya combinados. “Título 1”, “Total” o “Buena” cambian letra, color y borde con un solo clic.

**Copiar formato** (la brocha, en Portapapeles): copia la ropa de una celda y se la pone a otra.

1. Haz clic en la celda que ya está bonita.
2. Haz clic en la brocha.
3. Selecciona las celdas que quieres vestir igual.

Con **doble clic** en la brocha puedes pintar varias veces. Termina con **Esc**.

**Borrar solo el formato:** Inicio > Edición > **Borrar > Borrar formatos**. Los datos se quedan. La tecla Supr hace lo contrario: borra los datos y deja el formato.

**Formato de celdas completo:** **Ctrl + 1** abre la ventana con todas las opciones juntas.

## 3.6 Las etiquetas de hoja

Las etiquetas de abajo son los separadores del cuaderno. “Hoja1” no dice nada; “Ventas marzo” lo dice todo.

| Quiero… | Hago… |
|---|---|
| Cambiar el nombre | Doble clic en la etiqueta, escribir y **Enter** |
| Ponerle color | Clic derecho > **Color de pestaña** |
| Agregar una hoja | Clic en el **+** |
| Cambiarla de lugar | Arrastrarla |
| Copiarla | Mantener **Ctrl** y arrastrarla |
| Eliminarla | Clic derecho > **Eliminar** |

**Límites del nombre:** hasta 31 caracteres, sin `\ / ? * : [ ]` y sin repetir.

> **Eliminar una hoja no se puede deshacer** con Ctrl + Z. Si contiene datos, Excel te avisa antes. Lee el aviso con calma.

## Práctica guiada: un cartel de precios

En un libro nuevo:

1. Escribe `Ofertas de la semana` en A1. En la fila 3 escribe `Producto` y `Precio`. Agrega cuatro productos con su precio debajo.
2. Selecciona A1:B1 y presiona **Combinar y centrar**. Tamaño 18, negrita y un fondo oscuro con letra blanca.
3. Selecciona A3:B3: negrita, centrado y un fondo claro.
4. Selecciona toda la tabla y elige **Todos los bordes**.
5. Doble clic entre las letras A y B para ajustar el ancho.
6. Cambia el nombre de la hoja a `Ofertas` y dale color.

## Ejercicios (archivo de práctica)

1. **Hoja1.** Convierte una lista plana en una lista de precios presentable.
2. **Hoja2.** Arma un horario con textos girados.
3. **Hoja3.** Arregla un directorio con notas muy largas.
4. **Etiquetas.** Pon nombre y color a las tres hojas.

Las instrucciones están en la primera hoja del archivo. Aquí no hay comprobación automática: compara con `M03-solucion.xlsx`. Tus colores pueden ser distintos.

### Lista para revisar tu trabajo

- [ ] No hay textos ni números cortados.
- [ ] El título se distingue de los datos.
- [ ] Los encabezados se ven distintos del resto.
- [ ] Usé tres colores o menos.
- [ ] Cada hoja tiene un nombre que explica qué contiene.

## Errores comunes

| Me pasa esto… | Solución |
|---|---|
| Cambié el color y no pasó nada | No habías seleccionado las celdas. Selecciona y repite |
| Combiné celdas y perdí datos | **Ctrl + Z** de inmediato |
| Ajusté el texto, pero se ve cortado | Doble clic en la línea bajo el número de la fila |
| Borré la celda y sigue pintada | Supr solo borra datos. Usa **Borrar formatos** |

## Repasa lo aprendido

1. ¿El formato cambia el valor de la celda?
2. ¿Qué diferencia hay entre Ajustar texto y ensanchar la columna?
3. ¿Qué hace la brocha?
4. ¿Por qué no conviene combinar celdas dentro de una tabla de datos?
5. ¿Cómo cambias el nombre de una hoja?

**Respuestas:** 1. No, solo su aspecto. 2. Ajustar texto usa varios renglones sin cambiar el ancho. 3. Copia el formato de una celda a otra. 4. Porque luego fallan ordenar y filtrar, y se pueden perder datos. 5. Con doble clic en su etiqueta.
