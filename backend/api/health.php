
<?php

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/cors.php";
require_once __DIR__ . "/../config/database.php";

try {
    $database = new Database();
    $conn = $database->connect();

    $stmt = $conn->query("SELECT 1 AS connected");
    $result = $stmt->fetch();

    echo json_encode([
        "success" => true,
        "message" => "Ket noi FoodTrip thanh cong!",
        "database" => "foodtrip_db",
        "connected" => $result["connected"]
    ]);

} catch (Exception $e) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => $e->getMessage()
    ]);
}
