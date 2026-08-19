// PM2 ecosystem — cara menjalankan rekapin (jangan di-commit ke git)
module.exports = {
  apps: [
    {
      name: "rekapin",
      script: "npm",
      args: "start",
      cwd: "/var/www/rekapin",
      env: {
        // Wajib: koneksi VPS->AWS (Neon DB) lambat; Node default menyerah ~1.5s.
        NODE_OPTIONS:
          "--dns-result-order=ipv4first --network-family-autoselection-attempt-timeout=15000",
      },
    },
  ],
}
