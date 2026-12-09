// Adds, removes or lists Learnivo moderators (the people who can use the Moderator console).
// Runs on your own computer with the service key from backend/.dev.vars; prints no keys.
//   npm run moderator -- list
//   npm run moderator -- add someone@example.com "why they are a moderator"
//   npm run moderator -- remove someone@example.com
import fs from 'node:fs';

const read = (f, k) => (fs.existsSync(f) ? (fs.readFileSync(f, 'utf8').match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1]?.trim() : undefined);
const URL_ = read('backend/.dev.vars', 'SUPABASE_URL');
const SEC = read('backend/.dev.vars', 'SUPABASE_SERVICE_ROLE_KEY');
if (!URL_ || !SEC) {
  console.log('Supabase is not configured in backend/.dev.vars (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).');
  process.exit(1);
}
const headers = { apikey: SEC, Authorization: `Bearer ${SEC}`, 'Content-Type': 'application/json', Prefer: 'return=representation' };
const [cmd, emailArg, ...noteParts] = process.argv.slice(2);
const email = (emailArg || '').trim().toLowerCase();

async function allUsers() {
  const out = [];
  for (let page = 1; page <= 50; page++) {
    const r = await fetch(`${URL_}/auth/v1/admin/users?page=${page}&per_page=200`, { headers });
    if (!r.ok) throw new Error(`Could not list accounts (${r.status}).`);
    const body = await r.json();
    const users = body.users ?? [];
    out.push(...users);
    if (users.length < 200) break;
  }
  return out;
}

try {
  if (cmd === 'list') {
    const r = await fetch(`${URL_}/rest/v1/platform_admins?select=user_id,note,added_at&order=added_at`, { headers });
    if (!r.ok) throw new Error(`Could not read the moderator list (${r.status}). Has the latest database migration been applied?`);
    const rows = await r.json();
    const byId = new Map((await allUsers()).map((u) => [u.id, u.email]));
    if (!rows.length) console.log('No moderators yet. Add one with: npm run moderator -- add you@example.com');
    for (const m of rows) console.log(`${byId.get(m.user_id) ?? m.user_id}  added ${m.added_at.slice(0, 10)}${m.note ? `  (${m.note})` : ''}`);
  } else if ((cmd === 'add' || cmd === 'remove') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const user = (await allUsers()).find((u) => (u.email || '').toLowerCase() === email);
    if (!user) throw new Error(`No Learnivo account uses ${email}. Sign up in the app with that address first.`);
    if (cmd === 'add') {
      const r = await fetch(`${URL_}/rest/v1/platform_admins?on_conflict=user_id`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=representation,resolution=merge-duplicates' },
        body: JSON.stringify({ user_id: user.id, note: noteParts.join(' ').slice(0, 200) }),
      });
      if (!r.ok) throw new Error(`Could not add the moderator (${r.status}).`);
      console.log(`${email} is now a moderator. They will see "Moderator console" under Study groups after reopening the app.`);
    } else {
      const r = await fetch(`${URL_}/rest/v1/platform_admins?user_id=eq.${user.id}`, { method: 'DELETE', headers });
      if (!r.ok) throw new Error(`Could not remove the moderator (${r.status}).`);
      const gone = await r.json();
      console.log(gone.length ? `${email} is no longer a moderator.` : `${email} was not a moderator.`);
    }
  } else {
    console.log('Usage:\n  npm run moderator -- list\n  npm run moderator -- add someone@example.com "optional note"\n  npm run moderator -- remove someone@example.com');
    process.exit(cmd ? 1 : 0);
  }
} catch (e) {
  console.log(e.message);
  process.exit(1);
}
