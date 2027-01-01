# Ready for the public

What stands between Somatic Canvas and the App Store, as of December 31, 2026. Only Nathan sends it to review, and only Nathan releases it.

## Done

- [x] The app at Apple is the right one: Somatic Canvas, `com.nbnstack.emotions`, app 6854237732, team KV634PS378
- [x] Name, subtitle, description, keywords, promotional text and copyright, in English and in Spanish (Mexico)
- [x] The version at Apple says 1.0.0, like the app
- [x] Categories: Health & Fitness, then Lifestyle
- [x] The age rating questions, answered by Nathan. It comes out as 13+
- [x] The note for the reviewer, with the contact from TestFlight and no sign-in
- [x] What testers read, in both languages
- [x] Encryption: the app says that it uses none beyond what is exempt

## Apple needs these, and they wait for Nathan

- [x] The publisher is Nathan Nicholas, as on the store account
- [ ] The email somaticcanvas@nbnstack.com exists, and a message to it arrives. It is proposed and not checked
- [ ] The website at https://somaticcanvas.nbnstack.com, with the privacy policy and the support page. The address is proposed and does not exist yet. Both pages are written ([store-releases.md](store-releases.md), "The website")
- [ ] The app links to its privacy policy. Apple asks for it inside the app too (rule 5.1.1), and today Settings explains privacy without a link.
  It needs the address first, then a new build
- [ ] The App Privacy answers ([privacy-answers.md](privacy-answers.md))
- [ ] Content rights, the medical device question, and trader status for the European Union
- [ ] The countries, and the price looked at once more
- [ ] Pictures from an iPhone and an iPad. The layout is ready to be judged
- [ ] The build to release, chosen for version 1.0.0

## Before the build that goes out

Build 3 should not be the public one. In it, Save does not come up when a person changes a check-in they saved before. That is fixed in `main`.

- [ ] A new build, with everything in [next-build.md](next-build.md). Nathan starts it
- [ ] That page's checks on a real iPhone, and a short look on an iPad
- [ ] VoiceOver, the largest text and Reduce Motion on a device. Until then, claim none of them on the store page
- [ ] The safety message read by a professional ([safety-message.md](safety-message.md))
- [ ] The Spanish read by someone who grew up with it ([spanish-review.md](spanish-review.md)), and the store page with it

## On the day

- [ ] Set the release to manual. Today it is automatic, so the app would go public as soon as Apple approves it
- [ ] `npm run store -- check` says that Apple has exactly what is here
- [ ] Nathan reads the page at Apple once, from top to bottom, and sends it to review

Optional: an app preview, accessibility labels, and a marketing address.
