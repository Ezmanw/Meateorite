# Meateorite

A programming language for people who have never seen code. You write what
should happen, and it happens. No AI is involved: the same words always do the
same thing.

```
create window "My Game"
create guy from "guy.png"

if pressed "w" move guy up
if pressed "s" move guy down
```

## Try it

Open `index.html` in a web browser and press **Play**. There is nothing to
install. Use **Add picture** for your own pictures.
On a phone, buttons appear for the keys your game uses.

## Everything you can write

| Write this | What happens |
| --- | --- |
| `create window "My Game"` | Names your game |
| `create window "My Game" 640 by 400 in white` | Also picks its size and colour |
| `create guy from "guy.png"` | Puts a picture on the screen |
| `create coin as a yellow circle` | Puts a shape on the screen (`circle` or `square`) |
| `move guy left` | Moves a little: `left`, `right`, `up` or `down` |
| `move guy left by 50` | Moves further |
| `move guy to 100, 200` | Goes to a spot: 100 across, 200 down |
| `move coin to a random place` | Goes anywhere |
| `keep guy inside window` | Stops it at the edges. Without this it can walk off |
| `resize guy to 100` | Makes it bigger or smaller |
| `remove coin` | Takes it off the screen |
| `set score to 0` | Remembers something |
| `add 1 to score` / `subtract 1 from score` | Changes a number |
| `set dice to random number from 1 to 6` | Picks a number |
| `say "You win!"` | Shows a message |
| `show "Score: {score}"` | Keeps text on the screen, always up to date |
| `repeat 3 times ...` | Does it again and again |
| `every 2 seconds ...` | Does it on a timer |
| `if ... ` / `otherwise ...` | Does it only when something is true |
| `stop` | Ends the game |
| `note: anything` | A note to yourself. The computer skips it |

After `if` you can write:

- `pressed "w"`: the key is being held down
- `tapped "space"`: the key was just hit, counted once
- `guy touches coin`
- `score is 5`, `score is not 5`, `score is more than 5`, `score is less than 5`
- two of these joined with `and` or `or`

Keys are letters, numbers, `space`, `enter`, `left`, `right`, `up` and `down`.

To do several things, put them underneath with spaces in front:

```
if guy touches coin
    add 1 to score
    move coin to a random place
```

## Nothing is hidden

When your program leaves something out, Meateorite has to decide it. Under the
editor, **What you didn't say** lists every one of those decisions, with the line
to write if you want to decide it yourself.

## Good to know

- `if` lines at the left edge are rules. They are checked the whole time the
  game runs. Key rules act for as long as the key is down; other rules act once,
  each time they become true.
- `a`, `an` and `the` are ignored, so write them wherever they sound right.
- Capital letters don't matter, except inside quotes.
- `move left` without a name moves the first thing you created.
- `as` and `from` can be left out: `create coin yellow circle`.

## For people working on Meateorite

`meateorite.js` is the language and `index.html` is the editor and screen.
A rule for changing the language: if it decides something the program didn't say,
add that to `filledIn` so the person can see it.

Run the tests with `node --test tests/*.test.js`.
