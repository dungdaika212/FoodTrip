
<?php

require_once __DIR__ . "/../config/cors.php";

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../helpers/MailHelper.php";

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

// Chỉ cho phép POST
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    response(false, "Phương thức không được hỗ trợ", null, 405);
}

$conn = null;

try {
    $input = json_decode(file_get_contents("php://input"), true);

    if (!is_array($input)) {
        response(false, "Dữ liệu gửi lên không hợp lệ", null, 400);
    }

    // Nhận dữ liệu
    $full_name = trim($input["full_name"] ?? "");
    $email = strtolower(trim($input["email"] ?? ""));
    $phone = trim($input["phone"] ?? "");
    $password = $input["password"] ?? "";
    $confirm_password = $input["confirm_password"] ?? "";

    // Kiểm tra thông tin bắt buộc
    if (
        $full_name === "" ||
        $email === "" ||
        $phone === "" ||
        $password === "" ||
        $confirm_password === ""
    ) {
        response(false, "Vui lòng nhập đầy đủ thông tin", null, 400);
    }

    // Kiểm tra họ tên
    if (mb_strlen($full_name) > 150) {
        response(false, "Họ tên không được vượt quá 150 ký tự", null, 400);
    }

    // Kiểm tra email
    if (
        !filter_var($email, FILTER_VALIDATE_EMAIL) ||
        strlen($email) > 150
    ) {
        response(false, "Email không hợp lệ", null, 400);
    }

    // Kiểm tra số điện thoại Việt Nam
    if (!preg_match('/^0[0-9]{9}$/', $phone)) {
        response(
            false,
            "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0",
            null,
            400
        );
    }

    // Kiểm tra mật khẩu
    if (strlen($password) < 8) {
        response(false, "Mật khẩu phải có ít nhất 8 ký tự", null, 400);
    }

    // Kiểm tra nhập lại mật khẩu
    if ($password !== $confirm_password) {
        response(false, "Mật khẩu nhập lại không khớp", null, 400);
    }

    // Kết nối database
    $database = new Database();
    $conn = $database->connect();

    // Kiểm tra email đã tồn tại
    $checkEmail = $conn->prepare("
        SELECT id
        FROM users
        WHERE email = :email
        LIMIT 1
    ");

    $checkEmail->execute([
        ":email" => $email
    ]);

    if ($checkEmail->fetch()) {
        response(false, "Email này đã được đăng ký", null, 409);
    }

    // Kiểm tra số điện thoại đã tồn tại
    $checkPhone = $conn->prepare("
        SELECT id
        FROM users
        WHERE phone = :phone
        LIMIT 1
    ");

    $checkPhone->execute([
        ":phone" => $phone
    ]);

    if ($checkPhone->fetch()) {
        response(false, "Số điện thoại này đã được sử dụng", null, 409);
    }

    // Tạo OTP 6 chữ số
    $otp = (string) random_int(100000, 999999);

    // Mã hóa mật khẩu và OTP
    $hashedPassword = password_hash(
        $password,
        PASSWORD_DEFAULT
    );

    $otpHash = password_hash(
        $otp,
        PASSWORD_DEFAULT
    );

    // OTP có hiệu lực 5 phút
    $expiresAt = date("Y-m-d H:i:s", time() + 300);

    // Bắt đầu transaction
    $conn->beginTransaction();

    // Tạo tài khoản chưa xác minh email
    $stmt = $conn->prepare("
        INSERT INTO users (
            full_name,
            email,
            phone,
            password,
            email_verified,
            role,
            status
        )
        VALUES (
            :full_name,
            :email,
            :phone,
            :password,
            0,
            'user',
            'active'
        )
    ");

    $stmt->execute([
        ":full_name" => $full_name,
        ":email" => $email,
        ":phone" => $phone,
        ":password" => $hashedPassword
    ]);

    $userId = $conn->lastInsertId();

    // Lưu OTP đã mã hóa vào database
    $otpStmt = $conn->prepare("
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
");

    $otpStmt->execute([
        ":user_id" => $userId,
        ":otp_hash" => $otpHash,
        ":expires_at" => $expiresAt
    ]);

    // Tạo nội dung email
    $safeName = htmlspecialchars(
        $full_name,
        ENT_QUOTES,
        "UTF-8"
    );

    $htmlBody = "
        <div style='
            font-family: Arial, sans-serif;
            max-width: 550px;
            margin: auto;
            padding: 25px;
            background: #FFF8F0;
            border-radius: 12px;
        '>
            <h2 style='color: #F07850;'>
                FoodTrip
            </h2>

            <h3>Xin chào {$safeName}!</h3>

            <p>
                Cảm ơn bạn đã đăng ký tài khoản FoodTrip.
            </p>

            <p>
                Mã xác minh email của bạn là:
            </p>

            <div style='
                padding: 18px;
                text-align: center;
                background: white;
                border-radius: 10px;
                margin: 20px 0;
            '>
                <span style='
                    font-size: 32px;
                    font-weight: bold;
                    letter-spacing: 8px;
                    color: #F07850;
                '>
                    {$otp}
                </span>
            </div>

            <p>
                Mã xác minh có hiệu lực trong
                <strong>5 phút</strong>.
            </p>

            <p style='color: #777; font-size: 13px;'>
                Nếu bạn không thực hiện đăng ký,
                vui lòng bỏ qua email này.
            </p>

            <p style='color: #42658C;'>
                FoodTrip Team
            </p>
        </div>
    ";

    $altBody = "Ma OTP FoodTrip cua ban la: {$otp}. Ma co hieu luc trong 5 phut.";

    // Gửi OTP qua Gmail
    $mailSent = sendFoodTripEmail(
        $email,
        $full_name,
        "FoodTrip - Ma xac minh tai khoan",
        $htmlBody,
        $altBody
    );

    if (!$mailSent) {
        $conn->rollBack();

        response(
            false,
            "Không thể gửi email xác minh. Vui lòng kiểm tra lại email hoặc thử lại sau.",
            null,
            500
        );
    }

    // Hoàn tất transaction
    $conn->commit();

    response(
        true,
        "Mã xác minh đã được gửi đến email của bạn",
        [
            "user_id" => $userId,
            "email" => $email,
            "verification_required" => true
        ],
        201
    );

} catch (Throwable $e) {

    if ($conn instanceof PDO && $conn->inTransaction()) {
        $conn->rollBack();
    }

    error_log("FoodTrip registration error: " . $e->getMessage());

    response(
        false,
        "Đã xảy ra lỗi máy chủ. Vui lòng thử lại.",
        null,
        500
    );
}
