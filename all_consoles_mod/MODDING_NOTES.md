# MODDING NOTES — All the Consoles (2026 Edition)
> **AI: Läs denna fil i starten av varje session.**

---

## Datum-format
**ÅR/MÅNAD/VECKA** — t.ex. `"7/1/1"` = år 7, månad 1, vecka 1

| Komponent | Giltiga värden |
|---|---|
| År | 1 – 260 |
| Månad | 1 – 12 |
| Vecka | 1 – **4** (max 4!) |

**Never-retire sentinel:** `"260/12/4"` = retirar aldrig  
**Vanliga misstag:** vecka > 4 (t.ex. `"7/1/11"` eller `"23/4/5"` — båda ogiltiga)

---

## Platform-ID:n (GDT interna namn)
Dessa används i `game.platforms[i].id` och event-triggers:

| Plattform | ID (exakt) |
|---|---|
| PlayStation 2 | `"Playsystem 2"` |
| PlayStation 3 | `"Playsystem 3"` |
| PSP | `"PPS"` |
| Xbox 360 | `"mBox 360"` |

Verkliga ID:n hittas via `Platforms.allPlatforms[i].id` eller i `code.js` sektionen för den plattformen.

---

## GDT Event API
```javascript
GDT.addEvent({
    id: "unik-sträng",
    isRandom: true,       // spelar ingen roll för trigger-events — motorn
                          // kallar trigger() oavsett isRandom-värdet
    maxTriggers: 1,
    trigger: function (company) {
        if (!company.flags) company.flags = {};   // ALLTID första raden
        // returnera true = event triggar, false = inte
    },
    getNotification: function (company) {
        return new Notification({ header: "...", text: "..." });
    },
    complete: function (decision) {               // 0 = första knappen
        var company = GameManager.company;
    }
});
```

### Notification-konstruktorn
```javascript
new Notification({ header: "...", text: "...", buttonText: "...",
                   image: allconsoles2026_modPath + "/images/...",
                   type: "IndustryNews",
                   options: ["Knapp 1", "Knapp 2"],  // → complete(0), complete(1)
                   weeksUntilFired: 3  })
```
- `n.adjustFans(X)` — justera fans när notification visas
- `n.adjustCash(X, "reason")` — justera pengar (undokumenterat men fungerar)
- `company.activeNotifications.addRange(n.split())` — visa direkt
- `company.notifications.push(n)` — queue:a för nästa vecka

### company.flags
GDT initierar INTE `company.flags` — alltid:
```javascript
if (!company.flags) company.flags = {};
```

---

## Released games
```javascript
company.gameLog               // array med alla releases
company.gameLog.last()        // senaste spelet
game.platforms[i].id          // platform-ID (sträng)
game.releaseWeek              // vecka spelet släpptes
game.genre.name               // genrenamn
game.score                    // poäng
```

---

## Company Helpers
```javascript
company.isLaterOrEqualThan(Y, M, W)    // returnerar true om currentWeek >= Y/M/W
company.isEarlierOrEqualThan(Y, M, W)  // returnerar true om currentWeek <= Y/M/W
// Exempel:
if (company.isLaterOrEqualThan(5, 1, 1)) { /* från och med år 5 */ }

UI.getShortNumberString(value)  // formaterar tal snyggt (105900 -> "105.9K")
// Använd i event-texter för pengar istället för Math.round()

// Staff-personalisering (använd för events år 5+ när man brukar ha anställda):
var staff = company.staff.skip(1).pickRandom(); // random non-boss anställd
var name = staff ? staff.name : "Your advisor"; // alltid fallback när solo
// Gärna kombinerat med company.staff.length > 1 check i trigger()
```

---

## Nyckel-filer
| Fil | Innehåll |
|---|---|
| `code.js` | Platform-definitioner (~3800 rader). Alla `GDT.addPlatform()` anrop. |
| `code_after.js` | Vanilla-overrides: priser, konsol-stats. Patchar `UI.showNotifications` för custom release/retire-notiser. |
| `code_before.js` | Körs INNAN vanilla laddas — tidiga overrides. |
| `darkMode.js` | Settings-tab + dark mode toggle. Använd `GDT.addSettingsTab` + `GDT.getDataStore('allconsoles2026').settings`. |
| `darkMode.css` | Alla CSS-overrides för dark mode. Scoped under `.ac-dark-mode` på `<body>`. |
| `events.js` | Alla custom events (~1800 rader, 13 events). |
| `rivals.js` | Rival-studios, revenue chart, sidebar-knappar. |
| `marketShare.js` | Market share chart, sidebar `%`-knapp, console pie chart. |
| `marketShare.css` | Sidebar + alla chart-fönster CSS. |
| `superEvent.js` | Helskärms-event overlay. |
| `copyrightNames.js` | Lista av copyrightskyddade spelnamn. |
| `releaseDescriptions.js` | `customReleaseDescriptions` — custom text när platform releasas. |
| `retireDescriptions.js` | `customRetireDescriptions` — custom text när platform pensioneras. |

### Settings Tab pattern
```javascript
GDT.on(GDT.eventKeys.mod.loaded, function () {
    var store = GDT.getDataStore('allconsoles2026');
    if (!store.settings) store.settings = {};
    var $panel = $('<div></div>');
    // ...bygg UI, bind on('change'): store.settings['key'] = val; DataStore.saveSettings();
    GDT.addSettingsTab('All The Consoles', $panel);
});
// Om canvas-element påverkas: VisualsManager.gameStatusBar.redraw() efter toggle.
```

> **VIKTIGT:** Innan du gör NÅGOT — kör `find_by_name` på `main/`-mappen. Läs relevanta filer FÖRST.
---

## Sidebar-arkitektur
- `marketShare.js` skapar `#acSidebar` och `%`-knappen (chart-meny)
- `rivals.js` väntar på `#acSidebar` och lägger till `#`-knappen
- Nytt chart i menyn: lägg till `makeItem(...)` i `createSidebar()` i `marketShare.js`
- Exponera funktioner globalt: `window.acMinFunktion = minFunktion;` i IIFE

---

## Kända gotchas
- `n.adjustCash()` på Notification-objekt är odokumenterat men fungerar
- `hypePoints` på ett redan released spel gör ingenting
- `e.hypePoints >= 200` i `afterGameReview`-hooken = välhypat spel (bra/dålig recension-reaktion)
- `isRandom` påverkar inte om `trigger()` anropas (motorn kallar alla triggers)
- Notification 2-args konstruktor `new Notification("header", "text")` — använd alltid `new Notification({ header, text })`
- `company.cash` = nuvarande kassa; rivals trackar `revenue` (kumulativt)
- Arcade Deal lagrar state i `company.flags` (`arcadeFlatAmount`, `arcadeRoyaltyPayout`, `arcadeGameTitle`, `arcadeRoyaltyChosen`)

---

## Review System
Fultupdaterat scaffold finns i `code_after.js` (sist i filen):
- `Reviews.getGenericReviewMessage(game, score)` — override för custom blurb-texter per score
- `GDT.on(GDT.eventKeys.gameplay.afterGameReview, fn(e))` — hook efter alla 4 recensenter klart
  - `e.reviews[i]` = `{ score, message, reviewerName }`
  - `e.hypePoints` = total hype vid release
  - `e.platforms[i]` = plattformsobjekt
- Fyll `acReviewTexts[score]` med strängar för att aktivera. 30% chans att våra texter används.

---

## Rivals
`rivals.js` innehåller 6 AI rival-studios med eget game log, fans, revenue. 
Sidebar-knappar: `#` (rival dialog), `%` (market share påj), stapel (`G3`), linje (revenue).
- Rival score: `Rival.prototype.rollScore` — personality-baserat, något nerfat vs vanilla
- Rival fans/revenue växer varje vecka via `weekProceeded`-hook
- Genre Rankings och Game History är egna dialogfunktioner
