<?php
declare(strict_types=1);

/**
 * Publica recursos de descoberta sem consultar dados dos usuários.
 */
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/src/Infrastructure/Http/PublicUrl.php';

use PlanMilT\Infrastructure\Http\PublicUrl;

/**
 * Compara as preferências explícitas de Markdown e HTML no cabeçalho Accept.
 *
 * @param string $accept Cabeçalho Accept recebido.
 * @return bool Verdadeiro quando Markdown é aceitável e não é menos preferido.
 */
function discoveryWantsMarkdown(string $accept): bool
{
    $qualities = [];
    foreach (explode(',', strtolower($accept)) as $entry) {
        $parts = array_map('trim', explode(';', $entry));
        $type = array_shift($parts);
        if (!in_array($type, ['text/markdown', 'text/html', 'text/*', '*/*'], true)) {
            continue;
        }
        $quality = 1.0;
        foreach ($parts as $parameter) {
            if (preg_match('/^q\s*=\s*(.*)$/', $parameter, $match)) {
                $quality = preg_match('/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/', $match[1])
                    ? (float) $match[1] : 0.0;
            }
        }
        $qualities[$type] = max($qualities[$type] ?? 0.0, $quality);
    }
    $markdown = $qualities['text/markdown'] ?? 0.0;
    $html = $qualities['text/html'] ?? $qualities['text/*'] ?? $qualities['*/*'] ?? 0.0;
    return $markdown > 0 && $markdown >= $html;
}

$resource = $_GET['resource'] ?? '';
$root = dirname(__DIR__, 2);

if (!in_array($_SERVER['REQUEST_METHOD'] ?? '', ['GET', 'HEAD'], true)) {
    http_response_code(405);
    header('Allow: GET, HEAD');
    header('Content-Type: text/plain; charset=utf-8');
    echo "Método não permitido.\n";
    exit;
}

if ($resource === 'home') {
    header('Vary: Accept');
    header('Link: <llms.txt>; rel="alternate"; type="text/markdown"');
    $markdown = discoveryWantsMarkdown($_SERVER['HTTP_ACCEPT'] ?? '');
    header('Content-Type: ' . ($markdown ? 'text/markdown' : 'text/html') . '; charset=utf-8');
    readfile($root . ($markdown ? '/llms.txt' : '/index.html'));
    exit;
}

if (!in_array($resource, ['robots', 'sitemap'], true)) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Recurso não encontrado.\n";
    exit;
}

try {
    $base = PublicUrl::get();
} catch (RuntimeException $error) {
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    echo "URL pública da instalação inválida.\n";
    exit;
}

if ($resource === 'robots') {
    header('Content-Type: text/plain; charset=utf-8');
    $path = $base === null ? '/' : (parse_url($base, PHP_URL_PATH) ?: '/');
    $template = @file_get_contents($root . '/robots.txt');
    if ($template === false) {
        http_response_code(500);
        echo "Arquivo robots.txt indisponível.\n";
        exit;
    }
    $robots = preg_replace_callback(
        '/^Disallow: \/(admin\.php|php\/)$/m',
        static fn (array $match): string => 'Disallow: ' . $path . $match[1],
        $template
    );
    if ($robots !== null) {
        $robots = preg_replace_callback(
            '/^Sitemap: [^\r\n]*(?:\r?\n|$)/m',
            static fn (): string => $base === null ? '' : "Sitemap: {$base}sitemap.xml\n",
            $robots
        );
    }
    if ($robots === null) {
        http_response_code(500);
        echo "Não foi possível gerar o robots.txt.\n";
        exit;
    }
    echo $robots;
    exit;
}

if ($base === null) {
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Configure PLANMILT_PUBLIC_URL para publicar o sitemap.\n";
    exit;
}

$template = @file_get_contents($root . '/sitemap.xml');
if ($template === false) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Arquivo sitemap.xml indisponível.\n";
    exit;
}
$sitemap = str_replace(
    'https://aescoladatatica.fun/',
    htmlspecialchars($base, ENT_QUOTES | ENT_XML1, 'UTF-8'),
    $template,
    $replacements
);
if ($replacements === 0) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Arquivo sitemap.xml inválido.\n";
    exit;
}
header('Content-Type: application/xml; charset=utf-8');
echo $sitemap;
