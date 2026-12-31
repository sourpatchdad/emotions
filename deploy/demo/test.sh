#!/bin/bash
# Tries emotions-demo.sh on a pretend server: a container with its own Docker and its own registry, removed at the end.
# The server is Debian 12 with the Docker and the sudo settings of TrueNAS, because both have mattered.
# It runs twice at once, for each of the two ways Docker keeps images. It never touches the real demo, the real registry or any other container. It needs Docker: bash deploy/demo/test.sh
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
if [ -z "${1:-}" ]; then
  docker build -q -t emotions-demo-server:test - > /dev/null <<'IMAGE' || exit 1
FROM docker:28.3-dind AS docker
FROM debian:12
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends ca-certificates curl iptables openssl python3 sudo tzdata > /dev/null 2>&1
COPY --from=docker /usr/local/bin/ /usr/local/bin/
COPY --from=docker /usr/local/libexec/docker /usr/local/libexec/docker
# sudo there follows every program under it. With this version, one that gets a single argument or setting longer than 4096 bytes is killed.
RUN printf 'Defaults log_subcmds\nDefaults log_format=json\nroot ALL=(ALL:ALL) SETENV: ALL\n' > /etc/sudoers.d/truenas && chmod 440 /etc/sudoers.d/truenas
VOLUME /var/lib/docker
LABEL dev.disposable=1 dev.project=emotions
CMD ["dind", "dockerd"]
IMAGE
  bash "$0" new > "${TMPDIR:-/tmp}/demo-new-$$" 2>&1 & one=$!
  bash "$0" old; old=$?
  wait $one; new=$?
  cat "${TMPDIR:-/tmp}/demo-new-$$"; rm "${TMPDIR:-/tmp}/demo-new-$$"
  exit $((old + new))
fi
run="demo-$1-$$"
server="emotions-$run"
export MSYS_NO_PATHCONV=1
command -v cygpath > /dev/null && here=$(cygpath -m "$here")
trap 'docker rm -f -v "$server" > /dev/null 2>&1' EXIT

docker run -d --privileged --name "$server" --label dev.disposable=1 --label dev.project=emotions --label "dev.run=$run" \
  -e DOCKER_TLS_CERTDIR= -v "$here:/repo:ro" -v "$here/../nginx.conf:/nginx.conf:ro" emotions-demo-server:test dind dockerd --host=unix:///var/run/docker.sock --feature "containerd-snapshotter=$([ "$1" = new ] && echo true || echo false)" > /dev/null || exit 1
docker exec -i "$server" sh -c 'until docker info > /dev/null 2>&1; do sleep 1; done && bash -s' <<'INSIDE'
set -uo pipefail
cp /repo/emotions-demo.sh /repo/emotions-demo-setup.sh /usr/local/bin/ && chmod +x /usr/local/bin/emotions-demo*.sh
export DEMO_REPOSITORY=localhost:5000/emotions-web DEMO_COMPOSE=/srv/emotions/docker-compose.yml DEMO_STATE=/srv/state DEMO_LOG=/srv/log/deploy.log DEMO_SECRETS=/srv/secrets DEMO_PATIENCE=6 DEMO_PUBLIC=http://127.0.0.1:8080 DEMO_SLACK=http://127.0.0.1:9000/
mkdir -p /srv/emotions /srv/secrets/docker /srv/log && cp /repo/docker-compose.yml /srv/emotions/docker-compose.new.yml
docker run -d --name registry -p 5000:5000 registry:2 > /dev/null 2>&1
docker run -d --name neighbor nginx:1.29-alpine > /dev/null 2>&1
neighbor=$(docker inspect -f '{{.State.StartedAt}} {{.RestartCount}}' neighbor)
until curl -fsS http://localhost:5000/v2/ > /dev/null 2>&1; do sleep 1; done
# Catches what would go to Slack, and hands out the keys of a pretend GitHub.
openssl genrsa -out /srv/github.pem 2048 2> /dev/null; openssl genrsa -out /srv/someone.pem 2048 2> /dev/null
cat > /srv/sign.py <<'PY'
# sign.py DIGEST KEY [claim=value ...]: the token GitHub would give the workflow, or one that is wrong in some way
import base64, json, subprocess, sys
b = lambda x: base64.urlsafe_b64encode(x).rstrip(b"=").decode()
digest, key, *changes = sys.argv[1:]
flow = "sourpatchdad/emotions/.github/workflows/demo-publish.yml@refs/heads/main"
said = {"iss": "https://token.actions.githubusercontent.com", "aud": "emotions-demo@" + digest, "repository_id": "1238059951", "repository_owner_id": "181589705",
        "workflow_ref": flow, "job_workflow_ref": flow, "ref": "refs/heads/main", "event_name": "workflow_run", "runner_environment": "github-hosted"}
head = {"alg": "RS256", "kid": "one", "typ": "JWT"}
for c in changes:
    name, value = c.split("=", 1)
    (head if name in ("alg", "kid") else said)[name] = value
text = b(json.dumps(head).encode()) + "." + b(json.dumps(said).encode())
print(text + "." + ("" if head["alg"] == "none" else b(subprocess.run(["openssl", "dgst", "-sha256", "-sign", key], input=text.encode(), capture_output=True, check=True).stdout)))
PY
n=$(openssl rsa -in /srv/github.pem -noout -modulus | cut -d= -f2)
python3 -c 'import base64, json, sys; b = lambda x: base64.urlsafe_b64encode(x).rstrip(b"=").decode(); print(json.dumps({"keys": [{"kid": "one", "kty": "RSA", "alg": "RS256", "e": "AQAB", "n": b(bytes.fromhex(sys.argv[1]))}] + [{"kid": "old%d" % i, "kty": "RSA", "alg": "RS256", "e": "AQAB", "n": "x" * 342, "x5c": ["y" * 1000]} for i in range(4)]}))' "$n" > /srv/keys # as long as GitHub's
export DEMO_KEYS=http://127.0.0.1:9000/keys
python3 -c '
import http.server, os, time
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        keys = open("/srv/keys", "rb").read(); self.send_response(200); self.end_headers(); self.wfile.write(keys)
    def do_POST(self):
        said = self.rfile.read(int(self.headers["content-length"]))
        how = open("/srv/slack-is").read().strip()
        if how == "broken": self.send_response(500); self.end_headers(); return
        open("/srv/slack", "ab").write(said.strip() + b"\n")
        if how == "silent": time.sleep(12)
        self.send_response(200); self.end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", 9000), H).serve_forever()' 2> /dev/null &
echo http://127.0.0.1:9000/one > /srv/secrets/slack-webhook; echo fine > /srv/slack-is; touch /srv/slack

failed=0
# heard TITLE: how many messages with that title Slack has. All of them: heard ''
heard() { grep -cF "${1:+*$1*}" /srv/slack; }
is() { if [[ "$2" == *"$3"* ]]; then echo "  ok    $1"; else echo "  WRONG $1"; echo "        wanted: $3"; echo "        got:    $2"; failed=1; fi; }
go() { out=$(emotions-demo.sh "$@" 2>&1); code=$?; }
site() { curl -fsS -m 5 http://127.0.0.1:8080/version.json 2>/dev/null | sed 's/.*"build":"\(.......\).*/\1/'; }
away() { DEMO_IMAGE=any docker compose -f "$DEMO_COMPOSE" down > /dev/null 2>&1; is "(the demo is taken away)" "[$(site)]" "[]"; }
id() { printf '%s%033d' "$1" 0; }
# prove [KEY] [claim=value ...]: leaves a proof beside the image that was published last
prove() {
  local d key=${1:-/srv/github.pem}; [ $# -eq 0 ] || shift; d=$(mktemp -d); echo proof > "$d/about.txt"
  printf 'FROM scratch\nCOPY about.txt /\n' > "$d/Dockerfile"
  docker build -q -t "$DEMO_REPOSITORY:proof-${digest#sha256:}" --label "dev.emotions.proof=$(python3 /srv/sign.py "$digest" "$key" "$@")" "$d" > /dev/null
  docker push -q "$DEMO_REPOSITORY:proof-${digest#sha256:}" > /dev/null; docker rmi "$DEMO_REPOSITORY:proof-${digest#sha256:}" > /dev/null; rm -r "$d"
}
n=0
# publish BUILD [how it is broken]: what the workflow would push. $brought: what each version brought, as assemble.mjs says it
publish() {
  local build=$1 how=${2:-works} full d; full=$(id "$build"); n=$((n + 1)); d=$(mktemp -d); mkdir "$d/site"
  cp /repo/Dockerfile "$d/"; cp /nginx.conf "$d/nginx.conf"
  echo "<!doctype html><div id=\"root\"></div><script src=\"/_expo/app.js\" defer></script>" > "$d/site/index.html"
  mkdir "$d/site/_expo"; head -c 5000 /dev/zero | tr '\0' ' ' > "$d/site/_expo/app.js"; echo '{}' > "$d/site/manifest.webmanifest"
  echo "{\"build\":\"$full\"}" > "$d/site/version.json"
  case $how in
    crashes) echo 'ENTRYPOINT ["false"]' >> "$d/Dockerfile" ;;
    no-script) rm "$d/site/_expo/app.js" ;;
    many-scripts) for i in $(seq 30); do echo "<script src=\"/_expo/app.js?$i\"></script>"; done >> "$d/site/index.html" ;;
    wrong-build) echo '{"build":"something else"}' > "$d/site/version.json" ;;
    # Works beside the running one, and fails in its place: each of the two has a network of its own.
    fails-in-place) beside=$(docker network inspect -f '{{(index .IPAM.Config 0).Gateway}}' feelings-demo-try | sed 's/[0-9]*$//'); printf '%s\n' '#!/bin/sh' "case \"\$(hostname -i)\" in $beside*) ;; *) exit 1 ;; esac" > "$d/early.sh"; chmod +x "$d/early.sh"; echo 'COPY early.sh /early.sh
ENTRYPOINT ["/bin/sh", "-c", "/early.sh && exec nginx -g \"daemon off;\""]' >> "$d/Dockerfile" ;;
  esac
  docker build -q -t "$DEMO_REPOSITORY:demo" -t "$DEMO_REPOSITORY:demo-$build" --label "org.opencontainers.image.revision=$full" \
    --label "org.opencontainers.image.created=2026-12-30T00:00:$(printf %02d "$n")Z" --label "dev.emotions.by=Ana" --label "dev.emotions.what=${3:-Softer cards}" --label "dev.emotions.commit=$(id abc1234)" --label "dev.emotions.versions=${brought:-}" "$d" > /dev/null || exit 1
  digest=$(docker push "$DEMO_REPOSITORY:demo-$build" | grep -oE 'sha256:[0-9a-f]{64} size' | cut -d' ' -f1)
  [ "$how" = unproven ] || prove
  docker push -q "$DEMO_REPOSITORY:demo" > /dev/null
  docker rmi "$DEMO_REPOSITORY:demo" "$DEMO_REPOSITORY:demo-$build" > /dev/null 2>&1; rm -r "$d"
}

echo "Docker keeps images with $(docker info -f '{{.Driver}}')"
echo "The change from the image that runs today"
publish 0000001; docker pull -q "$DEMO_REPOSITORY:demo" > /dev/null; docker tag "$DEMO_REPOSITORY:demo" "$DEMO_REPOSITORY:main"
printf 'services:\n  feelings-wheel:\n    image: %s:main\n    restart: unless-stopped\n    ports:\n      - "8080:8080"\n' "$DEMO_REPOSITORY" > "$DEMO_COMPOSE"
cp "$DEMO_COMPOSE" /srv/original; docker compose -f "$DEMO_COMPOSE" up -d > /dev/null 2>&1; echo '{}' > /srv/secrets/docker/config.json
cat > /usr/local/bin/midclt <<'MID'
#!/bin/bash
[ -s /srv/cron ] || echo '[]' > /srv/cron
case "$*" in *getacl*) cat /srv/acl; exit ;; *stripacl*) grep -q acltype /srv/acl && echo '{"acltype": "NFS4", "acl": []}' > /srv/acl; exit ;; esac
case $2 in
  cronjob.query) cat /srv/cron ;;
  cronjob.*) HOW="${2#*.}" ONE="$3" MORE="${4:-}" python3 -c '
import json, os
jobs, how, one = json.load(open("/srv/cron")), os.environ["HOW"], os.environ["ONE"]
if how == "create": jobs.append({**json.loads(one), "id": 41})
if how == "update": next(j for j in jobs if j["id"] == int(one)).update(json.loads(os.environ["MORE"]))
if how == "delete": jobs = [j for j in jobs if j["id"] != int(one)]
json.dump(jobs, open("/srv/cron", "w"))' ;;
esac
MID
chmod +x /usr/local/bin/midclt; echo 'not an answer' > /srv/acl
is "sudo kills a program with a long setting, as on TrueNAS" "$(sudo bash -c 'A=$(head -c 5000 /dev/zero | tr "\\0" a) true; A=$(head -c 5000 /dev/zero | tr "\\0" a) env > /dev/null; echo "exit $?"' 2>/dev/null)" "exit 137"
first() { out=$(DEMO_PUBLIC=${1:-http://127.0.0.1:8080} sudo -E bash /usr/local/bin/emotions-demo-setup.sh first 2>&1); }
same() { is "$1" "$(cmp /srv/original "$DEMO_COMPOSE" && site)" 0000001; }
until [ "$(site)" = 0000001 ]; do sleep 1; done
publish aaaaaa1 unproven
first http://127.0.0.1:1; is "it stops when the public address does not answer" "$out" "STOPPED"; same "and changes nothing"
docker run -d --name guest --network emotions_default nginx:1.29-alpine > /dev/null; first; is "it stops when another container may reach the demo by name" "$out" "STOPPED: guest"; same "and changes nothing"; docker rm -f guest > /dev/null
first; is "it stops when it cannot tell who may read the token" "$out" "STOPPED: others may read"; same "and changes nothing"
echo '{"acltype": "NFS4", "acl": [{"tag": "owner@", "type": "ALLOW", "id": -1}, {"tag": "USER", "type": "ALLOW", "id": 3000}]}' > /srv/acl
first; is "someone else's rights to the token are taken away" "$(cat /srv/acl) $(stat -c %a /srv/secrets/docker)" '"acl": []} 700'
is "an image with no proof is not used" "$out" "it has no proof"; is "and the old demo is put back" "$out" "the old demo is back"; same "with its own settings"
is "nothing can be automatic yet" "$(emotions-demo-setup.sh on 2>&1)" "STOPPED"
prove; first; is "a proven one goes live, back and forward again" "$out" "READY"; is "it is the new one" "$(site)" aaaaaa1; is "and says who made it" "$out" "LIVE aaaaaa1 by Ana: Softer cards"
is "going back and forward while setting up says nothing in Slack" "$(heard '')" 0
is "the switch turns on" "$(emotions-demo-setup.sh on 2>&1 | tr '\n' ' ') $(cat /srv/cron)" 'ON. One job, number 41, every five minutes.  [{"enabled": true, "user": "root", "command": "bash /usr/local/bin/emotions-demo.sh"'
is "every five minutes" "$(cat /srv/cron)" '"minute": "*/5", "hour": "*"'
cp /srv/cron /srv/cron-good; is "again changes nothing" "$(emotions-demo-setup.sh on 2>&1) $(cmp /srv/cron /srv/cron-good && echo same)" "ON. One job, number 41, every five minutes. same"
other='{"id": 7, "command": "bash /mnt/SourPatchNAS/scripts/backup-files.sh", "enabled": true, "schedule": {"minute": "0"}}, {"id": 8, "command": "echo /usr/local/bin/emotions-demo.sh.bak", "enabled": true, "schedule": {"minute": "1"}}'
echo "[$other"', {"id": 40, "user": "root", "command": "bash /usr/local/bin/emotions-demo.sh", "description": "Emotions demo: newest proven image", "enabled": true, "stdout": true, "stderr": true, "schedule": {"minute": "*", "hour": "*", "dom": "*", "month": "*", "dow": "*"}}, {"id": 42, "command": "/bin/bash \"/usr/local/bin/emotions-demo.sh\" update", "enabled": false, "schedule": {"minute": "*/2"}}]' > /srv/cron
is "a job from before is changed and a second one is taken away" "$(emotions-demo-setup.sh on 2>&1 | tr '\n' ' ')" "Changed job 40. Deleted job 42, which was one too many. ON. One job, number 40, every five minutes."
is "and no other job is touched" "$(cat /srv/cron)" "[$other"', {"id": 40,'
is "off takes only this one away" "$(emotions-demo-setup.sh off 2>&1) $(cat /srv/cron)" "OFF. The demo stays as it is. [$other]"
cp /srv/cron-good /srv/cron
first; is "the first deployment does not run beside it" "$out" "STOPPED: the demo updates itself already"; is "and the demo stays" "$(site)" aaaaaa1; is "it can be turned off" "$(emotions-demo-setup.sh off 2>&1) $(cat /srv/cron)" "OFF. The demo stays as it is. []"
go; is "nothing to do at the next look" "[$out]" "[]"; is "and nothing said in Slack" "$(heard '')" 0
is "a wrong Slack address is not kept" "$(echo https://example.com/x | emotions-demo-setup.sh slack 2>&1) $(cat /srv/secrets/slack-webhook)" "Nothing was changed. http://127.0.0.1:9000/one"
is "a good one is, for root alone, and it says hello" "$(echo http://127.0.0.1:9000/two | emotions-demo-setup.sh slack 2>&1 | tail -n 1) $(stat -c %a /srv/secrets/slack-webhook) $(cat /srv/secrets/slack-webhook) $(heard Connected)" "Sent. Look at the channel. 600 http://127.0.0.1:9000/two 1"

echo "How it is held in"
c=$(docker ps -q --filter label=com.docker.compose.service=feelings-wheel)
is "no rights, nothing to write on, not root" "$(docker inspect -f '{{.Config.User}} {{.HostConfig.ReadonlyRootfs}} {{.HostConfig.CapDrop}} {{.HostConfig.Memory}} {{len .Mounts}}' "$c")" "101:101 true [ALL] 134217728 0"
is "it cannot reach out" "$(docker exec "$c" wget -q -T 4 -O - http://1.1.1.1/ 2>&1; echo "exit $?")" "exit 1"
is "the neighbor can, so that means something" "$(docker exec neighbor wget -q -T 8 -O /dev/null http://1.1.1.1/ 2>&1; echo "exit $?")" "exit 0"

docker network create proxy > /dev/null
is "a proxy in another container still reaches it" "$(docker run --rm --network proxy --add-host host.docker.internal:host-gateway --entrypoint wget nginx:1.29-alpine -q -T 5 -O - http://host.docker.internal:8080/healthz 2>&1)" ok

echo "Images from somewhere else"
here_now() { docker images -q "$DEMO_REPOSITORY" | sort -u | wc -l; }
stays() { go; is "$1 stays off" "$out" "NOT PROVEN ${digest:7:12}: $2"; is "and the demo stays" "$(site)" aaaaaa1; rm -f /srv/state/last-trouble; }
before=$(here_now); publish 3333333 unproven; stays "one with no proof" "it has no proof"
prove /srv/someone.pem; stays "one signed by someone else" "its proof was not signed by GitHub"
prove /srv/github.pem alg=none; stays "one that is not signed" "its proof was not signed by GitHub"
prove /srv/github.pem kid=two; stays "one signed with a key GitHub does not have" "GitHub no longer has the key"
other=sourpatchdad/emotions/.github/workflows/demo-publish.yml@refs/heads/design/mine
prove /srv/github.pem "workflow_ref=$other" "job_workflow_ref=$other" ref=refs/heads/design/mine; stays "one from another branch" "its proof is about something else (workflow_ref)"
prove /srv/github.pem workflow_ref=sourpatchdad/emotions/.github/workflows/mine.yml@refs/heads/main; stays "one from another workflow" "its proof is about something else (workflow_ref)"
prove /srv/github.pem repository_id=1; stays "one from another repository" "its proof is about something else (repository_id)"
prove /srv/github.pem event_name=workflow_dispatch; stays "one that was started another way" "its proof is about something else (event_name)"
prove /srv/github.pem "aud=emotions-demo@sha256:$(printf '0%.0s' $(seq 64))"; stays "one with the proof of another image" "its proof is about something else (aud)"
go rollback 3333333; is "nor by hand" "$out" "Build 3333333 stays off"; is "and the demo is not held" "$(ls /srv/state/hold 2>&1)" "No such file"
mv /srv/keys /srv/keys-away; prove; stays "one that cannot be checked right now" "GitHub's keys could not be fetched"
mv /srv/keys-away /srv/keys
# Each of these ended with no reason at all once, or could have.
printf '#!/bin/bash\ncase "$*" in *proof*) kill -9 $$ ;; esac\nexec /usr/bin/python3 "$@"\n' > /usr/local/sbin/python3; chmod +x /usr/local/sbin/python3
stays "one whose check is killed" "the check itself did not finish, which says nothing about the image: something on this server ended it with signal 9"
printf '#!/bin/bash\ncase "$*" in *proof*) exit %s ;; esac\nexec /usr/bin/python3 "$@"\n' 0 > /usr/local/sbin/python3
stays "one whose check says nothing" "it ended with code 0 and did not say why"
printf '#!/bin/bash\ncase "$*" in *proof*) echo proven; exit 1 ;; esac\nexec /usr/bin/python3 "$@"\n' > /usr/local/sbin/python3
stays "one whose check says yes and then fails" "proven"; rm /usr/local/sbin/python3
prove /srv/github.pem kid=two; stays "one that cannot be proven after all that" "GitHub no longer has the key"; prove
mkdir /srv/state/proven.new; stays "one that cannot be written down as proven" "its proof is good, but that could not be written down in /srv/state: "; rmdir /srv/state/proven.new
mv /srv/keys /srv/keys-away
is "none of them was even fetched" "$(here_now)" "$before"
mv /srv/keys-away /srv/keys; is "docker compose alone starts nothing" "$(env -u DEMO_IMAGE docker compose -f "$DEMO_COMPOSE" up -d 2>&1)" "use emotions-demo.sh"
go; is "and once it is proven it goes live" "$(site)" 3333333
publish aaaaaa1; go; is "back to the usual one" "$(site)" aaaaaa1

echo "Broken images"
for how in crashes no-script wrong-build many-scripts; do
  n0=$(printf 'bbbbbb%s' "${#how}" | cut -c1-7); publish "$n0" "$how"
  go; is "$how is refused" "$out" "REFUSED $n0"; is "and the demo stays" "$(site)" aaaaaa1
  go; is "and it is not tried again" "[$out]" "[]"
done
publish ccccccc fails-in-place
go; is "one that fails in its place is put back" "$out" "PUT BACK aaaaaa1"; is "and the demo works" "$(site)" aaaaaa1
go; is "and it is not tried again" "[$out]" "[]"

echo "A run that is cut off"
publish 4444444 crashes; docker pull -q "$DEMO_REPOSITORY:demo" > /dev/null; docker tag "$DEMO_REPOSITORY:demo" "$DEMO_REPOSITORY:kept-broken"
echo "$DEMO_REPOSITORY:kept-broken $(tail -n 1 /srv/state/history)" > /srv/state/trying
DEMO_IMAGE="$DEMO_REPOSITORY:kept-broken" docker compose -f "$DEMO_COMPOSE" up -d > /dev/null 2>&1
go; is "what was left broken is put right" "$out" "PUT BACK aaaaaa1, because the change to 4444444 was not finished"; is "and the demo works" "$(site)" aaaaaa1
go; is "then nothing more" "[$out]" "[]"
publish 5555555; docker run -d --name taken -p 127.0.0.1:18089:80 nginx:1.29-alpine > /dev/null
go; is "a taken port says nothing about the image" "$out" "NOT TRIED 5555555: Docker did not start it beside the running one: "; is "and it says what Docker said" "$out" "port is already allocated"; go; is "once" "[$out]" "[]"; is "and the demo stays" "$(site)" aaaaaa1
docker rm -f taken > /dev/null; go; is "it goes live when the port is free" "$(site)" 5555555
publish aaaaaa1; go; is "back to the usual one" "$(site)" aaaaaa1

echo "Going back when that fails too"
publish 7777777 crashes; go; is "the newest does not work" "$out" "REFUSED 7777777"
away; docker run -d --name taken -p 8080:80 nginx:1.29-alpine > /dev/null
go rollback 5555555; is "with the port taken nothing comes up" "$out" "did not come up"
go; is "and it says so" "$out" "DOWN"; go; is "once" "[$out]" "[]"
docker rm -f taken > /dev/null; go; is "it comes back as soon as it can" "$(site)" aaaaaa1
DEMO_IMAGE="$DEMO_REPOSITORY:kept-broken" docker compose -f "$DEMO_COMPOSE" up -d > /dev/null 2>&1; echo "$DEMO_REPOSITORY:kept-broken $DEMO_REPOSITORY:kept-broken" > /srv/state/trying
go; is "with a broken one written down as the one before, a good one is found" "$(site)" aaaaaa1
away; docker run -d --name taken -p 8080:80 nginx:1.29-alpine > /dev/null; : > /srv/slack; for i in 1 2 3 4 5; do go; done
is "Slack hears once that nothing runs" "$(heard 'The demo is down') $(heard '')" "1 1"; docker rm -f taken > /dev/null; go; is "and it comes back" "$(site)" aaaaaa1

echo "Quick changes"
publish ddddddd; publish eeeeeee
go; is "only the newest is used" "$(site)" eeeeeee
publish fffffff; emotions-demo.sh > /tmp/one & emotions-demo.sh > /tmp/two & emotions-demo.sh > /tmp/three & wait %2 %3 %4 2>/dev/null
is "three at once make one change" "$(cat /tmp/one /tmp/two /tmp/three | grep -c LIVE)" 1; is "to the newest" "$(site)" fffffff
docker pull -q "$DEMO_REPOSITORY:demo-ddddddd" > /dev/null; docker tag "$DEMO_REPOSITORY:demo-ddddddd" "$DEMO_REPOSITORY:demo"; docker push -q "$DEMO_REPOSITORY:demo" > /dev/null
go; is "an older image never takes over" "$(site)" fffffff

echo "By hand"
go rollback; is "back one" "$(site)" eeeeeee
publish 1111111; go; is "and it stays there" "$(site)" eeeeeee
go rollback aaaaaa1; is "to a named build" "$(site)" aaaaaa1
go rollback 9999999; is "a name that does not exist changes nothing" "$out" "There is no build 9999999"
go resume; is "and forward again" "$(site)" 1111111
go status; is "it says what runs" "$out" "Running: 1111111, Ana: Softer cards"

echo "Trouble that is not the app's"
docker stop registry > /dev/null; go; is "no registry, no change" "$(site)" 1111111; is "said once" "$out" "The registry did not say"; go; is "and not again" "[$out]" "[]"
away; go; is "no registry, and a demo that was taken away still comes back" "$(site)" 1111111
go rollback eeeeeee; is "no registry, and one that ran before can be used" "$(site)" eeeeeee
docker start registry > /dev/null; until curl -fsS http://localhost:5000/v2/ > /dev/null 2>&1; do sleep 1; done
go resume; is "and forward again once it answers" "$(site)" 1111111
publish 6666666 unproven; away; go; is "the newest has no proof, and the last good one comes back" "$(site)" 1111111; publish 1111111
away; go; is "a demo that was taken away comes back" "$(site)" 1111111
publish 2222222 works 'Quote " $(touch /srv/oops) <!channel> & `done`'; go
is "words from a commit are only words" "$(ls /srv/oops 2>&1)" "No such file"; is "and Slack gets them safely" "$(grep Quote /srv/slack)" 'Quote \" $(touch /srv/oops) &lt;!channel&gt; &amp; done'

echo "What Slack hears"
: > /srv/slack
publish aaaaaa1 works 'Show patterns on one page'; go
is "live, with who, what, which commit and where" "$(cat /srv/slack)" '{"text": "\u2705 *Live*\nAna\u2019s changes are live.\n> Show patterns on one page\n`abc1234`\n<http://127.0.0.1:8080>"'
go; go; is "once, and nothing while nothing changes" "$(heard '')" 1
: > /srv/slack; publish ddddddd; export DEMO_PUBLIC=http://127.0.0.1:1; go
is "a new version that the public address does not show" "$out" "NOT SEEN YET: ddddddd runs"; is "is in place" "$(site)" ddddddd; is "and is not called live" "$(heard '')" 0
go; go; go; is "Slack hears once that it is not visible" "$(heard 'Not visible yet') $(heard '')" "1 1"
export DEMO_PUBLIC=http://127.0.0.1:8080; go; go; is "and live once it is" "$(heard Live) $(heard '')" "1 2"
: > /srv/slack; echo broken > /srv/slack-is; publish eeeeeee; go
is "with Slack broken the demo still changes" "$(site) $code" "eeeeeee 0"; is "and the log says so without the address" "$(tail -n 1 /srv/log/deploy.log | grep -v 9000)" "The Slack message was not sent (curl ended with 22). The demo is not affected."
echo fine > /srv/slack-is; go; go; is "it is told when Slack is back, once" "$(heard Live) $(heard '')" "1 1"
: > /srv/slack; echo silent > /srv/slack-is; publish fffffff; go; is "with Slack silent the demo still changes" "$(site) $code" "fffffff 0"
echo fine > /srv/slack-is; go; is "and what may have arrived is not said twice" "$(heard '')" 1
: > /srv/slack; publish b000001 no-script; go; go; go
is "a refused one is said once" "$(heard 'Deployment failed') $(heard '')" "1 1"; is "with who and what" "$(cat /srv/slack)" 'Ana\u2019s changes couldn\u2019t be deployed. The previous working version remains available.\n> Softer cards'
is "and without the reason, which is in the log" "$(grep -c 'app.js\|missing\|127.0.0.1' /srv/slack)" 0
: > /srv/slack; publish b000002 fails-in-place; go; go; is "one that is put back is said once" "$(heard 'Rolled back') $(heard '')" "1 1"
: > /srv/slack; publish b000003 unproven 'Not from here'; go; go; is "one without a proof is given time" "$(heard '')" 0
go; go; go; is "and said once" "$(heard 'Deployment failed') $(heard '')" "1 1"; is "with nothing it says about itself" "$(grep -c 'Not from here\|Ana' /srv/slack)" 0
publish b000004; : > /srv/slack; go; is "then the next one is live" "$(heard Live) $(heard '')" "1 1"
: > /srv/slack; docker stop registry > /dev/null; for i in 1 2 3 4 5; do go; done; docker start registry > /dev/null; until curl -fsS http://localhost:5000/v2/ > /dev/null 2>&1; do sleep 1; done
is "a registry that stays away is said once" "$(heard 'Deployment failed') $(heard '')" "1 1"; go; is "and its return is not news" "$(heard '')" 1
: > /srv/slack; go rollback; is "going back by hand is said" "$(heard 'Rolled back') $(heard '')" "1 1"; go; go; is "and once" "$(heard '')" 1
: > /srv/slack; go resume; is "and so is going forward" "$(heard Live) $(heard '')" "1 1"
echo "Several versions between two looks"
one() { printf '{"build":"%s","changes":[{"by":"%s","what":"%s","commit":"%s"}]}' "$@"; }
publish c000001; go; : > /srv/slack
A=$(one c000002 Ana 'Softer cards' aaaa111); B=$(one c000003 Ben 'Say <!here> \u0060more\u0060' bbbb222); C=$(one c000004 Ana 'Wider wheel' cccc333); Z='{"build":"c000001","changes":[]}'
brought="[$A,$Z]" publish c000002; brought="[$B,$A,$Z]" publish c000003; go
is "one message names both, with who made each and one link" "$(cat /srv/slack)" '{"text": "\u2705 *Live*\nAna\u2019s and Ben\u2019s changes are live.\n> Ana: Softer cards `aaaa111`\n> Ben: Say &lt;!here&gt; more `bbbb222`\n<http://127.0.0.1:8080>"'
go; go; is "once" "$(heard '')" 1
: > /srv/slack; brought="[$C,$B,$A,$Z]" publish c000004; go; is "the next names only its own" "$(cat /srv/slack)" '*Live*\nAna\u2019s changes are live.\n> Wider wheel\n`cccc333`\n<http'; is "and nothing that was said before" "$(grep -c 'Softer\|Ben' /srv/slack)" 0
D=$(one c000005 Ben 'Rounder dots' dddd444); E=$(one c000006 Cy 'Calmer words' eeee555)
: > /srv/slack; echo broken > /srv/slack-is; brought="[$D,$C,$B,$A,$Z]" publish c000005; go; brought="[$E,$D,$C,$B,$A,$Z]" publish c000006; go
is "with Slack away through two versions nothing is said" "$(heard '')" 0; echo fine > /srv/slack-is; go
is "and once it is back, one message names both" "$(cat /srv/slack)" 'Ben\u2019s and Cy\u2019s changes are live.\n> Ben: Rounder dots `dddd444`\n> Cy: Calmer words `eeee555`'
F=$(one c000007 Ana 'Never worked' ffff666); G=$(one c000008 Ben 'Works again' aaaa777)
: > /srv/slack; brought="[$F,$E,$D]" publish c000007 no-script; go; brought="[$G,$F,$E,$D]" publish c000008; go
is "one that was refused, and works with the next, is named too" "$(tail -n 1 /srv/slack)" '> Ana: Never worked `ffff666`\n> Ben: Works again `aaaa777`'
: > /srv/slack; go rollback; go resume; is "back and forward by hand names what came back" "$(tail -n 1 /srv/slack)" '> Ana: Never worked `ffff666`\n> Ben: Works again'
many=$(for i in $(seq 100 119); do one "e000$i" Ana "$(printf 'x%.0s' $(seq 190))" "e000$i"; echo ,; done)
: > /srv/slack; brought="[${many%,}]" publish c000009; go; is "a list this server cannot place, and as long as they come, leaves the newest" "$(cat /srv/slack)" '*Live*\nAna\u2019s changes are live.\n> Softer cards\n`abc1234`'
: > /srv/slack; brought='{"not": [a list' publish c00000a; go; is "and so does one that cannot be read" "$(site) $(cat /srv/slack)" 'c00000a {"text": "\u2705 *Live*\nAna\u2019s changes are live.\n> Softer cards'
rm /srv/secrets/slack-webhook; : > /srv/slack; publish 2222222; go; is "with no address nothing is sent and everything works" "$(site) $(heard '')" "2222222 0"
is "the neighbor was never touched" "$(docker inspect -f '{{.State.StartedAt}} {{.RestartCount}}' neighbor)" "$neighbor"
is "older images are let go, down to five" "$(wc -l < /srv/state/history)" 5
docker image rm "$DEMO_REPOSITORY:kept-broken" "$DEMO_REPOSITORY:main" "$DEMO_REPOSITORY:demo" "$DEMO_REPOSITORY:demo-ddddddd" > /dev/null 2>&1
is "and refused ones too" "$(docker images "$DEMO_REPOSITORY" --format '{{.Tag}}' | grep -c kept-)" 5; is "with nothing else left of this app" "$([ "$(here_now)" -le 6 ] && echo yes || docker images)" yes
echo; cat /srv/log/deploy.log
exit $failed
INSIDE
code=$?
if [ $code = 0 ]; then echo "Everything is as it should be."; else echo "Something is wrong."; fi
exit $code
