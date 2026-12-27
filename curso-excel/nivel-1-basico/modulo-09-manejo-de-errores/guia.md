# Módulo 9. Los errores hablan: SI.ERROR

**Tiempo sugerido:** 1.5 horas · **Archivo de práctica:** `M09-practica.xlsx`

**Al terminar podrás:** entender qué te dice cada error, corregirlo y mostrar un mensaje amable cuando el error es normal.

## 9.1 El tablero del auto

Cuando se enciende la luz de la gasolina, el auto no está enojado: te avisa. Los errores de Excel son iguales. Empiezan con **#** y cada uno tiene su significado.

| Error | Qué te dice | Qué revisar |
|---|---|---|
| **#¡DIV/0!** | “No puedo dividir entre cero” | La celda de abajo de la división está en 0 o vacía |
| **#¿NOMBRE?** | “No conozco esa palabra” | Función mal escrita, o texto sin comillas |
| **#¡VALOR!** | “Me diste un texto y quería un número” | Hay letras en una celda de la cuenta |
| **#¡REF!** | “Esa celda ya no existe” | Borraste una fila o columna que la fórmula usaba |
| **#N/D** | “Busqué y no lo encontré” | El dato no está en la lista |
| **#¡NUM!** | “Ese número no es posible” | Un cálculo imposible o demasiado grande |

Y **#####** no es un error: la columna es angosta.

Tu Excel puede mostrarlos con pequeñas diferencias, por ejemplo #DIV/0!. Significan lo mismo.

## 9.2 Cómo encontrar el problema

1. Haz clic en la celda y lee la fórmula en la barra.
2. Haz **doble clic**: cada celda usada se pinta de un color.
3. Revisa esas celdas una por una. ¿Está vacía? ¿Tiene texto?
4. Si acabas de borrar algo y apareció #¡REF!, presiona **Ctrl + Z**.

Si hay muchos errores seguidos, busca **el primero**: los demás suelen ser su consecuencia.

## 9.3 SI.ERROR: el plan B

A veces el error es normal. Un producto nuevo tiene 0 piezas y no se puede calcular su precio por pieza. No hay nada que corregir, pero #¡DIV/0! se ve feo y además **contagia**: si sumas una columna con un error, la suma también da error.

![SI.ERROR](../../recursos/imagenes/si-error.svg)

SI.ERROR es como decir: “Trae pan de nuez y, **si no hay**, trae pan blanco”.

`=SI.ERROR(lo que quiero calcular, qué muestro si falla)`

| Fórmula | Si falla muestra |
|---|---|
| `=SI.ERROR(B5/C5,"Sin dato")` | Sin dato |
| `=SI.ERROR(B5/C5,0)` | 0 |
| `=SI.ERROR(B5/C5,"")` | Nada, se ve vacía |

Si la cuenta sale bien, muestra el resultado normal.

### Cómo agregarlo a una fórmula que ya tienes

1. Doble clic en la celda con `=B5/C5`.
2. Escribe `SI.ERROR(` después del `=`.
3. Ve al final y escribe `,"Sin dato")`.
4. **Enter** y arrastra.

### ¿Mensaje, cero o vacío?

- **Mensaje:** cuando alguien va a leer la tabla. Es lo más claro.
- **Cero:** solo si el cero es verdad. Un “0% de avance” puede hacer pensar que alguien no trabajó, cuando en realidad no tenía meta.
- **Vacío:** cuando la falta de dato se entiende sola.

Recuerda que PROMEDIO cuenta los ceros e ignora los textos: elegir uno u otro puede cambiar tus resultados.

## 9.4 No tapes la luz del tablero

Poner cinta adhesiva sobre la luz de la gasolina no llena el tanque. SI.ERROR oculta **cualquier** error, incluso los que cometiste tú:

`=SI.ERROR(SUMAA(B2:B8),"Sin dato")`

Siempre dirá “Sin dato”, porque SUMAA no existe. Y nunca te enterarás.

> **Regla de oro.** Primero escribe la fórmula **sin** SI.ERROR y comprueba que funciona. Agrégalo solo cuando sepas qué error esperas y por qué.

## 9.5 Junto con otras funciones

PROMEDIO.SI da #¡DIV/0! cuando nadie cumple la condición. Solución:

`=SI.ERROR(PROMEDIO.SI($A$2:$A$6,D2,$B$2:$B$6),"Sin ventas")`

Léela de adentro hacia afuera: “promedia las ventas de esta persona y, si no se puede, escribe Sin ventas”.

## Práctica guiada

1. En A1 escribe `100` y en B1 `0`.
2. En C1 escribe `=A1/B1`. Aparece **#¡DIV/0!**
3. Cámbiala por `=SI.ERROR(A1/B1,"Revisa B1")`. Ahora se lee el mensaje.
4. Escribe `4` en B1. El mensaje desaparece y ves **25**.
5. Escribe `cuatro` en B1. Vuelve el mensaje: ahora el error oculto era #¡VALOR!.

## Ejercicios (archivo de práctica)

1. **Galería.** Relaciona cinco errores con su causa. Están ahí a propósito.
2. **Precio unitario.** Evita errores por ceros y textos.
3. **Metas.** Avance en porcentaje cuando falta la meta.
4. **Promedios.** Une PROMEDIO.SI y SI.ERROR.

En el ejercicio 3 se pide mostrar 0% para que practiques las dos formas. Piensa: ¿qué preferirías ver tú, 0% o “Sin meta”?

## Repasa lo aprendido

1. ¿Qué error aparece si escribes `=PROMEDIOO(A1:A5)`?
2. ¿Qué error aparece al dividir entre una celda vacía?
3. ¿Cuántos ingredientes lleva SI.ERROR?
4. ¿Qué muestra `=SI.ERROR(10/2,"Error")`?
5. ¿Por qué no conviene ponerlo en todas las fórmulas?

**Respuestas:** 1. #¿NOMBRE? 2. #¡DIV/0! 3. Dos: el cálculo y el plan B. 4. 5, porque no hay error. 5. Porque también esconde los errores que debes corregir.

---

**¡Terminaste los temas del Nivel Básico!** Repasa la hoja de atajos y el glosario, y cuando te sientas listo haz la evaluación.
