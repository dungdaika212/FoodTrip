
<?php

require_once __DIR__ . "/../config/cors.php";

header("Content-Type: application/json; charset=UTF-8");

session_start();

function response($success, $message, $data = null, $statusCode = 200) {
    http_response_code($statusCode);

    echo json_encode([
        "success" => $success,
        "message" => $message,
        "data" => $data
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    response(false, "Phương thức không được hỗ trợ", null, 405);
}

require_once __DIR__ . "/../config/database.php";

try {
    $database = new Database();
    $db = $database->connect();

    $input = json_decode(file_get_contents("php://input"), true);

    if (!is_array($input)) {
        response(false, "Dữ liệu gửi lên không hợp lệ", null, 400);
    }

    $email = strtolower(trim($input["email"] ?? ""));
    $password = $input["password"] ?? "";

    // Kiểm tra dữ liệu bắt buộc
    if ($email === "" || $password === "") {
        response(false, "Vui lòng nhập đầy đủ email và mật khẩu", null, 400);
    }

    // Tìm tài khoản
    $sql = "
        SELECT
            id,
            full_name,
            email,
            password,
            role,
            status,
            email_verified
        FROM users
        WHERE email = :email
        LIMIT 1
    ";

    $stmt = $db->prepare($sql);

    $stmt->execute([
        ":email" => $email
    ]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    // Kiểm tra email và mật khẩu
    if (!$user || !password_verify($password, $user["password"])) {
        response(false, "Email hoặc mật khẩu không chính xác", null, 401);
    }

    // Kiểm tra tài khoản đã xác minh email chưa
    if ((int)$user["email_verified"] !== 1) {
        response(
            false,
            "Email của bạn chưa được xác minh. Vui lòng kiểm tra hộp thư và nhập mã OTP.",
            [
                "email_verified" => false,
                "email" => $user["email"]
            ],
            403
        );
    }

    // Kiểm tra trạng thái tài khoản
    if ($user["status"] !== "active") {
        response(false, "Tài khoản của bạn đã bị khóa", null, 403);
    }

    // Tạo session mới
    session_regenerate_id(true);

    $_SESSION["user_id"] = $user["id"];
    $_SESSION["user_role"] = $user["role"];

    // Không trả mật khẩu và thông tin nội bộ
    unset($user["password"]);
    unset($user["status"]);
    unset($user["email_verified"]);

    response(true, "Đăng nhập thành công", $user);

} catch (Exception $e) {

    error_log($e->getMessage());

    response(false, "Lỗi máy chủ", null, 500);
}
