
<?php

require_once __DIR__ . "/../config/cors.php";

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../helpers/MailHelper.php";

function response($success, $message, $statusCode = 200) {
    http_response_code($statusCode);
    echo json_encode([
        "success" => $success,
        "message" => $message
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    response(false, "Phương thức không được hỗ trợ", 405);
}

$data = json_decode(file_get_contents("php://input"), true);

$email = trim($data["email"] ?? "");

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    response(false, "Email không hợp lệ", 400);
}

try {
    $database = new Database();
    $conn = $database->connect();

    $stmt = $conn->prepare("
        SELECT id, full_name, email_verified
        FROM users
        WHERE email = ?
        LIMIT 1
    ");
    $stmt->execute([$email]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    // Không tiết lộ email có tồn tại hay không.
    if (!$user || (int)$user["email_verified"] !== 1) {
        response(
            true,
            "Nếu email hợp lệ, mã OTP sẽ được gửi đến hộp thư của bạn."
        );
    }

    // Giới hạn gửi lại OTP trong 60 giây.
    $stmt = $conn->prepare("
        SELECT last_sent_at
        FROM email_otps
        WHERE user_id = ? AND purpose = 'reset_password'
        LIMIT 1
    ");
    $stmt->execute([$user["id"]]);
    $oldOtp = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($oldOtp && strtotime($oldOtp["last_sent_at"]) > time() - 60) {
        response(false, "Vui lòng đợi 60 giây trước khi yêu cầu mã mới.", 429);
    }

    $otp = (string)random_int(100000, 999999);
    $otpHash = password_hash($otp, PASSWORD_DEFAULT);
    $expiresAt = date("Y-m-d H:i:s", time() + 300);
    $lastSentAt = date("Y-m-d H:i:s");

    $conn->beginTransaction();

    $stmt = $conn->prepare("
        INSERT INTO email_otps
            (user_id, purpose, otp_hash, expires_at, attempts, last_sent_at)
        VALUES (?, 'reset_password', ?, ?, 0, ?)
        ON DUPLICATE KEY UPDATE
            purpose = 'reset_password',
            otp_hash = VALUES(otp_hash),
            expires_at = VALUES(expires_at),
            attempts = 0,
            last_sent_at = VALUES(last_sent_at)
    ");

    $stmt->execute([
        $user["id"],
        $otpHash,
        $expiresAt,
        $lastSentAt
    ]);

    $htmlBody = "
        <div style='font-family:Arial,sans-serif;line-height:1.6'>
            <h2>FoodTrip - Đặt lại mật khẩu</h2>
            <p>Xin chào " . htmlspecialchars($user["full_name"], ENT_QUOTES, "UTF-8") . ",</p>
            <p>Mã OTP đặt lại mật khẩu của bạn là:</p>
            <h1 style='letter-spacing:6px;color:#F07850'>$otp</h1>
            <p>Mã có hiệu lực trong 5 phút.</p>
            <p>Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.</p>
        </div>
    ";

    $sent = sendFoodTripEmail(
        $email,
        $user["full_name"],
        "FoodTrip - Mã OTP đặt lại mật khẩu",
        $htmlBody,
        "Ma OTP dat lai mat khau FoodTrip: " . $otp
    );

    if (!$sent) {
        $conn->rollBack();
        response(false, "Không thể gửi email OTP. Vui lòng thử lại.", 500);
    }

    $conn->commit();

    response(
        true,
        "Nếu email hợp lệ, mã OTP sẽ được gửi đến hộp thư của bạn."
    );

} catch (Throwable $e) {
    if (isset($conn) && $conn->inTransaction()) {
        $conn->rollBack();
    }

    error_log("Forgot password error: " . $e->getMessage());
    response(false, "Đã xảy ra lỗi hệ thống.", 500);
}
