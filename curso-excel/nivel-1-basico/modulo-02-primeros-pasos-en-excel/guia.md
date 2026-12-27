# Módulo 2. Primeros pasos en Excel

**Tiempo sugerido:** 3 horas · **Archivo de práctica:** `M02-practica.xlsx`

**Al terminar podrás:** abrir Excel, reconocer su pantalla, moverte por la hoja, escribir y corregir datos, hacer cuentas sencillas y guardar tu trabajo.

## 2.1 ¿Qué es Excel?

Imagina un cuaderno cuadriculado enorme que además **sabe hacer cuentas**. En cada cuadrito escribes una cosa: un nombre, un número o una pregunta como “¿cuánto suman estos?”. Si cambias un número, Excel rehace la cuenta solo.

Sirve para llevar gastos, listas de clientes, inventarios, calificaciones, horarios y mucho más.

### Abrir Excel

1. Presiona la tecla de **Windows** (⊞).
2. Escribe `Excel` y presiona **Enter**.
3. Elige **Libro en blanco**.

Un archivo de Excel se llama **libro**, y cada libro tiene una o más **hojas**, igual que un cuaderno.

> **¿No tienes Excel instalado?** Puedes usar Excel para la web con una cuenta gratuita de Microsoft. Casi todo este nivel funciona ahí, aunque algunos botones cambian de lugar.

## 2.2 Conoce la pantalla

![Partes de la ventana de Excel](../../recursos/imagenes/ventana-excel.svg)

| N.º | Parte | Para qué sirve |
|---|---|---|
| 1 | Barra de título | Muestra el nombre del libro |
| 2 | Pestañas | Agrupan las herramientas: Inicio, Insertar, Fórmulas… |
| 3 | Cinta de opciones | Los botones de la pestaña que elegiste |
| 4 | Cuadro de nombres | Te dice en qué celda estás |
| 5 | Barra de fórmulas | Muestra lo que la celda tiene escrito **de verdad** |
| 6 | Celda activa | El cuadrito elegido, con borde verde |
| 7 | Columnas | Van de arriba abajo y se llaman con letras |
| 8 | Filas | Van de lado a lado y se llaman con números |
| 9 | Etiquetas de hoja | Para cambiar de hoja. El **+** agrega otra |
| 10 | Zoom | Acerca o aleja la vista |

El dibujo es una guía: tu pantalla puede verse un poco distinta según tu versión.

**¿Letra muy pequeña?** Mantén **Ctrl** presionada y gira la ruedita del ratón. Solo cambia lo que tú ves, no el archivo.

## 2.3 Celdas: cada cuadrito tiene dirección

![La celda C3](../../recursos/imagenes/celda-coordenadas.svg)

La columna es la calle y la fila es el número de la casa. La celda **C3** está en la calle C, número 3. Siempre se dice primero la letra.

Un grupo de celdas se llama **rango** y se escribe con dos puntos: **B2:B6** significa “desde B2 hasta B6”.

### Moverte por la hoja

| Quiero… | Presiono… |
|---|---|
| Ir a la celda de abajo | **Enter** |
| Ir a la celda de la derecha | **Tab** |
| Moverme a cualquier lado | Las flechas ← ↑ ↓ → |
| Volver al principio (A1) | **Ctrl + Inicio** |
| Saltar hasta el final de los datos | **Ctrl + flecha** |
| Ir a una celda exacta | Escribir la dirección en el Cuadro de nombres y **Enter** |

### Seleccionar

| Quiero elegir… | Hago… |
|---|---|
| Una celda | Un clic |
| Un rango | Clic en la primera, mantener y arrastrar hasta la última |
| Una columna completa | Clic en su letra |
| Una fila completa | Clic en su número |
| Celdas separadas | Mantener **Ctrl** y hacer clic en cada una |

## 2.4 Escribir, corregir y borrar

- **Escribir:** haz clic en la celda, escribe y presiona **Enter**. Hasta que no presionas Enter, el dato no queda aceptado.
- **Reemplazar todo:** haz clic en la celda y escribe encima.
- **Corregir solo una parte:** doble clic en la celda, o tecla **F2**.
- **Borrar:** haz clic en la celda y presiona **Supr**.
- **Arrepentirte:** **Ctrl + Z** deshace. **Ctrl + Y** rehace.

Fíjate en un detalle: Excel pone los **textos a la izquierda** y los **números a la derecha**. Si un número se te va a la izquierda, seguramente Excel lo entendió como texto.

> **Escribe los números limpios.** Pon `1250.75`, sin el signo $ ni espacios. El aspecto se lo darás después, en el módulo 4.

> **¿Punto o coma?** En México, Perú o Centroamérica los decimales suelen llevar punto: 25.50. En España, Argentina, Chile o Colombia suelen llevar coma: 25,50. Tu Excel sigue la configuración de tu computadora. En este curso usamos el **punto**; si tu computadora usa coma, escribe coma.

### Columnas angostas

Si ves **#####**, no hay ningún error: el número no cabe. Lleva el puntero a la línea entre dos letras de columna y haz **doble clic**. La columna se ajusta sola.

## 2.5 Copiar, cortar y pegar

| Acción | Atajo | Se parece a… |
|---|---|---|
| Copiar | **Ctrl + C** | Sacar una fotocopia |
| Cortar | **Ctrl + X** | Recortar con tijeras |
| Pegar | **Ctrl + V** | Pegar en el nuevo lugar |

Selecciona, copia, haz clic en el destino y pega.

## 2.6 Tus primeras cuentas

Toda cuenta empieza con el signo **=**. Es la forma de decirle a Excel: “calcula esto”.

| Signo | Operación | Ejemplo | Resultado |
|---|---|---|---|
| + | Sumar | `=5+3` | 8 |
| - | Restar | `=5-3` | 2 |
| * | Multiplicar | `=5*3` | 15 |
| / | Dividir | `=6/3` | 2 |
| ^ | Elevar a una potencia | `=5^2` | 25 |

### La gran idea: usa direcciones, no números

Si en B2 está la luz (450) y en B3 el agua (180):

- `=450+180` da 630, pero se queda en 630 para siempre.
- `=B2+B3` da 630 y **se actualiza** si cambias la luz.

**Truco:** no tienes que escribir las direcciones. Escribe `=`, haz clic en B2, escribe `+`, haz clic en B3 y presiona **Enter**.

### Los paréntesis mandan

Excel multiplica y divide **antes** de sumar y restar. Para el promedio de 8 y 10:

- `=8+10/2` da **13**. Primero hizo 10/2 y luego sumó 8.
- `=(8+10)/2` da **9**. Correcto: primero lo que está entre paréntesis.

## 2.7 Autorrelleno: que Excel escriba por ti

![Autorrelleno](../../recursos/imagenes/autorrelleno.svg)

1. Escribe `lunes` en una celda y presiona **Enter**.
2. Vuelve a hacer clic en ella.
3. Apunta al **cuadrito verde** de la esquina inferior derecha. El puntero se vuelve una cruz negra delgada.
4. Arrastra hacia abajo o hacia la derecha.

Con los días, los meses y las fechas basta **una** celda. Con números, escribe **dos** (1 y 2, o 5 y 10) y selecciona las dos, para que Excel descubra el ritmo.

| Forma del puntero | Qué hace si arrastras |
|---|---|
| Cruz blanca gruesa | Selecciona celdas |
| Flecha de cuatro puntas | **Mueve** el contenido |
| Cruz negra delgada | Rellena o copia |

## 2.8 Guardar

1. Presiona **Ctrl + G**.
2. La primera vez, elige el lugar: **Examinar > Documentos > Curso de Excel**.
3. Escribe un nombre claro y presiona **Guardar**.

Después de la primera vez, **Ctrl + G** guarda los cambios sin preguntar. Hazlo cada pocos minutos.

- **Guardar como** (tecla **F12**) crea otra copia con otro nombre. La original queda intacta.
- **Autoguardado**, arriba a la izquierda, guarda solo, pero únicamente si el libro está en OneDrive.

> **Ctrl + G o Ctrl + S.** En Excel en español, guardar es **Ctrl + G**. Si tu Excel está en inglés es **Ctrl + S**. Al final del manual tienes la lista completa.

## Práctica guiada: gastos de la semana

En un libro en blanco:

1. En A1 escribe `Gasto` y en B1 `Monto`.
2. En A2, A3 y A4 escribe `Transporte`, `Comida` y `Teléfono`.
3. En B2, B3 y B4 escribe `120`, `650` y `200`.
4. En A5 escribe `Total`. En B5 escribe `=B2+B3+B4` y presiona **Enter**. Debe dar **970**.
5. Cambia la comida a `700`. El total pasa solo a **1020**. ¡Eso es Excel!
6. Guarda como `Gastos de la semana`.

## Ejercicios (archivo de práctica)

1. **Tesoro.** Encuentra cinco palabras escondidas usando las direcciones.
2. **Compras.** Escribe una lista y calcula cuánto cuesta.
3. **Operaciones.** Resuelve seis cuentas de la vida diaria.
4. **Autorrelleno.** Completa cinco series arrastrando.

## Errores comunes

| Me pasa esto… | Es porque… | Solución |
|---|---|---|
| Se ve `B2+B3` en lugar del resultado | Olvidaste el = | Escribe `=B2+B3` |
| Aparece **#####** | La columna es angosta | Doble clic en la línea entre las letras |
| Escribí 1/2 y salió una fecha | Excel creyó que era 1 de febrero | Escribe `=1/2` o `0.5` |
| Al hacer clic, se añaden celdas a mi fórmula | Sigues dentro de la fórmula | Presiona **Esc** o **Enter** |
| **#¡VALOR!** | Sumaste un texto | Revisa que todas las celdas tengan números |

## Repasa lo aprendido

1. ¿Cómo se llama la celda donde se cruzan la columna D y la fila 7?
2. ¿Con qué signo empieza toda fórmula?
3. ¿Qué significa B2:B10?
4. ¿Cuánto da `=2+3*4`?
5. ¿Para qué sirve la barra de fórmulas?

**Respuestas:** 1. D7. 2. Con =. 3. Todas las celdas desde B2 hasta B10. 4. 14, porque primero multiplica. 5. Para ver lo que la celda tiene escrito de verdad, por ejemplo la fórmula y no solo su resultado.
