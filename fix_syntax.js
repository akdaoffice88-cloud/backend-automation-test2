import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf8');

content = content.replace(
  `      }));
      
      await client.query('COMMIT');
      res.status(201).json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(e);
      res.status(400).json({ error: "Failed to save bookings" });`,
  `      }));
      }
      
      await client.query('COMMIT');
      res.status(201).json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(e);
      res.status(400).json({ error: "Failed to save bookings" });`
);

content = content.replace(
  `      }));
      
      await client.query('COMMIT');
      res.status(201).json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(e);
      res.status(400).json({ error: "Failed to save retail data" });`,
  `      }));
      }
      
      await client.query('COMMIT');
      res.status(201).json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(e);
      res.status(400).json({ error: "Failed to save retail data" });`
);

fs.writeFileSync('server.ts', content);
console.log('Fixed syntax');
