#!/bin/bash
# Moves the demo on Nathan's server to emotions-demo.sh, watched, and turns the automatic updates on or off.
#
#   sudo bash emotions-demo-setup.sh first   looks at the server, deploys once, tries going back, and writes a report
#   sudo bash emotions-demo-setup.sh on      every minute from now on. Only after "first" went well
#   sudo bash emotions-demo-setup.sh off     no more updates. The demo stays as it is
#
# "first" stops before it changes anything if the server is not as expected, and puts the old demo back if the new one
# does not work. It asks once for a GitHub token that can only read packages. The report never holds it.
set -uo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$PATH"

HERE=$(cd "$(dirname "$0")" && pwd)
RUN="$HERE/emotions-demo.sh"
COMPOSE="${DEMO_COMPOSE:-/mnt/SourPatchNAS/compose/emotions/docker-compose.yml}"
NEW="${COMPOSE%.yml}.new.yml"
BEFORE="$COMPOSE.before-demo"
STATE="${DEMO_STATE:-/mnt/SourPatchNAS/appdata/emotions-demo}"
LOGS="$(dirname "${DEMO_LOG:-/mnt/SourPatchNAS/logs/emotions-demo/deploy.log}")"
SECRETS="${DEMO_SECRETS:-/mnt/SourPatchNAS/secrets/emotions-demo}"
LIVE="${DEMO_LIVE:-http://127.0.0.1:8080}"
PUBLIC="${DEMO_PUBLIC:-https://feelings-demo.nbnstack.com}"
JOB="bash $RUN"

stop() { echo "STOPPED: $1"; exit 1; }
[ "$(id -u)" = 0 ] || stop "run it with sudo."

ours() { DEMO_IMAGE=none docker compose -f "$COMPOSE" ps -aq feelings-wheel 2>/dev/null | head -n 1; }
build() { curl -fsS -m 8 "$LIVE/version.json" 2>/dev/null | sed -n 's/.*"build":"\([0-9a-f]\{40\}\)".*/\1/p'; }

# Who else an NFSv4 ACL lets in, by name. Prints something too when TrueNAS does not say, so that counts as not safe.
others_on() {
  midclt call filesystem.getacl "$1" 2>/dev/null | python3 -c '
import json, sys
try: about = json.load(sys.stdin)
except ValueError: sys.exit(print("unknown"))
if about.get("acltype") == "NFS4":
    print(" ".join(str(e.get("id")) for e in about["acl"] if e["tag"] in ("USER", "GROUP") and e.get("type") != "DENY"))'
}

undo() {
  echo "PUTTING THE OLD DEMO BACK: $1"
  cp "$BEFORE" "$COMPOSE"
  rm -f "$STATE/hold" "$STATE/trying"
  docker compose -f "$COMPOSE" up -d --pull never
  sleep 3
  [ "$(curl -fsS -m 8 "$LIVE/healthz")" = ok ] && stop "the old demo is back and answers. Nothing is automatic."
  stop "the old demo does not answer. Look at: docker compose -f $COMPOSE ps"
}

first() {
  local id nets net others tool good
  mkdir -p "$LOGS" "$STATE"
  rm -f "$STATE/ready"
  exec > >(tee "$LOGS/setup_$(date +%Y%m%d_%H%M%S).txt") 2>&1
  echo "== The server"
  for tool in docker python3 curl flock timeout midclt; do command -v "$tool" > /dev/null || stop "$tool is missing."; done
  [ -z "$(jobs_here)" ] || stop "the demo updates itself already. Turn that off before this: sudo bash $0 off"
  docker version -f 'Docker {{.Server.Version}}'; docker compose version; docker info -f 'images: {{.Driver}}'; python3 --version
  [ -f "$RUN" ] && [ -f "$NEW" ] || stop "$RUN or $NEW is missing."
  id=$(ours); [ -n "$id" ] || stop "the demo is not running from $COMPOSE."
  docker inspect -f 'now: {{.Config.Image}} {{.Image}} {{.State.Status}} {{json .HostConfig.PortBindings}}' "$id"
  nets=$(docker inspect -f '{{range $name, $x := .NetworkSettings.Networks}}{{println $name}}{{end}}' "$id")
  for net in $nets; do
    others=$(docker network inspect -f '{{range $i, $c := .Containers}}{{println $c.Name}}{{end}}' "$net" | grep -vxF "$(docker inspect -f '{{.Name}}' "$id" | tr -d /)" | grep . | tr '\n' ' ')
    [ -z "$others" ] || stop "$others shares the network $net and may reach the demo by name. The new network would cut it off."
  done
  echo "networks: $(tr '\n' ' ' <<< "$nets")(nothing else is on them)"
  [ "$(curl -fsS -m 10 "$PUBLIC/healthz")" = ok ] || stop "$PUBLIC does not answer now, so a change could not be judged."
  echo "$PUBLIC answers"

  echo; echo "== Reading images"
  mkdir -p "$SECRETS/docker"
  # Looked at before a token is there. A folder here can inherit rights for others, and chmod does not show or remove those.
  for tool in "$SECRETS" "$SECRETS/docker"; do
    [ -z "$(others_on "$tool")" ] || midclt call -job filesystem.setacl "{\"path\": \"$tool\", \"dacl\": [], \"options\": {\"stripacl\": true}}" > /dev/null 2>&1
    chmod 700 "$tool" 2>/dev/null
    [ "$(stat -c '%U %a' "$tool")" = "root 700" ] && [ -z "$(others_on "$tool")" ] || stop "others may read $tool. In TrueNAS, give it to root alone and strip its ACL, then run this again."
  done
  if [ ! -s "$SECRETS/docker/config.json" ]; then
    echo "Paste the token that has only read:packages. It is not shown."
    docker --config "$SECRETS/docker" login ghcr.io -u sourpatchdad || stop "GitHub did not take the token. Run this again."
  fi
  chmod 600 "$SECRETS/docker/config.json" || stop "the token could not be closed to others."

  echo; echo "== The first deployment"
  [ -e "$BEFORE" ] || cp "$COMPOSE" "$BEFORE"
  cp "$NEW" "$COMPOSE"
  # What an earlier try of this wrote down says nothing about now.
  rm -f "$STATE/hold" "$STATE/refused" "$STATE/trying" "$STATE/last-trouble"
  DEMO_WAIT=60 bash "$RUN" update || undo "the new demo was not used. The reason is above."
  good=$(build); [ -n "$good" ] || undo "the demo does not say which build it is."
  bash "$RUN" check "$PUBLIC" "$good" || undo "$PUBLIC does not show the new build."
  id=$(ours)
  docker inspect -f 'user {{.Config.User}}, read only {{.HostConfig.ReadonlyRootfs}}, dropped {{.HostConfig.CapDrop}}, {{.HostConfig.SecurityOpt}}, memory {{.HostConfig.Memory}}, processes {{.HostConfig.PidsLimit}}, disks {{len .Mounts}}' "$id"
  if docker exec "$id" wget -q -T 5 -O /dev/null http://1.1.1.1/ 2>/dev/null; then echo "NOTE: the container can reach the internet, which it should not."; else echo "the container cannot reach the internet"; fi

  echo; echo "== Going back, and forward again"
  bash "$RUN" rollback || undo "going back did not work."
  [ "$(build)" != "$good" ] || undo "going back changed nothing."
  bash "$RUN" resume || undo "going forward again did not work."
  bash "$RUN" check "$PUBLIC" "$good" || undo "$PUBLIC did not come forward again."

  echo; bash "$RUN" status
  touch "$STATE/ready"
  echo; echo "READY. Nothing is automatic yet. To turn that on: sudo bash $0 on"
}

jobs_here() { midclt call cronjob.query | JOB="$JOB" python3 -c 'import json, os, sys; [print(j["id"]) for j in json.load(sys.stdin) if j["command"] == os.environ["JOB"]]'; }

on() {
  [ -e "$STATE/ready" ] || stop "run \"first\" and see it end with READY."
  [ -z "$(jobs_here)" ] || { echo "It is already on."; exit 0; }
  # In TrueNAS true means hidden here, as for every other job on this server.
  midclt call cronjob.create "$(JOB="$JOB" python3 -c 'import json, os; print(json.dumps({"enabled": True, "user": "root", "command": os.environ["JOB"], "description": "Emotions demo: newest proven image", "schedule": {"minute": "*", "hour": "*", "dom": "*", "month": "*", "dow": "*"}, "stdout": True, "stderr": True}))')" > /dev/null || stop "TrueNAS did not take the job."
  [ -n "$(jobs_here)" ] || stop "the job is not there."
  echo "ON. It runs every minute."
}
off() {
  local id
  for id in $(jobs_here); do midclt call cronjob.delete "$id" > /dev/null || stop "TrueNAS did not delete job $id."; done
  echo "OFF. The demo stays as it is."
}

case "${1:-}" in
  first | on | off) "$1" ;;
  *) sed -n '4,6p' "$0"; exit 2 ;;
esac
