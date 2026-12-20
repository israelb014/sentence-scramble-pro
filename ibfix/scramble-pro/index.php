<?php
// https://ib-fix.com/scramble-pro       -> the download page (detects the device)
// https://ib-fix.com/scramble-pro/ABCD  -> the web game, straight into room ABCD
$site = 'https://israelb014.github.io/sentence-scramble-pro/';
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$code = strtoupper(trim(preg_replace('#^.*/scramble-pro/?#i', '', $path), '/'));
$target = preg_match('/^[A-HJ-NP-Z]{4}$/', $code) ? $site . '?room=' . $code : $site . 'download/';
header('Cache-Control: no-store');
header('Location: ' . $target, true, 302);
exit;
