<?php
// Webhook AnterAja di domain sendiri: kiriman diteruskan apa adanya (isi + kunci x-api-key) ke fungsi server `anteraja`.
// Pemeriksaan kunci dan perubahan status terjadi di sana; file ini tidak menyimpan rahasia apa pun.
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo '{"status":405,"info":"Method Not Allowed","content":{}}'; exit; }
$h = function_exists('getallheaders') ? array_change_key_case(getallheaders(), CASE_LOWER) : [];
$key = $_SERVER['HTTP_X_API_KEY'] ?? $h['x-api-key'] ?? '';
$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? $h['authorization'] ?? '';
$fwd = ['Content-Type: application/json'];
if ($key !== '') $fwd[] = 'x-api-key: ' . preg_replace('/[\r\n]/', '', $key);
if ($auth !== '') $fwd[] = 'Authorization: ' . preg_replace('/[\r\n]/', '', $auth);
$ch = curl_init('https://ddevslmrcduopydrcyun.supabase.co/functions/v1/anteraja?hook=1');
curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 25,
  CURLOPT_HTTPHEADER => $fwd, CURLOPT_POSTFIELDS => substr(file_get_contents('php://input'), 0, 20000)]);
$out = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
if ($out === false || !$code) { http_response_code(502); echo '{"status":500,"info":"Error","content":{}}'; exit; }
http_response_code($code); echo $out;
