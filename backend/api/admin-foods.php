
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

    return trim($slug, '-') ?: 'mon-an';
}

function getUniqueSlug($conn, $name, $id = null)
{
    $base = createSlug($name);
    $slug = $base;
    $number = 1;

    while (true) {
        $sql = "SELECT id FROM foods WHERE slug = :slug";

        if ($id) {
            $sql .= " AND id != :id";
        }

        $stmt = $conn->prepare($sql);
        $params = [":slug" => $slug];

        if ($id) {
            $params[":id"] = $id;
        }

        $stmt->execute($params);

        if (!$stmt->fetch()) {
            return $slug;
        }

        $number++;
        $slug = $base . "-" . $number;
    }
}

function uploadFoodImage()
{
    if (
        !isset($_FILES["image"]) ||
        $_FILES["image"]["error"] === UPLOAD_ERR_NO_FILE
    ) {
        return null;
    }

    $file = $_FILES["image"];

    if ($file["error"] !== UPLOAD_ERR_OK) {
        throw new Exception("Lỗi tải hình ảnh!");
    }

    if ($file["size"] > 5 * 1024 * 1024) {
        throw new Exception("Hình ảnh không được vượt quá 5MB!");
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file["tmp_name"]);

    $allowed = [
        "image/jpeg" => "jpg",
        "image/png" => "png",
        "image/webp" => "webp"
    ];

    if (!isset($allowed[$mime])) {
        throw new Exception("Chỉ chấp nhận JPG, PNG hoặc WEBP!");
    }

    $uploadDir = __DIR__ . "/../uploads/foods/";

    if (!is_dir($uploadDir)) {
        if (!mkdir($uploadDir, 0777, true) && !is_dir($uploadDir)) {
            throw new Exception("Không thể tạo thư mục lưu ảnh!");
        }
    }

    $imageName = uniqid("food_", true) . "." . $allowed[$mime];

    if (!move_uploaded_file($file["tmp_name"], $uploadDir . $imageName)) {
        throw new Exception("Không thể lưu hình ảnh!");
    }

    return $imageName;
}

function deleteFoodImage($image)
{
    if (empty($image)) {
        return;
    }

    $imagePath = __DIR__ . "/../uploads/foods/" . basename($image);

    if (is_file($imagePath)) {
        unlink($imagePath);
    }
}

function validatePrices($min, $max)
{
    if ($min !== null && $min < 0) {
        throw new Exception("Giá thấp nhất không hợp lệ!");
    }

    if ($max !== null && $max < 0) {
        throw new Exception("Giá cao nhất không hợp lệ!");
    }

    if ($min !== null && $max !== null && $min > $max) {
        throw new Exception("Giá thấp nhất không được lớn hơn giá cao nhất!");
    }
}

function nullableNumber($value)
{
    return $value === null || $value === "" ? null : (float)$value;
}

try {
    $database = new Database();
    $conn = $database->connect();

    $method = $_SERVER["REQUEST_METHOD"];

    if ($method === "POST" && ($_POST["_method"] ?? "") === "PUT") {
        $method = "PUT";
    }

    switch ($method) {

        case "GET":

            $sql = "
                SELECT
                    f.*,
                    p.name AS province_name,
                    c.name AS category_name
                FROM foods f
                LEFT JOIN provinces p ON f.province_id = p.id
                LEFT JOIN categories c ON f.category_id = c.id
                ORDER BY f.id DESC
            ";

            $stmt = $conn->prepare($sql);
            $stmt->execute();

            response(true, "Lấy danh sách món ăn thành công!", 
                $stmt->fetchAll(PDO::FETCH_ASSOC));

        case "POST":

            $name = trim($_POST["name"] ?? "");

            if ($name === "") {
                response(false, "Vui lòng nhập tên món ăn!", null, 400);
            }

            $provinceId = !empty($_POST["province_id"])
                ? (int)$_POST["province_id"] : null;

            $categoryId = !empty($_POST["category_id"])
                ? (int)$_POST["category_id"] : null;

            $description = trim($_POST["description"] ?? "");
            $ingredients = trim($_POST["ingredients"] ?? "");

            $priceMin = nullableNumber($_POST["price_min"] ?? null);
            $priceMax = nullableNumber($_POST["price_max"] ?? null);

            validatePrices($priceMin, $priceMax);

            $image = uploadFoodImage();

            try {
                $slug = getUniqueSlug($conn, $name);

                $stmt = $conn->prepare("
                    INSERT INTO foods (
                        province_id, category_id, name, slug,
                        description, ingredients, image,
                        price_min, price_max, status
                    ) VALUES (
                        :province_id, :category_id, :name, :slug,
                        :description, :ingredients, :image,
                        :price_min, :price_max, 'published'
                    )
                ");

                $stmt->execute([
                    ":province_id" => $provinceId,
                    ":category_id" => $categoryId,
                    ":name" => $name,
                    ":slug" => $slug,
                    ":description" => $description,
                    ":ingredients" => $ingredients,
                    ":image" => $image,
                    ":price_min" => $priceMin,
                    ":price_max" => $priceMax
                ]);

            } catch (Throwable $e) {
                deleteFoodImage($image);
                throw $e;
            }

            response(true, "Thêm món ăn thành công!", [
                "id" => (int)$conn->lastInsertId()
            ], 201);

        case "PUT":

            $id = (int)($_POST["id"] ?? 0);
            $name = trim($_POST["name"] ?? "");

            if ($id <= 0) {
                response(false, "ID món ăn không hợp lệ!", null, 400);
            }

            if ($name === "") {
                response(false, "Vui lòng nhập tên món ăn!", null, 400);
            }

            $check = $conn->prepare("
                SELECT id, image FROM foods WHERE id = :id LIMIT 1
            ");
            $check->execute([":id" => $id]);
            $oldFood = $check->fetch(PDO::FETCH_ASSOC);

            if (!$oldFood) {
                response(false, "Không tìm thấy món ăn!", null, 404);
            }

            $provinceId = !empty($_POST["province_id"])
                ? (int)$_POST["province_id"] : null;

            $categoryId = !empty($_POST["category_id"])
                ? (int)$_POST["category_id"] : null;

            $description = trim($_POST["description"] ?? "");
            $ingredients = trim($_POST["ingredients"] ?? "");

            $priceMin = nullableNumber($_POST["price_min"] ?? null);
            $priceMax = nullableNumber($_POST["price_max"] ?? null);

            validatePrices($priceMin, $priceMax);

            $newImage = uploadFoodImage();
            $image = $newImage ?: $oldFood["image"];

            try {
                $slug = getUniqueSlug($conn, $name, $id);

                $stmt = $conn->prepare("
                    UPDATE foods SET
                        province_id = :province_id,
                        category_id = :category_id,
                        name = :name,
                        slug = :slug,
                        description = :description,
                        ingredients = :ingredients,
                        image = :image,
                        price_min = :price_min,
                        price_max = :price_max
                    WHERE id = :id
                ");

                $stmt->execute([
                    ":province_id" => $provinceId,
                    ":category_id" => $categoryId,
                    ":name" => $name,
                    ":slug" => $slug,
                    ":description" => $description,
                    ":ingredients" => $ingredients,
                    ":image" => $image,
                    ":price_min" => $priceMin,
                    ":price_max" => $priceMax,
                    ":id" => $id
                ]);

            } catch (Throwable $e) {
                deleteFoodImage($newImage);
                throw $e;
            }

            if ($newImage && $oldFood["image"]) {
                deleteFoodImage($oldFood["image"]);
            }

            response(true, "Cập nhật món ăn thành công!", ["id" => $id]);

        case "DELETE":

            $data = json_decode(file_get_contents("php://input"), true);
            $id = (int)($data["id"] ?? 0);

            if ($id <= 0) {
                response(false, "ID món ăn không hợp lệ!", null, 400);
            }

            $check = $conn->prepare("
                SELECT id, image FROM foods WHERE id = :id LIMIT 1
            ");
            $check->execute([":id" => $id]);
            $food = $check->fetch(PDO::FETCH_ASSOC);

            if (!$food) {
                response(false, "Không tìm thấy món ăn!", null, 404);
            }

            $stmt = $conn->prepare("DELETE FROM foods WHERE id = :id");
            $stmt->execute([":id" => $id]);

            deleteFoodImage($food["image"]);

            response(true, "Xóa món ăn thành công!");

        default:
            response(false, "Phương thức không được hỗ trợ!", null, 405);
    }

} catch (Throwable $e) {
    error_log("Admin foods API error: " . $e->getMessage());

    response(false, $e->getMessage(), null, 500);
}
