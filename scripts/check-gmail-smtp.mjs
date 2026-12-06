// Checks whether Gmail accepts an SMTP username + app password, without sending any email.
// The password is typed at a hidden prompt; it is never printed, saved or sent anywhere except Gmail.
// Usage:  node scripts/check-gmail-smtp.mjs            (asks for the address and password)
import tls from 'node:tls';
import readline from 'node:readline';

// One shared prompt; while `muted` is set, typed characters are not echoed.
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
let muted = false;
const write = rl._writeToOutput.bind(rl);
rl._writeToOutput = (s) => {
  if (!muted || s.includes('\n')) write(muted ? '\n' : s);
};
// Queue lines so nothing is lost when input arrives faster than the questions.
const lines = [];
const pending = [];
rl.on('line', (l) => (pending.length ? pending.shift()(l) : lines.push(l)));
function ask(question, hidden = false) {
  process.stdout.write(question);
  muted = hidden;
  return new Promise((resolve) => {
    const done = (answer) => {
      muted = false;
      resolve(answer);
    };
    if (lines.length) done(lines.shift());
    else pending.push(done);
  });
}

const user = (await ask('Gmail address [learnivo.app@gmail.com]: ')).trim() || 'learnivo.app@gmail.com';
const raw = await ask('App password (hidden as you type): ', true);
rl.close();
const pass = raw.replace(/\s+/g, '');
console.log(`Password length after removing spaces: ${pass.length} (a Google app password has 16 letters)`);

const socket = tls.connect({ host: 'smtp.gmail.com', port: 465, servername: 'smtp.gmail.com' });
socket.setEncoding('utf8');
let buffer = '';
const waiters = [];
socket.on('data', (d) => {
  buffer += d;
  // A complete SMTP reply ends with a line "NNN text" (space, not dash, after the code).
  const lines = buffer.split('\r\n');
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^\d{3} /.test(lines[i])) {
      const reply = lines.slice(0, i + 1).join('\n');
      buffer = lines.slice(i + 1).join('\r\n');
      waiters.shift()?.(reply);
      return;
    }
  }
});
const next = () => new Promise((resolve) => waiters.push(resolve));
const send = (line) => {
  socket.write(line + '\r\n');
  return next();
};

try {
  await next(); // greeting
  await send('EHLO learnivo-check');
  const reply = await send('AUTH PLAIN ' + Buffer.from(`\0${user}\0${pass}`).toString('base64'));
  if (reply.startsWith('235')) {
    console.log('\nRESULT: Gmail ACCEPTED this address and app password.');
    console.log('Paste exactly this password (no spaces) into Supabase -> Emails -> SMTP Settings -> Password, and Save.');
  } else {
    console.log('\nRESULT: Gmail REJECTED it:');
    console.log('  ' + reply.split('\n')[0].slice(0, 120));
    console.log('Make a new app password while signed in as ' + user + ' at https://myaccount.google.com/apppasswords');
  }
  socket.write('QUIT\r\n');
} catch (e) {
  console.log('Could not reach Gmail:', e instanceof Error ? e.message : String(e));
} finally {
  socket.end();
}
