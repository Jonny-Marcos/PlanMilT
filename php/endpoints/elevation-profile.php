<?php
/**
 * Retorna amostras de elevação para pontos enviados em JSON.
 *
 * Lê os tiles SRTM locais e mantém a resposta legada com latitude, longitude e elevação.
 */
require_once dirname(__DIR__) . '/bootstrap.php';
require_once dirname(__DIR__) . '/src/Infrastructure/Elevation/SrtmTerrainGrid.php';

use PlanMilT\Infrastructure\Elevation\SrtmTerrainGrid;

// elevation-profile.php

header('Content-Type: application/json; charset=utf-8');
error_reporting(E_ALL);

// Função para calcular a distância haversine entre dois pontos
function haversine($lat1, $lon1, $lat2, $lon2) {
    $earthRadius = 6371; // Raio da Terra em km

    $dLat = deg2rad($lat2 - $lat1);
    $dLon = deg2rad($lon2 - $lon1);

    $a = sin($dLat/2) * sin($dLat/2) +
        cos(deg2rad($lat1)) * cos(deg2rad($lat2)) *
        sin($dLon/2) * sin($dLon/2);
    $c = 2 * atan2(sqrt($a), sqrt(1-$a));

    $distance = $earthRadius * $c;
    return $distance;
}

// Processa a requisição POST
$rawData = file_get_contents("php://input");
if (!$rawData) {
    header('HTTP/1.1 400 Bad Request');
    echo json_encode(['error' => 'No data received']);
    exit;
}

$data = json_decode($rawData, true);
if (!$data || !isset($data['points']) || !is_array($data['points'])) {
    header('HTTP/1.1 400 Bad Request');
    echo json_encode(['error' => 'Invalid data format']);
    exit;
}

$points = $data['points'];
// Caminho para os arquivos SRTM
$srtmDirectory = dirname(__DIR__, 2) . "/SRTM3/";

// Verifica se o diretório SRTM3 existe
if (!is_dir($srtmDirectory)) {
    header('HTTP/1.1 500 Internal Server Error');
    echo json_encode(['error' => 'SRTM3 directory not found']);
    exit;
}

$sampled = (new SrtmTerrainGrid())->samplePoints($srtmDirectory, $points);

if (!empty($sampled['missingTiles'])) {
    http_response_code(400);
    echo json_encode([
        'error' => 'Arquivos de elevação faltando',
        'missingTiles' => $sampled['missingTiles']
    ]);
    exit;
}

// Retorna os resultados como JSON
echo json_encode($sampled['results']);
?>
