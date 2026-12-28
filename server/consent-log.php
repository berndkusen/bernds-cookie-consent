<?php
/**
 * Minimaler Protokoll-Endpunkt für YAAKA Consent (data-log-endpoint).
 * Speichert jede Entscheidung als JSON-Zeile in einer Monatsdatei.
 * Keine IP-Adresse, keine Browserkennung.
 *
 * LOG_DIR muss außerhalb des Webroots liegen oder per .htaccess gesperrt sein.
 */

const LOG_DIR = __DIR__ . '/../consent-logs';
const MAX_BYTES = 4096;

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit;
}

$raw = file_get_contents('php://input', false, null, 0, MAX_BYTES + 1);
if ($raw === false || strlen($raw) > MAX_BYTES) {
    http_response_code(413);
    exit;
}

$data = json_decode($raw, true);
if (!is_array($data) || empty($data['id']) || !isset($data['c']) || !is_array($data['c'])) {
    http_response_code(400);
    exit;
}

$entry = [
    'received' => gmdate('c'),
    'id'       => substr(preg_replace('/[^a-f0-9-]/i', '', (string) $data['id']), 0, 36),
    'v'        => substr((string) ($data['v'] ?? ''), 0, 20),
    't'        => (int) ($data['t'] ?? 0),
    'c'        => array_map('boolval', array_slice($data['c'], 0, 10, true)),
    's'        => array_slice(array_map('strval', (array) ($data['s'] ?? [])), 0, 20),
    'src'      => substr((string) ($data['src'] ?? ''), 0, 20),
    'url'      => substr(filter_var((string) ($data['url'] ?? ''), FILTER_SANITIZE_URL), 0, 300),
    'yc'       => substr((string) ($data['yc'] ?? ''), 0, 10),
];

if (!is_dir(LOG_DIR)) {
    mkdir(LOG_DIR, 0750, true);
}
file_put_contents(
    LOG_DIR . '/consent-' . gmdate('Y-m') . '.jsonl',
    json_encode($entry, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n",
    FILE_APPEND | LOCK_EX
);

http_response_code(204);
