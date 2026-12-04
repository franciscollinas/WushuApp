# Rediseño de la app y camino de ascenso

Estado: aprobado (fase 1 implementada).

## Para qué
Que la app se lea y entienda de un vistazo, y que padres y alumnos vean cuánto les falta para el examen de ascenso.

## Reglas del club (dichas por el administrador)
- Cintas en orden: blanca, amarilla, azul, verde, roja, violeta, negra.
- Para ascender: al menos 6 meses desde la cinta anterior y cumplir los elementos básicos del ciclo de la cinta actual.

## Enfoques
- A (elegido): primero presentación (inicio, menú, portal) con datos existentes, luego funciones. Poco riesgo para pagos.
- B: primero reservas, pagos en línea y tienda. Mucho trabajo, la app seguiría igual a la vista.
- C: todo a la vez. Difícil de probar.

## Aspecto
Blanco, verde y amarillo; moderno, aerodinámico y deportivo. Reemplaza el panel oscuro elegido antes. Referencia: `Mantis Box/vista-previa/app/index.html`.

## Ascensos (propuesta)
- El administrador edita la lista de elementos de cada cinta. La app no trae contenidos inventados.
- Cada alumno tiene su cinta actual y la fecha en que la obtuvo.
- El entrenador o administrador marca los elementos cumplidos.
- "Listo para examen": 6 meses cumplidos y todos los elementos marcados. Sin elementos definidos para una cinta, nadie aparece como listo.
- El ascenso lo confirma una persona; la app no cambia la cinta sola. Al confirmarlo, cambia cinta y fecha.
- Estrellas y XP son reconocimiento, no requisito.
- Alumnos sin fecha de cinta: el portal dice que falta registrarla, no inventa avance.
- Requiere una migración en Supabase, que se aplica antes de publicar el código que la usa. Si la consulta falla, el resto del portal sigue funcionando.

## Fases
1. Estilo nuevo, menú e inicio del administrador (clases de hoy, ingresos 6 meses, alumnos en riesgo, últimos cobros).
2. Portal de padres y estudiantes, con camino de ascenso.
3. El mismo estilo en el resto de pantallas.
4. Recordatorios y pagos en línea (diseño aparte).

## Fuera de alcance
Reservas, tienda, vender la app a otras academias (supuesto: es solo para este club).

## Queda a criterio de quien construya
Nombres de tablas, componentes y librería de gráficas.
