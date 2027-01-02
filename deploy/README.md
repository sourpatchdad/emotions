# Self-hosting the web version

`ghcr.io/sourpatchdad/emotions-web:main` (and a `sha-<commit>` tag) comes from
`.github/workflows/web-image.yml`. Every merge to `main` runs its checks. It publishes only when someone starts "Web image" by hand on
`main`, because nobody runs this image today. If a check fails, nothing is published. The image
is nginx serving the Expo web export on port 8080, with a `/healthz` check.

The demo at https://feelings-demo.nbnstack.com is a different image, `emotions-web:demo`. It holds `main` and the experiments
being tried, and the server keeps it up to date by itself: [docs/demo-deployments.md](../docs/demo-deployments.md). This page
is about hosting the stable web version.

The web version does what the phone app does: the wheel, the journal, patterns,
sharing, saved copies and settings. Check-ins are kept in that browser
(IndexedDB), so each person and each browser has its own journal, and nothing is
sent to the server. There are no haptics or
daily reminders on the web.

On an iPhone each home screen icon counts as its own browser: two icons hold
two histories, and deleting an icon deletes its check-ins. Pulling a new image
never touches them, but serving the app from a different address starts an
empty journal. Settings has Save a copy and Restore a copy to keep check-ins
safe or to move them.

## Run it

The package is private like the repository. On the server, log in once with
a GitHub token that has `read:packages`:

    docker login ghcr.io -u <github-user>

Then a compose service:

    services:
      feelings-wheel:
        image: ghcr.io/sourpatchdad/emotions-web:main
        restart: unless-stopped
        ports:
          - "8080:8080"

Put it behind the server's HTTPS reverse proxy. HTTPS matters on phones: it
lets the page be added to the home screen and keeps browser storage reliable.

## Stay on the latest main

Start "Web image" by hand on `main`. Then pull and restart:

    docker compose pull feelings-wheel && docker compose up -d feelings-wheel

or let an updater such as Watchtower watch the `main` tag.

## Going back to an earlier image

The first image with Journal and Patterns moves check-ins to a new place in the browser. An image from before it
shows only what was there before the move. Nothing is lost, and everything shows again with the newer image, but it looks
like loss to the person using it, and what they change meanwhile may not come along. Fix the newer version instead
of going back past that point.

## Build it yourself

    docker build -t emotions-web .
    docker run --rm -p 8080:8080 emotions-web
