insert into public.historical_public_aliases (division,alias,canonical_name,evidence) values
('academy','JuanAntonioMC','Juan Antonio','Academy T3 / HyperDrive T5: misma escudería Sauber, R1 JuanAntonioMC y R2–R7 Juan Antonio; palmarés b9aa2ea identifica al campeón de A1 y A2 como Juan Antonio.'),
('academy','Elkolakao','Kolakao','Academy T3 / HyperDrive T5: actas Red Bull registran ElKolakao y Kolakao; conservar nombre publicado en actas.'),
('academy','Thorivio_Cat','Thoriviocat','Academy T1 y T2: mismo identificador salvo guion bajo y mayúsculas; no se fusiona Thorivio sin revisión adicional.')
on conflict do nothing;
