<?php

$rawBootstrap = (string) env('STAFF_BOOTSTRAP_ADMINS', 'ikbalgsr46@gmail.com,msopianm12@gmail.com');
$bootstrapAdmins = array_values(array_filter(array_map(
    static fn (string $email): string => strtolower(trim($email)),
    explode(',', $rawBootstrap)
)));

return [
    'secret' => env('STAFF_PROXY_SECRET'),
    'bootstrap_admins' => $bootstrapAdmins ?: ['ikbalgsr46@gmail.com', 'msopianm12@gmail.com'],
];

