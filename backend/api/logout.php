
<?php
require_once __DIR__ . "/../config/cors.php";

header("Content-Type: application/json; charset=UTF-8");

session_start();

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);

    echo json_encode([
        "success" => false,
        "message" => "Phương thức không được hỗ trợ"
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

$_SESSION = [];

$params = session_get_cookie_params();

if (ini_get("session.use_cookies")) {
    setcookie(session_name(), "", [
        "expires" => time() - 42000,
        "path" => $params["path"],
        "domain" => $params["domain"],
        "secure" => $params["secure"],
        "httponly" => $params["httponly"],
        "samesite" => "Lax"
    ]);
}

session_destroy();

echo json_encode([
    "success" => true,
    "message" => "Đăng xuất thành công"
], JSON_UNESCAPED_UNICODE);
