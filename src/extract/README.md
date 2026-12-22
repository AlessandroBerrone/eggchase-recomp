# Risorse estratte

Le risorse del gioco sono già in `assets`: per sviluppare e giocare l'eseguibile originale non serve. Per rigenerarle, con una copia di `EggHunt.exe`: `npm run extract -- <percorso dell'exe>`.

Contenuto di `assets`:

- `movie.json`: elementi, timeline e script disassemblati. I tipi sono in `swf.ts`.
- `images/<id>.jpg` e `images/<id>.alpha.png`: colore e canale alfa, senza ricompressione.
- `sounds/<id>.mp3`: i versi delle galline.

Tre cose da sapere per usarle:

- Le coordinate sono in twip: 20 twip fanno un pixel.
- Nelle immagini con canale alfa il colore è **premoltiplicato**. Prima di passarlo a un'API che si aspetta colori normali: `min(colore, alfa) * 255 / alfa`.
- `Push` contiene già le stringhe, senza rimandi al `ConstantPool`. Le destinazioni dei salti (`to`) sono posizioni assolute nel blocco (`at`).
