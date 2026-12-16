
<?php

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/cors.php";

/* =========================================================
   RESPONSE
========================================================= */

function responseJson($success, $message, $data = null, $status = 200)
{
    http_response_code($status);

    echo json_encode([
        "success" => $success,
        "message" => $message,
        "data" => $data
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    responseJson(false, "Phương thức không được hỗ trợ.", null, 405);
}

/* =========================================================
   LOG
========================================================= */

function aiLog($title, $content = "")
{
    error_log(
        "[FOODTRIP AI] " . $title . " | " .
        (is_string($content)
            ? $content
            : json_encode($content, JSON_UNESCAPED_UNICODE))
    );
}

/* =========================================================
   ENV
========================================================= */

function loadEnvFile($path)
{
    if (!file_exists($path)) {
        throw new Exception("Không tìm thấy file cấu hình .env.");
    }

    foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        $line = trim($line);

        if (
            $line === "" ||
            strpos($line, "#") === 0 ||
            strpos($line, "=") === false
        ) {
            continue;
        }

        [$name, $value] = explode("=", $line, 2);

        $name = trim($name);
        $value = trim(trim($value), "\"'");

        if ($name !== "") {
            $_ENV[$name] = $value;
        }
    }
}

/* =========================================================
   GEMINI API
========================================================= */

function callGemini($apiKey, $model, $prompt)
{
    $payload = json_encode([
        "model" => $model,
        "input" => $prompt
    ], JSON_UNESCAPED_UNICODE);

    if ($payload === false) {
        throw new Exception("Không thể tạo dữ liệu gửi Gemini.");
    }

    $url = "https://generativelanguage.googleapis.com/v1beta/interactions";

    $retryableCodes = [429, 500, 502, 503, 504];

    for ($attempt = 1; $attempt <= 3; $attempt++) {

        $ch = curl_init($url);

        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => [
                "Content-Type: application/json",
                "x-goog-api-key: " . $apiKey
            ],
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_CONNECTTIMEOUT => 20,
            CURLOPT_TIMEOUT => 120,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2
        ]);

        $raw = curl_exec($ch);
        $curlError = curl_error($ch);
        $curlErrno = curl_errno($ch);
        $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);

        curl_close($ch);

        if ($raw === false) {

            aiLog(
                "CURL ERROR",
                "Attempt={$attempt}; errno={$curlErrno}; error={$curlError}"
            );

            if ($attempt < 3) {
                sleep($attempt);
                continue;
            }

            throw new Exception(
                "Không thể kết nối Gemini. CURL {$curlErrno}: {$curlError}"
            );
        }

        $data = json_decode($raw, true);

        if ($httpCode < 200 || $httpCode >= 300) {

            $errorMessage = $data["error"]["message"] ?? $raw;
            $errorStatus = $data["error"]["status"] ?? "";

            aiLog(
                "GEMINI HTTP ERROR",
                "HTTP={$httpCode}; STATUS={$errorStatus}; MESSAGE={$errorMessage}; ATTEMPT={$attempt}"
            );

            if (in_array($httpCode, $retryableCodes, true)) {

                if ($attempt < 3) {
                    sleep($attempt);
                    continue;
                }

                throw new Exception(
                    "Gemini đang tạm thời quá tải. HTTP {$httpCode}: {$errorMessage}"
                );
            }

            if ($httpCode === 400) {
                throw new Exception(
                    "Gemini từ chối dữ liệu gửi lên. HTTP 400: {$errorMessage}"
                );
            }

            if ($httpCode === 401 || $httpCode === 403) {
                throw new Exception(
                    "Gemini không cho phép truy cập API. HTTP {$httpCode}: {$errorMessage}"
                );
            }

            if ($httpCode === 404) {
                throw new Exception(
                    "Không tìm thấy model hoặc endpoint Gemini. HTTP 404: {$errorMessage}"
                );
            }

            throw new Exception(
                "Gemini API trả về HTTP {$httpCode}: {$errorMessage}"
            );
        }

        if (!is_array($data)) {
            aiLog("INVALID JSON RESPONSE", $raw);
            throw new Exception("Gemini trả về dữ liệu JSON không hợp lệ.");
        }

        $answer = trim((string)($data["output_text"] ?? ""));

        if ($answer === "") {

            foreach (($data["steps"] ?? []) as $step) {

                if (($step["type"] ?? "") !== "model_output") {
                    continue;
                }

                foreach (($step["content"] ?? []) as $content) {

                    if (($content["type"] ?? "") !== "text") {
                        continue;
                    }

                    $contentText = trim((string)($content["text"] ?? ""));

                    if ($contentText !== "") {
                        $answer .= ($answer !== "" ? "\n" : "") . $contentText;
                    }
                }
            }
        }

        $answer = trim($answer);

        if ($answer === "") {
            aiLog("EMPTY GEMINI ANSWER", $raw);
            throw new Exception("Gemini không trả về nội dung.");
        }

        return $answer;
    }

    throw new Exception("Gemini hiện chưa thể xử lý yêu cầu.");
}

/* =========================================================
   JSON PARSER
========================================================= */

function extractJson($text)
{
    $text = trim($text);

    $text = preg_replace('/^```json\s*/i', '', $text);
    $text = preg_replace('/^```\s*/', '', $text);
    $text = preg_replace('/\s*```$/', '', $text);

    $data = json_decode($text, true);

    if (is_array($data)) {
        return $data;
    }

    $start = strpos($text, "{");
    $end = strrpos($text, "}");

    if (
        $start !== false &&
        $end !== false &&
        $end > $start
    ) {
        $data = json_decode(
            substr($text, $start, $end - $start + 1),
            true
        );

        if (is_array($data)) {
            return $data;
        }
    }

    aiLog("JSON PARSE ERROR", $text);

    throw new Exception("Gemini trả về dữ liệu phân tích không hợp lệ.");
}

/* =========================================================
   CONVERSATION
========================================================= */

function getConversationMessages($input, $question)
{
    $messages = [];

    if (
        isset($input["conversation"]) &&
        is_array($input["conversation"])
    ) {
        foreach (array_slice($input["conversation"], -30) as $item) {

            $role = ($item["role"] ?? "") === "assistant"
                ? "assistant"
                : "user";

            $content = trim((string)($item["content"] ?? ""));

            if ($content === "") {
                continue;
            }

            $messages[] = [
                "role" => $role,
                "content" => mb_substr($content, 0, 2000, "UTF-8")
            ];
        }
    }

    $last = end($messages);

    if (
        !$last ||
        $last["role"] !== "user" ||
        $last["content"] !== $question
    ) {
        $messages[] = [
            "role" => "user",
            "content" => $question
        ];
    }

    return $messages;
}

function formatConversation($messages)
{
    $result = "";

    foreach ($messages as $message) {

        $role = $message["role"] === "assistant"
            ? "FoodTrip AI"
            : "Khách hàng";

        $result .= $role . ": " . $message["content"] . "\n";
    }

    return $result;
}

function formatUserConversation($messages)
{
    $result = "";

    foreach ($messages as $message) {

        if ($message["role"] !== "user") {
            continue;
        }

        $result .= "Khách hàng: " . $message["content"] . "\n";
    }

    return $result;
}

/* =========================================================
   TEXT UTILITIES
========================================================= */

function normalizeText($text)
{
    $text = mb_strtolower(trim((string)$text), "UTF-8");

    return preg_replace('/\s+/u', ' ', $text);
}

function cleanNullableText($value)
{
    if (!is_string($value)) {
        return null;
    }

    $value = trim($value);

    if ($value === "" || strtolower($value) === "null") {
        return null;
    }

    return $value;
}

function cleanPrice($value)
{
    if (
        $value === null ||
        $value === "" ||
        !is_numeric($value)
    ) {
        return null;
    }

    return max(0, (int)$value);
}

/* =========================================================
   ANALYZE CUSTOMER REQUEST
========================================================= */

function analyzeCustomerRequest($apiKey, $model, $messages)
{
    $history = formatConversation($messages);
    $userHistory = formatUserConversation($messages);

    $prompt = <<<PROMPT
Bạn là bộ phân tích ngôn ngữ tự nhiên cho hệ thống FoodTrip.

HỘI THOẠI:
{$history}

CHỈ CÁC TIN NHẮN CỦA KHÁCH:
{$userHistory}

Trả về JSON đúng cấu trúc:

{
    "intent": "general",
    "search_active": false,
    "search_type": "food",
    "food_name": null,
    "food_keyword": null,
    "location_name": null,
    "province_name": null,
    "district_name": null,
    "restaurant_name": null,
    "min_price": null,
    "max_price": null,
    "city_wide": false,
    "needs_clarification": false,
    "clarification_reason": ""
}

QUY TẮC:

1. intent = general nếu khách chỉ chào hỏi, trò chuyện, nói thèm món ăn,
   hỏi kiến thức ẩm thực, nguyên liệu hoặc cách nấu.

2. intent = foodtrip nếu khách muốn tìm quán ăn, nhà hàng, địa chỉ,
   giá bán hoặc đang tiếp tục thay đổi điều kiện tìm kiếm trước đó.

3. Không coi việc nhắc tên món ăn đơn thuần là yêu cầu tìm quán.

4. Chỉ dựa vào tin nhắn của khách để xác định ý định tìm kiếm.
   Không dùng câu hỏi của AI để tự tạo ý định tìm kiếm.

5. Nếu khách đang tìm quán và nói thêm địa điểm, món ăn hoặc giá,
   hãy cập nhật điều kiện mới và giữ các điều kiện cũ chưa bị thay đổi.

6. Nếu khách nói Hòa Khánh thì xác định:
   province_name = Đà Nẵng
   district_name = Hòa Khánh

7. Chỉ chuẩn hóa địa danh theo thông tin khách cung cấp.
   Không tự tạo địa điểm hoặc tự suy luận tỉnh/thành không được nhắc đến.

8. FoodTrip chỉ tìm kiếm trong dữ liệu nội bộ.
   Nếu địa điểm chưa có trong MySQL, vẫn giữ tên địa điểm
   để hệ thống thông báo chưa có dữ liệu.
   Tuyệt đối không đề xuất tìm Internet hoặc Google.

9. search_type:
   - food: tìm quán bán món cụ thể.
   - restaurant: tìm nhà hàng/quán ăn.
   - location: tìm địa điểm ăn uống nói chung.

10. Giá:
   - "tầm 25k", "khoảng 25k": 20000 đến 30000.
   - "đúng 25k": 25000 đến 25000.
   - "giá 30k": 30000 đến 30000.
   - "dưới 50k": max_price = 50000.
   - "trên 100k": min_price = 100000.
   - "từ 30k đến 70k": 30000 đến 70000.
   - Không tự đặt giá khi khách không nhắc đến.

11. Nếu khách nói "quanh Đà Nẵng", "toàn Đà Nẵng":
   province_name = Đà Nẵng
   city_wide = true
   district_name = null

12. Nếu khách muốn tìm quán nhưng chưa nói địa điểm:
   needs_clarification = true.
   clarification_reason phải nêu thông tin còn thiếu.

13. Nếu khách tìm quán món ăn nhưng chưa nói món:
   có thể hỏi món ăn.
   Không hỏi lại thông tin đã có.

14. Nếu khách chỉ muốn tìm nhà hàng chung thì không bắt buộc có tên món.

15. Không tự tạo tên món hoặc tên nhà hàng khi khách chưa cung cấp.

16. Chỉ trả về JSON hợp lệ. Không markdown, không giải thích.
PROMPT;

    return extractJson(
        callGemini($apiKey, $model, $prompt)
    );
}

/* =========================================================
   GENERAL CHAT
========================================================= */

function generateGeneralAnswer($apiKey, $model, $messages)
{
    $history = formatConversation($messages);

    $prompt = <<<PROMPT
Bạn là FoodTrip AI, người bạn trò chuyện thân thiện về ẩm thực Việt Nam.

LỊCH SỬ:
{$history}

Hãy trả lời tin nhắn mới nhất.

YÊU CẦU:

- Trò chuyện tự nhiên, thân thiện.
- Hiểu đúng ngữ cảnh.
- Nếu khách nói thèm món ăn, hãy trò chuyện về món đó.
- Không tự hỏi địa điểm để tìm quán.
- Không tự chuyển cuộc trò chuyện thành tìm kiếm.
- Không bịa tên quán, địa chỉ, giá hoặc đánh giá.
- Nếu khách hỏi thông tin cụ thể về nhà hàng FoodTrip,
  hãy hướng dẫn khách sử dụng chức năng tìm kiếm địa điểm.
- Không nhắc đến API, database hoặc quy trình nội bộ.
- Trả lời bằng tiếng Việt.
PROMPT;

    return callGemini($apiKey, $model, $prompt);
}

/* =========================================================
   DATABASE - PROVINCES
========================================================= */

function getProvinceList($conn)
{
    $stmt = $conn->query("
        SELECT id, name
        FROM provinces
        ORDER BY name ASC
    ");

    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

function matchProvince($provinces, $provinceName)
{
    $target = normalizeText($provinceName);

    if ($target === "") {
        return null;
    }

    foreach ($provinces as $province) {

        $name = normalizeText($province["name"]);

        if ($name === $target) {
            return $province;
        }

        if (
            mb_strpos($name, $target) !== false ||
            mb_strpos($target, $name) !== false
        ) {
            return $province;
        }
    }

    return null;
}

/* =========================================================
   DATABASE - FIND FOOD
   BỔ SUNG SLUG VÀ IMAGE
========================================================= */

function findFoodInDatabase($conn, $foodName, $foodKeyword = null)
{
    $keyword = trim((string)($foodName ?: $foodKeyword));

    if ($keyword === "") {
        return [
            "status" => "empty",
            "food" => null,
            "matches" => []
        ];
    }

    /*
     * TÌM CHÍNH XÁC
     */

    $stmt = $conn->prepare("
        SELECT
            id,
            name,
            slug,
            image,
            description,
            price_min,
            price_max
        FROM foods
        WHERE status = 'published'
          AND name = :name
        LIMIT 2
    ");

    $stmt->execute([
        ":name" => $keyword
    ]);

    $matches = $stmt->fetchAll(PDO::FETCH_ASSOC);

    if (count($matches) === 1) {
        return [
            "status" => "matched",
            "food" => $matches[0],
            "matches" => $matches
        ];
    }

    /*
     * TÌM GẦN ĐÚNG
     */

    $stmt = $conn->prepare("
        SELECT
            id,
            name,
            slug,
            image,
            description,
            price_min,
            price_max
        FROM foods
        WHERE status = 'published'
          AND name LIKE :keyword
        ORDER BY CHAR_LENGTH(name) ASC
        LIMIT 10
    ");

    $stmt->execute([
        ":keyword" => "%" . $keyword . "%"
    ]);

    $matches = $stmt->fetchAll(PDO::FETCH_ASSOC);

    if (count($matches) === 1) {
        return [
            "status" => "matched",
            "food" => $matches[0],
            "matches" => $matches
        ];
    }

    if (count($matches) > 1) {
        return [
            "status" => "ambiguous",
            "food" => null,
            "matches" => $matches
        ];
    }

    /*
     * TÌM THEO TỪ KHÓA
     */

    $words = preg_split('/\s+/u', $keyword);

    $words = array_values(array_filter(
        $words,
        function ($word) {
            return mb_strlen($word, "UTF-8") >= 2;
        }
    ));

    if (count($words) > 1) {

        $conditions = [];
        $params = [];

        foreach ($words as $index => $word) {

            $placeholder = ":word_" . $index;

            $conditions[] = "name LIKE {$placeholder}";

            $params[$placeholder] = "%" . $word . "%";
        }

        $sql = "
            SELECT
                id,
                name,
                slug,
                image,
                description,
                price_min,
                price_max
            FROM foods
            WHERE status = 'published'
              AND " . implode(" AND ", $conditions) . "
            ORDER BY CHAR_LENGTH(name) ASC
            LIMIT 10
        ";

        $stmt = $conn->prepare($sql);
        $stmt->execute($params);

        $matches = $stmt->fetchAll(PDO::FETCH_ASSOC);

        if (count($matches) === 1) {
            return [
                "status" => "matched",
                "food" => $matches[0],
                "matches" => $matches
            ];
        }

        if (count($matches) > 1) {
            return [
                "status" => "ambiguous",
                "food" => null,
                "matches" => $matches
            ];
        }
    }

    return [
        "status" => "not_found",
        "food" => null,
        "matches" => []
    ];
}

/* =========================================================
   DATABASE - SEARCH FOOD RESTAURANTS
   BỔ SUNG FOOD SLUG VÀ FOOD IMAGE
========================================================= */

function searchFoodRestaurants(
    $conn,
    $analysis,
    $province,
    $matchedFood = null,
    $applyPrice = true
) {

    $sql = "
        SELECT DISTINCT

            r.id AS restaurant_id,
            r.name AS restaurant_name,
            r.address,
            r.phone,
            r.image,
            r.google_maps_url,

            p.name AS province_name,

            f.id AS food_id,
            f.name AS food_name,
            f.slug AS food_slug,
            f.image AS food_image,

            fr.price AS restaurant_price

        FROM food_restaurants fr

        INNER JOIN restaurants r
            ON r.id = fr.restaurant_id

        INNER JOIN foods f
            ON f.id = fr.food_id

        LEFT JOIN provinces p
            ON p.id = r.province_id

        WHERE f.status = 'published'
    ";

    $params = [];

    if ($province) {
        $sql .= " AND r.province_id = :province_id";
        $params[":province_id"] = (int)$province["id"];
    }

    if ($matchedFood) {

        $sql .= " AND f.id = :food_id";
        $params[":food_id"] = (int)$matchedFood["id"];

    } else {

        $keyword = trim((string)($analysis["food_keyword"] ?? ""));

        if ($keyword === "") {
            $keyword = trim((string)($analysis["food_name"] ?? ""));
        }

        if ($keyword !== "") {
            $sql .= " AND f.name LIKE :food_keyword";
            $params[":food_keyword"] = "%" . $keyword . "%";
        }
    }

    $district = trim((string)($analysis["district_name"] ?? ""));

    if ($district !== "" && empty($analysis["city_wide"])) {
        $sql .= " AND r.address LIKE :district";
        $params[":district"] = "%" . $district . "%";
    }

    $restaurantName = trim((string)($analysis["restaurant_name"] ?? ""));

    if ($restaurantName !== "") {
        $sql .= " AND r.name LIKE :restaurant_name";
        $params[":restaurant_name"] = "%" . $restaurantName . "%";
    }

    if ($applyPrice) {

        $minPrice = cleanPrice($analysis["min_price"] ?? null);
        $maxPrice = cleanPrice($analysis["max_price"] ?? null);

        if ($minPrice !== null) {
            $sql .= " AND fr.price >= :min_price";
            $params[":min_price"] = $minPrice;
        }

        if ($maxPrice !== null) {
            $sql .= " AND fr.price <= :max_price";
            $params[":max_price"] = $maxPrice;
        }
    }

    $sql .= "
        ORDER BY r.name ASC
        LIMIT 30
    ";

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);

    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

/* =========================================================
   DATABASE - SEARCH GENERAL RESTAURANTS
========================================================= */

function searchGeneralRestaurants($conn, $analysis, $province)
{
    $sql = "
        SELECT

            r.id AS restaurant_id,
            r.name AS restaurant_name,
            r.address,
            r.phone,
            r.image,
            r.google_maps_url,

            p.name AS province_name,

            NULL AS food_id,
            NULL AS food_name,
            NULL AS food_slug,
            NULL AS food_image,
            NULL AS restaurant_price

        FROM restaurants r

        LEFT JOIN provinces p
            ON p.id = r.province_id

        WHERE 1 = 1
    ";

    $params = [];

    if ($province) {
        $sql .= " AND r.province_id = :province_id";
        $params[":province_id"] = (int)$province["id"];
    }

    $district = trim((string)($analysis["district_name"] ?? ""));

    if ($district !== "" && empty($analysis["city_wide"])) {
        $sql .= " AND r.address LIKE :district";
        $params[":district"] = "%" . $district . "%";
    }

    $restaurantName = trim((string)($analysis["restaurant_name"] ?? ""));

    if ($restaurantName !== "") {
        $sql .= " AND r.name LIKE :restaurant_name";
        $params[":restaurant_name"] = "%" . $restaurantName . "%";
    }

    $sql .= "
        ORDER BY r.name ASC
        LIMIT 30
    ";

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);

    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

/* =========================================================
   DATABASE - COUNT
========================================================= */

function getFoodRestaurantCount(
    $conn,
    $foodId,
    $province,
    $analysis = []
) {

    $sql = "
        SELECT COUNT(DISTINCT r.id)

        FROM food_restaurants fr

        INNER JOIN restaurants r
            ON r.id = fr.restaurant_id

        WHERE fr.food_id = :food_id
    ";

    $params = [
        ":food_id" => (int)$foodId
    ];

    if ($province) {
        $sql .= " AND r.province_id = :province_id";
        $params[":province_id"] = (int)$province["id"];
    }

    $district = trim((string)($analysis["district_name"] ?? ""));

    if ($district !== "" && empty($analysis["city_wide"])) {
        $sql .= " AND r.address LIKE :district";
        $params[":district"] = "%" . $district . "%";
    }

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);

    return (int)$stmt->fetchColumn();
}

/* =========================================================
   BUILD RESULT CARDS
   DỮ LIỆU THẺ LẤY TỪ DATABASE
========================================================= */

function buildResultCards($matchedFood, $restaurants)
{
    $cards = [];

    /*
     * THẺ MÓN ĂN
     */

    if ($matchedFood) {

        $slug = trim((string)($matchedFood["slug"] ?? ""));

        $cards[] = [
            "type" => "food",
            "id" => (int)$matchedFood["id"],
            "name" => $matchedFood["name"],
            "slug" => $slug,
            "image" => $matchedFood["image"] ?? null,
            "description" => $matchedFood["description"] ?? "",
            "url" => $slug !== ""
                ? "/mon-an/" . rawurlencode($slug)
                : null
        ];
    }

    /*
     * THẺ NHÀ HÀNG
     */

    foreach ($restaurants as $restaurant) {

        $restaurantId = (int)$restaurant["restaurant_id"];

        $cards[] = [
            "type" => "restaurant",
            "id" => $restaurantId,
            "name" => $restaurant["restaurant_name"],
            "image" => $restaurant["image"] ?? null,
            "address" => $restaurant["address"] ?? "",
            "phone" => $restaurant["phone"] ?? null,
            "province" => $restaurant["province_name"] ?? "",
            "food_name" => $restaurant["food_name"] ?? null,
            "food_slug" => $restaurant["food_slug"] ?? null,
            "food_image" => $restaurant["food_image"] ?? null,
            "food_price" => $restaurant["restaurant_price"] ?? null,
            "google_maps_url" => $restaurant["google_maps_url"] ?? null,
            "url" => "/nha-hang/" . $restaurantId
        ];
    }

    return $cards;
}

/* =========================================================
   CLARIFICATION
========================================================= */

function generateClarification(
    $apiKey,
    $model,
    $messages,
    $reason
) {

    $history = formatConversation($messages);

    $prompt = <<<PROMPT
Bạn là FoodTrip AI.

LỊCH SỬ:
{$history}

THÔNG TIN CẦN LÀM RÕ:
{$reason}

Hãy hỏi khách đúng một câu ngắn gọn, tự nhiên.

Không hỏi lại thông tin khách đã cung cấp.
Không tự suy đoán.
Không hỏi lan man.
Không tự thêm thông tin địa điểm, món ăn hoặc nhà hàng.
Trả lời bằng tiếng Việt.
PROMPT;

    return callGemini($apiKey, $model, $prompt);
}

/* =========================================================
   FINAL ANSWER - MYSQL ONLY
========================================================= */

function generateDatabaseAnswer(
    $apiKey,
    $model,
    $messages,
    $databaseData,
    $searchInfo
) {

    $history = formatConversation($messages);

    $databaseJson = json_encode(
        $databaseData,
        JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT
    );

    $searchJson = json_encode(
        $searchInfo,
        JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT
    );

    $prompt = <<<PROMPT
Bạn là FoodTrip AI, trợ lý khám phá ẩm thực của website FoodTrip.

LỊCH SỬ HỘI THOẠI:
{$history}

ĐIỀU KIỆN TÌM KIẾM:
{$searchJson}

DỮ LIỆU ĐƯỢC PHÉP SỬ DỤNG:
{$databaseJson}

NGUYÊN TẮC BẮT BUỘC:

1. Chỉ sử dụng thông tin xuất hiện trong DỮ LIỆU ĐƯỢC PHÉP SỬ DỤNG.

2. Không sử dụng kiến thức bên ngoài để bổ sung tên quán,
   địa chỉ, giá, số điện thoại, món ăn hoặc đánh giá.

3. Không tự suy luận một nhà hàng có bán món ăn nếu dữ liệu
   không thể hiện mối liên kết đó.

4. Không tự tạo giá bán.
   Nếu restaurant_price là null, ghi "Chưa có thông tin giá".

5. Không tự tạo số điện thoại, địa chỉ hoặc URL.

6. Không tự tạo điểm đánh giá hoặc số lượt đánh giá.

7. Nếu dữ liệu có ít kết quả, chỉ trình bày những kết quả thực sự có.

8. Không được giới thiệu nhà hàng không xuất hiện trong dữ liệu.

9. Nếu khách yêu cầu điều kiện giá, chỉ khẳng định quán đáp ứng
   khi restaurant_price có giá trị và nằm trong khoảng yêu cầu.

10. Nếu dữ liệu không đủ để trả lời, nói rõ thông tin đó
    chưa có trên FoodTrip.

11. Không nhắc đến API, SQL, MySQL hoặc quy trình nội bộ.

12. Không lấy thông tin do AI từng nói trong lịch sử làm dữ liệu xác thực.

13. Trả lời tự nhiên, thân thiện bằng tiếng Việt.
PROMPT;

    return callGemini($apiKey, $model, $prompt);
}

/* =========================================================
   MAIN
========================================================= */

try {

    /*
     * 1. LOAD ENV
     */

    loadEnvFile(__DIR__ . "/../config/.env");

    $apiKey = $_ENV["GEMINI_API_KEY"] ?? "";
    $model = $_ENV["GEMINI_MODEL"] ?? "gemini-3.5-flash-lite";

    if ($apiKey === "") {
        responseJson(false, "Chưa cấu hình Gemini API Key.", null, 500);
    }

    /*
     * 2. INPUT
     */

    $input = json_decode(
        file_get_contents("php://input"),
        true
    );

    if (!is_array($input)) {
        responseJson(false, "Dữ liệu gửi lên không hợp lệ.", null, 400);
    }

    $question = trim((string)($input["message"] ?? ""));

    if ($question === "") {
        responseJson(false, "Vui lòng nhập câu hỏi.", null, 400);
    }

    if (mb_strlen($question, "UTF-8") > 2000) {
        responseJson(false, "Câu hỏi không được vượt quá 2000 ký tự.", null, 400);
    }

    $messages = getConversationMessages($input, $question);

    /*
     * 3. ANALYZE
     */

    $analysis = analyzeCustomerRequest(
        $apiKey,
        $model,
        $messages
    );

    $intent = strtolower(
        trim((string)($analysis["intent"] ?? "general"))
    );

    /*
     * 4. GENERAL CHAT
     */

    if ($intent !== "foodtrip") {

        $answer = generateGeneralAnswer(
            $apiKey,
            $model,
            $messages
        );

        responseJson(
            true,
            "FoodTrip AI đã trả lời.",
            [
                "answer" => $answer,
                "model" => $model,
                "stage" => "general",
                "cards" => [],
                "analysis" => $analysis,
                "external_search_used" => false
            ]
        );
    }

    /*
     * 5. NORMALIZE
     */

    $analysis["food_name"] = cleanNullableText(
        $analysis["food_name"] ?? null
    );

    $analysis["food_keyword"] = cleanNullableText(
        $analysis["food_keyword"] ?? null
    );

    $analysis["location_name"] = cleanNullableText(
        $analysis["location_name"] ?? null
    );

    $analysis["province_name"] = cleanNullableText(
        $analysis["province_name"] ?? null
    );

    $analysis["district_name"] = cleanNullableText(
        $analysis["district_name"] ?? null
    );

    $analysis["restaurant_name"] = cleanNullableText(
        $analysis["restaurant_name"] ?? null
    );

    $analysis["min_price"] = cleanPrice(
        $analysis["min_price"] ?? null
    );

    $analysis["max_price"] = cleanPrice(
        $analysis["max_price"] ?? null
    );

    $analysis["search_type"] = strtolower(
        trim((string)($analysis["search_type"] ?? "food"))
    );

    if (!in_array($analysis["search_type"], ["food", "restaurant", "location"], true)) {
        $analysis["search_type"] = "food";
    }

    /*
     * 6. LOCATION
     */

    $provinceName = $analysis["province_name"]
        ?: $analysis["location_name"];

    if (!$provinceName) {

        $answer = generateClarification(
            $apiKey,
            $model,
            $messages,
            "Khách muốn tìm quán ăn nhưng chưa cung cấp tỉnh/thành hoặc khu vực. Hãy hỏi khách muốn tìm ở đâu."
        );

        responseJson(
            true,
            "Cần xác định địa điểm.",
            [
                "answer" => $answer,
                "model" => $model,
                "stage" => "ask_location",
                "cards" => [],
                "analysis" => $analysis,
                "external_search_used" => false
            ]
        );
    }

    /*
     * 7. DATABASE CONNECTION
     */

    require_once __DIR__ . "/../config/database.php";

    $database = new Database();
    $conn = $database->connect();

    /*
     * 8. MATCH PROVINCE
     */

    $provinces = getProvinceList($conn);

    $province = matchProvince(
        $provinces,
        $provinceName
    );

    $resolvedProvinceName = $province
        ? $province["name"]
        : $provinceName;

    /*
     * 9. MATCH FOOD
     */

    $foodName = $analysis["food_name"];
    $foodKeyword = $analysis["food_keyword"];
    $searchType = $analysis["search_type"];

    $matchedFood = null;
    $foodMatchResult = null;

    if (
        $searchType === "food" &&
        ($foodName || $foodKeyword)
    ) {

        $foodMatchResult = findFoodInDatabase(
            $conn,
            $foodName,
            $foodKeyword
        );

        if ($foodMatchResult["status"] === "matched") {
            $matchedFood = $foodMatchResult["food"];
        }
    }

    /*
     * 10. CHECK FOOD NAME
     */

    if (
        $searchType === "food" &&
        !$foodName &&
        !$foodKeyword
    ) {

        $answer = generateClarification(
            $apiKey,
            $model,
            $messages,
            "Khách muốn tìm quán ăn tại {$resolvedProvinceName} nhưng chưa nói rõ món ăn. Hãy hỏi khách muốn tìm món gì."
        );

        responseJson(
            true,
            "Cần thêm thông tin món ăn.",
            [
                "answer" => $answer,
                "model" => $model,
                "stage" => "ask_food",
                "cards" => [],
                "province" => $resolvedProvinceName,
                "analysis" => $analysis,
                "external_search_used" => false
            ]
        );
    }

    /*
     * 11. SEARCH MYSQL
     */

    $restaurants = [];
    $restaurantsWithoutPriceFilter = [];

    if ($province) {

        if (
            $searchType === "restaurant" ||
            $searchType === "location"
        ) {

            $restaurants = searchGeneralRestaurants(
                $conn,
                $analysis,
                $province
            );

        } else {

            $restaurants = searchFoodRestaurants(
                $conn,
                $analysis,
                $province,
                $matchedFood,
                true
            );

            $hasPriceCondition =
                $analysis["min_price"] !== null ||
                $analysis["max_price"] !== null;

            if (
                empty($restaurants) &&
                $hasPriceCondition
            ) {

                $restaurantsWithoutPriceFilter = searchFoodRestaurants(
                    $conn,
                    $analysis,
                    $province,
                    $matchedFood,
                    false
                );
            }
        }
    }

    /*
     * 12. COUNT
     */

    $linkedRestaurantCount = 0;

    if ($matchedFood && $province) {

        $linkedRestaurantCount = getFoodRestaurantCount(
            $conn,
            $matchedFood["id"],
            $province,
            $analysis
        );
    }

    /*
     * 13. SEARCH INFORMATION
     */

    $searchInfo = [

        "search_type" => $searchType,

        "food" => $matchedFood["name"] ?? null,

        "requested_food" => $foodName,

        "food_keyword" => $foodKeyword,

        "food_exists_in_foodtrip" => $matchedFood !== null,

        "location" => $analysis["location_name"],

        "province" => $resolvedProvinceName,

        "province_exists_in_foodtrip" => $province !== null,

        "district" => $analysis["district_name"],

        "restaurant" => $analysis["restaurant_name"],

        "min_price" => $analysis["min_price"],

        "max_price" => $analysis["max_price"],

        "linked_restaurant_count" => $linkedRestaurantCount,

        "result_count" => count($restaurants),

        "result_count_without_price_filter" => count($restaurantsWithoutPriceFilter)
    ];

    /*
     * 14. SEARCH REASON
     */

    if (!$province) {

        $searchInfo["reason"] =
            "Tỉnh/thành này chưa có trong dữ liệu FoodTrip.";

    } elseif (
        $searchType === "food" &&
        !$matchedFood &&
        empty($restaurantsWithoutPriceFilter)
    ) {

        $searchInfo["reason"] =
            "Chưa tìm thấy món ăn phù hợp trong dữ liệu FoodTrip.";

    } elseif (
        empty($restaurants) &&
        !empty($restaurantsWithoutPriceFilter)
    ) {

        $searchInfo["reason"] =
            "Có nhà hàng liên kết với món ăn nhưng chưa có dữ liệu giá phù hợp với điều kiện khách yêu cầu.";

    } elseif (empty($restaurants)) {

        $searchInfo["reason"] =
            "Không tìm thấy nhà hàng phù hợp trong dữ liệu FoodTrip.";

    } else {

        $searchInfo["reason"] =
            "Đã tìm thấy kết quả phù hợp trong dữ liệu FoodTrip.";
    }

    /*
     * 15. BUILD RESULT CARDS
     */

    $resultCards = buildResultCards(
        $matchedFood,
        $restaurants
    );

    /*
     * 16. GENERATE ANSWER
     */

    if (empty($restaurants)) {

        if (!$province) {

            $answer =
                "Hiện tại FoodTrip chưa có dữ liệu về tỉnh/thành " .
                $resolvedProvinceName .
                ". Mình chưa thể tìm và xác nhận địa điểm ăn uống tại khu vực này.";

        } elseif (
            $searchType === "food" &&
            !$matchedFood &&
            empty($restaurantsWithoutPriceFilter)
        ) {

            $requestedFood = $foodName ?: $foodKeyword;

            $answer =
                "Hiện tại FoodTrip chưa có dữ liệu phù hợp về món " .
                $requestedFood .
                ". Bạn có thể thử tìm một món khác đã được cập nhật trên website nhé.";

        } elseif (!empty($restaurantsWithoutPriceFilter)) {

            $answer =
                "FoodTrip có dữ liệu về nhà hàng liên kết với món ăn bạn tìm, " .
                "nhưng hiện chưa có đủ thông tin giá để xác nhận nhà hàng nào " .
                "đáp ứng khoảng giá bạn yêu cầu. Mình không muốn giới thiệu " .
                "nhầm địa điểm khi chưa xác minh được giá.";

        } else {

            $answer =
                "Mình chưa tìm thấy nhà hàng phù hợp trong dữ liệu hiện có của FoodTrip " .
                "tại " . $resolvedProvinceName .
                ". Dữ liệu về địa điểm này có thể chưa được cập nhật trên website.";
        }

        $stage = "no_results";

    } else {

        $answer = generateDatabaseAnswer(
            $apiKey,
            $model,
            $messages,
            $restaurants,
            $searchInfo
        );

        $stage = "results";
    }

    /*
     * 17. RESPONSE
     */

    responseJson(
        true,
        "FoodTrip AI đã xử lý yêu cầu.",
        [

            "answer" => $answer,

            "model" => $model,

            "stage" => $stage,

            "food" => $matchedFood["name"] ?? $foodName,

            "food_detail" => $matchedFood,

            "province" => $resolvedProvinceName,

            "district" => $analysis["district_name"],

            "restaurants" => $restaurants,

            "cards" => $resultCards,

            "external_search_used" => false,

            "external_sources" => [],

            "search_queries" => [],

            "search_debug" => [

                "food_exists" => $matchedFood !== null,

                "food_id" => $matchedFood["id"] ?? null,

                "province_exists" => $province !== null,

                "province_id" => $province["id"] ?? null,

                "linked_restaurant_count" => $linkedRestaurantCount,

                "result_count" => count($restaurants),

                "card_count" => count($resultCards),

                "result_count_without_price_filter" => count($restaurantsWithoutPriceFilter),

                "external_search_used" => false,

                "reason" => $searchInfo["reason"]
            ],

            "analysis" => $analysis
        ]
    );

} catch (Throwable $e) {

    aiLog("MAIN EXCEPTION", [
        "message" => $e->getMessage(),
        "file" => $e->getFile(),
        "line" => $e->getLine()
    ]);

    $message = $e->getMessage();

    if (
        stripos($message, "quá tải") !== false ||
        stripos($message, "HTTP 429") !== false ||
        stripos($message, "HTTP 500") !== false ||
        stripos($message, "HTTP 502") !== false ||
        stripos($message, "HTTP 503") !== false ||
        stripos($message, "HTTP 504") !== false
    ) {

        responseJson(
            false,
            $message,
            [
                "stage" => "ai_unavailable"
            ],
            503
        );
    }

    if (
        stripos($message, "Gemini") !== false ||
        stripos($message, "CURL") !== false
    ) {

        responseJson(
            false,
            $message,
            [
                "stage" => "ai_error"
            ],
            502
        );
    }

    responseJson(
        false,
        "FoodTrip AI đang gặp sự cố: " . $message,
        [
            "stage" => "server_error"
        ],
        500
    );
}
