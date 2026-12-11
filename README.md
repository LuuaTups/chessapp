# Avang – maleavangute treening (PWA)

Telefoni äpp (veebiäpp, mille saab Safari kaudu avakuvale lisada), töötab pärast esimest avamist ka ilma internetita.

- Kordamine (spaced repetition) iga oma käigu kohta, 3 algrepertuaari (~1000 mängijale)
- Pärast liini mäng Stockfishi vastu (Stockfish 19 lite, ühe lõimega), vastase käigud valitakse repertuaari kaalude järgi
- Repertuaari muutmine, avangute nimed (lichess-org/chess-openings, CC0), JSON varukoopia
- Lühikesed eestikeelsed selgitused, miks võtmekäike mängitakse (src/data/notes.js), ja oma selgitused liinivaates
- Vigade parandus: käigud, kus oled eksinud, tulevad eraldi drillina tagasi, kuni need on 3 korda järjest õiged
- Mängulaud: lohista või puuduta, eelkäigud (premove), muundumise valik, käikude sirvimine, võetud nupud ja materjalivahe, loobumine
- Mängu analüüs pärast mängu: Stockfish märgib ebatäpsused (?!), vead (?) ja suured vead (??), näitab paremat käiku ja kohta, kus repertuaarist lahkusid
- Päevade järjestikune harjutamine avalehel

## Käsud
    npm install          # paigaldab ja kopeerib Stockfishi + ehitab avangute nimed
    npm test             # loogikatestid (16)
    npm run build        # valmis failid kausta dist/
    CHROMIUM_PATH=/path/to/chromium npm run test:e2e [URL]   # brauseritestid (13 kontrolli)

`avang-dist.zip` = valmis `dist/` kaust. Sobib iga staatilise serveri alla (nginx, Vercel, Netlify).
Server peab: tundmatud teed suunama /index.html-le, `sw.js` ja `index.html` saatma `Cache-Control: no-cache`, `.wasm` tüübiga `application/wasm`. HTTPS on kohustuslik (service worker).

Litsents: GPL-3.0-or-later (Stockfish ja chessground on GPL-3).
