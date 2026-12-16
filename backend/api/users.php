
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

    $method = $_SERVER["REQUEST_METHOD"];

    switch ($method) {

        // LẤY DANH SÁCH NGƯỜI DÙNG
        case "GET":

            $keyword = trim($_GET["keyword"] ?? "");
            $role = $_GET["role"] ?? "";
            $status = $_GET["status"] ?? "";

            $sql = "
                SELECT
                    u.id,
                    u.full_name,
                    u.email,
                    u.role,
                    u.status,
                    u.created_at,
                    COUNT(DISTINCT r.id) AS total_reviews,
                    COUNT(DISTINCT f.food_id) AS total_favorites
                FROM users u
                LEFT JOIN reviews r ON u.id = r.user_id
                LEFT JOIN favorites f ON u.id = f.user_id
                WHERE 1 = 1
            ";

            $params = [];

            if ($keyword !== "") {
                $sql .= "
                    AND (
                        u.full_name LIKE :keyword
                        OR u.email LIKE :keyword
                    )
                ";

                $params[":keyword"] = "%" . $keyword . "%";
            }

            if (in_array($role, ["admin", "user"], true)) {
                $sql .= " AND u.role = :role";
                $params[":role"] = $role;
            }

            if (in_array($status, ["active", "locked"], true)) {
                $sql .= " AND u.status = :status";
                $params[":status"] = $status;
            }

            $sql .= "
                GROUP BY
                    u.id,
                    u.full_name,
                    u.email,
                    u.role,
                    u.status,
                    u.created_at
                ORDER BY u.created_at DESC
            ";

            $stmt = $conn->prepare($sql);
            $stmt->execute($params);

            $users = $stmt->fetchAll(PDO::FETCH_ASSOC);

            response(
                true,
                "Lấy danh sách người dùng thành công!",
                $users
            );

        // CẬP NHẬT QUYỀN HOẶC TRẠNG THÁI
        case "POST":

            $data = json_decode(
                file_get_contents("php://input"),
                true
            );

            $id = (int) ($data["id"] ?? 0);
            $role = $data["role"] ?? null;
            $status = $data["status"] ?? null;

            if ($id <= 0) {
                response(false, "ID người dùng không hợp lệ!", null, 400);
            }

            $check = $conn->prepare("
                SELECT id, role
                FROM users
                WHERE id = :id
            ");

            $check->execute([":id" => $id]);
            $user = $check->fetch(PDO::FETCH_ASSOC);

            if (!$user) {
                response(false, "Không tìm thấy người dùng!", null, 404);
            }

            if ($role === null && $status === null) {
                response(false, "Không có thông tin cần cập nhật!", null, 400);
            }

            if ($role !== null && !in_array($role, ["admin", "user"], true)) {
                response(false, "Quyền người dùng không hợp lệ!", null, 400);
            }

            if ($status !== null && !in_array($status, ["active", "locked"], true)) {
                response(false, "Trạng thái tài khoản không hợp lệ!", null, 400);
            }

            // Không cho khóa tài khoản admin bằng thao tác này
            if ($status === "locked" && $user["role"] === "admin") {
                response(false, "Không thể khóa tài khoản Admin!", null, 400);
            }

            $updates = [];
            $params = [":id" => $id];

            if ($role !== null) {
                $updates[] = "role = :role";
                $params[":role"] = $role;
            }

            if ($status !== null) {
                $updates[] = "status = :status";
                $params[":status"] = $status;
            }

            $sql = "
                UPDATE users
                SET " . implode(", ", $updates) . "
                WHERE id = :id
            ";

            $stmt = $conn->prepare($sql);
            $stmt->execute($params);

            response(
                true,
                "Cập nhật người dùng thành công!"
            );

        // XÓA NGƯỜI DÙNG
        case "DELETE":

            $data = json_decode(
                file_get_contents("php://input"),
                true
            );

            $id = (int) ($data["id"] ?? 0);

            if ($id <= 0) {
                response(false, "ID người dùng không hợp lệ!", null, 400);
            }

            $check = $conn->prepare("
                SELECT id, role
                FROM users
                WHERE id = :id
            ");

            $check->execute([":id" => $id]);
            $user = $check->fetch(PDO::FETCH_ASSOC);

            if (!$user) {
                response(false, "Không tìm thấy người dùng!", null, 404);
            }

            if ($user["role"] === "admin") {
                response(false, "Không thể xóa tài khoản Admin!", null, 400);
            }

            $stmt = $conn->prepare("
                DELETE FROM users
                WHERE id = :id
            ");

            $stmt->execute([":id" => $id]);

            response(
                true,
                "Xóa người dùng thành công!"
            );

        default:

            response(
                false,
                "Phương thức không được hỗ trợ!",
                null,
                405
            );
    }

} catch (Throwable $e) {

    response(
        false,
        $e->getMessage(),
        null,
        500
    );
}
