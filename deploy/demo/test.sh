#!/bin/bash
# Tries emotions-demo.sh on a pretend server: a container with its own Docker and its own registry, removed at the end.
# It runs twice at once, for each of the two ways Docker keeps images. It never touches the real demo, the real registry or any other container. It needs Docker: bash deploy/demo/test.sh
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
if [ -z "${1:-}" ]; then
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
  -e DOCKER_TLS_CERTDIR= -v "$here:/repo:ro" -v "$here/../nginx.conf:/nginx.conf:ro" docker:dind dockerd --host=unix:///var/run/docker.sock --feature "containerd-snapshotter=$([ "$1" = new ] && echo true || echo false)" > /dev/null || exit 1
docker exec -i "$server" sh -c 'apk add -q bash curl coreutils grep sed util-linux python3 tzdata && until docker info > /dev/null 2>&1; do sleep 1; done && bash -s' <<'INSIDE'
set -uo pipefail
cp /repo/emotions-demo.sh /usr/local/bin/emotions-demo.sh && chmod +x /usr/local/bin/emotions-demo.sh
export DEMO_REPOSITORY=localhost:5000/emotions-web DEMO_COMPOSE=/srv/emotions/docker-compose.yml DEMO_STATE=/srv/state DEMO_LOG=/srv/log/deploy.log DEMO_SECRETS=/srv/secrets DEMO_PATIENCE=6
mkdir -p /srv/emotions /srv/secrets/docker /srv/log && cp /repo/docker-compose.yml /srv/emotions/
docker run -d --name registry -p 5000:5000 registry:2 > /dev/null 2>&1
docker run -d --name neighbor nginx:1.29-alpine > /dev/null 2>&1
neighbor=$(docker inspect -f '{{.State.StartedAt}} {{.RestartCount}}' neighbor)
until curl -fsS http://localhost:5000/v2/ > /dev/null 2>&1; do sleep 1; done
# Catches what would go to Slack.
python3 -c '
import http.server
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        open("/srv/slack", "ab").write(self.rfile.read(int(self.headers["content-length"])) + b"\n")
        self.send_response(200); self.end_headers()
    def log_message(self, *a): pass
http.server.HTTPServer(("127.0.0.1", 9000), H).serve_forever()' &
echo http://127.0.0.1:9000/ > /srv/secrets/slack-webhook; touch /srv/slack

failed=0
is() { if [[ "$2" == *"$3"* ]]; then echo "  ok    $1"; else echo "  WRONG $1"; echo "        wanted: $3"; echo "        got:    $2"; failed=1; fi; }
go() { out=$(emotions-demo.sh "$@" 2>&1); code=$?; }
site() { curl -fsS -m 5 http://127.0.0.1:8080/version.json 2>/dev/null | sed 's/.*"build":"\(.......\).*/\1/'; }
id() { printf '%s%033d' "$1" 0; }
n=0
beside=$(docker network inspect -f '{{(index .IPAM.Config 0).Gateway}}' bridge | sed 's/[0-9]*$//')
# publish BUILD [how it is broken]: what the workflow would push
publish() {
  local build=$1 how=${2:-works} full d; full=$(id "$build"); n=$((n + 1)); d=$(mktemp -d); mkdir "$d/site"
  cp /repo/Dockerfile "$d/"; cp /nginx.conf "$d/nginx.conf"
  echo "<!doctype html><div id=\"root\"></div><script src=\"/_expo/app.js\" defer></script>" > "$d/site/index.html"
  mkdir "$d/site/_expo"; head -c 5000 /dev/zero | tr '\0' ' ' > "$d/site/_expo/app.js"; echo '{}' > "$d/site/manifest.webmanifest"
  echo "{\"build\":\"$full\"}" > "$d/site/version.json"
  case $how in
    crashes) echo 'ENTRYPOINT ["false"]' >> "$d/Dockerfile" ;;
    no-script) rm "$d/site/_expo/app.js" ;;
    wrong-build) echo '{"build":"something else"}' > "$d/site/version.json" ;;
    # Works beside the running one, and fails in its place: only the one beside is on Docker's own network.
    fails-in-place) printf '%s\n' '#!/bin/sh' "case \"\$(hostname -i)\" in $beside*) ;; *) exit 1 ;; esac" > "$d/early.sh"; chmod +x "$d/early.sh"; echo 'COPY early.sh /early.sh
ENTRYPOINT ["/bin/sh", "-c", "/early.sh && exec nginx -g \"daemon off;\""]' >> "$d/Dockerfile" ;;
  esac
  docker build -q -t "$DEMO_REPOSITORY:demo" -t "$DEMO_REPOSITORY:demo-$build" --label "org.opencontainers.image.revision=$full" \
    --label "org.opencontainers.image.created=2026-12-30T00:00:$(printf %02d "$n")Z" --label "dev.emotions.by=Ana" --label "dev.emotions.what=${3:-Softer cards}" "$d" > /dev/null || exit 1
  docker push -q "$DEMO_REPOSITORY:demo" > /dev/null; docker push -q "$DEMO_REPOSITORY:demo-$build" > /dev/null
  docker rmi "$DEMO_REPOSITORY:demo" "$DEMO_REPOSITORY:demo-$build" > /dev/null 2>&1; rm -r "$d"
}

echo "Docker keeps images with $(docker info -f '{{.Driver}}')"
echo "The change from the image that runs today"
publish 0000001; docker pull -q "$DEMO_REPOSITORY:demo" > /dev/null
DEMO_IMAGE="$DEMO_REPOSITORY:demo" docker compose -f "$DEMO_COMPOSE" up -d > /dev/null 2>&1
publish aaaaaa1; go; is "the new image goes live" "$(site)" aaaaaa1; is "and says so" "$out" "LIVE aaaaaa1 by Ana: Softer cards"
go; is "nothing to do the next minute" "[$out]" "[]"

echo "How it is held in"
c=$(docker compose -f "$DEMO_COMPOSE" ps -q)
is "no rights, nothing to write on, not root" "$(docker inspect -f '{{.Config.User}} {{.HostConfig.ReadonlyRootfs}} {{.HostConfig.CapDrop}} {{.HostConfig.Memory}} {{len .Mounts}}' "$c")" "101:101 true [ALL] 134217728 0"
is "it cannot reach out" "$(docker exec "$c" wget -q -T 4 -O - http://1.1.1.1/ 2>&1; echo "exit $?")" "exit 1"
is "the neighbor can, so that means something" "$(docker exec neighbor wget -q -T 8 -O /dev/null http://1.1.1.1/ 2>&1; echo "exit $?")" "exit 0"

docker network create proxy > /dev/null
is "a proxy in another container still reaches it" "$(docker run --rm --network proxy --add-host host.docker.internal:host-gateway --entrypoint wget nginx:1.29-alpine -q -T 5 -O - http://host.docker.internal:8080/healthz 2>&1)" ok

echo "Broken images"
for how in crashes no-script wrong-build; do
  n0=$(printf 'bbbbbb%s' "${#how}" | cut -c1-7); publish "$n0" "$how"
  go; is "$how is refused" "$out" "REFUSED $n0"; is "and the demo stays" "$(site)" aaaaaa1
  go; is "and it is not tried again" "[$out]" "[]"
done
publish ccccccc fails-in-place
go; is "one that fails in its place is put back" "$out" "PUT BACK aaaaaa1"; is "and the demo works" "$(site)" aaaaaa1
go; is "and it is not tried again" "[$out]" "[]"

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
docker stop registry > /dev/null; go; is "no registry, no change" "$(site)" 1111111; is "said once" "$out" "could not be fetched"; go; is "and not again" "[$out]" "[]"
docker start registry > /dev/null; until curl -fsS http://localhost:5000/v2/ > /dev/null 2>&1; do sleep 1; done
docker compose -f "$DEMO_COMPOSE" down > /dev/null 2>&1; go; is "a demo that was taken away comes back" "$(site)" 1111111
publish 2222222 works 'Quote " $(touch /srv/oops) <b> & done'; rm -f /srv/state/told; go
is "words from a commit are only words" "$(ls /srv/oops 2>&1)" "No such file"; is "and Slack gets them safely" "$(grep Quote /srv/slack)" 'Quote \" $(touch /srv/oops) &lt;b&gt; &amp; done'
is "Slack heard of the refusals, and of one update in fifteen minutes" "$(grep -c 'not updated' /srv/slack) $(grep -c 'put back' /srv/slack) $(grep -c 'Demo updated' /srv/slack)" "3 1 2"
is "the neighbor was never touched" "$(docker inspect -f '{{.State.StartedAt}} {{.RestartCount}}' neighbor)" "$neighbor"
is "older images are let go, down to five" "$(wc -l < /srv/state/history)" 5
echo; cat /srv/log/deploy.log
exit $failed
INSIDE
code=$?
if [ $code = 0 ]; then echo "Everything is as it should be."; else echo "Something is wrong."; fi
exit $code
