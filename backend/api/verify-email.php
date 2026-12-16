
<?php

require_once __DIR__ . "/../config/cors.php";

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/database.php";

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

$conn = null;

try {
    $input = json_decode(file_get_contents("php://input"), true);

    if (!is_array($input)) {
        response(false, "Dữ liệu gửi lên không hợp lệ", null, 400);
    }

    $email = strtolower(trim($input["email"] ?? ""));
    $otp = trim($input["otp"] ?? "");

    if ($email === "" || $otp === "") {
        response(false, "Vui lòng nhập email và mã OTP", null, 400);
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        response(false, "Email không hợp lệ", null, 400);
    }

    if (!preg_match('/^[0-9]{6}$/', $otp)) {
        response(false, "Mã OTP phải gồm 6 chữ số", null, 400);
    }

    $database = new Database();
    $conn = $database->connect();

    $conn->beginTransaction();

    // Tìm và khóa tài khoản
    $stmt = $conn->prepare("
        SELECT id, full_name, email, email_verified, role
        FROM users
        WHERE email = :email
        LIMIT 1
        FOR UPDATE
    ");

    $stmt->execute([
        ":email" => $email
    ]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user) {
        $conn->rollBack();
        response(false, "Không tìm thấy tài khoản", null, 404);
    }

    // Email đã được xác minh
    if ((int)$user["email_verified"] === 1) {
        $conn->commit();

        response(true, "Email đã được xác minh trước đó", [
            "email_verified" => true
        ]);
    }

    // Chỉ lấy OTP đăng ký
    $stmt = $conn->prepare("
        SELECT id, otp_hash, expires_at, attempts
        FROM email_otps
        WHERE user_id = :user_id
          AND purpose = 'register'
        LIMIT 1
        FOR UPDATE
    ");

    $stmt->execute([
        ":user_id" => $user["id"]
    ]);

    $otpRecord = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$otpRecord) {
        $conn->rollBack();

        response(
            false,
            "Không tìm thấy mã OTP. Vui lòng yêu cầu gửi mã mới.",
            null,
            404
        );
    }

    // Giới hạn số lần nhập sai
    if ((int)$otpRecord["attempts"] >= 5) {
        $conn->rollBack();

        response(
            false,
            "Bạn đã nhập sai quá 5 lần. Vui lòng yêu cầu mã OTP mới.",
            null,
            429
        );
    }

    // Kiểm tra thời hạn OTP
    if (strtotime($otpRecord["expires_at"]) < time()) {
        $stmt = $conn->prepare("
            DELETE FROM email_otps
            WHERE id = :id
              AND purpose = 'register'
        ");

        $stmt->execute([
            ":id" => $otpRecord["id"]
        ]);

        $conn->commit();

        response(
            false,
            "Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.",
            null,
            400
        );
    }

    // Kiểm tra mã OTP
    if (!password_verify($otp, $otpRecord["otp_hash"])) {
        $stmt = $conn->prepare("
            UPDATE email_otps
            SET attempts = attempts + 1
            WHERE id = :id
              AND purpose = 'register'
        ");

        $stmt->execute([
            ":id" => $otpRecord["id"]
        ]);

        $conn->commit();

        response(false, "Mã OTP không chính xác", null, 400);
    }

    // Xác minh tài khoản
    $stmt = $conn->prepare("
        UPDATE users
        SET email_verified = 1
        WHERE id = :id
    ");

    $stmt->execute([
        ":id" => $user["id"]
    ]);

    // Chỉ xóa OTP đăng ký
    $stmt = $conn->prepare("
        DELETE FROM email_otps
        WHERE user_id = :user_id
          AND purpose = 'register'
    ");

    $stmt->execute([
        ":user_id" => $user["id"]
    ]);

    $conn->commit();

    response(
        true,
        "Xác minh email thành công. Bạn có thể đăng nhập.",
        [
            "id" => $user["id"],
            "full_name" => $user["full_name"],
            "email" => $user["email"],
            "role" => $user["role"],
            "email_verified" => true
        ]
    );

} catch (Throwable $e) {

    if ($conn instanceof PDO && $conn->inTransaction()) {
        $conn->rollBack();
    }

    error_log("Verify email error: " . $e->getMessage());

    response(
        false,
        "Đã xảy ra lỗi máy chủ",
        null,
        500
    );
}
