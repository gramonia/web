-- Ranking de los juegos. Solo lo indispensable: nada de IP ni otros datos de quien juega.
-- nivel (caperucita): 0 = tutorial, 1 a 7 = colores, 8 = tramo final, 9 = terminado
CREATE TABLE puntajes (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	juego TEXT NOT NULL,
	apodo TEXT NOT NULL,
	puntaje INTEGER NOT NULL CHECK (puntaje >= 0),
	nivel INTEGER NOT NULL CHECK (nivel >= 0),
	creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX puntajes_juego_puntaje ON puntajes (juego, puntaje DESC);
