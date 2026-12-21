const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '../..');

async function withServer(documentRoot, run) {
    const socket = net.createServer();
    await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve));
    const port = socket.address().port;
    await new Promise(resolve => socket.close(resolve));
    const server = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', documentRoot], { stdio: 'ignore' });
    const origin = `http://127.0.0.1:${port}`;
    try {
        let ready = false;
        for (let attempt = 0; attempt < 100; attempt++) {
            try {
                await fetch(origin);
                ready = true;
                break;
            } catch {
                await new Promise(resolve => setTimeout(resolve, 20));
            }
        }
        assert.ok(ready, 'Servidor PHP não iniciou.');
        await run(origin);
    } finally {
        if (server.exitCode === null && server.signalCode === null) {
            server.kill();
            await new Promise(resolve => server.once('exit', resolve));
        }
    }
}

test('icon catalog and SVGs work at the web root and in a nested installation', async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'planmilt-icons-'));
    try {
        fs.mkdirSync(path.join(directory, 'nested'));
        fs.symlinkSync(root, path.join(directory, 'nested', 'PlanMilT'), 'dir');
        for (const [documentRoot, prefix] of [[root, ''], [directory, '/nested/PlanMilT']]) {
            await t.test(prefix || 'root', () => withServer(documentRoot, async origin => {
                const response = await fetch(`${origin}${prefix}/php/endpoints/icons.php`);
                assert.equal(response.status, 200);
                assert.match(response.headers.get('content-type'), /application\/json/);
                const icons = await response.json();
                for (const affiliation of ['c2', 'enemy', 'friend']) {
                    const icon = icons.find(value => value.startsWith(`${prefix}/symbols/${affiliation}/`));
                    assert.ok(icon, `Ícones ausentes: ${affiliation}`);
                    const image = await fetch(`${origin}${icon}`);
                    assert.equal(image.status, 200, icon);
                    assert.match(image.headers.get('content-type'), /image\/svg\+xml/);
                }
                assert.ok(icons.every(icon => icon.startsWith(`${prefix}/symbols/`) && icon.endsWith('.svg')));
            }));
        }
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});

test('missing symbol directories return an explicit error', async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'planmilt-icons-missing-'));
    try {
        const endpoints = path.join(directory, 'php', 'endpoints');
        fs.mkdirSync(endpoints, { recursive: true });
        fs.copyFileSync(path.join(root, 'php/endpoints/icons.php'), path.join(endpoints, 'icons.php'));
        await withServer(directory, async origin => {
            const response = await fetch(`${origin}/php/endpoints/icons.php`);
            assert.equal(response.status, 500);
            assert.match((await response.json()).error, /Não foi possível carregar/);
        });
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});
