<?php

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/cors.php";
require_once __DIR__ . "/../config/database.php";

try {
    $database = new Database();
    $conn = $database->connect();

    $region = $_GET["region"] ?? "";
    $provinceId = $_GET["province_id"] ?? "";
    $categoryId = $_GET["category_id"] ?? "";
    $search = trim($_GET["search"] ?? "");
    $foodId = $_GET["food_id"] ?? "";

    // Chỉ bật khi lấy danh sách Top đề cử
    $top = ($_GET["top"] ?? "") === "1";

    $sql = "
        SELECT
            f.id,
            f.province_id,
            f.category_id,
            f.name,
            f.slug,
            f.description,
            f.ingredients,
            f.image,
            f.price_min,
            f.price_max,
            f.status,
            f.created_at,
            f.updated_at,

            p.name AS province_name,
            p.slug AS province_slug,
            p.region,
            p.latitude AS province_latitude,
            p.longitude AS province_longitude,

            c.name AS category_name,

            COALESCE(rv.review_count, 0) AS review_count,
            COALESCE(rv.average_rating, 0) AS rating_avg,
            COALESCE(rv.restaurant_count, 0) AS restaurant_count,

            COALESCE(rv.average_rating, 0) AS rating_score

        FROM foods f

        LEFT JOIN provinces p
            ON f.province_id = p.id

        LEFT JOIN categories c
            ON f.category_id = c.id

LEFT JOIN (
    SELECT
        fr.food_id,

        COUNT(DISTINCT fr.restaurant_id) AS restaurant_count,

        COUNT(DISTINCT rv.id) AS review_count,

        ROUND(AVG(rv.food_rating), 2) AS average_rating

    FROM food_restaurants fr

    LEFT JOIN (
        SELECT
            id,
            restaurant_id,
            food_rating
        FROM reviews
        WHERE restaurant_id IS NOT NULL
    ) rv
        ON rv.restaurant_id = fr.restaurant_id

    GROUP BY fr.food_id
) rv
    ON f.id = rv.food_id
        WHERE f.status = 'published'
    ";

    $params = [];

    // Lọc theo miền
    if ($region !== "") {
        $sql .= " AND p.region = :region";
        $params[":region"] = $region;
    }

    // Lọc theo tỉnh
    if ($provinceId !== "" && ctype_digit((string) $provinceId)) {
        $sql .= " AND f.province_id = :province_id";
        $params[":province_id"] = (int) $provinceId;
    }

    // Lọc theo danh mục
    if ($categoryId !== "" && ctype_digit((string) $categoryId)) {
        $sql .= " AND f.category_id = :category_id";
        $params[":category_id"] = (int) $categoryId;
    }

    // Lọc theo món ăn
    if ($foodId !== "" && ctype_digit((string) $foodId)) {
        $sql .= " AND f.id = :food_id";
        $params[":food_id"] = (int) $foodId;
    }

    // Tìm kiếm
    if ($search !== "") {
        $sql .= "
            AND (
                f.name LIKE :search_name
                OR f.description LIKE :search_description
                OR p.name LIKE :search_province
            )
        ";

        $keyword = "%" . $search . "%";

        $params[":search_name"] = $keyword;
        $params[":search_description"] = $keyword;
        $params[":search_province"] = $keyword;
    }

    // Sắp xếp Top đề cử
    if ($top) {
        $sql .= "
            ORDER BY
                CASE
                    WHEN COALESCE(rv.review_count, 0) > 0 THEN 1
                    ELSE 0
                END DESC,

                CASE
                    WHEN COALESCE(rv.review_count, 0) > 0
                    THEN rv.average_rating
                    ELSE 0
                END DESC,

                rv.review_count DESC,

                rv.restaurant_count DESC,

                f.created_at DESC
        ";
    } else {
        // Giữ nguyên cách sắp xếp cũ cho các trang khác
        $sql .= " ORDER BY f.created_at DESC";
    }

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);

    $foods = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Ép kiểu dữ liệu số
    foreach ($foods as &$food) {
        $food["id"] = (int) $food["id"];
        $food["review_count"] = (int) $food["review_count"];
        $food["restaurant_count"] = (int) $food["restaurant_count"];

        $food["rating_avg"] = round(
            (float) $food["rating_avg"],
            1
        );

        $food["rating_score"] = round(
            (float) $food["rating_score"],
            2
        );

        $food["has_rating"] = $food["review_count"] > 0;
    }

    unset($food);

    // Lấy danh sách nhà hàng của các món ăn
    if (!empty($foods)) {
        $foodIds = array_column($foods, "id");
        $placeholders = implode(",", array_fill(0, count($foodIds), "?"));

        $restaurantSql = "
            SELECT
                fr.food_id,
                fr.price AS food_price,

                r.id AS restaurant_id,
                r.province_id AS restaurant_province_id,
                r.name AS restaurant_name,
                r.address,
                r.phone,
                r.description AS restaurant_description,
                r.image AS restaurant_image,
                r.google_maps_url,
                r.latitude,
                r.longitude

            FROM food_restaurants fr

            INNER JOIN restaurants r
                ON fr.restaurant_id = r.id

            WHERE fr.food_id IN ($placeholders)
        ";

        $restaurantStmt = $conn->prepare($restaurantSql);
        $restaurantStmt->execute($foodIds);

        $restaurantRows = $restaurantStmt->fetchAll(PDO::FETCH_ASSOC);

        $restaurantsByFood = [];

        foreach ($restaurantRows as $restaurant) {
            $foodKey = $restaurant["food_id"];

            $restaurantsByFood[$foodKey][] = [
                "id" => (int) $restaurant["restaurant_id"],
                "province_id" => $restaurant["restaurant_province_id"],
                "name" => $restaurant["restaurant_name"],
                "address" => $restaurant["address"],
                "phone" => $restaurant["phone"],
                "description" => $restaurant["restaurant_description"],
                "image" => $restaurant["restaurant_image"],
                "google_maps_url" => $restaurant["google_maps_url"],
                "latitude" => $restaurant["latitude"],
                "longitude" => $restaurant["longitude"],
                "price" => $restaurant["food_price"]
            ];
        }

        foreach ($foods as &$food) {
            $food["restaurants"] =
                $restaurantsByFood[$food["id"]] ?? [];
        }

        unset($food);
    }

    echo json_encode([
        "success" => true,
        "message" => "Lấy danh sách món ăn thành công!",
        "total" => count($foods),
        "data" => $foods
    ], JSON_UNESCAPED_UNICODE);

} catch (Exception $e) {
    error_log($e->getMessage());

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Không thể tải danh sách món ăn"
    ], JSON_UNESCAPED_UNICODE);
}
