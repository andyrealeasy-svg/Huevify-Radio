import fs from 'fs';

async function run() {
  const res = await fetch('https://t.me/s/Huevify', { 
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' } 
  });
  const text = await res.text();
  fs.writeFileSync('output.html', text);
  console.log("Written to output.html", text.length);
}
run();
