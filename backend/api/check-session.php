
<?php
require_once __DIR__ . "/../config/cors.php";

header("Content-Type: application/json; charset=UTF-8");

session_start();

if (empty($_SESSION["user_id"])) {
    echo json_encode([
        "success" => true,
        "logged_in" => false,
        "data" => null
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

require_once __DIR__ . "/../config/database.php";

try {
    $database = new Database();
    $db = $database->connect();

    $stmt = $db->prepare("
        SELECT id, full_name, email, role, status
        FROM users
        WHERE id = :id
        LIMIT 1
    ");

    $stmt->execute([
        ":id" => $_SESSION["user_id"]
    ]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user || $user["status"] !== "active") {
        $_SESSION = [];
        session_destroy();

        echo json_encode([
            "success" => true,
            "logged_in" => false,
            "data" => null
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $_SESSION["user_role"] = $user["role"];
    unset($user["status"]);

    echo json_encode([
        "success" => true,
        "logged_in" => true,
        "data" => $user
    ], JSON_UNESCAPED_UNICODE);

} catch (Exception $e) {
    error_log($e->getMessage());

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Không thể kiểm tra phiên đăng nhập"
    ], JSON_UNESCAPED_UNICODE);
}
