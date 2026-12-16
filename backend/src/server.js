// Entry point: wait for the database, create tables, add demo data, start the API
const app = require('./app');
const { waitForDb, createTables } = require('./db');
const { seedIfEmpty, seedMilestonesIfEmpty } = require('./db/seed');

const PORT = process.env.PORT || 5000;

(async () => {
  try {
    await waitForDb();
    await createTables();
    await seedMilestonesIfEmpty();
    await seedIfEmpty();
    app.listen(PORT, () => console.log(`FYP Connect API running on http://localhost:${PORT}`));
  } catch (err) {
    console.error('Failed to start:', err.message);
    process.exit(1);
  }
})();
