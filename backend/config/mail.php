<?php

return [
    "host" => getenv("MAIL_HOST") ?: "smtp.gmail.com",
    "port" => getenv("MAIL_PORT") ?: 587,
    "encryption" => getenv("MAIL_ENCRYPTION") ?: "tls",
    "username" => getenv("MAIL_USERNAME") ?: "",
    "password" => getenv("MAIL_PASSWORD") ?: "",
];