-- Partidas del ranking: el servidor abre cada una con una semilla y la hora de inicio, para después
-- verificar lo que hizo el juego. Nada de quien juega. Se borran al día siguiente (src/worker.ts).
CREATE TABLE partidas (
	id TEXT PRIMARY KEY,            -- UUID al azar
	juego TEXT NOT NULL,
	semilla INTEGER NOT NULL,       -- 32 bits: genera el mismo mundo en el juego y en el Worker
	creada INTEGER NOT NULL,        -- milisegundos desde 1970 (hora del servidor)
	usada INTEGER NOT NULL DEFAULT 0 -- 1 = ya se mandó al ranking (de un solo uso)
);

CREATE INDEX partidas_creada ON partidas (creada);
