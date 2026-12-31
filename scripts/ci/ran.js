// Says whether a long check already passed somewhere on the same app, so a pull request that changes only a guide, a unit test
// or a script does not wait for it, and several pull requests in a row do not each repeat it.
//
//   node scripts/ci/ran.js browser        in ci.yml. Writes same=true or same=false to GITHUB_OUTPUT
//   node scripts/ci/ran.js container
//
// "The same app" is every file that can change what the check sees, by its id in Git. What cannot is named below, and a file
// nobody thought of counts as one that can. Everything comes from GitHub's own records. There is no shared cache in it,
// because code from a branch could write to one.
//
// Only a check that really ran in the last 24 hours counts, never one that was itself passed on. Anything unclear means "run it".
const { spawnSync } = require('node:child_process');
const { appendFileSync } = require('node:fs');
const { env: around } = require('node:process');

const HOURS = 24;
/** How many earlier runs to look at, the newest first. Each takes two or three questions, and GitHub answers a thousand an hour. */
const LOOK_AT = 15;

/** What no web build or browser ever reads. */
const ELSEWHERE = [
  /^docs\//, /^__tests__\//, /^__mocks__\//, /^\.impeccable\//, /^\.claude\//, /^[A-Z]+\.md$/,
  // How the checks themselves run does count.
  /^\.github\/(?!workflows\/ci\.yml$)/, /^scripts\/(?!ci\/ran\.js$)/, /^deploy\/demo\//,
  /^(eslint\.config\.js|jest\.global-setup\.js|eas\.json|\.easignore)$/,
  // Metro never puts these in a web build.
  /\.(ios|android|native)\.[jt]sx?$/,
];
/** `proof` is the step that does the work. When it was skipped, the job passed without it. */
const LONG = {
  browser: { proof: 'Browser tests', but: [...ELSEWHERE, /^deploy\//, /^(Dockerfile|\.dockerignore)$/] },
  container: { proof: 'The container answers and sends its security headers', but: [...ELSEWHERE, /^e2e\//, /^playwright\.config\.ts$/] },
};

const really = (job, name) => job.steps?.filter((s) => s.name === LONG[name].proof && s.conclusion === 'success').length === 1;

/** The files that count for a check: each path with its kind and id. */
const filesFor = (name, tree) =>
  tree.filter((f) => f.type !== 'tree' && !LONG[name].but.some((not) => not.test(f.path))).map((f) => `${f.mode} ${f.sha} ${f.path}`).sort().join('\n');

/**
 * `ask` gets one answer from GitHub, or throws. `tree` is what is checked out here.
 * @returns {{ same: boolean, why: string }}
 */
function ran({ name, event, attempt, repo, tree, now }, ask) {
  const no = (why) => ({ same: false, why });
  try {
    if (!['pull_request', 'push'].includes(event)) return no('This run was started by hand.');
    if (Number(attempt) !== 1) return no('This run was started again.');
    const here = filesFor(name, tree);
    if (!here) return no('There are no files to compare.');
    const recent = (time) => { const hours = (now - Date.parse(time)) / 3_600_000; return hours >= 0 && hours <= HOURS; };

    const runs = ask(`actions/workflows/ci.yml/runs?event=pull_request&per_page=60`).workflow_runs
      .filter((r) => r.path.split('@')[0] === '.github/workflows/ci.yml' && r.event === 'pull_request' && r.head_repository?.full_name === repo && recent(r.created_at))
      .slice(0, LOOK_AT);
    for (const run of runs) {
      // The name says where to look. What it points to has to be the commit this run was for, joined to main.
      const [, commit] = /^Tested ([0-9a-f]{40}) for #\d+(?: |$)/.exec(run.display_title) ?? [];
      if (!commit) continue;
      const { jobs } = ask(`actions/runs/${run.id}/jobs?filter=latest&per_page=100`);
      const job = jobs.find((j) => j.name === name && j.conclusion === 'success' && j.run_id === run.id && j.head_sha === run.head_sha);
      if (!job || !recent(job.completed_at) || !really(job, name)) continue;
      const { parents, tree: its } = ask(`git/commits/${commit}`);
      if (parents.length !== 2 || parents[1].sha !== run.head_sha) continue;
      const there = ask(`git/trees/${its.sha}?recursive=1`);
      if (there.truncated || filesFor(name, there.tree) !== here) continue;
      return { same: true, why: `The same app passed it at ${job.completed_at}: ${job.html_url}` };
    }
    return no(`None of the last ${runs.length} runs passed it on the same app.`);
  } catch (e) {
    return no(`GitHub's records could not be read (${String(e?.message ?? e).split('\n')[0].slice(0, 200)}).`);
  }
}

module.exports = { LONG, filesFor, ran, really };

if (require.main === module) {
  const [, , name] = process.argv;
  const repo = around.GITHUB_REPOSITORY;
  const call = (program, args) => {
    const got = spawnSync(program, args, { encoding: 'utf8', timeout: 30_000, maxBuffer: 1 << 26 });
    if (got.status !== 0) throw new Error(got.stderr || 'no answer');
    return got.stdout;
  };
  let answer;
  try {
    const tree = call('git', ['ls-tree', '-r', '-z', 'HEAD']).split('\0').filter(Boolean).map((line) => {
      const [, mode, type, sha, path] = /^(\d+) (\w+) ([0-9a-f]+)\t([\s\S]+)$/.exec(line);
      return { mode, type, sha, path };
    });
    answer = ran({ name, event: around.GITHUB_EVENT_NAME, attempt: around.GITHUB_RUN_ATTEMPT, repo, tree, now: Date.now() }, (path) => JSON.parse(call('gh', ['api', `repos/${repo}/${path}`])));
  } catch (e) {
    answer = { same: false, why: String(e?.message ?? e).split('\n')[0] };
  }
  const said = `${name}: ${answer.same ? 'not run again.' : 'runs.'} ${answer.why}`;
  console.log(said);
  if (around.GITHUB_STEP_SUMMARY) appendFileSync(around.GITHUB_STEP_SUMMARY, `${said}\n\n`);
  if (around.GITHUB_OUTPUT) appendFileSync(around.GITHUB_OUTPUT, `same=${answer.same}\n`);
}
