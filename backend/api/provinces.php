<?php

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/cors.php";
require_once __DIR__ . "/../config/database.php";

try {
    $database = new Database();
    $conn = $database->connect();

    $stmt = $conn->query("
        SELECT
            id,
            name,
            slug,
            description,
            region
        FROM provinces
        ORDER BY name ASC
    ");

    $provinces = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        "success" => true,
        "total" => count($provinces),
        "data" => $provinces
    ], JSON_UNESCAPED_UNICODE);

} catch (Exception $e) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Không thể tải danh sách tỉnh/thành"
    ], JSON_UNESCAPED_UNICODE);
}
