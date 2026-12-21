<?php
declare(strict_types=1);

namespace PlanMilT\Infrastructure\Http;

use RuntimeException;

/**
 * Lê a URL pública configurada ou reconhece o domínio oficial fixo.
 */
final class PublicUrl
{
    /**
     * @return string|null URL absoluta da instalação com barra final.
     */
    public static function get(): ?string
    {
        $value = getenv('PLANMILT_PUBLIC_URL');
        if ($value === false || $value === '') {
            $host = strtolower($_SERVER['HTTP_HOST'] ?? '');
            $script = $_SERVER['SCRIPT_NAME'] ?? '';
            if (in_array($host, ['aescoladatatica.fun', 'aescoladatatica.fun:80', 'aescoladatatica.fun:443'], true)) {
                if (str_starts_with($script, '/php/endpoints/')) {
                    return 'https://aescoladatatica.fun/';
                }
                if (str_starts_with($script, '/PlanMilT/php/endpoints/')) {
                    return 'https://aescoladatatica.fun/PlanMilT/';
                }
            }
            return null;
        }

        $parts = parse_url($value);
        if (!filter_var($value, FILTER_VALIDATE_URL) || !is_array($parts)
            || !in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true)
            || isset($parts['user']) || isset($parts['pass'])
            || isset($parts['query']) || isset($parts['fragment'])
            || preg_match('/[\x00-\x20\x7f\\\\]/', $value)
            || preg_match('~(?:^|/)\.{1,2}(?:/|$)~', $parts['path'] ?? '')) {
            throw new RuntimeException('PLANMILT_PUBLIC_URL inválida.');
        }
        return rtrim($value, '/') . '/';
    }

    /**
     * Compara a origem recebida com a origem pública reconhecida.
     *
     * @param string $origin Origem recebida no cabeçalho.
     * @param string|null $base URL pública reconhecida.
     * @return bool Verdadeiro apenas para a mesma origem.
     */
    public static function matchesOrigin(string $origin, ?string $base): bool
    {
        if ($base === null) return false;
        $actual = parse_url($origin);
        $expected = parse_url($base);
        if (!is_array($actual) || !is_array($expected)
            || !isset($actual['scheme'], $actual['host'])
            || isset($actual['user']) || isset($actual['pass']) || isset($actual['query'])
            || isset($actual['fragment']) || isset($actual['path'])) {
            return false;
        }
        $scheme = strtolower($actual['scheme']);
        $expectedScheme = strtolower($expected['scheme']);
        $port = $actual['port'] ?? ($scheme === 'https' ? 443 : 80);
        $expectedPort = $expected['port'] ?? ($expectedScheme === 'https' ? 443 : 80);
        return $scheme === $expectedScheme
            && strtolower($actual['host']) === strtolower($expected['host'])
            && $port === $expectedPort;
    }
}
