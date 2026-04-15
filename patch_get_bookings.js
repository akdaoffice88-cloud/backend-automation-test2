import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf8');

content = content.replace(
  `      const bookingsRes = await pool.query(bookingsQuery, params);
      const logsRes = await pool.query("SELECT * FROM stage_logs");
      
      const bookings = bookingsRes.rows;
      const logs = logsRes.rows;`,
  `      const bookingsRes = await pool.query(bookingsQuery, params);
      const bookings = bookingsRes.rows;
      
      let logs = [];
      if (bookings.length > 0) {
        const bookingIds = bookings.map(b => b.id);
        if (usePostgres) {
          const logsRes = await pool.query("SELECT * FROM stage_logs WHERE bookingId = ANY($1)", [bookingIds]);
          logs = logsRes.rows;
        } else {
          const chunkSize = 100;
          for (let i = 0; i < bookingIds.length; i += chunkSize) {
            const chunk = bookingIds.slice(i, i + chunkSize);
            const placeholders = chunk.map(() => '?').join(',');
            const logsRes = await pool.query(\`SELECT * FROM stage_logs WHERE bookingId IN (\${placeholders})\`, chunk);
            logs.push(...logsRes.rows);
          }
        }
      }`
);

fs.writeFileSync('server.ts', content);
console.log('Patched GET /api/bookings');
