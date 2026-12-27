# Módulo 4. Formatos de número: dinero, porcentajes y fechas

**Tiempo sugerido:** 2.5 horas · **Archivo de práctica:** `M04-practica.xlsx`

**Al terminar podrás:** mostrar un número como dinero, porcentaje, fecha u hora, calcular descuentos y escribir códigos que empiezan con cero.

## 4.1 Un número, muchos trajes

![Un número con varios formatos](../../recursos/imagenes/trajes-del-numero.svg)

La celda guarda **un solo número**. El formato decide con qué traje sale a la calle. En la celda ves $0.25, 25% o 1/4, pero por dentro sigue siendo 0.25, y con ese valor hace Excel las cuentas.

Para saber qué guarda la celda de verdad, haz clic en ella y mira la **barra de fórmulas**.

## 4.2 Cómo cambiar el traje

En **Inicio > Número** hay una lista que dice “General”. Ábrela y elige.

| Formato | 1234.5 se ve así | Úsalo para… |
|---|---|---|
| General | 1234.5 | Números sin traje especial |
| Número | 1234.50 | Cantidades y medidas |
| Moneda | $1,234.50 | Precios |
| Contabilidad | `$ 1,234.50`, con los signos en fila | Listas largas de dinero |
| Porcentaje | 123450.00% | Partes de un total |
| Fracción | 1234 1/2 | Recetas y medidas |
| Texto | 1234.5 | Códigos que no se calculan |

Debajo de la lista hay botones rápidos: **$**, **%**, **000** (separa miles) y dos que **aumentan o disminuyen decimales**.

Para elegir otra moneda (€, S/, Bs…), presiona **Ctrl + 1**, entra a **Moneda** y abre la lista **Símbolo**. Ahí también puedes pedir que los negativos salgan en rojo.

> **Quitar decimales no redondea el dato.** Si 25.75 se ve como 26, Excel sigue calculando con 25.75. Para redondear de verdad existe la función REDONDEAR (módulo 7).

## 4.3 Porcentajes

“25 por ciento” quiere decir “25 de cada 100”, o sea 25/100 = **0.25**. Por eso para Excel 25% y 0.25 son lo mismo.

**Consejo para no equivocarte:** escribe el número **con** su signo: `25%`. Excel entiende todo de una vez.

**Si ya tenías escrito 25** y luego aplicas el formato %, verás **2500%**, porque Excel multiplica por 100 para mostrarlo. Escribe `25%` encima y listo.

### El descuento, paso a paso

Una licuadora cuesta 850 y tiene 10% de descuento. Precio en B5, porcentaje en C5:

1. Dinero que te descuentan: `=B5*C5` → 85
2. Lo que pagas: `=B5-D5` → 765

Para **aumentar** un porcentaje (un impuesto, por ejemplo) es lo mismo, pero al final sumas.

## 4.4 Fechas

Excel lleva un calendario por dentro: numera los días. El día 1 fue el 1 de enero de 1900, y el 1 de marzo de 2026 es el día 46,082. Tú ves una fecha; Excel ve un número con traje de fecha.

Gracias a eso puedes hacer cuentas:

| Pregunta | Fórmula |
|---|---|
| ¿Cuántos días hay entre dos fechas? | `=C5-B5` (la más reciente menos la más antigua) |
| ¿Qué fecha será en 30 días? | `=B7+30` |

**Cómo escribirlas:** con diagonales o guiones, por ejemplo `15/03/2026`.

- Excel sigue el orden de tu computadora. En español casi siempre es **día/mes/año**.
- Si la fecha queda pegada a la **izquierda**, Excel no la reconoció. Quizá escribiste un día que no existe o el orden cambiado.
- Atajo para la fecha de hoy: **Ctrl + ;** (en muchos teclados: Ctrl + Mayús + la tecla de la coma).

**Fecha corta** muestra 15/03/2026. **Fecha larga** muestra el día con nombre: domingo, 15 de marzo de 2026.

**Si aparece un número raro como 46082**, es una fecha sin su traje. Aplícale formato de fecha. Al revés: si restaste fechas y salió otra fecha extraña, aplica formato **General**.

## 4.5 Números que son texto

El código postal 06700 no se suma ni se multiplica: es un **nombre hecho de números**. Si lo escribes normal, Excel piensa “los ceros de la izquierda no valen” y guarda 6700.

Dos soluciones:

- **Antes de escribir**, selecciona las celdas y elige el formato **Texto**.
- O empieza con un apóstrofo: `'06700`. El apóstrofo no se ve en la celda.

Úsalo en códigos postales, teléfonos, documentos de identidad y claves de producto. Puede salir un triangulito verde en la esquina: es solo un aviso de que ese número está guardado como texto.

> **Nunca des formato Texto a cantidades que vas a sumar.** Excel dejaría de contarlas en muchas funciones.

## Práctica guiada: recibo sencillo

1. Escribe en A1 `Fecha` y en B1 la fecha de hoy con el atajo **Ctrl + ;**.
2. En A2 `Precio` y en B2 `1200`. Dale formato **Moneda**.
3. En A3 `Descuento` y en B3 `15%`.
4. En A4 `Ahorro` y en B4 `=B2*B3`. Debe dar **180**.
5. En A5 `A pagar` y en B5 `=B2-B4`. Debe dar **1020**.
6. Cambia el descuento a `20%`. Ahora se paga **960**.

## Ejercicios (archivo de práctica)

1. **Trajes.** Aplica ocho formatos distintos.
2. **Fechas.** Calcula plazos y vencimientos.
3. **Descuentos.** Calcula el ahorro y el precio final de cuatro productos.
4. **Códigos.** Escribe códigos sin perder los ceros.

## Errores comunes

| Me pasa esto… | Es porque… | Solución |
|---|---|---|
| Escribí 15, puse % y salió 1500% | 15 son 1500 centésimas | Escribe `15%` |
| Sale 46082 en lugar de la fecha | Falta el formato | Aplica **Fecha corta** |
| Aparece ##### en una fecha | La columna es angosta, o la fecha dio negativa | Ensancha, o revisa el orden de la resta |
| Se borran los ceros del inicio | Excel lo trata como número | Formato **Texto** antes de escribir |

## Repasa lo aprendido

1. ¿Qué número guarda Excel cuando escribes 8%?
2. ¿Por qué se pueden restar dos fechas?
3. Tienes 9.99 y quitas los decimales. ¿Qué se ve y con qué valor calcula Excel?
4. ¿Qué formato usarías para un teléfono?
5. ¿Dónde ves el valor verdadero de una celda?

**Respuestas:** 1. 0.08. 2. Porque por dentro son números de días. 3. Se ve 10, pero calcula con 9.99. 4. Texto. 5. En la barra de fórmulas.
