const Database = require('better-sqlite3');
const db = new Database(':memory:');

db.exec('CREATE TABLE test (val TEXT)');
db.prepare('INSERT INTO test (val) VALUES (?)').run('hello');

try {
  const stmt = db.prepare('UPDATE test SET val = $p1');
  const info = stmt.run({ p1: undefined });
  console.log('Result:', info);
} catch (e) {
  console.error('Error:', e);
}
