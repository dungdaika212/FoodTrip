
<?php

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/cors.php";
require_once __DIR__ . "/../config/database.php";

function response($success, $message, $data = null, $statusCode = 200)
{
    http_response_code($statusCode);

    echo json_encode([
        "success" => $success,
        "message" => $message,
        "data" => $data
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

try {

    $database = new Database();
    $conn = $database->connect();

    $stats = [];

    // TỔNG SỐ MÓN ĂN
    $stmt = $conn->query("SELECT COUNT(*) FROM foods");
    $stats["total_foods"] = (int) $stmt->fetchColumn();

    // TỔNG SỐ QUÁN ĂN
    $stmt = $conn->query("SELECT COUNT(*) FROM restaurants");
    $stats["total_restaurants"] = (int) $stmt->fetchColumn();

    // TỔNG SỐ NGƯỜI DÙNG
    $stmt = $conn->query("SELECT COUNT(*) FROM users");
    $stats["total_users"] = (int) $stmt->fetchColumn();

    // TỔNG SỐ ĐÁNH GIÁ
    $stmt = $conn->query("SELECT COUNT(*) FROM reviews");
    $stats["total_reviews"] = (int) $stmt->fetchColumn();

    // TỔNG SỐ DANH MỤC
    $stmt = $conn->query("SELECT COUNT(*) FROM categories");
    $stats["total_categories"] = (int) $stmt->fetchColumn();

    // SỐ ĐỀ CỬ ĐANG CHỜ DUYỆT
    $stmt = $conn->query("
        SELECT COUNT(*)
        FROM food_submissions
        WHERE status = 'pending'
    ");
    $stats["pending_submissions"] = (int) $stmt->fetchColumn();


    // BIỂU ĐỒ 6 THÁNG GẦN NHẤT
    $months = [];

    for ($i = 5; $i >= 0; $i--) {
        $date = new DateTime("first day of this month");
        $date->modify("-$i months");

        $key = $date->format("Y-m");

        $months[$key] = [
            "month" => $date->format("m/Y"),
            "foods" => 0,
            "reviews" => 0
        ];
    }

    // THỐNG KÊ MÓN ĂN THEO THÁNG
    $stmt = $conn->query("
        SELECT
            DATE_FORMAT(created_at, '%Y-%m') AS month_key,
            COUNT(*) AS total
        FROM foods
        WHERE created_at >= DATE_FORMAT(
            DATE_SUB(CURDATE(), INTERVAL 5 MONTH),
            '%Y-%m-01'
        )
        GROUP BY month_key
    ");

    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        if (isset($months[$row["month_key"]])) {
            $months[$row["month_key"]]["foods"] = (int) $row["total"];
        }
    }

    // THỐNG KÊ ĐÁNH GIÁ THEO THÁNG
    $stmt = $conn->query("
        SELECT
            DATE_FORMAT(created_at, '%Y-%m') AS month_key,
            COUNT(*) AS total
        FROM reviews
        WHERE created_at >= DATE_FORMAT(
            DATE_SUB(CURDATE(), INTERVAL 5 MONTH),
            '%Y-%m-01'
        )
        GROUP BY month_key
    ");

    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        if (isset($months[$row["month_key"]])) {
            $months[$row["month_key"]]["reviews"] = (int) $row["total"];
        }
    }

    
$stats["monthly_activity"] = array_values($months);


// HOẠT ĐỘNG GẦN ĐÂY
$stmt = $conn->query("
    SELECT *
    FROM (
        SELECT
            'food' AS type,
            CONCAT('Món ăn mới: ', f.name) AS title,
            'Đã được thêm vào hệ thống' AS description,
            f.created_at,
            NULL AS status
        FROM foods f

        UNION ALL

        SELECT
            'restaurant' AS type,
            CONCAT('Quán ăn mới: ', r.name) AS title,
            'Đã được thêm vào hệ thống' AS description,
            r.created_at,
            NULL AS status
        FROM restaurants r

        UNION ALL

        SELECT
            'review' AS type,
            CONCAT(
                COALESCE(u.full_name, 'Người dùng'),
                ' đã đánh giá ',
                COALESCE(f.name, 'món ăn')
            ) AS title,
            COALESCE(rv.comment, 'Không có nội dung đánh giá') AS description,
            rv.created_at,
            NULL AS status
        FROM reviews rv
        LEFT JOIN users u ON rv.user_id = u.id
        LEFT JOIN foods f ON rv.food_id = f.id

        UNION ALL

        SELECT
            'submission' AS type,
            CONCAT('Đề cử: ', fs.name) AS title,
            CONCAT(
                COALESCE(u.full_name, 'Người dùng'),
                ' đã gửi đề cử'
            ) AS description,
            fs.created_at,
            fs.status
        FROM food_submissions fs
        LEFT JOIN users u ON fs.user_id = u.id
    ) AS activities
    ORDER BY created_at DESC
    LIMIT 10
");

$stats["recent_activity"] = $stmt->fetchAll(PDO::FETCH_ASSOC);


response(
    true,
    "Lấy thống kê Dashboard thành công!",
    $stats
);


} catch (Throwable $e) {

    response(
        false,
        $e->getMessage(),
        null,
        500
    );
}
