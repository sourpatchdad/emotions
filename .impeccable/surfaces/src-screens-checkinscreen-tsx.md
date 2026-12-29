---
version: 1
slug: "src-screens-checkinscreen-tsx"
primary_target: "src/screens/CheckInScreen.tsx"
related_targets: ["src/screens/HistoryScreen.tsx"]
---

# Check-in and History (native app, iOS + Android)

Mode: Operate. Established world (May 2026 prototype), extended, not replaced. Code-led; no image generation in this session.

Audience and job: one person, often in a charged moment, names a feeling and a body signal with one thumb, optionally adds who, what and where, and saves privately on the device. Later they browse History by day and may share a day, week or month as a picture, a PDF or plain text.

## Direction contract

THESIS: The dial is the interface. A three-ring watercolor wheel anchored at the thumb, with one calm sheet of paper above it that names what the thumb is on. It refuses the category default of a mood list, emoji scale or form.

OWN-WORLD: Warm paper ground (#fbfaf7, dark #17140f), ink text, Fraunces for the one big name and screen titles, platform UI font for everything else. Color comes only from the wheel's continuous OKLCH spectrum and marks data (segments, dots, swatches), never decoration. Hairline pills for secondary controls, ink-filled pill for the one primary action.

STORY: The person understands where to start (feeling or body), reads a plain description of each choice, sees their path as chips, logs it, and finds it again in History, private to the phone.

FIRST VIEWPORT: Top: the moment being logged as the Fraunces title ("Tuesday morning"). Below: the week, each day a small wheel in the colors of its feelings. Then the panel: a pill per feeling and one line or one action. Along the wheel's edge: sunrise, sun, moon and all day on an arc. Bottom 40 to 50 percent: the wheel, center on the bottom edge above the tab bar, outer ring running off both sides. "Add the details" appears once every feeling has its body signal.

FORM: Extension of the incumbent world; no concept roll. seed: none (pinned) "Refine the prototype world" (user's answer).

Signature interaction: drag to spin with momentum, tap any ring to add a feeling. Picks keep their color while the rest steps back, and the chosen day's small wheel fills in. Screen readers get the same wheel as one adjustable control. Reduce Motion removes spin momentum, pulses and springs.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
