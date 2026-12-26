// Newest record first. The video timestamp only breaks ties between records saved together,
// because it restarts at 0 for every video.
export const NEWEST_FIRST = { createdAt: -1, timestamp: -1 };

// Filter matching the most recent pipeline run (records without a runId form one group)
export const latestRunFilter = async (Model) => {
  const latest = await Model.findOne().sort(NEWEST_FIRST).select('runId').lean();
  return { runId: latest?.runId ?? null };
};

// Lets the dashboard tell live readings from old ones, without comparing two computers' clocks
export const describeAge = (log) => ({
  runId: log?.runId ?? null,
  ageSeconds: log ? Math.max(0, Math.round((Date.now() - log.createdAt) / 1000)) : null,
});

// Number of history records: ?limit=, 100 by default and 2000 at most
export const historyLimit = (query) => Math.min(Math.max(parseInt(query.limit, 10) || 100, 1), 2000);
