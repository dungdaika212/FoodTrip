
<?php

require_once __DIR__ . "/../config/cors.php";

header("Content-Type: application/json; charset=UTF-8");

session_start();

require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../vendor/autoload.php";

function sendResponse($success, $message, $data = null, $statusCode = 200)
{
    http_response_code($statusCode);

    echo json_encode([
        "success" => $success,
        "message" => $message,
        "data" => $data
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

// Chỉ chấp nhận POST
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    sendResponse(false, "Phương thức không được hỗ trợ", null, 405);
}

try {
    $input = json_decode(file_get_contents("php://input"), true);

    $credential = $input["credential"] ?? "";

    if (empty($credential)) {
        sendResponse(false, "Không nhận được Google ID Token", null, 400);
    }

    // Xác minh Google ID Token
    $client = new Google\Client();

    $client->setClientId(
        "461316697019-tobp5mrksvkju755r01m5nbkssprmjrj.apps.googleusercontent.com"
    );

    $payload = $client->verifyIdToken($credential);

    if (!$payload) {
        sendResponse(false, "Google ID Token không hợp lệ hoặc đã hết hạn", null, 401);
    }

    // Kiểm tra email đã được Google xác minh
    if (
        empty($payload["email"]) ||
        ($payload["email_verified"] ?? false) !== true
    ) {
        sendResponse(false, "Email Google chưa được xác minh", null, 401);
    }

    $googleId = $payload["sub"] ?? "";
    $email = strtolower(trim($payload["email"]));
    $fullName = trim($payload["name"] ?? "");

    if ($googleId === "" || $email === "") {
        sendResponse(false, "Thiếu thông tin tài khoản Google", null, 400);
    }

    if ($fullName === "") {
        $fullName = explode("@", $email)[0];
    }

    // Kết nối database
    $database = new Database();
    $db = $database->connect();

    $db->beginTransaction();

    // Tìm tài khoản bằng Google ID
    $stmt = $db->prepare("
        SELECT id, full_name, email, google_id, role, status, email_verified
        FROM users
        WHERE google_id = :google_id
        LIMIT 1
        FOR UPDATE
    ");

    $stmt->execute([
        ":google_id" => $googleId
    ]);

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user) {

        // Tìm tài khoản bằng email
        $stmt = $db->prepare("
            SELECT id, full_name, email, google_id, role, status, email_verified
            FROM users
            WHERE email = :email
            LIMIT 1
            FOR UPDATE
        ");

        $stmt->execute([
            ":email" => $email
        ]);

        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($user) {

            // Từ chối nếu email đã liên kết với Google ID khác
            if (
                !empty($user["google_id"]) &&
                $user["google_id"] !== $googleId
            ) {
                $db->rollBack();

                sendResponse(
                    false,
                    "Email này đã được liên kết với một tài khoản Google khác",
                    null,
                    409
                );
            }

            // Liên kết tài khoản hiện có với Google
            $stmt = $db->prepare("
                UPDATE users
                SET google_id = :google_id,
                    email_verified = 1
                WHERE id = :id
            ");

            $stmt->execute([
                ":google_id" => $googleId,
                ":id" => $user["id"]
            ]);

            $user["google_id"] = $googleId;
            $user["email_verified"] = 1;

        } else {

            // Tạo tài khoản Google mới
            $randomPassword = bin2hex(random_bytes(32));

            $hashedPassword = password_hash(
                $randomPassword,
                PASSWORD_DEFAULT
            );

            $stmt = $db->prepare("
                INSERT INTO users (
                    full_name,
                    email,
                    password,
                    google_id,
                    role,
                    status,
                    email_verified
                )
                VALUES (
                    :full_name,
                    :email,
                    :password,
                    :google_id,
                    'user',
                    'active',
                    1
                )
            ");

            $stmt->execute([
                ":full_name" => $fullName,
                ":email" => $email,
                ":password" => $hashedPassword,
                ":google_id" => $googleId
            ]);

            $userId = $db->lastInsertId();

            $user = [
                "id" => $userId,
                "full_name" => $fullName,
                "email" => $email,
                "google_id" => $googleId,
                "role" => "user",
                "status" => "active",
                "email_verified" => 1
            ];
        }
    } else {

        // Tài khoản đã đăng nhập Google trước đó:
        // bảo đảm email đã xác minh
        $stmt = $db->prepare("
            UPDATE users
            SET email_verified = 1
            WHERE id = :id
        ");

        $stmt->execute([
            ":id" => $user["id"]
        ]);

        $user["email_verified"] = 1;
    }

    // Kiểm tra trạng thái tài khoản
    if ($user["status"] !== "active") {
        $db->rollBack();

        sendResponse(
            false,
            "Tài khoản của bạn đã bị khóa",
            null,
            403
        );
    }

    $db->commit();

    // Tạo PHP Session
    session_regenerate_id(true);

    $_SESSION["user_id"] = $user["id"];
    $_SESSION["user_role"] = $user["role"];

    unset($user["google_id"]);
    unset($user["status"]);
    unset($user["email_verified"]);

    sendResponse(
        true,
        "Đăng nhập Google thành công",
        $user
    );

} catch (Throwable $e) {

    if (isset($db) && $db instanceof PDO && $db->inTransaction()) {
        $db->rollBack();
    }

    error_log("Google login error: " . $e->getMessage());

    sendResponse(
        false,
        "Không thể đăng nhập bằng Google. Vui lòng thử lại.",
        null,
        500
    );
}
