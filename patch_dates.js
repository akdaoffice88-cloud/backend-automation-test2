import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf8');

const parseCSVDateFunc = `
function parseCSVDate(dateStr: any): string | null {
  if (!dateStr) return null;
  const s = String(dateStr).trim();
  if (s === '') return null;
  
  const match = s.match(/^(\\d{1,2})[-/](\\d{1,2})[-/](\\d{4})/);
  if (match) {
    const p1 = parseInt(match[1]);
    const p2 = parseInt(match[2]);
    const year = match[3];
    
    if (p1 > 12) {
      return \`\${year}-\${match[2].padStart(2, '0')}-\${match[1].padStart(2, '0')}T00:00:00.000Z\`;
    }
    if (p2 > 12) {
      return \`\${year}-\${match[1].padStart(2, '0')}-\${match[2].padStart(2, '0')}T00:00:00.000Z\`;
    }
    return \`\${year}-\${match[2].padStart(2, '0')}-\${match[1].padStart(2, '0')}T00:00:00.000Z\`;
  }
  
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    return d.toISOString();
  }
  return null;
}
`;

// Insert after imports
content = content.replace(
  "const app = express();",
  parseCSVDateFunc + "\nconst app = express();"
);

// Update /api/bookings import
content = content.replace(
  `const bookingDate = b.bookingDate || new Date().toISOString();
          const retailDateStr = b.retailDate || b.RetailDate || b['Retail Date'] || b.Inv_dt || b.inv_dt || b.INV_DT || b['Inv_dt'] || "";
          const retailDate = typeof retailDateStr === 'string' && retailDateStr.trim() !== "" ? retailDateStr.trim() : null;`,
  `const bookingDate = parseCSVDate(b.bookingDate) || new Date().toISOString();
          const retailDateStr = b.retailDate || b.RetailDate || b['Retail Date'] || b.Inv_dt || b.inv_dt || b.INV_DT || b['Inv_dt'] || "";
          const retailDate = parseCSVDate(retailDateStr);`
);

// Update /api/retail-data import
content = content.replace(
  `const retailDateStr = r.retailDate || r.RetailDate || r['Retail Date'] || r.retaildate || r.Inv_dt || r.inv_dt || r.INV_DT || r['Inv_dt'] || "";
        const retailDate = typeof retailDateStr === 'string' && retailDateStr.trim() !== "" ? retailDateStr.trim() : null;`,
  `const retailDateStr = r.retailDate || r.RetailDate || r['Retail Date'] || r.retaildate || r.Inv_dt || r.inv_dt || r.INV_DT || r['Inv_dt'] || "";
        const retailDate = parseCSVDate(retailDateStr);`
);

// Update historical bookings import
content = content.replace(
  `const bookingDate = b.bookingDate || b.BookingDate || new Date().toISOString();
        const retailDateStr = b.retailDate || b.RetailDate || b['Retail Date'] || b.Inv_dt || b.inv_dt || b.INV_DT || b['Inv_dt'] || "";
        const retailDate = typeof retailDateStr === 'string' && retailDateStr.trim() !== "" ? retailDateStr.trim() : null;`,
  `const bookingDate = parseCSVDate(b.bookingDate || b.BookingDate) || new Date().toISOString();
        const retailDateStr = b.retailDate || b.RetailDate || b['Retail Date'] || b.Inv_dt || b.inv_dt || b.INV_DT || b['Inv_dt'] || "";
        const retailDate = parseCSVDate(retailDateStr);`
);

fs.writeFileSync('server.ts', content);
console.log('Patched date parsing');
