# Ready for the public

What stands between Somatic Canvas and the App Store, as of January 1, 2027. Only Nathan sends it to review, and only Nathan releases it.

**The iPhone comes first.** What its review found is in [iphone-review.md](iphone-review.md). Android waits until Nathan has a device. The domain and the website wait until
the name is final, and so does the link to the privacy policy. The iPad keeps what it has.

## Nathan decides or provides

**Needed before build 6**

- [ ] Build 5 on a real iPhone ([next-build.md](next-build.md)). After that, whether the outside testers get it
- [ ] The email somaticcanvas@nbnstack.com exists, and a message to it arrives
- [ ] A place for https://somaticcanvas.nbnstack.com, then the word to publish the website. The address does not exist yet
- [ ] The date the privacy policy starts, and whether a lawyer reads it first
- [ ] Whether the website may use pictures from a browser until there are some from a phone (`browserPictures` in `store/site/site.json`)
- [ ] Whether the button on the website invites everyone to the beta. Outside testers still get build 3, where Save does not come up after a
  change to a saved check-in, so build 5 reaches them first or the button waits

**Needed before the app goes to review**

- [ ] Build 6 on a real iPhone and a real iPad. If the iPad fails, whether it leaves the first release. Then the app has to stop offering
  itself for it, which takes another build
- [ ] The pictures for the store, taken on those two and approved
- [ ] The App Privacy answers, content rights, the medical device question, and trader status for the European Union
  ([privacy-answers.md](privacy-answers.md))
- [ ] The countries, and the price looked at once more
- [ ] The safety message read by a professional ([safety-message.md](safety-message.md))
- [ ] The Spanish of the app, the website and the store page read by someone who grew up with it ([spanish-review.md](spanish-review.md))
- [ ] The release set to manual. Today it is automatic, so the app would go public as soon as Apple approves it

## Technical work

- [ ] The website online, checked from outside, with what is under "What the place for the website needs" below
- [ ] The link to the privacy policy in Settings. Apple asks for it inside the app too (rule 5.1.1)
- [ ] The Spanish reasons for the microphone and for speech, seen on a device. They are written, and no build has them yet
- [ ] What build 5 shows on a phone, fixed
- [ ] Build 6, when Nathan says so. Apple takes only builds made with the iOS 27 SDK [from April 2027](https://developer.apple.com/app-store/submitting/)
- [ ] VoiceOver, the largest text and Reduce Motion on a device. Until then, claim none of them on the store page
- [ ] The addresses of the website saved at Apple, once they are checked
- [ ] `npm run store -- check` says that Apple has exactly what is here

Then Nathan reads the page at Apple once, from top to bottom, and sends it to review.

Optional: an app preview, accessibility labels, and a marketing address.

## Done

- [x] The app at Apple is the right one: Somatic Canvas, `com.nbnstack.emotions`, app 6854237732, team KV634PS378
- [x] Name, subtitle, description, keywords, promotional text and copyright, in English and in Spanish (Mexico)
- [x] The version at Apple says 1.0.0, like the app
- [x] Categories: Health & Fitness, then Lifestyle
- [x] The age rating questions, answered by Nathan. It comes out as 13+
- [x] The note for the reviewer, with the contact from TestFlight and no sign-in
- [x] What testers read, in both languages
- [x] Encryption: the app says that it uses none beyond what is exempt
- [x] The publisher is Nathan Nicholas, as on the store account
- [x] Build 5 is at Apple, processed, and open to internal testers

## What the place for the website needs

- https, and a page that says an address does not exist. The demo's `deploy/nginx.conf` sends every unknown address to the first page, so it does not fit as it is
- Parts of a file on request (byte ranges). Safari needs them to play the film
- Files looked up again after a change, because their names stay the same
- Compression for the pages and the fonts
- These headers, tried in Chrome with the film: `default-src 'none'; img-src 'self'; media-src 'self'; style-src 'self'; font-src 'self'; base-uri 'none';
  form-action 'none'; frame-ancestors 'none'`, with `nosniff`, a referrer policy and HSTS
- What it writes down about a visit, and for how long, so that the privacy policy can say it
