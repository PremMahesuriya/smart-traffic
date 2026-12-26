const PLACEHOLDERS = ['change-this-in-production', 'dev-secret'];

// Refuse to start with missing or publicly known secrets
export const checkSecrets = () => {
  for (const name of ['JWT_SECRET', 'AI_API_KEY']) {
    const value = process.env[name];
    if (!value || PLACEHOLDERS.includes(value)) {
      throw new Error(`${name} is missing or still a placeholder. Set it in backend/.env (see .env.example) or in the environment settings of your host.`);
    }
  }
};
