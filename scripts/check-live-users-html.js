const crypto = require('crypto');
const fs = require('fs');

const SECRET = 'ai-tms-vspl-cloudsql-secure-secret-2026';
const user = { id: 'admin-id', email: 'data.analyst@vijayspheroidals.com', name: 'Darshan', role: 'admin', iat: Date.now() };
const payload = Buffer.from(JSON.stringify(user)).toString('base64url');
const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
const token = payload + '.' + sig;

async function main() {
  const res = await fetch('https://tms.vijayspheroidals.in/dashboard/users', {
    headers: { 'Cookie': 'ai_tms_session=' + token }
  });
  const body = await res.text();
  fs.writeFileSync('temp-body.html', body);
  console.log('Saved to temp-body.html, size:', body.length);
  console.log('Includes Viewer:', body.includes('Viewer'));
  console.log('Includes viewer:', body.includes('viewer'));
  console.log('Includes Operator:', body.includes('Operator'));

  // Search for chunks referenced
  const chunks = body.match(/\/_next\/static\/chunks\/[a-zA-Z0-9_\-\.]+\.js/g);
  console.log('Referenced chunks:', chunks);
}

main().catch(console.error);
