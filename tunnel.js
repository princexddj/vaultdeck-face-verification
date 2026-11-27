const localtunnel = require('localtunnel');

async function start() {
    try {
        console.log("Connecting to localtunnel...");
        const tunnel = await localtunnel({ port: 8000 });
        console.log(`[TUNNEL_READY] ${tunnel.url}`);
        tunnel.on('close', () => {
            console.log("Tunnel closed. Reconnecting...");
            setTimeout(start, 3000);
        });
        tunnel.on('error', (err) => {
            console.error("Tunnel error:", err);
            setTimeout(start, 3000);
        });
    } catch (err) {
        console.error("Failed to start tunnel:", err);
        setTimeout(start, 3000);
    }
}

start();
