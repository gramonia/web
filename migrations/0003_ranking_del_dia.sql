-- Rankings diarios (el laberinto del día): el día del ranking, 'AAAA-MM-DD' en Argentina, el de la partida (el día en
-- que el servidor la abrió). NULL en los demás juegos. Es la fecha del laberinto, nada de quien juega.
ALTER TABLE puntajes ADD COLUMN dia TEXT;

CREATE INDEX puntajes_juego_dia ON puntajes (juego, dia, puntaje);
