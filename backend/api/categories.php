<?php

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/cors.php";
require_once __DIR__ . "/../config/database.php";

// Hàm trả kết quả JSON
function response($success, $message = "", $data = null, $statusCode = 200)
{
    http_response_code($statusCode);

    $result = [
        "success" => $success
    ];

    if ($message !== "") {
        $result["message"] = $message;
    }

    if ($data !== null) {
        $result["data"] = $data;
    }

    echo json_encode($result, JSON_UNESCAPED_UNICODE);
    exit;
}

// Hàm tạo slug
function createSlug($name)
{
    $slug = iconv("UTF-8", "ASCII//TRANSLIT//IGNORE", $name);

    if ($slug === false) {
        throw new Exception("Khong the tao slug!");
    }

    $slug = strtolower($slug);
    $slug = preg_replace('/[^a-z0-9]+/', '-', $slug);
    return trim($slug, '-');
}

try {
    $database = new Database();
    $conn = $database->connect();

    $method = $_SERVER["REQUEST_METHOD"];

    switch ($method) {

        // =========================
        // GET: LẤY DANH SÁCH / CHI TIẾT
        // =========================
        case "GET":

            $id = $_GET["id"] ?? null;

            if ($id !== null) {
                $id = filter_var($id, FILTER_VALIDATE_INT);

                if (!$id || $id <= 0) {
                    response(false, "ID danh muc khong hop le!", null, 400);
                }

                $stmt = $conn->prepare("
                    SELECT id, name, slug, description
                    FROM categories
                    WHERE id = :id
                ");

                $stmt->execute(["id" => $id]);
                $category = $stmt->fetch(PDO::FETCH_ASSOC);

                if (!$category) {
                    response(false, "Khong tim thay danh muc!", null, 404);
                }

                response(true, "Lay danh muc thanh cong!", $category);
            }

            $stmt = $conn->query("
                SELECT id, name, slug, description
                FROM categories
                ORDER BY name ASC
            ");

            $categories = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                "success" => true,
                "total" => count($categories),
                "data" => $categories
            ], JSON_UNESCAPED_UNICODE);

            exit;


        // =========================
        // POST: THÊM DANH MỤC
        // =========================
        case "POST":

            $data = json_decode(file_get_contents("php://input"), true);

            if (!is_array($data)) {
                response(false, "Du lieu gui len khong hop le!", null, 400);
            }

            $name = trim($data["name"] ?? "");
            $description = trim($data["description"] ?? "");

            if ($name === "") {
                response(false, "Vui long nhap ten danh muc!", null, 400);
            }

            if (mb_strlen($name, "UTF-8") > 255) {
                response(false, "Ten danh muc khong duoc vuot qua 255 ky tu!", null, 400);
            }

            $slug = createSlug($name);

            if ($slug === "") {
                response(false, "Ten danh muc khong hop le!", null, 400);
            }

            $checkStmt = $conn->prepare("
                SELECT id FROM categories
                WHERE name = :name OR slug = :slug
            ");

            $checkStmt->execute([
                "name" => $name,
                "slug" => $slug
            ]);

            if ($checkStmt->fetch()) {
                response(false, "Danh muc da ton tai!", null, 409);
            }

            $stmt = $conn->prepare("
                INSERT INTO categories (name, slug, description)
                VALUES (:name, :slug, :description)
            ");

            $stmt->execute([
                "name" => $name,
                "slug" => $slug,
                "description" => $description !== "" ? $description : null
            ]);

            $newId = (int) $conn->lastInsertId();

            response(true, "Them danh muc thanh cong!", [
                "id" => $newId,
                "name" => $name,
                "slug" => $slug,
                "description" => $description
            ], 201);


        // =========================
        // PUT: CẬP NHẬT DANH MỤC
        // =========================
        case "PUT":

            $data = json_decode(file_get_contents("php://input"), true);

            if (!is_array($data)) {
                response(false, "Du lieu gui len khong hop le!", null, 400);
            }

            $id = filter_var(
                $data["id"] ?? null,
                FILTER_VALIDATE_INT
            );

            $name = trim($data["name"] ?? "");
            $description = trim($data["description"] ?? "");

            if (!$id || $id <= 0) {
                response(false, "ID danh muc khong hop le!", null, 400);
            }

            if ($name === "") {
                response(false, "Vui long nhap ten danh muc!", null, 400);
            }

            if (mb_strlen($name, "UTF-8") > 255) {
                response(false, "Ten danh muc khong duoc vuot qua 255 ky tu!", null, 400);
            }

            $checkId = $conn->prepare("
                SELECT id FROM categories WHERE id = :id
            ");

            $checkId->execute(["id" => $id]);

            if (!$checkId->fetch()) {
                response(false, "Khong tim thay danh muc!", null, 404);
            }

            $slug = createSlug($name);

            if ($slug === "") {
                response(false, "Ten danh muc khong hop le!", null, 400);
            }

            $duplicateStmt = $conn->prepare("
                SELECT id FROM categories
                WHERE (name = :name OR slug = :slug)
                AND id != :id
            ");

            $duplicateStmt->execute([
                "name" => $name,
                "slug" => $slug,
                "id" => $id
            ]);

            if ($duplicateStmt->fetch()) {
                response(false, "Ten danh muc hoac slug da ton tai!", null, 409);
            }

            $stmt = $conn->prepare("
                UPDATE categories
                SET name = :name,
                    slug = :slug,
                    description = :description
                WHERE id = :id
            ");

            $stmt->execute([
                "name" => $name,
                "slug" => $slug,
                "description" => $description !== "" ? $description : null,
                "id" => $id
            ]);

            response(true, "Cap nhat danh muc thanh cong!", [
                "id" => $id,
                "name" => $name,
                "slug" => $slug,
                "description" => $description
            ]);


        // =========================
        // DELETE: XÓA DANH MỤC
        // =========================
        case "DELETE":

            $data = json_decode(file_get_contents("php://input"), true);

            if (!is_array($data)) {
                response(false, "Du lieu gui len khong hop le!", null, 400);
            }

            $id = filter_var(
                $data["id"] ?? null,
                FILTER_VALIDATE_INT
            );

            if (!$id || $id <= 0) {
                response(false, "ID danh muc khong hop le!", null, 400);
            }

            $checkStmt = $conn->prepare("
                SELECT id FROM categories WHERE id = :id
            ");

            $checkStmt->execute(["id" => $id]);

            if (!$checkStmt->fetch()) {
                response(false, "Khong tim thay danh muc!", null, 404);
            }

            // Kiểm tra danh mục có đang được món ăn sử dụng không
            $foodStmt = $conn->prepare("
                SELECT COUNT(*) FROM foods
                WHERE category_id = :id
            ");

            $foodStmt->execute(["id" => $id]);
            $foodCount = (int) $foodStmt->fetchColumn();

            if ($foodCount > 0) {
                response(
                    false,
                    "Danh muc dang duoc su dung boi " . $foodCount . " mon an. Vui long chuyen cac mon an sang danh muc khac truoc khi xoa!"
                , null, 409);
            }

            $deleteStmt = $conn->prepare("
                DELETE FROM categories WHERE id = :id
            ");

            $deleteStmt->execute(["id" => $id]);

            response(true, "Xoa danh muc thanh cong!");


        default:

            response(false, "Phuong thuc khong duoc ho tro!", null, 405);
    }

} catch (PDOException $e) {

    error_log("Category API error: " . $e->getMessage());

    response(false, "Loi co so du lieu khi xu ly danh muc!", null, 500);

} catch (Exception $e) {

    error_log("Category API error: " . $e->getMessage());

    response(false, $e->getMessage(), null, 500);
}
