
<?php

require_once __DIR__ . "/../config/cors.php";

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../helpers/MailHelper.php";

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

    if ($email === "" || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        response(false, "Email không hợp lệ", null, 400);
    }

    $database = new Database();
    $conn = $database->connect();

    $conn->beginTransaction();

    // Tìm và khóa tài khoản để tránh gửi OTP đồng thời
    $stmt = $conn->prepare("
        SELECT id, full_name, email, email_verified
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

    // Không gửi OTP nếu email đã xác minh
    if ((int)$user["email_verified"] === 1) {
        $conn->rollBack();

        response(false, "Email này đã được xác minh", null, 400);
    }

    // Lấy OTP đăng ký hiện tại
    $stmt = $conn->prepare("
        SELECT id, purpose, last_sent_at
        FROM email_otps
        WHERE user_id = :user_id
        LIMIT 1
        FOR UPDATE
    ");

    $stmt->execute([
        ":user_id" => $user["id"]
    ]);

    $otpRecord = $stmt->fetch(PDO::FETCH_ASSOC);

    // Giới hạn gửi lại: 60 giây
    if (
        $otpRecord &&
        $otpRecord["purpose"] === "register"
    ) {
        $lastSent = strtotime($otpRecord["last_sent_at"]);
        $elapsed = time() - $lastSent;

        if ($elapsed < 60) {
            $remaining = 60 - $elapsed;

            $conn->rollBack();

            response(
                false,
                "Vui lòng đợi trước khi gửi lại OTP",
                [
                    "remaining_seconds" => $remaining
                ],
                429
            );
        }
    }

    // Tạo OTP mới
    $otp = (string) random_int(100000, 999999);
    $otpHash = password_hash($otp, PASSWORD_DEFAULT);
    $expiresAt = date("Y-m-d H:i:s", time() + 300);

    // Tạo mới hoặc cập nhật OTP đăng ký
    $stmt = $conn->prepare("
        INSERT INTO email_otps (
            user_id,
            purpose,
            otp_hash,
            expires_at,
            attempts,
            last_sent_at
        )
        VALUES (
            :user_id,
            'register',
            :otp_hash,
            :expires_at,
            0,
            NOW()
        )
        ON DUPLICATE KEY UPDATE
            purpose = 'register',
            otp_hash = VALUES(otp_hash),
            expires_at = VALUES(expires_at),
            attempts = 0,
            last_sent_at = NOW()
    ");

    $stmt->execute([
        ":user_id" => $user["id"],
        ":otp_hash" => $otpHash,
        ":expires_at" => $expiresAt
    ]);

    // Tạo nội dung email
    $safeName = htmlspecialchars(
        $user["full_name"],
        ENT_QUOTES,
        "UTF-8"
    );

    $htmlBody = "
        <div style='
            max-width: 520px;
            margin: auto;
            padding: 30px;
            font-family: Arial, sans-serif;
            color: #263653;
            background: #ffffff;
            border: 1px solid #eeeeee;
            border-radius: 12px;
        '>
            <h2 style='color: #F07850;'>
                FoodTrip - Xác minh email
            </h2>

            <p>Xin chào <strong>{$safeName}</strong>,</p>

            <p>
                Bạn vừa yêu cầu gửi lại mã OTP để xác minh
                tài khoản FoodTrip.
            </p>

            <div style='
                margin: 25px 0;
                padding: 20px;
                text-align: center;
                background: #FFF8F5;
                border-radius: 10px;
            '>
                <div style='font-size: 14px; color: #777;'>
                    Mã xác minh của bạn
                </div>

                <div style='
                    margin-top: 10px;
                    font-size: 32px;
                    font-weight: bold;
                    letter-spacing: 8px;
                    color: #F07850;
                '>
                    {$otp}
                </div>
            </div>

            <p>
                Mã OTP có hiệu lực trong <strong>5 phút</strong>.
            </p>

            <p>
                Không chia sẻ mã này với bất kỳ ai.
            </p>

            <p style='color: #888; font-size: 13px;'>
                Nếu bạn không thực hiện yêu cầu này,
                vui lòng bỏ qua email.
            </p>

            <hr style='border: 0; border-top: 1px solid #eee;'>

            <p style='font-size: 13px; color: #999;'>
                FoodTrip - Khám phá ẩm thực và hành trình của bạn.
            </p>
        </div>
    ";

    $altBody = "
        FoodTrip - Xác minh email

        Xin chào {$user["full_name"]},

        Mã OTP mới của bạn là: {$otp}

        Mã có hiệu lực trong 5 phút.
        Không chia sẻ mã này với bất kỳ ai.
    ";

    // Gửi email
    $mailSent = sendFoodTripEmail(
        $user["email"],
        $user["full_name"],
        "FoodTrip - Mã OTP xác minh email mới",
        $htmlBody,
        $altBody
    );

    if (!$mailSent) {
        $conn->rollBack();

        response(
            false,
            "Không thể gửi email OTP. Vui lòng thử lại sau.",
            null,
            500
        );
    }

    $conn->commit();

    response(
        true,
        "Đã gửi mã OTP mới đến email của bạn",
        [
            "email" => $user["email"],
            "expires_in" => 300,
            "resend_after" => 60
        ]
    );

} catch (Throwable $e) {

    if ($conn instanceof PDO && $conn->inTransaction()) {
        $conn->rollBack();
    }

    error_log("Resend register OTP error: " . $e->getMessage());

    response(
        false,
        "Đã xảy ra lỗi máy chủ",
        null,
        500
    );
}
