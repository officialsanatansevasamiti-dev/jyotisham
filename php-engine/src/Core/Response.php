<?php
declare(strict_types=1);

namespace Jyotisham\Core;

/**
 * Guaranteed CORS-first HTTP JSON response helper & multi-tenant API key guard.
 * Ensures EVERY response (200, 204, 400, 401, 403, 404, 405, 500) carries CORS headers.
 */
final class Response
{
    /**
     * @param array<string,mixed> $config
     * @param list<string> $extraOrigins
     */
    public static function applyCors(array $config, array $extraOrigins = []): void
    {
        $origin = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));
        $allowed = array_merge((array) ($config['allowed_origins'] ?? []), $extraOrigins);
        $isPublic = (($config['auth_mode'] ?? 'public') === 'public');
        $allowAnyPublic = !empty($config['cors_allow_any_in_public_mode']) && $isPublic;

        $headerOrigin = '';
        if (in_array('*', $allowed, true) || $allowAnyPublic) {
            $headerOrigin = $origin !== '' ? $origin : '*';
        } elseif ($origin !== '') {
            $reqHost = (string) (parse_url($origin, PHP_URL_HOST) ?? '');
            foreach ($allowed as $candidate) {
                if ($origin === $candidate) {
                    $headerOrigin = $origin;
                    break;
                }
                $candHost = (string) (parse_url($candidate, PHP_URL_HOST) ?? '');
                if ($candHost !== '' && $reqHost !== '' && str_ends_with($reqHost, '.' . $candHost)) {
                    $headerOrigin = $origin;
                    break;
                }
            }
        }

        if ($headerOrigin !== '') {
            header("Access-Control-Allow-Origin: {$headerOrigin}");
            if ($headerOrigin !== '*') {
                header('Vary: Origin');
            }
        }
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-API-Key, Accept');
        header('Access-Control-Max-Age: 86400');
        header('Content-Type: application/json; charset=UTF-8');
    }

    /**
     * @param array<string,mixed> $config
     */
    public static function handlePreflight(array $config): void
    {
        if (strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) === 'OPTIONS') {
            self::applyCors($config);
            http_response_code(204);
            exit;
        }
    }

    /**
     * @param array<string,mixed> $payload
     */
    public static function json(array $payload, int $status = 200): never
    {
        http_response_code($status);
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function error(string $message, int $status = 400, array $extra = []): never
    {
        self::json(array_merge(['success' => false, 'error' => $message], $extra), $status);
    }

    /**
     * Validates X-API-Key / Authorization: Bearer / ?api_key= according to config['auth_mode'].
     * Returns tenant metadata array or null in anonymous public mode.
     *
     * @param array<string,mixed> $config
     * @return array<string,mixed>|null
     */
    public static function authenticate(array $config): ?array
    {
        $authMode = (string) ($config['auth_mode'] ?? 'public');
        $keys = (array) ($config['api_keys'] ?? []);

        $provided = trim((string) ($_SERVER['HTTP_X_API_KEY'] ?? ''));
        if ($provided === '' && isset($_GET['api_key'])) {
            $provided = trim((string) $_GET['api_key']);
        }
        if ($provided === '') {
            $authHeader = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
            if (stripos($authHeader, 'Bearer ') === 0) {
                $provided = trim(substr($authHeader, 7));
            }
        }

        if ($provided !== '') {
            if (isset($keys[$provided]) && is_array($keys[$provided])) {
                $tenant = $keys[$provided];
                if (!empty($tenant['origins']) && is_array($tenant['origins'])) {
                    self::applyCors($config, $tenant['origins']);
                }
                return $tenant;
            }
            if ($authMode === 'strict') {
                self::error('Invalid API key', 401);
            }
        }

        if ($authMode === 'strict') {
            self::error('API key required. Pass X-API-Key header or ?api_key= parameter.', 401);
        }

        return null;
    }
}
