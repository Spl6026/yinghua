<?php

declare(strict_types=1);

$private = dirname(__DIR__, 2) . '/yinghua-private';
unset($_SERVER['HTTP_X_ORIGINAL_URI']);
require $private . '/environment.php';
require $private . '/backend/public/index.php';
