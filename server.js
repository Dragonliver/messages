const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Временная память в оперативной памяти сервера (никаких баз данных и дисков)
const users = {}; // @username -> passwordHash
const activeConnections = {}; // @username -> WebSocket socket

wss.on('connection', (ws) => {
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);

            // Регистрация
            if (data.type === 'register') {
                if (users[data.username]) {
                    ws.send(JSON.stringify({ type: 'error', message: 'Имя уже занято!' }));
                } else {
                    users[data.username] = data.passwordHash;
                    ws.send(JSON.stringify({ type: 'register_success', username: data.username }));
                }
            }

            // Вход
            if (data.type === 'login') {
                if (users[data.username] === data.passwordHash) {
                    activeConnections[data.username] = ws;
                    ws.username = data.username;
                    ws.send(JSON.stringify({ type: 'login_success', username: data.username }));
                } else {
                    ws.send(JSON.stringify({ type: 'error', message: 'Неверный ник или пароль!' }));
                }
            }

            // Пересылка WebRTC-сигналов и сообщений между пользователями напрямую через сервер
            if (data.type === 'signal') {
                const targetSocket = activeConnections[data.to];
                if (targetSocket) {
                    targetSocket.send(JSON.stringify({
                        type: 'signal',
                        from: ws.username,
                        signal: data.signal
                    }));
                }
            }
        } catch (e) {
            console.error(e);
        }
    });

    ws.on('close', () => {
        if (ws.username) {
            delete activeConnections[ws.username];
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Сервер запущен на порту ${PORT}`);
});