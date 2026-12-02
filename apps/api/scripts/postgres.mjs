import EmbeddedPostgres from 'embedded-postgres';

const postgres = new EmbeddedPostgres({
  databaseDir: './data/postgres',
  user: 'careerpilot',
  password: 'careerpilot',
  port: 5433,
  persistent: true,
  autoRehydrateSymlinks: true,
});

try {
  await postgres.initialise();
  console.log('Initialized a new PostgreSQL cluster.');
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (!/already|exist/i.test(message)) throw error;
  console.log('Using the existing PostgreSQL cluster.');
}

await postgres.start();

try {
  await postgres.createDatabase('careerpilot');
  console.log('Created the careerpilot database.');
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (!/already exists/i.test(message)) throw error;
}

console.log('PostgreSQL listening on localhost:5433');
