# UBFalcons car in 3D

Open it: https://talalabughazaleh186.github.io/falcons/

- **Look around**: turn the car, press a part, read what it is and what it does.
- **Drive**: the car drives itself round a small cone track. You see what its camera sees. There is a bump and a remote stop.
- **Take apart**: pull the car apart with a slider.
- **Strength**: the ANSYS and Fusion results of the frame in colour.
- **Ask**: questions about the car. Short, simple answers.

This is design draft 3, not the final car.

## Files

- `index.html`, `style.css`, `app.js`: the page. `app.js` is made from `source/`.
- `config.json`: the address of the AI helper. Empty means the page answers from the car notes.
- `notes.txt`: what the AI knows about the car.
- `ai/`: the AI helper and how to switch it on.
- `source/`: the code. `source/src/parts.js` has the text of every part. To build: `cd source`, `npm install`, `npm run build`.
