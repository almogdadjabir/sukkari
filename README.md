# Sukkari on your own server

One container, one SQLite file, no npm packages. In every command, replace
`sukkari.amanapos.com` with your subdomain.

## 1. DNS
Add an **A** record: name `sukkari`, value = your server's IP.
Check it: `dig +short sukkari.amanapos.com` must print that IP.

## 2. Upload and start
On your computer:

    scp sukkari.zip USER@SERVER_IP:~

On the server:

    ssh USER@SERVER_IP
    sudo mkdir -p /opt/sukkari && sudo chown $USER /opt/sukkari
    unzip ~/sukkari.zip -d /opt && cd /opt/sukkari
    docker compose up -d --build
    curl http://127.0.0.1:8095/healthz        # {"ok":true}

If port 8095 is taken: `echo SUKKARI_PORT=8096 > .env`, start again, and use 8096
in the Nginx file too.

This is its own compose project. You do not edit the compose file of your POS.

## 3. Create the accounts (one per parent)

    docker compose exec app node server.js adduser baba
    docker compose exec app node server.js adduser mama

It asks for a password of 12+ characters. There is no public sign-up.
Every account can see and edit every child.

## 4. Nginx and HTTPS
Find out which setup you have:

    systemctl is-active nginx
    docker ps --format '{{.Names}}\t{{.Image}}\t{{.Ports}}' | grep -E ':80->|:443->'

### A. Nginx runs on the server itself ("active")

    sudo cp deploy/nginx-host.conf /etc/nginx/sites-available/sukkari
    sudo nano /etc/nginx/sites-available/sukkari       # set your subdomain
    sudo ln -s /etc/nginx/sites-available/sukkari /etc/nginx/sites-enabled/
    sudo nginx -t && sudo systemctl reload nginx
    sudo certbot --nginx -d sukkari.amanapos.com

No `sites-available` folder? Copy it to `/etc/nginx/conf.d/sukkari.conf` instead and
skip the `ln` line. No certbot? `sudo apt install certbot python3-certbot-nginx`.

### B. Nginx runs in a container
1. Find its network: `docker inspect NGINX_CONTAINER -f '{{json .NetworkSettings.Networks}}'`
2. `cp deploy/docker-compose.override.yml .`, put that network name in it, then
   `docker compose up -d`.
3. Get a certificate for the subdomain the same way your current sites do.
4. Add `deploy/nginx-docker.conf` to the folder where that container keeps its site
   files. Set the domain and certificate paths.
5. `docker exec NGINX_CONTAINER nginx -t && docker exec NGINX_CONTAINER nginx -s reload`

Traefik, Caddy or Nginx Proxy Manager: do steps 1 and 2, then point the subdomain at
`http://sukkari:8080`.

## 5. Open it
Open `https://sukkari.amanapos.com` and sign in. On iPhone: Share, then Add to Home Screen.
Sign-in works over HTTPS only.

To bring records over from the Claude version: Settings > Backup there, then
Settings > Restore here. Photos, uploaded documents and the app PIN do not move.

## Backups (do this on day one)

    crontab -e
    0 3 * * * cd /opt/sukkari && docker compose exec -T app node server.js backup && docker compose cp app:/data/backups ./

This keeps the last 14 inside the volume and copies them to `/opt/sukkari/backups`.
Copy that folder to another machine as well: it holds unencrypted health data.

Restore one:

    docker compose stop
    docker run --rm -v sukkari_data:/data -v /opt/sukkari/backups/NAME:/b:ro alpine sh -c 'rm -rf /data/sukkari.db* /data/uploads && cp /b/sukkari.db /data/ && cp -r /b/uploads /data/ && chown -R 1000:1000 /data'
    docker compose start

## Useful commands

    docker compose logs -f                               # logs
    docker compose exec app node server.js users         # list accounts
    docker compose exec app node server.js adduser baba  # existing name = new password
    docker compose exec app node server.js deluser mama
    docker compose exec app node server.js resetpin      # forgotten app PIN

Update: replace the files in `/opt/sukkari`, then `docker compose up -d --build`.
Data stays in the `sukkari_data` volume. **Never run `docker compose down -v`: `-v` deletes it.**

| Problem | Check |
|---|---|
| 502 Bad Gateway | `docker compose ps` and `docker compose logs` |
| Password accepted but the login page returns | You are on `http://`. Use `https://` |
| Changes do not appear live on the other device | `proxy_buffering off` is missing |
| Upload fails with 413 | `client_max_body_size 32m` is missing |
