# Designing with Claude Code on the Web

You describe what you want to see. Claude changes it, shows you pictures, and puts it on the demo so you can hold it in
your hand. You never have to read code, name a branch or run anything, and you don't have to wait for Nathan.

## Start

Open [claude.ai/code](https://claude.ai/code), choose the `emotions` repository and say what you have in mind:

- "Make the journal feel warmer. Show me three ways."
- "I drew a new picture for the empty journal. Here it is."
- "The evening sky is too pink. Try something closer to the hills."
- "What would the check-in page look like with more space around the note?"

A mood, a photo or a sketch is enough. So is "something here feels off".

## See it on your phone

> Push it to the demo when you're done.

Claude checks the change, publishes it and tells you when it is really there. That usually takes under ten minutes. Then open
[the demo](https://feelings-demo.nbnstack.com) on your phone, tap **Demo** at the top, and tap **Refresh**. If the word at
the top says **New**, there is a newer version waiting.

You can also close Claude and watch **#emotions** in Slack. It says when your change is being built, when it is published, and
**✅ Live** when the demo really shows it. The demo looks for a new version every five minutes, so from "push it" to "live"
is usually under ten. If something goes wrong it says that too, and the demo keeps the version that worked.

Do this as often as you like. Nobody has to approve it. If something in it is broken, the demo keeps showing the version
that worked, and Claude fixes it and tries again.

## Change your mind

- "I don't like that. Can we go back?"
- "Take the new cards off the demo, and keep the calendar."
- "Go back to the second one, with the colors of the third."
- "Put the old cards on the demo again."

Any idea can go and the others stay, today or next week. Taking an idea off the demo doesn't throw it away.

Sometimes two ideas change the same spot. Claude shows you both and asks which one you want to see.

## When Claude has a concern

Sometimes a change hides a button on a small phone or makes words hard to read. Claude tells you what would be lost and
shows you another way. The choice is still yours, and "show me anyway" is a fair answer.

A few ideas need Nathan first, such as changing how check-ins are saved. Claude tells you which
part that is, and does the rest.

## When you love it

There is nothing more to do. What you push to the demo and don't take back becomes part of the next version of the app. You
and Nathan play with it for a week or two, and when you are both happy, he makes the version for your phones.

If you are not sure yet, say "just let me try it on my phone". Then it is on the demo and waits for you to decide.

To see where everything stands, ask: "What have I made that isn't in the real app yet?"

## The demo and the real app

- **The demo** is for playing. Use made-up check-ins there. Nothing you do on it can harm the real app.
- **The app on your phone,** from TestFlight, is for your real check-ins. It changes only when Nathan makes a new version and
  you install it.

Each keeps its own check-ins, and neither shows the other's. New versions of the demo leave the ones you made there alone.

## Your pictures

Every picture you draw lives in `docs/design/pictures`, whether or not the app uses it yet. The app carries only the ones
it shows, so it stays quick to download. To see one in place, say "try the snail on the empty search page".
