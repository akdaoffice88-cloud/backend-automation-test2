import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf8');

content = content.replace(
  `      const currentDataRes = await pool.query(query, params);
      const logsRes = await pool.query('SELECT bookingId, stage, updatedAt FROM stage_logs WHERE stage IN (\\'Completed\\', \\'PSF Completed\\')');
      const logsMap: Record<string, any> = {};
      logsRes.rows.forEach(l => {
        logsMap[l.bookingid || l.bookingId] = l;
      });`,
  `      const currentDataRes = await pool.query(query, params);
      
      const currentBookings = currentDataRes.rows;
      const logsMap: Record<string, any> = {};
      
      if (currentBookings.length > 0) {
        const bookingIds = currentBookings.map(b => b.id);
        if (usePostgres) {
          const logsRes = await pool.query("SELECT bookingId, stage, updatedAt FROM stage_logs WHERE stage IN ('Completed', 'PSF Completed') AND bookingId = ANY($1)", [bookingIds]);
          logsRes.rows.forEach(l => {
            logsMap[l.bookingid || l.bookingId] = l;
          });
        } else {
          const chunkSize = 100;
          for (let i = 0; i < bookingIds.length; i += chunkSize) {
            const chunk = bookingIds.slice(i, i + chunkSize);
            const placeholders = chunk.map(() => '?').join(',');
            const logsRes = await pool.query(\`SELECT bookingId, stage, updatedAt FROM stage_logs WHERE stage IN ('Completed', 'PSF Completed') AND bookingId IN (\${placeholders})\`, chunk);
            logsRes.rows.forEach(l => {
              logsMap[l.bookingid || l.bookingId] = l;
            });
          }
        }
      }`
);

fs.writeFileSync('server.ts', content);
console.log('Patched GET /api/analytics');
