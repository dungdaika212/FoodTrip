
<?php

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

require_once __DIR__ . "/../vendor/autoload.php";

function sendFoodTripEmail(
    $toEmail,
    $toName,
    $subject,
    $htmlBody,
    $altBody = ""
) {
    $config = require __DIR__ . "/../config/mail.php";

    $mail = new PHPMailer(true);

    try {
        // Cấu hình Gmail SMTP
        $mail->isSMTP();
        $mail->Host = $config["host"];
        $mail->SMTPAuth = true;
        $mail->Username = $config["username"];
        $mail->Password = $config["password"];

        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port = $config["port"];

        // Cấu hình nội dung
        $mail->CharSet = "UTF-8";
        $mail->isHTML(true);

        // Người gửi
        $mail->setFrom(
            $config["from_email"],
            $config["from_name"]
        );

        // Người nhận
        $mail->addAddress($toEmail, $toName);

        // Tiêu đề và nội dung
        $mail->Subject = $subject;
        $mail->Body = $htmlBody;
        $mail->AltBody = $altBody;

        // Gửi email
        $mail->send();

        return true;

    } catch (Exception $e) {
        error_log(
            "FoodTrip email error: " . $mail->ErrorInfo
        );

        return false;
    }
}
