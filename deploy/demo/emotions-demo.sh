#!/bin/bash
# Keeps the Emotions Wheel demo on the newest image that works. It touches that one container and nothing else.
#
# Nathan installs this as /mnt/SourPatchNAS/scripts/emotions-demo.sh and a cron job runs it every minute as root.
# The copy in the repository (deploy/demo/) is the original. A change there reaches the server only when Nathan copies it.
#
#   emotions-demo.sh                   look for a newer image, and use it if it works
#   emotions-demo.sh status            what is running, and what happened last
#   emotions-demo.sh rollback          go back to the image before this one, and stay there
#   emotions-demo.sh rollback abc1234  go to the build with that name, and stay there
#   emotions-demo.sh resume            follow the newest image again, and give a refused one another try
#   emotions-demo.sh check URL [BUILD] test a running site, and change nothing
#
# A new image is tried beside the running one first. Only one that works takes its place. If it then fails there, the
# one before comes back. A refused image is written down and not tried again. docs/demo-deployments.md has the rest.
#
# Before any of that, an image has to prove where it was made. GitHub signs a statement about it that only the workflow
# "Publish the demo" on main can get (proven, below). Without that proof an image never runs here, whatever it is called.
set -uo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$PATH"

IMAGE="${DEMO_REPOSITORY:-ghcr.io/sourpatchdad/emotions-web}"
TAG="${DEMO_TAG:-demo}"
SERVICE=feelings-wheel
COMPOSE="${DEMO_COMPOSE:-/mnt/SourPatchNAS/compose/emotions/docker-compose.yml}"
STATE="${DEMO_STATE:-/mnt/SourPatchNAS/appdata/emotions-demo}"
LOG="${DEMO_LOG:-/mnt/SourPatchNAS/logs/emotions-demo/deploy.log}"
SECRETS="${DEMO_SECRETS:-/mnt/SourPatchNAS/secrets/emotions-demo}"
LIVE="${DEMO_LIVE:-http://127.0.0.1:8080}"
TRY_PORT="${DEMO_TRY_PORT:-18089}"
PUBLIC="${DEMO_PUBLIC:-https://feelings-demo.nbnstack.com}"
PATIENCE="${DEMO_PATIENCE:-40}" # seconds a new container has to answer
KEYS="${DEMO_KEYS:-https://token.actions.githubusercontent.com/.well-known/jwks}" # what GitHub signs with
KEEP=5                          # images to keep for going back
QUIET_MINUTES=15                # at most one "updated" message in this long. Failures are always sent.

# The compose file runs nothing unless this script names an image, so docker compose alone cannot start an unproven one.
export DEMO_IMAGE=named-by-emotions-demo.sh

say() {
  echo "$1"
  echo "$(TZ=America/Chicago date '+%Y-%m-%d %H:%M:%S') $1" >> "$LOG"
  if [ "$(wc -l < "$LOG")" -gt 1000 ]; then tail -n 500 "$LOG" > "$LOG.new" && mv "$LOG.new" "$LOG"; fi
}
# The same trouble every minute is one line, not sixty an hour.
say_once() {
  [ "$(cat "$STATE/last-trouble" 2>/dev/null)" = "$1" ] && return
  echo "$1" > "$STATE/last-trouble"
  say "$1"
}

# Fetches an image and prints its digest, which names exactly these bytes. A tag can be moved. A digest cannot.
pull() {
  local out
  out=$(timeout 180 docker --config "$SECRETS/docker" pull "$1") || return 1
  out=$(sed -n 's/^Digest: \(sha256:[0-9a-f]\{64\}\)$/\1/p' <<< "$out")
  [ -n "$out" ] && echo "$out"
}
label() { [ -z "$1" ] || docker image inspect -f "{{index .Config.Labels \"$2\"}}" "$1" 2>/dev/null | sed 's/^<no value>$//'; }
build_of() { label "$1" org.opencontainers.image.revision; }
short() { local b; b=$(build_of "$1"); echo "${b:0:7}" | sed 's/^$/an earlier image/'; }
# Images from before this arrangement carry no version.json, so there is no build to compare.
build_shown() { if [ -n "$(label "$1" dev.emotions.by)" ]; then build_of "$1"; fi; }
digest_of() { docker image inspect -f '{{range .RepoDigests}}{{println .}}{{end}}' "$1" 2>/dev/null | grep -F "$IMAGE@" | head -n 1 | sed 's/.*@//'; }
# Gives an image a name of its own here and prints it. When "demo" moves on to the next image, Docker may forget the one
# before, and then there would be nothing to go back to. The name comes from what is in the image, so it never changes.
keep() {
  local id
  id=$(docker image inspect -f '{{.Id}}' "$1" 2>/dev/null) || return 1
  docker tag "$id" "$IMAGE:kept-${id:7:16}" 2>/dev/null && echo "$IMAGE:kept-${id:7:16}"
}
running() {
  local id
  id=$(docker compose -f "$COMPOSE" ps -aq "$SERVICE" 2>/dev/null | head -n 1)
  if [ -n "$id" ] && [ "$(docker inspect -f '{{.State.Running}}' "$id" 2>/dev/null)" = true ]; then
    keep "$(docker inspect -f '{{.Image}}' "$id")"
  fi
}

# Did "Publish the demo" on main make this image? The workflow asks GitHub for an identity token whose audience is the
# image's digest and leaves it beside the image, under the tag proof-DIGEST. GitHub signs it and fills in who asked. A
# workflow on another branch gets one that says so. The token is of no use to anyone else, and there is no key to keep.
# Prints what is wrong. Its expiry is not looked at: it says where an image was made, and that stays true.
proven() {
  local digest=$1 token keys
  grep -qxF "$digest" "$STATE/proven" && return 0
  pull "$IMAGE:proof-${digest#sha256:}" > /dev/null 2>&1 || { echo "it has no proof of where it was made"; return 1; }
  token=$(label "$IMAGE:proof-${digest#sha256:}" dev.emotions.proof)
  docker image rm "$IMAGE:proof-${digest#sha256:}" > /dev/null 2>&1
  keys=$(curl -fsS -m 15 "$KEYS" 2>/dev/null) || { echo "GitHub's keys could not be fetched"; return 1; }
  TOKEN="$token" KEYS="$keys" DIGEST="$digest" python3 -I -c '
import base64, hashlib, json, os, sys
def stop(why):
    print(why)
    sys.exit(1)
def raw(text):
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
try:
    head, body, signature = os.environ["TOKEN"].split(".")
    kind, said = json.loads(raw(head)), json.loads(raw(body))
    key = next(k for k in json.loads(os.environ["KEYS"])["keys"] if k["kid"] == kind["kid"] and k["kty"] == "RSA")
    n, e, signed = int.from_bytes(raw(key["n"]), "big"), int.from_bytes(raw(key["e"]), "big"), raw(signature)
except Exception:
    stop("its proof cannot be read, or GitHub no longer has the key it was signed with")
# RS256 and nothing else, compared whole (RFC 8017, 8.2.2).
size = (n.bit_length() + 7) // 8
tail = bytes.fromhex("3031300d060960864801650304020105000420") + hashlib.sha256((head + "." + body).encode()).digest()
good = b"\x00\x01" + b"\xff" * (size - len(tail) - 3) + b"\x00" + tail
number = int.from_bytes(signed, "big")
if kind.get("alg") != "RS256" or size < 256 or len(signed) != size or number >= n or pow(number, e, n).to_bytes(size, "big") != good:
    stop("its proof was not signed by GitHub")
workflow = "sourpatchdad/emotions/.github/workflows/demo-publish.yml@refs/heads/main"
wanted = {
    "iss": "https://token.actions.githubusercontent.com",
    "aud": "emotions-demo@" + os.environ["DIGEST"],
    "repository_id": "1238059951",
    "repository_owner_id": "181589705",
    "workflow_ref": workflow,
    "job_workflow_ref": workflow,
    "ref": "refs/heads/main",
    "event_name": "workflow_run",
    "runner_environment": "github-hosted",
}
for name, value in wanted.items():
    if said.get(name) != value:
        stop("its proof is about something else (%s)" % name)
' || return 1
  { tail -n 199 "$STATE/proven"; echo "$digest"; } > "$STATE/proven.new" && mv "$STATE/proven.new" "$STATE/proven"
}

# Optional. The address is one line in $SECRETS/slack-webhook, which only root can read. No file, no messages.
tell() {
  local kind=$1 title=$2 words=$3 build=$4 hook now last
  hook=$(cat "$SECRETS/slack-webhook" 2>/dev/null)
  [ -n "$hook" ] || return 0
  if [ "$kind" = updated ]; then
    now=$(date +%s)
    last=$(cat "$STATE/told" 2>/dev/null || echo 0)
    [ $((now - last)) -ge $((QUIET_MINUTES * 60)) ] || return 0
    echo "$now" > "$STATE/told"
  fi
  # The words come from a commit, so they are handed over as data and never as part of a command.
  TITLE="$title" WORDS="$words" BUILD="$build" PUBLIC="$PUBLIC" python3 -c '
import json, os
def plain(name):
    return os.environ[name].replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")[:200]
print(json.dumps({"text": "*Emotions Wheel: %s*\n%s\nBuild: %s\n<%s|Open demo>" % (plain("TITLE"), plain("WORDS"), plain("BUILD"), os.environ["PUBLIC"])}))
' | curl -fsS -m 10 -o /dev/null -H 'content-type: application/json' --data-binary @- "$hook" 2>/dev/null || say "The Slack message was not sent."
}

# Is this really the app? A server that answers can still be handing out a broken page. Prints what is wrong.
check() {
  local url=$1 build=${2:-} until page scripts src got
  until=$((SECONDS + PATIENCE))
  until [ "$(curl -fsS -m 5 "$url/healthz" 2>/dev/null)" = ok ]; do
    [ "$SECONDS" -lt "$until" ] || { echo "it did not answer within $PATIENCE seconds"; return 1; }
    sleep 1
  done
  if [ -n "$build" ]; then
    grep -qF "\"build\":\"$build\"" <<< "$(curl -fsS -m 5 "$url/version.json" 2>/dev/null)" || { echo "it is not build ${build:0:7}"; return 1; }
  fi
  page=$(curl -fsS -m 5 "$url/" 2>/dev/null) || { echo "the page did not open"; return 1; }
  grep -q 'id="root"' <<< "$page" || { echo "the page is not the app"; return 1; }
  curl -fsS -m 5 -o /dev/null "$url/manifest.webmanifest" 2>/dev/null || { echo "the manifest is missing"; return 1; }
  scripts=$(grep -o '<script[^>]*src="/[^"]*"' <<< "$page" | sed 's/.*src="//; s/"$//')
  [ -n "$scripts" ] || { echo "the page has no scripts"; return 1; }
  while IFS= read -r src; do
    got=$(curl -fsS -m 20 -o /dev/null -w '%{content_type} %{size_download}' "$url$src" 2>/dev/null) || { echo "$src is missing"; return 1; }
    [[ "$got" == *javascript* ]] || { echo "$src is not a script"; return 1; }
    [ "${got##* }" -gt 1000 ] || { echo "$src is empty"; return 1; }
  done <<< "$scripts"
}

# The same limits as the compose file, on a port only this server can reach. Prints what is wrong.
try_beside() {
  local name=feelings-demo-try ok=1
  docker rm -f "$name" > /dev/null 2>&1
  if docker run -d --name "$name" --user 101:101 --read-only --cap-drop ALL \
    --security-opt no-new-privileges:true --memory 128m --pids-limit 64 --cpus 0.5 \
    --tmpfs /tmp:size=16m,uid=101,gid=101 --tmpfs /run:size=1m,uid=101,gid=101 --tmpfs /var/cache/nginx:size=16m,uid=101,gid=101 \
    -p "127.0.0.1:$TRY_PORT:8080" "$1" > /dev/null 2>&1; then
    check "http://127.0.0.1:$TRY_PORT" "$(build_of "$1")"
    ok=$?
  else
    echo "it did not start"
  fi
  docker rm -f "$name" > /dev/null 2>&1
  return $ok
}

use() { DEMO_IMAGE="$1" timeout 120 docker compose -f "$COMPOSE" up -d --no-deps --pull never "$SERVICE" > /dev/null 2>&1; }

remember() {
  { grep -vxF "$1" "$STATE/history"; echo "$1"; } > "$STATE/history.new"
  mv "$STATE/history.new" "$STATE/history"
  # Lets go of this app's own older images only, and never forces one away.
  while [ "$(wc -l < "$STATE/history")" -gt "$KEEP" ]; do
    docker image rm "$(head -n 1 "$STATE/history")" > /dev/null 2>&1
    sed -i 1d "$STATE/history"
  done
}
refuse() { echo "$1 $(date -u +%FT%TZ) $2" >> "$STATE/refused"; }

# Puts a new image in the place of the one before, or leaves that one there. Each way it can end is in the log.
swap() {
  local new=$1 old=$2 build who what why
  build=$(short "$new")
  who=$(label "$new" dev.emotions.by)
  what=$(label "$new" dev.emotions.what)
  if ! why=$(try_beside "$new"); then
    refuse "$new" "$why"
    say "REFUSED $build: $why. The demo stays on $(short "$old")."
    tell failed "Demo not updated" "The new version did not work, so the demo is unchanged: $why." "$build"
    return 1
  fi
  why="it did not start"
  if use "$new" && why=$(check "$LIVE" "$(build_of "$new")"); then
    if [ -n "$old" ] && [ "$old" != "$new" ]; then echo "$old" > "$STATE/previous"; remember "$old"; fi
    remember "$new"
    rm -f "$STATE/last-trouble"
    say "LIVE $build by ${who:-someone}: ${what:-a new version}. Before it: $(short "$old"). $(digest_of "$new")"
    tell updated "Demo updated" "${who:-Someone}: ${what:-a new version}" "$build"
    return 0
  fi
  refuse "$new" "$why"
  if [ -n "$old" ] && use "$old" && check "$LIVE" "$(build_shown "$old")" > /dev/null; then
    say "PUT BACK $(short "$old"), because $build failed in its place: $why."
    tell failed "Demo put back" "The new version failed, so the one before it is back: $why." "$build"
    return 1
  fi
  say "DOWN: $build failed ($why) and the one before it did not come back. Run: emotions-demo.sh status"
  tell failed "Demo is down" "A new version failed and the one before it did not come back. Nathan has to look." "$build"
  return 2
}

update() {
  local new up old digest why
  [ ! -e "$STATE/hold" ] || return 0
  # First, so the image in use has its own name before the newest one takes the shared one.
  up=$(running)
  digest=$(pull "$IMAGE:$TAG" 2> "$STATE/pull-error") || { say_once "The newest image could not be fetched: $(tail -n 1 "$STATE/pull-error" | cut -c1-200)"; return 1; }
  new=$(keep "$IMAGE@$digest")
  old=${up:-$(tail -n 1 "$STATE/history")}
  [ -n "$new" ] || { say_once "The newest image was fetched and is not here."; return 1; }
  [ "$new" != "$up" ] || return 0
  if grep -qF "$new " "$STATE/refused"; then
    # The newest is known not to work. If nothing is up at all, the last one that worked is.
    if [ -z "$up" ] && [ -n "$old" ]; then use "$old" && say_once "STARTED $(short "$old") again, because nothing was running."; fi
    return 0
  fi
  if [ -n "$(build_shown "$up")" ] && [[ "$(label "$new" org.opencontainers.image.created)" < "$(label "$up" org.opencontainers.image.created)" ]]; then
    say_once "The image called $TAG is older than the one running. Nothing changed."
    return 0
  fi
  if ! why=$(proven "$digest"); then
    # Asked again each minute, because GitHub or the registry may only be slow. It never runs before the answer is yes.
    say_once "NOT PROVEN ${digest:7:12}: $why. The demo stays on $(short "$old")."
    return 1
  fi
  swap "$new" "$old"
}

rollback() {
  local to old digest why
  if [ -n "${1:-}" ]; then
    [[ "$1" =~ ^[0-9a-f]{7,40}$ ]] || { echo "Name a build by its first 7 characters, such as abc1234."; return 1; }
    to="$IMAGE:demo-${1:0:7}"
    digest=$(pull "$to" 2> /dev/null) || { echo "There is no build ${1:0:7}, or it could not be fetched."; return 1; }
    why=$(proven "$digest") || { echo "Build ${1:0:7} stays off: $why."; return 1; }
    to=$(keep "$IMAGE@$digest")
  else
    to=$(cat "$STATE/previous" 2>/dev/null)
    [ -n "$to" ] || { echo "There is no earlier build to go back to."; return 1; }
  fi
  old=$(running)
  if [ "$to" != "$old" ] && ! { use "$to" && check "$LIVE" "$(build_shown "$to")"; }; then
    say "$(short "$to") did not come up. Putting $(short "$old") back."
    [ -n "$old" ] && use "$old" && check "$LIVE"
    return 1
  fi
  date -u +%FT%TZ > "$STATE/hold"
  if [ -n "$old" ] && [ "$to" != "$old" ]; then echo "$old" > "$STATE/previous"; fi
  remember "$to"
  say "HELD on $(short "$to") by hand. Before it: $(short "$old"). To follow the newest again: emotions-demo.sh resume"
}

status() {
  local now
  now=$(running)
  if [ -n "$now" ]; then
    echo "Running: $(short "$now"), $(label "$now" dev.emotions.by): $(label "$now" dev.emotions.what)"
    echo "         $(digest_of "$now")"
    if why=$(check "$LIVE" "$(build_shown "$now")"); then echo "         The site works."; else echo "         The site does not work: $why"; fi
  else
    echo "Running: nothing"
  fi
  if [ -s "$STATE/previous" ]; then echo "Before:  $(short "$(cat "$STATE/previous")")"; fi
  if [ -e "$STATE/hold" ]; then echo "Held since $(cat "$STATE/hold"). To follow the newest again: emotions-demo.sh resume"; fi
  echo
  tail -n 8 "$LOG" 2>/dev/null
}

# One at a time, whether cron or a person started it.
alone() {
  mkdir -p "$STATE" "$(dirname "$LOG")"
  touch "$STATE/refused" "$STATE/history" "$STATE/proven" "$LOG"
  exec 9> "$STATE/lock"
  flock -w "$1" 9 && return
  [ "$1" = 0 ] || echo "Another run is busy. Try again in a minute."
  exit 0
}

case "${1:-update}" in
  update) alone 0; update ;;
  rollback) alone 180; rollback "${2:-}" ;;
  resume) alone 180; rm -f "$STATE/hold" "$STATE/last-trouble"; : > "$STATE/refused"; say "RESUMED by hand."; update ;;
  status) status ;;
  check)
    [ -n "${2:-}" ] || { echo "Which address?"; exit 2; }
    if why=$(check "$2" "${3:-}"); then echo "It works."; else echo "It does not work: $why."; exit 1; fi ;;
  *) sed -n '7,12p' "$0"; exit 2 ;;
esac
