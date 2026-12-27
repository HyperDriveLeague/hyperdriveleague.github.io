# Histórico HyperDrive y Academy — 27/12/2026

## Punto de partida y protección
- Base: commit `b9aa2ea50fa96a4e14b231205feff4cb569c7cfa` (26/12).
- Supabase: 2.230 resultados individuales, 124 sesiones (incluidos marcadores parciales), 428 filas de clasificación oficial; ninguna fila T8 en las seis tablas históricas. Se mantienen los totales y resultados originales.
- HyperDrive T1–T7; Academy T1–T5 equivalen respectivamente a HyperDrive T3–T7. La Academy de T8 es su sexta edición; T9, la séptima.
- T8 se consulta por separado, sin importar sus resultados ni modificar sus ficheros originales. La clasificación oficial publicada de T8 (27/12) queda como instantánea de lectura, no como duplicado en Supabase: Iker 314, Racing Bulls 322; Álvaro 185, Blackstorm 169, Red Bull 291; Superconstructores Cadillac 596.

## Cobertura y discrepancias
- HyperDrive T2: clasificación oficial y matriz de 15 columnas de puntuaciones disponibles; sin actas de sesiones individuales guardadas. No se deducen victorias, posiciones, poles o participaciones de los puntos.
- HyperDrive T5: clasificación oficial disponible, sin actas individuales guardadas. No se reconstruyen.
- Academy T2: faltan las actas de las dos Wild Sprint (Bakú y China) y Penalty Challenge (Qatar). Los desgloses no permiten reconstruir inequívocamente las sesiones ni explicar todas las diferencias. JuanAntonioMC: suma de columnas visibles 175, total publicado 190 (diferencia +15); se conserva 190.
- Academy T3 Australia: clasificación posterior al GP, no acta completa; Diablo_Rojo figura con 26 en la columna y 27 en total. No se asignan posiciones a partir de puntos.
- Los totales oficiales son la fuente de puntos acumulados y títulos aunque no coincidan con sumas de sesiones o matrices. No se aplica una homologación de sistemas de puntuación entre temporadas. Los récords deportivos se calculan solo de sesiones documentadas; los porcentajes y la regularidad son muestras parciales cuando falta cobertura.
- Los nombres ambiguos se conservan. Geermaan_4 no es Germán. No se fusionan identidades por similitud. Los alias explícitos se controlan por división; el caso de filas oficiales que colisionan por mayúsculas/minúsculas se señala sin contabilizar dos veces su total.
- Awards: se muestran categorías/beneficiarios documentados por registro T8, sin exponer montos ni balances. Carrera del año y otras ediciones sin registro disponible: N/D.

## Implementación
- `historico.html`, `css/historico.css`, `js/historico.js`: archivo, tablas por división y temporada, clasificaciones, resultados, alineaciones documentadas, poles explícitas (no posición de parrilla), vueltas rápidas, palmarés, Awards, rankings completos, fichas y comparador. GP y sprint separados.
- Navegación existente: Más → Histórico; enlace desde el salón de la fama. Estilo negro/dorado limitado al Histórico.
- `v2-test/historico-admin.html`: carga CSV/Excel o JSON manual, alias y correcciones por lote revisado. La cola es privada y la RPC verifica admin; las altas son idempotentes, T8 se rechaza, las correcciones explícitas registran antes/después. No recalcular totales oficiales automáticamente.
- Las sesiones publicadas desde T9 se consultan automáticamente si el archivo declara temporada y existen resultados; se deduplican por división/temporada/ronda/tipo. Las clasificaciones oficiales nuevas deben importarse/revisarse cuando estén disponibles. El flujo no ha sido probado con una carrera real T9.
- Validación: publicación real consultada en navegador; RLS y RPC comprobadas, ensayo transaccional revertido. No se ha ejecutado carga Excel real en producción. Los datos no disponibles no se inventan.

## Continuación
Importar únicamente actas originales adicionales si aparecen. Revisar alias ambiguos con confirmación documental. Mantener el aviso visible: * Los datos históricos aún se están procesando y pueden contener errores.
