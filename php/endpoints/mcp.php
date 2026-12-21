<?php
declare(strict_types=1);

/**
 * Oferece descoberta MCP e uma ferramenta pública, somente informativa.
 */
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/src/Infrastructure/Http/PublicUrl.php';

use PlanMilT\Infrastructure\Http\PublicUrl;

const MCP_PROTOCOLS = ['2025-03-26', '2025-06-18', '2025-11-25'];
const MCP_SERVER_INFO = ['name' => 'planmilt-public-info', 'title' => 'PlanMilT', 'version' => '1.0.0'];
const MCP_DESCRIPTION = 'Informações públicas sobre a aplicação PlanMilT; não acessa dados de usuários.';
const MCP_SUMMARY = 'PlanMilT é uma aplicação web de código aberto para apoiar o ensino do planejamento tático em mapa. Oferece desenhos, simbologia, rádio, 3D e recursos offline.';

/**
 * Descreve a única ferramenta oferecida pelo servidor.
 *
 * @return array<string, mixed> Definição MCP da ferramenta.
 */
function mcpTool(): array
{
    return [
        'name' => 'describe_planmilt',
        'description' => 'Apresenta a finalidade e as principais funções públicas do PlanMilT.',
        'inputSchema' => ['type' => 'object', 'properties' => new stdClass(), 'additionalProperties' => false],
        'annotations' => ['readOnlyHint' => true],
    ];
}

/**
 * Envia uma resposta JSON-RPC e encerra a requisição.
 *
 * @param int|string|null $id Identificador da requisição.
 * @param array<string, mixed> $payload Resultado ou erro JSON-RPC.
 * @param int $status Status HTTP.
 * @return never
 */
function mcpRespond(int|string|null $id, array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['jsonrpc' => '2.0', 'id' => $id] + $payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

header('Cache-Control: no-store');
$method = $_SERVER['REQUEST_METHOD'] ?? '';
$card = ($_GET['resource'] ?? '') === 'card';

try {
    $base = PublicUrl::get();
} catch (RuntimeException $error) {
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    echo "URL pública da instalação inválida.\n";
    exit;
}

if ($card) {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, HEAD, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    if ($method === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
    if ($method !== 'GET' && $method !== 'HEAD') {
        http_response_code(405);
        header('Allow: GET, HEAD');
        exit;
    }
    if ($base === null) {
        http_response_code(503);
        header('Content-Type: text/plain; charset=utf-8');
        echo "Configure PLANMILT_PUBLIC_URL para publicar o cartão MCP.\n";
        exit;
    }
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        '$schema' => 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
        'version' => '1.0',
        'protocolVersion' => '2025-11-25',
        'serverInfo' => MCP_SERVER_INFO,
        'description' => MCP_DESCRIPTION,
        'transport' => ['type' => 'streamable-http', 'endpoint' => $base . 'mcp'],
        'capabilities' => ['tools' => ['listChanged' => false]],
        'authentication' => ['required' => false, 'schemes' => []],
        'tools' => [mcpTool()],
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$origin = $_SERVER['HTTP_ORIGIN'] ?? null;
if ($origin !== null && !PublicUrl::matchesOrigin($origin, $base)) {
    mcpRespond(null, ['error' => ['code' => -32600, 'message' => 'Origem não permitida.']], 403);
}
if ($method !== 'POST') {
    header('Allow: POST');
    mcpRespond(null, ['error' => ['code' => -32600, 'message' => 'Método não permitido.']], 405);
}
if (!preg_match('~^application/json(?:\s*;|$)~i', $_SERVER['CONTENT_TYPE'] ?? '')) {
    mcpRespond(null, ['error' => ['code' => -32600, 'message' => 'O conteúdo deve ser JSON.']], 415);
}
$protocol = $_SERVER['HTTP_MCP_PROTOCOL_VERSION'] ?? '2025-03-26';
if (!in_array($protocol, MCP_PROTOCOLS, true)) {
    mcpRespond(null, ['error' => ['code' => -32600, 'message' => 'Versão MCP não suportada.']], 400);
}
if (isset($_SERVER['CONTENT_LENGTH']) && (int) $_SERVER['CONTENT_LENGTH'] > 16384) {
   mcpRespond(null, ['error' => ['code' => -32600, 'message' => 'Requisição muito grande.']], 413);
}
$body = file_get_contents('php://input', false, null, 0, 16385);
if ($body === false || strlen($body) > 16384) {
    mcpRespond(null, ['error' => ['code' => -32600, 'message' => 'Requisição indisponível ou muito grande.']], 413);
}
$message = json_decode($body);
if (json_last_error() !== JSON_ERROR_NONE) {
    mcpRespond(null, ['error' => ['code' => -32700, 'message' => 'JSON inválido.']], 400);
}
if (!is_object($message) || ($message->jsonrpc ?? null) !== '2.0'
    || !is_string($message->method ?? null) || $message->method === ''
    || (isset($message->params) && !is_object($message->params))
    || (property_exists($message, 'id') && !is_int($message->id) && !is_string($message->id))) {
    mcpRespond(null, ['error' => ['code' => -32600, 'message' => 'Requisição JSON-RPC inválida.']], 400);
}
if (!property_exists($message, 'id')) {
    http_response_code(202);
    exit;
}

$id = $message->id;
$params = $message->params ?? new stdClass();
switch ($message->method) {
    case 'initialize':
        if (!is_string($params->protocolVersion ?? null)
            || !is_object($params->capabilities ?? null) || !is_object($params->clientInfo ?? null)
            || !is_string($params->clientInfo->name ?? null) || !is_string($params->clientInfo->version ?? null)) {
            mcpRespond($id, ['error' => ['code' => -32602, 'message' => 'Parâmetros de inicialização inválidos.']]);
        }
        $selected = in_array($params->protocolVersion, MCP_PROTOCOLS, true)
            ? $params->protocolVersion : '2025-11-25';
        mcpRespond($id, ['result' => [
            'protocolVersion' => $selected,
            'capabilities' => ['tools' => ['listChanged' => false]],
            'serverInfo' => MCP_SERVER_INFO,
            'instructions' => MCP_DESCRIPTION,
        ]]);
    case 'ping':
        mcpRespond($id, ['result' => new stdClass()]);
    case 'tools/list':
        if (isset($params->cursor)) {
            mcpRespond($id, ['error' => ['code' => -32602, 'message' => 'Cursor inválido.']]);
        }
        mcpRespond($id, ['result' => ['tools' => [mcpTool()]]]);
    case 'tools/call':
        $arguments = $params->arguments ?? new stdClass();
        if (($params->name ?? null) !== 'describe_planmilt' || !is_object($arguments) || get_object_vars($arguments)) {
            mcpRespond($id, ['error' => ['code' => -32602, 'message' => 'Ferramenta ou argumentos inválidos.']]);
        }
        mcpRespond($id, ['result' => ['content' => [['type' => 'text', 'text' => MCP_SUMMARY]]]]);
    default:
        mcpRespond($id, ['error' => ['code' => -32601, 'message' => 'Método não encontrado.']]);
}
