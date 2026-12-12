<?php
/**
 * App de prueba de conexión a base de datos en cPanel
 * Ubicación: claimerbox.com/index.php
 */

// 1. Cargar variables de entorno desde .env
function loadEnv(string $path): array {
    $env = [];
    if (!file_exists($path)) {
        return $env;
    }
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) {
            continue;
        }
        $parts = explode('=', $line, 2);
        if (count($parts) === 2) {
            $key = trim($parts[0]);
            $value = trim($parts[1], " \t\n\r\0\x0B\"'");
            $env[$key] = $value;
        }
    }
    return $env;
}

$env = loadEnv(__DIR__ . '/.env');

$dbHost    = $env['DB_HOST']    ?? 'localhost';
$dbPort    = $env['DB_PORT']    ?? '3306';
$dbName    = $env['DB_NAME']    ?? 'dbmvl_claimerbox';
$dbUser    = $env['DB_USER']    ?? 'dbmvl_claimer_user';
$dbPass    = $env['DB_PASS']    ?? '';
$dbCharset = $env['DB_CHARSET'] ?? 'utf8mb4';

$pdo = null;
$connectionStatus = [
    'ok'      => false,
    'message' => '',
    'server'  => '',
];
$feedback = null;
$records = [];

// 2. Probar conexión a la base de datos
try {
    $dsn = "mysql:host={$dbHost};port={$dbPort};dbname={$dbName};charset={$dbCharset}";
    $pdo = new PDO($dsn, $dbUser, $dbPass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);

    $serverVersion = $pdo->getAttribute(PDO::ATTR_SERVER_VERSION);
    $connectionStatus = [
        'ok'      => true,
        'message' => "Conexión exitosa a la base de datos '{$dbName}'",
        'server'  => "MySQL / MariaDB v{$serverVersion} ({$dbHost}:{$dbPort})",
    ];

    // 3. Crear tabla de prueba automáticamente si no existe
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS usuarios_test (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(120) NOT NULL,
            usuario VARCHAR(80) NOT NULL,
            telefono VARCHAR(40) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    // 4. Procesar acciones POST
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $action = $_POST['action'] ?? '';

        if ($action === 'add') {
            $nombre   = trim($_POST['nombre'] ?? '');
            $usuario  = trim($_POST['usuario'] ?? '');
            $telefono = trim($_POST['telefono'] ?? '');

            if ($nombre === '' || $usuario === '' || $telefono === '') {
                $feedback = ['type' => 'error', 'text' => 'Por favor completa todos los campos (Nombre, Usuario y Teléfono).'];
            } else {
                $stmt = $pdo->prepare("INSERT INTO usuarios_test (nombre, usuario, telefono) VALUES (:nombre, :usuario, :telefono)");
                $stmt->execute([
                    ':nombre'   => $nombre,
                    ':usuario'  => $usuario,
                    ':telefono' => $telefono,
                ]);
                $feedback = ['type' => 'success', 'text' => "Registro guardado correctamente para '{$nombre}'."];
            }
        } elseif ($action === 'delete') {
            $id = (int)($_POST['id'] ?? 0);
            if ($id > 0) {
                $stmt = $pdo->prepare("DELETE FROM usuarios_test WHERE id = :id");
                $stmt->execute([':id' => $id]);
                $feedback = ['type' => 'success', 'text' => "Registro #{$id} eliminado."];
            }
        }
    }

    // 5. Obtener registros actuales
    $stmt = $pdo->query("SELECT id, nombre, usuario, telefono, created_at FROM usuarios_test ORDER BY id DESC LIMIT 50");
    $records = $stmt->fetchAll();

} catch (PDOException $e) {
    $connectionStatus = [
        'ok'      => false,
        'message' => 'Error de conexión: ' . $e->getMessage(),
        'server'  => "{$dbHost}:{$dbPort} / DB: {$dbName}",
    ];
}
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test de Conexión DB - ClaimerBox</title>
    <style>
        :root {
            --bg: #0f172a;
            --card: #1e293b;
            --border: #334155;
            --text: #f8fafc;
            --muted: #94a3b8;
            --primary: #3b82f6;
            --primary-hover: #2563eb;
            --success: #10b981;
            --success-bg: rgba(16, 185, 129, 0.12);
            --error: #ef4444;
            --error-bg: rgba(239, 68, 68, 0.12);
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background: var(--bg);
            color: var(--text);
            line-height: 1.5;
            padding: 2rem 1rem;
        }
        .container {
            max-width: 820px;
            margin: 0 auto;
            display: flex;
            flex-direction: column;
            gap: 1.5rem;
        }
        header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 1rem;
        }
        h1 { font-size: 1.5rem; font-weight: 700; }
        .subtitle { color: var(--muted); font-size: 0.9rem; }
        .card {
            background: var(--card);
            border: 1px solid var(--border);
            border-radius: 12px;
            padding: 1.5rem;
        }
        .status-box {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 1rem;
            padding: 1rem 1.25rem;
            border-radius: 10px;
            border: 1px solid;
        }
        .status-ok {
            background: var(--success-bg);
            border-color: rgba(16, 185, 129, 0.35);
        }
        .status-err {
            background: var(--error-bg);
            border-color: rgba(239, 68, 68, 0.35);
        }
        .badge {
            display: inline-block;
            font-size: 0.75rem;
            font-weight: 600;
            padding: 0.2rem 0.6rem;
            border-radius: 999px;
            text-transform: uppercase;
            margin-bottom: 0.35rem;
        }
        .badge-ok { background: var(--success); color: #022c22; }
        .badge-err { background: var(--error); color: #fff; }
        .btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 0.6rem 1.1rem;
            border-radius: 8px;
            border: none;
            font-weight: 600;
            font-size: 0.9rem;
            cursor: pointer;
            text-decoration: none;
            transition: background 0.15s;
        }
        .btn-primary { background: var(--primary); color: #fff; }
        .btn-primary:hover { background: var(--primary-hover); }
        .btn-secondary { background: #334155; color: var(--text); }
        .btn-secondary:hover { background: #475569; }
        .btn-danger { background: transparent; color: #f87171; border: 1px solid rgba(248,113,113,0.3); padding: 0.3rem 0.6rem; font-size: 0.8rem; }
        .btn-danger:hover { background: var(--error-bg); }

        .form-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 1rem;
            margin-top: 1rem;
        }
        label {
            display: block;
            font-size: 0.85rem;
            color: var(--muted);
            margin-bottom: 0.35rem;
        }
        input {
            width: 100%;
            padding: 0.65rem 0.8rem;
            border-radius: 8px;
            border: 1px solid var(--border);
            background: #0f172a;
            color: var(--text);
            font-size: 0.95rem;
        }
        input:focus {
            outline: none;
            border-color: var(--primary);
        }
        .alert {
            padding: 0.85rem 1rem;
            border-radius: 8px;
            font-size: 0.9rem;
            margin-bottom: 1rem;
        }
        .alert-success { background: var(--success-bg); color: #6ee7b7; border: 1px solid rgba(16,185,129,0.3); }
        .alert-error { background: var(--error-bg); color: #fca5a5; border: 1px solid rgba(239,68,68,0.3); }

        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 1rem;
            font-size: 0.9rem;
        }
        th, td {
            text-align: left;
            padding: 0.75rem;
            border-bottom: 1px solid var(--border);
        }
        th { color: var(--muted); font-weight: 600; font-size: 0.8rem; text-transform: uppercase; }
        .empty { color: var(--muted); text-align: center; padding: 2rem 0; }
    </style>
</head>
<body>
<div class="container">
    <header>
        <div>
            <h1>ClaimerBox — Test de Base de Datos</h1>
            <p class="subtitle">Prueba de conexión y registro rápido en cPanel</p>
        </div>
        <a href="?" class="btn btn-secondary">Probar Conexión</a>
    </header>

    <!-- Estado de conexión -->
    <div class="status-box <?= $connectionStatus['ok'] ? 'status-ok' : 'status-err' ?>">
        <div>
            <span class="badge <?= $connectionStatus['ok'] ? 'badge-ok' : 'badge-err' ?>">
                <?= $connectionStatus['ok'] ? 'Conectado' : 'Sin conexión' ?>
            </span>
            <p><strong><?= htmlspecialchars($connectionStatus['message']) ?></strong></p>
            <p class="subtitle"><?= htmlspecialchars($connectionStatus['server']) ?></p>
        </div>
    </div>

    <?php if ($feedback): ?>
        <div class="alert <?= $feedback['type'] === 'success' ? 'alert-success' : 'alert-error' ?>">
            <?= htmlspecialchars($feedback['text']) ?>
        </div>
    <?php endif; ?>

    <!-- Formulario de registro -->
    <div class="card">
        <h2>Agregar Registro de Prueba</h2>
        <form method="POST" action="">
            <input type="hidden" name="action" value="add">
            <div class="form-grid">
                <div>
                    <label for="nombre">Nombre</label>
                    <input type="text" id="nombre" name="nombre" placeholder="Ej. Juan Pérez" required <?= !$connectionStatus['ok'] ? 'disabled' : '' ?>>
                </div>
                <div>
                    <label for="usuario">Usuario</label>
                    <input type="text" id="usuario" name="usuario" placeholder="Ej. jperez" required <?= !$connectionStatus['ok'] ? 'disabled' : '' ?>>
                </div>
                <div>
                    <label for="telefono">Teléfono</label>
                    <input type="text" id="telefono" name="telefono" placeholder="Ej. +1 555 123 4567" required <?= !$connectionStatus['ok'] ? 'disabled' : '' ?>>
                </div>
            </div>
            <div style="margin-top: 1.25rem;">
                <button type="submit" class="btn btn-primary" <?= !$connectionStatus['ok'] ? 'disabled' : '' ?>>
                    Guardar en Base de Datos
                </button>
            </div>
        </form>
    </div>

    <!-- Lista de registros -->
    <div class="card">
        <h2>Registros Guardados (<?= count($records) ?>)</h2>
        <?php if (empty($records)): ?>
            <p class="empty">No hay registros todavía. Agrega uno arriba para probar la escritura en la base de datos.</p>
        <?php else: ?>
            <div style="overflow-x: auto;">
                <table>
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Nombre</th>
                            <th>Usuario</th>
                            <th>Teléfono</th>
                            <th>Fecha</th>
                            <th>Acción</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php foreach ($records as $row): ?>
                            <tr>
                                <td>#<?= (int)$row['id'] ?></td>
                                <td><?= htmlspecialchars($row['nombre']) ?></td>
                                <td><?= htmlspecialchars($row['usuario']) ?></td>
                                <td><?= htmlspecialchars($row['telefono']) ?></td>
                                <td class="subtitle"><?= htmlspecialchars($row['created_at']) ?></td>
                                <td>
                                    <form method="POST" action="" style="display:inline;">
                                        <input type="hidden" name="action" value="delete">
                                        <input type="hidden" name="id" value="<?= (int)$row['id'] ?>">
                                        <button type="submit" class="btn btn-danger">Eliminar</button>
                                    </form>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        <?php endif; ?>
    </div>
</div>
</body>
</html>
