<?php
session_start();

// Check authentication
if (!isset($_SESSION['logged_in']) || $_SESSION['logged_in'] !== true) {
    http_response_code(401);
    echo json_encode(['status' => 401, 'message' => 'Unauthorized']);
    exit;
}

header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST");
header("Access-Control-Allow-Headers: Content-Type");

function sendWhatsApp($phoneNumber, $message) {
    // Format nomor telepon (hapus +62, 08, dll)
    $phone = preg_replace('/[^0-9]/', '', $phoneNumber);
    
    // Pastikan nomor dimulai dengan 62 untuk Indonesia
    if (strlen($phone) >= 10) {
        if (substr($phone, 0, 2) !== '62') {
            if (substr($phone, 0, 1) === '0') {
                $phone = '62' . substr($phone, 1);
            } else {
                $phone = '62' . $phone;
            }
        }
    }
    
    // Encode message untuk URL
    $encodedMessage = urlencode($message);
    
    // Buat URL WhatsApp
    $whatsappUrl = "https://wa.me/{$phone}?text={$encodedMessage}";
    
    return $whatsappUrl;
}

function generateReceiptMessage($saleData, $saleDetails) {
    $message = "🧾 *BUKTI PEMBAYARAN* 🧾\n\n";
    $message .= "🏪 *TOKO UMKM*\n";
    $message .= "=================\n\n";
    
    // Informasi Transaksi
    $message .= "📋 *DETAIL TRANSAKSI*\n";
    $message .= "No. Nota: #" . $saleData['id_penjualan'] . "\n";
    $message .= "Tanggal: " . date('d/m/Y H:i', strtotime($saleData['tanggal_penjualan'])) . "\n";
    $message .= "Kasir: " . $_SESSION['username'] . "\n";
    $message .= "Pelanggan: " . ($saleData['nama_pelanggan'] ?? 'Pelanggan Umum') . "\n\n";
    
    // Detail Produk
    $message .= "🛍️ *DAFTAR BELANJA*\n";
    $message .= "-----------------\n";
    
    foreach ($saleDetails as $item) {
        $message .= "• " . $item['nama_produk'] . "\n";
        $message .= "  " . number_format($item['harga_satuan'], 0, ',', '.') . " x " . $item['jumlah'] . " = " . number_format($item['subtotal'], 0, ',', '.') . "\n\n";
    }
    
    // Total Pembayaran
    $message .= "💰 *RINGKASAN PEMBAYARAN*\n";
    $message .= "-----------------\n";
    $message .= "Total: Rp " . number_format($saleData['total_harga'], 0, ',', '.') . "\n";
    $message .= "Bayar: Rp " . number_format($saleData['bayar'], 0, ',', '.') . "\n";
    $message .= "Kembalian: Rp " . number_format($saleData['kembalian'], 0, ',', '.') . "\n\n";
    
    // Footer
    $message .= "=================\n";
    $message .= "🙏 *TERIMA KASIH*\n";
    $message .= "Barang yang sudah dibeli\n";
    $message .= "tidak dapat ditukar/dikembalikan\n\n";
    $message .= "📞 *HUBUNGI KAMI*\n";
    $message .= "Telp: 021-12345678\n";
    $message .= "WhatsApp: 0812-3456-7890\n\n";
    $message .= "*Dicetak pada: " . date('d/m/Y H:i:s') . "*";
    
    return $message;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!isset($input['action'])) {
        echo json_encode(['status' => 400, 'message' => 'Action required']);
        exit;
    }
    
    switch ($input['action']) {
        case 'send_receipt':
            // Ambil data transaksi
            $saleId = $input['sale_id'] ?? 0;
            $phoneNumber = $input['phone_number'] ?? '';
            
            if (empty($phoneNumber)) {
                echo json_encode(['status' => 400, 'message' => 'Nomor telepon diperlukan']);
                exit;
            }
            
            // Koneksi ke database
            require_once 'config.php';
            $database = new Database();
            $db = $database->getConnection();
            
            // Ambil data penjualan
            $query = "SELECT p.*, pl.nama_pelanggan, pl.no_telepon 
                      FROM penjualan p 
                      LEFT JOIN pelanggan pl ON p.id_pelanggan = pl.id_pelanggan 
                      WHERE p.id_penjualan = :id";
            $stmt = $db->prepare($query);
            $stmt->bindParam(':id', $saleId);
            $stmt->execute();
            $saleData = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$saleData) {
                echo json_encode(['status' => 404, 'message' => 'Data transaksi tidak ditemukan']);
                exit;
            }
            
            // Ambil detail penjualan
            $query = "SELECT dp.*, pr.nama_produk 
                      FROM detail_penjualan dp
                      JOIN produk pr ON dp.id_produk = pr.id_produk
                      WHERE dp.id_penjualan = :id";
            $stmt = $db->prepare($query);
            $stmt->bindParam(':id', $saleId);
            $stmt->execute();
            $saleDetails = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Generate pesan
            $message = generateReceiptMessage($saleData, $saleDetails);
            
            // Generate URL WhatsApp
            $whatsappUrl = sendWhatsApp($phoneNumber, $message);
            
            echo json_encode([
                'status' => 200,
                'message' => 'URL WhatsApp berhasil dibuat',
                'whatsapp_url' => $whatsappUrl,
                'sale_data' => $saleData,
                'sale_details' => $saleDetails
            ]);
            break;
            
        default:
            echo json_encode(['status' => 404, 'message' => 'Action not found']);
            break;
    }
} else {
    echo json_encode(['status' => 405, 'message' => 'Method not allowed']);
}
?>