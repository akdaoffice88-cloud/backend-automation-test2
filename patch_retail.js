import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf8');

content = content.replace(
  "for (const r of retailData) {",
  `const chunkSize = 50;
      for (let i = 0; i < retailData.length; i += chunkSize) {
        const chunk = retailData.slice(i, i + chunkSize);
        await Promise.all(chunk.map(async (r) => {`
);

content = content.replace(
  `            ]);
          }
        }
      }`,
  `            ]);
          }
        }
      }));`
);

fs.writeFileSync('server.ts', content);
console.log('Patched retail data');
