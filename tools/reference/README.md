# Partite di riferimento

`test/reference` contiene quattro partite dell'originale, giocate in Ruffle. Sono il termine di paragone per la logica e la grafica del porting.

| Partita | Mouse |
| --- | --- |
| `caught` | Prende tutto |
| `missed` | Manca tutto |
| `edges` | Sui limiti della presa: scarti −33, −32, +18 e +19 dall'oggetto |
| `late` | Arriva sull'oggetto da 5 a 1 fotogrammi prima della valutazione |

## Formato

Ogni file `.json` è un elenco di eventi in ordine. `tick` conta i fotogrammi da 40 ms dal clic su START.

- `move`: il mouse va alla posizione `x`. Il gioco lo vede dal tick successivo.
- `spawn`: il gioco ha scelto un nuovo oggetto (`ei_sorte`) e la sua posizione (`xpos`).
- `judge`: il gioco sta per valutare la presa. L'esito si legge nell'evento di gioco successivo.
- `end`: compare la schermata finale.

Gli altri campi sono variabili dell'originale, con i loro nomi. `mousekorb_xpos` è la posizione del mouse vista dal cesto, aggiornata un fotogramma sì e uno no.

Le schermate `.jpg` portano nel nome la partita e il tick.

## Rigenerare

```sh
npm run reference -- <percorso di EggHunt.exe>
```

Serve Google Chrome; se non è nella posizione standard, indicalo in `CHROME_PATH`. L'orologio e i numeri casuali di Ruffle sono controllati, quindi due registrazioni sulla stessa macchina danno file identici. Il registratore aggiunge al filmato, solo in memoria, tre istruzioni `trace` che leggono le variabili.
