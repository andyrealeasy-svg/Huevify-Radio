import fs from 'fs';

async function run() {
  const res = await fetch('https://t.me/durov/1?embed=1', { 
    headers: { 'User-Agent': 'Mozilla/5.0' } 
  });
  console.log("Status:", res.status);
  const text = await res.text();
  console.log("Response len:", text.length, "audio?", text.includes('audio'));
}
run();



