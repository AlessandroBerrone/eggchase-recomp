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

- `move`: il mouse va alla posizione `x`. Il gioco lo legge nel tick successivo, dopo l'eventuale valutazione della presa.
- `state`: lo stato a ogni tick, dopo le animazioni e prima della presa.
- `judge`: il gioco sta per valutare la presa.
- `spawn`: il gioco ha valutato la presa e scelto un nuovo oggetto (`ei_sorte`) e la sua posizione (`xpos`).
- `end`: compare la schermata finale.

I valori sono variabili dell'originale, con i loro nomi, oppure posizione (`.x`) e fotogramma (`.frame`) delle sue clip. Per contenere la dimensione, ogni riga riporta solo i valori inattesi: `decode` in `encoding.ts` ricostruisce tutto. `mousekorb_xpos` è la posizione del cesto.

Le schermate `.jpg` portano nel nome la partita e il tick.

## Rigenerare

```sh
npm run reference -- <percorso di EggHunt.exe>
```

Serve Google Chrome; se non è nella posizione standard, indicalo in `CHROME_PATH`. L'orologio e i numeri casuali di Ruffle sono controllati, quindi due registrazioni sulla stessa macchina danno file identici. Il registratore aggiunge al filmato, solo in memoria, istruzioni `trace` che leggono lo stato senza modificarlo.
