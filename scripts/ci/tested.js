// Says whether main is, file for file, what a pull request already tested, so "Web image" need not test it twice.
//
//   node scripts/ci/tested.js        in a workflow on main. Writes same=true or same=false to GITHUB_OUTPUT
//
// "Same" is one fact: the Git tree of this commit is the tree the pull request's checks ran on. A tree is the id of every
// file there is, so the app, the tests, the packages and the workflows themselves are all the same, or the ids differ.
// Everything comes from GitHub's own records, and no note a branch leaves is read. A branch can choose the name of its run,
// so the name only says where to look: the commit it points to has to be this pull request's last commit joined to the main
// it was merged into, which is what GitHub tested.
//
// Anything else is "not same", and then every check runs: a push that was not one merge, a run started or repeated by hand,
// a check that did not pass, checks from more than a day ago, an answer that did not come. It never fails the run.
const { spawnSync } = require('node:child_process');
const { appendFileSync } = require('node:fs');
const { env: around } = require('node:process');
const { LONG, really } = require('./ran.js');

/** The jobs of ci.yml. Each has to have passed. A skipped one has not. */
const CHECKS = ['ci', 'browser', 'container'];
/** The machines, Chrome and Node behind the checks change by themselves, so an old pass is not worth a new one. */
const HOURS = 24;
const ID = /^[0-9a-f]{40}$/;

/**
 * `ask` gets one answer from GitHub, or throws.
 * @returns {{ same: boolean, why: string }}
 */
function tested({ event, ref, attempt, repo, sha, now }, ask) {
  const no = (why) => ({ same: false, why });
  try {
    if (event !== 'push' || ref !== 'refs/heads/main') return no('This is not a push to main.');
    // Whoever runs it again wants it run.
    if (Number(attempt) !== 1) return no('This run was started again by hand.');

    const merged = ask(`commits/${sha}/pulls`).filter((p) => p.merged_at && p.merge_commit_sha === sha && p.base.ref === 'main');
    if (merged.length !== 1) return no('This commit is not the merge of one pull request.');
    const [{ number, head }] = merged;
    if (head.repo?.full_name !== repo) return no(`#${number} came from another repository.`);

    const runs = ask(`actions/workflows/ci.yml/runs?event=pull_request&head_sha=${head.sha}&per_page=50`).workflow_runs;
    const [run] = runs.filter((r) => r.head_sha === head.sha && r.event === 'pull_request' && r.path.split('@')[0] === '.github/workflows/ci.yml').sort((a, b) => b.run_number - a.run_number);
    if (!run) return no(`#${number} has no checks for its last commit.`);
    if (run.status !== 'completed' || run.conclusion !== 'success') return no(`The checks of #${number} ended as ${run.conclusion ?? run.status}.`);

    const { jobs } = ask(`actions/runs/${run.id}/jobs?filter=latest&per_page=100`);
    const missing = CHECKS.filter((name) => jobs.filter((j) => j.name === name && j.conclusion === 'success' && j.run_id === run.id && j.head_sha === head.sha).length !== 1);
    if (missing.length > 0 || jobs.length !== CHECKS.length) return no(`Not every check of #${number} passed: ${missing.join(', ') || 'there are others now'}.`);
    // A check that was passed on from another run (ran.js) keeps that run's time, not its own. main asks for itself then.
    const passedOn = Object.keys(LONG).filter((name) => !really(jobs.find((j) => j.name === name), name));
    if (passedOn.length > 0) return no(`#${number} did not run these itself: ${passedOn.join(', ')}.`);
    // Each check by its own end. When only a failed one is run again, the run gets today's time and the others keep theirs.
    const old = jobs.filter((j) => { const hours = (now - Date.parse(j.completed_at)) / 3_600_000; return !(hours >= 0 && hours <= HOURS); });
    if (old.length > 0) return no(`Not from the last ${HOURS} hours, for #${number}: ${old.map((j) => j.name).join(', ')}.`);

    // A pull request is tested as it would look once merged. The run's name has the id of that commit and the number (ci.yml).
    // GitHub's list of pull requests in a run is of no use here: it is empty once they are merged.
    const [, commit, whose] = /^Tested ([0-9a-f]{40}) for #(\d+)(?: |$)/.exec(run.display_title) ?? [];
    if (!commit) return no(`The run of #${number} does not say which commit it tested.`);
    if (Number(whose) !== number) return no(`The newest checks of that commit belong to #${whose}, not to #${number}.`);
    const [then, here] = [commit, sha].map((id) => ask(`git/commits/${id}`));
    const [from, into] = [then, here].map((c) => c.parents.map((p) => p.sha));
    if (from.length !== 2 || from[1] !== head.sha) return no(`What was tested is not the last commit of #${number} joined to main.`);
    const [was, is] = [then.tree.sha, here.tree.sha];
    if (!ID.test(was) || was !== is || into.join() !== from.join()) return no(`main moved after #${number} was tested, so what it tested is not what is here.`);
    return { same: true, why: `#${number} tested exactly these files (tree ${is.slice(0, 10)}), and ${CHECKS.join(', ')} passed: ${run.html_url}` };
  } catch (e) {
    return no(`GitHub's records could not be read (${String(e?.message ?? e).split('\n')[0].slice(0, 200)}).`);
  }
}

module.exports = { CHECKS, tested };

if (require.main === module) {
  const repo = around.GITHUB_REPOSITORY;
  const ask = (path) => {
    const got = spawnSync('gh', ['api', `repos/${repo}/${path}`], { encoding: 'utf8', timeout: 30_000, maxBuffer: 1 << 26 });
    if (got.status !== 0) throw new Error(got.stderr || 'no answer');
    return JSON.parse(got.stdout);
  };
  const { same, why } = tested(
    { event: around.GITHUB_EVENT_NAME, ref: around.GITHUB_REF, attempt: around.GITHUB_RUN_ATTEMPT, repo, sha: around.GITHUB_SHA, now: Date.now() },
    ask,
  );
  const said = `${same ? 'The checks do not run again.' : 'Every check runs.'} ${why}`;
  console.log(said);
  if (around.GITHUB_STEP_SUMMARY) appendFileSync(around.GITHUB_STEP_SUMMARY, `${said}\n`);
  if (around.GITHUB_OUTPUT) appendFileSync(around.GITHUB_OUTPUT, `same=${same}\n`);
}
