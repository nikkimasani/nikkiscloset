# All of it

A personal dashboard with five trackers: books, a one-page year, recipes, habits and money, plus a Hall that pulls today together. It is separate from Vesti and shares no code or data with it.

Plain HTML, CSS and JavaScript modules, with no build step:

```bash
python3 -m http.server 8000 -d planner   # then open http://localhost:8000
```

- Published as a claude.ai artifact, entries are saved in the viewer's private part of the page's database and photos as its assets (`js/store.js`). Opened anywhere else, everything stays in that browser's localStorage.
- The entries shown at first are examples (`js/samples.js`), laid out around today's date. They are not stored until edited; **Start with my own** in the Hall removes them.
- `js/app.js` draws the open tab; each tab has its own file. Buttons carry `data-act`, inputs that save carry `data-ch`.
- Each tab is a room (`page` in `js/ui.js`), and your things stand in it at percentages of the picture: books on the library shelves, months in the study's frames, habits as lamps, gold in the vault.
- `rooms/library.jpg` and `rooms/hall.jpg` are Vesti's closet photos (`public/assets/closet`) re-lit by `rooms/src/grade.py`. The other rooms are rendered with Blender from `rooms/src/room.py` (`pip install bpy`, then `python room.py kitchen 760 36`). `rooms/src/gold.py` lifts the gold out of the full vault render.
