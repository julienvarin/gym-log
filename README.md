# Gym Log 🏋️

Log your gym sets in as few taps as possible — a home-screen web app (PWA) hosted on
GitHub Pages, in the same style as [Saver](https://github.com/julienvarin/saver).

**Two modes.**

Home lists your trainings (the one you've gone longest without doing sits on top, marked
*Up next*).

- **Open a training** — tap its card: see its exercises, rename it (the name at the top is a
  plain text field: tap and type), add or edit exercises, delete it, or start it.
- **Start a training** — the round ▶ on its card, or ▶ at the bottom of the training.
- **New training** — asks for the name first (type one, or tap Push / Pull / Legs / …). A
  name you already have opens that training instead of making a duplicate. While a workout
  runs, home shows only that workout.
- **Ready-made trainings** — *New training* also offers **Gym 40 min** and **Home 12 min**:
  one tap adds the exercises, rests and movement notes, starting from weights you've already used.
- **Your week** — in a training, tap the days you do it (M T W …). Home then puts today's on top,
  says *Rest day* when there's nothing, and orders the rest by the next day they come up. With
  training on several days, an exercise can be kept to some of them (leg press on Thursdays only):
  open it and tap the days. *New training → My week* sets up the whole ready-made week.
- **Runs** — *Speed run*, *Easy run* and *Long run* have a note and no exercises: one tap on ✓
  ticks them off, on the grid too.
- **Notes** — one short line per exercise (seat height, a cue). It shows while you do the
  exercise; tap it to change it. Kept in the plan straight away.
- **Alternate** — open an exercise in a training and tap **Alternate with …** to pair it with
  the one below (pair more to make a circuit). You do a set of each in turn; each one's own rest
  follows its set, so rest 0 means straight to the next.
- **Go up** — the start screen shows what you did last time. When every set reached 12 reps, one
  tap raises the weight and goes back to 8. The end screen shows what you beat.
- **The grid** — home shows one square per day for the last 18 weeks: green when you finished a
  workout. **✓ Today** ticks a day by hand (physio, a run), in a paler green.
- **Body parts** — an exercise of your own (say a cable move) asks what it works: tap one
  or more parts, the first one is the main one. Tap the part tag on the wheel to change it.
- **Do** — once started: A big session clock sits on top, with a timeline under it
  that splits the session into blocks: each exercise, each rest, to scale. Every exercise
  starts on its own screen — name, weight × reps, sets — and one big **▶**. Each ✓ ticks a set
  and turns the screen into the rest countdown (−15 / skip / +15), which beeps and hands back.
  After the last set you rest, then tap ▶ for the next exercise. Three round buttons sit at
  the bottom of every screen: blue ⇅ **do it later** (machine taken: the next one comes first),
  amber ⏭ **skip** this exercise, red ■ **end now** (the rest is skipped, you land on the
  summary; Undo brings it back). Swipe left / right to jump; ☰ lists every exercise — tap one
  to do it now (it moves up in the order) — adds one you forgot, or finishes. Weights read
  reps first: **10 × 20 kg**. **⌄** goes back to your trainings while the
  workout keeps running (a green bar brings you back). The end screen shows how long each
  exercise took.
- **Tweak on the fly** — under the weight on the exercise screen, on its start screen and
  on the rest countdown: −5 / −2.5 / +2.5 / +5 (in your unit, following the body part) and
  −1 / +1 rep. One tap, same screen, the clock keeps running. Each set keeps the weight it
  was done at, so the history reads e.g. **10×20 · 10×25 · 8×25 kg**.
- **Changes on the day.** An exercise you add during a workout is marked **+** and kept in the
  history. When you finish, if you added or removed exercises, one question: **Update plan**
  or **Just today**. Either way the plan keeps the weights and reps you used.

**Reps or time.** Weight exercises log kg × reps × sets with a rest. Timed ones (everything in
Cardio, planks) log a duration, plus a distance and/or a machine level if you set them; in Do
mode they're a stopwatch (▶ / ⏸, ✓ when done) with a ring that fills up to your target. The
icon at the top of the wheel switches an exercise between the two.

**The wheel.** Turn the ring like an iPod click wheel; every tick is one step (2.5 kg, 1 rep,
1 set, 15 s, 0.5 km, 1 level). The weight step follows the body part: 1 kg for arms,
shoulders and core, 2.5 kg for chest and back, 5 kg for legs (2.5 / 5 / 10 lb), and a new
exercise starts at a weight that suits it. Tap the number to type it. The chips are shortcuts and jump to
the next field. An exercise you've done before comes back with last time's values; the ring
turns green when you beat them.

**The plan learns.** When you finish, the training keeps the values you actually used, so
next time starts from there.

**Settings (⚙).** English / Français, kg / lb, click sound, keep screen on, backup. History (📊) shows every
finished workout; ↻ does one again.

No build step, no framework, no account — plain HTML/CSS/JS.

## Your data

Everything is stored **on your phone only** (browser storage). Nothing is sent anywhere.
Use **Settings → Export** now and then, and **Import** it on a new phone. Clearing Safari's
website data, or deleting the home-screen app, erases it.

## About haptics on iPhone

Safari doesn't support the web vibration API. On **iOS 18 and later** the app plays the
system haptic through a trick (toggling a hidden switch control), so you feel the wheel's
ticks; on older iOS you get the click sound only. Android vibrates normally. The
rest-timer beep can't vibrate an iPhone, and while the screen is locked it can't play at
all — that's why the app keeps the screen on during a workout (⚙ to turn off).

## Deploy to GitHub Pages

The workflow in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) publishes
the site on every push to `main`. After merging, the app is live at
`https://julienvarin.github.io/gym-log/`. If the first run asks you to enable Pages, go to
**Settings → Pages**, set **Source = GitHub Actions**, and re-run it.

## Add it to your iPhone home screen

Open the URL in **Safari** → **Share** → **Add to Home Screen**. It opens full-screen like
a native app.

## Customising

- **Training name ideas:** `nameIdeas` in `STR`.
- **Exercise ideas / body parts:** `PARTS` and `STARTERS` at the top of [`js/app.js`](js/app.js).
- **Ready-made trainings:** `READY`. **Rep range and weight jumps:** `LOW`, `TOP`, `GO_UP`.
- **Wording, in both languages:** `STR` just below.
- **Wheel steps and chips:** `FIELDS`, `WSCALE` / `PART_SCALE` (weight per body part) and `PRESETS`.
- **Colours / look:** the CSS variables at the top of [`css/style.css`](css/style.css).
- **App icon:** re-run `python3 scripts/gen_icons.py` after tweaking the colours there.
- After changing any file, bump `CACHE` in [`sw.js`](sw.js) so phones pick up the update.
