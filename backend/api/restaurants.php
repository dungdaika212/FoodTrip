<?php

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/cors.php";
require_once __DIR__ . "/../config/database.php";

function response($success, $message = "", $data = null, $statusCode = 200)
{
    http_response_code($statusCode);

    $result = ["success" => $success];

    if ($message !== "") {
        $result["message"] = $message;
    }

    if ($data !== null) {
        $result["data"] = $data;
    }

    echo json_encode($result, JSON_UNESCAPED_UNICODE);
    exit;
}

function saveRestaurantImage($file)
{
    if (!isset($file) || $file["error"] === UPLOAD_ERR_NO_FILE) {
        return null;
    }

    if ($file["error"] !== UPLOAD_ERR_OK) {
        response(false, "Lỗi khi tải ảnh lên!", null, 400);
    }

    if ($file["size"] > 5 * 1024 * 1024) {
        response(false, "Ảnh không được vượt quá 5MB!", null, 400);
    }

    $allowedTypes = [
        "image/jpeg" => "jpg",
        "image/png" => "png",
        "image/webp" => "webp"
    ];

    $mime = mime_content_type($file["tmp_name"]);

    if (!isset($allowedTypes[$mime])) {
        response(false, "Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP!", null, 400);
    }

    $uploadDir = __DIR__ . "/../uploads/restaurants/";

    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0777, true);
    }

    $fileName = uniqid("restaurant_", true) . "." . $allowedTypes[$mime];
    $destination = $uploadDir . $fileName;

    if (!move_uploaded_file($file["tmp_name"], $destination)) {
        response(false, "Không thể lưu ảnh!", null, 500);
    }

    return "uploads/restaurants/" . $fileName;
}

function deleteRestaurantImage($image)
{
    if (!$image) {
        return;
    }

    $filePath = __DIR__ . "/../" . $image;

    if (is_file($filePath)) {
        unlink($filePath);
    }
}

function validateCoordinate($value, $min, $max, $fieldName)
{
    if ($value === null || trim((string)$value) === "") {
        return null;
    }

    if (!is_numeric($value)) {
        response(false, $fieldName . " không hợp lệ!", null, 400);
    }

    $number = (float)$value;

    if ($number < $min || $number > $max) {
        response(false, $fieldName . " nằm ngoài phạm vi cho phép!", null, 400);
    }

    return $number;
}

function getFoodIds($data)
{
    if (!array_key_exists("food_ids", $data)) {
        return null;
    }

    $foodIds = $data["food_ids"];

    if (is_string($foodIds)) {
        $foodIds = json_decode($foodIds, true);
    }

    if (!is_array($foodIds)) {
        response(false, "Danh sách món ăn không hợp lệ!", null, 400);
    }

    $result = [];

    foreach ($foodIds as $foodId) {
        $foodId = filter_var($foodId, FILTER_VALIDATE_INT);

        if (!$foodId || $foodId <= 0) {
            response(false, "ID món ăn không hợp lệ!", null, 400);
        }

        $result[] = (int)$foodId;
    }

    return array_values(array_unique($result));
}

function syncRestaurantFoods($conn, $restaurantId, $foodIds)
{
    if ($foodIds === null) {
        return;
    }

    if (count($foodIds) > 0) {
        $placeholders = [];

        foreach ($foodIds as $index => $foodId) {
            $placeholders[] = ":food_" . $index;
        }

        $sql = "
            SELECT id
            FROM foods
            WHERE id IN (" . implode(",", $placeholders) . ")
        ";

        $checkFoods = $conn->prepare($sql);

        $params = [];

        foreach ($foodIds as $index => $foodId) {
            $params["food_" . $index] = $foodId;
        }

        $checkFoods->execute($params);

        $validIds = array_map(
            "intval",
            $checkFoods->fetchAll(PDO::FETCH_COLUMN)
        );

        if (count($validIds) !== count($foodIds)) {
            throw new Exception("Một hoặc nhiều món ăn không tồn tại!");
        }
    }

    $existingStmt = $conn->prepare("
        SELECT food_id, price
        FROM food_restaurants
        WHERE restaurant_id = :restaurant_id
    ");

    $existingStmt->execute([
        "restaurant_id" => $restaurantId
    ]);

    $existingPrices = [];

    foreach ($existingStmt->fetchAll(PDO::FETCH_ASSOC) as $item) {
        $existingPrices[(int)$item["food_id"]] = $item["price"];
    }

    $deleteStmt = $conn->prepare("
        DELETE FROM food_restaurants
        WHERE restaurant_id = :restaurant_id
    ");

    $deleteStmt->execute([
        "restaurant_id" => $restaurantId
    ]);

    if (count($foodIds) === 0) {
        return;
    }

    $insertStmt = $conn->prepare("
        INSERT INTO food_restaurants (
            food_id,
            restaurant_id,
            price
        )
        VALUES (
            :food_id,
            :restaurant_id,
            :price
        )
    ");

    foreach ($foodIds as $foodId) {
        $insertStmt->execute([
            "food_id" => $foodId,
            "restaurant_id" => $restaurantId,
            "price" => $existingPrices[$foodId] ?? null
        ]);
    }
}

function attachRestaurantFoods($conn, $restaurants)
{
    if (empty($restaurants)) {
        return $restaurants;
    }

    $restaurantIds = array_map(
        fn($restaurant) => (int)$restaurant["id"],
        $restaurants
    );

    $placeholders = implode(",", array_fill(0, count($restaurantIds), "?"));

    $stmt = $conn->prepare("
        SELECT
            fr.restaurant_id,
            f.id,
            f.name,
            f.slug,
            f.image,
            fr.price
        FROM food_restaurants fr
        INNER JOIN foods f ON f.id = fr.food_id
        WHERE fr.restaurant_id IN ($placeholders)
        ORDER BY f.name ASC
    ");

    $stmt->execute($restaurantIds);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $foodsByRestaurant = [];

    foreach ($rows as $row) {
        $restaurantId = (int)$row["restaurant_id"];

        $foodsByRestaurant[$restaurantId][] = [
            "id" => (int)$row["id"],
            "name" => $row["name"],
            "slug" => $row["slug"],
            "image" => $row["image"],
            "price" => $row["price"]
        ];
    }

    foreach ($restaurants as &$restaurant) {
        $restaurant["id"] = (int)$restaurant["id"];
        $restaurant["foods"] = $foodsByRestaurant[$restaurant["id"]] ?? [];
    }

    unset($restaurant);

    return $restaurants;
}

function validateProvince($conn, $provinceId)
{
    if ($provinceId === "") {
        return null;
    }

    $provinceId = filter_var($provinceId, FILTER_VALIDATE_INT);

    if (!$provinceId || $provinceId <= 0) {
        response(false, "Tỉnh thành không hợp lệ!", null, 400);
    }

    $stmt = $conn->prepare("
        SELECT id FROM provinces WHERE id = :id
    ");

    $stmt->execute(["id" => $provinceId]);

    if (!$stmt->fetch()) {
        response(false, "Không tìm thấy tỉnh thành!", null, 400);
    }

    return (int)$provinceId;
}

try {
    $database = new Database();
    $conn = $database->connect();

    $method = $_SERVER["REQUEST_METHOD"];

    if (
        $method === "POST" &&
        isset($_POST["_method"]) &&
        strtoupper($_POST["_method"]) === "PUT"
    ) {
        $method = "PUT";
    }

    switch ($method) {

        case "GET":

            $id = $_GET["id"] ?? null;

            if ($id !== null) {
                $id = filter_var($id, FILTER_VALIDATE_INT);

                if (!$id || $id <= 0) {
                    response(false, "ID quán ăn không hợp lệ!", null, 400);
                }

                $stmt = $conn->prepare("
                    SELECT r.*, p.name AS province_name
                    FROM restaurants r
                    LEFT JOIN provinces p ON r.province_id = p.id
                    WHERE r.id = :id
                ");

                $stmt->execute(["id" => $id]);
                $restaurant = $stmt->fetch(PDO::FETCH_ASSOC);

                if (!$restaurant) {
                    response(false, "Không tìm thấy quán ăn!", null, 404);
                }

                $restaurants = attachRestaurantFoods($conn, [$restaurant]);

                response(true, "Lấy quán ăn thành công!", $restaurants[0]);
            }

            $stmt = $conn->query("
                SELECT
                    r.*,
                    p.name AS province_name,
                    COALESCE(rv.review_count, 0) AS review_count,
                    rv.average_rating,
                    COALESCE(fr.food_count, 0) AS food_count

                FROM restaurants r

                LEFT JOIN provinces p
                    ON r.province_id = p.id

                LEFT JOIN (
                    SELECT
                        restaurant_id,
                        COUNT(*) AS review_count,
                        ROUND(
                            AVG(
                                (
                                    food_rating +
                                    service_rating +
                                    atmosphere_rating
                                ) / 3.0
                            ),
                            1
                        ) AS average_rating
                    FROM reviews
                    WHERE restaurant_id IS NOT NULL
                    GROUP BY restaurant_id
                ) rv
                    ON rv.restaurant_id = r.id

                LEFT JOIN (
                    SELECT
                        restaurant_id,
                        COUNT(DISTINCT food_id) AS food_count
                    FROM food_restaurants
                    GROUP BY restaurant_id
                ) fr
                    ON fr.restaurant_id = r.id

                ORDER BY
                    CASE
                        WHEN COALESCE(rv.review_count, 0) > 0 THEN 1
                        ELSE 0
                    END DESC,

                    CASE
                        WHEN COALESCE(rv.review_count, 0) > 0
                        THEN rv.average_rating
                        ELSE NULL
                    END DESC,

                    CASE
                        WHEN COALESCE(rv.review_count, 0) > 0
                        THEN rv.review_count
                        ELSE NULL
                    END DESC,

                    CASE
                        WHEN COALESCE(rv.review_count, 0) = 0
                        THEN r.created_at
                        ELSE NULL
                    END DESC,

                    fr.food_count DESC,
                    r.id DESC
            ");

            $restaurants = $stmt->fetchAll(PDO::FETCH_ASSOC);
            $restaurants = attachRestaurantFoods($conn, $restaurants);

            foreach ($restaurants as &$restaurant) {
                $restaurant["id"] = (int)$restaurant["id"];
                $restaurant["review_count"] = (int)$restaurant["review_count"];
                $restaurant["food_count"] = (int)$restaurant["food_count"];

                $restaurant["average_rating"] =
                    $restaurant["average_rating"] !== null
                        ? (float)$restaurant["average_rating"]
                        : null;

                $restaurant["has_rating"] =
                    $restaurant["review_count"] > 0;
            }

            unset($restaurant);

            echo json_encode([
                "success" => true,
                "total" => count($restaurants),
                "data" => $restaurants
            ], JSON_UNESCAPED_UNICODE);

            exit;

        case "POST":

            $name = trim($_POST["name"] ?? "");
            $provinceId = validateProvince($conn, $_POST["province_id"] ?? "");
            $address = trim($_POST["address"] ?? "");
            $phone = trim($_POST["phone"] ?? "");
            $description = trim($_POST["description"] ?? "");
            $googleMapsUrl = trim($_POST["google_maps_url"] ?? "");

            $latitude = validateCoordinate(
                $_POST["latitude"] ?? null,
                -90,
                90,
                "Vĩ độ"
            );

            $longitude = validateCoordinate(
                $_POST["longitude"] ?? null,
                -180,
                180,
                "Kinh độ"
            );

            $foodIds = getFoodIds($_POST);

            if ($name === "" || $address === "") {
                response(false, "Vui lòng nhập tên và địa chỉ quán ăn!", null, 400);
            }

            if (($latitude === null) !== ($longitude === null)) {
                response(false, "Vui lòng nhập đầy đủ cả vĩ độ và kinh độ!", null, 400);
            }

            $image = saveRestaurantImage($_FILES["image"] ?? null);

            $conn->beginTransaction();

            $stmt = $conn->prepare("
                INSERT INTO restaurants (
                    province_id,
                    name,
                    address,
                    phone,
                    description,
                    image,
                    google_maps_url,
                    latitude,
                    longitude
                )
                VALUES (
                    :province_id,
                    :name,
                    :address,
                    :phone,
                    :description,
                    :image,
                    :google_maps_url,
                    :latitude,
                    :longitude
                )
            ");

            $stmt->execute([
                "province_id" => $provinceId,
                "name" => $name,
                "address" => $address,
                "phone" => $phone !== "" ? $phone : null,
                "description" => $description !== "" ? $description : null,
                "image" => $image,
                "google_maps_url" => $googleMapsUrl !== "" ? $googleMapsUrl : null,
                "latitude" => $latitude,
                "longitude" => $longitude
            ]);

            $restaurantId = (int)$conn->lastInsertId();

            syncRestaurantFoods($conn, $restaurantId, $foodIds);

            $conn->commit();

            response(true, "Thêm quán ăn thành công!", [
                "id" => $restaurantId
            ], 201);

        case "PUT":

            $data = $_POST;

            $id = filter_var($data["id"] ?? null, FILTER_VALIDATE_INT);
            $name = trim($data["name"] ?? "");
            $provinceId = validateProvince($conn, $data["province_id"] ?? "");
            $address = trim($data["address"] ?? "");
            $phone = trim($data["phone"] ?? "");
            $description = trim($data["description"] ?? "");
            $googleMapsUrl = trim($data["google_maps_url"] ?? "");

            $latitude = validateCoordinate(
                $data["latitude"] ?? null,
                -90,
                90,
                "Vĩ độ"
            );

            $longitude = validateCoordinate(
                $data["longitude"] ?? null,
                -180,
                180,
                "Kinh độ"
            );

            $foodIds = getFoodIds($data);

            if (!$id || $id <= 0) {
                response(false, "ID quán ăn không hợp lệ!", null, 400);
            }

            if ($name === "" || $address === "") {
                response(false, "Vui lòng nhập tên và địa chỉ!", null, 400);
            }

            if (($latitude === null) !== ($longitude === null)) {
                response(false, "Vui lòng nhập đầy đủ cả vĩ độ và kinh độ!", null, 400);
            }

            $checkRestaurant = $conn->prepare("
                SELECT image FROM restaurants WHERE id = :id
            ");

            $checkRestaurant->execute(["id" => $id]);
            $oldRestaurant = $checkRestaurant->fetch(PDO::FETCH_ASSOC);

            if (!$oldRestaurant) {
                response(false, "Không tìm thấy quán ăn!", null, 404);
            }

            $newImage = saveRestaurantImage($_FILES["image"] ?? null);
            $image = $newImage ?? $oldRestaurant["image"];

            $conn->beginTransaction();

            $stmt = $conn->prepare("
                UPDATE restaurants
                SET province_id = :province_id,
                    name = :name,
                    address = :address,
                    phone = :phone,
                    description = :description,
                    image = :image,
                    google_maps_url = :google_maps_url,
                    latitude = :latitude,
                    longitude = :longitude
                WHERE id = :id
            ");

            $stmt->execute([
                "province_id" => $provinceId,
                "name" => $name,
                "address" => $address,
                "phone" => $phone !== "" ? $phone : null,
                "description" => $description !== "" ? $description : null,
                "image" => $image,
                "google_maps_url" => $googleMapsUrl !== "" ? $googleMapsUrl : null,
                "latitude" => $latitude,
                "longitude" => $longitude,
                "id" => $id
            ]);

            syncRestaurantFoods($conn, $id, $foodIds);

            $conn->commit();

            if ($newImage !== null) {
                deleteRestaurantImage($oldRestaurant["image"]);
            }

            response(true, "Cập nhật quán ăn thành công!");

        case "DELETE":

            $data = json_decode(file_get_contents("php://input"), true);

            if (!is_array($data)) {
                response(false, "Dữ liệu gửi lên không hợp lệ!", null, 400);
            }

            $id = filter_var($data["id"] ?? null, FILTER_VALIDATE_INT);

            if (!$id || $id <= 0) {
                response(false, "ID quán ăn không hợp lệ!", null, 400);
            }

            $stmt = $conn->prepare("
                SELECT image FROM restaurants WHERE id = :id
            ");

            $stmt->execute(["id" => $id]);
            $restaurant = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$restaurant) {
                response(false, "Không tìm thấy quán ăn!", null, 404);
            }

            $conn->beginTransaction();

            $deleteRelations = $conn->prepare("
                DELETE FROM food_restaurants
                WHERE restaurant_id = :id
            ");

            $deleteRelations->execute(["id" => $id]);

            $deleteRestaurant = $conn->prepare("
                DELETE FROM restaurants WHERE id = :id
            ");

            $deleteRestaurant->execute(["id" => $id]);

            $conn->commit();

            deleteRestaurantImage($restaurant["image"]);

            response(true, "Xóa quán ăn thành công!");

        default:
            response(false, "Phương thức không được hỗ trợ!", null, 405);
    }

} catch (Throwable $e) {

    if (isset($conn) && $conn->inTransaction()) {
        $conn->rollBack();
    }

    error_log("Restaurant API error: " . $e->getMessage());

    // HIỂN THỊ CHI TIẾT LỖI KHI DEBUG LOCAL
    if ($e instanceof PDOException) {
        response(
            false,
            "Lỗi SQL: " . $e->getMessage(),
            null,
            500
        );
    }

    response(false, $e->getMessage(), null, 500);
}