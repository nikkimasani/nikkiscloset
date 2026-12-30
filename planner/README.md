# All of it

A personal dashboard with five trackers: books, a one-page year, recipes, habits and money, plus a Home tab that pulls today together. It is separate from Vesti and shares no code or data with it.

Plain HTML, CSS and JavaScript modules, with no build step:

```bash
python3 -m http.server 8000 -d planner   # then open http://localhost:8000
```

- Published as a claude.ai artifact, entries are saved in the viewer's private part of the page's database and photos as its assets (`js/store.js`). Opened anywhere else, everything stays in that browser's localStorage.
- The entries shown at first are examples (`js/samples.js`), laid out around today's date. They are not stored until edited; **Clear them and start mine** on Home removes them.
- `js/app.js` draws the open tab; each tab has its own file. Buttons carry `data-act`, inputs that save carry `data-ch`.
- It is drawn as a printed day planner: printed matter in one ink that changes each month (`INKS` in `js/lib.js`, or pick one on Home), what people write in black.
