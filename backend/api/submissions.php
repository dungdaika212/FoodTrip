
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

// Tạo slug từ tên món ăn
function createSlug($name)
{
    $slug = $name;

    if (function_exists("iconv")) {
        $converted = iconv("UTF-8", "ASCII//TRANSLIT//IGNORE", $name);

        if ($converted !== false) {
            $slug = $converted;
        }
    }

    $slug = strtolower($slug);
    $slug = preg_replace('/[^a-z0-9]+/', '-', $slug);
    $slug = trim($slug, '-');

    return $slug !== "" ? $slug : "mon-an";
}

// Sao chép ảnh đề cử sang thư mục chính thức
function copySubmissionImage($imageName, $targetFolder, $prefix)
{
    if (empty($imageName)) {
        return null;
    }

    $sourcePath = __DIR__
        . "/../uploads/submissions/"
        . basename($imageName);

    if (!is_file($sourcePath)) {
        throw new Exception("Không tìm thấy hình ảnh đề cử!");
    }

    $extension = strtolower(pathinfo($sourcePath, PATHINFO_EXTENSION));

    if (!in_array($extension, ["jpg", "jpeg", "png", "webp"], true)) {
        throw new Exception("Định dạng hình ảnh không hợp lệ!");
    }

    $targetDir = __DIR__ . "/../uploads/" . $targetFolder . "/";

    if (!is_dir($targetDir)) {
        if (!mkdir($targetDir, 0777, true) && !is_dir($targetDir)) {
            throw new Exception("Không thể tạo thư mục lưu hình ảnh!");
        }
    }

    $newImageName = uniqid($prefix . "_", true) . "." . $extension;
    $targetPath = $targetDir . $newImageName;

    if (!copy($sourcePath, $targetPath)) {
        throw new Exception("Không thể sao chép hình ảnh!");
    }

    return [
        "name" => $newImageName,
        "path" => $targetPath
    ];
}

try {

    $database = new Database();
    $conn = $database->connect();

    $method = $_SERVER["REQUEST_METHOD"];

    switch ($method) {

        // =====================================
        // GET: LẤY DANH SÁCH ĐỀ CỬ
        // =====================================

        case "GET":

            $sql = "
                SELECT
                    s.*,
                    p.name AS province_name,
                    c.name AS category_name,
                    u.full_name AS user_name
                FROM food_submissions s
                LEFT JOIN provinces p ON s.province_id = p.id
                LEFT JOIN categories c ON s.category_id = c.id
                LEFT JOIN users u ON s.user_id = u.id
                ORDER BY s.created_at DESC
            ";

            $stmt = $conn->prepare($sql);
            $stmt->execute();

            $submissions = $stmt->fetchAll(PDO::FETCH_ASSOC);

            response(
                true,
                "Lấy danh sách đề cử thành công!",
                $submissions
            );

        // =====================================
        // POST: TẠO ĐỀ CỬ MỚI
        // =====================================

        case "POST":

            $type = $_POST["type"] ?? "";
            $name = trim($_POST["name"] ?? "");

            $province_id = !empty($_POST["province_id"])
                ? (int) $_POST["province_id"]
                : null;

            $category_id = !empty($_POST["category_id"])
                ? (int) $_POST["category_id"]
                : null;

            $description = trim($_POST["description"] ?? "");
            $ingredients = trim($_POST["ingredients"] ?? "");

            $price_min = !empty($_POST["price_min"])
                ? (float) $_POST["price_min"]
                : null;

            $price_max = !empty($_POST["price_max"])
                ? (float) $_POST["price_max"]
                : null;

            $address = trim($_POST["address"] ?? "");
            $phone = trim($_POST["phone"] ?? "");
            $google_maps_url = trim($_POST["google_maps_url"] ?? "");

            $user_id = !empty($_POST["user_id"])
                ? (int) $_POST["user_id"]
                : null;

            if (!in_array($type, ["food", "restaurant"], true)) {
                response(false, "Loại đề cử không hợp lệ!", null, 400);
            }

            if ($name === "") {
                response(false, "Vui lòng nhập tên!", null, 400);
            }

            if ($price_min !== null && $price_min < 0) {
                response(false, "Giá thấp nhất không hợp lệ!", null, 400);
            }

            if ($price_max !== null && $price_max < 0) {
                response(false, "Giá cao nhất không hợp lệ!", null, 400);
            }

            if (
                $price_min !== null &&
                $price_max !== null &&
                $price_min > $price_max
            ) {
                response(false, "Khoảng giá không hợp lệ!", null, 400);
            }

            $imageName = null;

            if (
                isset($_FILES["image"]) &&
                $_FILES["image"]["error"] !== UPLOAD_ERR_NO_FILE
            ) {

                if ($_FILES["image"]["error"] !== UPLOAD_ERR_OK) {
                    response(false, "Lỗi tải hình ảnh!", null, 400);
                }

                if ($_FILES["image"]["size"] > 5 * 1024 * 1024) {
                    response(false, "Hình ảnh không được vượt quá 5MB!", null, 400);
                }

                $finfo = new finfo(FILEINFO_MIME_TYPE);
                $mime = $finfo->file($_FILES["image"]["tmp_name"]);

                $allowedTypes = [
                    "image/jpeg" => "jpg",
                    "image/png" => "png",
                    "image/webp" => "webp"
                ];

                if (!isset($allowedTypes[$mime])) {
                    response(false, "Chỉ chấp nhận JPG, PNG hoặc WEBP!", null, 400);
                }

                $uploadDir = __DIR__ . "/../uploads/submissions/";

                if (!is_dir($uploadDir)) {
                    mkdir($uploadDir, 0777, true);
                }

                $imageName = uniqid("submission_", true)
                    . "." . $allowedTypes[$mime];

                if (!move_uploaded_file(
                    $_FILES["image"]["tmp_name"],
                    $uploadDir . $imageName
                )) {
                    response(false, "Không thể lưu hình ảnh!", null, 500);
                }
            }

            $sql = "
                INSERT INTO food_submissions (
                    user_id,
                    type,
                    name,
                    province_id,
                    category_id,
                    description,
                    ingredients,
                    price_min,
                    price_max,
                    address,
                    phone,
                    google_maps_url,
                    image
                ) VALUES (
                    :user_id,
                    :type,
                    :name,
                    :province_id,
                    :category_id,
                    :description,
                    :ingredients,
                    :price_min,
                    :price_max,
                    :address,
                    :phone,
                    :google_maps_url,
                    :image
                )
            ";

            $stmt = $conn->prepare($sql);

            $stmt->execute([
                ":user_id" => $user_id,
                ":type" => $type,
                ":name" => $name,
                ":province_id" => $province_id,
                ":category_id" => $category_id,
                ":description" => $description,
                ":ingredients" => $ingredients,
                ":price_min" => $price_min,
                ":price_max" => $price_max,
                ":address" => $address,
                ":phone" => $phone,
                ":google_maps_url" => $google_maps_url,
                ":image" => $imageName
            ]);

            response(
                true,
                "Gửi đề cử thành công! Đang chờ quản trị viên duyệt.",
                [
                    "id" => $conn->lastInsertId()
                ],
                201
            );

        // =====================================
        // PUT: DUYỆT HOẶC TỪ CHỐI ĐỀ CỬ
        // =====================================

        case "PUT":

            $data = json_decode(
                file_get_contents("php://input"),
                true
            );

            $id = (int) ($data["id"] ?? 0);
            $status = $data["status"] ?? "";
            $admin_note = trim($data["admin_note"] ?? "");

            if ($id <= 0) {
                response(false, "ID đề cử không hợp lệ!", null, 400);
            }

            if (!in_array($status, ["approved", "rejected"], true)) {
                response(false, "Trạng thái không hợp lệ!", null, 400);
            }

            // Bắt đầu giao dịch database
            $conn->beginTransaction();

            $newImagePath = null;

            try {

                // Khóa bản ghi để tránh duyệt hai lần đồng thời
                $check = $conn->prepare("
                    SELECT *
                    FROM food_submissions
                    WHERE id = :id
                    FOR UPDATE
                ");

                $check->execute([":id" => $id]);

                $submission = $check->fetch(PDO::FETCH_ASSOC);

                if (!$submission) {
                    throw new Exception("Không tìm thấy đề cử!");
                }

                if ($submission["status"] !== "pending") {
                    throw new Exception("Đề cử này đã được xử lý trước đó!");
                }

                // Chỉ tạo dữ liệu chính thức khi được duyệt
                if ($status === "approved") {

                    $provinceId = !empty($submission["province_id"])
                        ? (int) $submission["province_id"]
                        : null;

                    // ---------------------------------
                    // DUYỆT MÓN ĂN
                    // ---------------------------------

                    if ($submission["type"] === "food") {

                        $categoryId = !empty($submission["category_id"])
                            ? (int) $submission["category_id"]
                            : null;

                        $baseSlug = createSlug($submission["name"]);

                        // Gắn ID đề cử để đảm bảo slug không trùng
                        $slug = $baseSlug . "-de-cu-" . $id;

                        $image = null;

                        if (!empty($submission["image"])) {

                            $copiedImage = copySubmissionImage(
                                $submission["image"],
                                "foods",
                                "food"
                            );

                            $image = $copiedImage["name"];
                            $newImagePath = $copiedImage["path"];
                        }

                        $insertFood = $conn->prepare("
                            INSERT INTO foods (
                                province_id,
                                category_id,
                                name,
                                slug,
                                description,
                                ingredients,
                                image,
                                price_min,
                                price_max,
                                status
                            ) VALUES (
                                :province_id,
                                :category_id,
                                :name,
                                :slug,
                                :description,
                                :ingredients,
                                :image,
                                :price_min,
                                :price_max,
                                'published'
                            )
                        ");

                        $insertFood->execute([
                            ":province_id" => $provinceId,
                            ":category_id" => $categoryId,
                            ":name" => $submission["name"],
                            ":slug" => $slug,
                            ":description" => $submission["description"],
                            ":ingredients" => $submission["ingredients"],
                            ":image" => $image,
                            ":price_min" => $submission["price_min"],
                            ":price_max" => $submission["price_max"]
                        ]);

                        $createdId = (int) $conn->lastInsertId();
                        $createdType = "food";

                    }

                    // ---------------------------------
                    // DUYỆT QUÁN ĂN
                    // ---------------------------------

                    elseif ($submission["type"] === "restaurant") {

                        if (trim($submission["address"] ?? "") === "") {
                            throw new Exception(
                                "Đề cử quán ăn chưa có địa chỉ. Vui lòng bổ sung trước khi duyệt!"
                            );
                        }

                        $image = null;

                        if (!empty($submission["image"])) {

                            $copiedImage = copySubmissionImage(
                                $submission["image"],
                                "restaurants",
                                "restaurant"
                            );

                            $image = $copiedImage["name"];
                            $newImagePath = $copiedImage["path"];
                        }

                        $insertRestaurant = $conn->prepare("
                            INSERT INTO restaurants (
                                province_id,
                                name,
                                address,
                                phone,
                                description,
                                image,
                                google_maps_url
                            ) VALUES (
                                :province_id,
                                :name,
                                :address,
                                :phone,
                                :description,
                                :image,
                                :google_maps_url
                            )
                        ");

                        $insertRestaurant->execute([
                            ":province_id" => $provinceId,
                            ":name" => $submission["name"],
                            ":address" => $submission["address"],
                            ":phone" => $submission["phone"],
                            ":description" => $submission["description"],
                            ":image" => $image,
                            ":google_maps_url" => $submission["google_maps_url"]
                        ]);

                        $createdId = (int) $conn->lastInsertId();
                        $createdType = "restaurant";

                    } else {
                        throw new Exception("Loại đề cử không hợp lệ!");
                    }

                } else {

                    // Từ chối: không thêm vào bảng foods/restaurants
                    $createdId = null;
                    $createdType = null;
                }

                // Cập nhật trạng thái đề cử
                $update = $conn->prepare("
                    UPDATE food_submissions
                    SET
                        status = :status,
                        admin_note = :admin_note,
                        reviewed_at = CURRENT_TIMESTAMP
                    WHERE id = :id
                ");

                $update->execute([
                    ":status" => $status,
                    ":admin_note" => $admin_note,
                    ":id" => $id
                ]);

                // Hoàn tất giao dịch
                $conn->commit();

                response(
                    true,
                    $status === "approved"
                        ? "Đã duyệt đề cử và thêm vào hệ thống thành công!"
                        : "Đã từ chối đề cử!",
                    [
                        "id" => $id,
                        "status" => $status,
                        "created_type" => $createdType,
                        "created_id" => $createdId
                    ]
                );

            } catch (Throwable $e) {

                // Hủy giao dịch nếu có lỗi
                if ($conn->inTransaction()) {
                    $conn->rollBack();
                }

                // Xóa ảnh đã sao chép nếu thao tác thất bại
                if ($newImagePath && is_file($newImagePath)) {
                    unlink($newImagePath);
                }

                throw $e;
            }

        // =====================================
        // DELETE: XÓA ĐỀ CỬ
        // =====================================

        case "DELETE":

            $data = json_decode(
                file_get_contents("php://input"),
                true
            );

            $id = (int) ($data["id"] ?? 0);

            if ($id <= 0) {
                response(false, "ID đề cử không hợp lệ!", null, 400);
            }

            $check = $conn->prepare("
                SELECT id, image
                FROM food_submissions
                WHERE id = :id
            ");

            $check->execute([":id" => $id]);

            $submission = $check->fetch(PDO::FETCH_ASSOC);

            if (!$submission) {
                response(false, "Không tìm thấy đề cử!", null, 404);
            }

            $stmt = $conn->prepare("
                DELETE FROM food_submissions
                WHERE id = :id
            ");

            $stmt->execute([":id" => $id]);

            if (!empty($submission["image"])) {

                $imagePath = __DIR__
                    . "/../uploads/submissions/"
                    . basename($submission["image"]);

                if (is_file($imagePath)) {
                    unlink($imagePath);
                }
            }

            response(
                true,
                "Xóa đề cử thành công!"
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
