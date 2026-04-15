import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf8');

content = content.replace(
  `        const bookingDate = b.bookingDate || new Date().toISOString();
        const retailDateStr = b.retailDate || b.RetailDate || b['Retail Date'] || b.Inv_dt || b.inv_dt || b.INV_DT || b['Inv_dt'] || "";
        const retailDate = typeof retailDateStr === 'string' && retailDateStr.trim() !== "" ? retailDateStr.trim() : null;`,
  `        const bookingDate = parseCSVDate(b.bookingDate) || new Date().toISOString();
        const retailDateStr = b.retailDate || b.RetailDate || b['Retail Date'] || b.Inv_dt || b.inv_dt || b.INV_DT || b['Inv_dt'] || "";
        const retailDate = parseCSVDate(retailDateStr);`
);

fs.writeFileSync('server.ts', content);
console.log('Patched date parsing for bookings');
