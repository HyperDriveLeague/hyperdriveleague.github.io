# Histórico HyperDrive y Academy — 27/12/2026

## Punto de partida y protección
- Base: commit `b9aa2ea50fa96a4e14b231205feff4cb569c7cfa` (26/12).
- Supabase: 2.230 resultados individuales, 124 sesiones (incluidos marcadores parciales), 428 filas de clasificación oficial; ninguna fila T8 en las seis tablas históricas. Se mantienen los totales y resultados originales.
- HyperDrive T1–T7; Academy T1–T5 equivalen respectivamente a HyperDrive T3–T7. La Academy de T8 es su sexta edición; T9, la séptima.
- T8 se consulta por separado, sin importar sus resultados ni modificar sus ficheros originales. La clasificación oficial publicada de T8 (27/12) queda como instantánea de lectura, no como duplicado en Supabase: Iker 314, Racing Bulls 322; Álvaro 185, Blackstorm 169, Red Bull 291; Superconstructores Cadillac 596.

## Cobertura y discrepancias
- HyperDrive T2: recuperado el archivo ampliado `HyperDrive_T02_Archivo_Historico(1).json`, que faltaba en la primera importación: 14 GP, 6 sprint, 356 filas individuales y 10 filas oficiales de constructores (IMG_0954). Las posiciones, poles explícitas y vueltas rápidas proceden de las actas transcritas, no de la matriz de puntos. Puntos y equipos por sesión no disponibles; se marcan N/D.
- HyperDrive T5: recuperadas 12 actas oficiales IMG_0987–IMG_0998 (10 GP R3–R12, 2 sprint R3/R12; 240 filas). Se mantienen las puntuaciones de cada documento, incluso ajustes y doble puntuación en Qatar. No se deducen poles de la parrilla; hay parrillas ausentes/repetidas en las fuentes o transcripción. Australia y Japón (R1/R2, IMG_0999, IMG_1001–1003) solo cuentan con capturas de retransmisión, no acta definitiva; quedan pendientes.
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

## Recuperación posterior de actas
- Importaciones incrementales: `docs/imports/historical_t2_recovered.sql` (commit cc591e7) y `docs/imports/historical_t5_recovered.sql` (233595a). Ambas limitadas a las temporadas 2 y 5 de HyperDrive, con ON CONFLICT DO NOTHING. Ninguna escritura T8 o Academy.
- Verificación Supabase: T2 20 sesiones/356 resultados; T5 12 sesiones/240 resultados; se mantienen 30 pilotos oficiales T2 y 19 pilotos, 10 constructores y 10 superconstructores T5. En total, 156 sesiones, 2.826 resultados individuales y 438 filas oficiales tras añadir T2. Se conservan totales oficiales.
- El histórico ya muestra las nuevas actas y rankings recalculados a partir de sesiones documentadas; GP y sprints separados.

## Continuación
Importar únicamente actas originales adicionales si aparecen. Revisar alias ambiguos con confirmación documental. Mantener el aviso visible: * Los datos históricos aún se están procesando y pueden contener errores.
