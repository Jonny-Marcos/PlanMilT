const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function requestWithHost(url, options) {
    return new Promise((resolve, reject) => {
        const request = http.request(url, options, response => {
            let body = '';
            response.setEncoding('utf8');
            response.on('data', chunk => { body += chunk; });
            response.on('end', () => resolve({
                status: response.statusCode,
                headers: { get: name => response.headers[name.toLowerCase()] },
                text: async () => body,
                json: async () => JSON.parse(body)
            }));
        });
        request.on('error', reject);
        request.end(options.body);
    });
}

async function withServer(publicUrl, run, options = {}) {
    const socket = net.createServer();
    await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve));
    const port = socket.address().port;
    await new Promise(resolve => socket.close(resolve));
    const env = { ...process.env };
    if (publicUrl === null) delete env.PLANMILT_PUBLIC_URL;
    else env.PLANMILT_PUBLIC_URL = publicUrl;
    const server = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', options.documentRoot || root], { env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}${options.prefix || ''}/php/endpoints/discovery.php?resource=`;
    try {
        let ready = false;
        for (let attempt = 0; attempt < 100; attempt++) {
            try {
                await fetch(`${base}robots`);
                ready = true;
                break;
            } catch {
                await new Promise(resolve => setTimeout(resolve, 20));
            }
        }
        assert.ok(ready, 'Servidor PHP isolado não iniciou.');
        await run(base);
    } finally {
        if (server.exitCode === null && server.signalCode === null) {
            server.kill();
            await new Promise(resolve => server.once('exit', resolve));
        }
    }
}

test('discovery uses the configured installation URL, never the request Host', async () => {
    await withServer('https://example.test/plan/', async base => {
        const headers = { Host: 'untrusted.invalid' };
        let response = await requestWithHost(`${base}robots`, { headers });
        const robots = await response.text();
        assert.equal(response.status, 200);
        assert.match(robots, /Content-Signal: search=yes, ai-input=yes, ai-train=yes/);
        assert.match(robots, /Disallow: \/plan\/admin\.php/);
        assert.match(robots, /Sitemap: https:\/\/example\.test\/plan\/sitemap\.xml/);
        assert.doesNotMatch(robots, /untrusted/);

        response = await requestWithHost(`${base}sitemap`, { headers });
        const xml = await response.text();
        assert.match(response.headers.get('content-type'), /application\/xml/);
        assert.match(xml, /<loc>https:\/\/example\.test\/plan\/<\/loc>/);
        assert.match(xml, /<loc>https:\/\/example\.test\/plan\/sobre\.html<\/loc>/);
        assert.doesNotMatch(xml, /untrusted|admin\.php/);
        assert.equal(xml, read('sitemap.xml').replaceAll('https://aescoladatatica.fun/', 'https://example.test/plan/'));

        response = await fetch(`${base}sitemap`, { method: 'POST' });
        assert.equal(response.status, 405);
        assert.equal(response.headers.get('allow'), 'GET, HEAD');
        response = await fetch(`${base}sitemap`, { method: 'HEAD' });
        assert.equal(response.status, 200);
        assert.equal(await response.text(), '');
    });
});

test('missing or invalid public URL never produces a misleading sitemap', async () => {
    await withServer(null, async base => {
        const robots = await fetch(`${base}robots`);
        assert.equal(robots.status, 200);
        assert.doesNotMatch(await robots.text(), /Sitemap:/);
        const sitemap = await fetch(`${base}sitemap`);
        assert.equal(sitemap.status, 503);
        assert.match(await sitemap.text(), /PLANMILT_PUBLIC_URL/);
    });
    await withServer('https://user:pass@example.test/', async base => {
        assert.equal((await fetch(`${base}robots`)).status, 503);
        assert.equal((await fetch(`${base}sitemap`)).status, 503);
    });
});

test('official root host uses the fixed public URL without affecting other installations', async () => {
    await withServer(null, async base => {
        const headers = { Host: 'aescoladatatica.fun' };
        let response = await requestWithHost(`${base}robots`, { headers });
        assert.equal(response.status, 200);
        assert.equal(await response.text(), read('robots.txt'));

        response = await requestWithHost(`${base}sitemap`, { headers });
        assert.equal(response.status, 200);
        assert.equal(await response.text(), read('sitemap.xml'));

        const endpoint = base.replace('discovery.php?resource=', 'mcp.php');
        response = await requestWithHost(`${endpoint}?resource=card`, { headers });
        assert.equal((await response.json()).transport.endpoint, 'https://aescoladatatica.fun/mcp');
        response = await requestWithHost(endpoint, {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json', Origin: 'https://aescoladatatica.fun' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' })
        });
        assert.equal(response.status, 200);

        response = await requestWithHost(`${base}sitemap`, { headers: { Host: 'aescoladatatica.fun.untrusted.invalid' } });
        assert.equal(response.status, 503);
        response = await requestWithHost(`${base}sitemap`, { headers: { Host: 'asecoladatatica.fun' } });
        assert.equal(response.status, 503);
    });

    await withServer('https://example.test/plan/', async base => {
        const response = await requestWithHost(`${base}sitemap`, { headers: { Host: 'aescoladatatica.fun' } });
        assert.match(await response.text(), /<loc>https:\/\/example\.test\/plan\/<\/loc>/);
    });

    const script = [
        'require $argv[1];',
        'putenv("PLANMILT_PUBLIC_URL");',
        '$_SERVER["HTTP_HOST"] = "aescoladatatica.fun";',
        '$_SERVER["SCRIPT_NAME"] = "/plan/php/endpoints/discovery.php";',
        'echo json_encode(\\PlanMilT\\Infrastructure\\Http\\PublicUrl::get());'
    ].join(' ');
    assert.equal(execFileSync('php', ['-r', script, path.join(root, 'php/src/Infrastructure/Http/PublicUrl.php')], { encoding: 'utf8' }), 'null');
});

test('official subdirectory discovery uses its fixed URL and rejects other hosts', async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'planmilt-discovery-'));
    try {
        fs.symlinkSync(root, path.join(directory, 'PlanMilT'), 'dir');
        await withServer(null, async base => {
            const headers = { Host: 'aescoladatatica.fun' };
            const robots = await requestWithHost(`${base}robots`, { headers });
            assert.match(await robots.text(), /Sitemap: https:\/\/aescoladatatica\.fun\/PlanMilT\/sitemap\.xml/);
            const sitemap = await requestWithHost(`${base}sitemap`, { headers });
            assert.equal(sitemap.status, 200);
            const xml = await sitemap.text();
            assert.match(xml, /<loc>https:\/\/aescoladatatica\.fun\/PlanMilT\/<\/loc>/);
            assert.match(xml, /<loc>https:\/\/aescoladatatica\.fun\/PlanMilT\/sobre\.html<\/loc>/);
            const endpoint = base.replace('discovery.php?resource=', 'mcp.php');
            const card = await requestWithHost(`${endpoint}?resource=card`, { headers });
            assert.equal((await card.json()).transport.endpoint, 'https://aescoladatatica.fun/PlanMilT/mcp');
            const ping = await requestWithHost(endpoint, {
                method: 'POST',
                headers: { ...headers, 'Content-Type': 'application/json', Origin: 'https://aescoladatatica.fun' },
                body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' })
            });
            assert.equal(ping.status, 200);
            assert.equal((await requestWithHost(`${base}sitemap`, {
                headers: { Host: 'aescoladatatica.fun.untrusted.invalid' }
            })).status, 503);
        }, { documentRoot: directory, prefix: '/PlanMilT' });
        await withServer('https://example.test/other/', async base => {
            const response = await requestWithHost(`${base}sitemap`, { headers: { Host: 'aescoladatatica.fun' } });
            assert.match(await response.text(), /<loc>https:\/\/example\.test\/other\/<\/loc>/);
        }, { documentRoot: directory, prefix: '/PlanMilT' });
    } finally {
        fs.unlinkSync(path.join(directory, 'PlanMilT'));
        fs.rmdirSync(directory);
    }
});

test('sitemap escapes XML characters in a configured installation URL', async () => {
    await withServer('https://example.test/plan&map/', async base => {
        const response = await fetch(`${base}sitemap`);
        assert.equal(response.status, 200);
        assert.match(await response.text(), /<loc>https:\/\/example\.test\/plan&amp;map\/sobre\.html<\/loc>/);
    });
});

test('homepage negotiates Markdown without replacing preferred HTML', async () => {
    await withServer(null, async base => {
        for (const [accept, contentType, expected] of [
            ['text/markdown', 'text/markdown', '# PlanMilT'],
            ['text/markdown;q=0, text/html', 'text/html', '<!doctype html>'],
            ['text/html;q=1, text/markdown;q=0.5', 'text/html', '<!doctype html>'],
            ['text/markdown;q=0.9, text/html;q=0.2', 'text/markdown', '# PlanMilT'],
            ['text/markdown;q=0, */*;q=1', 'text/html', '<!doctype html>']
        ]) {
            const response = await fetch(`${base}home`, { headers: { Accept: accept } });
            assert.match(response.headers.get('content-type'), new RegExp(contentType));
            assert.equal(response.headers.get('vary'), 'Accept');
            assert.match(response.headers.get('link'), /<llms\.txt>.*text\/markdown/);
            assert.ok((await response.text()).startsWith(expected));
        }
    });
});

test('public documents advertise truthful metadata and one heading each', () => {
    const html = read('index.html');
    const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const graph = JSON.parse(json[1])['@graph'];
    assert.ok(graph.some(item => item['@type'] === 'SoftwareApplication'));
    assert.ok(graph.some(item => item['@type'] === 'WebSite'));
    assert.ok(graph.some(item => item.sameAs === 'https://github.com/Jonny-Marcos/PlanMilT'));
    assert.match(html, /rel="canonical" href="\.\/"/);
    assert.match(html, /name="description"/);
    for (const file of ['index.html', 'sobre.html', 'criador-tema.html', 'visualizador-3d.html']) {
        assert.equal((read(file).match(/<h1(?:\s|>)/gi) || []).length, 1, file);
    }
    assert.match(read('sobre.html'), /mailto:/);
    const config = read('.htaccess');
    assert.match(config, /resource=robots/);
    assert.match(config, /resource=sitemap/);
    assert.match(config, /resource=home/);
    assert.match(config, /Header add Link/);
});

test('WebMCP tool is read-only and registers only when the browser supports it', async () => {
    const source = read('js/features/agent-discovery.js');
    vm.runInNewContext(source, { document: {}, navigator: {}, console, Promise });
    for (const surface of ['document', 'navigator']) {
        let tool;
        const context = { registerTool(value) { tool = value; } };
        const document = surface === 'document' ? { modelContext: context } : {};
        const navigator = surface === 'navigator' ? { modelContext: context } : {};
        vm.runInNewContext(source, { document, navigator, console, Promise });
        assert.equal(tool.name, 'describe_planmilt');
        assert.equal(tool.annotations.readOnlyHint, true);
        assert.equal(Object.keys(tool.inputSchema.properties).length, 0);
        assert.match(await tool.execute({}), /PlanMilT/);
    }
    let fallback;
    vm.runInNewContext(source, {
        document: { modelContext: {} },
        navigator: { modelContext: { registerTool(value) { fallback = value; } } },
        console, Promise
    });
    assert.equal(fallback.name, 'describe_planmilt');
});

test('MCP card describes a real stateless read-only tool and its protocol lifecycle', async () => {
    await withServer('https://example.test/plan/', async base => {
        const endpoint = base.replace('discovery.php?resource=', 'mcp.php');
        let response = await fetch(`${endpoint}?resource=card`);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('access-control-allow-origin'), '*');
        const card = await response.json();
        assert.equal(card.transport.type, 'streamable-http');
        assert.equal(card.transport.endpoint, 'https://example.test/plan/mcp');
        assert.equal(card.authentication.required, false);
        assert.equal(card.tools[0].name, 'describe_planmilt');
        assert.equal((await fetch(`${endpoint}?resource=card`, { method: 'OPTIONS' })).status, 204);
        assert.equal((await fetch(endpoint)).status, 405);

        const headers = {
            'Content-Type': 'application/json',
            Accept: 'application/json, text/event-stream',
            Origin: 'https://example.test',
            'MCP-Protocol-Version': '2025-11-25'
        };
        async function send(message, extraHeaders = {}) {
            return fetch(endpoint, { method: 'POST', headers: { ...headers, ...extraHeaders }, body: JSON.stringify(message) });
        }
        response = await send({
            jsonrpc: '2.0', id: 1, method: 'initialize',
            params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } }
        });
        const initialized = await response.json();
        assert.equal(initialized.result.protocolVersion, card.protocolVersion);
        assert.equal(initialized.result.serverInfo.name, card.serverInfo.name);
        response = await send({ jsonrpc: '2.0', method: 'notifications/initialized' });
        assert.equal(response.status, 202);
        assert.equal(await response.text(), '');
        response = await send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
        const tools = (await response.json()).result.tools;
        assert.deepEqual(tools, card.tools);
        response = await send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: tools[0].name, arguments: {} } });
        assert.match((await response.json()).result.content[0].text, /PlanMilT/);
        response = await send({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: tools[0].name, arguments: { private: true } } });
        assert.equal((await response.json()).error.code, -32602);
        response = await send({ jsonrpc: '2.0', id: 5, method: 'tools/list' }, { Origin: 'https://untrusted.invalid' });
        assert.equal(response.status, 403);
        response = await send({ jsonrpc: '2.0', id: 6, method: 'tools/list' }, { 'MCP-Protocol-Version': 'invalid' });
        assert.equal(response.status, 400);
        response = await send({ jsonrpc: '2.0', id: 7, method: 'unknown' });
        assert.equal((await response.json()).error.code, -32601);
        response = await fetch(endpoint, { method: 'POST', headers, body: '{invalid' });
        assert.equal((await response.json()).error.code, -32700);
        response = await fetch(endpoint, { method: 'POST', headers, body: 'x'.repeat(16385) });
        assert.equal(response.status, 413);
    });
});

test('MCP discovery requires a configured URL and rejects untrusted browser origins', async () => {
    await withServer(null, async base => {
        const endpoint = base.replace('discovery.php?resource=', 'mcp.php');
        assert.equal((await fetch(`${endpoint}?resource=card`)).status, 503);
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' })
        });
        assert.equal(response.status, 403);
    });
});
