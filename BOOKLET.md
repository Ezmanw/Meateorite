# Meateorite

The whole language in one booklet. You don't need to know anything about code.

You write what should happen, one thing on each line. The computer does the lines from top to bottom. It never guesses: if you leave something out, it tells you which line to write.

## 1. Your first program

Open Meateorite, clear the box, type this, and press **Play**.

```meateorite
say "Hello!"
```

`say` shows words on the screen. The words go inside "quotes".

You just wrote a program. Now change what it says and press Play again.

### Notes to yourself

A line that starts with `note` is only for people. The computer skips it.

```meateorite
note: this is my first program
say "Hello!"
```

### When something goes wrong

You will make mistakes. Everyone does, every day. Meateorite tells you the line, and what to try:

```out
Line 1: I don't know how to "sya". Did you mean "say"?
```

---

## 2. Remembering things

`set` stores something under a name you choose.

```meateorite
set score to 5
set player to "Ana"
set winning to yes
```

There are three simple sorts of thing: **numbers** (`5` or `2.5`), **text** (in quotes), and **yes or no**.

Put a name in `{curly brackets}` to use it inside text.

```meateorite
set player to "Ana"
set score to 5
say "{player} has {score} points"
```

Change it with `set`, `add` and `subtract`.

```meateorite
set score to 5
add 2 to score
subtract 1 from score
say score
```

A name always holds the same sort of thing. If `score` is a number, it stays a number.

Names are one word. For two words, use a line: `high_score`. Capital letters don't matter, except inside quotes. The words `a`, `an` and `the` are skipped, so write them wherever they sound right.

---

## 3. Sums

Use `+` `-` `*` (times) and `/` (divided by). Brackets go first.

```meateorite
say 2 + 3 * 4
say (2 + 3) * 4
set price to 12.50
say "Two cost {price * 2}"
```

These find an answer for you. They all use `of`:

| Write | Answer |
| --- | --- |
| `rounded of 3.7` | 4 |
| `whole of 3.7` | 3 |
| `remainder of 7 and 2` | 1 |
| `power of 2 and 3` | 8 |
| `root of 9` | 3 |
| `bigger of 4 and 9` | 9 |
| `smaller of 4 and 9` | 4 |
| `sine of 90`, `cosine of 90` | 1, 0 |
| `clock of 90` | 1:30 |
| `random number from 1 to 6` | a surprise |
| `now` | the time, in seconds |

```meateorite
set dice to random number from 1 to 6
say "You rolled {dice}"
```

---

## 4. Choosing

`if` does something only when it's true. `otherwise` is for when it isn't.

```meateorite
set age to 12
if age is more than 17 say "You can drive"
otherwise say "Not yet"
```

To do several things, put them underneath with spaces in front. (Press Enter after an `if` line and the spaces are added for you.)

```meateorite
set score to 10
if score is at least 10
    say "You win!"
    set score to 0
otherwise if score is 9
    say "So close!"
otherwise
    say "Keep going"
```

What you can check:

| Write | True when |
| --- | --- |
| `score is 5` | it's exactly 5 |
| `score is not 5` | it's anything else |
| `score is more than 5` | 6, 7, 8... |
| `score is less than 5` | 4, 3, 2... |
| `score is at least 5` | 5 or more |
| `score is at most 5` | 5 or less |
| `name contains "a"` | the text has an a in it |
| `winning is yes` | it's yes |

Join two with `and` or `or`.

```meateorite
set age to 15
set ticket to yes
if age is at least 12 and ticket is yes say "Come in"
```

---

## 5. Doing it again

```meateorite
repeat 3 times say "Hip hip hooray!"
```

```meateorite
for each n from 1 to 5
    say "{n} times 2 is {n * 2}"
```

Going down works too: `for each n from 5 to 1`.

`while` keeps going for as long as something is true.

```meateorite
set fuel to 3
while fuel is more than 0
    say "Fuel: {fuel}"
    subtract 1 from fuel
say "Empty"
```

`leave the loop` stops repeating early.

---

## 6. Lists

A list holds many things in order.

```meateorite
set names to list of "Ana", "Bo", "Cy"
add "Di" to names
remove "Bo" from names
say "There are {length of names}: {names}"
for each name in names
    say "Hello {name}"
```

To start with an empty one, write `create list names`.

| Write | What it does |
| --- | --- |
| `item 1 of names` | the first one |
| `set item 1 of names to "Al"` | changes it |
| `remove item 1 from names` | takes it out |
| `sort names` | puts them in order |
| `if names contains "Ana"` | checks for one |

Everything in a list is the same sort of thing. If you `set` a second name to a list, both names are for the same list.

---

## 7. Playing with text

```meateorite
set line to "pear,apple,fig"
say uppercase of line
say length of line
set fruits to pieces of line and ","
sort fruits
say joined of fruits and " + "
say swapped of line and "fig" and "plum"
```

`lowercase of` makes it quiet again. `number of "12"` turns text into a number.

### Asking

```meateorite
ask "What's your name?" into name
say "Hi {name}!"
```

---

## 8. Making your own actions

`to` teaches the computer something new.

```meateorite
to greet person
    say "Hello {person}!"
    say "Nice to see you."

greet "Ana"
greet "Bo"
```

`to find` is for things that give back an answer.

```meateorite
to find area of width and height
    give back width * height

say "The room is {area of 4 and 5}"
```

A name you first `set` inside an action only exists in there.

---

## 9. Your own kinds of things

A `kind` keeps things that belong together.

```meateorite
kind pet has name and age

create list pets
add new pet with "Rex" and 4 to pets
add new pet with "Tom" and 2 to pets
add 1 to age of item 1 of pets

for each p in pets
    say "{name of p} is {age of p}"
```

---

## 10. When things might go wrong

`try` something. If it doesn't work, do the `otherwise` part.

```meateorite
ask "How old are you?" into answer
try
    set age to number of answer
    say "Next year you'll be {age + 1}"
otherwise
    say "That isn't a number"
```

### Time and the internet

```meateorite
say "Ready..."
wait 1 seconds
try
    get "https://example.com" into webpage
    say "That page has {length of webpage} letters"
otherwise
    say "No internet"
```

`stop` ends the program.

---

# Making games

## 11. A window and a hero

A game starts with a window: its name, its size, and its colour.

```meateorite
create window "My Game" 640 by 400 in white
create guy from "guy.png" at 320, 200 size 48
```

The first number is how far **across**, the second is how far **down**. So `0, 0` is the top left corner.

No picture? Use a shape.

```game
create coin as yellow circle at 100, 100 size 30
create wall as grey square at 320, 390 size 640 by 20
```

Use **Add file** for your own pictures and sounds.

Colours: red, orange, yellow, green, blue, purple, pink, white, black, grey, brown.

---

## 12. Moving

```game
if pressed "w" move guy up at 200 speed
if pressed "a" move guy left at 200 speed
if pressed "s" move guy down at 200 speed
if pressed "d" move guy right at 200 speed
```

The speed is how many dots it moves each second. On a phone, buttons appear for the keys you use.

`always` keeps something happening by itself.

```game
always move guy towards coin at 100 speed
```

| Write | What it does |
| --- | --- |
| `move guy left by 50` | jumps 50 dots at once |
| `move guy to 100, 200` | goes to a spot |
| `move guy to random place` | goes anywhere in the window |
| `move guy forward at 100 speed` | goes the way it points |
| `point guy towards coin` | turns to face it |
| `point guy right` | faces right (how a picture starts) |
| `turn guy left by 90` | turns part of a circle; 360 is all the way round |
| `resize guy to 100` | makes it bigger or smaller |
| `remove coin` | takes it away |
| `keep guy inside window` | stops it at the edges |

`x of guy` and `y of guy` tell you where it is. `mouse` works like a thing: `point guy towards mouse`.

---

## 13. Rules

In a game, an `if` at the left edge is a **rule**. The computer keeps checking it.

```game
set score to 0
if guy touches coin
    add 1 to score
    play sound "ding.wav"
    move coin to random place
if score is 5
    say "You win!"
    stop
```

A rule about keys acts for as long as the key is down. Any other rule acts once, each time it becomes true.

| Write | True when |
| --- | --- |
| `pressed "space"` | the key is down |
| `tapped "space"` | the key was just pressed, once |
| `guy touches coin` | they overlap |
| `guy touches edge` | it's at the side of the window |
| `tapped coin` | you clicked or touched it |
| `tapped mouse`, `pressed mouse` | you clicked or touched anywhere |

Keys: letters, numbers, `space`, `enter`, `left`, `right`, `up`, `down`.

Touching uses the box around each thing, even for circles.

### Words on the screen

```game
set score to 0
show "Score: {score}" at 16, 12 size 20 in black
```

`show` stays there and is always up to date. `say` shows a message under the game.

### Every few seconds

```game
every 2 seconds move coin to random place
```

---

## 14. The coin game

Here is a whole game.

```meateorite
create window "Coin Hunt" 640 by 400 in white
create guy from "guy.png" at 320, 200 size 48
create coin as yellow circle at random place size 30
keep guy inside window

set score to 0
show "Coins: {score}" at 16, 12 size 20 in black

if pressed "w" move guy up at 240 speed
if pressed "a" move guy left at 240 speed
if pressed "s" move guy down at 240 speed
if pressed "d" move guy right at 240 speed

if guy touches coin
    add 1 to score
    move coin to random place

if score is 5
    say "You win!"
    stop
```

Things to try: make the coin run away. Add a red square that chases you. Make the guy grow each time.

---

## 15. Lots of things

Add `in` and a name to put things in a group.

```game
every 2 seconds
    create enemy as red square at random place size 26 in enemies

always
    for each enemy in enemies
        move enemy towards guy at 60 speed

if guy touches any enemy in enemies
    say "Caught!"
    stop
```

### Shooting

```game
if tapped mouse
    create bullet as yellow circle at guy size 10 in bullets
    point bullet towards mouse
always
    for each bullet in bullets
        move bullet forward at 500 speed
        if bullet touches edge remove bullet
```

`length of enemies` counts them.

---

## 16. Falling and jumping

```game
create floor as green square at 320, 390 size 640 by 20

drop guy at 1200 gravity
land guy on floor

if pressed "a" move guy left at 180 speed
if pressed "d" move guy right at 180 speed
if pressed "space" and guy is landed jump guy at 500 speed
```

`drop` pulls it down. `land` says what stops it: a thing, a group, or `edge` for the bottom of the window. Without `and guy is landed`, it could jump in the air.

### Sound

```game
play sound "ding.wav"
play music "calm.wav" called "Calm tune" again and again
stop music
```

---

# Making Android apps

## 17. Your first app

An app needs a name, a colour, how it moves, a theme, and an icon.

```meateorite
create app "Hello" in wallpaper colours with bouncy motion
use phone theme
use icon star

create page home
    create title "Hello"
    create large text "It works!"
    create filled button "Tap me" with icon favourite
    if tapped button "Tap me" say "Ouch!"
```

- **Colour:** any colour, or `wallpaper colours` to match the phone (Android 12 or newer).
- **Motion:** `bouncy`, `calm` or `no`. Everything in the app moves that way.
- **Theme:** `use light theme`, `use dark theme`, or `use phone theme` to follow the phone.

It becomes a real app, made with Google's own Material 3 pieces.

---

## 18. Things on a page

```app
set name to ""
set minutes to 5
set loud to no
set size to "Small"

create page home
    create title "Everything"
    create medium text "Hello {name}"
    create textbox name "Your name"
    create slider minutes "Minutes" from 1 to 60
    create switch loud "Make noise"
    create choice size "Small", "Large"
    create line
    create row in middle
        create tonal button "One" with icon play
        create outlined button "Two"
    create card
        create small text "Cards keep things together"
        create picture "guy.png" size 80
    create bar at minutes out of 60
    create ring at minutes out of 60 size 200
        create huge text "{minutes}"
    if tapped button "One" say "1"
    if tapped button "Two" say "2"
```

Text is `small`, `medium`, `large` or `huge`. Buttons are `filled`, `tonal`, `outlined`, `plain` or `floating`. Rows go `in left`, `in middle`, `in right` or `spread`. `create loading` shows that something is happening.

A textbox, slider, switch or choice changes the name you give it. Set that name first, so it's clear what it starts as.

`if` and `for each` work in pages too. The page always shows how things are right now.

```app
set running to no
create page home
    create title "Door"
    if running is yes
        create large text "Open"
    otherwise
        create large text "Closed"
    create filled button "Switch"
    if tapped button "Switch"
        if running is yes set running to no
        otherwise set running to yes
```

---

## 19. More pages

```app
create tab "Home" with icon home to home
create tab "About" with icon info to about

create page home
    create title "Home"
    create filled button "Are you sure?"
    if tapped button "Are you sure?" open popup sure

create page about
    create title "About"
    create medium text "Made with Meateorite"
    create plain button "Home"
    if tapped button "Home" go to home

create popup sure
    create title "Sure?"
    create filled button "Yes"
    if tapped button "Yes" close popup sure
```

Without tabs, use `go to about` and `go back`.

### Remembering for next time

```app
set visits to 0
remember visits
add 1 to visits
create page home
    create title "Visit number {visits}"
```

`remember` keeps it after the app closes. The `set` line is only for the very first time.

---

## 20. Using the phone

Some things need the person to say yes first.

```app
create page home
    create title "Phone"
    create filled button "Tell me"
    if tapped button "Tell me"
        ask permission for notifications
        if allowed notifications
            notify "Hello" saying "This is a notification"
        vibrate for 0.5 seconds
        play sound "bell.wav"
```

### Music

```app
set song to ""
create page home
    create title "Player"
    create filled button "Pick"
    if tapped button "Pick"
        choose music into song
        if song is not "" play music song called "My song"
    if music is playing
        create bar at music position out of music length
        create tonal button "Pause" with icon pause
        if tapped button "Pause" pause music
```

Music keeps playing when you leave, with controls on the lock screen. There is also `resume music`, `stop music` and `go music to 30`. `choose picture into photo` picks a picture.

### Working in the background

```app
set count to 0
every 1 seconds add 1 to count
create page home
    create title "{count}"
    create filled button "Keep going"
    create plain button "Enough"
    if tapped button "Keep going" run in background saying "Still counting"
    if tapped button "Enough" stop running in background
```

### Floating on top of other apps

```app
set count to 0
create overlay bubble
    create large text "{count}"
    create plain button "Close"
    if tapped button "Close" hide overlay bubble
create page home
    create title "Float"
    create filled button "Float"
    if tapped button "Float"
        ask permission for overlay
        if allowed overlay show overlay bubble at 40, 200
```

You can drag it around.

### Root

Most phones aren't rooted, so check first.

```app
set answer to ""
create page home
    create title "Root"
    create filled button "Try"
    if tapped button "Try"
        ask permission for root
        if allowed root
            run "id" as root into answer
            say answer
        otherwise
            say "This phone isn't rooted"
```

---

## 21. A small timer app

```meateorite
create app "Tiny Timer" in wallpaper colours with bouncy motion
use phone theme
use icon timer

set minutes to 5
set left to 0
set ends to 0
set running to no
remember minutes

every 0.1 seconds
    if running is yes
        set left to bigger of ends - now and 0
        if left is 0
            set running to no
            play sound "bell.wav"
            say "Time's up!"

create page home
    create title "Tiny Timer"
    if running is yes
        create row in middle
            create ring at left out of minutes * 60 size 260
                create huge text "{clock of left}"
        create row in middle
            create tonal button "Stop" with icon stop
        if tapped button "Stop" set running to no
    otherwise
        create slider minutes "Minutes" from 1 to 60
        create row in middle
            create filled button "Start" with icon play
        if tapped button "Start"
            set ends to now + minutes * 60
            set left to minutes * 60
            set running to yes
```

It keeps the time when it *ends*, not a number that counts down. That way it's never late, even if the phone was busy.

`now` keeps changing, so a page can't show it by itself. Store it first with `every`, like this timer does.

---

# Going further

## 22. Turning it into other languages

Below the editor you can see your program in other languages.

| Your program | Can become |
| --- | --- |
| Words and sums | JavaScript, Python, Lua, C++, C#, Kotlin, a web page |
| A game | a web page, or a LÖVE game in Lua |
| An app | an Android app in Kotlin and Compose |

On a computer with Node.js:

```out
node meateorite.js game.meat html
node meateorite.js game.meat love my-game
node meateorite.js sums.meat python
node meateorite.js timer.meat apk my-app
```

### Using another language inside yours

Is there something Meateorite can't do? Write that part in the other language. It can use your names.

```meateorite
set n to 5
in python
    n = n ** 3
in javascript
    n = n ** 3;
say n
```

Meateorite uses the part that fits. In an app, use `in kotlin`, and write `Data.` before your names, like `Data.n`.

---

## 23. Every action on one page

| | |
| --- | --- |
| **Remember** | `set` `add` `subtract` `create list` `remove` `sort` |
| **Talk** | `say` `ask` |
| **Choose** | `if` `otherwise` `try` |
| **Again** | `repeat` `for each` `while` `leave the loop` |
| **Teach** | `to` `to find` `give back` `kind` |
| **Time** | `wait` `every` `always` `now` |
| **Internet** | `get` |
| **Things** | `create` `remove` `resize` `keep` |
| **Move** | `move` `point` `turn` `drop` `land` `jump` |
| **Show** | `show` `say` |
| **Sound** | `play` `pause` `resume` `stop` `go` |
| **App** | `create app` `use` `create page` `create tab` `create popup` `create overlay` |
| **Around** | `go to` `go back` `open` `close` `show overlay` `hide overlay` |
| **Phone** | `ask permission` `allowed` `notify` `vibrate` `choose` `run` `remember` |
| **End** | `stop` |

### Icons

add, alarm, back, bell, camera, chart, check, close, delete, down, edit, favourite, home, info, list, lock, menu, minus, music, next, pause, person, phone, play, previous, refresh, search, send, settings, share, star, stop, timer, up, volume, warning

### Stuck?

1. Read the message. It says which line, and what to try.
2. Put `say` in to see what something holds.
3. Take lines out until it works, then put them back one at a time.
4. Have a rest. It helps more than you'd think.
