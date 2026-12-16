
<?php

// Bắt đầu phiên đăng nhập
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Kiểm tra đã đăng nhập chưa
if (empty($_SESSION["user_id"])) {
    http_response_code(401);

    echo json_encode([
        "success" => false,
        "message" => "Vui lòng đăng nhập!"
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

require_once __DIR__ . "/../config/database.php";

try {
    $database = new Database();
    $conn = $database->connect();

    // Kiểm tra quyền và trạng thái trực tiếp từ database
    $stmt = $conn->prepare("
        SELECT role, status
        FROM users
        WHERE id = :id
        LIMIT 1
    ");

    $stmt->execute([
        ":id" => $_SESSION["user_id"]
    ]);

    $admin = $stmt->fetch(PDO::FETCH_ASSOC);

    // Tài khoản không tồn tại hoặc bị khóa
    if (!$admin || $admin["status"] !== "active") {
        session_unset();
        session_destroy();

        http_response_code(403);

        echo json_encode([
            "success" => false,
            "message" => "Tài khoản không hợp lệ hoặc đã bị khóa!"
        ], JSON_UNESCAPED_UNICODE);

        exit;
    }

    // Không phải Admin
    if ($admin["role"] !== "admin") {
        http_response_code(403);

        echo json_encode([
            "success" => false,
            "message" => "Bạn không có quyền truy cập chức năng này!"
        ], JSON_UNESCAPED_UNICODE);

        exit;
    }

    // Nếu hợp lệ, biến $conn được sử dụng tiếp trong API

} catch (Throwable $e) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Không thể xác thực quyền Admin!"
    ], JSON_UNESCAPED_UNICODE);

    exit;
}
