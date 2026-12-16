
<?php

require_once __DIR__ . "/../config/cors.php";

header("Content-Type: application/json; charset=UTF-8");

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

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

function decodeReviewImages($reviews)
{
    foreach ($reviews as &$review) {
        $decoded = json_decode($review["images"] ?? "[]", true);
        $review["images"] = is_array($decoded) ? $decoded : [];
    }

    return $reviews;
}

function deleteReviewImages($images)
{
    $uploadDir = realpath(__DIR__ . "/../uploads/reviews");

    if (!$uploadDir || !is_array($images)) {
        return;
    }

    foreach ($images as $image) {
        $filename = basename((string) $image);
        $filePath = $uploadDir . DIRECTORY_SEPARATOR . $filename;

        if (is_file($filePath)) {
            @unlink($filePath);
        }
    }
}

function uploadReviewImages()
{
    if (
        !isset($_FILES["images"]) ||
        !is_array($_FILES["images"]["name"])
    ) {
        return [];
    }

    $files = $_FILES["images"];
    $total = count($files["name"]);

    if ($total > 5) {
        throw new RuntimeException("Mỗi đánh giá chỉ được tải tối đa 5 ảnh.");
    }

    $uploadDir = __DIR__ . "/../uploads/reviews/";

    if (!is_dir($uploadDir)) {
        if (!mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
            throw new RuntimeException("Không thể tạo thư mục lưu ảnh.");
        }
    }

    $allowedTypes = [
        "image/jpeg" => "jpg",
        "image/png" => "png",
        "image/webp" => "webp"
    ];

    $savedImages = [];
    $finfo = finfo_open(FILEINFO_MIME_TYPE);

    if (!$finfo) {
        throw new RuntimeException("Không thể kiểm tra định dạng ảnh.");
    }

    try {
        for ($i = 0; $i < $total; $i++) {
            $error = $files["error"][$i] ?? UPLOAD_ERR_NO_FILE;

            if ($error === UPLOAD_ERR_NO_FILE) {
                continue;
            }

            if ($error !== UPLOAD_ERR_OK) {
                throw new RuntimeException("Có ảnh tải lên không thành công.");
            }

            $tmpName = $files["tmp_name"][$i];
            $size = (int) ($files["size"][$i] ?? 0);

            if ($size <= 0 || $size > 5 * 1024 * 1024) {
                throw new RuntimeException("Mỗi ảnh phải có dung lượng tối đa 5MB.");
            }

            $mimeType = finfo_file($finfo, $tmpName);

            if (!isset($allowedTypes[$mimeType])) {
                throw new RuntimeException("Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.");
            }

            if (!getimagesize($tmpName)) {
                throw new RuntimeException("Tệp tải lên không phải hình ảnh hợp lệ.");
            }

            $extension = $allowedTypes[$mimeType];
            $filename = bin2hex(random_bytes(16)) . "." . $extension;
            $destination = $uploadDir . $filename;

            if (!move_uploaded_file($tmpName, $destination)) {
                throw new RuntimeException("Không thể lưu hình ảnh lên máy chủ.");
            }

            $savedImages[] = "uploads/reviews/" . $filename;
        }
    } catch (Throwable $e) {
        deleteReviewImages($savedImages);
        throw $e;
    } finally {
        finfo_close($finfo);
    }

    return $savedImages;
}

function getOldImages($imagesJson)
{
    $images = json_decode($imagesJson ?? "[]", true);
    return is_array($images) ? $images : [];
}

try {
    $database = new Database();
    $conn = $database->connect();

    $method = $_SERVER["REQUEST_METHOD"];

    switch ($method) {

        // ==========================================
        // GET: LẤY ĐÁNH GIÁ
        // ==========================================
        case "GET":

            $restaurantId = (int) ($_GET["restaurant_id"] ?? 0);
            $foodId = (int) ($_GET["food_id"] ?? 0);

            $keyword = trim($_GET["keyword"] ?? "");
            $ratingFilter = $_GET["rating"] ?? "";

            // --------------------------------------
            // LẤY ĐÁNH GIÁ THEO QUÁN
            // --------------------------------------
            if ($restaurantId > 0) {

                $restaurantCheck = $conn->prepare("
                    SELECT id, name
                    FROM restaurants
                    WHERE id = :id
                    LIMIT 1
                ");

                $restaurantCheck->execute([
                    ":id" => $restaurantId
                ]);

                $restaurant = $restaurantCheck->fetch(PDO::FETCH_ASSOC);

                if (!$restaurant) {
                    response(false, "Không tìm thấy quán ăn!", null, 404);
                }

                $stmt = $conn->prepare("
                    SELECT
                        r.id,
                        r.user_id,
                        r.restaurant_id,
                        r.rating,
                        r.food_rating,
                        r.service_rating,
                        r.atmosphere_rating,
                        r.comment,
                        r.images,
                        r.created_at,
                        u.full_name AS user_name
                    FROM reviews r
                    LEFT JOIN users u ON r.user_id = u.id
                    WHERE r.restaurant_id = :restaurant_id
                    ORDER BY r.created_at DESC
                ");

                $stmt->execute([
                    ":restaurant_id" => $restaurantId
                ]);

                $reviews = decodeReviewImages(
                    $stmt->fetchAll(PDO::FETCH_ASSOC)
                );

                $summaryStmt = $conn->prepare("
                    SELECT
                        COUNT(*) AS total_reviews,
                        ROUND(AVG(rating), 1) AS average_rating,
                        ROUND(AVG(food_rating), 1) AS average_food_rating,
                        ROUND(AVG(service_rating), 1) AS average_service_rating,
                        ROUND(AVG(atmosphere_rating), 1) AS average_atmosphere_rating,

                        SUM(CASE WHEN rating >= 4.5 THEN 1 ELSE 0 END) AS five_stars,
                        SUM(CASE WHEN rating >= 3.5 AND rating < 4.5 THEN 1 ELSE 0 END) AS four_stars,
                        SUM(CASE WHEN rating >= 2.5 AND rating < 3.5 THEN 1 ELSE 0 END) AS three_stars,
                        SUM(CASE WHEN rating >= 1.5 AND rating < 2.5 THEN 1 ELSE 0 END) AS two_stars,
                        SUM(CASE WHEN rating < 1.5 THEN 1 ELSE 0 END) AS one_star

                    FROM reviews
                    WHERE restaurant_id = :restaurant_id
                ");

                $summaryStmt->execute([
                    ":restaurant_id" => $restaurantId
                ]);

                $summary = $summaryStmt->fetch(PDO::FETCH_ASSOC);

                response(
                    true,
                    "Lấy đánh giá quán thành công!",
                    [
                        "restaurant" => $restaurant,
                        "reviews" => $reviews,
                        "summary" => $summary
                    ]
                );
            }

            // --------------------------------------
            // GIỮ KHẢ NĂNG ĐỌC ĐÁNH GIÁ MÓN CŨ
            // --------------------------------------
            if ($foodId > 0) {

                $foodCheck = $conn->prepare("
                    SELECT id
                    FROM foods
                    WHERE id = :id
                    LIMIT 1
                ");

                $foodCheck->execute([
                    ":id" => $foodId
                ]);

                if (!$foodCheck->fetch(PDO::FETCH_ASSOC)) {
                    response(false, "Không tìm thấy món ăn!", null, 404);
                }

                $stmt = $conn->prepare("
                    SELECT
                        r.id,
                        r.user_id,
                        r.food_id,
                        r.rating,
                        r.comment,
                        r.images,
                        r.created_at,
                        u.full_name AS user_name
                    FROM reviews r
                    LEFT JOIN users u ON r.user_id = u.id
                    WHERE r.food_id = :food_id
                    ORDER BY r.created_at DESC
                ");

                $stmt->execute([
                    ":food_id" => $foodId
                ]);

                $reviews = decodeReviewImages(
                    $stmt->fetchAll(PDO::FETCH_ASSOC)
                );

                $summaryStmt = $conn->prepare("
                    SELECT
                        COUNT(*) AS total_reviews,
                        ROUND(AVG(rating), 1) AS average_rating,
                        SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) AS five_stars,
                        SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) AS four_stars,
                        SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) AS three_stars,
                        SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) AS two_stars,
                        SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) AS one_star
                    FROM reviews
                    WHERE food_id = :food_id
                ");

                $summaryStmt->execute([
                    ":food_id" => $foodId
                ]);

                $summary = $summaryStmt->fetch(PDO::FETCH_ASSOC);

                response(
                    true,
                    "Lấy đánh giá món ăn cũ thành công!",
                    [
                        "reviews" => $reviews,
                        "summary" => $summary
                    ]
                );
            }

            // --------------------------------------
            // DANH SÁCH ĐÁNH GIÁ TRANG ADMIN
            // --------------------------------------
            $sql = "
                SELECT
                    r.id,
                    r.user_id,
                    r.food_id,
                    r.restaurant_id,
                    r.rating,
                    r.food_rating,
                    r.service_rating,
                    r.atmosphere_rating,
                    r.comment,
                    r.images,
                    r.created_at,

                    u.full_name AS user_name,
                    u.email AS user_email,

                    f.name AS food_name,
                    res.name AS restaurant_name

                FROM reviews r
                LEFT JOIN users u ON r.user_id = u.id
                LEFT JOIN foods f ON r.food_id = f.id
                LEFT JOIN restaurants res ON r.restaurant_id = res.id

                WHERE 1 = 1
            ";

            $params = [];

            if ($keyword !== "") {
                $sql .= "
                    AND (
                        r.comment LIKE :keyword
                        OR u.full_name LIKE :keyword
                        OR f.name LIKE :keyword
                        OR res.name LIKE :keyword
                    )
                ";

                $params[":keyword"] = "%" . $keyword . "%";
            }

            if ($ratingFilter !== "" && is_numeric($ratingFilter)) {
                $ratingValue = (int) $ratingFilter;

                if ($ratingValue >= 1 && $ratingValue <= 5) {
                    $sql .= " AND ROUND(r.rating) = :rating";
                    $params[":rating"] = $ratingValue;
                }
            }

            $sql .= " ORDER BY r.created_at DESC";

            $stmt = $conn->prepare($sql);
            $stmt->execute($params);

            $adminReviews = decodeReviewImages(
                $stmt->fetchAll(PDO::FETCH_ASSOC)
            );

            response(
                true,
                "Lấy danh sách đánh giá thành công!",
                $adminReviews
            );


        // ==========================================
        // POST: THÊM HOẶC CẬP NHẬT ĐÁNH GIÁ QUÁN
        // ==========================================
        case "POST":

            $userId = (int) ($_SESSION["user_id"] ?? 0);

            if ($userId <= 0) {
                response(
                    false,
                    "Vui lòng đăng nhập để đánh giá quán ăn!",
                    null,
                    401
                );
            }

            $userCheck = $conn->prepare("
                SELECT id
                FROM users
                WHERE id = :id
                  AND status = 'active'
                LIMIT 1
            ");

            $userCheck->execute([
                ":id" => $userId
            ]);

            if (!$userCheck->fetch(PDO::FETCH_ASSOC)) {
                response(
                    false,
                    "Tài khoản không hợp lệ hoặc đã bị khóa!",
                    null,
                    403
                );
            }

            // Hỗ trợ FormData và JSON
            $data = $_POST;

            if (empty($data)) {
                $jsonData = json_decode(
                    file_get_contents("php://input"),
                    true
                );

                $data = is_array($jsonData) ? $jsonData : [];
            }

            $restaurantId = (int) ($data["restaurant_id"] ?? 0);

            $foodRating = (int) ($data["food_rating"] ?? 0);
            $serviceRating = (int) ($data["service_rating"] ?? 0);
            $atmosphereRating = (int) ($data["atmosphere_rating"] ?? 0);

            $comment = trim($data["comment"] ?? "");

            if ($restaurantId <= 0) {
                response(false, "Quán ăn không hợp lệ!", null, 400);
            }

            // Kiểm tra ba tiêu chí
            $ratings = [
                $foodRating,
                $serviceRating,
                $atmosphereRating
            ];

            foreach ($ratings as $value) {
                if ($value < 1 || $value > 5) {
                    response(
                        false,
                        "Mỗi tiêu chí đánh giá phải từ 1 đến 5 sao!",
                        null,
                        400
                    );
                }
            }

            if (mb_strlen($comment, "UTF-8") > 2000) {
                response(
                    false,
                    "Bình luận không được vượt quá 2000 ký tự!",
                    null,
                    400
                );
            }

            // Kiểm tra quán tồn tại
            $restaurantCheck = $conn->prepare("
                SELECT id
                FROM restaurants
                WHERE id = :id
                LIMIT 1
            ");

            $restaurantCheck->execute([
                ":id" => $restaurantId
            ]);

            if (!$restaurantCheck->fetch(PDO::FETCH_ASSOC)) {
                response(
                    false,
                    "Quán ăn không tồn tại!",
                    null,
                    404
                );
            }

            // Điểm tổng thể là trung bình ba tiêu chí
            $ratingValue = round(
                ($foodRating + $serviceRating + $atmosphereRating) / 3,
                1
            );

            // Tìm đánh giá cũ của người dùng tại quán
            $checkReview = $conn->prepare("
                SELECT id, images
                FROM reviews
                WHERE user_id = :user_id
                  AND restaurant_id = :restaurant_id
                LIMIT 1
            ");

            $checkReview->execute([
                ":user_id" => $userId,
                ":restaurant_id" => $restaurantId
            ]);

            $existingReview = $checkReview->fetch(PDO::FETCH_ASSOC);

            $oldImages = $existingReview
                ? getOldImages($existingReview["images"])
                : [];

            $newImages = uploadReviewImages();

            if (count($oldImages) + count($newImages) > 5 && empty($newImages)) {
                deleteReviewImages($newImages);

                response(
                    false,
                    "Mỗi đánh giá chỉ được lưu tối đa 5 ảnh!",
                    null,
                    400
                );
            }

            if ($comment === "" && empty($newImages) && empty($oldImages)) {
                response(
                    false,
                    "Vui lòng viết nhận xét hoặc tải lên ít nhất một hình ảnh!",
                    null,
                    400
                );
            }

            // Có ảnh mới thì thay ảnh cũ
            // Không có ảnh mới thì giữ ảnh cũ
            $finalImages = !empty($newImages)
                ? $newImages
                : $oldImages;

            $imagesJson = json_encode(
                $finalImages,
                JSON_UNESCAPED_UNICODE
            );

            try {

                if ($existingReview) {

                    $stmt = $conn->prepare("
                        UPDATE reviews
                        SET
                            food_id = NULL,
                            rating = :rating,
                            food_rating = :food_rating,
                            service_rating = :service_rating,
                            atmosphere_rating = :atmosphere_rating,
                            comment = :comment,
                            images = :images,
                            created_at = CURRENT_TIMESTAMP
                        WHERE id = :id
                    ");

                    $stmt->execute([
                        ":rating" => $ratingValue,
                        ":food_rating" => $foodRating,
                        ":service_rating" => $serviceRating,
                        ":atmosphere_rating" => $atmosphereRating,
                        ":comment" => $comment,
                        ":images" => $imagesJson,
                        ":id" => $existingReview["id"]
                    ]);

                    // Xóa ảnh cũ sau khi cập nhật thành công
                    if (!empty($newImages)) {
                        deleteReviewImages($oldImages);
                    }

                    response(
                        true,
                        "Cập nhật đánh giá quán thành công!",
                        [
                            "id" => (int) $existingReview["id"],
                            "restaurant_id" => $restaurantId,
                            "rating" => $ratingValue,
                            "food_rating" => $foodRating,
                            "service_rating" => $serviceRating,
                            "atmosphere_rating" => $atmosphereRating,
                            "images" => $finalImages
                        ]
                    );

                } else {

                    $stmt = $conn->prepare("
                        INSERT INTO reviews (
                            user_id,
                            food_id,
                            restaurant_id,
                            rating,
                            food_rating,
                            service_rating,
                            atmosphere_rating,
                            comment,
                            images
                        )
                        VALUES (
                            :user_id,
                            NULL,
                            :restaurant_id,
                            :rating,
                            :food_rating,
                            :service_rating,
                            :atmosphere_rating,
                            :comment,
                            :images
                        )
                    ");

                    $stmt->execute([
                        ":user_id" => $userId,
                        ":restaurant_id" => $restaurantId,
                        ":rating" => $ratingValue,
                        ":food_rating" => $foodRating,
                        ":service_rating" => $serviceRating,
                        ":atmosphere_rating" => $atmosphereRating,
                        ":comment" => $comment,
                        ":images" => $imagesJson
                    ]);

                    response(
                        true,
                        "Gửi đánh giá quán thành công!",
                        [
                            "id" => (int) $conn->lastInsertId(),
                            "restaurant_id" => $restaurantId,
                            "rating" => $ratingValue,
                            "food_rating" => $foodRating,
                            "service_rating" => $serviceRating,
                            "atmosphere_rating" => $atmosphereRating,
                            "images" => $finalImages
                        ],
                        201
                    );
                }

            } catch (PDOException $e) {
                // Nếu lưu database lỗi, xóa ảnh vừa tải lên
                deleteReviewImages($newImages);
                throw $e;
            }


        // ==========================================
        // DELETE: XÓA ĐÁNH GIÁ
        // ==========================================
        case "DELETE":

            $data = json_decode(
                file_get_contents("php://input"),
                true
            );

            $id = (int) ($data["id"] ?? 0);

            if ($id <= 0) {
                response(false, "ID đánh giá không hợp lệ!", null, 400);
            }

            $check = $conn->prepare("
                SELECT id, images
                FROM reviews
                WHERE id = :id
            ");

            $check->execute([
                ":id" => $id
            ]);

            $review = $check->fetch(PDO::FETCH_ASSOC);

            if (!$review) {
                response(false, "Không tìm thấy đánh giá!", null, 404);
            }

            $stmt = $conn->prepare("
                DELETE FROM reviews
                WHERE id = :id
            ");

            $stmt->execute([
                ":id" => $id
            ]);

            $images = getOldImages($review["images"]);

            deleteReviewImages($images);

            response(true, "Xóa đánh giá thành công!");


        default:

            response(
                false,
                "Phương thức không được hỗ trợ!",
                null,
                405
            );
    }

} catch (Throwable $e) {

    error_log($e->getMessage());

    response(
        false,
        "Đã xảy ra lỗi khi xử lý đánh giá. Vui lòng thử lại!",
        null,
        500
    );
}
