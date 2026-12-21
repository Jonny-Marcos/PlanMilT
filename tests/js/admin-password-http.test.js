const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

test('admin password change requires authentication and the current password', async () => {
    const root = path.join(__dirname, '../..');
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'planmilt-admin-password-'));
    const databasePath = path.join(directory, 'test.sqlite');
    let server;
    try {
        const setup = spawnSync('php', ['-r', `
            $db = new PDO('sqlite:' . $argv[1]);
            $db->exec('CREATE TABLE admin_users (id INTEGER PRIMARY KEY, password_hash TEXT NOT NULL, must_change_password INTEGER NOT NULL, updated_at TEXT)');
            $db->exec('CREATE TABLE admin_login_attempts (id INTEGER PRIMARY KEY, address_hash TEXT NOT NULL, attempted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
            $db->prepare('INSERT INTO admin_users VALUES (1, ?, 1, datetime("now"))')->execute([password_hash('12345678', PASSWORD_DEFAULT)]);
            $db->exec('PRAGMA user_version=10');
        `, databasePath], { encoding: 'utf8' });
        assert.equal(setup.status, 0, setup.stderr);
        const socket = net.createServer();
        await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve));
        const port = socket.address().port;
        await new Promise(resolve => socket.close(resolve));
        server = spawn('php', ['-d', `session.save_path=${directory}`, '-S', `127.0.0.1:${port}`, '-t', root], {
            env: { ...process.env, PLANMILT_DB_PATH: databasePath },
            stdio: 'ignore'
        });
        const url = `http://127.0.0.1:${port}/php/endpoints/admin.php`;
        let cookie = '';
        let csrf = '';
        let response;
        for (let attempt = 0; attempt < 100; attempt++) {
            try { response = await fetch(url); break; }
            catch { await new Promise(resolve => setTimeout(resolve, 20)); }
        }
        assert.ok(response, 'The isolated PHP server did not start.');
        cookie = response.headers.get('set-cookie').split(';')[0];
        const html = await response.text();
        const match = html.match(/const adminConfig = (\{[^;]+\});/);
        assert.ok(match);
        csrf = JSON.parse(match[1]).csrf;
        async function request(action, data = {}) {
            const result = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Cookie: cookie },
                body: JSON.stringify({ action, csrf, ...data })
            });
            const nextCookie = result.headers.get('set-cookie');
            if (nextCookie) cookie = nextCookie.split(';')[0];
            const body = await result.json();
            if (body.csrf) csrf = body.csrf;
            return { status: result.status, body };
        }
        const change = { currentPassword: '12345678', newPassword: 'nova-senha' };
        assert.equal((await request('change_password', change)).status, 401);
        assert.equal((await request('login', { password: '12345678' })).status, 200);
        const denied = await request('change_password', { ...change, currentPassword: 'incorreta' });
        assert.equal(denied.status, 400);
        assert.match(denied.body.error, /senha atual está incorreta/);
        const updated = await request('change_password', change);
        assert.equal(updated.status, 200);
        assert.equal(updated.body.success, true);
        assert.equal((await request('logout')).status, 200);
        assert.equal((await request('login', { password: '12345678' })).status, 400);
        assert.equal((await request('login', { password: 'nova-senha' })).status, 200);
    } finally {
        if (server && server.exitCode === null && server.signalCode === null) {
            server.kill();
            await new Promise(resolve => server.once('exit', resolve));
        }
        for (const name of fs.readdirSync(directory)) fs.unlinkSync(path.join(directory, name));
        fs.rmdirSync(directory);
    }
});
