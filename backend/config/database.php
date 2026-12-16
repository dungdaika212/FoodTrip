<?php

class Database
{
    private $host;
    private $port;
    private $db_name;
    private $username;
    private $password;

public function __construct()
{
    $databaseUrl = getenv("DATABASE_URL");

    if ($databaseUrl !== false && $databaseUrl !== "") {
        $parts = parse_url($databaseUrl);

        if ($parts === false || empty($parts["host"])) {
            throw new Exception("Cấu hình DATABASE_URL không hợp lệ.");
        }

        $this->host = $parts["host"];
        $this->port = $parts["port"] ?? 3306;
        $this->db_name = rawurldecode(ltrim($parts["path"] ?? "", "/"));
        $this->username = rawurldecode($parts["user"] ?? "");
        $this->password = rawurldecode($parts["pass"] ?? "");
    } else {
        $this->host = getenv("DB_HOST") !== false
            ? getenv("DB_HOST")
            : "127.0.0.1";

        $this->port = getenv("DB_PORT") !== false
            ? getenv("DB_PORT")
            : "3307";

        $this->db_name = getenv("DB_NAME") !== false
            ? getenv("DB_NAME")
            : "foodtrip_db";

        $this->username = getenv("DB_USER") !== false
            ? getenv("DB_USER")
            : "root";

        $this->password = getenv("DB_PASSWORD") !== false
            ? getenv("DB_PASSWORD")
            : "";
    }
}

    public function connect()
    {
        try {
            $conn = new PDO(
                "mysql:host={$this->host};port={$this->port};dbname={$this->db_name};charset=utf8mb4",
                $this->username,
                $this->password
            );

            $conn->setAttribute(
                PDO::ATTR_ERRMODE,
                PDO::ERRMODE_EXCEPTION
            );

            return $conn;

        } catch (PDOException $e) {
            error_log("Database connection error: " . $e->getMessage());
            throw new Exception("Không thể kết nối cơ sở dữ liệu.");
        }
    }
}