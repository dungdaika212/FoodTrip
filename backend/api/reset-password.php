
<?php

require_once __DIR__ . "/../config/cors.php";

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/database.php";

function response($success, $message, $statusCode = 200, $data = null) {
    http_response_code($statusCode);

    echo json_encode([
        "success" => $success,
        "message" => $message,
        "data" => $data
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    response(false, "Phương thức không được hỗ trợ", 405);
}

$data = json_decode(file_get_contents("php://input"), true);

$email = trim($data["email"] ?? "");
$otp = trim($data["otp"] ?? "");
$password = $data["password"] ?? "";
$confirmPassword = $data["confirm_password"] ?? "";

if (
    !filter_var($email, FILTER_VALIDATE_EMAIL) ||
    !preg_match('/^[0-9]{6}$/', $otp)
) {
    response(false, "Email hoặc mã OTP không hợp lệ", 400);
}

if (strlen($password) < 8) {
    response(false, "Mật khẩu phải có ít nhất 8 ký tự", 400);
}

if ($password !== $confirmPassword) {
    response(false, "Mật khẩu xác nhận không khớp", 400);
}

try {
    $database = new Database();
    $conn = $database->connect();

    $conn->beginTransaction();

    $stmt = $conn->prepare("
        SELECT id, email_verified
        FROM users
        WHERE email = ?
        LIMIT 1
        FOR UPDATE
    ");
    $stmt->execute([$email]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user || (int)$user["email_verified"] !== 1) {
        $conn->rollBack();
        response(false, "Thông tin xác thực không hợp lệ.", 400);
    }

    $stmt = $conn->prepare("
        SELECT id, otp_hash, expires_at, attempts
        FROM email_otps
        WHERE user_id = ?
          AND purpose = 'reset_password'
        LIMIT 1
        FOR UPDATE
    ");
    $stmt->execute([$user["id"]]);
    $otpRecord = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$otpRecord) {
        $conn->rollBack();
        response(false, "Mã OTP không tồn tại hoặc đã được sử dụng.", 400);
    }

    if ((int)$otpRecord["attempts"] >= 5) {
        $conn->rollBack();
        response(false, "Bạn đã nhập sai OTP quá số lần cho phép. Hãy yêu cầu mã mới.", 429);
    }

    if (strtotime($otpRecord["expires_at"]) < time()) {
        $stmt = $conn->prepare("
            DELETE FROM email_otps
            WHERE id = ?
        ");
        $stmt->execute([$otpRecord["id"]]);

        $conn->commit();

        response(false, "Mã OTP đã hết hạn. Hãy yêu cầu mã mới.", 400);
    }

    if (!password_verify($otp, $otpRecord["otp_hash"])) {
        $stmt = $conn->prepare("
            UPDATE email_otps
            SET attempts = attempts + 1
            WHERE id = ?
        ");
        $stmt->execute([$otpRecord["id"]]);

        $conn->commit();

        response(false, "Mã OTP không chính xác.", 400);
    }

    $newPasswordHash = password_hash($password, PASSWORD_DEFAULT);

    $stmt = $conn->prepare("
        UPDATE users
        SET password = ?
        WHERE id = ?
    ");
    $stmt->execute([$newPasswordHash, $user["id"]]);

    $stmt = $conn->prepare("
        DELETE FROM email_otps
        WHERE id = ?
    ");
    $stmt->execute([$otpRecord["id"]]);

    $conn->commit();

    response(true, "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.");

} catch (Throwable $e) {
    if (isset($conn) && $conn->inTransaction()) {
        $conn->rollBack();
    }

    error_log("Reset password error: " . $e->getMessage());
    response(false, "Đã xảy ra lỗi hệ thống.", 500);
}
