# UBFalcons car in 3D

Open it: https://talalabughazaleh186.github.io/falcons/

- **Look around**: turn the car, press a part, read what it is and what it does. Take the body off to see inside.
- **Drive**: a game, Campus Drive. The car drives itself between cones on the University of Birmingham Dubai campus, or you drive it by remote, forwards and backwards. The game runs in its own frame and sleeps when you leave the Drive area.
- **Take apart**: pull the car apart with a slider.
- **Strength**: the ANSYS and Fusion results of the frame in colour.
- **Ask**: questions about the car. Short, simple answers.

This is design draft 4, not the final car. The body panels are a first idea, made for this page.

## Files

- `index.html`, `style.css`, `app.js`: the page. `app.js` is made from `source/`.
- `config.json`: the address of the AI helper. Empty means the page answers from the car notes.
- `notes.txt`: what the AI knows about the car.
- `ai/`: the AI helper and how to switch it on.
- `drive/`: the game. `drive/index.html` is the whole game in one file, `car3d.js` is a light copy of the car from the 3D page, `three.min.js` is the 3D library it uses (three.js r128, MIT), `tex/` has the sky and road pictures. The game also works alone at `drive/`. `source/game/make.py` lists the changes that were made to it.
- `source/`: the code. `source/src/parts.js` has the text of every part. To build: `cd source`, `npm install`, `npm run build`. `source/tools/body_make.py` draws the body panels and their paint.
