<?php
declare(strict_types=1);

namespace Jyotisham\Core;

/**
 * Lightweight, lock-safe file-based JSON Cache for Hostinger PHP Shared Hosting.
 */
final class Cache
{
    public function __construct(
        private string $dir,
        private int $ttlSeconds = 21600,
        private bool $enabled = true
    ) {
        if ($this->enabled && !is_dir($this->dir)) {
            @mkdir($this->dir, 0755, true);
        }
    }

    /**
     * @return array<string,mixed>|null
     */
    public function get(string $key): ?array
    {
        if (!$this->enabled) {
            return null;
        }
        $file = $this->path($key);
        if (!is_file($file)) {
            return null;
        }
        $mtime = @filemtime($file);
        if ($mtime === false || (time() - $mtime) > $this->ttlSeconds) {
            @unlink($file);
            return null;
        }
        $raw = @file_get_contents($file);
        if (!is_string($raw) || $raw === '') {
            return null;
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : null;
    }

    /**
     * @param array<string,mixed> $value
     */
    public function set(string $key, array $value): void
    {
        if (!$this->enabled) {
            return;
        }
        if (!is_dir($this->dir) && !@mkdir($this->dir, 0755, true)) {
            return;
        }
        $json = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false) {
            return;
        }
        @file_put_contents($this->path($key), $json, LOCK_EX);
    }

    public function count(): int
    {
        if (!is_dir($this->dir)) {
            return 0;
        }
        $files = @glob($this->dir . '/*.json');
        return is_array($files) ? count($files) : 0;
    }

    private function path(string $key): string
    {
        return rtrim($this->dir, '/\\') . '/' . sha1($key) . '.json';
    }
}
