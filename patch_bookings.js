import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf8');

content = content.replace(
  "for (const b of bookings) {",
  `const chunkSize = 50;
      for (let i = 0; i < bookings.length; i += chunkSize) {
        const chunk = bookings.slice(i, i + chunkSize);
        await Promise.all(chunk.map(async (b) => {`
);

content = content.replace(
  `        if (b.logs && b.logs.length > 0) {
          await client.query('DELETE FROM stage_logs WHERE bookingId = $1', [actualBookingId]);
          for (const log of b.logs) {
            await client.query(\`
              INSERT INTO stage_logs (id, bookingId, stage, updatedBy, updatedAt, comments, metadata)
              VALUES ($1, $2, $3, $4, $5, $6, $7)
            \`, [
              log.id, actualBookingId, log.stage, log.updatedBy, log.updatedAt, log.comments, 
              log.metadata ? JSON.stringify(log.metadata) : null
            ]);
          }
        }
      }`,
  `        if (b.logs && b.logs.length > 0) {
          await client.query('DELETE FROM stage_logs WHERE bookingId = $1', [actualBookingId]);
          await Promise.all(b.logs.map(log => 
            client.query(\`
              INSERT INTO stage_logs (id, bookingId, stage, updatedBy, updatedAt, comments, metadata)
              VALUES ($1, $2, $3, $4, $5, $6, $7)
            \`, [
              log.id, actualBookingId, log.stage, log.updatedBy, log.updatedAt, log.comments, 
              log.metadata ? JSON.stringify(log.metadata) : null
            ])
          ));
        }
      }));`
);

fs.writeFileSync('server.ts', content);
console.log('Patched bookings');
