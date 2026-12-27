# Plan general del curso

**Excel desde cero: Básico, Intermedio y Avanzado**

## A quién va dirigido

Personas que quizá nunca han usado una computadora. No se da nada por sabido: el curso empieza por el ratón y termina con un sistema completo de control de ventas.

**Requisitos:** saber leer, sumar y restar, y tener acceso a una computadora con Excel.

## Cómo se enseña

Cada módulo sigue el mismo camino:

1. **Analogía** de la vida diaria, antes de cualquier palabra técnica.
2. **Explicación** breve con dibujos.
3. **Práctica guiada**, con el resultado esperado en cada paso.
4. **Ejercicios** en un archivo real que contesta “✔ Correcto” al instante.
5. **Errores comunes** con su solución.
6. **Repaso** de cinco preguntas con respuestas.

## Estructura

### Nivel 1. Básico (24 horas) — listo para revisión

| Módulo | Temas |
|---|---|
| 1. La computadora, sin miedo | Ratón, teclado, ventanas, carpetas, guardar |
| 2. Primeros pasos en Excel | Pantalla, celdas, filas, columnas, atajos, operaciones, autorrelleno |
| 3. Formato de celdas | Fuente, bordes, estilos, ajuste, alineación, orientación, etiquetas de hoja |
| 4. Formatos de número | Moneda, porcentaje, fecha, texto |
| 5. Referencias y nombres | Relativas, absolutas, mixtas, nombres de rango |
| 6. Formato condicional | Resaltar, superiores e inferiores, barras, escalas, iconos, reglas con fórmula |
| 7. Funciones matemáticas y estadísticas | SUMA, PROMEDIO, MAX, MIN, CONTAR, ABS, REDONDEAR, ENTERO, ALEATORIO, ALEATORIO.ENTRE |
| 8. Funciones con condición | SUMAR.SI, CONTAR.SI, PROMEDIO.SI |
| 9. Manejo de errores | Tipos de error, SI.ERROR |
| Evaluación | 20 preguntas y caso práctico “Cafetería El Buen Día” |

### Nivel 2. Intermedio (unas 26 horas) — pendiente

| Módulo | Temas |
|---|---|
| 10. Funciones de texto | MAYUSC, MINUSC, NOMPROPIO, IZQUIERDA, DERECHA, EXTRAE, ENCONTRAR, LARGO, CONCATENAR, ESPACIOS |
| 11. Fecha y hora | AÑO, MES, DIA, HOY, AHORA, FECHA.MES, DIAS.LAB, TEXTO |
| 12. Funciones lógicas | SI, Y, O simples y anidados, SI.CONJUNTO |
| 13. Consolidación | Consolidar por posición y por categoría, varios rangos y hojas |
| 14. Gestión de datos | Ordenación multinivel, filtros básicos, SUBTOTALES, subtotales simples y anidados |
| 15. Protección | Celdas bloqueadas, hojas y libros |
| 16. Gráficos | Columnas, circulares y líneas; cuándo usar cada uno |
| 17. Finanzas e hipótesis | PAGO, TASA, Buscar objetivo |
| Evaluación | Examen teórico y caso práctico |

### Nivel 3. Avanzado (unas 34 horas) — pendiente

| Módulo | Temas |
|---|---|
| 18. Tablas estructuradas | Crear, fila de totales, referencias estructuradas |
| 19. Tablas dinámicas | Agrupar por fechas, segmentación de datos, escala de tiempo |
| 20. Gráficos dinámicos y dashboards | KPIs y diseño de un tablero |
| 21. Filtros avanzados | Criterios Y/O, números, fechas, comodines, copiar a otro lugar |
| 22. Validación de datos | Reglas, listas desplegables, listas dependientes |
| 23. Búsqueda | BUSCARV, ÍNDICE + COINCIDIR, BUSCARX, FILTRAR, UNICOS, ORDENAR |
| 24. Power Query | Limpieza y combinación de datos |
| 25. Macros | Grabadora, guardar como .xlsm, botones, seguridad |
| 26. Proyecto final | Sistema de control de ventas: base de datos, consultas, dashboard, facturación automática y rúbrica |

Las horas son una propuesta de planeación. Conviene ajustarlas con un grupo piloto.

## Qué versión de Excel se necesita

| Contenido | Versión |
|---|---|
| Nivel Básico | Excel 2013 o posterior. Casi todo funciona también en Excel para la web |
| SI.CONJUNTO | Excel 2019 o posterior, o Microsoft 365 |
| BUSCARX, FILTRAR, UNICOS, ORDENAR | Excel 2021 o posterior, o Microsoft 365 |
| Macros | Excel de escritorio. En la web no se pueden grabar macros de VBA |

En el Nivel Avanzado se enseñará siempre la alternativa clásica junto a la función moderna.

## Convenciones

- **Punto decimal y coma entre argumentos:** `=REDONDEAR(B5,2)`. En los equipos que usan coma decimal se escribe `;`. El módulo 7 lo explica y los archivos se adaptan solos.
- **Atajos de Excel en español**, con su equivalente en inglés en la hoja de atajos.
- **Moneda `$` genérica** y datos ficticios de negocios pequeños, para adaptarlos a cualquier país.
- **Celdas amarillas** = lugar donde escribe el alumno.

## Aprobación

Cada nivel: teoría 40%, práctica 60%, mínimo 70 de 100. El curso completo se acredita con los tres niveles aprobados y el proyecto final.

## Qué falta decidir para el Nivel Avanzado

Las tablas dinámicas, las segmentaciones, las consultas de Power Query y las macros no se pueden crear bien con `openpyxl`. Los archivos de práctica sí se generarán con sus datos. Para las soluciones hay dos caminos: construirlas a mano en Excel siguiendo la guía, o entregarlas explicadas paso a paso con el resultado en fórmulas para comparar.
