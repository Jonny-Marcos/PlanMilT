<?php
/**
 * Lista os caminhos públicos dos símbolos SVG disponíveis para o mapa.
 */
$installationPath = dirname(__DIR__, 2);
$scriptName = $_SERVER['SCRIPT_NAME'] ?? '';
$basePath = preg_replace('~/(?:php/endpoints|symbols)/icons\.php$~', '', $scriptName, 1, $matches);

header('Content-Type: application/json; charset=utf-8');
if ($basePath === null || $matches !== 1) {
    http_response_code(500);
    echo json_encode(['error' => 'Não foi possível localizar os ícones.']);
    exit;
}

$icons = [];
foreach (['c2', 'enemy', 'friend'] as $directory) {
    $directoryPath = $installationPath . '/symbols/' . $directory;
    $files = @scandir($directoryPath);
    if ($files === false) {
        http_response_code(500);
        echo json_encode(['error' => 'Não foi possível carregar a lista de ícones.']);
        exit;
    }

    foreach ($files as $file) {
        if (is_file($directoryPath . '/' . $file) && strtolower(pathinfo($file, PATHINFO_EXTENSION)) === 'svg') {
            $icons[] = $basePath . '/symbols/' . $directory . '/' . $file;
        }
    }
}

echo json_encode($icons);
