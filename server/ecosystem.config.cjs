// PM2 config cho API WIP Stock (chạy trên server, cổng 4007, chỉ nghe 127.0.0.1).
// Dùng: pm2 startOrReload /home/it/wip-stock/server/ecosystem.config.cjs --update-env
module.exports = {
  apps: [
    {
      name: 'wip-stock-api',
      cwd: __dirname,
      script: 'src/index.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '400M',
      env: {
        NODE_ENV: 'production',
      },
      out_file: './logs/api-out.log',
      error_file: './logs/api-error.log',
      merge_logs: true,
      time: true,
    },
  ],
};
