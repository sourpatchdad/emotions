#!/bin/bash
# Keeps the Emotions Wheel demo on the newest image that works. It touches that one container and nothing else.
#
# Nathan installs this as /mnt/SourPatchNAS/scripts/emotions-demo.sh and a cron job runs it every five minutes as root.
# The copy in the repository (deploy/demo/) is the original. A change there reaches the server only when Nathan copies it.
#
#   emotions-demo.sh                   look for a newer image, and use it if it works
#   emotions-demo.sh status            what is running, and what happened last
#   emotions-demo.sh rollback          go back to the image before this one, and stay there
#   emotions-demo.sh rollback abc1234  go to the build with that name, and stay there
#   emotions-demo.sh resume            follow the newest image again, and give a refused one another try
#   emotions-demo.sh check URL [BUILD] test a running site, and change nothing
#   emotions-demo.sh hello             say hello in Slack, to see that it arrives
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

# The compose file runs nothing unless this script names an image, so docker compose alone cannot start an unproven one.
export DEMO_IMAGE=named-by-emotions-demo.sh

say() {
  echo "$1"
  echo "$(TZ=America/Chicago date '+%Y-%m-%d %H:%M:%S') $1" >> "$LOG"
  if [ "$(wc -l < "$LOG")" -gt 1000 ]; then tail -n 500 "$LOG" > "$LOG.new" && mv "$LOG.new" "$LOG"; fi
}
# The same trouble at every look is one line, not twelve an hour.
say_once() {
  [ "$(cat "$STATE/last-trouble" 2>/dev/null)" = "$1" ] && return
  echo "$1" > "$STATE/last-trouble"
  say "$1"
}

# Why a program failed, from its code and what it said. Never empty, so a line in the log always says something.
reason() {
  local code=$1 said
  said=$(sed -E "/^Run '.*--help'/d; /^[[:space:]]*$/d; s/ ?\(?[0-9a-f]{64}\)?//g" <<< "$2" | tail -n 1 | cut -c1-300)
  if [ "$code" = 124 ]; then echo "it took too long"
  elif [ "$code" -gt 128 ]; then echo "something on this server ended it with signal $((code - 128)) (9 is sudo or a full memory: look for a line from sudo on the screen, or run dmesg)"
  else echo "${said:-it ended with code $code and did not say why}"; fi
}

# Asks the registry about an image without fetching it, so nothing is unpacked here before it is known where it was made.
#   registry digest TAG           prints the digest, which names exactly these bytes. A tag can be moved. A digest cannot
#   registry label REF NAME       prints one of the image's labels
#   registry proof DIGEST         prints "proven", or says why not (proven, below)
# Every answer is small and has a limit, because anyone who can push an image could have written it.
# The program and all it reads go in through files and the network, never as an argument or a setting: under TrueNAS's sudo
# a program that gets a single one longer than 4096 bytes is killed, and GitHub's keys are longer.
registry() {
  FOLDER="$SECRETS/docker" IMAGE="$IMAGE" KEYS="$KEYS" timeout 60 python3 -I - "$@" <<'PY'
import base64, hashlib, json, os, sys, urllib.error, urllib.request
host, name = os.environ["IMAGE"].split("/", 1)
site = ("http://" if host.startswith("localhost:") else "https://") + host
def get(url, more={}, secret=None, stay=False):
    ask = urllib.request.Request(url, headers=more)
    # Not sent on when the registry points to another address for the content.
    if secret: ask.add_unredirected_header("Authorization", secret)
    with urllib.request.urlopen(ask, timeout=15) as answer:
        if stay and answer.geturl() != url: raise ValueError("it points to another address")
        got = answer.read(1000001)
    if len(got) > 1000000: raise ValueError("the answer is too large")
    return got
def said(wrong):
    # Never the request itself, which carries the token.
    return "%s %s" % (type(wrong).__name__, str(wrong)[:150])
try:
    secret = None
    if site.startswith("https"):
        with open(os.environ["FOLDER"] + "/config.json") as file: saved = json.load(file)["auths"][host]["auth"]
        secret = "Bearer " + json.loads(get(site + "/token?service=" + host + "&scope=repository:" + name + ":pull", secret="Basic " + saved))["token"]
    def part(kind, ref):
        got = get("%s/v2/%s/%s/%s" % (site, name, kind, ref), {"Accept": ", ".join("application/vnd." + k for k in ("oci.image.index.v1+json", "oci.image.manifest.v1+json", "docker.distribution.manifest.list.v2+json", "docker.distribution.manifest.v2+json"))}, secret)
        digest = "sha256:" + hashlib.sha256(got).hexdigest()
        if ref.startswith("sha256:") and ref != digest: raise ValueError("the content is not what its digest says")
        return digest, json.loads(got)
    def label(ref, name):
        about = part("manifests", ref)[1]
        if "manifests" in about:
            about = part("manifests", next(m["digest"] for m in about["manifests"] if m.get("platform", {}).get("os") != "unknown"))[1]
        return (part("blobs", about["config"]["digest"])[1].get("config", {}).get("Labels") or {}).get(name, "")
    if sys.argv[1] == "digest": print(part("manifests", sys.argv[2])[0])
    if sys.argv[1] == "label": print(label(sys.argv[2], sys.argv[3]))
    if sys.argv[1] != "proof": sys.exit()
    digest = sys.argv[2]
    try:
        token = label("proof-" + digest[7:], "dev.emotions.proof")
    except urllib.error.HTTPError as wrong:
        sys.exit("it has no proof of where it was made" if wrong.code == 404 else "the registry did not hand over its proof: " + said(wrong))
except Exception as wrong:
    sys.exit(said(wrong))

def raw(text):
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
try:
    keys = json.loads(get(os.environ["KEYS"], stay=True))["keys"]
except Exception as wrong:
    sys.exit("GitHub's keys could not be fetched: " + said(wrong))
try:
    head, body, signature = token.split(".")
    kind, claims = json.loads(raw(head)), json.loads(raw(body))
    signed, kid = raw(signature), kind["kid"]
except Exception as wrong:
    sys.exit("its proof cannot be read: " + said(wrong))
try:
    key = next(k for k in keys if k["kid"] == kid and k["kty"] == "RSA")
    n, e = int.from_bytes(raw(key["n"]), "big"), int.from_bytes(raw(key["e"]), "big")
except StopIteration:
    sys.exit("GitHub no longer has the key its proof was signed with, so publish it again")
except Exception as wrong:
    sys.exit("GitHub's keys cannot be read: " + said(wrong))
try:
    # RS256 and nothing else, compared whole (RFC 8017, 8.2.2).
    size = (n.bit_length() + 7) // 8
    tail = bytes.fromhex("3031300d060960864801650304020105000420") + hashlib.sha256((head + "." + body).encode()).digest()
    good = b"\x00\x01" + b"\xff" * (size - len(tail) - 3) + b"\x00" + tail
    number = int.from_bytes(signed, "big")
    if kind.get("alg") != "RS256" or size < 256 or len(signed) != size or number >= n or pow(number, e, n).to_bytes(size, "big") != good:
        sys.exit("its proof was not signed by GitHub")
    workflow = "sourpatchdad/emotions/.github/workflows/demo-publish.yml@refs/heads/main"
    wanted = {
        "iss": "https://token.actions.githubusercontent.com",
        "aud": "emotions-demo@" + digest,
        "repository_id": "1238059951",
        "repository_owner_id": "181589705",
        "workflow_ref": workflow,
        "job_workflow_ref": workflow,
        "ref": "refs/heads/main",
        "event_name": "workflow_run",
        "runner_environment": "github-hosted",
    }
    for name, value in wanted.items():
        if claims.get(name) != value:
            sys.exit("its proof is about something else (%s)" % name)
except Exception as wrong:
    sys.exit("its proof could not be checked: " + said(wrong))
print("proven")
PY
}
# Only for a digest that is proven. Prints the name the image has here, or what went wrong.
fetch() {
  local said
  said=$(timeout 180 docker --config "$SECRETS/docker" pull -q "$IMAGE@$1" 2>&1) || { reason $? "$said"; return 1; }
  keep "$IMAGE@$1" || { echo "Docker has it, but could not give it a name"; return 1; }
}
label() { [ -z "$1" ] || docker image inspect -f "{{index .Config.Labels \"$2\"}}" "$1" 2>/dev/null | sed 's/^<no value>$//'; }
build_of() { label "$1" org.opencontainers.image.revision; }
short() { local b; b=$(build_of "$1"); echo "${b:0:7}" | sed 's/^$/an earlier image/'; }
# Images from before this arrangement carry no version.json, so there is no build to compare.
build_shown() { if [ -n "$(label "$1" dev.emotions.by)" ]; then build_of "$1"; fi; }
digests_of() { docker image inspect -f '{{range .RepoDigests}}{{println .}}{{end}}' "$1" 2>/dev/null | grep -F "$IMAGE@" | sed 's/.*@//'; }
# Gives an image a name of its own here and prints it. When "demo" moves on to the next image, Docker may forget the one
# before, and then there would be nothing to go back to. The name comes from what is in the image, so it never changes.
keep() {
  local id
  id=$(docker image inspect -f '{{.Id}}' "$1" 2>/dev/null) || return 1
  docker tag "$id" "$IMAGE:kept-${id:7}" 2>/dev/null && echo "$IMAGE:kept-${id:7}"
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
# Prints what is wrong, whatever that is. Its expiry is not looked at: it says where an image was made, and that stays true.
# Only the word "proven" together with a good ending counts as yes. Anything else is a no.
proven() {
  local digest=$1 said code
  grep -qxF "$digest" "$STATE/proven" && return 0
  said=$(registry proof "$digest" 2>&1); code=$?
  if [ $code -gt 123 ]; then echo "the check itself did not finish, which says nothing about the image: $(reason $code "$said")"; return 1; fi
  if [ $code != 0 ] || [ "$said" != proven ]; then reason $code "$said"; return 1; fi
  said=$({ { tail -n 199 "$STATE/proven"; echo "$digest"; } > "$STATE/proven.new" && mv -f "$STATE/proven.new" "$STATE/proven"; } 2>&1) ||
    { echo "its proof is good, but that could not be written down in $STATE: $(reason 1 "$said")"; return 1; }
}

# Tells Slack, if there is an address: one line in $SECRETS/slack-webhook, which only root can read. No file, no messages.
#   tell KIND [IMAGE] [SINCE]     who, what and which commit come from the labels of a proven image, and from nowhere else
# SINCE is the build Slack heard of last. When several versions arrived after it, "Live" names each change with who made it.
# Nothing here waits for Slack or depends on it. No reason, path or line of the log is ever sent: those stay in the log.
# Ends with 1 only when the message surely did not arrive, so that it can be sent later. After silence it may have, and a
# second one would say the same thing twice.
tell() {
  local kind=$1 image=${2:-} since=${3:-} hook ref code
  hook=$(tr -d '[:space:]' < "$SECRETS/slack-webhook" 2>/dev/null)
  [ -n "$hook" ] && [ -z "${DEMO_QUIET:-}" ] || return 0
  ref=$(label "$image" dev.emotions.commit)
  # The words come from a commit, so they are handed over as data and never as part of a command. The address is not in
  # the list of what runs, where others on this server could read it. The versions go in by the pipe: together they can be
  # longer than TrueNAS's sudo lets one value be.
  label "$image" dev.emotions.versions | KIND="$kind" BY="$(label "$image" dev.emotions.by | cut -c1-200)" WHAT="$(label "$image" dev.emotions.what | cut -c1-1000)" \
    REF="${ref:-$(build_of "$image")}" SINCE="$since" PUBLIC="$PUBLIC" python3 -I -c '
import json, os, sys, unicodedata
def plain(text, most):
    text = "".join(" " if c == chr(96) or unicodedata.category(c) in ("Cc", "Cf", "Cs") else c for c in str(text))
    text = " ".join(text.split())
    if len(text) > most: text = text[:most - 1].rstrip() + "\u2026"
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
env = os.environ
def said(by, what, ref): return plain(by, 40), plain(what, 160), plain(ref, 40)[:7]
by, what, ref = said(env["BY"], env["WHAT"], env["REF"])
public = "<%s>" % env["PUBLIC"]
news = []
if env["KIND"] == "live" and env["SINCE"]:
    try:
        versions = json.load(sys.stdin)
        n = [v["build"] for v in versions].index(env["SINCE"])
        news = [said(c["by"], c["what"], c["commit"]) for v in versions[:n] for c in v["changes"]][::-1]
    except Exception: news = []
names = list(dict.fromkeys(c[0] for c in news)) if len(news) > 1 else [by]
if len(news) == 1: by, what, ref = news[0]; names = [by]
whose = (", ".join(x + "\u2019s" for x in names[:-1]) + " and " if names[1:] else "") + names[-1] + "\u2019s changes" if by else "The new version"
are, were = ("are", "were") if by else ("is", "was")
sign, title, words = {
    "live": ("\u2705", "Live", "%s %s live." % (whose, are)),
    "failed": ("\u26a0\ufe0f", "Deployment failed", "%s couldn\u2019t be deployed. The previous working version remains available." % whose),
    "back": ("\u21a9\ufe0f", "Rolled back", "%s didn\u2019t work in place, so the demo was restored to the previous working version." % whose),
    "held": ("\u21a9\ufe0f", "Rolled back", "The demo was restored to a previous working version. It stays there until Nathan turns updates on again."),
    "unseen": ("\u26a0\ufe0f", "Not visible yet", "%s %s on the server, but the web address does not show it yet. Nathan has to look." % (whose, are)),
    "waiting": ("\u26a0\ufe0f", "Deployment failed", "The server cannot take a new version right now. The previous working version remains available, and it keeps trying."),
    "down": ("\u26a0\ufe0f", "The demo is down", "No version of it starts on the server. Nathan has to look."),
    "hello": ("\U0001f44b", "Connected", "The demo\u2019s server can post here. It will say when a new version is live, and when one didn\u2019t work."),
}[env["KIND"]]
lines = [sign + " *" + title + "*", words]
if len(news) > 1: lines += ["> %s: %s %s" % (x, y, chr(96) + z + chr(96)) for x, y, z in news]
else:
    if what and by: lines.append("> " + what)
    if ref: lines.append(chr(96) + ref + chr(96))
if env["KIND"] in ("live", "held", "hello"): lines.append(public)
print(json.dumps({"text": "\n".join(lines), "unfurl_links": False, "unfurl_media": False}))
' | curl -fsS -m 10 -o /dev/null -H 'content-type: application/json' --data-binary @- -K <(printf 'url = "%s"\n' "$hook") 2>/dev/null
  code=$?
  [ $code != 0 ] || return 0
  say_once "The Slack message was not sent (curl ended with $code). The demo is not affected."
  # No address, no connection, or a clear no from Slack.
  case $code in 5 | 6 | 7 | 22 | 35 | 60) return 1 ;; *) return 0 ;; esac
}

# "Live" is said only after the public address itself shows the new version, and once. "untold" holds the image until then,
# and "told" the build that was announced last, so that nothing which arrived since then goes unsaid.
announce() {
  local image looks since
  [ -s "$STATE/untold" ] || return 0
  read -r image looks < "$STATE/untold"
  # Another one took its place, or it was more than an hour ago.
  if [ "$image" != "$(running)" ] || [ "$looks" -ge 12 ]; then rm -f "$STATE/untold"; return 0; fi
  if check "$PUBLIC" "$(build_shown "$image")" > /dev/null; then
    since=$(cat "$STATE/told" 2>/dev/null) || since=$(short "$(cat "$STATE/previous" 2>/dev/null)")
    if tell live "$image" "$since"; then short "$image" > "$STATE/told"; rm -f "$STATE/untold"; return 0; fi
  else
    say_once "NOT SEEN YET: $(short "$image") runs, but $PUBLIC does not show it."
    [ "$looks" != 1 ] || tell unseen "$image"
  fi
  echo "$image $((looks + 1))" > "$STATE/untold"
}
# Trouble that may pass by itself. Slack hears of it once, when it is still there at the third look in a row.
stuck() {
  local was="" looks=0
  # While nothing runs, that is the trouble, and not whatever else is wrong too.
  [ -z "${down:-}" ] || [ "$1" = down ] || return 0
  read -r was looks 2>/dev/null < "$STATE/stuck"
  [ "$was" = "$1" ] || looks=0
  looks=$((looks + 1))
  if [ "$looks" = 3 ] && ! tell "${2:-waiting}" "${3:-}"; then looks=2; fi
  echo "$1 $looks" > "$STATE/stuck"
}
all_well() { [ -n "${down:-}" ] || rm -f "$STATE/last-trouble" "$STATE/stuck"; }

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
  page=$(curl -fsS -m 5 --max-filesize 1000000 "$url/" 2>/dev/null) || { echo "the page did not open"; return 1; }
  grep -q 'id="root"' <<< "$page" || { echo "the page is not the app"; return 1; }
  curl -fsS -m 5 -o /dev/null "$url/manifest.webmanifest" 2>/dev/null || { echo "the manifest is missing"; return 1; }
  scripts=$(grep -o '<script[^>]*src="/[^"]*"' <<< "$page" | sed 's/.*src="//; s/"$//')
  [ -n "$scripts" ] || { echo "the page has no scripts"; return 1; }
  [ "$(wc -l <<< "$scripts")" -le 20 ] || { echo "the page has more than 20 scripts"; return 1; }
  while IFS= read -r src; do
    got=$(curl -g -fsS -m 20 --max-filesize 30000000 -o /dev/null -w '%{content_type} %{size_download}' "$url$src" 2>/dev/null) || { echo "$src is missing"; return 1; }
    [[ "$got" == *javascript* ]] || { echo "$src is not a script"; return 1; }
    [ "${got##* }" -gt 1000 ] || { echo "$src is empty"; return 1; }
  done <<< "$scripts"
}

# The same limits as the compose file, on a port only this server can reach. Prints what is wrong. 3 when Docker would not
# start it at all, which says nothing about the image: the port may be taken, or the disk full.
try_beside() {
  local name=feelings-demo-try ok=3 said
  docker rm -f "$name" > /dev/null 2>&1
  docker network inspect "$name" > /dev/null 2>&1 || docker network create -o com.docker.network.bridge.enable_ip_masquerade=false "$name" > /dev/null 2>&1
  if said=$(docker run -d --name "$name" --network "$name" --user 101:101 --read-only --cap-drop ALL \
    --security-opt no-new-privileges:true --memory 128m --pids-limit 64 --cpus 0.5 \
    --tmpfs /tmp:size=16m,uid=101,gid=101 --tmpfs /run:size=1m,uid=101,gid=101 --tmpfs /var/cache/nginx:size=16m,uid=101,gid=101 \
    -p "127.0.0.1:$TRY_PORT:8080" "$1" 2>&1); then
    check "http://127.0.0.1:$TRY_PORT" "$(build_of "$1")"
    ok=$?
  else
    echo "Docker did not start it beside the running one: $(reason 1 "$said")"
  fi
  docker rm -f "$name" > /dev/null 2>&1
  return $ok
}

# Prints what is wrong when Docker does not start it.
use() {
  local said
  said=$(DEMO_IMAGE="$1" timeout 120 docker compose -f "$COMPOSE" up -d --no-deps --pull never "$SERVICE" 2>&1) || { echo "it did not start: $(reason $? "$said")"; return 1; }
}

remember() {
  { grep -vxF "$1" "$STATE/history"; echo "$1"; } > "$STATE/history.new" && mv "$STATE/history.new" "$STATE/history"
  # Lets go of this app's own older images only, and never forces one away.
  while [ "$(wc -l < "$STATE/history")" -gt "$KEEP" ]; do
    docker image rm "$(head -n 1 "$STATE/history")" > /dev/null 2>&1
    sed -i 1d "$STATE/history"
  done
}
# By digest, so that a refused image is known without fetching it again.
refuse() {
  echo "$2 $(date -u +%FT%TZ) $3" >> "$STATE/refused"
  grep -qxF "$1" "$STATE/history" || docker image rm "$1" > /dev/null 2>&1
}
# From here until "trying" is gone, what runs has not been seen to work. The next run finishes it if this one is cut off.
begin() { echo "$1 $2" > "$STATE/trying"; }
back_to() { [ -n "$1" ] && use "$1" > /dev/null && check "$LIVE" "$(build_shown "$1")" > /dev/null && rm -f "$STATE/trying"; }

# Puts a new image in the place of the one before, or leaves that one there. Each way it can end is in the log.
swap() {
  local new=$1 old=$2 digest=$3 build who what why tried
  build=$(short "$new")
  who=$(label "$new" dev.emotions.by)
  what=$(label "$new" dev.emotions.what)
  why=$(try_beside "$new"); tried=$?
  if [ $tried = 3 ]; then
    say_once "NOT TRIED $build: $why. The demo stays on $(short "$old"), and this is tried again at every look."
    stuck "$digest" failed "$new"
    return 1
  elif [ $tried != 0 ]; then
    say "REFUSED $build: $why. The demo stays on $(short "$old")."
    tell failed "$new"
    refuse "$new" "$digest" "$why"
    return 1
  fi
  begin "$new" "$old"
  if why=$(use "$new") && why=$(check "$LIVE" "$(build_of "$new")"); then
    if [ -n "$old" ] && [ "$old" != "$new" ]; then echo "$old" > "$STATE/previous"; remember "$old"; fi
    remember "$new"
    rm -f "$STATE/trying"; down=""; all_well
    say "LIVE $build by ${who:-someone}: ${what:-a new version}. Before it: $(short "$old"). $digest"
    echo "$new 0" > "$STATE/untold"
    announce
    return 0
  fi
  if back_to "$old"; then
    say "PUT BACK $(short "$old"), because $build failed in its place: $why."
    tell back "$new"
    refuse "$new" "$digest" "$why"
    return 1
  fi
  say "DOWN: $build failed ($why) and the one before it did not come back. It is tried again at every look."
  # Said at the third look from now, if none of them brings it back.
  refuse "$new" "$digest" "$why"
  return 2
}

# The demo comes first, before anything new. A run that was cut off, by a power failure for example, may have left something
# that does not work, or nothing at all. Any image that worked here before will do.
recover() {
  local new old good each
  if [ -s "$STATE/trying" ]; then
    read -r new old < "$STATE/trying"
    for each in "$old" $(tac "$STATE/history") "$new"; do
      if back_to "$each"; then say "PUT BACK $(short "$each"), because the change to $(short "$new") was not finished."; return 0; fi
    done
    say_once "DOWN: no image that is here comes up. Run: emotions-demo.sh status"
    stuck down down
    return 1
  elif [ -z "$(running)" ]; then
    good=$(tail -n 1 "$STATE/history")
    [ -n "$good" ] || return 0
    begin "$good" "$good"
    if back_to "$good"; then say "STARTED $(short "$good") again, because nothing was running."; else say_once "DOWN: nothing is running and $(short "$good") does not start."; stuck down down; return 1; fi
  fi
}

update() {
  local new up old digest why made down=""
  # With Docker itself away there is nothing more to do or to say. A newer image may still help when only this one is broken.
  recover || { docker info > /dev/null 2>&1 || return 1; down=yes; }
  announce
  [ ! -e "$STATE/hold" ] || return 0
  up=$(running)
  digest=$(registry digest "$TAG" 2> "$STATE/registry-error") || { say_once "The registry did not say which image is the newest: $(reason $? "$(cat "$STATE/registry-error")")"; stuck registry; return 1; }
  if [ -n "$up" ] && grep -qxF "$digest" <<< "$(digests_of "$up")"; then all_well; return 0; fi
  if grep -qF "$digest " "$STATE/refused"; then all_well; return 0; fi
  if ! why=$(proven "$digest"); then
    # Asked again at every look, because GitHub or the registry may only be slow. It never runs before the answer is yes.
    # Slack hears nothing of what it says about itself, because anyone could have written that.
    say_once "NOT PROVEN ${digest:7:12}: $why. The demo stays on $(short "$up")."
    stuck "$digest"
    return 1
  fi
  if [ -n "$(build_shown "$up")" ]; then
    made=$(registry label "$digest" org.opencontainers.image.created 2>/dev/null)
    if [[ "$made" < "$(label "$up" org.opencontainers.image.created)" ]]; then
      say_once "The image called $TAG is older than the one running. Nothing changed."
      return 0
    fi
  fi
  new=$(fetch "$digest") || { say_once "The newest image could not be fetched: $new. The disk may be full, or the token may have expired."; stuck "$digest"; return 1; }
  [ "$new" != "$up" ] || return 0
  old=$up
  # What runs is not worth going back to when it is what is left of a change that failed.
  if [ -z "$old" ] || [ -e "$STATE/trying" ]; then old=$(tail -n 1 "$STATE/history"); fi
  swap "$new" "$old" "$digest"
}

rollback() {
  local to="" old digest why each
  if [ -n "${1:-}" ]; then
    [[ "$1" =~ ^[0-9a-f]{7,40}$ ]] || { echo "Name a build by its first 7 characters, such as abc1234."; return 1; }
    # One that already ran here needs neither GitHub nor the registry.
    while read -r each; do if [ "$(short "$each")" = "${1:0:7}" ]; then to=$each; fi; done < "$STATE/history"
    if [ -z "$to" ]; then
      digest=$(registry digest "demo-${1:0:7}" 2> /dev/null) || { echo "There is no build ${1:0:7}, or the registry did not answer."; return 1; }
      why=$(proven "$digest") || { echo "Build ${1:0:7} stays off: $why."; return 1; }
      to=$(fetch "$digest") || { echo "Build ${1:0:7} could not be fetched: $to."; return 1; }
    fi
  else
    to=$(cat "$STATE/previous" 2>/dev/null)
    [ -n "$to" ] || { echo "There is no earlier build to go back to."; return 1; }
  fi
  old=$(running)
  if [ -z "$old" ] || [ -e "$STATE/trying" ]; then old=$(tail -n 1 "$STATE/history"); fi
  begin "$to" "$old"
  if ! { use "$to" && check "$LIVE" "$(build_shown "$to")"; }; then
    say "$(short "$to") did not come up. Putting $(short "$old") back."
    back_to "$old"
    return 1
  fi
  date -u +%FT%TZ > "$STATE/hold"
  if [ -n "$old" ] && [ "$to" != "$old" ]; then echo "$old" > "$STATE/previous"; fi
  remember "$to"
  rm -f "$STATE/trying" "$STATE/untold" "$STATE/stuck"
  short "$to" > "$STATE/told"
  say "HELD on $(short "$to") by hand. Before it: $(short "$old"). To follow the newest again: emotions-demo.sh resume"
  if check "$PUBLIC" "$(build_shown "$to")" > /dev/null; then tell held "$to"; fi
}

status() {
  local now
  now=$(running)
  if [ -n "$now" ]; then
    echo "Running: $(short "$now"), $(label "$now" dev.emotions.by): $(label "$now" dev.emotions.what)"
    echo "         $(digests_of "$now" | head -n 1)"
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
  touch "$STATE/refused" "$STATE/history" "$STATE/proven" "$LOG" || { echo "STOPPED: this cannot write in $STATE or $(dirname "$LOG"). The reason is above."; exit 1; }
  exec 9> "$STATE/lock"
  flock -w "$1" 9 && return
  # Cron comes back in five minutes. A person has to know that nothing was done.
  [ "$1" != 0 ] || exit 0
  echo "Another run is busy, so nothing was done. Try again in a minute."
  exit 1
}

case "${1:-update}" in
  update) alone "${DEMO_WAIT:-0}"; update ;;
  rollback) alone 180; rollback "${2:-}" ;;
  resume) alone 180; rm -f "$STATE/hold" "$STATE/last-trouble"; : > "$STATE/refused"; say "RESUMED by hand."; update ;;
  status) status ;;
  hello)
    [ -s "$SECRETS/slack-webhook" ] || { echo "There is no Slack address here."; exit 1; }
    alone 180
    if tell hello; then echo "Sent. Look at the channel."; else echo "Slack did not take it."; exit 1; fi ;;
  check)
    [ -n "${2:-}" ] || { echo "Which address?"; exit 2; }
    if why=$(check "$2" "${3:-}"); then echo "It works."; else echo "It does not work: $why."; exit 1; fi ;;
  *) sed -n '7,13p' "$0"; exit 2 ;;
# On this line, so that a new copy of this file put here meanwhile is not read halfway.
esac; exit $?
