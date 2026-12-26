export const describeError = (error) => {
  if (!error.response) return 'The backend is not answering. Check that it is running.';
  if (error.response.status === 503) return 'The backend is running, but it has no connection to MongoDB.';
  return error.response.data?.error || `The backend answered with status ${error.response.status}.`;
};
