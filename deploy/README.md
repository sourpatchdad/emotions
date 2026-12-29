# Self-hosting the web version

Every merge to `main` publishes `ghcr.io/oakstreetsolutions/emotions-web:main`
(and a `sha-<commit>` tag) through `.github/workflows/web-image.yml`. The image
is nginx serving the Expo web export on port 8080, with a `/healthz` check.

The web version is a stand-in for the phone app: the wheel, check-ins,
History, editing, sharing and the language choice all work. Check-ins are
kept in that browser's local storage, so each person and each browser has
its own history, and nothing is sent to the server. There are no haptics or
daily reminders on the web.

On an iPhone each home screen icon counts as its own browser: two icons hold
two histories, and deleting an icon deletes its check-ins. Pulling a new image
never touches them, but serving the app from a different address starts an
empty history. Settings has Save a copy and Restore a copy to keep check-ins
safe or to move them.

## Run it

The package is private like the repository. On the server, log in once with
a GitHub token that has `read:packages`:

    docker login ghcr.io -u <github-user>

Then a compose service:

    services:
      feelings-wheel:
        image: ghcr.io/oakstreetsolutions/emotions-web:main
        restart: unless-stopped
        ports:
          - "8080:8080"

Put it behind the server's HTTPS reverse proxy. HTTPS matters on phones: it
lets the page be added to the home screen and keeps browser storage reliable.

## Stay on the latest main

Pull and restart after a merge:

    docker compose pull feelings-wheel && docker compose up -d feelings-wheel

or let an updater such as Watchtower watch the `main` tag.

## Build it yourself

    docker build -t emotions-web .
    docker run --rm -p 8080:8080 emotions-web
