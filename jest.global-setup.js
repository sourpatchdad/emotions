// One time zone everywhere, and one whose clocks change, so date tests mean the same on a
// laptop and in CI.
module.exports = async () => {
  process.env.TZ = 'America/Chicago';
};
