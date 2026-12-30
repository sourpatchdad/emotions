# Designing with Claude Code on the Web

You describe what you want to see. Claude changes it, shows you pictures and takes care of the rest. You never
have to read code, name a branch or run anything.

## Start

Open [claude.ai/code](https://claude.ai/code), choose the `emotions` repository and say what you have in mind:

- "Make the journal feel warmer. Show me three ways."
- "I drew a new picture for the empty journal. Here it is."
- "The evening sky is too pink. Try something closer to the hills."
- "Give the wheel more room on the check-in screen."
- "What would the check-in page look like with more space around the note?"

A mood, a photo or a sketch is enough. So is "something here feels off".

## Look

Claude shows you the screen on a usual phone in light and dark, and on a small phone in Spanish. If it only
describes the change, say "show me". If you can't see the pictures, say so, and ask it to send them another way.

Good things to ask:

- "Show me before and after."
- "What does this look like with five feelings and a long note?"
- "Go back to the second one, with the colors of the third."
- "Undo that."

## When Claude has a concern

Sometimes a change hides a button on a small phone or makes words hard to read. Claude tells you what would be lost and
shows you another way. The choice is still yours, and "show me anyway" is a fair answer.

Some ideas change more than the look: a new feeling, something new to save, a new permission. Claude does the
visual part and writes the rest down for Nathan.

## Finish

Say:

> I'm happy with this. Save it to my branch and let Nathan review it.

Claude runs the checks, saves the work under your name and tells you what the branch is called. You can close
the session, come back later and say "go on with my journal colors".

## Where you will see it

- **Here, with Claude,** is for trying things. Change your mind as often as you like.
- **The web demo** shows a change after Nathan brings it in. Use it to see how everything works together. It says "Demo" at
  the top of each page.
- **The app on your phone,** from TestFlight, is for your real check-ins. It changes only when Nathan makes a new build and
  you install it, so it can be behind the demo for a while.

The demo and your phone each keep their own check-ins, and neither shows the other's. Use made-up ones in the demo.

## Your pictures

Every picture you draw lives in `docs/design/pictures`, whether or not the app uses it yet. The app carries only the ones
it shows, so it stays quick to download. To see one in place, say "try the snail on the empty search page".
