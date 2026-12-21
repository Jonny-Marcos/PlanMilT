<?php
declare(strict_types=1);

$config = file_get_contents(dirname(__DIR__, 2) . '/.htaccess');
if (!is_string($config) || !preg_match(
    '/<FilesMatch "([^"]+)">\s*Require all denied\s*<\/FilesMatch>/',
    $config,
    $match
)) {
    throw new RuntimeException('Regra Apache de proteção de arquivos não encontrada.');
}

$pattern = '~' . $match[1] . '~';
foreach ([
    'bd.db', 'bd.db-journal', 'bd.db-wal', 'bd.db-shm',
    'dados.sqlite', 'dados.sqlite-journal', 'dados.sqlite-wal', 'dados.sqlite-shm',
    'dados.sqlite3', 'dados.sqlite3-journal', 'dados.sqlite3-wal', 'dados.sqlite3-shm',
    'BD.DB-WAL', '.env', 'php-error.log', 'bootstrap.php'
] as $filename) {
    if (preg_match($pattern, $filename) !== 1) {
        throw new RuntimeException("Arquivo protegido não corresponde à regra: {$filename}");
    }
}
foreach (['index.html', 'offline-worker.js', 'map.sqlite-guide', 'bd.db-wal.css'] as $filename) {
    if (preg_match($pattern, $filename) !== 0) {
        throw new RuntimeException("Arquivo público corresponde indevidamente à regra: {$filename}");
    }
}
if (!str_contains($config, 'RewriteRule ^\.well-known/mcp/server-card\.json$')
    || !str_contains($config, 'RewriteRule ^\.well-known(?:/|$) - [F,END,NC]')) {
    throw new RuntimeException('A descoberta MCP deve ser a única exceção em .well-known.');
}
echo "Testes de proteção dos arquivos Apache passaram.\n";
